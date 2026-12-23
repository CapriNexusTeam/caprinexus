// api/_lib/authMiddleware.ts
// Middleware centralizado de Autenticação (Token Assinado HMAC-SHA256) e RBAC no servidor via Turso.

import * as crypto from 'node:crypto';
import type { Client } from '@libsql/client/web';
import { getServerTursoConfig, getSharedTursoClient } from './tursoClient.js';

export { getServerTursoConfig, getSharedTursoClient };

export interface AuthenticatedServerUser {
  id: string;
  username: string;
  email: string;
  name: string;
  role: string;
  isAdmin: boolean;
  isMaster: boolean;
  verifiedByToken: boolean;
  allowedModules: string[];
  specialCapabilities: string[];
  permissions: Record<string, string[]>;
  rdvAccess: Record<string, boolean>;
  allowedChecklists: string[];
}

export interface ParsedRequestBodyResult {
  ok: boolean;
  data: Record<string, any>;
  error?: string;
}

/**
 * Faz o parse defensivo de req.body (string JSON ou objeto) evitando exceções 500 por JSON malformado.
 */
export function parseRequestJsonBody(rawBody: unknown): ParsedRequestBodyResult {
  if (rawBody === undefined || rawBody === null) {
    return { ok: true, data: {} };
  }
  if (typeof rawBody === 'string') {
    const trimmed = rawBody.trim();
    if (!trimmed) {
      return { ok: true, data: {} };
    }
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { ok: false, data: {}, error: 'Payload JSON inválido: esperado um objeto JSON.' };
      }
      return { ok: true, data: parsed as Record<string, any> };
    } catch {
      return { ok: false, data: {}, error: 'Payload JSON malformado no corpo da requisição.' };
    }
  }
  if (typeof rawBody === 'object' && !Array.isArray(rawBody)) {
    return { ok: true, data: rawBody as Record<string, any> };
  }
  return { ok: false, data: {}, error: 'Formato de corpo da requisição inválido.' };
}

const ALL_CHECKLIST_ACESSOS = ['portaria', 'balanca', 'armazem', 'qualidade', 'logistica'] as const;

const ADMIN_ROLES = new Set([
  'admin',
  'adm',
  'adm master',
  'admin master',
  'administrador',
  'super_admin',
  'superadmin',
  'super admin',
  'master'
]);

const ADMIN_USERNAMES = new Set([
  'developments',
  'admin',
  'administrador'
]);

const ADMIN_EMAILS = new Set([
  'developments@capricorniocoffees.com.br'
]);

const ADMIN_IDS = new Set([
  'master_developments_admin'
]);

export function normalizeAuthText(value: unknown): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

let warnedMissingSessionSecret = false;

function getSigningSecret(): string {
  const explicitSecret = process.env.CAPRI_SESSION_SECRET || process.env.JWT_SECRET;
  if (explicitSecret && explicitSecret.trim().length >= 16) {
    return explicitSecret.trim();
  }
  if (!warnedMissingSessionSecret && (process.env.VERCEL === '1' || process.env.NODE_ENV === 'production')) {
    warnedMissingSessionSecret = true;
    console.warn('[authMiddleware] CAPRI_SESSION_SECRET explícito não configurado; usando derivação de TURSO_AUTH_TOKEN. Defina CAPRI_SESSION_SECRET nas variáveis de ambiente.');
  }
  const tursoToken =
    process.env.TURSO_AUTH_TOKEN ||
    process.env.NEW_TURSO_AUTH_TOKEN ||
    '';
  if (!tursoToken) {
    throw new Error('CAPRI_SESSION_SECRET ou TURSO_AUTH_TOKEN não configurado no servidor.');
  }
  return crypto.createHash('sha256').update(`caprinexus-session-v1:${tursoToken}`).digest('hex');
}

export function signSessionToken(payload: {
  id: string;
  username: string;
  email: string;
  role: string;
}): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'CAPRI' })).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7; // 7 dias
  const body = Buffer.from(JSON.stringify({ ...payload, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

export function verifySignedSessionToken(token: string): {
  id: string;
  username: string;
  email: string;
  role: string;
} | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(`${header}.${body}`)
      .digest('base64url');

    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.exp === 'number' && parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return {
      id: String(parsed.id || '').trim(),
      username: normalizeAuthText(parsed.username).replace(/^@+/, ''),
      email: String(parsed.email || '').trim().toLowerCase(),
      role: normalizeAuthText(parsed.role)
    };
  } catch {
    return null;
  }
}

function parseJsonField<T>(val: unknown, fallback: T): T {
  let cur: unknown = val;
  for (let i = 0; i < 2; i++) {
    if (typeof cur !== 'string') break;
    const trimmed = cur.trim();
    if (!trimmed) return fallback;
    try {
      cur = JSON.parse(trimmed);
    } catch {
      return fallback;
    }
  }
  if (Array.isArray(fallback)) {
    return (Array.isArray(cur) ? cur : fallback) as T;
  }
  return (cur && typeof cur === 'object' && !Array.isArray(cur) ? cur : fallback) as T;
}

function extractCallerIdentity(req: any, body?: any): {
  id: string;
  username: string;
  email: string;
  verifiedByToken: boolean;
} | null {
  const authHeader = String(req.headers?.authorization || req.headers?.Authorization || '').trim();
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  if (bearerMatch?.[1]) {
    const signed = verifySignedSessionToken(bearerMatch[1].trim());
    if (signed && (signed.id || signed.username || signed.email)) {
      return {
        id: signed.id,
        username: signed.username,
        email: signed.email,
        verifiedByToken: true
      };
    }
  }

  // Fallback estruturado para sessões de navegador com X-Capri-User válido (sempre validado no banco)
  const rawHeader = req.headers?.['x-capri-user'] || req.headers?.['X-Capri-User'];
  if (typeof rawHeader === 'string' && rawHeader.trim()) {
    try {
      const uc = JSON.parse(decodeURIComponent(rawHeader));
      if (uc && typeof uc === 'object' && (uc.id || uc.username || uc.email)) {
        return {
          id: String(uc.id || '').trim(),
          username: normalizeAuthText(uc.username).replace(/^@+/, ''),
          email: String(uc.email || '').trim().toLowerCase(),
          verifiedByToken: false
        };
      }
    } catch {}
  }

  const bodyCaller = body?.userContext || body?.actor || body?.user;
  if (bodyCaller && typeof bodyCaller === 'object') {
    if (bodyCaller.id || bodyCaller.username || bodyCaller.email) {
      return {
        id: String(bodyCaller.id || '').trim(),
        username: normalizeAuthText(bodyCaller.username).replace(/^@+/, ''),
        email: String(bodyCaller.email || '').trim().toLowerCase(),
        verifiedByToken: false
      };
    }
  }

  if (typeof body?.requesterUsername === 'string' && body.requesterUsername.trim()) {
    return {
      id: '',
      username: normalizeAuthText(body.requesterUsername).replace(/^@+/, ''),
      email: '',
      verifiedByToken: false
    };
  }

  const hdrId = String(req.headers?.['x-user-id'] || '').trim();
  const hdrUsername = normalizeAuthText(req.headers?.['x-username']).replace(/^@+/, '');
  const hdrEmail = String(req.headers?.['x-user-email'] || '').trim().toLowerCase();
  if (hdrId || hdrUsername || hdrEmail) {
    return {
      id: hdrId,
      username: hdrUsername,
      email: hdrEmail,
      verifiedByToken: false
    };
  }

  return null;
}

/**
 * Autentica a requisição e carrega as permissões reais do usuário diretamente de `capri_users` e `users` no Turso.
 */
export async function authenticateAndLoadUser(
  req: any,
  client: Client,
  body?: any
): Promise<AuthenticatedServerUser | null> {
  const caller = extractCallerIdentity(req, body);
  if (!caller) return null;

  const cleanUsername = normalizeAuthText(caller.username).replace(/^@+/, '');
  const cleanEmail = String(caller.email || '').trim().toLowerCase();
  const cleanId = String(caller.id || '').trim();

  if (!cleanId && !cleanUsername && !cleanEmail) return null;

  try {
    const [capriRs, usersRs] = await Promise.all([
      client
        .execute({
          sql: `
            SELECT *
            FROM capri_users
            WHERE (? != '' AND id = ?)
               OR (? != '' AND LOWER(REPLACE(TRIM(username), '@', '')) = ?)
               OR (? != '' AND email IS NOT NULL AND LOWER(TRIM(email)) = ?)
            LIMIT 1
          `,
          args: [cleanId, cleanId, cleanUsername, cleanUsername, cleanEmail, cleanEmail]
        })
        .catch(() => ({ rows: [] as any[] })),
      client
        .execute({
          sql: `
            SELECT *
            FROM users
            WHERE (? != '' AND id = ?)
               OR (? != '' AND LOWER(REPLACE(TRIM(username), '@', '')) = ?)
               OR (? != '' AND email IS NOT NULL AND LOWER(TRIM(email)) = ?)
            LIMIT 1
          `,
          args: [cleanId, cleanId, cleanUsername, cleanUsername, cleanEmail, cleanEmail]
        })
        .catch(() => ({ rows: [] as any[] }))
    ]);

    let capriRow: any = capriRs.rows?.[0] || null;
    let usersRow: any = usersRs.rows?.[0] || null;

    if ((!capriRow || !usersRow) && (cleanUsername || cleanEmail || cleanId)) {
      const [allCapri, allUsers] = await Promise.all([
        client.execute({ sql: `SELECT * FROM capri_users`, args: [] }).catch(() => ({ rows: [] as any[] })),
        client.execute({ sql: `SELECT * FROM users`, args: [] }).catch(() => ({ rows: [] as any[] }))
      ]);
      const matchRow = (r: any) => {
        const dbId = String(r.id || '').trim();
        const dbU = normalizeAuthText(r.username).replace(/^@+/, '');
        const dbE = normalizeAuthText(r.email);
        return (
          (cleanId && dbId === cleanId) ||
          (cleanUsername && dbU === cleanUsername) ||
          (cleanEmail && dbE === cleanEmail)
        );
      };
      const pickBestRow = (rowsList: any[]) => {
        const matches = (rowsList || []).filter(matchRow);
        if (matches.length === 0) return null;
        return (
          matches.find((r: any) => {
            const rRole = normalizeAuthText(r.role);
            return ADMIN_ROLES.has(rRole) || Boolean(r.is_admin) || Boolean(r.is_master);
          }) || matches[0]
        );
      };
      if (!capriRow) capriRow = pickBestRow(allCapri.rows || []);
      if (!usersRow) usersRow = pickBestRow(allUsers.rows || []);
    }

    const row: any = capriRow || usersRow;
    if (!row) {
      return null;
    }

    const st = normalizeAuthText(capriRow?.status ?? usersRow?.status ?? (usersRow?.active === 0 ? 'inativo' : 'ativo'));
    if (st === 'inativo' || st === 'bloqueado' || usersRow?.active === 0) {
      return null;
    }

    const rawExtra = {
      ...parseJsonField<Record<string, any>>(usersRow?.raw_data, {}),
      ...parseJsonField<Record<string, any>>(capriRow?.raw_data, {})
    };
    const roleCapri = normalizeAuthText(capriRow?.role || '');
    const roleUsers = normalizeAuthText(usersRow?.role || '');
    const role = ADMIN_ROLES.has(roleCapri)
      ? roleCapri
      : ADMIN_ROLES.has(roleUsers)
      ? roleUsers
      : normalizeAuthText(capriRow?.role || usersRow?.role || rawExtra.role || 'requester');

    const dbUsername = normalizeAuthText(capriRow?.username || usersRow?.username || cleanUsername).replace(/^@+/, '');
    const usersUsername = normalizeAuthText(usersRow?.username || '').replace(/^@+/, '');
    const dbEmail = String(capriRow?.email || usersRow?.email || cleanEmail).trim().toLowerCase();
    const usersEmail = String(usersRow?.email || '').trim().toLowerCase();

    const isMaster =
      Boolean(rawExtra.isMaster) ||
      Boolean(capriRow?.is_master) ||
      Boolean(usersRow?.is_master) ||
      dbUsername === 'developments' ||
      usersUsername === 'developments' ||
      dbEmail === 'developments@capricorniocoffees.com.br' ||
      usersEmail === 'developments@capricorniocoffees.com.br';
    const isAdmin =
      isMaster ||
      ADMIN_ROLES.has(role) ||
      ADMIN_IDS.has(normalizeAuthText(row.id)) ||
      ADMIN_USERNAMES.has(dbUsername) ||
      ADMIN_USERNAMES.has(usersUsername) ||
      ADMIN_EMAILS.has(dbEmail) ||
      ADMIN_EMAILS.has(usersEmail) ||
      Boolean(capriRow?.is_admin) ||
      Boolean(usersRow?.is_admin) ||
      Boolean(rawExtra.isAdmin);

    const capriIsNewer = String(capriRow?.updated_at || '') >= String(usersRow?.updated_at || '');
    const primaryPermSource = capriIsNewer
      ? (capriRow?.permissions ?? usersRow?.permissions_json ?? usersRow?.permissions)
      : (usersRow?.permissions_json ?? usersRow?.permissions ?? capriRow?.permissions);
    const hasCapriAllowedCol =
      capriRow?.allowed_modules !== undefined &&
      capriRow?.allowed_modules !== null &&
      String(capriRow.allowed_modules).trim() !== '';
    const allowedModules = hasCapriAllowedCol
      ? parseJsonField<string[]>(capriRow.allowed_modules, rawExtra.allowedModules || [])
      : parseJsonField<string[]>(usersRow?.allowed_modules, rawExtra.allowedModules || []);
    const specialCapabilities = Array.from(
      new Set(
        [
          ...parseJsonField<string[]>(capriRow?.special_capabilities, []),
          ...parseJsonField<string[]>(capriRow?.approvals, []),
          ...parseJsonField<string[]>(usersRow?.special_capabilities, []),
          ...parseJsonField<string[]>(usersRow?.approvals, []),
          ...parseJsonField<string[]>(rawExtra.specialCapabilities, []),
          ...parseJsonField<string[]>(rawExtra.approvals, [])
        ]
          .map(item => String(item || '').trim())
          .filter(Boolean)
      )
    );
    const permissions = parseJsonField<Record<string, string[]>>(
      primaryPermSource,
      rawExtra.permissions || {}
    );
    const rdvAccess = parseJsonField<Record<string, boolean>>(
      capriRow?.rdv_access ?? usersRow?.rdv_access,
      rawExtra.rdvAccess || {}
    );

    const allowedChecklists = isAdmin
      ? [...ALL_CHECKLIST_ACESSOS]
      : ALL_CHECKLIST_ACESSOS.filter(ac => {
          const key = `patio_checklist_${ac}`;
          return (
            role === ac ||
            (Array.isArray(permissions[key]) && permissions[key].length > 0) ||
            allowedModules.includes(key)
          );
        });

    return {
      id: String(row.id),
      username: dbUsername,
      email: dbEmail,
      name: String(row.display_name || row.name || dbUsername),
      role: isAdmin ? 'admin' : role,
      isAdmin,
      isMaster,
      verifiedByToken: caller.verifiedByToken,
      allowedModules,
      specialCapabilities,
      permissions,
      rdvAccess,
      allowedChecklists
    };
  } catch (err) {
    console.error('[authMiddleware] Erro ao carregar usuário no Turso:', err);
    return null;
  }
}

export function hasModuleAccess(user: AuthenticatedServerUser, moduleKey: string, action?: string): boolean {
  if (user.isAdmin || user.isMaster) return true;
  const perms = user.permissions?.[moduleKey];
  if (Array.isArray(perms) && perms.length > 0) {
    return action ? perms.includes(action) : true;
  }
  return user.allowedModules.includes(moduleKey);
}

const ALLOWED_CORS_EXACT_ORIGINS = new Set([
  'https://caprinexus.vercel.app',
  'https://capri-nexus.vercel.app',
  'https://caprinexus.com.br',
  'https://www.caprinexus.com.br',
  'https://capricorniocoffees.com.br',
  'https://app.capricorniocoffees.com.br'
]);

export function isAllowedCorsOrigin(origin: string, host?: string): boolean {
  if (!origin) return false;
  const normalized = origin.trim().replace(/\/+$/, '');
  if (ALLOWED_CORS_EXACT_ORIGINS.has(normalized)) return true;
  if (/^https:\/\/(caprinexus|capri-nexus)(-[a-z0-9-]+)?\.vercel\.app$/i.test(normalized)) {
    return true;
  }
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized)) {
    return true;
  }
  if (host) {
    const cleanHost = String(host).trim().toLowerCase();
    if (cleanHost && (normalized.toLowerCase() === `https://${cleanHost}` || normalized.toLowerCase() === `http://${cleanHost}`)) {
      return true;
    }
  }
  return false;
}

/**
 * Aplica headers de segurança HTTP e CORS restrito à allowlist oficial (sem '*'+Allow-Credentials).
 */
export function applyCorsHeaders(req: any, res: any, methods: string = 'GET,OPTIONS,POST'): void {
  const origin = String(req?.headers?.origin || req?.headers?.Origin || '').trim();
  const host = String(req?.headers?.['x-forwarded-host'] || req?.headers?.host || '').trim();

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Vary', 'Origin');

  if (origin && isAllowedCorsOrigin(origin, host)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  } else if (!origin && host) {
    const proto = /^localhost(?::|$)|^127\.0\.0\.1(?::|$)/i.test(host) ? 'http' : 'https';
    res.setHeader('Access-Control-Allow-Origin', `${proto}://${host}`);
  }

  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization, X-Capri-User, x-user-id, x-username, x-user-email'
  );
}

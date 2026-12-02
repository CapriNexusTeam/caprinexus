// api/_lib/authMiddleware.ts
// Middleware centralizado de Autenticação (Token Assinado HMAC-SHA256) e RBAC no servidor via Turso.

import crypto from 'node:crypto';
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
  allowedModules: string[];
  permissions: Record<string, string[]>;
  rdvAccess: Record<string, boolean>;
  allowedChecklists: string[];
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
  'pedro.silverio',
  'sergioti',
  'admin',
  'administrador'
]);

const ADMIN_EMAILS = new Set([
  'developments@capricorniocoffees.com.br',
  'pedro.silverio@capricorniocoffees.com.br',
  'pedro.silverio@caprinexus.local',
  'sergio@capricorniocoffees.com.br',
  'sergioti@caprinexus.local'
]);

const ADMIN_IDS = new Set([
  'master_developments_admin',
  'user_pedro_silverio',
  'user_sergio_ti'
]);

export function normalizeAuthText(value: unknown): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function getSigningSecret(): string {
  const explicitSecret = process.env.CAPRI_SESSION_SECRET || process.env.JWT_SECRET;
  if (explicitSecret && explicitSecret.trim().length >= 16) {
    return explicitSecret.trim();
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

  if (body?.userContext && typeof body.userContext === 'object') {
    const uc = body.userContext;
    if (uc.id || uc.username || uc.email) {
      return {
        id: String(uc.id || '').trim(),
        username: normalizeAuthText(uc.username).replace(/^@+/, ''),
        email: String(uc.email || '').trim().toLowerCase(),
        verifiedByToken: false
      };
    }
  }

  return null;
}

/**
 * Autentica a requisição e carrega as permissões reais do usuário diretamente da tabela `capri_users` no Turso.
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
    const rs = await client.execute({
      sql: `
        SELECT *
        FROM capri_users
        WHERE (? != '' AND id = ?)
           OR (? != '' AND LOWER(REPLACE(TRIM(username), '@', '')) = ?)
           OR (? != '' AND email IS NOT NULL AND LOWER(TRIM(email)) = ?)
        LIMIT 1
      `,
      args: [cleanId, cleanId, cleanUsername, cleanUsername, cleanEmail, cleanEmail]
    });

    let row: any = rs.rows?.[0] || null;
    if (!row && cleanUsername) {
      const allRs = await client.execute({ sql: `SELECT * FROM capri_users`, args: [] });
      row = (allRs.rows || []).find((r: any) => {
        const dbU = normalizeAuthText(r.username).replace(/^@+/, '');
        const dbE = String(r.email || '').trim().toLowerCase();
        return dbU === cleanUsername || (cleanEmail && dbE === cleanEmail);
      }) || null;
    }
    if (!row) {
      return null;
    }

    const st = normalizeAuthText(row.status);
    if (st === 'inativo' || st === 'bloqueado') {
      return null;
    }

    const rawExtra = parseJsonField<Record<string, any>>(row.raw_data, {});
    const role = normalizeAuthText(row.role || rawExtra.role || 'requester');
    const dbUsername = normalizeAuthText(row.username || cleanUsername).replace(/^@+/, '');
    const dbEmail = String(row.email || cleanEmail).trim().toLowerCase();

    const isMaster = Boolean(rawExtra.isMaster) || dbUsername === 'developments' || dbEmail === 'developments@capricorniocoffees.com.br';
    const isAdmin =
      isMaster ||
      ADMIN_ROLES.has(role) ||
      ADMIN_IDS.has(normalizeAuthText(row.id)) ||
      ADMIN_USERNAMES.has(dbUsername) ||
      ADMIN_EMAILS.has(dbEmail) ||
      Boolean(rawExtra.isAdmin);

    const allowedModules = parseJsonField<string[]>(row.allowed_modules, rawExtra.allowedModules || []);
    const permissions = parseJsonField<Record<string, string[]>>(row.permissions, rawExtra.permissions || {});
    const rdvAccess = parseJsonField<Record<string, boolean>>(row.rdv_access, rawExtra.rdvAccess || {});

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
      allowedModules,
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

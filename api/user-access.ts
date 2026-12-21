// api/user-access.ts
// Vercel Serverless Function — Gerenciamento Seguro de Permissões e Reset de Senha exclusivamente via Turso libSQL
// Sem dependências de Firebase / Firebase Admin SDK.

import * as crypto from 'node:crypto';
import { createClient } from '@libsql/client/web';
import {
  applyCorsHeaders,
  authenticateAndLoadUser,
  getServerTursoConfig,
  parseRequestJsonBody,
  signSessionToken
} from './_lib/authMiddleware.js';

export const config = {
  maxDuration: 20
};

const resolvedServerCfg = getServerTursoConfig();
const TURSO_URL = resolvedServerCfg?.url || '';
const TURSO_TOKEN = resolvedServerCfg?.authToken || '';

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

export interface RequestIdentity {
  uid: string;
  email: string;
  username: string;
  role: string;
  cargo: string;
  isMaster: boolean;
}

export interface TursoQueryExecutor {
  execute: (query: { sql: string; args?: any[] }) => Promise<{ rows: any[]; rowsAffected?: number }>;
}

const SCRYPT_PREFIX = 'scrypt$';

function hashPasswordScrypt(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${SCRYPT_PREFIX}${salt}$${derived}`;
}

function verifyPasswordScrypt(plain: string, stored: string): boolean {
  try {
    const parts = stored.split('$');
    if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
    const [, salt, expectedHex] = parts;
    if (!salt || !expectedHex) return false;
    const derivedBuf = crypto.scryptSync(plain, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    return derivedBuf.length === expectedBuf.length && crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

function normalizeText(value: unknown): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizeEmailValue(value: unknown): string {
  return String(value || '').trim().toLowerCase();
}

function normalizeUsernameValue(value: unknown): string {
  const trimmed = String(value || '').trim().toLowerCase().replace(/^@+/, '');
  if (!trimmed) return '';
  return trimmed.includes('@') ? trimmed.split('@')[0] : trimmed.replace(/\s+/g, '.');
}

function getTursoClient(): TursoQueryExecutor | null {
  if (!TURSO_URL || !TURSO_TOKEN) return null;
  return createClient({
    url: TURSO_URL,
    authToken: TURSO_TOKEN
  });
}

async function ensureUsersTable(client: TursoQueryExecutor): Promise<void> {
  await client.execute({
    sql: `
      CREATE TABLE IF NOT EXISTS capri_users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        email TEXT,
        name TEXT,
        display_name TEXT,
        role TEXT DEFAULT 'requester',
        status TEXT DEFAULT 'Ativo',
        password_plain TEXT,
        force_password_change INTEGER DEFAULT 0,
        use_custom_permissions INTEGER DEFAULT 1,
        allowed_modules TEXT DEFAULT '[]',
        special_capabilities TEXT DEFAULT '[]',
        permissions TEXT DEFAULT '{}',
        rdv_access TEXT DEFAULT '{}',
        raw_data TEXT,
        created_at TEXT,
        updated_at TEXT
      )
    `,
    args: []
  });
}

function extractRequestIdentity(req: any, body: any): RequestIdentity | null {
  try {
    const rawHeader = req.headers?.['x-capri-user'] || req.headers?.['X-Capri-User'];
    if (typeof rawHeader === 'string' && rawHeader.trim()) {
      const parsed = JSON.parse(decodeURIComponent(rawHeader));
      if (parsed && typeof parsed === 'object') {
        return {
          uid: String(parsed.id || '').trim(),
          email: normalizeEmailValue(parsed.email),
          username: normalizeText(parsed.username).replace(/^@+/, ''),
          role: normalizeText(parsed.role),
          cargo: normalizeText(parsed.cargo),
          isMaster: Boolean(parsed.isMaster)
        };
      }
    }

    const authHeader = String(req.headers?.authorization || req.headers?.Authorization || '').trim();
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (match && match[1]) {
      const parts = match[1].split('.');
      if (parts.length >= 2) {
        const decodedJson = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
        return {
          uid: String(decodedJson.user_id || decodedJson.sub || '').trim(),
          email: normalizeEmailValue(decodedJson.email),
          username: normalizeText(decodedJson.name || '').replace(/\s+/g, '.'),
          role: normalizeText(decodedJson.role),
          cargo: '',
          isMaster: Boolean(decodedJson.admin)
        };
      }
    }

    if (body?.userContext && typeof body.userContext === 'object') {
      const uc = body.userContext;
      return {
        uid: String(uc.id || '').trim(),
        email: normalizeEmailValue(uc.email),
        username: normalizeText(uc.username).replace(/^@+/, ''),
        role: normalizeText(uc.role),
        cargo: normalizeText(uc.cargo),
        isMaster: Boolean(uc.isMaster)
      };
    }

    return null;
  } catch {
    return null;
  }
}

async function verifyAdminAuthorization(
  client: TursoQueryExecutor,
  identity: RequestIdentity
): Promise<boolean> {
  if (
    identity.isMaster ||
    ADMIN_IDS.has(normalizeText(identity.uid)) ||
    ADMIN_USERNAMES.has(identity.username) ||
    ADMIN_EMAILS.has(identity.email) ||
    ADMIN_ROLES.has(identity.role) ||
    ADMIN_ROLES.has(identity.cargo)
  ) {
    return true;
  }

  // Consulta o próprio registro no Turso para confirmar perfil administrativo real no banco
  const rs = await client.execute({
    sql: `
      SELECT id, role, status, raw_data
      FROM capri_users
      WHERE id = ?
         OR (email IS NOT NULL AND LOWER(TRIM(email)) = ?)
         OR LOWER(REPLACE(TRIM(username), '@', '')) = ?
      LIMIT 1
    `,
    args: [identity.uid || '', identity.email || '', identity.username || '']
  });

  if (!rs.rows || rs.rows.length === 0) return false;
  const row: any = rs.rows[0];
  const st = normalizeText(row.status);
  if (st === 'inativo' || st === 'bloqueado') return false;

  let rawData: any = {};
  try {
    if (row.raw_data) rawData = JSON.parse(String(row.raw_data));
  } catch (_) { }

  return (
    ADMIN_ROLES.has(normalizeText(row.role)) ||
    ADMIN_ROLES.has(normalizeText(rawData.role)) ||
    ADMIN_ROLES.has(normalizeText(rawData.cargo)) ||
    Boolean(rawData.isMaster) ||
    Boolean(rawData.isAdmin)
  );
}

function isProtectedMasterAccount(docId: string, username: string, rawData: Record<string, any>): boolean {
  if (ADMIN_IDS.has(normalizeText(docId))) return true;
  if (rawData?.isMaster === true) return true;
  const uname = normalizeText(username);
  return uname === 'developments';
}

function mapTursoRowToUser(row: any) {
  let rawExtra: any = {};
  try {
    if (row.raw_data) rawExtra = JSON.parse(String(row.raw_data));
  } catch (_) { }

  const parseJson = (val: unknown, fallback: any) => {
    let cur: any = val;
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
      return Array.isArray(cur) ? cur : fallback;
    }
    return cur && typeof cur === 'object' && !Array.isArray(cur) ? cur : fallback;
  };

  delete rawExtra.password;
  delete rawExtra.senha;

  const cleanU = normalizeUsernameValue(row.username);
  return {
    ...rawExtra,
    id: String(row.id),
    username: cleanU,
    email: String(row.email || `${cleanU}@caprinexus.local`),
    name: String(row.name || cleanU),
    displayName: String(row.display_name || row.name || cleanU),
    role: String(row.role || 'requester'),
    status: String(row.status || 'Ativo'),
    useCustomPermissions: Boolean(Number(row.use_custom_permissions ?? 1)),
    allowedModules: parseJson(row.allowed_modules, []),
    specialCapabilities: parseJson(row.special_capabilities, []),
    permissions: parseJson(row.permissions, {}),
    rdvAccess: parseJson(row.rdv_access, {}),
    forcePasswordChange: Boolean(Number(row.force_password_change)),
    updatedAt: String(row.updated_at || '')
  };
}

export function createUserAccessHandler(clientProvider: () => TursoQueryExecutor | null) {
  return async function userAccessHandler(req: any, res: any) {
    applyCorsHeaders(req, res, 'GET,OPTIONS,POST,DELETE');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    if (req.method === 'OPTIONS') {
      return res.status(200).end();
    }

    if (req.method !== 'POST' && req.method !== 'GET' && req.method !== 'DELETE') {
      return res.status(405).json({ error: 'Método não permitido. Utilize GET, POST ou DELETE.' });
    }

    try {
      const client = clientProvider();
      if (!client) {
        return res.status(500).json({
          error: 'Configuração do banco Turso indisponível no servidor (TURSO_DATABASE_URL / TURSO_AUTH_TOKEN).'
        });
      }

      if (req.method === 'GET') {
        const authedUser = await authenticateAndLoadUser(req, client as any, {});
        if (!authedUser) {
          return res.status(401).json({ error: 'Sessão não autenticada ou usuário inativo. Faça login novamente.' });
        }

        const rs = await client.execute({
          sql: 'SELECT * FROM capri_users ORDER BY name ASC, username ASC'
        });

        const usersList = (rs.rows || []).map(mapTursoRowToUser);
        const seenKeys = new Set<string>();
        for (const u of usersList) {
          if (u.id) seenKeys.add(String(u.id).toLowerCase());
          if (u.username) seenKeys.add(normalizeUsernameValue(u.username));
          if (u.email) seenKeys.add(normalizeEmailValue(u.email));
        }

        try {
          const docsRs = await client.execute({
            sql: `SELECT doc_id, raw_data FROM capri_collection_docs WHERE collection_name = 'users'`
          });
          for (const row of docsRs.rows || []) {
            try {
              const parsed = row.raw_data ? JSON.parse(String(row.raw_data)) : {};
              const id = String(parsed.id || row.doc_id || '').trim();
              const email = normalizeEmailValue(parsed.email || parsed.Login);
              const username = normalizeUsernameValue(parsed.username || (email ? email.split('@')[0] : id));
              if (
                (id && seenKeys.has(id.toLowerCase())) ||
                (username && seenKeys.has(username)) ||
                (email && seenKeys.has(email))
              ) {
                continue;
              }
              const rawDocStatus = String(parsed.status || '').trim();
              const rawDocStatusNorm = normalizeText(rawDocStatus);
              const resolvedDocStatus =
                parsed.active === false || rawDocStatusNorm === 'inativo' || rawDocStatusNorm === 'bloqueado'
                  ? 'Inativo'
                  : (rawDocStatusNorm === 'pendente' || rawDocStatusNorm === 'pending' || rawDocStatusNorm === 'aguardando_liberacao'
                      ? (rawDocStatus || 'Pendente')
                      : 'Ativo');
              const mapped = mapTursoRowToUser({
                id,
                name: parsed.displayName || parsed.name || parsed.Nome || username,
                display_name: parsed.displayName || parsed.name || parsed.Nome || username,
                username,
                email,
                role: parsed.role || parsed.Cargo || 'requester',
                status: resolvedDocStatus,
                use_custom_permissions: parsed.useCustomPermissions !== false ? 1 : 0,
                force_password_change: parsed.forcePasswordChange ? 1 : 0,
                allowed_modules: JSON.stringify(Array.isArray(parsed.allowedModules) ? parsed.allowedModules : []),
                special_capabilities: JSON.stringify(Array.isArray(parsed.specialCapabilities) ? parsed.specialCapabilities : []),
                permissions: JSON.stringify(parsed.permissions && typeof parsed.permissions === 'object' ? parsed.permissions : {}),
                rdv_access: JSON.stringify(parsed.rdvAccess && typeof parsed.rdvAccess === 'object' ? parsed.rdvAccess : {}),
                updated_at: String(parsed.updatedAt || ''),
                raw_data: JSON.stringify(parsed)
              });
              usersList.push(mapped);
              if (id) seenKeys.add(id.toLowerCase());
              if (username) seenKeys.add(username);
              if (email) seenKeys.add(email);
            } catch (_) { }
          }
        } catch (_) { }

        return res.status(200).json({
          success: true,
          users: usersList
        });
      }

      const bodyResult = parseRequestJsonBody(req.body);
      if (!bodyResult.ok) {
        return res.status(400).json({ error: bodyResult.error });
      }
      const body = bodyResult.data;
      const rawAction = String(body.action || 'update_permissions').trim();

      if (rawAction === 'login_verify') {
        const cleanId = normalizeUsernameValue(body.identifier || body.username || '');
        const rawEmailId = normalizeEmailValue(body.identifier || body.email || '');
        const pass = String(body.password || '');

        if (!cleanId && !rawEmailId) {
          return res.status(400).json({ success: false, code: 'INVALID_INPUT', error: 'Usuário é obrigatório.' });
        }

        const rs = await client.execute({
          sql: `
            SELECT * FROM capri_users
            WHERE (? != '' AND LOWER(TRIM(REPLACE(username, '@', ''))) = ?)
               OR (? != '' AND email IS NOT NULL AND LOWER(TRIM(email)) = ?)
            LIMIT 1
          `,
          args: [cleanId, cleanId, rawEmailId, rawEmailId]
        });

        let row: any = rs.rows?.[0] || null;

        // Fallback resiliente: cruza login estilo "nome.sobrenome" ou e-mail corporativo com name/display_name ou aliases
        if (!row) {
          const allRs = await client.execute({ sql: `SELECT * FROM capri_users`, args: [] });
          const idAsWords = normalizeText(cleanId.split('@')[0]).replace(/[._-]+/g, ' ').trim();
          const emailLocalAsWords = normalizeText(rawEmailId.split('@')[0]).replace(/[._-]+/g, ' ').trim();
          row = (allRs.rows || []).find((r: any) => {
            const rUser = normalizeUsernameValue(r.username);
            const rEmail = normalizeEmailValue(r.email);
            const rNameWords = normalizeText(r.name || r.display_name || '').replace(/[._-]+/g, ' ').trim();
            let rawAliases: string[] = [];
            try {
              const parsedRaw = r.raw_data ? JSON.parse(String(r.raw_data)) : {};
              if (Array.isArray(parsedRaw.aliases)) rawAliases = parsedRaw.aliases.map((a: any) => normalizeText(a));
              if (parsedRaw.secondaryEmail) rawAliases.push(normalizeEmailValue(parsedRaw.secondaryEmail));
            } catch { }
            return (
              (cleanId && rUser === cleanId) ||
              (rawEmailId && rEmail === rawEmailId) ||
              (idAsWords && rNameWords && rNameWords === idAsWords) ||
              (emailLocalAsWords && rNameWords && rNameWords === emailLocalAsWords) ||
              rawAliases.includes(cleanId) ||
              (rawEmailId && rawAliases.includes(rawEmailId))
            );
          }) || null;
        }

        if (!row) {
          return res.status(200).json({ success: false, code: 'NOT_FOUND' });
        }

        let rawExtra: Record<string, any> = {};
        try {
          if (row.raw_data) rawExtra = JSON.parse(String(row.raw_data));
        } catch (_) { }

        const savedPass = String(row.password_plain || rawExtra.password || rawExtra.senha || '');
        const isScrypt = savedPass.startsWith(SCRYPT_PREFIX);
        const isDefaultZeroPass = (p: string) => p === '000' || p === '0000' || p === '000000';
        const passMatched = isScrypt
          ? verifyPasswordScrypt(pass, savedPass)
          : (savedPass && (pass === savedPass || (isDefaultZeroPass(savedPass) && isDefaultZeroPass(pass)))) ||
            (!savedPass && (pass === '123' || isDefaultZeroPass(pass)));

        if (!passMatched) {
          return res.status(200).json({
            success: false,
            code: 'INVALID_PASSWORD',
            error: 'Usuário ou senha inválidos.'
          });
        }

        // Upgrade transparente para hash scrypt e limpeza de senha em texto plano em raw_data
        if (savedPass && !isScrypt && !isDefaultZeroPass(savedPass)) {
          try {
            const upgradedHash = hashPasswordScrypt(pass);
            const cleanedExtra = { ...rawExtra };
            delete cleanedExtra.password;
            delete cleanedExtra.senha;
            delete cleanedExtra.password_plain;
            await client.execute({
              sql: `UPDATE capri_users SET password_plain = ?, raw_data = ? WHERE id = ?`,
              args: [upgradedHash, JSON.stringify(cleanedExtra), String(row.id)]
            });
          } catch (_) {
            // Nunca bloqueia o login caso o upgrade oportunista falhe
          }
        } else if (isScrypt && (rawExtra.password || rawExtra.senha || rawExtra.password_plain)) {
          try {
            const cleanedExtra = { ...rawExtra };
            delete cleanedExtra.password;
            delete cleanedExtra.senha;
            delete cleanedExtra.password_plain;
            await client.execute({
              sql: `UPDATE capri_users SET raw_data = ? WHERE id = ?`,
              args: [JSON.stringify(cleanedExtra), String(row.id)]
            });
          } catch (_) { }
        }

        const stNorm = normalizeText(row.status || rawExtra.status || 'ativo');
        const activeValues = new Set(['ativo', 'aprovado', 'active', '1', 'true']);
        const inactiveOrPendingValues = new Set([
          'inativo',
          'bloqueado',
          'pending',
          'pendente',
          'aguardando_liberacao',
          'aguardando liberacao',
          '0',
          'false'
        ]);
        const isInactiveOrPending =
          inactiveOrPendingValues.has(stNorm) ||
          (!activeValues.has(stNorm) && stNorm !== '') ||
          rawExtra.ativo === false ||
          rawExtra.ativo === 0 ||
          rawExtra.bloqueado === true;

        if (isInactiveOrPending) {
          return res.status(200).json({
            success: false,
            code: 'INACTIVE_OR_PENDING',
            error: 'Seu cadastro está inativo ou pendente de liberação pelo administrador.'
          });
        }

        const mappedUser = mapTursoRowToUser(row);
        const sessionToken = signSessionToken({
          id: mappedUser.id,
          username: mappedUser.username,
          email: mappedUser.email,
          role: mappedUser.role
        });

        return res.status(200).json({
          success: true,
          sessionToken,
          user: mappedUser
        });
      }

      if (rawAction === 'request_access') {
        await ensureUsersTable(client);
        const cleanUsername = normalizeUsernameValue(body.username || body.identifier || '');
        const cleanFullName = String(body.fullName || body.name || body.displayName || cleanUsername).trim();
        const rawPassword = String(body.password || '');

        if (!cleanUsername || cleanUsername.length < 3) {
          return res.status(400).json({ error: 'Informe um nome de usuário válido (mínimo 3 caracteres).' });
        }
        if (
          ADMIN_USERNAMES.has(cleanUsername) ||
          ADMIN_EMAILS.has(normalizeEmailValue(body.email)) ||
          cleanUsername === 'developments'
        ) {
          return res.status(403).json({ error: 'Este nome de usuário é reservado ao Administrador.' });
        }
        if (rawPassword.trim().length < 4) {
          return res.status(400).json({ error: 'A senha deve ter pelo menos 4 caracteres.' });
        }

        const candidateEmail = normalizeEmailValue(body.email) || `${cleanUsername}@caprinexus.local`;
        const [existingCapriRs, existingUsersRs] = await Promise.all([
          client.execute({
            sql: `
              SELECT id FROM capri_users
              WHERE LOWER(TRIM(REPLACE(username, '@', ''))) = ?
                 OR (email IS NOT NULL AND LOWER(TRIM(email)) = ?)
              LIMIT 1
            `,
            args: [cleanUsername, candidateEmail]
          }),
          client.execute({
            sql: `
              SELECT id FROM users
              WHERE LOWER(TRIM(REPLACE(username, '@', ''))) = ?
                 OR (email IS NOT NULL AND LOWER(TRIM(email)) = ?)
              LIMIT 1
            `,
            args: [cleanUsername, candidateEmail]
          }).catch(() => ({ rows: [] as any[] }))
        ]);

        if ((existingCapriRs.rows && existingCapriRs.rows.length > 0) || (existingUsersRs.rows && existingUsersRs.rows.length > 0)) {
          return res.status(409).json({ error: `O usuário "${cleanUsername}" já está cadastrado no sistema.` });
        }

        const nowIso = new Date().toISOString();
        const targetUid = `user_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        const passwordHash = hashPasswordScrypt(rawPassword);

        const pendingUserPayload = {
          id: targetUid,
          username: cleanUsername,
          email: candidateEmail,
          name: cleanFullName || cleanUsername,
          displayName: cleanFullName || cleanUsername,
          role: 'requester',
          cargo: 'Solicitante de Acesso',
          specialty: cleanFullName || cleanUsername,
          status: 'Pendente',
          ativo: false,
          isMaster: false,
          isAdmin: false,
          forcePasswordChange: false,
          useCustomPermissions: true,
          allowedModules: [],
          specialCapabilities: [],
          permissions: {},
          rdvAccess: {},
          createdAt: nowIso,
          updatedAt: nowIso
        };

        await client.execute({
          sql: `
            INSERT INTO capri_users (
              id, username, email, name, display_name, role, status,
              password_plain, force_password_change, use_custom_permissions,
              allowed_modules, special_capabilities, permissions, rdv_access,
              raw_data, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, 'requester', 'Pendente', ?, 0, 1, '[]', '[]', '{}', '{}', ?, ?, ?)
          `,
          args: [
            targetUid,
            cleanUsername,
            candidateEmail,
            cleanFullName || cleanUsername,
            cleanFullName || cleanUsername,
            passwordHash,
            JSON.stringify(pendingUserPayload),
            nowIso,
            nowIso
          ]
        });

        try {
          await client.execute({
            sql: `
              INSERT INTO users (
                id, username, email, name, role, active, permissions_json, password_hash, created_at, updated_at
              ) VALUES (?, ?, ?, ?, 'requester', 0, '{}', ?, ?, ?)
            `,
            args: [
              targetUid,
              cleanUsername,
              candidateEmail,
              cleanFullName || cleanUsername,
              passwordHash,
              nowIso,
              nowIso
            ]
          });
        } catch {
          // Tabela users opcional dependendo da migração — capri_users já é a fonte principal
        }

        const freshRs = await client.execute({
          sql: 'SELECT * FROM capri_users WHERE id = ? LIMIT 1',
          args: [targetUid]
        });
        const createdUser = freshRs.rows?.[0] ? mapTursoRowToUser(freshRs.rows[0]) : pendingUserPayload;

        return res.status(201).json({
          success: true,
          user: createdUser
        });
      }

      const authedUser = await authenticateAndLoadUser(req, client as any, body);
      if (!authedUser) {
        return res.status(401).json({ error: 'Sessão não autenticada. Faça login novamente.' });
      }

      if (rawAction === 'change_own_password') {
        const nextPass = String(body.newPassword || body.password || '').trim();
        if (nextPass.length < 3) {
          return res.status(400).json({ error: 'A nova senha deve ter pelo menos 3 caracteres.' });
        }
        if (nextPass === '000' || nextPass === '0000' || nextPass === '000000') {
          return res.status(400).json({ error: 'Escolha uma senha pessoal diferente da senha temporária padrão.' });
        }

        const nowIso = new Date().toISOString();
        const targetId = String(authedUser.id || '').trim();
        const targetUsername = normalizeUsernameValue(authedUser.username);

        const capriRs = await client.execute({
          sql: `
            SELECT * FROM capri_users
            WHERE id = ? OR LOWER(TRIM(REPLACE(username, '@', ''))) = ?
            LIMIT 1
          `,
          args: [targetId, targetUsername]
        });
        const capriRow: any = capriRs.rows?.[0] || null;
        if (!capriRow) {
          return res.status(404).json({ error: 'Usuário não localizado no Turso.' });
        }

        let capriRaw: Record<string, any> = {};
        try {
          if (capriRow.raw_data) capriRaw = JSON.parse(String(capriRow.raw_data));
        } catch { }
        delete capriRaw.password;
        delete capriRaw.senha;
        const nextCapriRaw = {
          ...capriRaw,
          forcePasswordChange: false,
          mustChangePassword: false,
          updatedAt: nowIso
        };

        const hashedNextPass = hashPasswordScrypt(nextPass);

        await client.execute({
          sql: `
            UPDATE capri_users
            SET password_plain = ?, force_password_change = 0, raw_data = ?, updated_at = ?
            WHERE id = ?
          `,
          args: [hashedNextPass, JSON.stringify(nextCapriRaw), nowIso, String(capriRow.id)]
        });

        try {
          const uRs = await client.execute({
            sql: `
              SELECT id, raw_data FROM users
              WHERE id = ? OR LOWER(TRIM(REPLACE(username, '@', ''))) = ?
              LIMIT 1
            `,
            args: [String(capriRow.id), targetUsername]
          });
          const uRow: any = uRs.rows?.[0];
          if (uRow) {
            let uRaw: Record<string, any> = {};
            try {
              if (uRow.raw_data) uRaw = JSON.parse(String(uRow.raw_data));
            } catch { }
            delete uRaw.password;
            delete uRaw.senha;
            const nextURaw = {
              ...uRaw,
              forcePasswordChange: false,
              mustChangePassword: false,
              updatedAt: nowIso
            };
            await client.execute({
              sql: `UPDATE users SET raw_data = ?, updated_at = ? WHERE id = ?`,
              args: [JSON.stringify(nextURaw), nowIso, String(uRow.id)]
            });
          }
        } catch (_) { }

        try {
          const dRs = await client.execute({
            sql: `SELECT doc_id, raw_data FROM capri_collection_docs WHERE collection_name = 'users' AND doc_id = ? LIMIT 1`,
            args: [String(capriRow.id)]
          });
          const dRow: any = dRs.rows?.[0];
          if (dRow?.raw_data) {
            const dRaw = JSON.parse(String(dRow.raw_data));
            delete dRaw.password;
            delete dRaw.senha;
            dRaw.forcePasswordChange = false;
            dRaw.mustChangePassword = false;
            dRaw.updatedAt = nowIso;
            await client.execute({
              sql: `UPDATE capri_collection_docs SET raw_data = ?, updated_at = ? WHERE collection_name = 'users' AND doc_id = ?`,
              args: [JSON.stringify(dRaw), nowIso, String(dRow.doc_id)]
            });
          }
        } catch (_) { }

        const freshRs = await client.execute({
          sql: `SELECT * FROM capri_users WHERE id = ? LIMIT 1`,
          args: [String(capriRow.id)]
        });
        const freshRow = freshRs.rows?.[0] || capriRow;

        return res.status(200).json({
          success: true,
          user: mapTursoRowToUser(freshRow)
        });
      }

      if (!authedUser.verifiedByToken) {
        return res.status(401).json({
          error: 'Token de sessão assinado obrigatório para esta operação. Faça login novamente.'
        });
      }

      if (!authedUser.isAdmin) {
        return res.status(403).json({
          error: 'Acesso negado (403): Apenas administradores podem alterar permissões ou redefinir senhas.'
        });
      }

      const action = req.method === 'DELETE'
        ? 'delete_user'
        : String(body.action || 'update_permissions').trim();
      const targetUserId = String(
        body.targetUserId || body.userId || body.uid || req.query?.userId || req.query?.id || ''
      ).trim();

      if (!targetUserId) {
        return res.status(400).json({ error: 'ID do usuário alvo (targetUserId) é obrigatório.' });
      }

      const incomingMeta = body.userSnapshot && typeof body.userSnapshot === 'object' ? body.userSnapshot : {};
      const hintUsername = normalizeUsernameValue(incomingMeta.username || body.username || req.query?.username || '');

      const existingRs = await client.execute({
        sql: `
          SELECT * FROM capri_users
          WHERE id = ?
             OR (? != '' AND LOWER(REPLACE(TRIM(username), '@', '')) = ?)
          LIMIT 1
        `,
        args: [targetUserId, hintUsername, hintUsername]
      });

      const existingRow: any = existingRs.rows?.[0] || null;
      const resolvedId = String(existingRow?.id || targetUserId);
      let existingRaw: Record<string, any> = {};
      try {
        if (existingRow?.raw_data) existingRaw = JSON.parse(String(existingRow.raw_data));
      } catch (_) { }

      const resolvedUsername = normalizeUsernameValue(
        existingRow?.username || incomingMeta.username || body.username || targetUserId
      );
      const resolvedEmail = normalizeEmailValue(
        existingRow?.email || incomingMeta.email || body.email || `${resolvedUsername}@caprinexus.local`
      );
      const resolvedName = String(existingRow?.name || incomingMeta.name || body.name || resolvedUsername);
      const resolvedDisplayName = String(
        existingRow?.display_name || incomingMeta.displayName || resolvedName
      );
      const resolvedRole = String(existingRow?.role || incomingMeta.role || 'requester');
      const requestedStatus = String(incomingMeta.status || body.status || '').trim();
      const resolvedStatus = requestedStatus || String(existingRow?.status || 'Ativo');
      const isResolvedInactive = ['inativo', 'bloqueado', 'pending', 'pendente', 'aguardando_liberacao'].includes(
        normalizeText(resolvedStatus)
      );
      const nowIso = new Date().toISOString();

      if (action === 'delete_user') {
        if (isProtectedMasterAccount(resolvedId, resolvedUsername, existingRaw)) {
          return res.status(403).json({
            error: 'Operação negada (403): Contas administrativas mestres não podem ser excluídas.'
          });
        }

        await client.execute({
          sql: `
            DELETE FROM capri_users
            WHERE id = ?
               OR (? != '' AND LOWER(TRIM(REPLACE(username, '@', ''))) = ?)
          `,
          args: [resolvedId, resolvedUsername, resolvedUsername]
        });

        await client.execute({
          sql: `
            DELETE FROM users
            WHERE id = ?
               OR (? != '' AND LOWER(TRIM(REPLACE(username, '@', ''))) = ?)
          `,
          args: [resolvedId, resolvedUsername, resolvedUsername]
        }).catch(() => { });

        try {
          await client.execute({
            sql: `DELETE FROM capri_collection_docs WHERE collection_name = 'users' AND doc_id = ?`,
            args: [resolvedId]
          });
          if (resolvedUsername) {
            const docsRs = await client.execute({
              sql: `SELECT doc_id, raw_data FROM capri_collection_docs WHERE collection_name = 'users'`,
              args: []
            });
            for (const row of docsRs.rows || []) {
              try {
                const parsed = (row as any).raw_data ? JSON.parse(String((row as any).raw_data)) : {};
                const docUname = normalizeUsernameValue(parsed.username || '');
                const docId = String((row as any).doc_id || '').trim();
                if (docId === resolvedId || String(parsed.id || '').trim() === resolvedId || (docUname && docUname === resolvedUsername)) {
                  await client.execute({
                    sql: `DELETE FROM capri_collection_docs WHERE collection_name = 'users' AND doc_id = ?`,
                    args: [docId]
                  });
                }
              } catch { }
            }
          }
        } catch { }

        return res.status(200).json({
          success: true,
          deletedUserId: resolvedId,
          deletedUsername: resolvedUsername
        });
      }

      if (action === 'update_status') {
        const nextStatus = requestedStatus || 'Ativo';
        const nextInactive = ['inativo', 'bloqueado', 'pending', 'pendente', 'aguardando_liberacao'].includes(
          normalizeText(nextStatus)
        );
        const existingAllowed = (() => {
          try { return JSON.parse(String(existingRow?.allowed_modules || '[]')); } catch { return []; }
        })();
        const existingCaps = (() => {
          try { return JSON.parse(String(existingRow?.special_capabilities || '[]')); } catch { return []; }
        })();
        const existingPerms = (() => {
          try { return JSON.parse(String(existingRow?.permissions || '{}')); } catch { return {}; }
        })();
        const existingRdv = (() => {
          try { return JSON.parse(String(existingRow?.rdv_access || '{}')); } catch { return {}; }
        })();

        const mergedRaw = {
          ...existingRaw,
          ...incomingMeta,
          id: resolvedId,
          username: resolvedUsername,
          email: resolvedEmail,
          name: resolvedName,
          displayName: resolvedDisplayName,
          role: resolvedRole,
          status: nextStatus,
          ativo: !nextInactive,
          bloqueado: normalizeText(nextStatus) === 'bloqueado',
          updatedAt: nowIso
        };
        delete mergedRaw.password;
        delete mergedRaw.senha;

        await client.execute({
          sql: `
            INSERT INTO capri_users (
              id, username, email, name, display_name, role, status,
              password_plain, force_password_change, use_custom_permissions,
              allowed_modules, special_capabilities, permissions, rdv_access,
              raw_data, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              status = excluded.status,
              raw_data = excluded.raw_data,
              updated_at = excluded.updated_at
          `,
          args: [
            resolvedId,
            resolvedUsername,
            resolvedEmail,
            resolvedName,
            resolvedDisplayName,
            resolvedRole,
            nextStatus,
            existingRow?.password_plain || null,
            Number(existingRow?.force_password_change || 0),
            Number(existingRow?.use_custom_permissions ?? 1),
            JSON.stringify(Array.isArray(existingAllowed) ? existingAllowed : []),
            JSON.stringify(Array.isArray(existingCaps) ? existingCaps : []),
            JSON.stringify(existingPerms && typeof existingPerms === 'object' ? existingPerms : {}),
            JSON.stringify(existingRdv && typeof existingRdv === 'object' ? existingRdv : {}),
            JSON.stringify(mergedRaw),
            String(existingRow?.created_at || nowIso),
            nowIso
          ]
        });

        await client.execute({
          sql: `
            UPDATE users
            SET active = ?, role = ?, raw_data = ?, updated_at = ?
            WHERE id = ? OR LOWER(REPLACE(TRIM(username), '@', '')) = ?
          `,
          args: [
            nextInactive ? 0 : 1,
            resolvedRole,
            JSON.stringify(mergedRaw),
            nowIso,
            resolvedId,
            resolvedUsername
          ]
        }).catch(() => { });

        const freshRs = await client.execute({
          sql: 'SELECT * FROM capri_users WHERE id = ? LIMIT 1',
          args: [resolvedId]
        });
        const updatedUser = freshRs.rows?.[0] ? mapTursoRowToUser(freshRs.rows[0]) : mergedRaw;

        return res.status(200).json({
          success: true,
          user: updatedUser
        });
      }

      if (action === 'reset_password') {
        if (isProtectedMasterAccount(resolvedId, resolvedUsername, existingRaw)) {
          return res.status(403).json({
            error: 'Operação negada (403): A senha do Administrador Master não pode ser redefinida por este fluxo.'
          });
        }

        const rawTemp = String(body.temporaryPassword || '000000').trim();
        const safeTemp = rawTemp === '000' || rawTemp === '0000' || rawTemp.length < 6 ? '000000' : rawTemp;

        const existingAllowed = (() => {
          try { return JSON.parse(String(existingRow?.allowed_modules || '[]')); } catch { return []; }
        })();
        const existingCaps = (() => {
          try { return JSON.parse(String(existingRow?.special_capabilities || '[]')); } catch { return []; }
        })();
        const existingPerms = (() => {
          try { return JSON.parse(String(existingRow?.permissions || '{}')); } catch { return {}; }
        })();
        const existingRdv = (() => {
          try { return JSON.parse(String(existingRow?.rdv_access || '{}')); } catch { return {}; }
        })();

        const mergedRaw = {
          ...existingRaw,
          ...incomingMeta,
          id: resolvedId,
          username: resolvedUsername,
          email: resolvedEmail,
          name: resolvedName,
          displayName: resolvedDisplayName,
          role: resolvedRole,
          status: resolvedStatus,
          forcePasswordChange: true,
          updatedAt: nowIso
        };
        delete mergedRaw.password;
        delete mergedRaw.senha;

        await client.execute({
          sql: `
            INSERT INTO capri_users (
              id, username, email, name, display_name, role, status,
              password_plain, force_password_change, use_custom_permissions,
              allowed_modules, special_capabilities, permissions, rdv_access,
              raw_data, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              password_plain = excluded.password_plain,
              force_password_change = 1,
              raw_data = excluded.raw_data,
              updated_at = excluded.updated_at
          `,
          args: [
            resolvedId,
            resolvedUsername,
            resolvedEmail,
            resolvedName,
            resolvedDisplayName,
            resolvedRole,
            resolvedStatus,
            safeTemp,
            Number(existingRow?.use_custom_permissions ?? 1),
            JSON.stringify(Array.isArray(existingAllowed) ? existingAllowed : []),
            JSON.stringify(Array.isArray(existingCaps) ? existingCaps : []),
            JSON.stringify(existingPerms && typeof existingPerms === 'object' ? existingPerms : {}),
            JSON.stringify(existingRdv && typeof existingRdv === 'object' ? existingRdv : {}),
            JSON.stringify(mergedRaw),
            String(existingRow?.created_at || nowIso),
            nowIso
          ]
        });

        const freshRs = await client.execute({
          sql: 'SELECT * FROM capri_users WHERE id = ? LIMIT 1',
          args: [resolvedId]
        });
        const updatedUser = freshRs.rows?.[0] ? mapTursoRowToUser(freshRs.rows[0]) : mergedRaw;

        return res.status(200).json({
          success: true,
          user: updatedUser
        });
      }

      // Ação padrão: update_permissions (UPSERT preservando campos omitidos e dados cadastrais)
      const hasAllowedModules = Object.prototype.hasOwnProperty.call(body, 'allowedModules');
      const hasSpecialCaps = Object.prototype.hasOwnProperty.call(body, 'specialCapabilities');
      const hasPermissions = Object.prototype.hasOwnProperty.call(body, 'permissions');
      const hasRdvAccess = Object.prototype.hasOwnProperty.call(body, 'rdvAccess');

      if (!hasAllowedModules && !hasSpecialCaps && !hasPermissions && !hasRdvAccess) {
        return res.status(400).json({ error: 'Nenhum campo de permissão informado para atualização.' });
      }

      const prevAllowed = (() => {
        try { return JSON.parse(String(existingRow?.allowed_modules || '[]')); } catch { return []; }
      })();
      const prevCaps = (() => {
        try { return JSON.parse(String(existingRow?.special_capabilities || '[]')); } catch { return []; }
      })();
      const prevPerms = (() => {
        try { return JSON.parse(String(existingRow?.permissions || '{}')); } catch { return {}; }
      })();
      const prevRdv = (() => {
        try { return JSON.parse(String(existingRow?.rdv_access || '{}')); } catch { return {}; }
      })();

      const nextAllowed = hasAllowedModules && Array.isArray(body.allowedModules)
        ? Array.from(new Set(body.allowedModules.filter((m: unknown) => typeof m === 'string' && m.trim()).map((m: string) => m.trim())))
        : (Array.isArray(prevAllowed) ? prevAllowed : []);

      const nextCaps = hasSpecialCaps && Array.isArray(body.specialCapabilities)
        ? Array.from(new Set(body.specialCapabilities.filter((c: unknown) => typeof c === 'string' && c.trim()).map((c: string) => c.trim())))
        : (Array.isArray(prevCaps) ? prevCaps : []);

      const nextPerms: Record<string, string[]> = {};
      if (hasPermissions && body.permissions && typeof body.permissions === 'object' && !Array.isArray(body.permissions)) {
        for (const [k, acts] of Object.entries(body.permissions)) {
          if (typeof k === 'string' && k.trim() && Array.isArray(acts)) {
            const cleanActs = acts.filter((a: unknown) => typeof a === 'string' && a.trim()) as string[];
            if (cleanActs.length > 0) nextPerms[k.trim()] = Array.from(new Set(cleanActs));
          }
        }
      } else if (!hasPermissions && prevPerms && typeof prevPerms === 'object') {
        Object.assign(nextPerms, prevPerms);
      }

      const nextRdv = hasRdvAccess && body.rdvAccess && typeof body.rdvAccess === 'object'
        ? { viajante: Boolean(body.rdvAccess.viajante), financeiro: Boolean(body.rdvAccess.financeiro) }
        : (prevRdv && typeof prevRdv === 'object' ? prevRdv : {});

      const mergedRaw = {
        ...existingRaw,
        ...incomingMeta,
        id: resolvedId,
        username: resolvedUsername,
        email: resolvedEmail,
        name: resolvedName,
        displayName: resolvedDisplayName,
        role: resolvedRole,
        status: resolvedStatus,
        ativo: !isResolvedInactive,
        bloqueado: normalizeText(resolvedStatus) === 'bloqueado',
        allowedModules: nextAllowed,
        specialCapabilities: nextCaps,
        permissions: nextPerms,
        rdvAccess: nextRdv,
        useCustomPermissions: true,
        updatedAt: nowIso
      };
      delete mergedRaw.password;
      delete mergedRaw.senha;

      await client.execute({
        sql: `
          INSERT INTO capri_users (
            id, username, email, name, display_name, role, status,
            password_plain, force_password_change, use_custom_permissions,
            allowed_modules, special_capabilities, permissions, rdv_access,
            raw_data, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            status = excluded.status,
            use_custom_permissions = 1,
            allowed_modules = excluded.allowed_modules,
            special_capabilities = excluded.special_capabilities,
            permissions = excluded.permissions,
            rdv_access = excluded.rdv_access,
            raw_data = excluded.raw_data,
            updated_at = excluded.updated_at
        `,
        args: [
          resolvedId,
          resolvedUsername,
          resolvedEmail,
          resolvedName,
          resolvedDisplayName,
          resolvedRole,
          resolvedStatus,
          existingRow?.password_plain || null,
          Number(existingRow?.force_password_change || 0),
          JSON.stringify(nextAllowed),
          JSON.stringify(nextCaps),
          JSON.stringify(nextPerms),
          JSON.stringify(nextRdv),
          JSON.stringify(mergedRaw),
          String(existingRow?.created_at || nowIso),
          nowIso
        ]
      });

      await client.execute({
        sql: `
          UPDATE users
          SET permissions_json = ?, raw_data = ?, updated_at = ?
          WHERE id = ? OR LOWER(REPLACE(TRIM(username), '@', '')) = ?
        `,
        args: [
          JSON.stringify(nextPerms),
          JSON.stringify(mergedRaw),
          nowIso,
          resolvedId,
          resolvedUsername
        ]
      }).catch(() => { });

      const freshRs = await client.execute({
        sql: 'SELECT * FROM capri_users WHERE id = ? LIMIT 1',
        args: [resolvedId]
      });
      const updatedUser = freshRs.rows?.[0] ? mapTursoRowToUser(freshRs.rows[0]) : mergedRaw;

      return res.status(200).json({
        success: true,
        user: updatedUser
      });
    } catch (error: any) {
      console.error('[API /api/user-access] Erro interno:', error);
      return res.status(500).json({
        error: error?.message || String(error)
      });
    }
  };
}

export default createUserAccessHandler(getTursoClient);

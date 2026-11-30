// api/turso.ts
// Vercel Serverless Function — Backend Seguro Oficial de Conexão com Turso libSQL
// Protege credenciais e isola operações SQL no ambiente do servidor.

import { createClient } from '@libsql/client/web';

export const config = {
  maxDuration: 20
};

const RAW_TURSO_URL = process.env.TURSO_DATABASE_URL || process.env.VITE_TURSO_DATABASE_URL || 'https://capri-nexus-db-wilianjcr.aws-us-east-1.turso.io';
const TURSO_URL = String(RAW_TURSO_URL).replace('libsql://', 'https://');
const TURSO_TOKEN = process.env.TURSO_AUTH_TOKEN || process.env.VITE_TURSO_AUTH_TOKEN || '';

const ALL_CHECKLIST_ACESSOS = ['portaria', 'balanca', 'armazem', 'qualidade', 'logistica'] as const;

interface VerifiedUserAuth {
  uid: string;
  email: string;
  username: string;
  role: string;
  isAdmin: boolean;
  allowedAcessos: string[];
}

function normalizeIdentityText(value: unknown): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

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
  'wilianjcr',
  'wilian',
  'pedro.silverio',
  'sergioti',
  'admin',
  'administrador'
]);

const ADMIN_EMAILS = new Set([
  'wilian@capricorniocoffees.com.br',
  'wilianjcr@caprinexus.local',
  'sergioti@caprinexus.local',
  'pedro.silverio@caprinexus.local',
  'pedro.silverio@capricorniocoffees.com.br'
]);

function verifyRequestUser(req: any, body?: any): VerifiedUserAuth | null {
  try {
    let userCtx: any = null;

    const rawHeader = req.headers?.['x-capri-user'] || req.headers?.['X-Capri-User'];
    if (typeof rawHeader === 'string' && rawHeader.trim()) {
      userCtx = JSON.parse(decodeURIComponent(rawHeader));
    } else if (body?.userContext && typeof body.userContext === 'object') {
      userCtx = body.userContext;
    } else if (typeof body?.userEmail === 'string' && body.userEmail.trim()) {
      userCtx = { email: body.userEmail };
    }

    if (!userCtx || typeof userCtx !== 'object') return null;

    const uid = String(userCtx.id || '').trim();
    const email = normalizeIdentityText(userCtx.email);
    const username = normalizeIdentityText(userCtx.username);
    const role = normalizeIdentityText(userCtx.role);
    const cargo = normalizeIdentityText(userCtx.cargo);
    const isMaster = Boolean(userCtx.isMaster);
    const permissions = (userCtx.permissions && typeof userCtx.permissions === 'object') ? userCtx.permissions : {};
    const allowedModules = Array.isArray(userCtx.allowedModules) ? userCtx.allowedModules : [];

    const isAdmin =
      ADMIN_ROLES.has(role) ||
      ADMIN_ROLES.has(cargo) ||
      isMaster ||
      ADMIN_USERNAMES.has(username) ||
      ADMIN_EMAILS.has(email) ||
      idIsAdmin(uid);

    if (isAdmin) {
      return { uid, email, username, role: 'admin', isAdmin: true, allowedAcessos: [...ALL_CHECKLIST_ACESSOS] };
    }

    const acessos = new Set<string>();
    if (ALL_CHECKLIST_ACESSOS.includes(role as any)) acessos.add(role);
    for (const ac of ALL_CHECKLIST_ACESSOS) {
      const key = `patio_checklist_${ac}`;
      if ((Array.isArray(permissions[key]) && permissions[key].length > 0) || allowedModules.includes(key)) {
        acessos.add(ac);
      }
    }

    return { uid, email, username, role, isAdmin: false, allowedAcessos: Array.from(acessos) };
  } catch {
    return null;
  }
}

function idIsAdmin(uid: string): boolean {
  const cleanId = normalizeIdentityText(uid);
  return cleanId === 'master_wilian_admin' || cleanId === 'user_pedro_silverio' || cleanId === 'user_sergio_ti';
}

function extractChecklistAcessoFromArgs(args: any[]): string {
  if (!Array.isArray(args)) return '';
  if (typeof args[2] === 'string' && ALL_CHECKLIST_ACESSOS.includes(args[2].toLowerCase() as any)) {
    return args[2].toLowerCase();
  }
  for (const arg of args) {
    if (typeof arg === 'string' && arg.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(arg);
        if (parsed && typeof parsed.acesso === 'string') {
          return parsed.acesso.toLowerCase().trim();
        }
      } catch (_) {}
    }
  }
  return '';
}

function filterChecklistRowsForUser(rows: any[], allowedAcessos: string[]): any[] {
  return rows.filter(row => {
    let acesso = typeof row?.acesso === 'string' ? row.acesso.toLowerCase().trim() : '';
    if (!acesso && row?.raw_data) {
      try {
        const parsed = JSON.parse(String(row.raw_data));
        acesso = String(parsed?.acesso || '').toLowerCase().trim();
      } catch (_) {}
    }
    return Boolean(acesso && allowedAcessos.includes(acesso));
  });
}

function normalizeUsernameValue(value: unknown): string {
  const trimmed = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/^@+/, '');
  if (!trimmed) return '';
  return trimmed.includes('@') ? trimmed.split('@')[0] : trimmed.replace(/\s+/g, '.');
}

function normalizeTempPassword(value: unknown): string {
  const raw = String(value ?? '');
  if (raw === '000' || raw === '0000' || raw === '000000') {
    return '000000';
  }
  return raw;
}

function isTemporaryPasswordValue(value: unknown): boolean {
  const raw = String(value ?? '');
  return raw === '000' || raw === '0000' || raw === '000000';
}

function isPasswordEquivalent(savedPass: unknown, inputPass: unknown): boolean {
  const saved = String(savedPass ?? '');
  const input = String(inputPass ?? '');
  if (!input) return false;
  if (saved && input === saved) return true;
  if (saved && isTemporaryPasswordValue(saved) && isTemporaryPasswordValue(input)) return true;
  if (!saved && isTemporaryPasswordValue(input)) return true;
  return false;
}

async function ensureUsersTable(client: ReturnType<typeof createClient>) {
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

let tursoClient: ReturnType<typeof createClient> | null = null;

function getClient() {
  if (!tursoClient && TURSO_URL && TURSO_TOKEN) {
    try {
      tursoClient = createClient({
        url: TURSO_URL,
        authToken: TURSO_TOKEN
      });
    } catch (err) {
      console.error('[API Turso] Erro ao instanciar cliente Turso no servidor:', err);
    }
  }
  return tursoClient;
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization, X-Capri-User'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const client = getClient();
  if (!client) {
    return res.status(500).json({ error: 'Configuração do banco Turso indisponível no servidor.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const { action, sql, args = [], statements = [], table, id, payload, userEmail } = body;

    // 1. Execução de instrução SQL parametrizada individual segura
    if (action === 'execute') {
      if (!sql || typeof sql !== 'string') {
        return res.status(400).json({ error: 'Instrução SQL obrigatória.' });
      }

      const lowerSql = sql.toLowerCase();
      const touchesChecklists = lowerSql.includes('patio_checklists');
      const isDdl = /^\s*create\s+(table|index)\s+if\s+not\s+exists/i.test(sql);

      let verifiedUser: VerifiedUserAuth | null = null;
      if (touchesChecklists && !isDdl) {
        verifiedUser = verifyRequestUser(req, body);
        if (!verifiedUser) {
          return res.status(401).json({ error: 'Autenticação obrigatória para acessar checklists do pátio.' });
        }
        if (/^\s*delete\s+/i.test(sql) && !verifiedUser.isAdmin) {
          return res.status(403).json({ error: 'Acesso negado (403): Apenas administradores podem excluir checklists.' });
        }
        if (/^\s*(insert|replace|update)\s+/i.test(sql) && !verifiedUser.isAdmin) {
          const targetAcesso = extractChecklistAcessoFromArgs(args);
          if (!targetAcesso || !verifiedUser.allowedAcessos.includes(targetAcesso)) {
            return res.status(403).json({ error: `Acesso negado (403): Seu perfil não possui permissão para gravar ou editar checklists do setor "${targetAcesso || 'desconhecido'}".` });
          }
        }
        if (/^\s*select\s+/i.test(sql) && !verifiedUser.isAdmin && verifiedUser.allowedAcessos.length === 0) {
          return res.status(403).json({ error: 'Acesso negado (403): Seu perfil não possui permissão para visualizar checklists do pátio.' });
        }
      }

      const result = await client.execute({ sql, args: Array.isArray(args) ? args : [] });
      let rows = result.rows;
      if (touchesChecklists && !isDdl && verifiedUser && !verifiedUser.isAdmin && /^\s*select\s+/i.test(sql)) {
        rows = filterChecklistRowsForUser(rows, verifiedUser.allowedAcessos);
      }

      return res.status(200).json({
        success: true,
        rows,
        columns: result.columns,
        rowsAffected: result.rowsAffected
      });
    }

    // 2. Execução de lote de instruções SQL (Batch)
    if (action === 'batch') {
      if (!Array.isArray(statements) || statements.length === 0) {
        return res.status(400).json({ error: 'Lista de statements obrigatória para batch.' });
      }
      const checklistStatements = statements.filter((s: any) => {
        const sSql = String(typeof s === 'string' ? s : s?.sql || '');
        return sSql.toLowerCase().includes('patio_checklists') && !/^\s*create\s+(table|index)\s+if\s+not\s+exists/i.test(sSql);
      });
      if (checklistStatements.length > 0) {
        const verifiedUser = verifyRequestUser(req, body);
        if (!verifiedUser) {
          return res.status(401).json({ error: 'Autenticação obrigatória para operar checklists do pátio.' });
        }
        if (!verifiedUser.isAdmin) {
          for (const st of checklistStatements) {
            const sSql = String(typeof st === 'string' ? st : st?.sql || '');
            const sArgs = typeof st === 'string' ? [] : (st?.args || []);
            if (/^\s*delete\s+/i.test(sSql)) {
              return res.status(403).json({ error: 'Acesso negado (403): Apenas administradores podem excluir checklists.' });
            }
            if (/^\s*(insert|replace|update)\s+/i.test(sSql)) {
              const targetAcesso = extractChecklistAcessoFromArgs(sArgs);
              if (!targetAcesso || !verifiedUser.allowedAcessos.includes(targetAcesso)) {
                return res.status(403).json({ error: `Acesso negado (403): Sem permissão para editar checklist de "${targetAcesso || 'desconhecido'}".` });
              }
            }
          }
        }
      }
      const results = await client.batch(statements);
      return res.status(200).json({ success: true, results });
    }

    // 3. Ações rápidas de leitura por tabela
    if (action === 'fetch_table') {
      if (!table) return res.status(400).json({ error: 'Tabela não informada.' });
      const safeTable = String(table).replace(/[^a-zA-Z0-9_]/g, '');
      let verifiedUser: VerifiedUserAuth | null = null;
      if (safeTable === 'patio_checklists') {
        verifiedUser = verifyRequestUser(req, body);
        if (!verifiedUser) {
          return res.status(401).json({ error: 'Autenticação obrigatória para consultar checklists.' });
        }
        if (!verifiedUser.isAdmin && verifiedUser.allowedAcessos.length === 0) {
          return res.status(403).json({ error: 'Acesso negado (403): Sem permissão para visualizar checklists.' });
        }
      }
      const limit = Number(body.limit) || 2000;
      const orderColumn = body.orderColumn ? String(body.orderColumn).replace(/[^a-zA-Z0-9_]/g, '') : null;
      const orderDir = body.orderDir === 'ASC' ? 'ASC' : 'DESC';

      let query = `SELECT * FROM ${safeTable}`;
      if (orderColumn) {
        query += ` ORDER BY ${orderColumn} ${orderDir}`;
      }
      query += ` LIMIT ${limit}`;

      const rs = await client.execute({ sql: query, args: [] });
      const rows = (safeTable === 'patio_checklists' && verifiedUser && !verifiedUser.isAdmin)
        ? filterChecklistRowsForUser(rs.rows, verifiedUser.allowedAcessos)
        : rs.rows;
      return res.status(200).json({ success: true, rows });
    }

    // 4. Ações rápidas de exclusão por ID
    if (action === 'delete_by_id') {
      if (!table || !id) return res.status(400).json({ error: 'Tabela e ID obrigatórios.' });
      const safeTable = String(table).replace(/[^a-zA-Z0-9_]/g, '');
      if (safeTable === 'patio_checklists') {
        const verifiedUser = verifyRequestUser(req, body);
        if (!verifiedUser) {
          return res.status(401).json({ error: 'Autenticação obrigatória.' });
        }
        if (!verifiedUser.isAdmin) {
          return res.status(403).json({ error: 'Acesso negado (403): Apenas administradores podem excluir checklists.' });
        }
      }
      await client.execute({
        sql: `DELETE FROM ${safeTable} WHERE id = ?`,
        args: [String(id)]
      });
      return res.status(200).json({ success: true, deletedId: id });
    }

    // 5. Upsert seguro de perfil de usuário no Turso (Fonte Oficial Unificada)
    if (action === 'upsert_user') {
      const verifiedUser = verifyRequestUser(req, body);
      const userData = payload && typeof payload === 'object' ? payload : null;
      if (!userData) {
        return res.status(400).json({ error: 'Dados do usuário obrigatórios para upsert_user.' });
      }
      const targetId = String(userData.id || id || '').trim();
      const isSelfUpdate = Boolean(verifiedUser && targetId && verifiedUser.uid === targetId);
      if (!verifiedUser || (!verifiedUser.isAdmin && !isSelfUpdate)) {
        return res.status(403).json({ error: 'Acesso negado (403): Apenas administradores podem cadastrar ou alterar perfis de usuários.' });
      }

      await ensureUsersTable(client);

      const cleanUsername = normalizeUsernameValue(userData.username || userData.email?.split('@')[0] || targetId);
      if (!cleanUsername) {
        return res.status(400).json({ error: 'Username obrigatório.' });
      }
      const cleanEmail = String(userData.email || `${cleanUsername}@caprinexus.local`).trim().toLowerCase();
      const nowIso = new Date().toISOString();

      // Busca registro existente por id ou username higienizado (com ou sem @)
      const existingRs = await client.execute({
        sql: "SELECT * FROM capri_users WHERE id = ? OR LOWER(REPLACE(TRIM(username), '@', '')) = ? LIMIT 1",
        args: [targetId || cleanUsername, cleanUsername]
      });
      const existingRow: any = existingRs.rows?.[0] || null;
      const resolvedId = String(targetId || existingRow?.id || `user_${Date.now()}`);

      const incomingPassword = userData.password !== undefined ? userData.password : userData.senha;
      const resolvedPassword = incomingPassword !== undefined && incomingPassword !== ''
        ? normalizeTempPassword(incomingPassword)
        : (existingRow?.password_plain ? String(existingRow.password_plain) : '000000');

      const forcePwdChange = userData.forcePasswordChange !== undefined
        ? (userData.forcePasswordChange ? 1 : 0)
        : (isTemporaryPasswordValue(resolvedPassword) ? 1 : Number(existingRow?.force_password_change || 0));

      const allowedModules = Array.isArray(userData.allowedModules)
        ? userData.allowedModules
        : (existingRow?.allowed_modules ? JSON.parse(String(existingRow.allowed_modules)) : []);
      const specialCapabilities = Array.isArray(userData.specialCapabilities)
        ? userData.specialCapabilities
        : (existingRow?.special_capabilities ? JSON.parse(String(existingRow.special_capabilities)) : []);
      const permissions = (userData.permissions && typeof userData.permissions === 'object')
        ? userData.permissions
        : (existingRow?.permissions ? JSON.parse(String(existingRow.permissions)) : {});
      const rdvAccess = (userData.rdvAccess && typeof userData.rdvAccess === 'object')
        ? userData.rdvAccess
        : (existingRow?.rdv_access ? JSON.parse(String(existingRow.rdv_access)) : {});

      const safeRawData = {
        ...(existingRow?.raw_data ? JSON.parse(String(existingRow.raw_data)) : {}),
        ...userData,
        id: resolvedId,
        username: cleanUsername,
        email: cleanEmail,
        allowedModules,
        specialCapabilities,
        permissions,
        rdvAccess,
        forcePasswordChange: Boolean(forcePwdChange),
        updatedAt: nowIso
      };
      delete safeRawData.password;
      delete safeRawData.senha;

      // Se havia registro com mesmo username e outro ID, remove o conflito antigo para manter unicidade
      if (existingRow && String(existingRow.id) !== resolvedId) {
        await client.execute({
          sql: 'DELETE FROM capri_users WHERE id = ?',
          args: [String(existingRow.id)]
        });
      }

      await client.execute({
        sql: `
          INSERT INTO capri_users (
            id, username, email, name, display_name, role, status,
            password_plain, force_password_change, use_custom_permissions,
            allowed_modules, special_capabilities, permissions, rdv_access,
            raw_data, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            username = excluded.username,
            email = excluded.email,
            name = excluded.name,
            display_name = excluded.display_name,
            role = excluded.role,
            status = excluded.status,
            password_plain = excluded.password_plain,
            force_password_change = excluded.force_password_change,
            use_custom_permissions = excluded.use_custom_permissions,
            allowed_modules = excluded.allowed_modules,
            special_capabilities = excluded.special_capabilities,
            permissions = excluded.permissions,
            rdv_access = excluded.rdv_access,
            raw_data = excluded.raw_data,
            updated_at = excluded.updated_at
        `,
        args: [
          resolvedId,
          cleanUsername,
          cleanEmail,
          String(userData.name || existingRow?.name || cleanUsername),
          String(userData.displayName || userData.name || existingRow?.display_name || cleanUsername),
          String(userData.role || existingRow?.role || 'requester'),
          String(userData.status || existingRow?.status || 'Ativo'),
          resolvedPassword,
          forcePwdChange,
          userData.useCustomPermissions !== undefined ? (userData.useCustomPermissions ? 1 : 0) : 1,
          JSON.stringify(allowedModules),
          JSON.stringify(specialCapabilities),
          JSON.stringify(permissions),
          JSON.stringify(rdvAccess),
          JSON.stringify(safeRawData),
          String(existingRow?.created_at || userData.createdAt || nowIso),
          nowIso
        ]
      });

      return res.status(200).json({ success: true, id: resolvedId, username: cleanUsername });
    }

    // 6. Redefinição administrativa de senha no Turso
    if (action === 'reset_user_password') {
      const verifiedUser = verifyRequestUser(req, body);
      if (!verifiedUser || !verifiedUser.isAdmin) {
        return res.status(403).json({ error: 'Acesso negado (403): Apenas administradores podem redefinir senhas.' });
      }
      const targetId = String(id || payload?.id || '').trim();
      const cleanUsername = normalizeUsernameValue(payload?.username || '');
      if (!targetId && !cleanUsername) {
        return res.status(400).json({ error: 'ID ou username do usuário obrigatório.' });
      }

      await ensureUsersTable(client);

      const newPass = normalizeTempPassword(payload?.temporaryPassword || '000000');
      const nowIso = new Date().toISOString();

      const rs = await client.execute({
        sql: "SELECT id FROM capri_users WHERE id = ? OR LOWER(REPLACE(TRIM(username), '@', '')) = ? LIMIT 1",
        args: [targetId || cleanUsername, cleanUsername || normalizeUsernameValue(targetId)]
      });

      if (rs.rows && rs.rows.length > 0) {
        const foundId = String(rs.rows[0].id);
        await client.execute({
          sql: `
            UPDATE capri_users
            SET username = REPLACE(LOWER(TRIM(username)), '@', ''),
                password_plain = ?,
                force_password_change = 1,
                updated_at = ?
            WHERE id = ?
          `,
          args: [newPass, nowIso, foundId]
        });
        return res.status(200).json({ success: true, id: foundId, temporaryPassword: newPass });
      }

      // Se o usuário ainda não existia no Turso (apenas no Firestore legado), cria o espelho se houver payload
      if (payload?.user && typeof payload.user === 'object') {
        const u = payload.user;
        const uName = normalizeUsernameValue(u.username || u.email?.split('@')[0] || targetId);
        const uEmail = String(u.email || `${uName}@caprinexus.local`).trim().toLowerCase();
        await client.execute({
          sql: `
            INSERT OR REPLACE INTO capri_users (
              id, username, email, name, display_name, role, status,
              password_plain, force_password_change, use_custom_permissions,
              allowed_modules, special_capabilities, permissions, rdv_access,
              raw_data, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?, ?, ?, ?, ?)
          `,
          args: [
            String(u.id || targetId),
            uName,
            uEmail,
            String(u.name || uName),
            String(u.displayName || u.name || uName),
            String(u.role || 'requester'),
            String(u.status || 'Ativo'),
            newPass,
            JSON.stringify(Array.isArray(u.allowedModules) ? u.allowedModules : []),
            JSON.stringify(Array.isArray(u.specialCapabilities) ? u.specialCapabilities : []),
            JSON.stringify(u.permissions || {}),
            JSON.stringify(u.rdvAccess || {}),
            JSON.stringify({ ...u, username: uName, email: uEmail, forcePasswordChange: true, updatedAt: nowIso }),
            String(u.createdAt || nowIso),
            nowIso
          ]
        });
        return res.status(200).json({ success: true, id: String(u.id || targetId), temporaryPassword: newPass });
      }

      return res.status(200).json({ success: true, notFoundInTurso: true, temporaryPassword: newPass });
    }

    // 7. Verificação oficial de login no Turso (antes de acusar "Usuário não cadastrado")
    if (action === 'verify_user_login') {
      const rawIdentity = String(body?.identity || '').trim().toLowerCase().replace(/^@+/, '');
      const cleanUsername = normalizeUsernameValue(rawIdentity);
      const passwordInput = String(body?.password || '');

      if (!rawIdentity) {
        return res.status(400).json({ error: 'Identidade obrigatória.' });
      }

      await ensureUsersTable(client);

      const rs = await client.execute({
        sql: `
          SELECT * FROM capri_users
          WHERE LOWER(REPLACE(TRIM(username), '@', '')) = ?
             OR LOWER(REPLACE(TRIM(username), '@', '')) = ?
             OR LOWER(TRIM(email)) = ?
          LIMIT 1
        `,
        args: [cleanUsername, rawIdentity, rawIdentity]
      });

      if (!rs.rows || rs.rows.length === 0) {
        return res.status(200).json({ success: true, found: false });
      }

      const row: any = rs.rows[0];
      const sanitizedRowUsername = normalizeUsernameValue(row.username || cleanUsername);
      if (row.username && String(row.username) !== sanitizedRowUsername) {
        await client.execute({
          sql: 'UPDATE capri_users SET username = ? WHERE id = ?',
          args: [sanitizedRowUsername, String(row.id)]
        }).catch(() => {});
      }
      const st = String(row.status || '').toLowerCase().trim();
      const isBlockedOrInactive = st === 'inativo' || st === 'bloqueado';
      const isPending = st === 'pending' || st === 'pendente' || st === 'aguardando_liberacao';

      if (isBlockedOrInactive || isPending) {
        return res.status(200).json({
          success: true,
          found: true,
          statusBlocked: true,
          status: row.status || 'Inativo'
        });
      }

      const passwordMatch = isPasswordEquivalent(row.password_plain, passwordInput);
      if (!passwordMatch) {
        return res.status(200).json({
          success: true,
          found: true,
          passwordMatch: false
        });
      }

      let rawExtra: any = {};
      try {
        if (row.raw_data) rawExtra = JSON.parse(String(row.raw_data));
      } catch (_) {}

      const allowedModules = (() => {
        try { return JSON.parse(String(row.allowed_modules || '[]')); } catch { return []; }
      })();
      const specialCapabilities = (() => {
        try { return JSON.parse(String(row.special_capabilities || '[]')); } catch { return []; }
      })();
      const permissions = (() => {
        try { return JSON.parse(String(row.permissions || '{}')); } catch { return {}; }
      })();
      const rdvAccess = (() => {
        try { return JSON.parse(String(row.rdv_access || '{}')); } catch { return {}; }
      })();

      const isMustChange = isTemporaryPasswordValue(passwordInput) || Boolean(Number(row.force_password_change));

      return res.status(200).json({
        success: true,
        found: true,
        passwordMatch: true,
        user: {
          ...rawExtra,
          id: String(row.id),
          username: sanitizedRowUsername,
          email: String(row.email || `${sanitizedRowUsername}@caprinexus.local`),
          name: String(row.name || sanitizedRowUsername),
          displayName: String(row.display_name || row.name || sanitizedRowUsername),
          role: String(row.role || 'requester'),
          status: String(row.status || 'Ativo'),
          useCustomPermissions: Boolean(Number(row.use_custom_permissions ?? 1)),
          allowedModules: Array.isArray(allowedModules) ? allowedModules : [],
          specialCapabilities: Array.isArray(specialCapabilities) ? specialCapabilities : [],
          permissions: (permissions && typeof permissions === 'object') ? permissions : {},
          rdvAccess: (rdvAccess && typeof rdvAccess === 'object') ? rdvAccess : {},
          forcePasswordChange: isMustChange
        }
      });
    }

    // 8. Listagem segura de perfis salvos no Turso para o painel administrativo
    if (action === 'fetch_users') {
      const verifiedUser = verifyRequestUser(req, body);
      if (!verifiedUser || !verifiedUser.isAdmin) {
        return res.status(403).json({ error: 'Acesso negado (403): Apenas administradores podem listar usuários.' });
      }
      await ensureUsersTable(client);
      const rs = await client.execute({
        sql: 'SELECT * FROM capri_users ORDER BY LOWER(TRIM(name)) ASC, LOWER(TRIM(username)) ASC',
        args: []
      });
      const users = (rs.rows || []).map((row: any) => {
        let rawExtra: any = {};
        try {
          if (row.raw_data) rawExtra = JSON.parse(String(row.raw_data));
        } catch (_) {}
        const allowedModules = (() => {
          try { return JSON.parse(String(row.allowed_modules || '[]')); } catch { return []; }
        })();
        const specialCapabilities = (() => {
          try { return JSON.parse(String(row.special_capabilities || '[]')); } catch { return []; }
        })();
        const permissions = (() => {
          try { return JSON.parse(String(row.permissions || '{}')); } catch { return {}; }
        })();
        const rdvAccess = (() => {
          try { return JSON.parse(String(row.rdv_access || '{}')); } catch { return {}; }
        })();
        delete rawExtra.password;
        delete rawExtra.senha;
        const cleanRowUname = normalizeUsernameValue(row.username);
        return {
          ...rawExtra,
          id: String(row.id),
          username: cleanRowUname,
          email: String(row.email || `${cleanRowUname}@caprinexus.local`),
          name: String(row.name || cleanRowUname),
          displayName: String(row.display_name || row.name || cleanRowUname),
          role: String(row.role || 'requester'),
          status: String(row.status || 'Ativo'),
          useCustomPermissions: Boolean(Number(row.use_custom_permissions ?? 1)),
          allowedModules: Array.isArray(allowedModules) ? allowedModules : [],
          specialCapabilities: Array.isArray(specialCapabilities) ? specialCapabilities : [],
          permissions: (permissions && typeof permissions === 'object') ? permissions : {},
          rdvAccess: (rdvAccess && typeof rdvAccess === 'object') ? rdvAccess : {},
          forcePasswordChange: Boolean(Number(row.force_password_change)),
          updatedAt: String(row.updated_at || '')
        };
      });
      return res.status(200).json({ success: true, users });
    }

    // 9. Espelhamento seguro em lote (INSERT OR IGNORE) de usuários existentes sem alterar IDs, senhas ou permissões já salvas
    if (action === 'sync_users_snapshot') {
      const verifiedUser = verifyRequestUser(req, body);
      if (!verifiedUser || !verifiedUser.isAdmin) {
        return res.status(403).json({ error: 'Acesso negado (403): Apenas administradores podem sincronizar usuários.' });
      }
      const list = Array.isArray(payload?.users) ? payload.users : [];
      if (list.length === 0) {
        return res.status(200).json({ success: true, inserted: 0 });
      }
      await ensureUsersTable(client);
      const nowIso = new Date().toISOString();
      let inserted = 0;

      for (const u of list) {
        if (!u || !u.id) continue;
        const cleanU = normalizeUsernameValue(u.username || u.email?.split('@')[0] || u.id);
        if (!cleanU) continue;
        const cleanEmail = String(u.email || `${cleanU}@caprinexus.local`).trim().toLowerCase();
        const allowedMods = Array.isArray(u.allowedModules) ? u.allowedModules : [];
        const specialCaps = Array.isArray(u.specialCapabilities) ? u.specialCapabilities : [];
        const perms = (u.permissions && typeof u.permissions === 'object') ? u.permissions : {};
        const rdvAcc = (u.rdvAccess && typeof u.rdvAccess === 'object') ? u.rdvAccess : {};
        const safeRaw = { ...u, id: String(u.id), username: cleanU, email: cleanEmail };
        delete safeRaw.password;
        delete safeRaw.senha;

        try {
          const r = await client.execute({
            sql: `
              INSERT OR IGNORE INTO capri_users (
                id, username, email, name, display_name, role, status,
                password_plain, force_password_change, use_custom_permissions,
                allowed_modules, special_capabilities, permissions, rdv_access,
                raw_data, created_at, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
            args: [
              String(u.id),
              cleanU,
              cleanEmail,
              String(u.name || cleanU),
              String(u.displayName || u.name || cleanU),
              String(u.role || 'requester'),
              String(u.status || 'Ativo'),
              String(u.password || u.senha || '000000'),
              u.forcePasswordChange ? 1 : 0,
              u.useCustomPermissions !== undefined ? (u.useCustomPermissions ? 1 : 0) : 1,
              JSON.stringify(allowedMods),
              JSON.stringify(specialCaps),
              JSON.stringify(perms),
              JSON.stringify(rdvAcc),
              JSON.stringify(safeRaw),
              String(u.createdAt || nowIso),
              String(u.updatedAt || nowIso)
            ]
          });
          if (r.rowsAffected > 0) inserted++;
        } catch (_) {}
      }

      return res.status(200).json({ success: true, inserted });
    }

    return res.status(400).json({ error: `Ação "${action}" não reconhecida.` });
  } catch (err: any) {
    console.error('[API Turso] Erro de execução SQL:', err);
    return res.status(500).json({
      error: err?.message || 'Falha ao executar operação no banco Turso.'
    });
  }
}

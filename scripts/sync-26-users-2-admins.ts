// scripts/sync-26-users-2-admins.ts
// Consolida exatamente 26 usuários ativos (operacionais) + 2 administradores (developments + pedro.silverio)
// no novo banco Turso (caprinexus-caprinexusteam), desativando wilianjcr e contas de teste.

import fs from 'node:fs';
import path from 'node:path';
import { createClient, type InStatement } from '@libsql/client/web';

function loadEnvFile(filePath: string) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf-8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.resolve(process.cwd(), 'api/.env.local'));
loadEnvFile(path.resolve(process.cwd(), '.env.local'));
loadEnvFile(path.resolve(process.cwd(), '.env'));

const RAW_URL = process.env.NEW_TURSO_DATABASE_URL || process.env.TURSO_DATABASE_URL || '';
const AUTH_TOKEN = process.env.NEW_TURSO_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN || '';

if (!RAW_URL || !AUTH_TOKEN) {
  console.error('[SYNC-26+2] ERRO: NEW_TURSO_DATABASE_URL / TURSO_DATABASE_URL ou token ausente.');
  process.exit(1);
}

const TURSO_URL = String(RAW_URL).replace('libsql://', 'https://');

function normalizeText(value: unknown): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizeUsername(raw: unknown, emailFallback?: unknown, idFallback?: unknown): string {
  const s = String(raw || '').trim().toLowerCase().replace(/^@+/, '');
  if (s) return s.includes('@') ? s.split('@')[0] : s.replace(/\s+/g, '.');
  const em = String(emailFallback || '').trim().toLowerCase();
  if (em && em.includes('@')) return em.split('@')[0];
  return String(idFallback || '').trim().toLowerCase();
}

function loadUsersFromBackup(): any[] {
  const backupsDir = path.resolve(process.cwd(), 'backups');
  const candidates = [
    path.join(backupsDir, 'caprinexus_full_firestore_dump.json'),
    ...fs
      .readdirSync(backupsDir)
      .filter(f => /^backup_capri_nexus_manual_.*\.json$/i.test(f))
      .map(f => path.join(backupsDir, f))
  ];
  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    const list = parsed?.collections?.users || parsed?.tabelas?.users;
    if (Array.isArray(list) && list.length > 0) {
      console.log(`[SYNC-26+2] Fonte JSON: ${path.relative(process.cwd(), filePath)} (${list.length} registros brutos)`);
      return list;
    }
  }
  throw new Error('Nenhum arquivo de backup JSON com coleção users encontrado em backups/.');
}

function isInactiveTestOrLegacy(uname: string, email: string): boolean {
  const norm = normalizeText(uname);
  const normEmail = normalizeText(email);
  return (
    norm === 'wilianjcr' ||
    norm === 'wilian' ||
    norm === 'testecheck' ||
    norm.startsWith('teste') ||
    normEmail.includes('wilian') ||
    normEmail.includes('testecheck')
  );
}

function isPedroAdmin(uname: string, email: string): boolean {
  const norm = normalizeText(uname);
  const normEmail = normalizeText(email);
  return (
    norm === 'pedro.silverio' ||
    norm === 'pedrosilverio' ||
    normEmail === 'pedro.silverio@capricorniocoffees.com.br'
  );
}

async function main() {
  const rawUsers = loadUsersFromBackup();
  const client = createClient({ url: TURSO_URL, authToken: AUTH_TOKEN });
  const nowIso = new Date().toISOString();

  // Deduplica por username normalizado
  const byUsername = new Map<string, any>();
  for (const u of rawUsers) {
    const uname = normalizeUsername(u.username || u.login, u.email, u.id);
    if (!uname) continue;
    const prev = byUsername.get(uname);
    // Prefere o registro mais recente ou com mais permissões
    if (!prev || Object.keys(u.permissions || {}).length >= Object.keys(prev.permissions || {}).length) {
      byUsername.set(uname, u);
    }
  }

  // Garante conta Master Admin developments@capricorniocoffees.com.br
  const existingDev = byUsername.get('developments') || {};
  byUsername.set('developments', {
    ...existingDev,
    id: 'master_developments_admin',
    username: 'developments',
    email: 'developments@capricorniocoffees.com.br',
    name: 'CapriNexus Admin (Developments)',
    displayName: 'CapriNexus Admin (Developments)',
    role: 'admin',
    isMaster: true,
    isAdmin: true
  });

  // Consulta IDs já existentes no Turso para evitar colisões
  const existingUsersRs = await client.execute({ sql: `SELECT id, username FROM users` });
  const existingUserIdByUname = new Map<string, string>();
  const existingUnameById = new Map<string, string>();
  for (const r of existingUsersRs.rows || []) {
    const rid = String((r as any).id || '').trim();
    const runame = normalizeUsername((r as any).username, '', rid);
    if (rid && runame) {
      existingUserIdByUname.set(runame, rid);
      existingUnameById.set(rid, runame);
    }
  }

  const existingCapriRs = await client.execute({ sql: `SELECT id, username FROM capri_users` });
  const existingCapriIdByUname = new Map<string, string>();
  for (const r of existingCapriRs.rows || []) {
    const rid = String((r as any).id || '').trim();
    const runame = normalizeUsername((r as any).username, '', rid);
    if (rid && runame) existingCapriIdByUname.set(runame, rid);
  }

  const userStmts: InStatement[] = [];
  const capriStmts: InStatement[] = [];
  const docStmts: InStatement[] = [];

  for (const [uname, u] of byUsername.entries()) {
    const email = String(u.email || `${uname}@caprinexus.local`).trim().toLowerCase();
    const isDev = uname === 'developments';
    const isPedro = isPedroAdmin(uname, email);
    const isDeactivated = !isDev && !isPedro && isInactiveTestOrLegacy(uname, email);

    const activeInt = isDeactivated ? 0 : 1;
    const statusStr = isDeactivated ? 'Inativo' : 'Ativo';
    const isAdmin = isDev || isPedro;
    const isMaster = isDev;

    // Preserva perfil setorial se não for admin nem legado/teste; garante exatamente 2 admins
    const rawRole = String(u.role || 'operador').trim().toLowerCase();
    const finalRole = isAdmin
      ? 'admin'
      : (rawRole === 'admin' || rawRole === 'adm' || rawRole === 'master' || isDeactivated ? 'operador' : rawRole || 'operador');

    const fullName = isDev
      ? 'CapriNexus Admin (Developments)'
      : String(u.name || u.displayName || uname).trim();
    const permissions = u.permissions && typeof u.permissions === 'object' && !Array.isArray(u.permissions) ? u.permissions : {};
    const allowedModules: string[] = Array.isArray(u.allowedModules)
      ? Array.from(new Set([...u.allowedModules, ...Object.keys(permissions).filter(k => Array.isArray(permissions[k]) && permissions[k].length > 0)]))
      : Object.keys(permissions).filter(k => Array.isArray(permissions[k]) && permissions[k].length > 0);
    const specialCapabilities: string[] = Array.isArray(u.specialCapabilities) ? u.specialCapabilities : [];
    const rdvAccess = u.rdvAccess && typeof u.rdvAccess === 'object' ? u.rdvAccess : {};
    const passwordHashOrPlain = u.passwordHash || u.password_hash || u.password || u.senha || null;

    const rawId = String(u.id || `user_${uname}`).trim();
    const userTableId = existingUserIdByUname.get(uname) || (existingUnameById.has(rawId) ? `user_${uname}` : rawId);
    const capriTableId = existingCapriIdByUname.get(uname) || userTableId;

    const payload = {
      ...u,
      id: userTableId,
      username: uname,
      email,
      name: fullName,
      displayName: fullName,
      role: finalRole,
      active: activeInt === 1,
      ativo: activeInt === 1,
      status: statusStr,
      isMaster,
      isAdmin,
      allowedModules,
      specialCapabilities,
      permissions,
      rdvAccess,
      updatedAt: nowIso
    };
    const rawJson = JSON.stringify(payload);

    userStmts.push({
      sql: `
        INSERT INTO users (id, username, email, name, role, active, permissions_json, raw_data, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          username = excluded.username,
          email = excluded.email,
          name = excluded.name,
          role = excluded.role,
          active = excluded.active,
          permissions_json = excluded.permissions_json,
          raw_data = excluded.raw_data,
          updated_at = excluded.updated_at
      `,
      args: [userTableId, uname, email, fullName, finalRole, activeInt, JSON.stringify(permissions), rawJson, nowIso]
    });

    capriStmts.push({
      sql: `
        INSERT INTO capri_users (
          id, username, email, name, display_name, role, status, password_plain,
          force_password_change, use_custom_permissions, allowed_modules,
          special_capabilities, permissions, rdv_access, raw_data, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          username = excluded.username,
          email = excluded.email,
          name = excluded.name,
          display_name = excluded.display_name,
          role = excluded.role,
          status = excluded.status,
          password_plain = COALESCE(excluded.password_plain, capri_users.password_plain),
          use_custom_permissions = excluded.use_custom_permissions,
          allowed_modules = excluded.allowed_modules,
          special_capabilities = excluded.special_capabilities,
          permissions = excluded.permissions,
          rdv_access = excluded.rdv_access,
          raw_data = excluded.raw_data,
          updated_at = excluded.updated_at
      `,
      args: [
        capriTableId, uname, email, fullName, fullName, finalRole, statusStr,
        passwordHashOrPlain ? String(passwordHashOrPlain) : null,
        u.forcePasswordChange ? 1 : 0, isAdmin ? 0 : (u.useCustomPermissions === false ? 0 : 1),
        JSON.stringify(allowedModules), JSON.stringify(specialCapabilities),
        JSON.stringify(permissions), JSON.stringify(rdvAccess),
        rawJson, String(u.createdAt || nowIso), nowIso
      ]
    });

    docStmts.push({
      sql: `
        INSERT INTO capri_collection_docs (collection_name, doc_id, area, status, created_at, updated_at, raw_data)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(collection_name, doc_id) DO UPDATE SET
          status = excluded.status, updated_at = excluded.updated_at, raw_data = excluded.raw_data
      `,
      args: ['users', userTableId, null, statusStr, String(u.createdAt || nowIso), nowIso, rawJson]
    });
  }

  // Também garante que qualquer linha extra em users/capri_users de wilianjcr/testecheck seja desativada
  userStmts.push({
    sql: `UPDATE users SET active = 0, role = 'operador' WHERE lower(username) IN ('wilianjcr', 'wilian', 'testecheck') OR lower(email) LIKE '%wilian%'`,
    args: []
  });
  capriStmts.push({
    sql: `UPDATE capri_users SET status = 'Inativo', role = 'operador' WHERE lower(username) IN ('wilianjcr', 'wilian', 'testecheck') OR lower(email) LIKE '%wilian%'`,
    args: []
  });

  for (let i = 0; i < userStmts.length; i += 20) await client.batch(userStmts.slice(i, i + 20), 'write');
  for (let i = 0; i < capriStmts.length; i += 20) await client.batch(capriStmts.slice(i, i + 20), 'write');
  for (let i = 0; i < docStmts.length; i += 20) await client.batch(docStmts.slice(i, i + 20), 'write');

  console.log('\n=== AGRUPAMENTO FINAL: SELECT role, active, COUNT(*) FROM users ===');
  const grpRs = await client.execute({
    sql: `SELECT role, active, COUNT(*) as total FROM users GROUP BY role, active ORDER BY active DESC, role ASC`
  });
  for (const r of grpRs.rows || []) {
    console.log(`- role=${(r as any).role} | active=${(r as any).active} | total=${(r as any).total}`);
  }

  console.log('\n=== LISTA COMPLETA DE USUÁRIOS ATIVOS (active = 1) ===');
  const activeRs = await client.execute({
    sql: `SELECT username, name, email, role FROM users WHERE active = 1 ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, username ASC`
  });
  let idx = 1;
  for (const r of activeRs.rows || []) {
    console.log(`${String(idx++).padStart(2, '0')}. [${(r as any).role}] ${(r as any).username} — ${(r as any).name} (${(r as any).email})`);
  }
}

main().catch((err) => {
  console.error('[SYNC-26+2] Erro:', err);
  process.exit(1);
});

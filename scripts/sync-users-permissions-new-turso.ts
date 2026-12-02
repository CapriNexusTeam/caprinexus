// scripts/sync-users-permissions-new-turso.ts
// Sincroniza os 38 usuários (com permissões, módulos, capacidades e rdvAccess)
// do backup JSON / capri_collection_docs para a tabela tipada `capri_users`
// no novo banco Turso (NEW_TURSO_DATABASE_URL / NEW_TURSO_AUTH_TOKEN em api/.env.local).

import fs from 'node:fs';
import path from 'node:path';
import { createClient, type Client, type InStatement } from '@libsql/client/web';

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

function normalizeUsername(raw: unknown, emailFallback?: unknown, idFallback?: unknown): string {
  const s = String(raw || '').trim().toLowerCase().replace(/^@+/, '');
  if (s) return s.includes('@') ? s.split('@')[0] : s.replace(/\s+/g, '.');
  const em = String(emailFallback || '').trim().toLowerCase();
  if (em && em.includes('@')) return em.split('@')[0];
  return String(idFallback || '').trim().toLowerCase();
}

function normalizeText(value: unknown): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

async function ensureCapriUsersTable(client: Client): Promise<void> {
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

function loadUsersFromBackupJson(): any[] | null {
  const backupsDir = path.resolve(process.cwd(), 'backups');
  if (!fs.existsSync(backupsDir)) return null;

  const dumpPath = path.join(backupsDir, 'caprinexus_full_firestore_dump.json');
  if (fs.existsSync(dumpPath)) {
    const parsed = JSON.parse(fs.readFileSync(dumpPath, 'utf-8'));
    if (Array.isArray(parsed?.collections?.users) && parsed.collections.users.length > 0) {
      return parsed.collections.users;
    }
  }

  const manualFiles = fs
    .readdirSync(backupsDir)
    .filter(f => /^backup_capri_nexus_manual_.*\.json$/i.test(f))
    .map(f => ({ fullPath: path.join(backupsDir, f), mtimeMs: fs.statSync(path.join(backupsDir, f)).mtimeMs }))
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  for (const file of manualFiles) {
    const parsed = JSON.parse(fs.readFileSync(file.fullPath, 'utf-8'));
    const list = parsed?.collections?.users || parsed?.tabelas?.users;
    if (Array.isArray(list) && list.length > 0) {
      console.log(`Fonte de usuários carregada: ${file.fullPath} (${list.length} registros)`);
      return list;
    }
  }
  return null;
}

async function main() {
  loadEnvFile(path.resolve(process.cwd(), 'api', '.env.local'));
  loadEnvFile(path.resolve(process.cwd(), '.env.local'));
  loadEnvFile(path.resolve(process.cwd(), '.env'));

  const tursoUrl = process.env.NEW_TURSO_DATABASE_URL || process.env.TURSO_DATABASE_URL;
  const tursoToken = process.env.NEW_TURSO_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN;

  if (!tursoUrl || !tursoToken) {
    throw new Error('Variáveis NEW_TURSO_DATABASE_URL e NEW_TURSO_AUTH_TOKEN não encontradas em api/.env.local.');
  }

  const client = createClient({ url: tursoUrl, authToken: tursoToken });
  await ensureCapriUsersTable(client);

  let sourceUsers = loadUsersFromBackupJson();
  if (!sourceUsers || sourceUsers.length === 0) {
    const rsDocs = await client.execute({
      sql: `SELECT doc_id, raw_data FROM capri_collection_docs WHERE collection_name = 'users'`,
      args: []
    });
    sourceUsers = (rsDocs.rows || []).map((r: any) => {
      const parsed = r.raw_data ? JSON.parse(String(r.raw_data)) : {};
      return { id: String(r.doc_id || parsed.id || ''), ...parsed };
    });
    console.log(`Fonte de usuários carregada de capri_collection_docs: ${sourceUsers.length} registros`);
  }

  if (!sourceUsers || sourceUsers.length === 0) {
    throw new Error('Nenhum usuário encontrado para sincronizar.');
  }

  const existingRs = await client.execute({
    sql: 'SELECT id, username, password_plain, created_at FROM capri_users',
    args: []
  });
  const existingByUsername = new Map<string, { id: string; password_plain: string | null; created_at: string | null }>();
  const existingById = new Map<string, { id: string; password_plain: string | null; created_at: string | null }>();
  for (const r of existingRs.rows || []) {
    const id = String(r.id);
    const uname = normalizeUsername(r.username);
    const info = {
      id,
      password_plain: r.password_plain ? String(r.password_plain) : null,
      created_at: r.created_at ? String(r.created_at) : null
    };
    existingById.set(id, info);
    if (uname) existingByUsername.set(uname, info);
  }

  const nowIso = new Date().toISOString();
  const dedupedByUsername = new Map<string, any>();
  for (const rawUser of sourceUsers) {
    const username = normalizeUsername(rawUser.username, rawUser.email, rawUser.id);
    if (!username) continue;
    const prev = dedupedByUsername.get(username);
    if (!prev) {
      dedupedByUsername.set(username, rawUser);
    } else {
      const prevMods = Array.isArray(prev.allowedModules) ? prev.allowedModules.length : 0;
      const curMods = Array.isArray(rawUser.allowedModules) ? rawUser.allowedModules.length : 0;
      const prevPerms = prev.permissions && typeof prev.permissions === 'object' ? Object.keys(prev.permissions).length : 0;
      const curPerms = rawUser.permissions && typeof rawUser.permissions === 'object' ? Object.keys(rawUser.permissions).length : 0;
      if (curMods + curPerms >= prevMods + prevPerms) {
        dedupedByUsername.set(username, { ...prev, ...rawUser });
      } else {
        dedupedByUsername.set(username, { ...rawUser, ...prev });
      }
    }
  }

  const statements: InStatement[] = [];
  const summary: Array<{
    username: string;
    role: string;
    status: string;
    modulos: number;
    permissoesKeys: number;
  }> = [];

  for (const [username, rawUser] of dedupedByUsername.entries()) {
    const existingByU = existingByUsername.get(username);
    const existingByI = existingById.get(String(rawUser.id || ''));
    const existing = existingByU || existingByI;
    const resolvedId = existing?.id || String(rawUser.id || `user_${username}`).trim();

    const normUser = normalizeText(username);
    const isPedroAdmin = normUser === 'pedro.silverio' || normUser === 'pedrosilverio';
    const isWilianMaster = normUser === 'wilianjcr' || normUser === 'wilian';
    const isSergioAdmin = normUser === 'sergioti';

    const permissions: Record<string, string[]> =
      rawUser.permissions && typeof rawUser.permissions === 'object' && !Array.isArray(rawUser.permissions)
        ? rawUser.permissions
        : {};
    const rawAllowedModules: string[] = Array.isArray(rawUser.allowedModules) ? rawUser.allowedModules : [];
    const allowedModules: string[] = Array.from(
      new Set([
        ...rawAllowedModules,
        ...Object.keys(permissions).filter(k => Array.isArray(permissions[k]) && permissions[k].length > 0)
      ])
    );
    const specialCapabilities: string[] = Array.isArray(rawUser.specialCapabilities) ? rawUser.specialCapabilities : [];
    const rdvAccess: Record<string, boolean> =
      rawUser.rdvAccess && typeof rawUser.rdvAccess === 'object' && !Array.isArray(rawUser.rdvAccess)
        ? rawUser.rdvAccess
        : {};

    const resolvedRole = isPedroAdmin || isWilianMaster || isSergioAdmin
      ? 'admin'
      : String(rawUser.role || 'requester').trim() || 'requester';

    const resolvedStatus = isPedroAdmin || isWilianMaster || isSergioAdmin
      ? 'Ativo'
      : (rawUser.ativo === false || rawUser.active === false || normalizeText(rawUser.status) === 'inativo'
          ? 'Inativo'
          : (normalizeText(rawUser.status) === 'bloqueado' ? 'Bloqueado' : 'Ativo'));

    const useCustomPermissions = rawUser.useCustomPermissions !== false ? 1 : 0;
    const forcePasswordChange = rawUser.forcePasswordChange ? 1 : 0;
    const resolvedEmail = String(rawUser.email || `${username}@caprinexus.local`).trim().toLowerCase();
    const resolvedName = String(rawUser.name || rawUser.displayName || username).trim();
    const resolvedDisplayName = String(rawUser.displayName || rawUser.name || username).trim();
    const createdAt = String(existing?.created_at || rawUser.createdAt || rawUser.criadoEm || nowIso);
    const updatedAt = String(rawUser.updatedAt || nowIso);

    const rawDataPayload = {
      ...rawUser,
      id: resolvedId,
      username,
      email: resolvedEmail,
      name: resolvedName,
      displayName: resolvedDisplayName,
      role: resolvedRole,
      status: resolvedStatus,
      ativo: resolvedStatus === 'Ativo',
      isMaster: isWilianMaster || isPedroAdmin || Boolean(rawUser.isMaster),
      isAdmin: isWilianMaster || isPedroAdmin || isSergioAdmin || resolvedRole === 'admin',
      useCustomPermissions: Boolean(useCustomPermissions),
      allowedModules,
      specialCapabilities,
      permissions,
      rdvAccess,
      updatedAt
    };
    delete (rawDataPayload as any).password;
    delete (rawDataPayload as any).senha;

    statements.push({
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
        username,
        resolvedEmail,
        resolvedName,
        resolvedDisplayName,
        resolvedRole,
        resolvedStatus,
        existing?.password_plain || null,
        forcePasswordChange,
        useCustomPermissions,
        JSON.stringify(allowedModules),
        JSON.stringify(specialCapabilities),
        JSON.stringify(permissions),
        JSON.stringify(rdvAccess),
        JSON.stringify(rawDataPayload),
        createdAt,
        updatedAt
      ]
    });

    summary.push({
      username,
      role: resolvedRole,
      status: resolvedStatus,
      modulos: allowedModules.length,
      permissoesKeys: Object.keys(permissions).length
    });
  }

  for (let i = 0; i < statements.length; i += 15) {
    await client.batch(statements.slice(i, i + 15), 'write');
  }

  // Conferência direta na tabela capri_users
  const checkRs = await client.execute({
    sql: 'SELECT COUNT(*) as total FROM capri_users',
    args: []
  });
  const totalInTable = Number((checkRs.rows?.[0] as any)?.total || 0);

  console.log(`\nTotal sincronizado na tabela capri_users: ${totalInTable} usuários`);
  console.log('Username | Role | Status | Módulos | Chaves de Permissão');
  for (const s of summary) {
    console.log(`${s.username} | ${s.role} | ${s.status} | ${s.modulos} | ${s.permissoesKeys}`);
  }
  process.exit(0);
}

main().catch(err => {
  console.error('[Sync Users Permissions -> Novo Turso] Erro:', err?.message || err);
  process.exit(1);
});

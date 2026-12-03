// scripts/unprotect-pedro-turso.ts
// Remove isMaster/protected de pedro.silvério/pedro.silverio em users e capri_users,
// mantendo apenas developments@capricorniocoffees.com.br como Administrador Master protegido.

import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@libsql/client/web';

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

const RAW_URL = process.env.NEW_TURSO_DATABASE_URL || process.env.TURSO_DATABASE_URL || '';
const AUTH_TOKEN = process.env.NEW_TURSO_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN || '';

if (!RAW_URL || !AUTH_TOKEN) {
  console.error('[UNPROTECT-PEDRO] ERRO: URL ou token Turso não configurado.');
  process.exit(1);
}

const TURSO_URL = String(RAW_URL).replace('libsql://', 'https://');

async function main() {
  const client = createClient({ url: TURSO_URL, authToken: AUTH_TOKEN });
  const nowIso = new Date().toISOString();

  // 1. Rebaixa pedro.silvério / pedro.silverio em users, capri_users e capri_collection_docs
  const pedroUsers = await client.execute({
    sql: `SELECT id, username, permissions_json, raw_data FROM users WHERE LOWER(REPLACE(TRIM(username), '@', '')) IN ('pedro.silvério', 'pedro.silverio') OR LOWER(username) LIKE '%pedro%'`
  });
  for (const row of pedroUsers.rows || []) {
    let raw: Record<string, any> = {};
    try {
      raw = row.raw_data ? JSON.parse(String(row.raw_data)) : {};
    } catch {}
    let perms: Record<string, string[]> = {};
    try {
      perms = row.permissions_json ? JSON.parse(String(row.permissions_json)) : (raw.permissions || {});
    } catch {}

    // Remove eventuais wildcards '*' ou 'ALL'
    const cleanPerms: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(perms || {})) {
      if (k === '*' || k.toUpperCase() === 'ALL') continue;
      if (Array.isArray(v) && v.length > 0) cleanPerms[k] = v;
    }
    const rawMods: string[] = Array.isArray(raw.allowedModules) ? raw.allowedModules : [];
    const cleanMods = Array.from(
      new Set([
        ...rawMods.filter(m => m && m !== '*' && m.toUpperCase() !== 'ALL'),
        ...Object.keys(cleanPerms)
      ])
    );

    const updatedRaw = {
      ...raw,
      role: 'operador',
      isMaster: false,
      isAdmin: false,
      protected: false,
      active: true,
      ativo: true,
      status: 'Ativo',
      useCustomPermissions: true,
      permissions: cleanPerms,
      allowedModules: cleanMods,
      updatedAt: nowIso
    };
    const rawJson = JSON.stringify(updatedRaw);
    const permsJson = JSON.stringify(cleanPerms);
    const modsJson = JSON.stringify(cleanMods);

    await client.execute({
      sql: `UPDATE users SET role = 'operador', active = 1, permissions_json = ?, raw_data = ?, updated_at = ? WHERE id = ?`,
      args: [permsJson, rawJson, nowIso, String(row.id)]
    });
    await client.execute({
      sql: `UPDATE capri_users SET role = 'operador', status = 'Ativo', use_custom_permissions = 1, allowed_modules = ?, permissions = ?, raw_data = ?, updated_at = ? WHERE id = ? OR LOWER(username) LIKE '%pedro%'`,
      args: [modsJson, permsJson, rawJson, nowIso, String(row.id)]
    });
    await client.execute({
      sql: `UPDATE capri_collection_docs SET status = 'Ativo', raw_data = ?, updated_at = ? WHERE collection_name = 'users' AND (doc_id = ? OR LOWER(raw_data) LIKE '%pedro.silv%')`,
      args: [rawJson, nowIso, String(row.id)]
    });
  }

  // 2. Garante que developments permanece como único Master Admin (role = 'admin', isMaster = true, active = 1)
  const devRs = await client.execute({
    sql: `SELECT id, username, raw_data FROM users WHERE LOWER(username) = 'developments' OR LOWER(email) = 'developments@capricorniocoffees.com.br'`
  });
  for (const row of devRs.rows || []) {
    let raw: Record<string, any> = {};
    try {
      raw = row.raw_data ? JSON.parse(String(row.raw_data)) : {};
    } catch {}
    const updatedRaw = {
      ...raw,
      role: 'admin',
      isMaster: true,
      isAdmin: true,
      protected: true,
      active: true,
      ativo: true,
      status: 'Ativo',
      updatedAt: nowIso
    };
    const rawJson = JSON.stringify(updatedRaw);

    await client.execute({
      sql: `UPDATE users SET role = 'admin', active = 1, raw_data = ?, updated_at = ? WHERE id = ?`,
      args: [rawJson, nowIso, String(row.id)]
    });
    await client.execute({
      sql: `UPDATE capri_users SET role = 'admin', status = 'Ativo', raw_data = ?, updated_at = ? WHERE id = ? OR LOWER(username) = 'developments'`,
      args: [rawJson, nowIso, String(row.id)]
    });
  }

  // 3. Conferência final
  const checkRs = await client.execute({
    sql: `
      SELECT username, name AS full_name, role, active, permissions_json,
             json_extract(raw_data, '$.isMaster') AS is_master
      FROM users
      WHERE LOWER(username) LIKE '%pedro%' OR LOWER(username) LIKE '%developments%'
      ORDER BY username ASC
    `
  });
  console.log('\n=== CONFERÊNCIA FINAL NO NOVO TURSO ===');
  for (const r of checkRs.rows || []) {
    let modCount = 0;
    let modList: string[] = [];
    try {
      const p = JSON.parse(String((r as any).permissions_json || '{}'));
      modList = Object.keys(p);
      modCount = modList.length;
    } catch {}
    console.log({
      username: (r as any).username,
      full_name: (r as any).full_name,
      role: (r as any).role,
      active: (r as any).active,
      isMaster: Boolean(Number((r as any).is_master)),
      modulesCount: modCount,
      modulesSample: modList.slice(0, 8)
    });
  }
}

main().catch((err) => {
  console.error('[UNPROTECT-PEDRO] Erro:', err);
  process.exit(1);
});

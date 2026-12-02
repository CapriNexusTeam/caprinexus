// scripts/reactivate-wilian-turso.ts
// Reativa o perfil do Wilian (active = 1, role = 'operador', isMaster = false) no novo Turso.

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
  console.error('[REACTIVATE-WILIAN] ERRO: URL ou token Turso não configurado.');
  process.exit(1);
}

const TURSO_URL = String(RAW_URL).replace('libsql://', 'https://');

async function main() {
  const client = createClient({ url: TURSO_URL, authToken: AUTH_TOKEN });
  const nowIso = new Date().toISOString();

  await client.execute({
    sql: `UPDATE users SET active = 1, role = 'operador', updated_at = ? WHERE LOWER(REPLACE(username, '@', '')) LIKE '%wilian%'`,
    args: [nowIso]
  });

  await client.execute({
    sql: `UPDATE capri_users SET status = 'Ativo', role = 'operador', use_custom_permissions = 1, updated_at = ? WHERE LOWER(REPLACE(username, '@', '')) LIKE '%wilian%'`,
    args: [nowIso]
  });

  const rs = await client.execute({
    sql: `SELECT id, username, email, role, active, raw_data FROM users WHERE LOWER(REPLACE(username, '@', '')) LIKE '%wilian%'`
  });

  for (const row of rs.rows || []) {
    let raw: Record<string, any> = {};
    try {
      raw = row.raw_data ? JSON.parse(String(row.raw_data)) : {};
    } catch {}
    const updatedRaw = {
      ...raw,
      role: 'operador',
      active: true,
      ativo: true,
      status: 'Ativo',
      isMaster: false,
      isAdmin: false,
      useCustomPermissions: true,
      updatedAt: nowIso
    };
    const rawJson = JSON.stringify(updatedRaw);

    await client.execute({
      sql: `UPDATE users SET raw_data = ? WHERE id = ?`,
      args: [rawJson, String(row.id)]
    });
    await client.execute({
      sql: `UPDATE capri_users SET raw_data = ? WHERE id = ? OR LOWER(REPLACE(username, '@', '')) = ?`,
      args: [rawJson, String(row.id), String(row.username).toLowerCase()]
    });
  }

  const checkRs = await client.execute({
    sql: `SELECT id, username, email, role, active FROM users WHERE LOWER(REPLACE(username, '@', '')) LIKE '%wilian%'`
  });
  console.log('[REACTIVATE-WILIAN] Resultado em users:', checkRs.rows);
}

main().catch((err) => {
  console.error('[REACTIVATE-WILIAN] Erro:', err);
  process.exit(1);
});

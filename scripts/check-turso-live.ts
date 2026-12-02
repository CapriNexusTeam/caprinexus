// scripts/check-turso-live.ts
// Verifica contagens diretas no novo banco Turso (api/.env.local) e testa a resposta de produção na Vercel.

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

const RAW_URL = process.env.TURSO_DATABASE_URL || process.env.NEW_TURSO_DATABASE_URL || '';
const AUTH_TOKEN = process.env.TURSO_AUTH_TOKEN || process.env.NEW_TURSO_AUTH_TOKEN || '';

async function main() {
  if (!RAW_URL || !AUTH_TOKEN) {
    console.error('[CHECK] ERRO: TURSO_DATABASE_URL / NEW_TURSO_DATABASE_URL ou token ausente em api/.env.local.');
    process.exit(1);
  }

  const url = String(RAW_URL).replace('libsql://', 'https://');
  const client = createClient({ url, authToken: AUTH_TOKEN });

  console.log('=== 1. VERIFICAÇÃO DIRETA NO TURSO (api/.env.local) ===');
  console.log(`URL conectada: ${url}`);
  console.log(`Token prefixo: ${AUTH_TOKEN.slice(0, 14)}... (len=${AUTH_TOKEN.length})`);

  const tables = [
    'users',
    'capri_users',
    'boletim_producao',
    'patio_documentacao',
    'ordens_servico',
    'almoxarifado_itens',
    'capri_collection_docs'
  ];

  for (const tbl of tables) {
    const rs = await client.execute({ sql: `SELECT COUNT(*) AS total FROM ${tbl}` });
    console.log(`- ${tbl}: ${Number((rs.rows?.[0] as any)?.total || 0)}`);
  }

  const first5Rs = await client.execute({
    sql: `SELECT username, email, role, active FROM users ORDER BY username ASC LIMIT 5`
  });
  console.log('\nPrimeiros 5 usernames na tabela users:');
  for (const r of first5Rs.rows || []) {
    console.log(`  - ${(r as any).username} | ${(r as any).email} | role=${(r as any).role} | active=${(r as any).active}`);
  }

  const wilianUsersRs = await client.execute({
    sql: `SELECT id, username, role, active, permissions_json, updated_at FROM users WHERE lower(username) LIKE '%wilian%'`
  });
  const wilianCapriRs = await client.execute({
    sql: `SELECT id, username, role, status, use_custom_permissions, allowed_modules, permissions, updated_at FROM capri_users WHERE lower(username) LIKE '%wilian%'`
  });
  console.log('\n[WILIAN em users]:', wilianUsersRs.rows);
  console.log('[WILIAN em capri_users]:', wilianCapriRs.rows);

  console.log('\n=== 2. TESTE DE PRODUÇÃO NA VERCEL ===');
  const capriHeader = encodeURIComponent(
    JSON.stringify({
      id: 'user_pedro_silverio',
      username: 'pedro.silvério',
      email: 'pedro.silverio@capricorniocoffees.com.br',
      role: 'admin',
      isMaster: false
    })
  );
  const endpoints = [
    {
      name: 'GET /api/users (sem header)',
      url: 'https://caprinexus.vercel.app/api/users',
      init: { method: 'GET' }
    },
    {
      name: 'GET /api/users (com X-Capri-User pedro.silvério)',
      url: 'https://caprinexus.vercel.app/api/users',
      init: { method: 'GET', headers: { 'X-Capri-User': capriHeader } }
    },
    {
      name: 'GET /api/user-access (com X-Capri-User pedro.silvério)',
      url: 'https://caprinexus.vercel.app/api/user-access',
      init: { method: 'GET', headers: { 'X-Capri-User': capriHeader } }
    },
    {
      name: 'POST /api/turso (COUNT users)',
      url: 'https://caprinexus.vercel.app/api/turso',
      init: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Capri-User': capriHeader },
        body: JSON.stringify({ action: 'execute', sql: 'SELECT COUNT(*) AS total FROM users', args: [] })
      }
    }
  ];

  for (const ep of endpoints) {
    try {
      const res = await fetch(ep.url, ep.init);
      const bodyText = await res.text();
      console.log(`\n[${ep.name}] HTTP ${res.status} ${res.statusText}`);
      try {
        console.log(JSON.stringify(JSON.parse(bodyText), null, 2));
      } catch {
        console.log(bodyText.slice(0, 500));
      }
    } catch (err: any) {
      console.error(`[${ep.name}] Erro de rede:`, err?.message || err);
    }
  }
}

main().catch((err) => {
  console.error('[CHECK] Falha:', err);
  process.exit(1);
});

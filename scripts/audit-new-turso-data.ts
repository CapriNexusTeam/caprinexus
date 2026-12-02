// scripts/audit-new-turso-data.ts
// Auditoria 100% somente leitura das contagens reais no novo Turso (NEW_TURSO_* / TURSO_*).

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
loadEnvFile(path.resolve(process.cwd(), '.env'));

const RAW_URL =
  process.env.NEW_TURSO_DATABASE_URL ||
  process.env.TURSO_DATABASE_URL ||
  '';
const AUTH_TOKEN =
  process.env.NEW_TURSO_AUTH_TOKEN ||
  process.env.TURSO_AUTH_TOKEN ||
  '';

if (!RAW_URL || !AUTH_TOKEN) {
  console.error('[AUDIT] ERRO: NEW_TURSO_DATABASE_URL / NEW_TURSO_AUTH_TOKEN não definidos.');
  process.exit(1);
}

const URL = String(RAW_URL).replace('libsql://', 'https://');

const TARGET_TYPED_TABLES = [
  'boletim_producao',
  'users',
  'patio_documentacao',
  'patio_veiculos',
  'patio_motoristas',
  'ordens_servico',
  'almoxarifado_itens',
  'almoxarifado_movimentacoes',
  'nc_ac2_records',
  'horas_extras_colaboradores',
  'rdv_records'
];

async function main() {
  const client = createClient({ url: URL, authToken: AUTH_TOKEN });
  console.log(`[AUDIT] Conectado a: ${URL}\n`);

  const tablesRs = await client.execute({
    sql: `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_litestream_%' ORDER BY name ASC`
  });
  const existingTables = new Set((tablesRs.rows || []).map((r: any) => String(r.name)));

  console.log('=== TABELAS TIPADAS SOLICITADAS ===');
  for (const tbl of TARGET_TYPED_TABLES) {
    if (!existingTables.has(tbl)) {
      console.log(`- ${tbl}: (tabela não existe)`);
      continue;
    }
    const rs = await client.execute({ sql: `SELECT COUNT(*) AS total FROM ${tbl}` });
    const total = Number((rs.rows?.[0] as any)?.total || 0);
    console.log(`- ${tbl}: ${total}`);
  }

  if (existingTables.has('users')) {
    const activeRs = await client.execute({
      sql: `SELECT COUNT(*) AS ativos FROM users WHERE active = 1 OR active IS NULL`
    });
    const devRs = await client.execute({
      sql: `SELECT id, email, name, role, active FROM users WHERE lower(email) = 'developments@capricorniocoffees.com.br'`
    });
    console.log(`\n[USERS] Ativos: ${Number((activeRs.rows?.[0] as any)?.ativos || 0)}`);
    console.log(`[USERS] developments@capricorniocoffees.com.br:`, devRs.rows?.[0] || 'NÃO ENCONTRADO');
  }

  if (existingTables.has('capri_users')) {
    const capriUsersCount = await client.execute({ sql: `SELECT COUNT(*) AS total FROM capri_users` });
    const devCapriRs = await client.execute({
      sql: `SELECT id, username, email, name, role, status FROM capri_users WHERE lower(email) = 'developments@capricorniocoffees.com.br'`
    });
    console.log(`[CAPRI_USERS] Total: ${Number((capriUsersCount.rows?.[0] as any)?.total || 0)}`);
    console.log(`[CAPRI_USERS] developments@capricorniocoffees.com.br:`, devCapriRs.rows?.[0] || 'NÃO ENCONTRADO');
  }

  if (existingTables.has('capri_collection_docs')) {
    const devDocRs = await client.execute({
      sql: `SELECT doc_id, raw_data FROM capri_collection_docs WHERE collection_name = 'users' AND lower(raw_data) LIKE '%developments%'`
    });
    console.log(`[CAPRI_COLLECTION_DOCS users] Busca por 'developments': ${devDocRs.rows?.length || 0} match(es)`);
    for (const r of devDocRs.rows || []) {
      console.log(`  - doc_id=${(r as any).doc_id}`);
    }
  }

  console.log('\n=== SCHEMAS DAS TABELAS TIPADAS A ESPELHAR ===');
  for (const tbl of ['boletim_producao', 'users', 'capri_users', 'patio_documentacao', 'patio_veiculos', 'patio_motoristas', 'patio_checklists', 'audit_logs']) {
    if (!existingTables.has(tbl)) continue;
    const infoRs = await client.execute({ sql: `PRAGMA table_info(${tbl})` });
    const cols = (infoRs.rows || []).map((r: any) => `${r.name}(${r.type})`).join(', ');
    console.log(`- ${tbl}: ${cols}`);
  }

  console.log('\n=== CAPRI_COLLECTION_DOCS (POR COLLECTION_NAME) ===');
  if (existingTables.has('capri_collection_docs')) {
    const docsRs = await client.execute({
      sql: `SELECT collection_name, COUNT(*) AS total FROM capri_collection_docs GROUP BY collection_name ORDER BY total DESC, collection_name ASC`
    });
    let sumDocs = 0;
    for (const row of docsRs.rows || []) {
      const col = String((row as any).collection_name);
      const tot = Number((row as any).total || 0);
      sumDocs += tot;
      console.log(`- ${col}: ${tot}`);
    }
    console.log(`TOTAL capri_collection_docs: ${sumDocs}`);
  } else {
    console.log('(tabela capri_collection_docs não existe)');
  }

  console.log('\n=== TODAS AS TABELAS EXISTENTES NO BANCO ===');
  for (const tbl of Array.from(existingTables)) {
    if (!/^[a-zA-Z0-9_]+$/.test(tbl)) continue;
    const rs = await client.execute({ sql: `SELECT COUNT(*) AS total FROM ${tbl}` });
    const total = Number((rs.rows?.[0] as any)?.total || 0);
    console.log(`- ${tbl}: ${total}`);
  }
}

main().catch((err) => {
  console.error('[AUDIT] Falha:', err);
  process.exit(1);
});

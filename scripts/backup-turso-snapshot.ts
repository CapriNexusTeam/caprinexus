// scripts/backup-turso-snapshot.ts
// Script 100% somente leitura para exportar snapshot completo de todas as tabelas do Turso libSQL.
// Uso: $env:TURSO_AUTH_TOKEN="seu_token"; npx tsx scripts/backup-turso-snapshot.ts

import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@libsql/client/web';

const RAW_TURSO_URL =
  process.env.TURSO_DATABASE_URL ||
  process.env.VITE_TURSO_DATABASE_URL ||
  'https://capri-nexus-db-wilianjcr.aws-us-east-1.turso.io';
const TURSO_URL = String(RAW_TURSO_URL).replace('libsql://', 'https://');
const TURSO_TOKEN = process.env.TURSO_AUTH_TOKEN || process.env.VITE_TURSO_AUTH_TOKEN || '';

function formatTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
}

async function main() {
  if (!TURSO_TOKEN) {
    console.error('[Backup Turso] ERRO: TURSO_AUTH_TOKEN não definido no ambiente.');
    console.error('Defina TURSO_AUTH_TOKEN (ou VITE_TURSO_AUTH_TOKEN) e execute novamente.');
    process.exit(1);
  }

  const client = createClient({
    url: TURSO_URL,
    authToken: TURSO_TOKEN
  });

  const tablesRs = await client.execute({
    sql: `
      SELECT name
      FROM sqlite_master
      WHERE type = 'table'
        AND name NOT LIKE 'sqlite_%'
        AND name NOT LIKE '_litestream_%'
      ORDER BY name ASC
    `
  });

  const tableNames = (tablesRs.rows || []).map((r: any) => String(r.name)).filter(Boolean);
  const tablesData: Record<string, any[]> = {};
  const counts: Record<string, number> = {};

  for (const tableName of tableNames) {
    if (!/^[a-zA-Z0-9_]+$/.test(tableName)) continue;
    const rs = await client.execute({ sql: `SELECT * FROM ${tableName}` });
    const rows = rs.rows || [];
    tablesData[tableName] = rows;
    counts[tableName] = rows.length;
  }

  const backupsDir = path.resolve(process.cwd(), 'backups');
  if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true });
  }

  const fileName = `turso-snapshot-${formatTimestamp(new Date())}.json`;
  const outPath = path.join(backupsDir, fileName);

  const payload = {
    generatedAt: new Date().toISOString(),
    tursoUrl: TURSO_URL,
    tableCount: tableNames.length,
    counts,
    tables: tablesData
  };

  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), 'utf-8');

  console.log(`[Backup Turso] Snapshot salvo em: ${outPath}`);
  console.log('[Backup Turso] Contagem de registros por tabela:');
  for (const [tbl, total] of Object.entries(counts)) {
    console.log(`  - ${tbl}: ${total}`);
  }
}

main().catch(err => {
  console.error('[Backup Turso] Falha ao gerar snapshot:', err);
  process.exit(1);
});

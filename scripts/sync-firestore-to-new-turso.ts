// scripts/sync-firestore-to-new-turso.ts
// 1. Carrega .env.local / api/.env.local / .env e lê NEW_TURSO_DATABASE_URL / NEW_TURSO_AUTH_TOKEN (ou TURSO_*).
// 2. Lê os dados do Firestore usando apenas o firebaseConfig público (try/catch por coleção).
// 3. Salva backup integral em backups/firestore-snapshot-2026-12-02.json e importa idempotentemente para o Turso.

import fs from 'node:fs';
import path from 'node:path';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';
import { createClient } from '@libsql/client/web';
import { firebaseConfig } from '../src/services/firebaseConfig';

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

export const ALL_FIRESTORE_COLLECTIONS = [
  'patio_documentacao',
  'patio_veiculos',
  'patio_motoristas',
  'patio_logistica_sugestoes',
  'patio_logistica_logs',
  'boletim_producao',
  'warehouse_sugestoes',
  'warehouse_logs',
  'almoxarifado_itens',
  'almoxarifado_movimentacoes',
  'almoxarifado_solicitacoes',
  'almoxarifado_config',
  'ordens_servico',
  'manutencao_config',
  'maintenance_plans',
  'system_config',
  'inventario_patrimonial',
  'setores_patrimoniais',
  'patrimonio_ativos',
  'patrimonio_locais',
  'assets',
  'capricornio_assets',
  'nc_ac2_records',
  'ncs',
  'rebeneficio_guias',
  'rebeneficio_producao',
  'rebeneficio_logs',
  'rebeneficio_sugestoes',
  'rebeneficio_notificacoes',
  'rebeneficio_cadastros',
  'controle_goteiras',
  'goteiras',
  'pluviometro_registros',
  'controle_goteiras_logs',
  'controle_goteiras_sugestoes',
  'controle_goteiras_notificacoes',
  'projetos_pdca_counters',
  'consumo_glp',
  'cafe_terceiros',
  'controle_lotes_balanca',
  'controle_lotes_sugestoes',
  'controle_lotes_logs',
  'paletizacao_sugestoes',
  'paletizacao_logs',
  'movimentacao_carga',
  'movimentacao_carga_tickets',
  'nuvem_ideias',
  'nuvem_ideias_sugestoes',
  'nuvem_ideias_logs',
  'absenteismo_registros',
  'absenteismo_ferias',
  'absenteismo_desligados',
  'absences',
  'horas_extras',
  'horas_extras_colaboradores',
  'horas_extras_sugestoes',
  'horas_extras_logs',
  'avaliacao_desempenho',
  'users',
  'usuarios',
  'audit_logs',
  'tickets'
] as const;

async function applyTursoSchema(client: ReturnType<typeof createClient>) {
  const schemaPath = path.resolve(process.cwd(), 'scripts/schema-turso-zero-firebase.sql');
  const rawSql = fs.readFileSync(schemaPath, 'utf-8');
  const cleanedSql = rawSql
    .split(/\r?\n/)
    .filter(line => !line.trim().startsWith('--'))
    .join('\n');
  const statements = cleanedSql
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0);

  for (const stmt of statements) {
    await client.execute({ sql: stmt });
  }
}

async function main() {
  loadEnvFile(path.resolve(process.cwd(), '.env.local'));
  loadEnvFile(path.resolve(process.cwd(), 'api', '.env.local'));
  loadEnvFile(path.resolve(process.cwd(), '.env'));

  const rawTursoUrl =
    process.env.NEW_TURSO_DATABASE_URL ||
    process.env.TURSO_DATABASE_URL ||
    process.env.VITE_TURSO_DATABASE_URL ||
    '';
  const tursoUrl = String(rawTursoUrl).replace('libsql://', 'https://');
  const tursoToken =
    process.env.NEW_TURSO_AUTH_TOKEN ||
    process.env.TURSO_AUTH_TOKEN ||
    process.env.VITE_TURSO_AUTH_TOKEN ||
    '';

  if (!tursoUrl || !tursoToken) {
    throw new Error(
      'Credenciais do novo Turso ausentes. Defina NEW_TURSO_DATABASE_URL e NEW_TURSO_AUTH_TOKEN no .env.local.'
    );
  }

  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }
  const firestore = firebase.firestore();

  const collections: Record<string, Array<{ id: string; data: Record<string, any> }>> = {};
  const backupCounts: Record<string, number> = {};
  const readErrors: Record<string, string> = {};

  for (const colName of ALL_FIRESTORE_COLLECTIONS) {
    try {
      const snap = await firestore.collection(colName).get();
      const docs = snap.docs.map(d => ({
        id: d.id,
        data: d.data() || {}
      }));
      collections[colName] = docs;
      backupCounts[colName] = docs.length;
    } catch (err: any) {
      collections[colName] = [];
      backupCounts[colName] = 0;
      const errMsg = err?.code || err?.message || String(err);
      readErrors[colName] = errMsg;
      console.warn(`[Firestore] Aviso ao ler '${colName}': ${errMsg}`);
    }
  }

  const backupsDir = path.resolve(process.cwd(), 'backups');
  fs.mkdirSync(backupsDir, { recursive: true });
  const backupFile = path.join(backupsDir, 'firestore-snapshot-2026-12-02.json');

  fs.writeFileSync(
    backupFile,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        projectId: firebaseConfig.projectId,
        counts: backupCounts,
        readErrors,
        collections
      },
      null,
      2
    ),
    'utf-8'
  );

  const client = createClient({ url: tursoUrl, authToken: tursoToken });
  await applyTursoSchema(client);

  const nowIso = new Date().toISOString();
  const report: Array<{ colecao: string; backup: number; turso: number }> = [];

  for (const [colName, docs] of Object.entries(collections)) {
    let imported = 0;
    for (const doc of docs) {
      const data = doc.data || {};
      const rawJson = JSON.stringify({ id: doc.id, ...data });

      await client.execute({
        sql: `
          INSERT INTO capri_collection_docs (
            collection_name, doc_id, area, status, created_at, updated_at, raw_data
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(collection_name, doc_id) DO UPDATE SET
            area = excluded.area,
            status = excluded.status,
            updated_at = excluded.updated_at,
            raw_data = excluded.raw_data
        `,
        args: [
          colName,
          doc.id,
          data.area ? String(data.area) : null,
          data.status ? String(data.status) : null,
          data.createdAt ? String(data.createdAt) : null,
          String(data.updatedAt || nowIso),
          rawJson
        ]
      });
      imported++;
    }
    report.push({ colecao: colName, backup: docs.length, turso: imported });
  }

  console.log(`\nBackup salvo em: ${backupFile}`);
  console.log('Coleção | Salvos no Backup | Gravados no Turso');
  for (const r of report) {
    if (r.backup > 0 || readErrors[r.colecao]) {
      const errSuffix = readErrors[r.colecao] ? ` (ERRO LEITURA: ${readErrors[r.colecao]})` : '';
      console.log(`${r.colecao} | ${r.backup} | ${r.turso}${errSuffix}`);
    }
  }
  process.exit(0);
}

main().catch(err => {
  console.error('[Sync Firestore -> Novo Turso] Erro:', err?.message || err);
  process.exit(1);
});

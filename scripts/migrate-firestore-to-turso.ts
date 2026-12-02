// scripts/migrate-firestore-to-turso.ts
// Script idempotente (INSERT OR REPLACE) para migrar snapshot JSON do Firestore para o Turso libSQL.
// Uso: $env:TURSO_AUTH_TOKEN="..."; npx tsx scripts/migrate-firestore-to-turso.ts backups/firestore-snapshot-YYYY-MM-DD-HHmm.json

import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@libsql/client/web';

const RAW_TURSO_URL =
  process.env.TURSO_DATABASE_URL ||
  process.env.VITE_TURSO_DATABASE_URL ||
  'https://capri-nexus-db-wilianjcr.aws-us-east-1.turso.io';
const TURSO_URL = String(RAW_TURSO_URL).replace('libsql://', 'https://');
const TURSO_TOKEN = process.env.TURSO_AUTH_TOKEN || process.env.VITE_TURSO_AUTH_TOKEN || '';

async function applySchema(client: ReturnType<typeof createClient>) {
  const schemaPath = path.resolve(process.cwd(), 'scripts/schema-turso-zero-firebase.sql');
  const rawSql = fs.readFileSync(schemaPath, 'utf-8');
  const statements = rawSql
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0 && !s.startsWith('--'));

  for (const stmt of statements) {
    await client.execute({ sql: stmt });
  }
}

async function main() {
  if (!TURSO_TOKEN) {
    console.error('[Migração Turso] ERRO: TURSO_AUTH_TOKEN não definido no ambiente.');
    process.exit(1);
  }

  const snapshotArg = process.argv[2];
  if (!snapshotArg) {
    console.error('[Migração Turso] Informe o caminho do arquivo backups/firestore-snapshot-*.json');
    process.exit(1);
  }

  const snapshotPath = path.resolve(process.cwd(), snapshotArg);
  if (!fs.existsSync(snapshotPath)) {
    console.error(`[Migração Turso] Arquivo não encontrado: ${snapshotPath}`);
    process.exit(1);
  }

  const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf-8'));
  const collections: Record<string, Array<{ id: string; data: Record<string, any> }>> = snapshot.collections || {};
  const storageFiles: Array<{ name: string; localPath?: string; contentType?: string; size?: string }> =
    snapshot.storageFiles || [];

  const client = createClient({ url: TURSO_URL, authToken: TURSO_TOKEN });
  await applySchema(client);

  const report: Array<{ colecao: string; lidos: number; gravados: number }> = [];
  const nowIso = new Date().toISOString();

  for (const [collectionName, docs] of Object.entries(collections)) {
    let gravados = 0;
    for (const doc of docs) {
      const data = doc.data || {};
      const rawJson = JSON.stringify({ id: doc.id, ...data });

      // 1. Gravação universal idempotente em capri_collection_docs
      await client.execute({
        sql: `
          INSERT OR REPLACE INTO capri_collection_docs (
            collection_name, doc_id, area, status, created_at, updated_at, raw_data
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
        args: [
          collectionName,
          doc.id,
          data.area ? String(data.area) : null,
          data.status ? String(data.status) : null,
          data.createdAt ? String(data.createdAt) : null,
          String(data.updatedAt || nowIso),
          rawJson
        ]
      });

      // 2. Projeção nas tabelas tipadas principais
      if (collectionName === 'almoxarifado_itens') {
        await client.execute({
          sql: `
            INSERT OR REPLACE INTO almoxarifado_itens (
              id, area, codigo, descricao, categoria, estoque_atual, estoque_minimo, updated_at, raw_data
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
          args: [
            doc.id,
            String(data.area || 'armazem'),
            String(data.codigo || ''),
            String(data.descricao || ''),
            String(data.categoria || ''),
            Number(data.estoqueAtual || 0),
            Number(data.estoqueMinimo || 0),
            String(data.updatedAt || nowIso),
            rawJson
          ]
        });
      } else if (collectionName === 'almoxarifado_movimentacoes') {
        await client.execute({
          sql: `
            INSERT OR REPLACE INTO almoxarifado_movimentacoes (
              id, area, item_id, tipo, quantidade, numero_os, data_hora, raw_data
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `,
          args: [
            doc.id,
            String(data.area || 'armazem'),
            String(data.itemId || ''),
            String(data.tipo || ''),
            Number(data.quantidade || 0),
            data.numeroOs ? String(data.numeroOs) : null,
            String(data.dataHora || data.createdAt || nowIso),
            rawJson
          ]
        });
      } else if (collectionName === 'ordens_servico') {
        await client.execute({
          sql: `
            INSERT OR REPLACE INTO ordens_servico (
              id, numero_os, numero_os_formatado, ativo_tag, departamento, status, prioridade, data_abertura, updated_at, raw_data
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
          args: [
            doc.id,
            data.numeroOs !== undefined ? Number(data.numeroOs) : null,
            data.numeroOSFormatado ? String(data.numeroOSFormatado) : null,
            data.ativoTag ? String(data.ativoTag) : null,
            String(data.departamento || data.setor || ''),
            String(data.status || ''),
            String(data.prioridade || ''),
            String(data.dataAbertura || ''),
            String(data.updatedAt || nowIso),
            rawJson
          ]
        });
      } else if (collectionName === 'inventario_patrimonial') {
        await client.execute({
          sql: `
            INSERT OR REPLACE INTO inventario_patrimonial (
              id, tag, nome, setor, status, updated_at, raw_data
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
          `,
          args: [
            doc.id,
            String(data.tag || data.codigo || ''),
            String(data.nome || data.descricao || ''),
            String(data.setor || data.ambiente || ''),
            String(data.status || ''),
            String(data.updatedAt || nowIso),
            rawJson
          ]
        });
      } else if (collectionName === 'nc_ac2_records') {
        await client.execute({
          sql: `
            INSERT OR REPLACE INTO nc_ac2_records (
              id, num_registro, tipo, departamento, workflow_stage, status, data_abertura, updated_at, raw_data
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
          args: [
            doc.id,
            String(data.numRegistro || ''),
            String(data.tipo || ''),
            String(data.departamento || ''),
            String(data.workflowStage || ''),
            String(data.status || ''),
            String(data.dataAbertura || ''),
            String(data.updatedAt || nowIso),
            rawJson
          ]
        });
      } else if (collectionName === 'audit_logs') {
        await client.execute({
          sql: `
            INSERT OR REPLACE INTO audit_logs (
              id, user_email, user_role, action, created_at, raw_data
            ) VALUES (?, ?, ?, ?, ?, ?)
          `,
          args: [
            doc.id,
            String(data.userEmail || ''),
            String(data.userRole || ''),
            String(data.action || ''),
            String(data.createdAt || data.timestamp || nowIso),
            rawJson
          ]
        });
      } else if (collectionName === 'horas_extras_colaboradores') {
        await client.execute({
          sql: `
            INSERT OR REPLACE INTO horas_extras_colaboradores (
              id, nome, departamento, cargo, status, updated_at, raw_data
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
          `,
          args: [
            doc.id,
            String(data.nome || data.name || ''),
            String(data.departamento || ''),
            String(data.cargo || ''),
            String(data.status || 'Ativo'),
            String(data.updatedAt || nowIso),
            rawJson
          ]
        });
      }

      gravados++;
    }
    report.push({ colecao: collectionName, lidos: docs.length, gravados });
  }

  let evidGravadas = 0;
  for (const file of storageFiles) {
    const parts = file.name.split('/');
    const recordId = parts.length >= 2 ? parts[1] : null;
    await client.execute({
      sql: `
        INSERT OR REPLACE INTO nc_ac2_evidencias_backup (
          storage_path, record_id, local_path, content_type, size_bytes, migrated_at
        ) VALUES (?, ?, ?, ?, ?, ?)
      `,
      args: [
        file.name,
        recordId,
        file.localPath || null,
        file.contentType || null,
        file.size || null,
        nowIso
      ]
    });
    evidGravadas++;
  }
  report.push({ colecao: 'storage:nc_ac2_evidencias/', lidos: storageFiles.length, gravados: evidGravadas });

  console.log('\n[Migração Turso] Relatório de Conferência (Coleção | Lidos | Gravados):');
  for (const row of report) {
    console.log(`  ${row.colecao} | ${row.lidos} | ${row.gravados}`);
  }
}

main().catch(err => {
  console.error('[Migração Turso] Erro:', err?.message || err);
  process.exit(1);
});

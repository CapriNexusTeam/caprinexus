// scripts/sync-collection-docs-to-typed-tables.ts
// Espelha registros de capri_collection_docs para as respectivas tabelas tipadas no novo Turso
// usando UPSERT seguro (ON CONFLICT(id) DO NOTHING) para nunca apagar ou sobrescrever dados já existentes.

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

loadEnvFile(path.resolve(process.cwd(), 'api/.env.local'));
loadEnvFile(path.resolve(process.cwd(), '.env.local'));
loadEnvFile(path.resolve(process.cwd(), '.env'));

const RAW_URL = process.env.NEW_TURSO_DATABASE_URL || process.env.TURSO_DATABASE_URL || '';
const AUTH_TOKEN = process.env.NEW_TURSO_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN || '';

if (!RAW_URL || !AUTH_TOKEN) {
  console.error('[MIRROR] ERRO: NEW_TURSO_DATABASE_URL / NEW_TURSO_AUTH_TOKEN não definidos.');
  process.exit(1);
}

const URL = String(RAW_URL).replace('libsql://', 'https://');

function toNum(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function toInt(v: unknown, fallback = 0): number {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) ? n : fallback;
}

async function runBatches(client: Client, stmts: InStatement[], chunkSize = 50) {
  for (let i = 0; i < stmts.length; i += chunkSize) {
    await client.batch(stmts.slice(i, i + chunkSize), 'write');
  }
}

async function fetchCollectionDocs(client: Client, collectionName: string): Promise<Array<{ docId: string; data: any; rawData: string }>> {
  const rs = await client.execute({
    sql: `SELECT doc_id, raw_data FROM capri_collection_docs WHERE collection_name = ?`,
    args: [collectionName]
  });
  return (rs.rows || []).map((row: any) => {
    const rawData = String(row.raw_data || '{}');
    let parsed: any = {};
    try {
      parsed = JSON.parse(rawData);
    } catch {
      parsed = {};
    }
    return {
      docId: String(row.doc_id),
      data: parsed,
      rawData
    };
  });
}

async function main() {
  const client = createClient({ url: URL, authToken: AUTH_TOKEN });
  console.log(`[MIRROR] Conectado a: ${URL}\n`);

  // 1. boletim_producao
  const boletimDocs = await fetchCollectionDocs(client, 'boletim_producao');
  const boletimStmts: InStatement[] = boletimDocs.map(({ docId, data, rawData }) => ({
    sql: `
      INSERT INTO boletim_producao (
        id, data, turno, horaEntrada, horaIntervalo, horaSaida, jornadaTotal,
        setor, atividade, qtddSacas, numGuia, horasProducao, horasSemProducao,
        motivoParada, numColab, detalhes, tipoOperacao, clienteTerceiro,
        sacasPorHora, taxaUtilizacao, createdAt, updatedAt, raw_data
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO NOTHING
    `,
    args: [
      String(data.id || docId),
      String(data.data || ''),
      String(data.turno || ''),
      String(data.horaEntrada || ''),
      String(data.horaIntervalo || ''),
      String(data.horaSaida || ''),
      String(data.jornadaTotal || ''),
      String(data.setor || ''),
      String(data.atividade || ''),
      toNum(data.qtddSacas, 0),
      String(data.numGuia || ''),
      String(data.horasProducao || ''),
      String(data.horasSemProducao || ''),
      String(data.motivoParada || ''),
      toInt(data.numColab, 0),
      String(data.detalhes || ''),
      String(data.tipoOperacao || ''),
      String(data.clienteTerceiro || ''),
      toNum(data.sacasPorHora, 0),
      toNum(data.taxaUtilizacao, 0),
      String(data.createdAt || ''),
      String(data.updatedAt || ''),
      rawData
    ]
  }));
  await runBatches(client, boletimStmts, 50);
  console.log(`[MIRROR] boletim_producao processados: ${boletimStmts.length}`);

  // 2. users
  const userDocs = await fetchCollectionDocs(client, 'users');
  const userStmts: InStatement[] = userDocs.map(({ docId, data, rawData }) => {
    const isActive = data.active === false || data.ativo === false || String(data.status || '').toLowerCase() === 'inativo' ? 0 : 1;
    const perms = data.permissions && typeof data.permissions === 'object' ? JSON.stringify(data.permissions) : '{}';
    return {
      sql: `
        INSERT OR IGNORE INTO users (
          id, username, email, name, role, active, permissions_json, raw_data, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      args: [
        String(data.id || docId),
        String(data.username || data.email || docId),
        String(data.email || ''),
        String(data.name || data.displayName || data.username || ''),
        String(data.role || 'requester'),
        isActive,
        perms,
        rawData,
        String(data.updatedAt || new Date().toISOString())
      ]
    };
  });
  await runBatches(client, userStmts, 25);
  console.log(`[MIRROR] users processados: ${userStmts.length}`);

  // 3. patio_documentacao
  const patioDocDocs = await fetchCollectionDocs(client, 'patio_documentacao');
  const patioDocStmts: InStatement[] = patioDocDocs.map(({ docId, data, rawData }) => ({
    sql: `
      INSERT INTO patio_documentacao (
        id, contract, reference, booking, vessel, destination, oic, container,
        truck, driver, status, date, criado_em, atualizado_em, photos_count, raw_data
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO NOTHING
    `,
    args: [
      String(data.id || docId),
      String(data.contract || ''),
      String(data.reference || ''),
      String(data.booking || ''),
      String(data.vessel || ''),
      String(data.destination || ''),
      String(data.oic || ''),
      String(data.container || ''),
      String(data.truck || ''),
      String(data.driver || ''),
      String(data.status || ''),
      String(data.date || ''),
      String(data.criadoEm || data.createdAt || ''),
      String(data.atualizadoEm || data.updatedAt || ''),
      Array.isArray(data.photos) ? data.photos.length : toInt(data.photos_count, 0),
      rawData
    ]
  }));
  await runBatches(client, patioDocStmts, 25);
  console.log(`[MIRROR] patio_documentacao processados: ${patioDocStmts.length}`);

  // 4. patio_veiculos
  const patioVeicDocs = await fetchCollectionDocs(client, 'patio_veiculos');
  const patioVeicStmts: InStatement[] = patioVeicDocs.map(({ docId, data, rawData }) => ({
    sql: `
      INSERT INTO patio_veiculos (
        id, placa, motorista, status, criado_em, atualizado_em, raw_data
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO NOTHING
    `,
    args: [
      String(data.id || docId),
      String(data.placa || data.cavaloPlaca || ''),
      String(data.motorista || data.driver || ''),
      String(data.status || ''),
      String(data.criadoEm || data.createdAt || ''),
      String(data.atualizadoEm || data.updatedAt || ''),
      rawData
    ]
  }));
  await runBatches(client, patioVeicStmts, 25);
  console.log(`[MIRROR] patio_veiculos processados: ${patioVeicStmts.length}`);

  // 5. patio_motoristas
  const patioMotDocs = await fetchCollectionDocs(client, 'patio_motoristas');
  const patioMotStmts: InStatement[] = patioMotDocs.map(({ docId, data, rawData }) => ({
    sql: `
      INSERT INTO patio_motoristas (
        id, placa, motorista, atualizado_em, raw_data
      ) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO NOTHING
    `,
    args: [
      String(data.id || docId),
      String(data.placa || ''),
      String(data.motorista || data.nome || ''),
      String(data.atualizadoEm || data.updatedAt || ''),
      rawData
    ]
  }));
  await runBatches(client, patioMotStmts, 25);
  console.log(`[MIRROR] patio_motoristas processados: ${patioMotStmts.length}`);

  // 6. patio_checklists
  const patioChkDocs = await fetchCollectionDocs(client, 'patio_checklists');
  const patioChkStmts: InStatement[] = patioChkDocs.map(({ docId, data, rawData }) => ({
    sql: `
      INSERT INTO patio_checklists (
        id, veiculo_id, acesso, status, criado_em, atualizado_em, raw_data
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO NOTHING
    `,
    args: [
      String(data.id || docId),
      String(data.veiculoId || data.veiculo_id || ''),
      String(data.acesso || ''),
      String(data.status || ''),
      String(data.criadoEm || data.createdAt || ''),
      String(data.atualizadoEm || data.updatedAt || ''),
      rawData
    ]
  }));
  await runBatches(client, patioChkStmts, 25);
  console.log(`[MIRROR] patio_checklists processados: ${patioChkStmts.length}`);

  // 7. audit_logs (de auditLogs)
  const auditDocs = await fetchCollectionDocs(client, 'auditLogs');
  const auditStmts: InStatement[] = auditDocs.map(({ docId, data, rawData }) => ({
    sql: `
      INSERT INTO audit_logs (
        id, user_email, user_role, action, created_at, raw_data
      ) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO NOTHING
    `,
    args: [
      String(data.id || docId),
      String(data.userEmail || data.user_email || data.email || ''),
      String(data.userRole || data.user_role || data.role || ''),
      String(data.action || data.acao || ''),
      String(data.createdAt || data.timestamp || data.created_at || ''),
      rawData
    ]
  }));
  await runBatches(client, auditStmts, 50);
  console.log(`[MIRROR] audit_logs processados: ${auditStmts.length}`);
}

main().catch((err) => {
  console.error('[MIRROR] Falha:', err);
  process.exit(1);
});

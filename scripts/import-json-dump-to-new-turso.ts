// scripts/import-json-dump-to-new-turso.ts
// Lê backups/caprinexus_full_firestore_dump.json ({ exportedAt, collections })
// e grava todos os documentos em capri_collection_docs e nas tabelas tipadas
// correspondentes do novo banco Turso (NEW_TURSO_DATABASE_URL / NEW_TURSO_AUTH_TOKEN em api/.env.local).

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

async function applyTursoSchema(client: Client) {
  const schemaPath = path.resolve(process.cwd(), 'scripts', 'schema-turso-zero-firebase.sql');
  if (!fs.existsSync(schemaPath)) return;
  const sql = fs.readFileSync(schemaPath, 'utf-8');
  const statements = sql
    .split(/;\s*(?:\r?\n|$)/)
    .map(s => s.trim())
    .filter(s => s.length > 0 && !s.startsWith('--'));
  for (const stmt of statements) {
    await client.execute(stmt);
  }
}

function normalizeAlmoxArea(rawArea: unknown): 'armazem' | 'embalagem' | 'administrativo' {
  const v = String(rawArea || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (v.includes('embalagem')) return 'embalagem';
  if (v.includes('admin')) return 'administrativo';
  return 'armazem';
}

function toNum(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  const n = Number(val ?? fallback);
  return Number.isFinite(n) ? n : fallback;
}

function toIntOrNull(val: unknown): number | null {
  if (typeof val === 'number' && Number.isSafeInteger(val)) return val;
  const digits = String(val ?? '').replace(/\D+/g, '');
  if (!digits) return null;
  const n = Number(digits);
  return Number.isSafeInteger(n) ? n : null;
}

function strOrNull(val: unknown): string | null {
  if (val === undefined || val === null) return null;
  const s = String(val).trim();
  return s.length > 0 ? s : null;
}

async function executeInBatches(client: Client, statements: InStatement[], batchSize = 15): Promise<void> {
  for (let i = 0; i < statements.length; i += batchSize) {
    const chunk = statements.slice(i, i + batchSize);
    let lastErr: unknown;
    for (let attempt = 1; attempt <= 4; attempt++) {
      try {
        await client.batch(chunk, 'write');
        lastErr = null;
        break;
      } catch (err: unknown) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (attempt < 4 && (msg.includes('502') || msg.includes('503') || msg.includes('504') || msg.includes('fetch'))) {
          await new Promise(resolve => setTimeout(resolve, attempt * 1000));
          continue;
        }
        throw err;
      }
    }
    if (lastErr) throw lastErr;
  }
}

function buildTypedStatement(
  collectionName: string,
  docId: string,
  doc: Record<string, unknown>,
  rawJson: string,
  nowIso: string
): InStatement | null {
  if (collectionName === 'almoxarifado_itens') {
    return {
      sql: `
        INSERT INTO almoxarifado_itens (
          id, area, codigo, descricao, categoria, estoque_atual, estoque_minimo, updated_at, raw_data
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          area = excluded.area,
          codigo = excluded.codigo,
          descricao = excluded.descricao,
          categoria = excluded.categoria,
          estoque_atual = excluded.estoque_atual,
          estoque_minimo = excluded.estoque_minimo,
          updated_at = excluded.updated_at,
          raw_data = excluded.raw_data
      `,
      args: [
        docId,
        normalizeAlmoxArea(doc.area),
        strOrNull(doc.codigo ?? doc.code),
        strOrNull(doc.descricao ?? doc.name),
        strOrNull(doc.categoria),
        toNum(doc.estoqueAtual ?? doc.quantidade, 0),
        toNum(doc.estoqueMinimo, 0),
        String(doc.updatedAt || nowIso),
        rawJson
      ]
    };
  }

  if (collectionName === 'almoxarifado_movimentacoes') {
    return {
      sql: `
        INSERT INTO almoxarifado_movimentacoes (
          id, area, item_id, tipo, quantidade, numero_os, data_hora, raw_data
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          area = excluded.area,
          item_id = excluded.item_id,
          tipo = excluded.tipo,
          quantidade = excluded.quantidade,
          numero_os = excluded.numero_os,
          data_hora = excluded.data_hora,
          raw_data = excluded.raw_data
      `,
      args: [
        docId,
        normalizeAlmoxArea(doc.area),
        String(doc.itemId || doc.item_id || ''),
        String(doc.tipo || 'Entrada'),
        toNum(doc.quantidade, 0),
        strOrNull(doc.numeroOs ?? doc.numeroOS ?? doc.numero_os),
        strOrNull(doc.dataHora ?? doc.data_hora ?? doc.createdAt),
        rawJson
      ]
    };
  }

  if (collectionName === 'ordens_servico') {
    const numeroOsStr = String(doc.numeroOs ?? doc.numeroOS ?? doc.numero_os_formatado ?? '');
    return {
      sql: `
        INSERT INTO ordens_servico (
          id, numero_os, numero_os_formatado, ativo_tag, departamento, status, prioridade, data_abertura, updated_at, raw_data
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          numero_os = excluded.numero_os,
          numero_os_formatado = excluded.numero_os_formatado,
          ativo_tag = excluded.ativo_tag,
          departamento = excluded.departamento,
          status = excluded.status,
          prioridade = excluded.prioridade,
          data_abertura = excluded.data_abertura,
          updated_at = excluded.updated_at,
          raw_data = excluded.raw_data
      `,
      args: [
        docId,
        toIntOrNull(doc.numeroOs ?? doc.numeroOS ?? doc.numero_os),
        strOrNull(numeroOsStr),
        strOrNull(doc.ativoTag ?? doc.ativo_tag),
        strOrNull(doc.departamento ?? doc.setor),
        strOrNull(doc.status),
        strOrNull(doc.prioridade),
        strOrNull(doc.dataAbertura ?? doc.data_abertura),
        String(doc.updatedAt || nowIso),
        rawJson
      ]
    };
  }

  if (collectionName === 'inventario_patrimonial') {
    return {
      sql: `
        INSERT INTO inventario_patrimonial (
          id, tag, nome, setor, status, updated_at, raw_data
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          tag = excluded.tag,
          nome = excluded.nome,
          setor = excluded.setor,
          status = excluded.status,
          updated_at = excluded.updated_at,
          raw_data = excluded.raw_data
      `,
      args: [
        docId,
        strOrNull(doc.tag ?? doc.code),
        strOrNull(doc.nome ?? doc.name),
        strOrNull(doc.setor ?? doc.sector ?? doc.location),
        strOrNull(doc.status),
        String(doc.updatedAt || nowIso),
        rawJson
      ]
    };
  }

  if (collectionName === 'nc_ac2_records') {
    return {
      sql: `
        INSERT INTO nc_ac2_records (
          id, num_registro, tipo, departamento, workflow_stage, status, data_abertura, updated_at, raw_data
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          num_registro = excluded.num_registro,
          tipo = excluded.tipo,
          departamento = excluded.departamento,
          workflow_stage = excluded.workflow_stage,
          status = excluded.status,
          data_abertura = excluded.data_abertura,
          updated_at = excluded.updated_at,
          raw_data = excluded.raw_data
      `,
      args: [
        docId,
        strOrNull(doc.numRegistro ?? doc.codigo),
        strOrNull(doc.tipo),
        strOrNull(doc.departamento ?? doc.setor),
        strOrNull(doc.workflowStage ?? doc.workflow_stage),
        strOrNull(doc.status),
        strOrNull(doc.dataAbertura ?? doc.data_abertura),
        String(doc.updatedAt || nowIso),
        rawJson
      ]
    };
  }

  if (collectionName === 'audit_logs') {
    return {
      sql: `
        INSERT INTO audit_logs (
          id, user_email, user_role, action, created_at, raw_data
        ) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          user_email = excluded.user_email,
          user_role = excluded.user_role,
          action = excluded.action,
          created_at = excluded.created_at,
          raw_data = excluded.raw_data
      `,
      args: [
        docId,
        strOrNull(doc.userEmail ?? doc.user_email ?? doc.email),
        strOrNull(doc.userRole ?? doc.user_role ?? doc.role),
        strOrNull(doc.action ?? doc.acao),
        strOrNull(doc.createdAt ?? doc.created_at ?? doc.timestamp),
        rawJson
      ]
    };
  }

  if (collectionName === 'horas_extras_colaboradores') {
    return {
      sql: `
        INSERT INTO horas_extras_colaboradores (
          id, nome, departamento, cargo, status, updated_at, raw_data
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          nome = excluded.nome,
          departamento = excluded.departamento,
          cargo = excluded.cargo,
          status = excluded.status,
          updated_at = excluded.updated_at,
          raw_data = excluded.raw_data
      `,
      args: [
        docId,
        strOrNull(doc.nome ?? doc.name),
        strOrNull(doc.departamento ?? doc.setor),
        strOrNull(doc.cargo ?? doc.funcao),
        strOrNull(doc.status),
        String(doc.updatedAt || nowIso),
        rawJson
      ]
    };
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

  const backupsDir = path.resolve(process.cwd(), 'backups');
  let dumpPath = path.join(backupsDir, 'caprinexus_full_firestore_dump.json');
  if (!fs.existsSync(dumpPath)) {
    const fallbackFiles = fs.existsSync(backupsDir)
      ? fs
          .readdirSync(backupsDir)
          .filter(f => /^backup_capri_nexus_manual_.*\.json$/i.test(f))
          .map(f => {
            const fullPath = path.join(backupsDir, f);
            return { fullPath, mtimeMs: fs.statSync(fullPath).mtimeMs };
          })
          .sort((a, b) => b.mtimeMs - a.mtimeMs)
      : [];
    if (fallbackFiles.length > 0) {
      dumpPath = fallbackFiles[0].fullPath;
    } else {
      throw new Error(`Arquivo de dump não encontrado em: ${dumpPath}`);
    }
  }

  const parsed = JSON.parse(fs.readFileSync(dumpPath, 'utf-8')) as {
    exportedAt?: string;
    timestampIso?: string;
    collections?: Record<string, Array<Record<string, unknown>>>;
    tabelas?: Record<string, Array<Record<string, unknown>>>;
  };

  const collections = parsed.collections || parsed.tabelas;
  if (!collections || typeof collections !== 'object') {
    throw new Error(`Estrutura inválida em ${dumpPath}: campo "collections" ou "tabelas" ausente.`);
  }

  const client = createClient({ url: tursoUrl, authToken: tursoToken });
  await applyTursoSchema(client);

  const nowIso = new Date().toISOString();
  const report: Array<{ colecao: string; lidosJson: number; gravadosTurso: number }> = [];

  for (const [colName, docs] of Object.entries(collections)) {
    const list = Array.isArray(docs) ? docs : [];
    const statements: InStatement[] = [];

    for (let idx = 0; idx < list.length; idx++) {
      const doc = list[idx] || {};
      const docId = String(doc.id ?? doc.doc_id ?? `${colName}_${idx + 1}`).trim();
      const payload = { ...doc, id: docId };
      const rawJson = JSON.stringify(payload);

      statements.push({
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
          docId,
          strOrNull(doc.area ?? doc.setor ?? doc.departamento),
          strOrNull(doc.status),
          strOrNull(doc.createdAt ?? doc.created_at ?? doc.dataAbertura),
          String(doc.updatedAt || doc.updated_at || nowIso),
          rawJson
        ]
      });

      const typedStmt = buildTypedStatement(colName, docId, payload, rawJson, nowIso);
      if (typedStmt) {
        statements.push(typedStmt);
      }
    }

    if (statements.length > 0) {
      await executeInBatches(client, statements, 15);
    }

    report.push({
      colecao: colName,
      lidosJson: list.length,
      gravadosTurso: list.length
    });
  }

  console.log(`Dump processado: ${dumpPath} (exportedAt: ${parsed.exportedAt || parsed.timestampIso || 'N/A'})`);
  console.log('\nColeção | Lidos do JSON | Gravados no Turso');
  for (const r of report) {
    console.log(`${r.colecao} | ${r.lidosJson} | ${r.gravadosTurso}`);
  }
  process.exit(0);
}

main().catch(err => {
  console.error('[Import JSON Dump -> Novo Turso] Erro:', err?.message || err);
  process.exit(1);
});

// scripts/import-excel-backup-to-new-turso.ts
// Lê o arquivo .xlsx mais recente em backups/, mapeia todas as abas
// conforme exportado pelo SystemBackupTab.tsx e grava de forma idempotente
// no novo banco Turso (NEW_TURSO_DATABASE_URL / NEW_TURSO_AUTH_TOKEN em api/.env.local).

import fs from 'node:fs';
import path from 'node:path';
import * as XLSXNamespace from 'xlsx';
import { createClient, type Client, type InStatement } from '@libsql/client/web';

const XLSX: typeof XLSXNamespace = (XLSXNamespace as unknown as { default?: typeof XLSXNamespace }).default || XLSXNamespace;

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

function normalizeKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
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
  const str = String(val ?? '').trim();
  if (!str) return fallback;
  const normalized = str.includes(',') && !str.includes('.') ? str.replace(',', '.') : str;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function extractNumericOs(numeroOsStr: string): number | null {
  const digits = numeroOsStr.replace(/\D+/g, '');
  if (!digits) return null;
  const n = Number(digits);
  return Number.isSafeInteger(n) ? n : null;
}

function isPlaceholderRow(row: Record<string, unknown>): boolean {
  const keys = Object.keys(row);
  return keys.length === 1 && keys[0] === 'Aviso' && String(row.Aviso).trim() === 'Sem registros';
}

function findLatestXlsxInBackups(): string {
  const backupsDir = path.resolve(process.cwd(), 'backups');
  if (!fs.existsSync(backupsDir)) {
    throw new Error(`Pasta backups/ não encontrada em: ${backupsDir}`);
  }
  const files = fs
    .readdirSync(backupsDir)
    .filter(f => f.toLowerCase().endsWith('.xlsx') && !f.startsWith('~$'))
    .map(f => {
      const fullPath = path.join(backupsDir, f);
      return { fullPath, mtimeMs: fs.statSync(fullPath).mtimeMs };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  if (files.length === 0) {
    throw new Error('Nenhum arquivo .xlsx encontrado na pasta backups/.');
  }
  return files[0].fullPath;
}

async function executeInBatches(client: Client, statements: InStatement[], batchSize = 50): Promise<void> {
  for (let i = 0; i < statements.length; i += batchSize) {
    const chunk = statements.slice(i, i + batchSize);
    await client.batch(chunk, 'write');
  }
}

interface MappedRow {
  collectionName: string;
  docId: string;
  area: string | null;
  status: string | null;
  createdAt: string | null;
  updatedAt: string;
  payload: Record<string, unknown>;
  typedStatement?: InStatement;
}

function mapSheetRow(sheetName: string, row: Record<string, unknown>, rowIndex: number, nowIso: string): MappedRow {
  const normSheet = normalizeKey(sheetName);
  const rawId = String(row.ID ?? row.id ?? row.Id ?? '').trim();
  const docId = rawId || `excel_${normSheet}_${rowIndex + 1}`;

  if (normSheet === 'boletim_producao') {
    const payload = {
      ...row,
      id: docId,
      data: String(row.Data ?? ''),
      turno: String(row.Turno ?? '1º'),
      setor: String(row.Setor ?? ''),
      atividade: String(row.Atividade ?? ''),
      qtddSacas: toNum(row.Sacas, 0),
      horasProducao: String(row['Horas Produção'] ?? row['Horas Producao'] ?? '00:00'),
      horasSemProducao: String(row['Horas sem Produção'] ?? row['Horas sem Producao'] ?? '00:00'),
      tipoOperacao: String(row['Operação'] ?? row.Operacao ?? 'PROPRIA'),
      clienteTerceiro: String(row['Cliente / Terceiro'] ?? ''),
      sacasPorHora: toNum(row['Sacas/Hora'], 0),
      numColab: toNum(row['Nº Colaboradores'] ?? row['N Colaboradores'], 0),
      numGuia: String(row['Nº Guia'] ?? row['N Guia'] ?? ''),
      motivoParada: String(row['Motivo Parada'] ?? ''),
      detalhes: String(row['Observações'] ?? row.Observacoes ?? '')
    };
    return {
      collectionName: 'boletim_producao',
      docId,
      area: payload.setor || null,
      status: null,
      createdAt: payload.data || null,
      updatedAt: nowIso,
      payload
    };
  }

  if (normSheet === 'usuarios') {
    const statusText = String(row.Status ?? 'Ativo').trim();
    const payload = {
      ...row,
      id: docId,
      displayName: String(row.Nome ?? ''),
      name: String(row.Nome ?? ''),
      email: String(row.Login ?? ''),
      role: String(row.Cargo ?? ''),
      active: statusText.toLowerCase() !== 'inativo',
      status: statusText
    };
    return {
      collectionName: 'users',
      docId,
      area: null,
      status: statusText || null,
      createdAt: null,
      updatedAt: nowIso,
      payload
    };
  }

  if (normSheet === 'nc_e_acoes_corretivas') {
    const numRegistro = String(row['Código'] ?? row.Codigo ?? '');
    const tipo = String(row.Tipo ?? '');
    const departamento = String(row.Departamento ?? '');
    const status = String(row.Status ?? '');
    const dataAbertura = String(row.DataAbertura ?? '');
    const payload = {
      ...row,
      id: docId,
      numRegistro,
      titulo: String(row['Título'] ?? row.Titulo ?? ''),
      tipo,
      status,
      gravidade: String(row.Gravidade ?? ''),
      departamento,
      emitente: String(row.Emitente ?? ''),
      dataAbertura
    };
    const rawJson = JSON.stringify(payload);
    return {
      collectionName: 'nc_ac2_records',
      docId,
      area: departamento || null,
      status: status || null,
      createdAt: dataAbertura || null,
      updatedAt: nowIso,
      payload,
      typedStatement: {
        sql: `
          INSERT INTO nc_ac2_records (
            id, num_registro, tipo, departamento, workflow_stage, status, data_abertura, updated_at, raw_data
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            num_registro = excluded.num_registro,
            tipo = excluded.tipo,
            departamento = excluded.departamento,
            status = excluded.status,
            data_abertura = excluded.data_abertura,
            updated_at = excluded.updated_at,
            raw_data = excluded.raw_data
        `,
        args: [
          docId,
          numRegistro || null,
          tipo || null,
          departamento || null,
          null,
          status || null,
          dataAbertura || null,
          nowIso,
          rawJson
        ]
      }
    };
  }

  if (normSheet === 'ordens_de_servico') {
    const numeroOsStr = String(row['Número OS'] ?? row['Numero OS'] ?? '');
    const numeroOsNum = extractNumericOs(numeroOsStr);
    const ativoTag = String(row.AtivoTag ?? '');
    const status = String(row.Status ?? '');
    const prioridade = String(row.Prioridade ?? '');
    const dataAbertura = String(row.DataAbertura ?? '');
    const payload = {
      ...row,
      id: docId,
      numeroOs: numeroOsStr,
      tipoManutencao: String(row.Tipo ?? ''),
      equipamento: String(row.Equipamento ?? ''),
      ativoTag,
      status,
      prioridade,
      dataAbertura,
      custo: toNum(row.CustoTotal, 0)
    };
    const rawJson = JSON.stringify(payload);
    return {
      collectionName: 'ordens_servico',
      docId,
      area: null,
      status: status || null,
      createdAt: dataAbertura || null,
      updatedAt: nowIso,
      payload,
      typedStatement: {
        sql: `
          INSERT INTO ordens_servico (
            id, numero_os, numero_os_formatado, ativo_tag, departamento, status, prioridade, data_abertura, updated_at, raw_data
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            numero_os = excluded.numero_os,
            numero_os_formatado = excluded.numero_os_formatado,
            ativo_tag = excluded.ativo_tag,
            status = excluded.status,
            prioridade = excluded.prioridade,
            data_abertura = excluded.data_abertura,
            updated_at = excluded.updated_at,
            raw_data = excluded.raw_data
        `,
        args: [
          docId,
          numeroOsNum,
          numeroOsStr || null,
          ativoTag || null,
          null,
          status || null,
          prioridade || null,
          dataAbertura || null,
          nowIso,
          rawJson
        ]
      }
    };
  }

  if (normSheet === 'ativos_e_maquinas') {
    const tag = String(row.TAG ?? row.Tag ?? '');
    const nome = String(row.Nome ?? '');
    const setor = String(row.Setor ?? '');
    const status = String(row.Status ?? '');
    const payload = {
      ...row,
      id: docId,
      tag,
      nome,
      setor,
      criticidade: String(row.Criticidade ?? ''),
      status
    };
    const rawJson = JSON.stringify(payload);
    return {
      collectionName: 'inventario_patrimonial',
      docId,
      area: setor || null,
      status: status || null,
      createdAt: null,
      updatedAt: nowIso,
      payload,
      typedStatement: {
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
          tag || null,
          nome || null,
          setor || null,
          status || null,
          nowIso,
          rawJson
        ]
      }
    };
  }

  if (normSheet === 'almoxarifado') {
    const area = normalizeAlmoxArea(row['Área'] ?? row.Area);
    const codigo = String(row['Código'] ?? row.Codigo ?? '');
    const descricao = String(row['Descrição'] ?? row.Descricao ?? '');
    const estoqueAtual = toNum(row.EstoqueAtual, 0);
    const payload = {
      ...row,
      id: docId,
      codigo,
      descricao,
      area,
      estoqueAtual,
      unidade: String(row.Unidade ?? 'UN'),
      custoUnitario: toNum(row['CustoUnitário'] ?? row.CustoUnitario, 0)
    };
    const rawJson = JSON.stringify(payload);
    return {
      collectionName: 'almoxarifado_itens',
      docId,
      area,
      status: null,
      createdAt: null,
      updatedAt: nowIso,
      payload,
      typedStatement: {
        sql: `
          INSERT INTO almoxarifado_itens (
            id, area, codigo, descricao, categoria, estoque_atual, estoque_minimo, updated_at, raw_data
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            area = excluded.area,
            codigo = excluded.codigo,
            descricao = excluded.descricao,
            estoque_atual = excluded.estoque_atual,
            updated_at = excluded.updated_at,
            raw_data = excluded.raw_data
        `,
        args: [
          docId,
          area,
          codigo || null,
          descricao || null,
          null,
          estoqueAtual,
          0,
          nowIso,
          rawJson
        ]
      }
    };
  }

  const payload = { ...row, id: docId };
  return {
    collectionName: normSheet || 'excel_import',
    docId,
    area: null,
    status: row.Status ? String(row.Status) : null,
    createdAt: null,
    updatedAt: nowIso,
    payload
  };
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

  const xlsxPath = findLatestXlsxInBackups();
  console.log(`Arquivo Excel selecionado: ${xlsxPath}`);

  const fileBuffer = fs.readFileSync(xlsxPath);
  const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
  const client = createClient({ url: tursoUrl, authToken: tursoToken });
  await applyTursoSchema(client);

  const nowIso = new Date().toISOString();
  const report: Array<{
    aba: string;
    colecao: string;
    linhasExcel: number;
    gravadosTurso: number;
  }> = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    const rows = rawRows.filter(r => !isPlaceholderRow(r));

    const mapped = rows.map((row, idx) => mapSheetRow(sheetName, row, idx, nowIso));
    const collectionName = mapped[0]?.collectionName ?? normalizeKey(sheetName);

    const statements: InStatement[] = [];
    for (const item of mapped) {
      const rawJson = JSON.stringify(item.payload);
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
          item.collectionName,
          item.docId,
          item.area,
          item.status,
          item.createdAt,
          item.updatedAt,
          rawJson
        ]
      });
      if (item.typedStatement) {
        statements.push(item.typedStatement);
      }
    }

    if (statements.length > 0) {
      await executeInBatches(client, statements, 50);
    }

    report.push({
      aba: sheetName,
      colecao: collectionName,
      linhasExcel: rows.length,
      gravadosTurso: mapped.length
    });
  }

  console.log('\nAba | Coleção Turso | Linhas no Excel | Gravados no Turso');
  for (const r of report) {
    console.log(`${r.aba} | ${r.colecao} | ${r.linhasExcel} | ${r.gravadosTurso}`);
  }
  process.exit(0);
}

main().catch(err => {
  console.error('[Import Excel -> Novo Turso] Erro:', err?.message || err);
  process.exit(1);
});

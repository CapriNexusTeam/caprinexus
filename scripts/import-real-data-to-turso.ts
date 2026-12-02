// scripts/import-real-data-to-turso.ts
// Importa 100% dos dados reais dos backups (.json e .xlsx) para o novo banco Turso (caprinexus-caprinexusteam),
// sem dados fictícios, com deduplicação determinística, e configura developments@capricorniocoffees.com.br como Master Admin.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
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

loadEnvFile(path.resolve(process.cwd(), 'api/.env.local'));
loadEnvFile(path.resolve(process.cwd(), '.env.local'));
loadEnvFile(path.resolve(process.cwd(), '.env'));

const RAW_URL = process.env.NEW_TURSO_DATABASE_URL || process.env.TURSO_DATABASE_URL || '';
const AUTH_TOKEN = process.env.NEW_TURSO_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN || '';

if (!RAW_URL || !AUTH_TOKEN) {
  console.error('[IMPORT-REAL] ERRO: NEW_TURSO_DATABASE_URL / TURSO_DATABASE_URL ou token ausente.');
  process.exit(1);
}

const TURSO_URL = String(RAW_URL).replace('libsql://', 'https://');

function normalizeText(value: unknown): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizeUsername(raw: unknown, emailFallback?: unknown, idFallback?: unknown): string {
  const s = String(raw || '').trim().toLowerCase().replace(/^@+/, '');
  if (s) return s.includes('@') ? s.split('@')[0] : s.replace(/\s+/g, '.');
  const em = String(emailFallback || '').trim().toLowerCase();
  if (em && em.includes('@')) return em.split('@')[0];
  return String(idFallback || '').trim().toLowerCase();
}

function toNum(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  const str = String(val ?? '').trim();
  if (!str) return fallback;
  const normalized = str.includes(',') && !str.includes('.') ? str.replace(',', '.') : str;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toInt(val: unknown, fallback = 0): number {
  return Math.trunc(toNum(val, fallback));
}

function strOrNull(val: unknown): string | null {
  if (val === undefined || val === null) return null;
  const s = String(val).trim();
  return s ? s : null;
}

function normalizeAlmoxArea(rawArea: unknown): 'armazem' | 'embalagem' | 'administrativo' {
  const v = normalizeText(rawArea);
  if (v.includes('embalagem')) return 'embalagem';
  if (v.includes('admin')) return 'administrativo';
  return 'armazem';
}

function isPlaceholderRow(row: Record<string, unknown>): boolean {
  const keys = Object.keys(row);
  return keys.length === 1 && keys[0] === 'Aviso' && String(row.Aviso).trim() === 'Sem registros';
}

function isTestRecord(doc: any): boolean {
  if (!doc || typeof doc !== 'object') return false;
  return doc.is_test === true || doc.isTest === true;
}

async function runBatches(client: Client, stmts: InStatement[], chunkSize = 40) {
  for (let i = 0; i < stmts.length; i += chunkSize) {
    await client.batch(stmts.slice(i, i + chunkSize), 'write');
  }
}

function discoverBackupFiles() {
  const rootDir = process.cwd();
  const backupsDir = path.resolve(rootDir, 'backups');
  const jsonFiles: string[] = [];
  const excelCsvFiles: string[] = [];

  if (fs.existsSync(backupsDir)) {
    for (const f of fs.readdirSync(backupsDir)) {
      if (f.startsWith('~$')) continue;
      const full = path.join(backupsDir, f);
      if (!fs.statSync(full).isFile()) continue;
      const lower = f.toLowerCase();
      if (lower.endsWith('.json')) jsonFiles.push(full);
      else if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) excelCsvFiles.push(full);
    }
  }

  for (const f of fs.readdirSync(rootDir)) {
    if (f.startsWith('~$')) continue;
    const full = path.join(rootDir, f);
    if (!fs.statSync(full).isFile()) continue;
    const lower = f.toLowerCase();
    if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
      if (!excelCsvFiles.some(e => path.basename(e) === f)) {
        excelCsvFiles.push(full);
      }
    }
  }

  return { jsonFiles, excelCsvFiles };
}

function mapTypedStatement(collectionName: string, docId: string, doc: Record<string, any>, rawJson: string, nowIso: string): InStatement | null {
  if (collectionName === 'almoxarifado_itens') {
    return {
      sql: `
        INSERT INTO almoxarifado_itens (
          id, area, codigo, descricao, categoria, estoque_atual, estoque_minimo, updated_at, raw_data
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          area = excluded.area, codigo = excluded.codigo, descricao = excluded.descricao,
          categoria = excluded.categoria, estoque_atual = excluded.estoque_atual,
          estoque_minimo = excluded.estoque_minimo, updated_at = excluded.updated_at, raw_data = excluded.raw_data
      `,
      args: [
        docId, normalizeAlmoxArea(doc.area), strOrNull(doc.codigo ?? doc.code),
        strOrNull(doc.descricao ?? doc.name), strOrNull(doc.categoria),
        toNum(doc.estoqueAtual ?? doc.quantidade, 0), toNum(doc.estoqueMinimo, 0),
        String(doc.updatedAt || nowIso), rawJson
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
          area = excluded.area, item_id = excluded.item_id, tipo = excluded.tipo,
          quantidade = excluded.quantidade, numero_os = excluded.numero_os,
          data_hora = excluded.data_hora, raw_data = excluded.raw_data
      `,
      args: [
        docId, normalizeAlmoxArea(doc.area), String(doc.itemId || doc.item_id || ''),
        String(doc.tipo || 'Entrada'), toNum(doc.quantidade, 0),
        strOrNull(doc.numeroOs ?? doc.numeroOS ?? doc.numero_os),
        strOrNull(doc.dataHora ?? doc.data_hora ?? doc.createdAt), rawJson
      ]
    };
  }
  if (collectionName === 'ordens_servico') {
    const numStr = String(doc.numeroOs ?? doc.numeroOS ?? doc.numero_os_formatado ?? '');
    const digits = numStr.replace(/\D+/g, '');
    return {
      sql: `
        INSERT INTO ordens_servico (
          id, numero_os, numero_os_formatado, ativo_tag, departamento, status, prioridade, data_abertura, updated_at, raw_data
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          numero_os = excluded.numero_os, numero_os_formatado = excluded.numero_os_formatado,
          ativo_tag = excluded.ativo_tag, departamento = excluded.departamento, status = excluded.status,
          prioridade = excluded.prioridade, data_abertura = excluded.data_abertura,
          updated_at = excluded.updated_at, raw_data = excluded.raw_data
      `,
      args: [
        docId, digits ? Number(digits) : null, strOrNull(numStr),
        strOrNull(doc.ativoTag ?? doc.ativo_tag ?? doc.tag), strOrNull(doc.departamento ?? doc.setor),
        strOrNull(doc.status), strOrNull(doc.prioridade), strOrNull(doc.dataAbertura ?? doc.createdAt),
        String(doc.updatedAt || nowIso), rawJson
      ]
    };
  }
  if (collectionName === 'patio_documentacao') {
    return {
      sql: `
        INSERT INTO patio_documentacao (
          id, contract, reference, booking, vessel, destination, oic, container,
          truck, driver, status, date, criado_em, atualizado_em, photos_count, raw_data
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO NOTHING
      `,
      args: [
        docId, String(doc.contract || ''), String(doc.reference || ''), String(doc.booking || ''),
        String(doc.vessel || ''), String(doc.destination || ''), String(doc.oic || ''),
        String(doc.container || ''), String(doc.truck || ''), String(doc.driver || ''),
        String(doc.status || ''), String(doc.date || ''), String(doc.criadoEm || doc.createdAt || ''),
        String(doc.atualizadoEm || doc.updatedAt || nowIso),
        Array.isArray(doc.photos) ? doc.photos.length : toInt(doc.photos_count, 0), rawJson
      ]
    };
  }
  if (collectionName === 'patio_veiculos') {
    return {
      sql: `
        INSERT INTO patio_veiculos (id, placa, motorista, status, criado_em, atualizado_em, raw_data)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO NOTHING
      `,
      args: [
        docId, String(doc.placa || doc.cavaloPlaca || ''), String(doc.motorista || doc.driver || ''),
        String(doc.status || ''), String(doc.criadoEm || doc.createdAt || ''),
        String(doc.atualizadoEm || doc.updatedAt || nowIso), rawJson
      ]
    };
  }
  if (collectionName === 'patio_motoristas') {
    return {
      sql: `
        INSERT INTO patio_motoristas (id, placa, motorista, atualizado_em, raw_data)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(id) DO NOTHING
      `,
      args: [
        docId, String(doc.placa || ''), String(doc.motorista || doc.nome || ''),
        String(doc.atualizadoEm || doc.updatedAt || nowIso), rawJson
      ]
    };
  }
  if (collectionName === 'patio_checklists') {
    return {
      sql: `
        INSERT INTO patio_checklists (id, veiculo_id, acesso, status, criado_em, atualizado_em, raw_data)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO NOTHING
      `,
      args: [
        docId, String(doc.veiculoId || doc.veiculo_id || ''), String(doc.acesso || ''),
        String(doc.status || ''), String(doc.criadoEm || doc.createdAt || ''),
        String(doc.atualizadoEm || doc.updatedAt || nowIso), rawJson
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
          num_registro = excluded.num_registro, tipo = excluded.tipo, departamento = excluded.departamento,
          workflow_stage = excluded.workflow_stage, status = excluded.status,
          data_abertura = excluded.data_abertura, updated_at = excluded.updated_at, raw_data = excluded.raw_data
      `,
      args: [
        docId, strOrNull(doc.numRegistro ?? doc.numero), strOrNull(doc.tipo),
        strOrNull(doc.departamento ?? doc.setor), strOrNull(doc.workflowStage),
        strOrNull(doc.status), strOrNull(doc.dataAbertura ?? doc.createdAt),
        String(doc.updatedAt || nowIso), rawJson
      ]
    };
  }
  if (collectionName === 'horas_extras_colaboradores') {
    const colabStatus = doc.ativo === false || normalizeText(doc.status) === 'inativo' ? 'Inativo' : (doc.status ? String(doc.status) : 'Ativo');
    return {
      sql: `
        INSERT INTO horas_extras_colaboradores (id, nome, departamento, cargo, status, updated_at, raw_data)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          nome = excluded.nome, departamento = excluded.departamento, cargo = excluded.cargo,
          status = excluded.status, updated_at = excluded.updated_at, raw_data = excluded.raw_data
      `,
      args: [
        docId, strOrNull(doc.nome ?? doc.name), strOrNull(doc.departamento ?? doc.setor),
        strOrNull(doc.cargo), colabStatus, String(doc.updatedAt || nowIso), rawJson
      ]
    };
  }
  if (collectionName === 'auditLogs') {
    return {
      sql: `
        INSERT INTO audit_logs (id, user_email, user_role, action, created_at, raw_data)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO NOTHING
      `,
      args: [
        docId, strOrNull(doc.userEmail ?? doc.user_email ?? doc.email),
        strOrNull(doc.userRole ?? doc.user_role ?? doc.role),
        strOrNull(doc.action ?? doc.acao), String(doc.createdAt ?? doc.timestamp ?? nowIso), rawJson
      ]
    };
  }
  if (collectionName === 'inventario_patrimonial' || collectionName === 'patrimonio_ativos') {
    return {
      sql: `
        INSERT INTO inventario_patrimonial (id, tag, nome, setor, status, updated_at, raw_data)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          tag = excluded.tag, nome = excluded.nome, setor = excluded.setor,
          status = excluded.status, updated_at = excluded.updated_at, raw_data = excluded.raw_data
      `,
      args: [
        docId, strOrNull(doc.tag ?? doc.codigo), strOrNull(doc.nome ?? doc.descricao),
        strOrNull(doc.setor ?? doc.local), strOrNull(doc.status),
        String(doc.updatedAt || nowIso), rawJson
      ]
    };
  }
  return null;
}

async function main() {
  const { jsonFiles, excelCsvFiles } = discoverBackupFiles();
  console.log('=== ETAPA 1: ARQUIVOS REAIS DE BACKUP ENCONTRADOS ===');

  let mainJsonPath = '';
  let mainJsonCols: Record<string, any[]> = {};

  for (const jf of jsonFiles) {
    const parsed = JSON.parse(fs.readFileSync(jf, 'utf-8'));
    const cols: Record<string, any[]> = parsed?.collections || parsed?.tabelas || {};
    const total = Object.values(cols).reduce((acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0), 0);
    console.log(`- JSON: ${path.relative(process.cwd(), jf)} -> ${Object.keys(cols).length} coleções, ${total} registros`);
    if (total > 0 && (!mainJsonPath || jf.includes('manual'))) {
      mainJsonPath = jf;
      mainJsonCols = cols;
    }
  }

  let mainExcelPath = '';
  let boletimExcelRows: Record<string, any>[] = [];

  for (const ef of excelCsvFiles) {
    const wb = XLSX.readFile(ef);
    let totalRows = 0;
    const sheetSummary: string[] = [];
    for (const sName of wb.SheetNames) {
      const raw = XLSX.utils.sheet_to_json<Record<string, any>>(wb.Sheets[sName], { defval: '' });
      const valid = raw.filter(r => !isPlaceholderRow(r));
      totalRows += valid.length;
      if (valid.length > 0) sheetSummary.push(`${sName}(${valid.length})`);
      if (sName.toLowerCase().includes('boletim') && valid.length > boletimExcelRows.length) {
        boletimExcelRows = valid;
        mainExcelPath = ef;
      }
    }
    console.log(`- EXCEL: ${path.relative(process.cwd(), ef)} -> ${totalRows} linhas válidas [${sheetSummary.join(', ') || 'vazio'}]`);
  }

  const client = createClient({ url: TURSO_URL, authToken: AUTH_TOKEN });
  const nowIso = new Date().toISOString();
  console.log(`\nConectado ao novo Turso: ${TURSO_URL}`);

  // =========================================================================
  // ETAPA 2: IMPORTAR USUÁRIOS REAIS + MASTER ADMIN developments@ + REBAIXAR wilianjcr
  // =========================================================================
  console.log('\n=== ETAPA 2: USUÁRIOS REAIS + CONTA MASTER ===');
  const rawUsers: any[] = Array.isArray(mainJsonCols.users) ? mainJsonCols.users.filter(u => !isTestRecord(u)) : [];
  const byUsername = new Map<string, any>();

  for (const u of rawUsers) {
    const uname = normalizeUsername(u.username || u.login, u.email, u.id);
    if (!uname) continue;
    byUsername.set(uname, u);
  }

  // Garantir conta Master Admin institucional: developments@capricorniocoffees.com.br
  const existingDev = byUsername.get('developments') || {};
  byUsername.set('developments', {
    ...existingDev,
    id: existingDev.id || 'master_developments_admin',
    username: 'developments',
    email: 'developments@capricorniocoffees.com.br',
    name: existingDev.name || 'Capricórnio Developments (Master)',
    displayName: existingDev.displayName || 'Capricórnio Developments (Master)',
    role: 'admin',
    isMaster: true,
    isAdmin: true,
    active: true,
    ativo: true,
    status: 'Ativo',
    useCustomPermissions: false,
    updatedAt: nowIso
  });

  // Remover privilégios de Administrador Master de wilianjcr (mantendo como usuário comum/operador)
  for (const key of ['wilianjcr', 'wilian']) {
    if (byUsername.has(key)) {
      const w = byUsername.get(key);
      byUsername.set(key, {
        ...w,
        role: 'requester',
        isMaster: false,
        isAdmin: false,
        useCustomPermissions: true,
        updatedAt: nowIso
      });
    }
  }

  const existingUsersRs = await client.execute({ sql: `SELECT id, username FROM users` });
  const existingUserIdByUsername = new Map<string, string>();
  const existingUsernameById = new Map<string, string>();
  for (const r of existingUsersRs.rows || []) {
    const rid = String((r as any).id || '').trim();
    const runame = normalizeUsername((r as any).username, '', rid);
    if (rid && runame) {
      existingUserIdByUsername.set(runame, rid);
      existingUsernameById.set(rid, runame);
    }
  }

  const existingCapriRs = await client.execute({ sql: `SELECT id, username FROM capri_users` });
  const existingCapriIdByUsername = new Map<string, string>();
  for (const r of existingCapriRs.rows || []) {
    const rid = String((r as any).id || '').trim();
    const runame = normalizeUsername((r as any).username, '', rid);
    if (rid && runame) existingCapriIdByUsername.set(runame, rid);
  }

  const userTableStmts: InStatement[] = [];
  const capriUserStmts: InStatement[] = [];
  const userCollectionStmts: InStatement[] = [];

  for (const [uname, u] of byUsername.entries()) {
    const isDevMaster = uname === 'developments';
    const isWilian = uname === 'wilianjcr' || uname === 'wilian';
    const rawId = String(u.id || `user_${uname}`).trim();
    const existingUserById = existingUsernameById.get(rawId);
    const existingIdForUname = existingUserIdByUsername.get(uname);
    const userTableId = existingIdForUname || (existingUserById ? `${rawId}_${uname}`.slice(0, 80) : rawId);
    const capriTableId = existingCapriIdByUsername.get(uname) || userTableId;
    const docId = rawId;
    const email = String(u.email || `${uname}@caprinexus.local`).trim().toLowerCase();
    const fullName = String(u.name || u.displayName || uname).trim();
    const role = isDevMaster ? 'admin' : (isWilian ? 'requester' : String(u.role || 'requester').trim() || 'requester');
    const isActive = isDevMaster ? true : !(u.active === false || u.ativo === false || normalizeText(u.status) === 'inativo');
    const statusStr = isActive ? 'Ativo' : (normalizeText(u.status) === 'bloqueado' ? 'Bloqueado' : 'Inativo');
    const permissions = u.permissions && typeof u.permissions === 'object' && !Array.isArray(u.permissions) ? u.permissions : {};
    const allowedModules: string[] = Array.isArray(u.allowedModules)
      ? Array.from(new Set([...u.allowedModules, ...Object.keys(permissions).filter(k => Array.isArray(permissions[k]) && permissions[k].length > 0)]))
      : Object.keys(permissions).filter(k => Array.isArray(permissions[k]) && permissions[k].length > 0);
    const specialCapabilities: string[] = Array.isArray(u.specialCapabilities) ? u.specialCapabilities : [];
    const rdvAccess = u.rdvAccess && typeof u.rdvAccess === 'object' ? u.rdvAccess : {};
    const passwordHashOrPlain = u.passwordHash || u.password_hash || u.password || u.senha || null;

    const cleanPayload = {
      ...u,
      id: docId,
      username: uname,
      email,
      name: fullName,
      displayName: String(u.displayName || fullName),
      role,
      active: isActive,
      ativo: isActive,
      status: statusStr,
      isMaster: isDevMaster ? true : (isWilian ? false : Boolean(u.isMaster)),
      isAdmin: isDevMaster ? true : (isWilian ? false : (role === 'admin' || Boolean(u.isAdmin))),
      allowedModules,
      specialCapabilities,
      permissions,
      rdvAccess,
      updatedAt: nowIso
    };
    const rawJson = JSON.stringify(cleanPayload);

    userTableStmts.push({
      sql: `
        INSERT INTO users (id, username, email, name, role, active, permissions_json, raw_data, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          username = excluded.username,
          email = excluded.email,
          name = excluded.name,
          role = excluded.role,
          active = excluded.active,
          permissions_json = excluded.permissions_json,
          raw_data = excluded.raw_data,
          updated_at = excluded.updated_at
      `,
      args: [userTableId, uname, email, fullName, role, isActive ? 1 : 0, JSON.stringify(permissions), rawJson, nowIso]
    });

    capriUserStmts.push({
      sql: `
        INSERT INTO capri_users (
          id, username, email, name, display_name, role, status, password_plain,
          force_password_change, use_custom_permissions, allowed_modules,
          special_capabilities, permissions, rdv_access, raw_data, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(username) DO UPDATE SET
          email = excluded.email,
          name = excluded.name,
          display_name = excluded.display_name,
          role = excluded.role,
          status = excluded.status,
          password_plain = COALESCE(excluded.password_plain, capri_users.password_plain),
          use_custom_permissions = excluded.use_custom_permissions,
          allowed_modules = excluded.allowed_modules,
          special_capabilities = excluded.special_capabilities,
          permissions = excluded.permissions,
          rdv_access = excluded.rdv_access,
          raw_data = excluded.raw_data,
          updated_at = excluded.updated_at
      `,
      args: [
        capriTableId, uname, email, fullName, String(u.displayName || fullName), role, statusStr,
        passwordHashOrPlain ? String(passwordHashOrPlain) : null,
        u.forcePasswordChange ? 1 : 0, u.useCustomPermissions === false ? 0 : 1,
        JSON.stringify(allowedModules), JSON.stringify(specialCapabilities),
        JSON.stringify(permissions), JSON.stringify(rdvAccess),
        rawJson, String(u.createdAt || nowIso), nowIso
      ]
    });

    userCollectionStmts.push({
      sql: `
        INSERT INTO capri_collection_docs (collection_name, doc_id, area, status, created_at, updated_at, raw_data)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(collection_name, doc_id) DO UPDATE SET
          status = excluded.status, updated_at = excluded.updated_at, raw_data = excluded.raw_data
      `,
      args: ['users', docId, null, statusStr, String(u.createdAt || nowIso), nowIso, rawJson]
    });
  }

  await runBatches(client, userTableStmts, 20);
  await runBatches(client, capriUserStmts, 20);
  await runBatches(client, userCollectionStmts, 20);
  console.log(`- Usuários reais processados (únicos por username): ${byUsername.size} (incluindo developments@capricorniocoffees.com.br; wilianjcr rebaixado para '${byUsername.get('wilianjcr')?.role || 'requester'}')`);

  // =========================================================================
  // ETAPA 3A: IMPORTAR TODAS AS COLEÇÕES REAIS DO JSON
  // =========================================================================
  console.log('\n=== ETAPA 3: IMPORTAÇÃO DO JSON E DO EXCEL ===');
  const colDocsStmts: InStatement[] = [];
  const typedStmts: InStatement[] = [];

  for (const [colName, docs] of Object.entries(mainJsonCols)) {
    if (!Array.isArray(docs) || colName === 'users') continue;
    for (let idx = 0; idx < docs.length; idx++) {
      const doc = docs[idx];
      if (!doc || typeof doc !== 'object' || isTestRecord(doc)) continue;
      const docId = String(doc.id || doc._id || `${colName}_${idx}`).trim();
      const rawJson = JSON.stringify({ ...doc, id: docId });

      colDocsStmts.push({
        sql: `
          INSERT INTO capri_collection_docs (collection_name, doc_id, area, status, created_at, updated_at, raw_data)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(collection_name, doc_id) DO UPDATE SET
            area = excluded.area, status = excluded.status, updated_at = excluded.updated_at, raw_data = excluded.raw_data
        `,
        args: [
          colName, docId, doc.area ? String(doc.area) : null, doc.status ? String(doc.status) : null,
          doc.createdAt ? String(doc.createdAt) : null, String(doc.updatedAt || nowIso), rawJson
        ]
      });

      const typed = mapTypedStatement(colName, docId, doc, rawJson, nowIso);
      if (typed) typedStmts.push(typed);
    }
  }

  await runBatches(client, colDocsStmts, 40);
  await runBatches(client, typedStmts, 40);
  console.log(`- JSON (${path.basename(mainJsonPath)}): ${colDocsStmts.length} docs em capri_collection_docs + ${typedStmts.length} registros em tabelas tipadas`);

  // =========================================================================
  // ETAPA 3B: IMPORTAR BOLETIM DE PRODUÇÃO DO EXCEL COM DEDUPLICAÇÃO DETERMINÍSTICA
  // =========================================================================
  if (boletimExcelRows.length > 0) {
    const existingBoletimRs = await client.execute({
      sql: `SELECT id, data, turno, setor, atividade, numGuia, qtddSacas, horaEntrada, horaSaida FROM boletim_producao`
    });
    const existingFingerprints = new Set<string>();
    for (const r of existingBoletimRs.rows || []) {
      const fp = [
        String((r as any).data || '').trim(),
        String((r as any).turno || '').trim(),
        String((r as any).setor || '').trim(),
        String((r as any).atividade || '').trim(),
        String((r as any).numGuia || '').trim(),
        toNum((r as any).qtddSacas, 0),
        String((r as any).horaEntrada || '').trim(),
        String((r as any).horaSaida || '').trim()
      ].join('|');
      existingFingerprints.add(fp);
    }

    const excelBoletimStmts: InStatement[] = [];
    const excelCollectionStmts: InStatement[] = [];
    let skippedDup = 0;

    for (let i = 0; i < boletimExcelRows.length; i++) {
      const row = boletimExcelRows[i];
      if (isTestRecord(row)) continue;

      const data = String(row.Data || row.data || '').trim();
      const turno = String(row.Turno || row.turno || '').trim();
      const horaEntrada = String(row['Hora Entrada'] || row.horaEntrada || '').trim();
      const horaIntervalo = String(row['Hora Intervalo'] || row.horaIntervalo || '').trim();
      const horaSaida = String(row['Hora Saída'] || row['Hora Saida'] || row.horaSaida || '').trim();
      const jornadaTotal = String(row['Jornada Total'] || row.jornadaTotal || '').trim();
      const setor = String(row.Setor || row.setor || '').trim();
      const atividade = String(row.Atividade || row.atividade || '').trim();
      const qtddSacas = toNum(row['Qtdd Sacas'] ?? row.qtddSacas, 0);
      const numGuia = String(row['Nº Guia'] || row['N Guia'] || row.numGuia || '').trim();
      const horasProducao = String(row['Horas Produção'] || row.horasProducao || '').trim();
      const horasSemProducao = String(row['Horas Sem Produção'] || row.horasSemProducao || '').trim();
      const motivoParada = String(row['Motivo Parada'] || row.motivoParada || '').trim();
      const numColab = toInt(row['Nº Colab'] ?? row.numColab, 0);
      const detalhes = String(row.Detalhes || row.detalhes || '').trim();
      const tipoOperacao = String(row['Tipo Operação'] || row.tipoOperacao || '').trim();
      const clienteTerceiro = String(row['Cliente Terceiro'] || row.clienteTerceiro || '').trim();
      const sacasPorHora = toNum(row['Sacas/Hora'] ?? row.sacasPorHora, 0);
      const taxaUtilizacao = toNum(row['Taxa Utilização (%)'] ?? row.taxaUtilizacao, 0);

      const fp = [data, turno, setor, atividade, numGuia, qtddSacas, horaEntrada, horaSaida].join('|');
      if (existingFingerprints.has(fp)) {
        skippedDup++;
        continue;
      }
      existingFingerprints.add(fp);

      const deterministicId = String(
        row.ID || row.id || `bol_${crypto.createHash('sha1').update(`${fp}|${i}`).digest('hex').slice(0, 16)}`
      ).trim();

      const payload = {
        id: deterministicId,
        data, turno, horaEntrada, horaIntervalo, horaSaida, jornadaTotal,
        setor, atividade, qtddSacas, numGuia, horasProducao, horasSemProducao,
        motivoParada, numColab, detalhes, tipoOperacao, clienteTerceiro,
        sacasPorHora, taxaUtilizacao, createdAt: nowIso, updatedAt: nowIso
      };
      const rawJson = JSON.stringify(payload);

      excelBoletimStmts.push({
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
          deterministicId, data, turno, horaEntrada, horaIntervalo, horaSaida, jornadaTotal,
          setor, atividade, qtddSacas, numGuia, horasProducao, horasSemProducao,
          motivoParada, numColab, detalhes, tipoOperacao, clienteTerceiro,
          sacasPorHora, taxaUtilizacao, nowIso, nowIso, rawJson
        ]
      });

      excelCollectionStmts.push({
        sql: `
          INSERT INTO capri_collection_docs (collection_name, doc_id, area, status, created_at, updated_at, raw_data)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(collection_name, doc_id) DO NOTHING
        `,
        args: ['boletim_producao', deterministicId, setor || null, null, nowIso, nowIso, rawJson]
      });
    }

    await runBatches(client, excelBoletimStmts, 50);
    await runBatches(client, excelCollectionStmts, 50);
    console.log(`- EXCEL (${path.basename(mainExcelPath)}): ${excelBoletimStmts.length} novos inseridos, ${skippedDup} duplicados ignorados`);
  }

  // =========================================================================
  // RELATÓRIO FINAL REAL (SELECT COUNT(*))
  // =========================================================================
  console.log('\n=== RELATÓRIO FINAL DE LINHAS NO NOVO TURSO ===');
  const tablesToReport = [
    'users', 'capri_users', 'boletim_producao', 'patio_documentacao', 'patio_veiculos',
    'patio_motoristas', 'patio_checklists', 'ordens_servico', 'almoxarifado_itens',
    'almoxarifado_movimentacoes', 'nc_ac2_records', 'horas_extras_colaboradores',
    'audit_logs', 'inventario_patrimonial', 'capri_collection_docs'
  ];
  for (const tbl of tablesToReport) {
    const rs = await client.execute({ sql: `SELECT COUNT(*) AS total FROM ${tbl}` });
    console.log(`- ${tbl}: ${Number((rs.rows?.[0] as any)?.total || 0)}`);
  }

  const devCheck = await client.execute({
    sql: `SELECT id, username, email, role, active FROM users WHERE username = 'developments'`
  });
  const wilianCheck = await client.execute({
    sql: `SELECT id, username, email, role, active FROM users WHERE username IN ('wilianjcr', 'wilian')`
  });
  console.log('\n[CONFERÊNCIA MASTER ADMIN] developments:', devCheck.rows?.[0] || null);
  console.log('[CONFERÊNCIA REBAIXAMENTO] wilianjcr:', wilianCheck.rows || []);
}

main().catch((err) => {
  console.error('[IMPORT-REAL] Erro fatal:', err);
  process.exit(1);
});

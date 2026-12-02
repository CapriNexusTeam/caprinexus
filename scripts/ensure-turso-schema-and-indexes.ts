// scripts/ensure-turso-schema-and-indexes.ts
// Script idempotente único para garantir todas as tabelas e índices de performance no novo Turso.
// Remove a necessidade de rodar DDL (CREATE TABLE IF NOT EXISTS) dentro dos handlers HTTP da Vercel.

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

const DDL_STATEMENTS: string[] = [
  // 1. Coleção unificada
  `CREATE TABLE IF NOT EXISTS capri_collection_docs (
    collection_name TEXT NOT NULL,
    doc_id TEXT NOT NULL,
    area TEXT,
    status TEXT,
    created_at TEXT,
    updated_at TEXT,
    raw_data TEXT NOT NULL,
    PRIMARY KEY (collection_name, doc_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_capri_collection_docs_coll ON capri_collection_docs(collection_name, updated_at DESC)`,

  // 2. Usuários e RBAC
  `CREATE TABLE IF NOT EXISTS capri_users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    email TEXT,
    name TEXT,
    display_name TEXT,
    role TEXT DEFAULT 'requester',
    status TEXT DEFAULT 'Ativo',
    password_plain TEXT,
    force_password_change INTEGER DEFAULT 0,
    use_custom_permissions INTEGER DEFAULT 1,
    allowed_modules TEXT DEFAULT '[]',
    special_capabilities TEXT DEFAULT '[]',
    permissions TEXT DEFAULT '{}',
    rdv_access TEXT DEFAULT '{}',
    raw_data TEXT,
    created_at TEXT,
    updated_at TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_capri_users_username ON capri_users(username)`,
  `CREATE INDEX IF NOT EXISTS idx_capri_users_email ON capri_users(email)`,

  // Tabela espelho `users` (para compatibilidade e índice explícito idx_users_username)
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE,
    email TEXT,
    name TEXT,
    role TEXT DEFAULT 'requester',
    active INTEGER DEFAULT 1,
    permissions_json TEXT DEFAULT '{}',
    raw_data TEXT,
    updated_at TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_users_username ON users(username)`,

  // 3. Boletim de Produção
  `CREATE TABLE IF NOT EXISTS boletim_producao (
    id TEXT PRIMARY KEY,
    data TEXT,
    turno TEXT,
    horaEntrada TEXT,
    horaIntervalo TEXT,
    horaSaida TEXT,
    jornadaTotal TEXT,
    setor TEXT,
    atividade TEXT,
    qtddSacas REAL DEFAULT 0,
    numGuia TEXT,
    horasProducao TEXT,
    horasSemProducao TEXT,
    motivoParada TEXT,
    numColab INTEGER DEFAULT 0,
    detalhes TEXT,
    tipoOperacao TEXT,
    clienteTerceiro TEXT,
    sacasPorHora REAL DEFAULT 0,
    taxaUtilizacao REAL DEFAULT 0,
    createdAt TEXT,
    updatedAt TEXT,
    raw_data TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_boletim_producao_data ON boletim_producao(data DESC)`,

  // 4. Pátio e Logística
  `CREATE TABLE IF NOT EXISTS patio_documentacao (
    id TEXT PRIMARY KEY,
    placa TEXT,
    motorista TEXT,
    status TEXT,
    date TEXT,
    criado_em TEXT,
    atualizado_em TEXT,
    photos_count INTEGER DEFAULT 0,
    raw_data TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_patio_doc_atualizado ON patio_documentacao(atualizado_em DESC)`,

  `CREATE TABLE IF NOT EXISTS patio_veiculos (
    id TEXT PRIMARY KEY,
    placa TEXT,
    motorista TEXT,
    status TEXT,
    criado_em TEXT,
    atualizado_em TEXT,
    raw_data TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_patio_veiculos_atualizado ON patio_veiculos(atualizado_em DESC)`,

  `CREATE TABLE IF NOT EXISTS patio_checklists (
    id TEXT PRIMARY KEY,
    veiculo_id TEXT,
    acesso TEXT,
    status TEXT,
    criado_em TEXT,
    atualizado_em TEXT,
    raw_data TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_patio_checklists_atualizado ON patio_checklists(atualizado_em DESC)`,

  `CREATE TABLE IF NOT EXISTS patio_motoristas (
    id TEXT PRIMARY KEY,
    placa TEXT,
    motorista TEXT,
    atualizado_em TEXT,
    raw_data TEXT
  )`,

  // 5. RDV
  `CREATE TABLE IF NOT EXISTS rdv_records (
    id TEXT PRIMARY KEY,
    num_rdv TEXT,
    date TEXT,
    collaborator_id TEXT,
    collaborator_name TEXT,
    collaborator_role TEXT,
    collaborator_department TEXT,
    destination TEXT,
    distance_km REAL,
    vehicle_type TEXT,
    vehicle TEXT,
    reason TEXT,
    notes TEXT,
    pix_type TEXT,
    pix_key TEXT,
    payment_status TEXT,
    created_at TEXT,
    created_by TEXT,
    criado_por_usuario_id TEXT,
    created_by_user_id TEXT,
    updated_at TEXT,
    updated_by TEXT,
    paid_at TEXT,
    paid_by TEXT,
    raw_data TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_rdv_records_date ON rdv_records(date DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_rdv_records_colab ON rdv_records(collaborator_id)`,

  `CREATE TABLE IF NOT EXISTS rdv_logs (
    id TEXT PRIMARY KEY,
    timestamp TEXT,
    user TEXT,
    action TEXT,
    description TEXT,
    rdv_id TEXT,
    num_rdv TEXT,
    raw_data TEXT
  )`,

  `CREATE TABLE IF NOT EXISTS rdv_sugestoes (
    id TEXT PRIMARY KEY,
    author TEXT,
    title TEXT,
    description TEXT,
    status TEXT,
    created_at TEXT,
    raw_data TEXT
  )`,

  `CREATE TABLE IF NOT EXISTS rdv_colaboradores_pix (
    collaborator_id TEXT PRIMARY KEY,
    pix_type TEXT,
    pix_key TEXT,
    updated_at TEXT,
    updated_by TEXT
  )`,

  // 6. Termonebulização (FOG) e Itens em Revisão
  `CREATE TABLE IF NOT EXISTS fog_applications (
    id TEXT PRIMARY KEY,
    data_aplicacao TEXT,
    setor TEXT,
    status TEXT,
    updated_at TEXT,
    raw_data TEXT
  )`,

  `CREATE TABLE IF NOT EXISTS itens_em_revisao (
    id TEXT PRIMARY KEY,
    user_identifier TEXT,
    status TEXT,
    updated_at TEXT,
    raw_data TEXT
  )`
];

async function main() {
  loadEnvFile(path.resolve(process.cwd(), 'api', '.env.local'));
  loadEnvFile(path.resolve(process.cwd(), '.env.local'));
  loadEnvFile(path.resolve(process.cwd(), '.env'));

  const tursoUrl = process.env.NEW_TURSO_DATABASE_URL || process.env.TURSO_DATABASE_URL;
  const tursoToken = process.env.NEW_TURSO_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN;

  if (!tursoUrl || !tursoToken) {
    throw new Error('Credenciais do Turso (NEW_TURSO_DATABASE_URL / NEW_TURSO_AUTH_TOKEN) ausentes.');
  }

  const client = createClient({
    url: String(tursoUrl).replace('libsql://', 'https://'),
    authToken: tursoToken
  });

  for (const sql of DDL_STATEMENTS) {
    await client.execute(sql);
  }

  const idxRs = await client.execute(
    `SELECT name, tbl_name FROM sqlite_master WHERE type = 'index' AND name LIKE 'idx_%' ORDER BY name`
  );
  console.log(`Schema e índices aplicados com sucesso. Total de índices idx_*: ${idxRs.rows.length}`);
  for (const r of idxRs.rows) {
    console.log(`- ${String((r as any).name)} -> ${String((r as any).tbl_name)}`);
  }
  process.exit(0);
}

main().catch(err => {
  console.error('[Ensure Turso Schema & Indexes] Erro:', err?.message || err);
  process.exit(1);
});

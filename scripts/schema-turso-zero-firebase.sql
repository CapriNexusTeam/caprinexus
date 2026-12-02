-- scripts/schema-turso-zero-firebase.sql
-- Schema consolidado de destino no Turso libSQL para eliminar dependência do Firebase/Firestore.
-- Execução idempotente (CREATE TABLE IF NOT EXISTS + CREATE INDEX IF NOT EXISTS).

-- 1. Armazenamento genérico normalizado de coleções migradas do Firestore (preservação 100% integral)
CREATE TABLE IF NOT EXISTS capri_collection_docs (
  collection_name TEXT NOT NULL,
  doc_id TEXT NOT NULL,
  area TEXT,
  status TEXT,
  created_at TEXT,
  updated_at TEXT,
  raw_data TEXT NOT NULL,
  PRIMARY KEY (collection_name, doc_id)
);

CREATE INDEX IF NOT EXISTS idx_capri_collection_docs_col ON capri_collection_docs(collection_name);
CREATE INDEX IF NOT EXISTS idx_capri_collection_docs_col_status ON capri_collection_docs(collection_name, status);
CREATE INDEX IF NOT EXISTS idx_capri_collection_docs_col_updated ON capri_collection_docs(collection_name, updated_at);

-- 2. Almoxarifado (Itens, Movimentações, Solicitações e Configuração)
CREATE TABLE IF NOT EXISTS almoxarifado_itens (
  id TEXT PRIMARY KEY,
  area TEXT NOT NULL DEFAULT 'armazem',
  codigo TEXT,
  descricao TEXT,
  categoria TEXT,
  estoque_atual REAL DEFAULT 0,
  estoque_minimo REAL DEFAULT 0,
  updated_at TEXT,
  raw_data TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_almox_itens_area ON almoxarifado_itens(area);
CREATE INDEX IF NOT EXISTS idx_almox_itens_codigo ON almoxarifado_itens(codigo);

CREATE TABLE IF NOT EXISTS almoxarifado_movimentacoes (
  id TEXT PRIMARY KEY,
  area TEXT NOT NULL DEFAULT 'armazem',
  item_id TEXT NOT NULL,
  tipo TEXT NOT NULL,
  quantidade REAL NOT NULL,
  numero_os TEXT,
  data_hora TEXT,
  raw_data TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_almox_mov_area ON almoxarifado_movimentacoes(area);
CREATE INDEX IF NOT EXISTS idx_almox_mov_item ON almoxarifado_movimentacoes(item_id);

-- 3. Ordens de Serviço e Inventário Patrimonial
CREATE TABLE IF NOT EXISTS ordens_servico (
  id TEXT PRIMARY KEY,
  numero_os INTEGER,
  numero_os_formatado TEXT,
  ativo_tag TEXT,
  departamento TEXT,
  status TEXT,
  prioridade TEXT,
  data_abertura TEXT,
  updated_at TEXT,
  raw_data TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_os_status ON ordens_servico(status);
CREATE INDEX IF NOT EXISTS idx_os_ativo_tag ON ordens_servico(ativo_tag);

CREATE TABLE IF NOT EXISTS inventario_patrimonial (
  id TEXT PRIMARY KEY,
  tag TEXT,
  nome TEXT,
  setor TEXT,
  status TEXT,
  updated_at TEXT,
  raw_data TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_inv_tag ON inventario_patrimonial(tag);

-- 4. Não Conformidades (NC/AC2) e Metadados de Evidências
CREATE TABLE IF NOT EXISTS nc_ac2_records (
  id TEXT PRIMARY KEY,
  num_registro TEXT,
  tipo TEXT,
  departamento TEXT,
  workflow_stage TEXT,
  status TEXT,
  data_abertura TEXT,
  updated_at TEXT,
  raw_data TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ncac2_stage ON nc_ac2_records(workflow_stage);
CREATE INDEX IF NOT EXISTS idx_ncac2_status ON nc_ac2_records(status);

CREATE TABLE IF NOT EXISTS nc_ac2_evidencias_backup (
  storage_path TEXT PRIMARY KEY,
  record_id TEXT,
  local_path TEXT,
  content_type TEXT,
  size_bytes TEXT,
  migrated_at TEXT NOT NULL
);

-- 5. Auditoria e Colaboradores Compartilhados
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  user_email TEXT,
  user_role TEXT,
  action TEXT,
  created_at TEXT,
  raw_data TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);

CREATE TABLE IF NOT EXISTS horas_extras_colaboradores (
  id TEXT PRIMARY KEY,
  nome TEXT,
  departamento TEXT,
  cargo TEXT,
  status TEXT,
  updated_at TEXT,
  raw_data TEXT NOT NULL
);

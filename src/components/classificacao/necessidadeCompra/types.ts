export type NecessidadeCompraDatasetType = 'STOCK_POSITION' | 'EXPORT_CS';

export type NecessidadeCompraImportStatus = 'active' | 'superseded' | 'deleted';

export interface NecessidadeCompraImportRecord {
  id: string; // Ex: imp_STOCK_POSITION_2026-10-25_v1
  referenceDate: string; // Formato YYYY-MM-DD (Data de Referência operacional)
  datasetType: NecessidadeCompraDatasetType;
  importedAt: string; // ISO timestamp
  importedBy: string; // Usuário que importou
  rowCount: number;
  columnCount: number;
  headers: string[];
  version: number;
  status: NecessidadeCompraImportStatus;
  sampleRows?: Record<string, any>[]; // Primeiras linhas para pré-visualização rápida
  chunkCount: number; // Quantidade de chunks particionados para suportar grandes volumes no Firestore
  observacao?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NecessidadeCompraChunkRecord {
  id: string; // Ex: imp_STOCK_POSITION_2026-10-25_v1_chunk_0
  importId: string;
  referenceDate: string;
  datasetType: NecessidadeCompraDatasetType;
  chunkIndex: number;
  rows: Record<string, any>[];
  createdAt: string;
}

export interface NecessidadeCompraSourceStatus {
  datasetType: NecessidadeCompraDatasetType;
  label: string;
  isImported: boolean;
  activeImport?: NecessidadeCompraImportRecord;
  rowCount: number;
}

export interface NecessidadeCompraConsolidation {
  referenceDate: string;
  stockStatus: NecessidadeCompraSourceStatus;
  exportStatus: NecessidadeCompraSourceStatus;
  isComplete: boolean;
  missingSources: string[];
  totalStockRows: number;
  totalExportRows: number;
}

export interface ParseExcelResult {
  headers: string[];
  rows: Record<string, any>[];
  totalLines: number;
  validRows: number;
  error?: string;
  errorLine?: number;
}


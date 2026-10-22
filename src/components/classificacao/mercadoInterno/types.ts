export type MercadoInternoStageId =
  | 'BUSINESS_CONFIRMED'
  | 'CONTRACT_WAITING_APPROVAL'
  | 'CONTRACT_APPROVED'
  | 'GUIDE_ISSUED'
  | 'COFFEE_PACKED'
  | 'WAITING_PAYMENT'
  | 'PAYMENT_CONFIRMED'
  | 'READY_FOR_PICKUP'
  | 'PICKUP_SCHEDULED'
  | 'INVOICE_ISSUED'
  | 'SHIPPED'
  | 'COMPLETED';

export type MercadoInternoDocType = 'GUIA' | 'ARTE' | 'OUTROS';

export interface MercadoInternoStageDef {
  id: MercadoInternoStageId;
  label: string;
  step: number;
  shortLabel: string;
  color: string;
  bgColor: string;
  borderColor: string;
}

export interface MercadoInternoChecklistItem {
  id: string;
  label: string;
  isDefault: boolean;
  isCompleted: boolean;
  sortOrder: number;
  completedBy?: string;
  completedAt?: string;
  createdAt: string;
}

export interface MercadoInternoDocumento {
  id: string;
  processId: string;
  documentType: MercadoInternoDocType;
  filename: string;
  mimeType: string;
  originalSize: number;
  storedSize: number;
  storageReference: string; // Data URL ou URL de armazenamento
  thumbnailUrl?: string;    // Miniatura leve para preview rápido na interface
  uploadedBy: string;
  uploadedAt: string;
}

export interface MercadoInternoStageHistoryItem {
  id: string;
  processId: string;
  fromStage: MercadoInternoStageId | null;
  toStage: MercadoInternoStageId;
  changedBy: string;
  changedAt: string;
  observacao?: string;
}

export interface MercadoInternoProcesso {
  id: string; // Identificador imutável independente do número de contrato ou guia
  contrato: string;
  cliente: string;
  current_stage: MercadoInternoStageId;
  numeroGuia?: string | null;

  // Informações Comerciais / Dados do Processo
  quantidade?: number | null;
  saldo?: number | null;
  embalagem?: string;
  marcacaoSacaria?: string;
  trace?: string;
  qualidade?: string;
  certificado?: string;
  origem?: string;
  peneira?: string;
  tipo?: string;
  outrosDetalhes?: string;
  preco?: number | null;
  nyC?: number | null;
  usdBrl?: number | null;
  termoVenda?: string;
  embarquePrevisto?: string; // Formato YYYY-MM-DD
  formaPagamento?: string;
  amostra?: string;
  destinoFinal?: string;
  observacoes?: string;
  contatoNfBoleto?: string;
  enderecoEntrega?: string;

  // Entidades agregadas
  checklist: MercadoInternoChecklistItem[];
  documentos: MercadoInternoDocumento[];
  historico: MercadoInternoStageHistoryItem[];

  criadoPor: string;
  criadoEm: string;
  atualizadoEm: string;
}

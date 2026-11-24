// src/components/rdv/types/rdv.ts
// Tipos oficiais do Módulo RDV (Relatório de Viagem) do CAPRI NEXUS

export type RdvPaymentStatus = 'PENDING_PAYMENT' | 'PAID';

export const RDV_PAYMENT_STATUS_LABELS: Record<RdvPaymentStatus, string> = {
  PENDING_PAYMENT: 'Pendente para pagamento',
  PAID: 'Pago'
};

export type RdvPixType = 'CPF' | 'CNPJ' | 'E-mail' | 'Telefone' | 'Chave Aleatória' | string;

export const RDV_PIX_TYPES: readonly RdvPixType[] = [
  'CPF',
  'CNPJ',
  'E-mail',
  'Telefone',
  'Chave Aleatória'
];

export type RdvVehicleOwnership = 'PROPRIO';
export type RdvVehicleType = 'Carro' | 'Moto';

export const RDV_VEHICLE_TYPES: readonly RdvVehicleType[] = ['Carro', 'Moto'];

/**
 * Cadastro Mestre Dinâmico de Motivos da Viagem
 */
export interface RdvMotivoItem {
  id: string;
  name: string;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
  createdBy?: string;
}

export const DEFAULT_RDV_MOTIVOS: readonly string[] = [
  'Visita técnica',
  'Entrega de documento',
  'Compra de material',
  'Atendimento externo',
  'Manutenção'
];

/**
 * Evento da Trilha de Auditoria Imutável do RDV
 */
export interface RdvAuditLogEntry {
  id: string;
  rdvId: string;
  numRdv: string;
  changedBy: string;
  changedAt: string; // ISO
  action: 'CRIAÇÃO' | 'EDIÇÃO' | 'VALIDAÇÃO' | 'ESTORNO' | 'EXCLUSÃO';
  fieldName?: string;
  oldValue?: string;
  newValue?: string;
  reason?: string; // Justificativa da alteração
  details?: string;
}

/**
 * Registro oficial de RDV (Relatório de Viagem)
 */
export interface RdvRecord {
  id: string;
  numRdv: string; // Ex: RDV 001/2026
  date: string; // YYYY-MM-DD
  collaboratorId: string;
  collaboratorName: string;
  collaboratorRole?: string;
  collaboratorDepartment?: string;
  destination: string;
  distanceKm: number; // Numérico (km total ida e volta)
  vehicleOwnership: RdvVehicleOwnership; // Exclusivo 'PROPRIO'
  vehicleType: RdvVehicleType; // 'Carro' | 'Moto'
  vehicle: string; // Ex: "Carro" ou "Carro (Veículo Próprio)"
  vehicleId?: string;
  motivoId?: string;
  reason: string; // Snapshot textual preservado
  reasonDetails?: string;
  notes?: string;
  pixType?: RdvPixType;
  pixKey?: string;
  paymentStatus: RdvPaymentStatus;
  createdAt: string; // ISO
  createdBy: string;
  criadoPorUsuarioId?: string;
  createdByUserId?: string;
  updatedAt?: string;
  updatedBy?: string;
  paidAt?: string;
  paidBy?: string;
  returnToPendingAt?: string;
  returnToPendingBy?: string;
  returnToPendingReason?: string;
  auditTrail?: RdvAuditLogEntry[];
}

/**
 * Filtro temporal oficial na ordem especificada:
 * 1. Todos (default)
 * 2. Personalizado
 * 3. Este mês
 * 4. Esta semana
 * 5. Hoje
 */
export type RdvPeriodFilter = 'all' | 'custom' | 'month' | 'week' | 'today';

export interface RdvFilterState {
  period: RdvPeriodFilter;
  startDate?: string;
  endDate?: string;
  collaboratorId?: string;
  vehicle?: string;
  paymentStatus?: 'ALL' | RdvPaymentStatus;
  searchTerm?: string;
}

export interface RdvLogItem {
  id: string;
  timestamp: string;
  user: string;
  action: 'Criação' | 'Edição' | 'Exclusão' | 'Pagamento' | 'Estorno' | 'PIX Atualizado' | string;
  description: string;
  rdvId?: string;
  numRdv?: string;
}

export interface RdvSugestaoItem {
  id: string;
  createdAt: string;
  author: string;
  title: string;
  description: string;
  status: 'Pendente' | 'Em Análise' | 'Implementada' | 'Arquivada';
}

export interface RdvDashboardMetrics {
  totalTrips: number;
  totalDistanceKm: number;
  pendingCount: number;
  pendingDistanceKm: number;
  paidCount: number;
  paidDistanceKm: number;
  distinctCollaborators: number;
  distinctVehicles: number;
  byCollaborator: Array<{ collaboratorId: string; collaboratorName: string; tripsCount: number; totalKm: number }>;
  byVehicle: Array<{ vehicle: string; tripsCount: number; totalKm: number }>;
  byReason: Array<{ reason: string; tripsCount: number; totalKm: number }>;
}

// Compatibilidade retroativa para tipos antigos caso ainda haja referências legadas
export type RDVStatus = 'Rascunho' | 'Em Análise' | 'Devolvido para Correção' | 'Aprovado' | 'Rejeitado' | 'Reembolsado';
export interface RDVReport {
  id: string;
  title?: string;
  status?: string;
}
export interface Expense {
  id: string;
  establishment?: string;
}
export interface MileageRecord {
  id: string;
  distanceKm?: number;
}

export const STORAGE_KEY_RDV_RECORDS = 'talos_rdv_records_v1';
export const STORAGE_KEY_RDV_LOGS = 'talos_rdv_logs_v1';
export const STORAGE_KEY_RDV_SUGESTOES = 'talos_rdv_sugestoes_v1';
export const STORAGE_KEY_RDV_MOTIVOS = 'capri_rdv_motivos_v1';

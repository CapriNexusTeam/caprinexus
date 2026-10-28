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

export type RdvReason = 
  | 'Visita técnica'
  | 'Entrega de documento'
  | 'Compra de material'
  | 'Atendimento externo'
  | 'Manutenção'
  | 'Outro';

export const RDV_REASONS: readonly RdvReason[] = [
  'Visita técnica',
  'Entrega de documento',
  'Compra de material',
  'Atendimento externo',
  'Manutenção',
  'Outro'
];


export const DEFAULT_FLEET_VEHICLES: readonly string[] = [
  'Fiat Strada',
  'VW Gol',
  'Chevrolet Onix',
  'Toyota Hilux',
  'Fiat Toro',
  'Renault Duster',
  'Veículo Particular / Próprio'
];

export interface RdvRecord {
  id: string;
  numRdv: string; // Ex: RDV-2026-001
  date: string; // YYYY-MM-DD
  collaboratorId: string;
  collaboratorName: string;
  collaboratorRole?: string;
  collaboratorDepartment?: string;
  destination: string;
  distanceKm: number; // Numérico (km total ida e volta)
  vehicle: string;
  vehicleId?: string;
  reason: RdvReason | string;
  reasonDetails?: string;
  notes?: string;
  pixType?: RdvPixType;
  pixKey?: string;
  paymentStatus: RdvPaymentStatus;
  createdAt: string; // ISO
  createdBy: string;
  updatedAt?: string;
  updatedBy?: string;
  paidAt?: string;
  paidBy?: string;
  returnToPendingAt?: string;
  returnToPendingBy?: string;
  returnToPendingReason?: string;
}

export type RdvPeriodFilter = 'today' | 'week' | 'month' | 'custom' | 'all';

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

export type ServiceCategory = 
  | 'DESCARGA'
  | 'CARGA'
  | 'ENSAQUE'
  | 'GRANEL'
  | 'DIARIA_AJUDANTE'
  | 'HORA_EXTRA'
  | 'OUTROS';

export interface ServicePriceItem {
  code: string;
  name: string;
  category: ServiceCategory;
  unit: string; // 'SC' (saca), 'TON' (tonelada), 'DIA' (diária), 'HORA' (hora), 'UNID' (unidade), etc.
  prices: {
    2021: number;
    2022: number;
    2023: number;
    2024: number;
    2025: number;
    2026: number;
  };
  description?: string;
  isAfter17hRate?: boolean;
}

export interface GuaranteedDailyRateConfig {
  year: number;
  dailyRate: number; // R$ 213,25 em 2026
  inpcAdjustmentPercent: number; // Ex: 7.0% em 2026
  notes?: string;
}

export interface CargoMovementRecord {
  id: string;
  date: string; // YYYY-MM-DD
  dayOfWeek?: string; // 'Segunda-feira', 'Terça-feira', etc.
  serviceCode: string;
  serviceName: string;
  quantity: number;
  collaboratorsCount: number; // Nº de movimentadores / colaboradores no dia/operação
  unit: string;
  unitPrice: number;
  totalPrice: number;
  isAfter17h?: boolean; // Operação realizada após as 17h (tarifa especial)
  workerNames?: string; // Nomes dos diaristas / ajudantes
  ticketOriginNumber?: string; // Número da etiqueta de campo F_060
  sector?: 'RECEBIMENTO' | 'EXPEDIÇÃO' | 'DIARISTA' | 'REBENEFÍCIO' | 'OUTROS';
  observations?: string;
  supervisorName?: string;
  createdAt: string;
}

export interface DayWeeklySummary {
  date: string;
  dayOfWeek: string;
  formattedDate: string;
  items: {
    serviceCode: string;
    serviceName: string;
    unit: string;
    unitPrice: number;
    quantity: number;
    total: number;
  }[];
  totalProduction: number; // Soma de quantidade × preço
  totalWorkersOnDay: number; // Contagem de movimentadores alocados no dia
  guaranteedDailyFloor: number; // totalWorkersOnDay × dailyRate
  dailyComplement: number; // Max(0, guaranteedDailyFloor - totalProduction)
  totalDayAmount: number; // totalProduction + dailyComplement
}

export interface WeeklyCalculationResult {
  weekIdentifier: string; // Ex: "2026-W35" ou "25/08/2026 a 29/08/2026"
  startDate: string;
  endDate: string;
  days: DayWeeklySummary[];
  totalProductionWeekly: number;
  totalComplementWeekly: number;
  totalGeneralWeekly: number;
  totalWorkersDaysWeekly: number;
  totalVolumeMovementWeekly: number; // Soma de sacas / toneladas
}

export interface FieldCargoTicket {
  id: string;
  ticketNumber: string;
  date: string;
  sector: 'RECEBIMENTO' | 'EXPEDIÇÃO' | 'DIARISTA' | 'REBENEFÍCIO';
  serviceCode: string;
  serviceName: string;
  quantity: number;
  unit: string;
  isAfter17h: boolean;
  collaboratorsCount: number;
  responsibleName: string;
  signatureStatus: 'ASSINADO' | 'PENDENTE';
  truckPlate?: string;
  driverName?: string;
  convertedToRecordId?: string; // Se já foi lançado em REGISTROS
  notes?: string;
  createdAt: string;
}

export interface MovementRevision {
  revision: number;
  date: string;
  description: string;
  author: string;
  approver: string;
  status: 'VIGENTE' | 'HISTÓRICO';
  notes?: string;
}

export interface CostSimulationItem {
  serviceCode: string;
  serviceName: string;
  quantity: number;
  unit: string;
  unitPrice: number;
}

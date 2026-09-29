export type ServiceCategory = 
  | 'DESCARGA'
  | 'CARGA'
  | 'REMOCAO'
  | 'ENSAQUE'
  | 'GRANEL'
  | 'CAIXAS'
  | 'DIARIA_AJUDANTE'
  | 'HORA_EXTRA'
  | 'OUTROS';

export interface ServicePriceItem {
  code: string;
  name: string;
  category?: ServiceCategory;
  unit: string; // 'SC' (saca), 'CX' (caixa), 'DIA' (diária), 'HORA' (hora), 'UNID' (unidade), etc.
  operationalNumber?: number; // 1-14 para a visualização simplificada em Lançamentos/Resultado
  isOperationalActive?: boolean; // Itens com uso ativo no dia a dia
  is50Percent?: boolean; // Tarifa adicional de 50%
  isDiarista?: boolean; // Serviços de diaristas/movimentadores
  isEligibleBase?: boolean; // Serviços 'cheios' elegíveis para o custo_base do complemento
  prices: Record<number, number>; // Ano -> Preço unitário (ex: 2021: 0.6500, 2026: 0.8820)
  description?: string;
  isAfter17hRate?: boolean;
}

export interface GuaranteedDailyRateConfig {
  year: number;
  dailyRate: number; // R$ 213,2475 em 2026 (Serviço 15)
  inpcAdjustmentPercent: number; // Ex: 7.0% em 2026
  cestaBasicaPercent?: number; // Ex: 0.0%
  notes?: string;
}

export interface YearAdjustmentConfig {
  year: number;
  cestaBasicaPct: number; // Cesta básica (%)
  inpcPct: number; // INPC / Ajuste real (%)
  notes?: string;
}

export interface MotorReajusteState {
  years: number[]; // [2021, 2022, 2023, 2024, 2025, 2026]
  activeYear: number; // Ano vigente padrão (ex: 2026)
  yearConfigs: Record<number, YearAdjustmentConfig>; // Ano -> { cestaBasicaPct, inpcPct }
  serviceOverrides: Record<number, Record<string, number>>; // Ano -> serviceName -> % de ajuste aplicado
  basePrices: Record<string, number>; // serviceName -> Preço base de 2021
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
  sectorObservacao?: string; // Mapeamento automático (ex: "DESCARGA SAC.", "REMOÇÃO", "JOEL / RUSSO")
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
    isEligibleBase?: boolean;
    isDiarista?: boolean;
  }[];
  // Fórmulas Oficiais da Planilha:
  totalProduction: number; // SOMA(custo_dia) de todos os serviços do dia
  nColaboradoresForaDiaria: number; // MAIOR n_colaboradores entre registros com serviço não-diarista
  custoBaseElegivel: number; // SOMA custo_dia dos serviços cheios elegíveis
  valorDiariaMovimentador: number; // Valor unitário vigente do serviço 'diarista movimentador'
  dailyComplement: number; // MAX(0, n_colab_fora_diaria * valor_diaria_movimentador - custo_base_elegivel)
  totalDayAmount: number; // totalProduction + dailyComplement
  totalWorkersOnDay: number; // Contagem de colaboradores do dia
}

export interface WeeklyCalculationResult {
  weekIdentifier: string; // Ex: "25/08/2026 a 29/08/2026"
  startDate: string;
  endDate: string;
  days: DayWeeklySummary[];
  totalProductionWeekly: number; // Soma de produção da semana
  totalComplementWeekly: number; // Soma de complementos da semana
  totalGeneralWeekly: number; // Valor final da semana (Seg a Sex / Sáb)
  totalWorkersDaysWeekly: number;
  totalVolumeMovementWeekly: number; // Soma de quantidades movimentadas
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


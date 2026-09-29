import {
  ServicePriceItem,
  GuaranteedDailyRateConfig,
  CargoMovementRecord,
  FieldCargoTicket,
  MovementRevision,
  MotorReajusteState
} from './types';

// ============================================================================
// 17 SERVIÇOS OFICIAIS DA TABELA MESTRE (F_060)
// Mapeamento canônico obrigatório pelo NOME do serviço
// ============================================================================
export const OFFICIAL_MASTER_SERVICES: Omit<ServicePriceItem, 'prices'>[] = [
  {
    code: '1',
    name: 'Descarga de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag',
    category: 'DESCARGA',
    unit: 'SC',
    operationalNumber: 1,
    isOperationalActive: true,
    is50Percent: false,
    isDiarista: false,
    isEligibleBase: true,
    description: 'Descarga manual de sacaria para bloco ou corte na moega/big bag.'
  },
  {
    code: '2',
    name: 'Descarga sacaria 30/60,5 kg p/bloco ou corte na moega/big bag (50%)',
    category: 'DESCARGA',
    unit: 'SC',
    operationalNumber: 2,
    isOperationalActive: true,
    is50Percent: true,
    isDiarista: false,
    isEligibleBase: false,
    description: 'Descarga de sacaria com adicional de 50% de hora extra / pós 17h.'
  },
  {
    code: '3',
    name: 'Remoção de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag',
    category: 'REMOCAO',
    unit: 'SC',
    operationalNumber: 3,
    isOperationalActive: true,
    is50Percent: false,
    isDiarista: false,
    isEligibleBase: true,
    description: 'Remoção e transferência interna de sacas entre blocos ou moega.'
  },
  {
    code: '4',
    name: 'Emalar sacaria vazia (fazer malas) / saco',
    category: 'OUTROS',
    unit: 'SC',
    operationalNumber: 4,
    isOperationalActive: true,
    is50Percent: false,
    isDiarista: false,
    isEligibleBase: true,
    description: 'Arrumação e amarração de fardos de sacos vazios higienizados.'
  },
  {
    code: '5',
    name: 'Ensaque da máquina p/ bloco/container/pallets 30/60 kg',
    category: 'ENSAQUE',
    unit: 'SC',
    operationalNumber: 5,
    isOperationalActive: true,
    is50Percent: false,
    isDiarista: false,
    isEligibleBase: true,
    description: 'Operação de pesagem, ensaque e paletização de café dos silos.'
  },
  {
    code: '6',
    name: 'Ensaque da máquina p/ bloco ou container 30/60 kg (extra 50%)',
    category: 'ENSAQUE',
    unit: 'SC',
    operationalNumber: 6,
    isOperationalActive: true,
    is50Percent: true,
    isDiarista: false,
    isEligibleBase: false,
    description: 'Ensaque de café em horário extraordinário (+50%).'
  },
  {
    code: '7',
    name: 'Carga de sacaria 30/60,5 kg do bloco p/ container/caminhão/pallet',
    category: 'CARGA',
    unit: 'SC',
    operationalNumber: 7,
    isOperationalActive: true,
    is50Percent: false,
    isDiarista: false,
    isEligibleBase: true,
    description: 'Carregamento de sacaria para contêiner de exportação ou caminhão.'
  },
  {
    code: '8',
    name: 'Carga sacaria 30/60,5 kg bloco p/ container/caminhão/pallet (50%)',
    category: 'CARGA',
    unit: 'SC',
    operationalNumber: 8,
    isOperationalActive: true,
    is50Percent: true,
    isDiarista: false,
    isEligibleBase: false,
    description: 'Carregamento de sacaria com adicional de 50%.'
  },
  {
    code: '9',
    name: 'Carga/Descarga caixas 5, 10, 30 kg',
    category: 'CAIXAS',
    unit: 'CX',
    isOperationalActive: false,
    is50Percent: false,
    isDiarista: false,
    isEligibleBase: false,
    description: 'Movimentação manual de caixas especiais (sem uso ativo corrente).'
  },
  {
    code: '10',
    name: 'Carga/Descarga caixas 5, 10, 30 kg (extra 50%)',
    category: 'CAIXAS',
    unit: 'CX',
    isOperationalActive: false,
    is50Percent: true,
    isDiarista: false,
    isEligibleBase: false,
    description: 'Movimentação de caixas especiais em horário extra (+50%).'
  },
  {
    code: '11',
    name: 'Descarga a granel direto na moega',
    category: 'GRANEL',
    unit: 'SC',
    operationalNumber: 9,
    isOperationalActive: true,
    is50Percent: false,
    isDiarista: false,
    isEligibleBase: true,
    description: 'Abertura de bicas e descida de grãos na moega de recebimento.'
  },
  {
    code: '12',
    name: 'Descarga a granel direto na moega (extra 50%)',
    category: 'GRANEL',
    unit: 'SC',
    operationalNumber: 10,
    isOperationalActive: true,
    is50Percent: true,
    isDiarista: false,
    isEligibleBase: false,
    description: 'Descarga a granel em horário extraordinário (+50%).'
  },
  {
    code: '13',
    name: 'Serviços prestados por diarista',
    category: 'DIARIA_AJUDANTE',
    unit: 'DIA',
    operationalNumber: 11,
    isOperationalActive: true,
    is50Percent: false,
    isDiarista: true,
    isEligibleBase: false,
    description: 'Diária integral operacional de ajudante geral (Joel / Russo).'
  },
  {
    code: '14',
    name: 'Serviços prestados por diarista (hora extra 50%)',
    category: 'HORA_EXTRA',
    unit: 'HORA',
    operationalNumber: 12,
    isOperationalActive: true,
    is50Percent: true,
    isDiarista: true,
    isEligibleBase: false,
    description: 'Hora extra operacional com adicional de 50% para diarista.'
  },
  {
    code: '15',
    name: 'Serviços prestados por diarista movimentador',
    category: 'DIARIA_AJUDANTE',
    unit: 'DIA',
    operationalNumber: 13,
    isOperationalActive: true,
    is50Percent: false,
    isDiarista: true,
    isEligibleBase: false,
    description: 'Diária padrão do movimentador de carga (usada como base do complemento de piso).'
  },
  {
    code: '16',
    name: 'Hora extra (50%) movimentador (complemento)',
    category: 'HORA_EXTRA',
    unit: 'HORA',
    operationalNumber: 14,
    isOperationalActive: true,
    is50Percent: true,
    isDiarista: true,
    isEligibleBase: false,
    description: 'Hora extra com 50% de adicional para movimentador.'
  },
  {
    code: '17',
    name: 'Ganho mínimo garantido ao diarista movimentador',
    category: 'DIARIA_AJUDANTE',
    unit: 'DIA',
    isOperationalActive: false,
    is50Percent: false,
    isDiarista: true,
    isEligibleBase: false,
    description: 'Cláusula contratual de ganho mínimo diário garantido.'
  }
];

// Arredondamento oficial da planilha: ROUNDUP(x; 4)
export const roundUp4 = (val: number): number => {
  if (!isFinite(val) || isNaN(val)) return 0;
  const cleaned = Number(val.toFixed(8));
  return Math.ceil(cleaned * 10000) / 10000;
};

// ============================================================================
// ESTADO INICIAL DO MOTOR DE REAJUSTE (2021 A 2026)
// ============================================================================
export const INITIAL_BASE_PRICES_2021: Record<string, number> = {
  'Descarga de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag': 0.6500,
  'Descarga sacaria 30/60,5 kg p/bloco ou corte na moega/big bag (50%)': 0.9750,
  'Remoção de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag': 0.6500,
  'Emalar sacaria vazia (fazer malas) / saco': 0.1600,
  'Ensaque da máquina p/ bloco/container/pallets 30/60 kg': 0.6500,
  'Ensaque da máquina p/ bloco ou container 30/60 kg (extra 50%)': 0.9750,
  'Carga de sacaria 30/60,5 kg do bloco p/ container/caminhão/pallet': 0.6145,
  'Carga sacaria 30/60,5 kg bloco p/ container/caminhão/pallet (50%)': 0.9215,
  'Carga/Descarga caixas 5, 10, 30 kg': 0.4800,
  'Carga/Descarga caixas 5, 10, 30 kg (extra 50%)': 0.7200,
  'Descarga a granel direto na moega': 0.3926,
  'Descarga a granel direto na moega (extra 50%)': 0.5888,
  'Serviços prestados por diarista': 138.2500,
  'Serviços prestados por diarista (hora extra 50%)': 25.9000,
  'Serviços prestados por diarista movimentador': 157.1400,
  'Hora extra (50%) movimentador (complemento)': 29.0200,
  'Ganho mínimo garantido ao diarista movimentador': 157.1400
};

// Valores exatos históricos por ano para inicialização fiel da planilha
export const EXACT_HISTORICAL_PRICES: Record<number, Record<string, number>> = {
  2021: {
    'Descarga de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag': 0.6500,
    'Descarga sacaria 30/60,5 kg p/bloco ou corte na moega/big bag (50%)': 0.9750,
    'Remoção de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag': 0.6500,
    'Emalar sacaria vazia (fazer malas) / saco': 0.1600,
    'Ensaque da máquina p/ bloco/container/pallets 30/60 kg': 0.6500,
    'Ensaque da máquina p/ bloco ou container 30/60 kg (extra 50%)': 0.9750,
    'Carga de sacaria 30/60,5 kg do bloco p/ container/caminhão/pallet': 0.6145,
    'Carga sacaria 30/60,5 kg bloco p/ container/caminhão/pallet (50%)': 0.9215,
    'Carga/Descarga caixas 5, 10, 30 kg': 0.4800,
    'Carga/Descarga caixas 5, 10, 30 kg (extra 50%)': 0.7200,
    'Descarga a granel direto na moega': 0.3926,
    'Descarga a granel direto na moega (extra 50%)': 0.5888,
    'Serviços prestados por diarista': 138.2500,
    'Serviços prestados por diarista (hora extra 50%)': 25.9000,
    'Serviços prestados por diarista movimentador': 157.1400,
    'Hora extra (50%) movimentador (complemento)': 29.0200,
    'Ganho mínimo garantido ao diarista movimentador': 157.1400
  },
  2022: {
    'Descarga de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag': 0.7183,
    'Descarga sacaria 30/60,5 kg p/bloco ou corte na moega/big bag (50%)': 1.0774,
    'Remoção de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag': 0.7183,
    'Emalar sacaria vazia (fazer malas) / saco': 0.1768,
    'Ensaque da máquina p/ bloco/container/pallets 30/60 kg': 0.7183,
    'Ensaque da máquina p/ bloco ou container 30/60 kg (extra 50%)': 1.0774,
    'Carga de sacaria 30/60,5 kg do bloco p/ container/caminhão/pallet': 0.6791,
    'Carga sacaria 30/60,5 kg bloco p/ container/caminhão/pallet (50%)': 1.0183,
    'Carga/Descarga caixas 5, 10, 30 kg': 0.5304,
    'Carga/Descarga caixas 5, 10, 30 kg (extra 50%)': 0.7956,
    'Descarga a granel direto na moega': 0.4339,
    'Descarga a granel direto na moega (extra 50%)': 0.6507,
    'Serviços prestados por diarista': 152.7663,
    'Serviços prestados por diarista (hora extra 50%)': 28.6195,
    'Serviços prestados por diarista movimentador': 173.6397,
    'Hora extra (50%) movimentador (complemento)': 32.0671,
    'Ganho mínimo garantido ao diarista movimentador': 173.6397
  },
  2023: {
    'Descarga de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag': 0.7729,
    'Descarga sacaria 30/60,5 kg p/bloco ou corte na moega/big bag (50%)': 1.1593,
    'Remoção de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag': 0.7729,
    'Emalar sacaria vazia (fazer malas) / saco': 0.1903,
    'Ensaque da máquina p/ bloco/container/pallets 30/60 kg': 0.7729,
    'Ensaque da máquina p/ bloco ou container 30/60 kg (extra 50%)': 1.1593,
    'Carga de sacaria 30/60,5 kg do bloco p/ container/caminhão/pallet': 0.7308,
    'Carga sacaria 30/60,5 kg bloco p/ container/caminhão/pallet (50%)': 1.0957,
    'Carga/Descarga caixas 5, 10, 30 kg': 0.5708,
    'Carga/Descarga caixas 5, 10, 30 kg (extra 50%)': 0.8561,
    'Descarga a granel direto na moega': 0.4669,
    'Descarga a granel direto na moega (extra 50%)': 0.7002,
    'Serviços prestados por diarista': 164.3766,
    'Serviços prestados por diarista (hora extra 50%)': 30.7946,
    'Serviços prestados por diarista movimentador': 186.8364,
    'Hora extra (50%) movimentador (complemento)': 34.5042,
    'Ganho mínimo garantido ao diarista movimentador': 186.8364
  },
  2024: {
    'Descarga de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag': 0.8209,
    'Descarga sacaria 30/60,5 kg p/bloco ou corte na moega/big bag (50%)': 1.2312,
    'Remoção de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag': 0.8209,
    'Emalar sacaria vazia (fazer malas) / saco': 0.2021,
    'Ensaque da máquina p/ bloco/container/pallets 30/60 kg': 0.8209,
    'Ensaque da máquina p/ bloco ou container 30/60 kg (extra 50%)': 1.2312,
    'Carga de sacaria 30/60,5 kg do bloco p/ container/caminhão/pallet': 0.7762,
    'Carga sacaria 30/60,5 kg bloco p/ container/caminhão/pallet (50%)': 1.1637,
    'Carga/Descarga caixas 5, 10, 30 kg': 0.6062,
    'Carga/Descarga caixas 5, 10, 30 kg (extra 50%)': 0.9092,
    'Descarga a granel direto na moega': 0.4959,
    'Descarga a granel direto na moega (extra 50%)': 0.7437,
    'Serviços prestados por diarista': 174.5680,
    'Serviços prestados por diarista (hora extra 50%)': 32.7039,
    'Serviços prestados por diarista movimentador': 198.4203,
    'Hora extra (50%) movimentador (complemento)': 36.6435,
    'Ganho mínimo garantido ao diarista movimentador': 198.4203
  },
  2025: {
    'Descarga de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag': 0.82421,
    'Descarga sacaria 30/60,5 kg p/bloco ou corte na moega/big bag (50%)': 1.2363,
    'Remoção de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag': 0.82421,
    'Emalar sacaria vazia (fazer malas) / saco': 0.2030,
    'Ensaque da máquina p/ bloco/container/pallets 30/60 kg': 0.82421,
    'Ensaque da máquina p/ bloco ou container 30/60 kg (extra 50%)': 1.2363,
    'Carga de sacaria 30/60,5 kg do bloco p/ container/caminhão/pallet': 0.7793,
    'Carga sacaria 30/60,5 kg bloco p/ container/caminhão/pallet (50%)': 1.1689,
    'Carga/Descarga caixas 5, 10, 30 kg': 0.5990,
    'Carga/Descarga caixas 5, 10, 30 kg (extra 50%)': 0.8824,
    'Descarga a granel direto na moega': 0.4980,
    'Descarga a granel direto na moega (extra 50%)': 0.7470,
    'Serviços prestados por diarista': 175.3403,
    'Serviços prestados por diarista (hora extra 50%)': 32.8532,
    'Serviços prestados por diarista movimentador': 199.2967,
    'Hora extra (50%) movimentador (complemento)': 36.8125,
    'Ganho mínimo garantido ao diarista movimentador': 199.2985
  },
  2026: {
    'Descarga de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag': 0.8820,
    'Descarga sacaria 30/60,5 kg p/bloco ou corte na moega/big bag (50%)': 1.3229,
    'Remoção de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag': 0.8820,
    'Emalar sacaria vazia (fazer malas) / saco': 0.2173,
    'Ensaque da máquina p/ bloco/container/pallets 30/60 kg': 0.8820,
    'Ensaque da máquina p/ bloco ou container 30/60 kg (extra 50%)': 1.3229,
    'Carga de sacaria 30/60,5 kg do bloco p/ container/caminhão/pallet': 0.8339,
    'Carga sacaria 30/60,5 kg bloco p/ container/caminhão/pallet (50%)': 1.2508,
    'Carga/Descarga caixas 5, 10, 30 kg': 0.6290,
    'Carga/Descarga caixas 5, 10, 30 kg (extra 50%)': 0.9442,
    'Descarga a granel direto na moega': 0.5329,
    'Descarga a granel direto na moega (extra 50%)': 0.7993,
    'Serviços prestados por diarista': 187.6142,
    'Serviços prestados por diarista (hora extra 50%)': 35.1530,
    'Serviços prestados por diarista movimentador': 213.2475,
    'Hora extra (50%) movimentador (complemento)': 39.3894,
    'Ganho mínimo garantido ao diarista movimentador': 213.2494
  }
};

export const INITIAL_MOTOR_REAJUSTE_STATE: MotorReajusteState = {
  years: [2021, 2022, 2023, 2024, 2025, 2026],
  activeYear: 2026,
  yearConfigs: {
    2021: { year: 2021, cestaBasicaPct: 0.0, inpcPct: 0.0, notes: 'Ano base de partida' },
    2022: { year: 2022, cestaBasicaPct: 0.0, inpcPct: 10.5, notes: 'Reajuste global INPC' },
    2023: { year: 2023, cestaBasicaPct: 0.0, inpcPct: 7.6, notes: 'Reajuste global INPC' },
    2024: { year: 2024, cestaBasicaPct: 0.0, inpcPct: 6.2, notes: 'Reajuste global CCT' },
    2025: { year: 2025, cestaBasicaPct: 0.0, inpcPct: 6.6, notes: '5 serviços com override fixo de 10%' },
    2026: { year: 2026, cestaBasicaPct: 0.0, inpcPct: 7.0, notes: 'Vigência 2026 (7% geral, caixas em 5%)' }
  },
  serviceOverrides: {
    2025: {
      'Descarga de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag': 10.0,
      'Remoção de sacaria 30/60,5 kg p/bloco ou corte na moega/big bag': 10.0,
      'Ensaque da máquina p/ bloco/container/pallets 30/60 kg': 10.0,
      'Carga de sacaria 30/60,5 kg do bloco p/ container/caminhão/pallet': 10.0,
      'Descarga a granel direto na moega': 10.0
    },
    2026: {
      'Carga/Descarga caixas 5, 10, 30 kg': 5.0
    }
  },
  basePrices: INITIAL_BASE_PRICES_2021
};

// ============================================================================
// MOTOR DE CÁLCULO DINÂMICO ANO A ANO
// Valor unitário do ano = ROUNDUP( valor_anterior * (1 + reajuste) ; 4 )
// ============================================================================
export const computeAllYearsPrices = (
  state: MotorReajusteState
): Record<number, Record<string, number>> => {
  const result: Record<number, Record<string, number>> = {};
  const sortedYears = [...state.years].sort((a, b) => a - b);

  sortedYears.forEach((year, index) => {
    result[year] = {};

    if (index === 0) {
      // Ano base (2021)
      OFFICIAL_MASTER_SERVICES.forEach(srv => {
        result[year][srv.name] = state.basePrices[srv.name] ?? EXACT_HISTORICAL_PRICES[2021]?.[srv.name] ?? 0;
      });
      return;
    }

    const prevYear = sortedYears[index - 1];
    const prevYearPrices = result[prevYear];
    const yearConfig = state.yearConfigs[year] || { cestaBasicaPct: 0, inpcPct: 0 };
    const defaultReajuste = Number(yearConfig.cestaBasicaPct || 0) + Number(yearConfig.inpcPct || 0);
    const overrides = state.serviceOverrides[year] || {};

    OFFICIAL_MASTER_SERVICES.forEach(srv => {
      // Se não houver modificação nos parâmetros padrão históricos, preservamos com exatidão a série histórica
      const hasCustomOverride = overrides[srv.name] !== undefined;
      const isHistoricalStandard = 
        year <= 2026 && 
        EXACT_HISTORICAL_PRICES[year] && 
        !hasCustomOverride && 
        yearConfig.inpcPct === INITIAL_MOTOR_REAJUSTE_STATE.yearConfigs[year]?.inpcPct &&
        yearConfig.cestaBasicaPct === INITIAL_MOTOR_REAJUSTE_STATE.yearConfigs[year]?.cestaBasicaPct;

      if (isHistoricalStandard && EXACT_HISTORICAL_PRICES[year]?.[srv.name] !== undefined) {
        result[year][srv.name] = EXACT_HISTORICAL_PRICES[year][srv.name];
        return;
      }

      const prevPrice = prevYearPrices ? prevYearPrices[srv.name] : (EXACT_HISTORICAL_PRICES[prevYear]?.[srv.name] || 0);
      const appliedPercent = hasCustomOverride ? overrides[srv.name] : defaultReajuste;

      // Fórmula: ROUNDUP( valor_anterior * (1 + reajuste/100) ; 4 )
      const rawVal = prevPrice * (1 + appliedPercent / 100);
      result[year][srv.name] = roundUp4(rawVal);
    });
  });

  return result;
};

// Gera a Tabela Mestra de Serviços completa (17 itens) com as colunas de preços por ano
export const buildServicePriceTable = (
  state: MotorReajusteState = INITIAL_MOTOR_REAJUSTE_STATE
): ServicePriceItem[] => {
  const calculatedPrices = computeAllYearsPrices(state);

  return OFFICIAL_MASTER_SERVICES.map(srv => {
    const prices: Record<number, number> = {};
    state.years.forEach(yr => {
      prices[yr] = calculatedPrices[yr]?.[srv.name] || 0;
    });

    return {
      ...srv,
      prices
    };
  });
};

export const MASTER_PRICE_TABLE: ServicePriceItem[] = buildServicePriceTable(INITIAL_MOTOR_REAJUSTE_STATE);

export const GUARANTEED_DAILY_RATES: GuaranteedDailyRateConfig[] = [
  { year: 2021, dailyRate: 157.14, inpcAdjustmentPercent: 0.0, notes: 'Contrato inicial firmado' },
  { year: 2022, dailyRate: 173.64, inpcAdjustmentPercent: 10.5, notes: 'Reposição inflacionária INPC' },
  { year: 2023, dailyRate: 186.84, inpcAdjustmentPercent: 7.6, notes: 'Reajuste anual acordado' },
  { year: 2024, dailyRate: 198.42, inpcAdjustmentPercent: 6.2, notes: 'Reajuste CCT' },
  { year: 2025, dailyRate: 199.30, inpcAdjustmentPercent: 6.6, notes: 'Reajuste anual' },
  { year: 2026, dailyRate: 213.2475, inpcAdjustmentPercent: 7.0, notes: 'Garantia de piso diário vigente (Serviço 15)' }
];

export const CURRENT_YEAR = 2026;
export const CURRENT_GUARANTEED_DAILY_RATE = 213.2475; // Diária do diarista movimentador (Item 15)

// Array oficial vazio para produção
export const INITIAL_CARGO_RECORDS: CargoMovementRecord[] = [];
export const INITIAL_FIELD_TICKETS: FieldCargoTicket[] = [];
export const INITIAL_MOVEMENT_REVISIONS: MovementRevision[] = [];

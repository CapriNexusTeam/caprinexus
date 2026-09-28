import {
  ServicePriceItem,
  GuaranteedDailyRateConfig,
  CargoMovementRecord,
  FieldCargoTicket,
  MovementRevision
} from './types';

// Tabela Mestra de Preços (17 Tipos de Serviço Históricos 2021 -> 2026)
export const MASTER_PRICE_TABLE: ServicePriceItem[] = [
  {
    code: 'SRV-01',
    name: 'Descarga de Sacaria Convencional (60kg)',
    category: 'DESCARGA',
    unit: 'SC',
    prices: {
      2021: 0.65,
      2022: 0.72,
      2023: 0.78,
      2024: 0.83,
      2025: 0.88,
      2026: 0.94 // +6.8%
    },
    description: 'Descarga manual de caminhão/carreta para palete ou pilha no armazém.'
  },
  {
    code: 'SRV-02',
    name: 'Carga de Sacaria Convencional (60kg)',
    category: 'CARGA',
    unit: 'SC',
    prices: {
      2021: 0.68,
      2022: 0.75,
      2023: 0.81,
      2024: 0.86,
      2025: 0.91,
      2026: 0.97
    },
    description: 'Carregamento manual de sacas em caminhões, baús ou contêineres.'
  },
  {
    code: 'SRV-03',
    name: 'Descarga a Granel (Moega / Tombador)',
    category: 'GRANEL',
    unit: 'TON',
    prices: {
      2021: 7.20,
      2022: 7.95,
      2023: 8.55,
      2024: 9.10,
      2025: 9.65,
      2026: 10.33
    },
    description: 'Apoio na abertura de bicas, varrição e descida de café a granel na moega.'
  },
  {
    code: 'SRV-04',
    name: 'Carga a Granel (Liner / Bica de Contêiner)',
    category: 'GRANEL',
    unit: 'TON',
    prices: {
      2021: 8.00,
      2022: 8.85,
      2023: 9.50,
      2024: 10.15,
      2025: 10.75,
      2026: 11.50
    },
    description: 'Montagem de liner, acoplamento de bica de carregamento e estufagem.'
  },
  {
    code: 'SRV-05',
    name: 'Ensaque de Café (Balança / Ensacadeira)',
    category: 'ENSAQUE',
    unit: 'SC',
    prices: {
      2021: 0.80,
      2022: 0.88,
      2023: 0.95,
      2024: 1.02,
      2025: 1.08,
      2026: 1.16
    },
    description: 'Operação de enchimento, pesagem e costura de sacas na saída dos silos.'
  },
  {
    code: 'SRV-06',
    name: 'Reensaque / Reparação de Sacaria Danificada',
    category: 'ENSAQUE',
    unit: 'SC',
    prices: {
      2021: 0.90,
      2022: 0.99,
      2023: 1.07,
      2024: 1.14,
      2025: 1.21,
      2026: 1.29
    },
    description: 'Transferência manual de café com troca de saco rasgado e nova costura.'
  },
  {
    code: 'SRV-07',
    name: 'Despejo de Sacaria em Moega (Desensaque)',
    category: 'DESCARGA',
    unit: 'SC',
    prices: {
      2021: 0.55,
      2022: 0.61,
      2023: 0.66,
      2024: 0.70,
      2025: 0.75,
      2026: 0.80
    },
    description: 'Corte de barbante/abertura de sacaria e despejo de grãos no bueiro de alimentação.'
  },
  {
    code: 'SRV-08',
    name: 'Estufagem de Contêiner 20ft / 40ft (Sacaria)',
    category: 'CARGA',
    unit: 'SC',
    prices: {
      2021: 0.75,
      2022: 0.83,
      2023: 0.90,
      2024: 0.96,
      2025: 1.02,
      2026: 1.09
    },
    description: 'Arrumação de sacas dentro de contêiner de exportação com forração de papel kraft.'
  },
  {
    code: 'SRV-09',
    name: 'Descarga de Big Bag (1.000kg - 1.200kg)',
    category: 'DESCARGA',
    unit: 'UNID',
    prices: {
      2021: 9.50,
      2022: 10.50,
      2023: 11.30,
      2024: 12.00,
      2025: 12.75,
      2026: 13.64
    },
    description: 'Engate de alças com empilhadeira, posicionamento e estocagem em galpão.'
  },
  {
    code: 'SRV-10',
    name: 'Carga de Big Bag (1.000kg - 1.200kg)',
    category: 'CARGA',
    unit: 'UNID',
    prices: {
      2021: 9.80,
      2022: 10.80,
      2023: 11.60,
      2024: 12.35,
      2025: 13.10,
      2026: 14.02
    },
    description: 'Carregamento de big bags em carretas prancha ou baú.'
  },
  {
    code: 'SRV-11',
    name: 'Despejo de Big Bag em Moega',
    category: 'GRANEL',
    unit: 'UNID',
    prices: {
      2021: 7.00,
      2022: 7.70,
      2023: 8.30,
      2024: 8.80,
      2025: 9.35,
      2026: 10.00
    },
    description: 'Içamento por talha/empilhadeira e desamarração da válvula inferior do big bag.'
  },
  {
    code: 'SRV-12',
    name: 'Paletização / Repaletização de Lote',
    category: 'OUTROS',
    unit: 'PALETE',
    prices: {
      2021: 12.00,
      2022: 13.20,
      2023: 14.20,
      2024: 15.10,
      2025: 16.00,
      2026: 17.12
    },
    description: 'Montagem de lastro de sacaria sobre palete de madeira (20 a 30 sacas/palete).'
  },
  {
    code: 'SRV-13',
    name: 'Strechamento Manual de Paletes',
    category: 'OUTROS',
    unit: 'PALETE',
    prices: {
      2021: 4.50,
      2022: 5.00,
      2023: 5.40,
      2024: 5.75,
      2025: 6.10,
      2026: 6.53
    },
    description: 'Aplicação de filme stretch manual em toda a altura da carga paletizada.'
  },
  {
    code: 'SRV-14',
    name: 'Diária Operacional de Ajudante / Movimentador (Base)',
    category: 'DIARIA_AJUDANTE',
    unit: 'DIA',
    prices: {
      2021: 148.00,
      2022: 163.50,
      2023: 176.00,
      2024: 187.00,
      2025: 199.30,
      2026: 213.25
    },
    description: 'Diária integral para serviços gerais de movimentação, apoio e limpeza interna.'
  },
  {
    code: 'SRV-15',
    name: 'Meia Diária Operacional de Ajudante',
    category: 'DIARIA_AJUDANTE',
    unit: 'MEIA_DIA',
    prices: {
      2021: 85.00,
      2022: 94.00,
      2023: 101.00,
      2024: 107.50,
      2025: 114.50,
      2026: 122.50
    },
    description: 'Período de até 4 horas de trabalho para suporte pontual.'
  },
  {
    code: 'SRV-16',
    name: 'Hora Extra Operacional (Após as 17h / +50%)',
    category: 'HORA_EXTRA',
    unit: 'HORA',
    prices: {
      2021: 25.20,
      2022: 27.80,
      2023: 29.90,
      2024: 31.80,
      2025: 33.90,
      2026: 36.35
    },
    description: 'Hora trabalhada além da jornada padrão com adicional de 50% contratual.'
  },
  {
    code: 'SRV-17',
    name: 'Acréscimo de Movimentação Noturna / Domingo (+100%)',
    category: 'HORA_EXTRA',
    unit: 'HORA',
    prices: {
      2021: 33.60,
      2022: 37.10,
      2023: 39.90,
      2024: 42.40,
      2025: 45.20,
      2026: 48.45
    },
    description: 'Operação especial aos domingos ou feriados nacionais.'
  }
];

// Configuração histórica de Piso Mínimo Garantido
export const GUARANTEED_DAILY_RATES: GuaranteedDailyRateConfig[] = [
  { year: 2021, dailyRate: 148.00, inpcAdjustmentPercent: 5.4, notes: 'Contrato inicial firmado' },
  { year: 2022, dailyRate: 163.50, inpcAdjustmentPercent: 10.5, notes: 'Reposição inflacionária INPC' },
  { year: 2023, dailyRate: 176.00, inpcAdjustmentPercent: 7.6, notes: 'Reajuste anual acordado' },
  { year: 2024, dailyRate: 187.00, inpcAdjustmentPercent: 6.2, notes: 'Reajuste CCT' },
  { year: 2025, dailyRate: 199.30, inpcAdjustmentPercent: 6.6, notes: 'Reajuste anual F_060' },
  { year: 2026, dailyRate: 213.25, inpcAdjustmentPercent: 7.0, notes: 'Garantia de piso diário vigente (Ver.02)' }
];

export const CURRENT_YEAR = 2026;
export const CURRENT_GUARANTEED_DAILY_RATE = 213.25;

// Array oficial vazio para produção (sem dados simulados)
export const INITIAL_CARGO_RECORDS: CargoMovementRecord[] = [];

export const INITIAL_FIELD_TICKETS: FieldCargoTicket[] = [];

export const INITIAL_MOVEMENT_REVISIONS: MovementRevision[] = [];

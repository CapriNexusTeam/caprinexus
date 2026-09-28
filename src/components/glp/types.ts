export const LOGO_URL = "https://img.icons8.com/fluency/96/artificial-intelligence.png";

export interface GlpExchangeRecord {
  id: string;
  data: string; // YYYY-MM-DD
  horario: string; // HH:MM
  empilhadeira: 'EMP01' | 'EMP02';
  horimetro: number; // Leitura atual do painel
  colaborador: 'Alexandre' | 'Claudio' | 'Valter' | string;
  custo: number; // Custo do botijão em R$ (padrão 180.00)
  observacao?: string;
  createdAt: string;
}

export interface EquipmentInfo {
  tag: 'EMP01' | 'EMP02';
  nome: string;
  capacidadeCarga: string;
  tipoCombustao: string;
  anoFabricacao: number;
  horimetroBase: number;
  status: 'OPERACIONAL' | 'MANUTENÇÃO';
}

export interface GlpCalculatedEntry {
  record: GlpExchangeRecord;
  horimetroAnterior: number;
  horasConsumidas: number;
  rendimentoClass: 'EXCELENTE' | 'NORMAL' | 'BAIXO' | 'ALERTA';
}

export type GlpSubTab = 'dashboard' | 'registro' | 'consumo';

export interface GlpFilterState {
  dataInicio: string;
  dataFim: string;
  ano: string; // 'TODOS' | '2025' | '2026'
  empilhadeira: string; // 'TODOS' | 'EMP01' | 'EMP02'
  colaborador: string; // 'TODOS' | string
}

export type PlanoSector =
  | 'Armazém'
  | 'Recebimento'
  | 'Rebenefício'
  | 'Expedição'
  | 'Embalagem'
  | 'Manutenção'
  | 'Produção'
  | 'Qualidade'
  | 'Administrativo'
  | 'Logística'
  | 'RH'
  | 'Financeiro'
  | 'TI'
  | 'Segurança do Trabalho'
  | (string & {});

export type PlanoCategory =
  | 'Manutenção'
  | 'Qualidade'
  | 'Segurança'
  | 'Infraestrutura'
  | 'Processo'
  | 'Treinamento'
  | 'Equipamento'
  | 'Outros'
  | (string & {});

export type PlanoPriority = 'Baixa' | 'Média' | 'Alta' | 'Crítica' | (string & {});

export type PlanoStatus = 'Não Iniciado' | 'Em Andamento' | 'Concluído' | 'Atrasado' | (string & {});

export interface PlanoCadastrosConfig {
  setores: string[];
  colaboradores: string[];
  categorias: string[];
  prioridades: string[];
  status: string[];
}

export interface ActionItem {
  id: number; // Row ID (=ROW()-9 or sequential)
  dataInicio: string; // YYYY-MM-DD
  setor: PlanoSector;
  categoria: PlanoCategory;
  pendencia: string; // O quê (What)
  porQue?: string; // Por que (Why)
  onde?: string; // Onde (Where)
  descAcao: string; // Como (How)
  quantoCusta?: number; // Quanto custa R$ (How Much)
  prioridade: PlanoPriority;
  responsavel: string; // Quem (Who)
  prazo: string; // Quando (When) - YYYY-MM-DD
  dataConcluida?: string; // YYYY-MM-DD (when completed)
  status: PlanoStatus;
  observacao?: string;
  validacaoEficacia?: {
    avaliada: boolean;
    eficaz: boolean;
    dataValidacao?: string;
    avaliador?: string;
    parecer?: string;
  };
}

export type PrazoAlert = 'concluido' | 'atrasado' | 'vence_breve' | 'no_prazo' | 'nao_iniciado';

export interface ActionCalculatedStats {
  tempoConclusaoDias: number | null; // Days remaining (if open) or days taken (if closed)
  tempoTexto: string;
  alertaPrazo: PrazoAlert;
  alertaTexto: string;
  isAtrasado: boolean;
}

export interface PlanoFilterState {
  setor: string;
  categoria: string;
  prioridade: string;
  status: string;
  responsavel: string;
  termoBusca: string;
}

export interface SectorSummary {
  setor: PlanoSector;
  total: number;
  concluido: number;
  emAndamento: number;
  atrasado: number;
  naoIniciado: number;
  percentConcluido: number;
}

export interface ResponsavelSummary {
  responsavel: string;
  total: number;
  concluido: number;
  emAndamento: number;
  atrasado: number;
  percentConcluido: number;
}

export interface PrioritySummary {
  prioridade: PlanoPriority;
  total: number;
  percentual: number;
  color: string;
}

export interface PlanoReuniao {
  id: string;
  titulo: string;
  data: string; // YYYY-MM-DD
  horario: string; // HH:MM
  local: string;
  itensPauta: number[]; // IDs das ações vinculadas 5W2H
  participantes: string[];
  status: 'Agendada' | 'Em Andamento' | 'Realizada' | 'Cancelada';
  pautaDescricao?: string;
  ataDecisoes?: string;
  criadoEm: string;
}

export const PLANO_SENHA_DOC = 'PLANODEACAOMELHORIACONTINUA';

export type QualilabCategoria = 
  | 'Classificação Física'
  | 'Torra'
  | 'Cupping'
  | 'Atividade Geral'
  | 'Envio de Amostra'
  | 'Liga'
  | 'Emissão de Guia';

export const QUALILAB_CATEGORIAS_FIXAS: QualilabCategoria[] = [
  'Classificação Física',
  'Torra',
  'Cupping',
  'Atividade Geral',
  'Envio de Amostra',
  'Liga',
  'Emissão de Guia'
];

export type QualilabPrioridade = 'Baixa' | 'Média' | 'Alta' | 'Crítica';

export type QualilabStatus = 'Não Iniciado' | 'Em Andamento' | 'Concluído' | 'Impedido';

export type QualilabPeriodoFiltro = 'diario' | 'semanal' | 'mensal';

export type QualilabSubTab = 
  | 'dashboard' 
  | 'apontamento' 
  | 'registro' 
  | 'cadastros' 
  | 'sugestoes' 
  | 'logs';

export interface QualilabApontamento {
  id: string;
  dataEntrada: string;           // YYYY-MM-DD
  setor: string;                 // Setor operacional (ex: Laboratório, Classificação)
  categoria: QualilabCategoria;  // Atividade fixa
  subtipo: string;               // Detalhamento configurável
  loteRef: string;               // Lote ou referência
  fornecedorCliente: string;     // Depositante, cooperativa ou cliente
  observacao?: string;
  prioridade: QualilabPrioridade;// Baixa, Média, Alta, Crítica
  responsavel: string;           // Colaborador responsável
  prazo: string;                 // YYYY-MM-DD (calculado pela prioridade)
  status: QualilabStatus;        // Não Iniciado, Em Andamento, Concluído, Impedido
  dataConclusao?: string;        // YYYY-MM-DD quando concluído
  tempoConclusaoDias?: number;   // Calculado (dataConclusao - dataEntrada)
  naoConforme?: boolean;         // Indicador de atenção operacional
  criadoEm?: string;
  atualizadoEm?: string;
}

export interface QualilabResponsavelStat {
  responsavel: string;
  entradas: number;
  entregas: number;
  emAberto: number;
  atrasadas: number;
}

export interface QualilabAtividadeStat {
  atividade: QualilabCategoria;
  recebidas: number;
  entregues: number;
  emAberto: number;
  taxaEntrega: number;
  tempoMedioDias: number;
}

export interface QualilabDiaEvolucao {
  data: string; // DD/MM ou YYYY-MM-DD
  entradas: number;
  entregas: number;
}

// --- SUGESTÕES EXCLUSIVAS DO REGISTRO OPERACIONAL ---
export type QualilabSugestaoStatus = 'PENDENTE' | 'APLICADO';

export interface QualilabSugestao {
  id: string;
  sugestao: string;
  ondeSeAplica: string;
  status: QualilabSugestaoStatus;
  criadoPor: string;
  data: string; // DD/MM/YYYY
  hora: string; // HH:mm
  dataHoraIso: string;
  atualizadoEm?: string;
  atualizadoPor?: string;
}

export const QUALILAB_ONDE_SE_APLICA_PRESETS: string[] = [
  'Dashboard QUALILAB',
  'Coleta e Apontamento',
  'Tabela de Registros',
  'Central de Apoio / Cadastros',
  'Classificação Física',
  'Torra e Cupping',
  'Laudos e Resultados Técnicos',
  'Geral do Registro Operacional'
];

// --- LOGS EXCLUSIVOS DO REGISTRO OPERACIONAL ---
export type QualilabLogAcao = 
  | 'CRIACAO' 
  | 'EDICAO' 
  | 'STATUS' 
  | 'EXCLUSAO' 
  | 'IMPORTACAO' 
  | 'SUGESTAO' 
  | 'CADASTRO';

export interface QualilabLog {
  id: string;
  dataHora: string;
  usuario: string;
  acao: QualilabLogAcao;
  titulo: string;
  detalhes?: string;
}

// --- NOTIFICAÇÕES EXCLUSIVAS DO REGISTRO OPERACIONAL ---
export type QualilabNotificacaoTipo = 'SUGESTAO' | 'REGISTRO' | 'AVISO' | 'CADASTRO';

export interface QualilabNotificacaoItem {
  id: string;
  tipo: QualilabNotificacaoTipo;
  titulo: string;
  detalhes: string;
  subdetalhes?: string;
  dataHora: string;
  timestamp: number;
  targetSubTab?: QualilabSubTab;
  lida?: boolean;
  lidaPor?: string[];
  criadoEm?: string;
}

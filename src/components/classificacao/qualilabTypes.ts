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

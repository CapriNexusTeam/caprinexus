// src/types/projetosPdcaTypes.ts
// Tipos e Interfaces Oficiais do Módulo de Projetos e Melhoria Contínua (PDCA)

export type PdcaFase = 'P' | 'D' | 'C' | 'A';

export const PDCA_FASES: Array<{ key: PdcaFase; label: string; nomeCompleto: string; cor: string }> = [
  { key: 'P', label: 'Planejar', nomeCompleto: 'P — Planejar', cor: 'sky' },
  { key: 'D', label: 'Executar', nomeCompleto: 'D — Executar', cor: 'amber' },
  { key: 'C', label: 'Verificar', nomeCompleto: 'C — Verificar', cor: 'indigo' },
  { key: 'A', label: 'Agir', nomeCompleto: 'A — Agir', cor: 'emerald' },
];

export type ProjetoPrioridade = 'Baixa' | 'Média' | 'Alta' | 'Urgente';

export type AtividadeStatus = 'Não iniciada' | 'Em andamento' | 'Concluída' | 'Cancelada';

export type ProjetoSituacaoPrazo = 'Sem atividades' | 'Concluído' | 'Prazo vencido' | 'Atenção' | 'Em dia';

export type IndicadorSentido = 'Menor é melhor' | 'Maior é melhor';

export type IndicadorFrequencia = 'Diária' | 'Semanal' | 'Quinzenal' | 'Mensal' | 'Trimestral';

export type IndicadorSituacao = 'Sem medições' | 'Meta atingida' | 'Em evolução' | 'Sem melhora' | 'Piorou';

export interface PdcaAnexoItem {
  id: string;
  nome: string;
  url: string; // Base64 dataUrl ou Storage URL
  tipo?: string;
  tamanho?: number;
  enviadoEm: string;
  enviadoPor: string;
}

export interface PdcaComentarioItem {
  id: string;
  autorId: string;
  autorNome: string;
  autorEmail?: string;
  texto: string;
  criadoEm: string;
}

export interface PdcaHistoricoItem {
  id: string;
  dataHora: string;
  usuarioId: string;
  usuarioNome: string;
  acao: string;
  campoAlterado?: string;
  valorAnterior?: string;
  valorNovo?: string;
  detalhes?: string;
}

export interface PdcaParticipante {
  id: string;
  nome: string;
  email?: string;
  cargo?: string;
}

// -------------------------------------------------------------
// PROJETO PDCA
// -------------------------------------------------------------
export interface ProjetoPdca {
  id: string;
  codigo: string; // PRJ-000, PRJ-001, etc.
  nome: string;
  descricaoProblema: string;
  objetivo: string;
  area: string; // Setor
  prioridade: ProjetoPrioridade;
  responsavelId: string;
  responsavelNome: string;
  responsavelEmail?: string;
  criadorId: string;
  criadorNome: string;
  criadorEmail?: string;
  dataInicio: string; // YYYY-MM-DD
  prazoFinal: string; // YYYY-MM-DD
  participantesAdicionais?: PdcaParticipante[];
  anexos?: PdcaAnexoItem[];
  comentarios?: PdcaComentarioItem[];
  historico: PdcaHistoricoItem[];
  isDemonstrativo?: boolean;
  status: 'Não iniciado' | 'Em andamento' | 'Concluído' | 'Cancelado';
  dataConclusao?: string;
  concluidoPor?: string;
  criadoEm: string;
  atualizadoEm: string;
}

// -------------------------------------------------------------
// ATIVIDADE PDCA
// -------------------------------------------------------------
export interface AtividadePdca {
  id: string;
  projetoId: string;
  projetoCodigo?: string;
  fase: PdcaFase;
  descricao: string;
  responsavelId: string;
  responsavelNome: string;
  responsavelEmail?: string;
  prioridade: ProjetoPrioridade;
  dataInicio: string;
  prazo: string;
  dataConclusao?: string;
  status: AtividadeStatus;
  comoExecutar?: string;
  comentarios?: PdcaComentarioItem[];
  anexos?: PdcaAnexoItem[];
  historico: PdcaHistoricoItem[];
  isDemonstrativo?: boolean;
  criadoEm: string;
  atualizadoEm: string;
}

// -------------------------------------------------------------
// INDICADOR PDCA
// -------------------------------------------------------------
export interface IndicadorPdca {
  id: string;
  projetoId: string;
  projetoCodigo?: string;
  nome: string;
  unidade: string;
  sentido: IndicadorSentido;
  linhaDeBase: number;
  meta: number;
  frequencia: IndicadorFrequencia;
  responsavelId: string;
  responsavelNome: string;
  responsavelEmail?: string;
  dataInicioAcompanhamento: string; // YYYY-MM-DD
  orientacoes?: string;
  isDemonstrativo?: boolean;
  criadoEm: string;
  atualizadoEm: string;
}

// -------------------------------------------------------------
// MEDIÇÃO MANUAL DO INDICADOR
// -------------------------------------------------------------
export interface MedicaoPdca {
  id: string;
  indicadorId: string;
  projetoId: string;
  projetoCodigo?: string;
  dataMedicao: string; // YYYY-MM-DD
  valor: number;
  atividadeRelacionadaId?: string;
  faseRelacionada?: PdcaFase;
  observacoes?: string;
  evidencias?: PdcaAnexoItem[];
  autorId: string;
  autorNome: string;
  criadoEm: string; // ISO timestamp rigoroso para desempate
  isDemonstrativo?: boolean;
}

// -------------------------------------------------------------
// ESTRUTURAS DE CÁLCULO E ANÁLISE METODOLÓGICA
// -------------------------------------------------------------
export interface IndicadorCalculado {
  indicador: IndicadorPdca;
  numeroMedicoes: number;
  dataUltimaMedicao: string | null;
  ultimoValor: number | null;
  variacaoLinhaBase: number | null;
  percentualCaminhoMeta: number | null;
  situacaoResultado: IndicadorSituacao;
  proximaMedicaoPrevista: string | null;
  medicoesOrdenadas: MedicaoPdca[];
}

export interface ProjetoResumoCalculado {
  projeto: ProjetoPdca;
  atividadesValidasTotal: number;
  atividadesConcluidasTotal: number;
  percentualTotalConcluido: number;
  percentualPorFase: Record<PdcaFase, {
    totalValidas: number;
    totalConcluidas: number;
    percentual: number | null; // null quando não há atividades válidas
  }>;
  faseAtual: PdcaFase | 'Concluído' | 'Sem atividades';
  atividadesAtrasadas: number;
  situacaoPrazo: ProjetoSituacaoPrazo;
  indicadoresCalculados: IndicadorCalculado[];
  resultadoMetasGeral: 'Todas atingidas' | 'Parcialmente atingidas' | 'Nenhuma atingida' | 'Sem medições';
}

export type ProjetosSubTab = 
  | 'painel_pdca'
  | 'projetos'
  | 'atividades'
  | 'indicadores'
  | 'medicoes'
  | 'painel_resultados'
  | 'guia_instrucoes';


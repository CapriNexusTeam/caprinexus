export type GuiaStatus = 'Pendente' | 'Em execução' | 'Pausado' | 'Concluído' | 'Cancelado';

export type ClassificacaoTab = 'registro_operacional' | 'fila_maquinacao' | 'rebeneficio_fila' | 'dashboard_pcp';

export interface GuiaRebeneficio {
  id: string;
  depositante: string;          // Col. B
  numeroGuia: string;           // Col. C
  certificado?: string;         // Certificado (UTZ, Rainforest, Fairtrade, Orgânico, etc.)
  aspecto?: string;             // Flag/Padrão de aspecto de qualidade do café ('Peliculado', 'Barrento', 'Bom', 'Regular', 'Rendido', etc.)
  quantidadeSacas: number;      // Col. E
  dataEnvio: string;            // Col. F (YYYY-MM-DD)
  dataInicioProcessamento?: string; // Col. G (YYYY-MM-DD)
  previsaoTermino?: string;     // Col. H (YYYY-MM-DD)
  dataTermino?: string;         // Data Real de Término / Conclusão (YYYY-MM-DD)
  status: GuiaStatus;           // Col. I ('Pendente' | 'Em execução' | 'Pausado' | 'Concluído' | 'Cancelado')
  producaoDia?: number;         // Col. L (sacas produzidas no dia)
  dataProducao?: string;        // Col. M (data do apontamento de produção)
  observacoes?: string;
  necessarioLimparLinha?: boolean; // Flag de segurança operacional: Necessário limpar a linha para receber este lote
  tipoLimpezaQualidade?: 'padrao' | 'completa' | null; // Classificação do nível de limpeza exigido pela Qualidade
  ordem?: number;               // Sequência ordenada na fila de maquinação
  concluidaEm?: string;         // Data/Hora ISO exata da conclusão para ordenação decrescente em Concluídas
  criadoEm?: string;
  atualizadoEm?: string;
}

export type FilaSubTab = 'pcp_dashboard' | 'sequencia_fila' | 'produtividade' | 'sugestoes' | 'logs' | 'cadastros';

export type FilaLogAcao = 'CRIACAO' | 'EDICAO' | 'STATUS' | 'ORDEM' | 'EXCLUSAO' | 'PRODUCAO' | 'IMPORTACAO' | 'SUGESTAO';

export interface FilaLog {
  id: string;
  dataHora: string;
  usuario: string;
  acao: FilaLogAcao;
  titulo: string;
  detalhes?: string;
}

// --- SUGESTÕES EXCLUSIVAS DA FILA DE MAQUINAÇÃO ---
export type SugestaoStatus = 'PENDENTE' | 'APLICADO';

export interface FilaSugestao {
  id: string;
  sugestao: string;
  ondeSeAplica: string;
  status: SugestaoStatus;
  criadoPor: string;
  data: string; // DD/MM/YYYY
  hora: string; // HH:mm
  dataHoraIso: string;
  atualizadoEm?: string;
  atualizadoPor?: string;
}

// --- NOTIFICAÇÕES EXCLUSIVAS DA FILA DE MAQUINAÇÃO ---
export type FilaNotificacaoTipo = 'SUGESTAO' | 'FILA' | 'GUIA' | 'AVISO' | 'PRODUCAO';
export type NotificacaoFrequencia = 'Nunca' | 'Periodica' | 'Instantanea';

export interface FilaNotificacaoItem {
  id: string;
  tipo: FilaNotificacaoTipo;
  titulo: string;
  detalhes: string;
  subdetalhes?: string;
  dataHora: string;
  timestamp: number;
  targetSubTab?: FilaSubTab;
  lida?: boolean;
  lidaPor?: string[];
  criadoEm?: string;
}

export type TipoProducaoApontamento = 'Própria' | 'Terceiro';

export interface ProducaoApontamento {
  id: string;
  data: string; // YYYY-MM-DD
  sacasProduzidas: number;
  guiaRef?: string;
  tipo?: TipoProducaoApontamento; // 'Própria' ou 'Terceiro' (default: 'Própria')
  cliente?: string;              // Nome do cliente/produtor
  depositante?: string;          // Mantido para compatibilidade, espelha cliente
  observacoes?: string;
  criadoEm?: string;
  criadoPor?: string;
  atualizadoEm?: string;
}

export interface PcpIndicadores {
  producaoMediaDiaria: number;
  totalSacasFila: number;
  totalGuiasFila: number;
  totalGuiasConcluidas: number;
  totalSacasConcluidas: number;
  dataHoje: string;
}

export interface SimuladorNovoClienteResultado {
  sacasNovas: number;
  producaoMedia: number;
  filaAtualSacas: number;
  diasAguardandoInicio: number;
  dataDisponivelInicio: string;
  diasProcessamento: number;
  dataEstimadaTermino: string;
  tipoCalendario?: 'dias_uteis';
  feriadosConsiderados?: boolean;
  diasTotais?: number;
  tempoTotalFormatado?: string;
}

export interface SimuladorConsultaGuiaResultado {
  guia: GuiaRebeneficio;
  posicaoFila: number;
  totalGuiasNaFila: number;
  sacasNaFrente: number;
  sacasDaGuia: number;
  diasAteInicio: number;
  dataEstimadaInicio: string;
  diasProcessamento: number;
  diasTotais: number;
  dataEstimadaTermino: string;
  tempoTotalFormatado?: string;
  tipoCalendario?: 'dias_uteis';
  feriadosConsiderados?: boolean;
}

export interface ReorderDetalhe {
  guiaNumero: string;
  depositante: string;
  fromPos: number;
  toPos: number;
}

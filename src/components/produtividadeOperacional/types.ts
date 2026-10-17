// src/components/produtividadeOperacional/types.ts
// Tipos para o Módulo de Produtividade Operacional • Setores do Armazém

export type SetorProdutividade = 'recebimento' | 'rebeneficio' | 'expedicao' | 'embalagem';

export interface SetorConfig {
  id: SetorProdutividade;
  nome: string;
  subtitulo: string;
  tagline: string;
  themeColor: string;
  corBorda: string;
  corBg: string;
  corTexto: string;
}

export interface RegistroProdutividadeBase {
  id: string;
  setor: SetorProdutividade;
  data: string; // YYYY-MM-DD
  turno?: '1º Turno' | '2º Turno' | 'Geral';
  volumeProduzido?: number;
  unidadeMedida?: 'sacas' | 'kg' | 'ton' | 'paletes' | 'big_bags';
  metaVolume?: number;
  tempoOperacaoHoras?: number;
  observacoes?: string;
  criadoEm?: string;
  criadoPor?: string;
  atualizadoEm?: string;
}

// ============================================================================
// TIPOS EXCLUSIVOS DO REGISTRO OPERACIONAL DE CHÃO DE FÁBRICA • REBENEFÍCIO
// ============================================================================

export type SubTabDocumentacao = 
  | 'abertura'
  | 'liberacao_linha'
  | 'pre_limpeza'
  | 'classificador'
  | 'mesa_densimetrica'
  | 'selecionadoras'
  | 'producao'
  | 'paradas'
  | 'produtividade_perdas'
  | 'fechamento';

export type ResultadoLiberacaoLinha = 'Conforme' | 'Alerta' | 'Não Conforme';

export interface InspecaoLiberacaoLinha {
  id: string;
  data: string;
  hora: string;
  conferente: string;
  numeroGuia: string;
  equipamento: string;
  peneira: string;
  resultado: ResultadoLiberacaoLinha;
  acaoCorretiva?: string;
  criadoEm: string;
}

export type ServicoPreLimpeza = 'PL' | 'SDP'; // Pré-Limpeza ou Separador de Pedras

export interface InspecaoPreLimpeza {
  id: string;
  data: string;
  peneira: string;
  horaInicio: string;
  horaTermino: string;
  duracaoMinutos: number;
  servico: ServicoPreLimpeza;
  numeroRepasse: number;
  colaborador: string;
  observacoes?: string;
  criadoEm: string;
}

export interface InspecaoClassificador {
  id: string;
  data: string;
  peneira: string;
  hora: string;
  percentualRetencao: number;
  numeroRepasse: number;
  colaborador: string;
  observacoes?: string;
  criadoEm: string;
}

export interface InspecaoMesaDensimetrica {
  id: string;
  data: string;
  mesa: string; // Mesa 1, Mesa 2, Mesa 3
  peneira: string;
  hora: string;
  contagemDefeitos: number;
  numeroRepasse: number;
  colaborador: string;
  observacoes?: string;
  criadoEm: string;
}

export interface InspecaoSelecionadora {
  id: string;
  data: string;
  selecionadora: string; // Selecionadora 1, Selecionadora 2...
  peneira: string;
  hora: string;
  contagemDefeitos: number;
  numeroRepasse: number;
  colaborador: string;
  observacoes?: string;
  criadoEm: string;
}

export interface ProducaoBag {
  id: string;
  data: string;
  turno: string;
  horaInicio: string;
  horaTermino: string;
  peneira: string;
  numeroBag: string;
  pesoKg: number;
  sacasEquivalentes: number;
  conferido: boolean;
  colaborador: string;
  observacoes?: string;
  criadoEm: string;
}

export type CorGuia = 'Verde' | 'Amarela' | 'Vermelha';
export type TipoProducaoResultado = 'Produção' | 'Reaproveitamento' | 'Repasse';

export interface ProducaoResultadoItem {
  id: string;
  data: string;
  corGuia: CorGuia;
  tipoProducao: TipoProducaoResultado;
  numeroGuia: string;
  horaInicio: string;
  horaTermino: string;
  quantidadeSacas: number;
  observacoes?: string;
  colaborador: string;
  criadoEm: string;
}

export type CategoriaParada = 'GERAL' | 'REBENEFICIO';

export interface ParadaItem {
  id: string;
  data: string;
  turno: string;
  colaborador: string;
  horaInicio: string;
  horaTermino: string;
  duracaoMinutos: number;
  categoria: CategoriaParada;
  motivo: string;
  codigoMotivo?: string;
  observacoes?: string;
  criadoEm: string;
}

export type CategoriaQuebraPerda = 'Pedra' | 'Pó' | 'Quirela' | 'Amostras' | 'Outros Resíduos';

export interface QuebraPerdaItem {
  id: string;
  data: string;
  categoria: CategoriaQuebraPerda;
  pesoKg: number;
  sacasEquivalentes: number;
  colaborador: string;
  observacoes?: string;
  criadoEm: string;
}

export interface FechamentoDiarioItem {
  id: string;
  data: string; // YYYY-MM-DD
  dataHoraConfirmacao: string;
  usuario: string;
  turnos: string[];
  producaoDiaSacas: number;
  quantidadeBags: number;
  volumePorPeneira: Record<string, number>;
  producaoLiquidaSacas: number;
  reaproveitamentoSacas: number;
  repasseSacas: number;
  horasProdutivas: number;
  horasParadas: number;
  perdasKg: number;
  producaoAcumuladaSacas: number;
  saldoRestanteSacas: number;
  observacoes?: string;
  criadoEm: string;
}

export interface BalancoMassaResultado {
  volumeInicialSacas: number;
  producaoLiquidaSacas: number;
  repasseSacas: number;
  reaproveitamentoSacas: number;
  totalSaidasSacas: number;
  diferencaMassaSacas: number;
  diferencaPercentual: number;
  status: 'Equilibrado' | 'Alerta' | 'Divergente';
}

export interface FechamentoFinalGuia {
  concluido: boolean;
  dataHoraConclusao: string;
  usuario: string;
  volumeInicialSacas: number;
  volumeTotalProcessadoSacas: number;
  resultadoPorPeneira: Record<string, number>;
  producaoLiquidaSacas: number;
  repasseSacas: number;
  reaproveitamentoSacas: number;
  bagsProduzidos: number;
  sacasEquivalentes: number;
  perdasTotalKg: number;
  perdasPercentual: number;
  balancoMassa: BalancoMassaResultado;
  tempoTotalProcessamentoHoras: number;
  horasParadasTotal: number;
  produtividadeMediaSacasHora: number;
  observacoes?: string;
}

export interface MesaEletronicaConfigItem {
  peneira: string;
  tipoMesa: string;       // ex: "1", "2", "2/3", "4/5" (TIPO X - 1)
  tipoEletronica: string;  // ex: "2", "3", "3/4", "5/6"
}

export interface AberturaGuiaData {
  iniciado: boolean;
  dataHoraAbertura: string;
  usuarioAbertura: string;
  pesoReferenciaSacaKg: number; // Ex: 60 kg por padrão
  quantidadePrevistaSacas: number;
  
  // Planilha Oficial de Abertura (Conforme modelo de chão de fábrica)
  guiaServicoFormatada?: string; // ex: "RC0646/26"
  certificadoRfaConfirmado?: boolean; // true = SIM, false = NÃO
  classificadorPeneirasAlvo?: string[]; // ['15 - 23%', '16 - 21%', '17/18 - 13%', '14 - 12%', 'MK - 7%', '12/13 - 3%', '-']
  mesasEletronicas?: MesaEletronicaConfigItem[];

  peneirasAlvo: string[];
  distribuicaoPercentualPrevista: Record<string, number>;
  parametrosReferencia?: {
    defeitosMaximos?: number;
    umidadeAlvo?: number;
    tipoCafe?: string;
  };
  instrucoesMaquinacao?: string; // Instruções operacionais de chão de fábrica sobre como maquinar o lote
  observacoesQualidade?: string; // Observações da Qualidade e PCP
  observacoes?: string;
  statusAbertura: 'RASCUNHO' | 'LIBERADO';
}

export interface RegistroOperacionalGuia {
  id: string; // reg-op-${guiaId}
  guiaId: string;
  numeroGuia: string;
  cliente: string;
  certificacaoRfa: boolean;
  volumeProgramadoSacas: number;
  abertura: AberturaGuiaData;
  inspecoes: {
    liberacaoLinha: InspecaoLiberacaoLinha[];
    preLimpeza: InspecaoPreLimpeza[];
    classificador: InspecaoClassificador[];
    mesaDensimetrica: InspecaoMesaDensimetrica[];
    selecionadorasOpticas: InspecaoSelecionadora[];
  };
  producao: {
    bags: ProducaoBag[];
    resultados: ProducaoResultadoItem[];
  };
  paradas: ParadaItem[];
  quebrasPerdas: {
    limitePercentualReferencia: number; // Inicial: 0.23%
    itens: QuebraPerdaItem[];
  };
  fechamentosDiarios: FechamentoDiarioItem[];
  fechamentoFinal?: FechamentoFinalGuia | null;
  statusGeral: 'NAO_INICIADO' | 'EM_ANDAMENTO' | 'FECHADO_DIARIO' | 'CONCLUIDO';
  criadoEm: string;
  atualizadoEm: string;
  criadoPor: string;
  atualizadoPor: string;
}

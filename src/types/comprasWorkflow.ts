// Contratos e modelos do MVP local de Compras, Almoxarifado e Inteligência de Compras

export type LocalAlmoxarifadoHomologado = 'Sacarias' | 'Papelaria' | 'EPIs';

/**
 * Máquina de estados oficial da Fase 3 (15 status):
 * RAS -> DEV -> AOR -> ACI -> EMC -> ADF -> APC -> PED -> AEN -> EPA -> RCF -> PRG -> REC -> CON -> REP/CAN
 */
export const COMPRAS_WORKFLOW_STATUS_LIST = [
  'RAS',
  'DEV',
  'AOR',
  'ACI',
  'EMC',
  'ADF',
  'APC',
  'PED',
  'AEN',
  'EPA',
  'RCF',
  'PRG',
  'REC',
  'CON',
  'REP/CAN'
] as const;

export type StatusDocumentoCompras = (typeof COMPRAS_WORKFLOW_STATUS_LIST)[number];

export const STATUS_DOCUMENTO_COMPRAS_META: Record<
  StatusDocumentoCompras,
  { codigo: StatusDocumentoCompras; label: string; etapa: string }
> = {
  RAS: { codigo: 'RAS', label: 'Rascunho', etapa: 'Solicitação' },
  DEV: { codigo: 'DEV', label: 'Devolvida', etapa: 'Solicitação' },
  AOR: { codigo: 'AOR', label: 'Aguardando Pré-Aprovação', etapa: 'Alçada' },
  ACI: { codigo: 'ACI', label: 'Aguardando Classificação', etapa: 'Triagem' },
  EMC: { codigo: 'EMC', label: 'Em Cotação', etapa: 'Cotação' },
  ADF: { codigo: 'ADF', label: 'Aguardando Definição de Fornecedor', etapa: 'Cotação' },
  APC: { codigo: 'APC', label: 'Aguardando Aprovação da Compra', etapa: 'Aprovação' },
  PED: { codigo: 'PED', label: 'Pedido Emitido', etapa: 'Pedido' },
  AEN: { codigo: 'AEN', label: 'Aguardando Entrega', etapa: 'Entrega' },
  EPA: { codigo: 'EPA', label: 'Entrega Parcial', etapa: 'Entrega' },
  RCF: { codigo: 'RCF', label: 'Recebimento Físico Conferido', etapa: 'Recebimento' },
  PRG: { codigo: 'PRG', label: 'Conferência Fiscal Pendente', etapa: 'Fiscal' },
  REC: { codigo: 'REC', label: 'Recebida e Conferida', etapa: 'Fiscal' },
  CON: { codigo: 'CON', label: 'Concluída', etapa: 'Encerramento' },
  'REP/CAN': { codigo: 'REP/CAN', label: 'Reprovada ou Cancelada', etapa: 'Encerramento' }
};

export function isValidComprasStatus(status: string): status is StatusDocumentoCompras {
  return (COMPRAS_WORKFLOW_STATUS_LIST as readonly string[]).includes(status);
}

export type StatusRequisicaoCompra =
  | StatusDocumentoCompras
  | 'RASCUNHO'
  | 'AGUARDANDO_PRE_APROVACAO'
  | 'EM_COTACAO'
  | 'AGUARDANDO_APROVACAO_COMPRA'
  | 'APROVADA'
  | 'DEVOLVIDA'
  | 'REPROVADA'
  | 'ATENDIDA_ALMOX';

export function normalizeComprasStatus(status: string): StatusDocumentoCompras {
  if (isValidComprasStatus(status)) return status;
  switch (status) {
    case 'RASCUNHO':
      return 'RAS';
    case 'DEVOLVIDA':
      return 'DEV';
    case 'AGUARDANDO_PRE_APROVACAO':
      return 'AOR';
    case 'EM_COTACAO':
      return 'EMC';
    case 'AGUARDANDO_APROVACAO_COMPRA':
      return 'APC';
    case 'APROVADA':
      return 'PED';
    case 'ATENDIDA_ALMOX':
      return 'CON';
    case 'REPROVADA':
      return 'REP/CAN';
    default:
      return 'RAS';
  }
}

export type UrgenciaCompra = 'NORMAL' | 'URGENTE';

export interface RequisicaoCompraItem {
  id: string;
  materialId?: string;
  codigo: string;
  descricao: string;
  unidade: string;
  quantidade: number;
  valorEstimadoUnitario: number;
  localEstoque?: LocalAlmoxarifadoHomologado | string;
  saldoFisico?: number;
  saldoReservado?: number;
  saldoDisponivel?: number;
  reservaAplicada: number;
  atenderPorEstoque: boolean;
}

export interface HistoricoAprovacaoCompra {
  id: string;
  etapa: 'PRE_APROVACAO' | 'APROVACAO_COMPRA' | 'ABERTURA' | 'ALMOXARIFADO';
  decisao: 'APROVADA' | 'DEVOLVIDA' | 'REPROVADA' | 'ENVIADA';
  autorNome: string;
  autorUsername?: string;
  comentario?: string;
  dataHora: string;
}

export interface RequisicaoCompra {
  id: string;
  numero: string;
  solicitanteId: string;
  solicitanteNome: string;
  solicitanteUsername: string;
  departamentoId?: string;
  departamento: string;
  centroCusto: string;
  codigoCC?: string;
  aprovadorNome?: string;
  aprovadorUsername?: string;
  codigoExterno?: string;
  urgencia: UrgenciaCompra;
  motivoUrgencia?: string;
  justificativa: string;
  status: StatusRequisicaoCompra;
  itens: RequisicaoCompraItem[];
  valorTotalEstimado: number;
  exigePreAprovacao: boolean;
  historicoAprovacoes: HistoricoAprovacaoCompra[];
  criadoEm: string;
  atualizadoEm: string;
  isLocalMock?: boolean;
}

export interface CotacaoFornecedorProposta {
  fornecedorId: string;
  fornecedorNome: string;
  fornecedorEmail?: string;
  valorItens?: number;
  frete?: number;
  impostos?: number;
  fatorConversao?: number;
  quantidadeCompra?: number;
  unidadeBase?: string;
  custoUnitarioBase?: number;
  custoTotalAquisicao?: number;
  valorTotal: number;
  prazoEntregaDias: number;
  validadeDias?: number;
  condicaoPagamento: string;
  selecionado?: boolean;
}

export interface CotacaoCompra {
  id: string;
  numero: string;
  rqId: string;
  rqNumero: string;
  rqIds?: string[];
  rqNumeros?: string[];
  unificadaCiclo?: boolean;
  codigoExterno?: string;
  departamento: string;
  centroCusto: string;
  solicitanteNome: string;
  propostas: CotacaoFornecedorProposta[];
  valorTotalCotado: number;
  fornecedorVencedorNome: string;
  economiaContraMediaValor?: number;
  economiaContraMediaPct?: number;
  justificativaExcecao?: string;
  status:
    | StatusDocumentoCompras
    | 'EM_COTACAO'
    | 'AGUARDANDO_APROVACAO_COMPRA'
    | 'APROVADA'
    | 'DEVOLVIDA'
    | 'REPROVADA';
  comentarioAprovacao?: string;
  criadoEm: string;
  atualizadoEm: string;
  isLocalMock?: boolean;
}

export interface PedidoCompraItem {
  codigo: string;
  descricao: string;
  unidade: string;
  quantidade: number;
  valorUnitario: number;
  valorTotal: number;
}

export interface PedidoCompra {
  id: string;
  numero: string;
  cotId: string;
  cotNumero?: string;
  rqId: string;
  rqNumero?: string;
  codigoExterno?: string;
  fornecedorNome: string;
  fornecedorEmail?: string;
  valorTotal: number;
  dataPrevistaEntrega?: string;
  observacoes?: string;
  itens?: PedidoCompraItem[];
  status: StatusDocumentoCompras | 'EMITIDO' | 'PARCIAL' | 'RECEBIDO' | 'CANCELADO';
  criadoEm: string;
  atualizadoEm?: string;
  isLocalMock?: boolean;
}

export interface RequisicaoMaterial {
  id: string;
  numero: string;
  rqId?: string;
  localEstoque: LocalAlmoxarifadoHomologado | string;
  solicitanteNome: string;
  departamento: string;
  itens: Array<{
    materialId?: string;
    codigo: string;
    descricao: string;
    unidade: string;
    quantidade: number;
  }>;
  centroCusto?: string;
  exigeAprovacao?: boolean;
  aprovadoPor?: string;
  aprovadoEm?: string;
  status: 'ABERTA' | 'AGUARDANDO_APROVACAO' | 'APROVADA' | 'SEPARADA' | 'ENTREGUE' | 'CANCELADA';
  criadoEm: string;
  atualizadoEm?: string;
  isLocalMock?: boolean;
}

export interface MovimentacaoEstoque {
  id: string;
  materialId: string;
  codigoMaterial: string;
  localEstoque: LocalAlmoxarifadoHomologado | string;
  tipo: 'ENTRADA' | 'SAIDA' | 'RESERVA' | 'ESTORNO' | 'AJUSTE';
  quantidade: number;
  custoUnitario?: number;
  centroCusto?: string;
  observacao?: string;
  documentoRef: string;
  usuarioNome: string;
  criadoEm: string;
  isLocalMock?: boolean;
}

export interface SaldoEstoqueLocal {
  id?: string;
  materialId: string;
  codigoMaterial: string;
  descricaoMaterial: string;
  unidade: string;
  local: LocalAlmoxarifadoHomologado;
  saldoFisico: number;
  saldoReservado: number;
  custoMedio?: number;
  estoqueMinimo: number;
  critico?: boolean;
  atualizadoEm?: string;
  isLocalMock?: boolean;
}

export interface RegistroPrecoHistorico {
  id: string;
  codigoMaterial: string;
  descricaoMaterial: string;
  unidadeBase?: string;
  fornecedorNome: string;
  valorUnitario: number;
  quantidade?: number;
  custoTotal?: number;
  pcNumero?: string;
  documentoRef: string;
  registradoEm: string;
}

export interface RegistroConsumoHistorico {
  id: string;
  codigoMaterial: string;
  descricaoMaterial?: string;
  unidade?: string;
  quantidade: number;
  departamento: string;
  centroCusto: string;
  custoTotal: number;
  documentoRef: string;
  registradoEm: string;
}

export interface RecebimentoItemConferido {
  codigo: string;
  descricao: string;
  unidade: string;
  qtdPedida: number;
  qtdRecebida: number;
  valorUnitario: number;
  avaria?: boolean;
}

export interface RecebimentoHistoricoEvento {
  acao: string;
  status: string;
  usuario: string;
  dataHora: string;
  detalhe?: string;
}

export interface RecebimentoPedido {
  id: string;
  pcId: string;
  pcNumero: string;
  fornecedorNome: string;
  nfNumero: string;
  nfValor: number;
  volumes: number;
  fotoEvidenciaDataUrl?: string;
  fotoNome?: string;
  observacaoPortaria?: string;
  itensConferidos?: RecebimentoItemConferido[];
  divergenciaDetectada?: boolean;
  dentroToleranciaPar16?: boolean;
  motivoDivergencia?: string;
  status: 'AGUARDANDO_CONFERENCIA' | 'EPA' | 'PRG' | 'REC' | 'CON';
  historico?: RecebimentoHistoricoEvento[];
  registradoPor: string;
  registradoEm: string;
  conferidoPor?: string;
  conferidoEm?: string;
  entregueFiscalPor?: string;
  entregueFiscalEm?: string;
  atualizadoEm?: string;
  isLocalMock?: boolean;
}

export interface AceiteServicoRegistro {
  id: string;
  pcId: string;
  pcNumero: string;
  fornecedorNome: string;
  tipoExecucao: 'TOTAL' | 'PARCIAL' | 'RECUSA';
  nota: number;
  comentario: string;
  evidenciaDataUrl?: string;
  evidenciaNome?: string;
  status: 'EPA' | 'PRG' | 'REC' | 'CON';
  historico?: RecebimentoHistoricoEvento[];
  registradoPor: string;
  registradoEm: string;
  atualizadoEm?: string;
  isLocalMock?: boolean;
}

export interface ContratoConferenciaMensal {
  id: string;
  competencia: string;
  nfNumero: string;
  valorNf: number;
  valorContratado: number;
  dentroTolerancia: boolean;
  observacao?: string;
  conferidoPor: string;
  conferidoEm: string;
}

export interface ContratoRecorrente {
  id: string;
  numero: string;
  fornecedorNome: string;
  objeto: string;
  valorMensal: number;
  dataInicio: string;
  dataFim: string;
  indiceReajuste: string;
  responsavel: string;
  departamento: string;
  centroCusto: string;
  status: 'ATIVO' | 'ENCERRADO';
  conferenciasMensais: ContratoConferenciaMensal[];
  criadoEm: string;
  atualizadoEm?: string;
  isLocalMock?: boolean;
}

export interface ComprasLocalMvpState {
  requisicoes: RequisicaoCompra[];
  cotacoes: CotacaoCompra[];
  pedidos: PedidoCompra[];
  recebimentos?: RecebimentoPedido[];
  aceitesServico?: AceiteServicoRegistro[];
  historicoPrecos?: RegistroPrecoHistorico[];
  contratos?: ContratoRecorrente[];
  requisicoesMaterial: RequisicaoMaterial[];
  movimentacoes: MovimentacaoEstoque[];
  saldos: SaldoEstoqueLocal[];
  isDevSeeded: boolean;
  updatedAt: string;
}

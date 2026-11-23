export type AlmoxarifadoArea = 'armazem' | 'embalagem' | 'administrativo';

export type AlmoxarifadoTab = 
  | 'dashboard'
  | 'estoque'
  | 'movimentacoes'
  | 'solicitacoes'
  | 'cadastros'
  | 'configuracoes';

// Compatibilidade com imports legados
export type AlmoxarifadoSubTab = AlmoxarifadoTab | string;

export type AlmoxarifadoTipoMovimento = 'ENTRADA' | 'SAIDA' | 'AJUSTE';

export type AlmoxarifadoStatusItem = 
  | 'NORMAL' 
  | 'ESTOQUE_BAIXO' 
  | 'REPOSICAO_NECESSARIA' 
  | 'SEM_ESTOQUE' 
  | 'ABAIXO_MINIMO';

export type AlmoxarifadoClassificacaoConsumo = 
  | 'BAIXO_CONSUMO' 
  | 'CONSUMO_NORMAL' 
  | 'ALTO_CONSUMO' 
  | 'CONSUMO_MUITO_ALTO' 
  | 'DADOS_INSUFICIENTES';

export interface AlmoxarifadoConsumoMes {
  mesAno: string; // Ex: "2026-08"
  mesRotulo: string; // Ex: "Ago/26"
  quantidade: number;
  valorTotal: number;
  saidasCount: number;
}

export interface AlmoxarifadoAnaliseItem {
  itemId: string;
  codigo: string;
  descricao: string;
  categoria: string;
  estoqueAtual: number;
  estoqueMinimoAtual: number;
  estoqueMinimoSugerido: number | null;
  motivoSugestao: string;
  temHistoricoSuficiente: boolean;
  classificacaoConsumo: AlmoxarifadoClassificacaoConsumo;
  totalConsumidoGeral: number;
  consumoMesAtual: number;
  consumoUltimos3Meses: number;
  mediaMensalConsumo: number;
  mediaDiariaConsumo: number;
  totalSaidasCount: number;
  ultimaSaidaData: string | null;
  ultimaSaidaMotivo: string | null;
  tendencia: 'ALTA' | 'ESTAVEL' | 'BAIXA' | 'INSUFICIENTE';
  tendenciaPercentual: number;
  sugestaoCompraQtd: number;
  grauCriticidade: 'CRITICO' | 'ALTO' | 'MEDIO' | 'NORMAL';
  pontuacaoCriticidade: number;
  historicoMensal: AlmoxarifadoConsumoMes[];
  custoUnitario: number;
  custoMedio: number;
  valorTotalEstoque: number;
}

export interface AlmoxarifadoAnaliseGeral {
  itensCriticos: AlmoxarifadoAnaliseItem[];
  itensAltoConsumo: AlmoxarifadoAnaliseItem[];
  itensTendenciaAlta: AlmoxarifadoAnaliseItem[];
  itensCarosBaixoGiro: AlmoxarifadoAnaliseItem[];
  itensBaratosAltoGiro: AlmoxarifadoAnaliseItem[];
  totalValorEstoque: number;
  totalItensAbaixoMinimo: number;
  totalItensZerados: number;
  curvaABC: {
    classeA: AlmoxarifadoAnaliseItem[];
    classeB: AlmoxarifadoAnaliseItem[];
    classeC: AlmoxarifadoAnaliseItem[];
  };
}

export type AlmoxarifadoStatusSolicitacao = 
  | 'PENDENTE'
  | 'APROVADA'
  | 'SEPARACAO'
  | 'ATENDIDA'
  | 'CANCELADA';

export type AlmoxarifadoUrgencia = 'BAIXA' | 'NORMAL' | 'ALTA' | 'URGENTE';

/**
 * Item Mestre do Catálogo de Estoque
 */
export interface AlmoxarifadoItem {
  id: string; // Ex: "PEC-001" ou doc ID
  codigo: string; // Ex: "PEC-001"
  descricao: string;
  categoria: string;
  subcategoria?: string;
  unidade: string; // UN, KG, M, CX, PAR, LT, PCT, ROL, JOGO, BARRA
  estoqueAtual: number;
  estoqueMinimo: number;
  estoqueMaximo?: number;
  localizacao: string; // Ex: "Prateleira A-02"
  fornecedorPadrao?: string;
  custoUnitario: number;
  custoMedio: number;
  status: AlmoxarifadoStatusItem;
  caNumero?: string; // Certificado de Aprovação (para EPIs)
  caValidade?: string;
  lote?: string; // Lote do fabricante / recebimento
  dataValidade?: string; // Data de validade / expiração (para químicos, adesivos, óleos, baterias)
  validade?: string; // Alias compatível com movimentações
  equipamentosCompativeis?: string[]; // TAGs ou nomes dos ativos/máquinas compatíveis (BOM - Lista Técnica)
  observacoes?: string;
  area?: AlmoxarifadoArea; // 'armazem' | 'embalagem' | 'administrativo'
  criadoEm: string;
  atualizadoEm: string;
  atualizadoPor?: string;
  is_test?: boolean;

  // Aliases de conveniência e compatibilidade
  quantidade?: number;
  precoMedio?: number;
  precoUnitario?: number;
  fornecedor?: string;
  ca?: string;
}

/**
 * Movimentação Transacional (Kardex auditável)
 */
export interface AlmoxarifadoMovimentacao {
  id: string;
  area?: AlmoxarifadoArea; // 'armazem' | 'embalagem' | 'administrativo'
  itemId: string;
  codigo: string;
  descricao: string;
  tipo: AlmoxarifadoTipoMovimento;
  quantidade: number;
  saldoAnterior: number;
  saldoResultante: number;
  custoUnitario: number;
  valorTotal: number;
  dataHora: string; // ISO
  data: string; // YYYY-MM-DD
  usuario: string;
  origem?: string;
  destino?: string;
  solicitante?: string;
  fornecedor?: string;
  motivo?: string;
  numeroOs?: string; // Vínculo direto com Ordem de Serviço (somente Almoxarifado do Armazém)
  equipamento?: string; // Nome/descrição do equipamento
  ativoTag?: string; // TAG oficial do Registro Patrimonial
  ativoId?: string; // ID do ativo patrimonial
  lote?: string;
  validade?: string;
  observacao?: string;
  is_test?: boolean;

  // Controle e Auditoria de Estorno Parcial / Devolução
  quantidadeEstornada?: number; // Total acumulado já devolvido desta saída
  saldoEstornavel?: number; // Saldo líquido restante passível de devolução
  movimentoOrigemId?: string; // ID da saída original caso seja uma devolução
  estornosIds?: string[]; // IDs das movimentações filhas de estorno/devolução
  subtipo?: 'DEVOLUCAO_PARCIAL' | 'SAIDA_ORIGINAL';

  // Aliases de conveniência
  codigoItem?: string;
  descricaoItem?: string;
  saldoNovo?: number;
  precoUnitario?: number;
  usuarioNome?: string;
  responsavel?: string;
  observacoes?: string;
  documento?: string;
}

/**
 * Item de uma Solicitação de Material
 */
export interface AlmoxarifadoItemSolicitacao {
  itemId: string;
  codigo: string;
  descricao: string;
  quantidade: number;
  unidade: string;
  atendidaQtd?: number;
}

/**
 * Requisição / Solicitação de Materiais
 */
export interface AlmoxarifadoSolicitacao {
  id: string;
  numeroSolicitacao: string; // Ex: "REQ-2026-001"
  dataHora: string;
  data: string;
  solicitante: string;
  setor: string;
  numeroOs?: string;
  status: AlmoxarifadoStatusSolicitacao;
  urgencia?: AlmoxarifadoUrgencia;
  justificativa?: string;
  itens: AlmoxarifadoItemSolicitacao[];
  observacoes?: string;
  atendidoPor?: string;
  atendidoEm?: string;
}

/**
 * Categoria de Itens
 */
export interface AlmoxarifadoCategoria {
  id: string;
  nome: string;
  prefixo: string; // Ex: "EPI", "PEC", "FER"
  descricao?: string;
}

/**
 * Fornecedor de Peças e Insumos
 */
export interface AlmoxarifadoFornecedor {
  id: string;
  nome: string;
  cnpj?: string;
  contato?: string;
  telefone?: string;
  email?: string;
  ativo?: boolean;
  observacao?: string;
  is_test?: boolean;
}

/**
 * Localização Física no Armazém / Almoxarifado
 */
export interface AlmoxarifadoLocalizacao {
  id: string;
  nome: string; // Ex: "Estante 01 - Prateleira A"
  descricao?: string;
  setor?: string;
}

/**
 * Configuração Geral do Módulo
 */
export interface AlmoxarifadoConfig {
  unidades: string[];
  categorias: string[] | AlmoxarifadoCategoria[];
  setores?: string[];
  fornecedores?: string[];
  responsaveis?: string[];
  solicitantes?: string[];
  regrasEstoqueMinimo?: {
    precoMax: number;
    estMinSugerido: number;
    label: string;
  }[];
  sequenciaisPorPrefixo?: Record<string, number>;

  // Campos estendidos para central de cadastros e parâmetros
  categoriasLista?: AlmoxarifadoCategoria[];
  fornecedoresLista?: AlmoxarifadoFornecedor[];
  localizacoesLista?: AlmoxarifadoLocalizacao[];
  locais?: string[];
  diasMargemSeguranca?: number; // Padrão: 15 dias
  diasCoberturaEstoque?: number; // Padrão: 30 dias
  diasPeriodoAnalise?: number; // Padrão: 90 dias
  alertaEstoqueMinimo?: boolean;
  bloquearSaldoNegativo?: boolean;
  exigirOsEmSaida?: boolean;
}

// ----------------------------------------------------
// TIPOS LEGADOS (Mapeados para retrocompatibilidade sem erros)
// ----------------------------------------------------

export interface AlmoxarifadoItemEstoque {
  id?: string;
  codigo: string;
  descricao: string;
  categoria: string;
  unidade: string;
  estoqueMinimo: number;
  estoqueMaximo: number;
  saldoFisico: number;
  saldoDisponivel: number;
  custoMedio: number;
  valorTotalEstoque: number;
  localizacao: string;
  diasSemMovimento?: number;
  statusAlerta?: 'NORMAL' | 'ALERTA' | 'CRITICO';

  // Aliases de compatibilidade para DashboardView e relatórios
  saldoAtual?: number;
  valorEmEstoque?: number;
  totalEntradas?: number;
  totalSaidas?: number;
  curvaABC?: string;
  status?: string;
}

export interface AlmoxarifadoEntrada {
  id: string;
  data: string;
  codigoItem: string;
  descricaoItem: string;
  categoria?: string;
  quantidade: number;
  unidade: string;
  fornecedor: string;
  numeroNotaFiscal: string;
  valorUnitario: number;
  valorTotal: number;
  responsavelRecebimento: string;
  localizacao?: string;
  lote?: string;
  observacao?: string;
  is_test?: boolean;
  estornado?: boolean;
  dataEstorno?: string;
  motivoEstorno?: string;
  estornadoPor?: string;

  // Aliases de compatibilidade
  isEstornado?: boolean;
  codigo?: string;
  custoUnitario?: number;
}

export interface AlmoxarifadoSaida {
  id: string;
  data: string;
  codigoItem: string;
  descricaoItem: string;
  categoria?: string;
  quantidade: number;
  unidade?: string;
  destinatario: string;
  setorDestino: string;
  ordemServicoNumero?: string;
  responsavelEntrega: string;
  motivo: string;
  custoTotal: number;
  estornado?: boolean;
  dataEstorno?: string;
  motivoEstorno?: string;
  estornadoPor?: string;
}

export type AlmoxarifadoOperacao = AlmoxarifadoEntrada | AlmoxarifadoSaida;

export interface AlmoxarifadoSugestaoCompra {
  codigo: string;
  descricao: string;
  categoria: string;
  unidade: string;
  saldoAtual: number;
  estoqueMinimo: number;
  quantidadeSugerida: number;
  custoUnitarioEstimado: number;
  custoTotalEstimado: number;
  prioridade: 'ALTA' | 'MEDIA' | 'BAIXA';
  fornecedorSugerido?: string;
}

// Serviço local do MVP de Compras, Almoxarifado e Inteligência (100% em memória / localStorage DEV — sem gravação de carga oficial no Turso)

import {
  DEFAULT_SUPRIMENTOS_PARAMETROS,
  getComprasAuthHeaders,
  mergeParametrosComPadroes,
  type SuprimentoMaterial,
  type SuprimentoParametro
} from './comprasBaseService';
import {
  COMPRAS_WORKFLOW_STATUS_LIST,
  isValidComprasStatus,
  normalizeComprasStatus,
  type AceiteServicoRegistro,
  type ComprasLocalMvpState,
  type ContratoConferenciaMensal,
  type ContratoRecorrente,
  type CotacaoCompra,
  type CotacaoFornecedorProposta,
  type LocalAlmoxarifadoHomologado,
  type MovimentacaoEstoque,
  type PedidoCompra,
  type PedidoCompraItem,
  type RecebimentoHistoricoEvento,
  type RecebimentoItemConferido,
  type RecebimentoPedido,
  type RegistroPrecoHistorico,
  type RequisicaoCompra,
  type RequisicaoCompraItem,
  type RequisicaoMaterial,
  type SaldoEstoqueLocal,
  type StatusDocumentoCompras
} from '../types/comprasWorkflow';

export { DEFAULT_SUPRIMENTOS_PARAMETROS, mergeParametrosComPadroes };

export const LOCAIS_ALMOXARIFADO_HOMOLOGADOS: LocalAlmoxarifadoHomologado[] = [
  'Sacarias',
  'Papelaria',
  'EPIs'
];

export const CATEGORIAS_CICLO_UNIFICADO_PADRAO = [
  'Papelaria',
  'Limpeza',
  'Suprimentos Gerais',
  'EPIs'
];

const STORAGE_KEY_COMPRAS_MVP_LOCAL = 'capri_compras_mvp_local_v1';

export function isComprasDevEnvironment(): boolean {
  return (
    Boolean((import.meta as any)?.env?.DEV) ||
    (typeof window !== 'undefined' && ['localhost', '127.0.0.1'].includes(window.location.hostname))
  );
}

export function getParamValueNumber(parametros: SuprimentoParametro[], codigo: string, fallback: number): number {
  const found = parametros.find(p => p.codigo === codigo);
  const parsed = Number(found?.valor);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export function getParamValueBoolean(parametros: SuprimentoParametro[], codigo: string, fallback: boolean): boolean {
  const found = parametros.find(p => p.codigo === codigo);
  if (!found) return fallback;
  const v = String(found.valor || '').trim().toLowerCase();
  if (v === 'true' || v === '1' || v === 'sim') return true;
  if (v === 'false' || v === '0' || v === 'nao' || v === 'não') return false;
  return fallback;
}

function createEmptyLocalState(): ComprasLocalMvpState {
  return {
    requisicoes: [],
    cotacoes: [],
    pedidos: [],
    requisicoesMaterial: [],
    movimentacoes: [],
    saldos: [],
    isDevSeeded: false,
    updatedAt: new Date().toISOString()
  };
}

/**
 * Gera dados de exemplo isolados exclusivamente em memória/localStorage de desenvolvimento.
 * Nunca grava no banco Turso oficial.
 */
export function buildDevSeedState(): ComprasLocalMvpState {
  const nowIso = new Date().toISOString();
  const saldos: SaldoEstoqueLocal[] = [
    {
      materialId: 'dev-mat-sac-01',
      codigoMaterial: 'SAC-0001',
      descricaoMaterial: 'Sacaria de Juta 60kg Padrão Exportação',
      unidade: 'UN',
      local: 'Sacarias',
      saldoFisico: 1850,
      saldoReservado: 250,
      estoqueMinimo: 500,
      isLocalMock: true
    },
    {
      materialId: 'dev-mat-pap-01',
      codigoMaterial: 'PAP-0001',
      descricaoMaterial: 'Papel Sulfite A4 75g Caixa com 10 Resmas',
      unidade: 'CX',
      local: 'Papelaria',
      saldoFisico: 18,
      saldoReservado: 2,
      estoqueMinimo: 10,
      isLocalMock: true
    },
    {
      materialId: 'dev-mat-epi-01',
      codigoMaterial: 'EPI-0001',
      descricaoMaterial: 'Luva Nitrílica Antiderrapante Tamanho G',
      unidade: 'PAR',
      local: 'EPIs',
      saldoFisico: 42,
      saldoReservado: 10,
      estoqueMinimo: 60,
      isLocalMock: true
    }
  ];

  const requisicoes: RequisicaoCompra[] = [
    {
      id: 'dev-rq-001',
      numero: 'RQ-2026-0001',
      solicitanteId: 'dev-user-1',
      solicitanteNome: 'Operação Armazém',
      solicitanteUsername: 'armazem.dev',
      departamento: 'Armazém',
      centroCusto: 'CC-ARM-01',
      codigoCC: '101',
      aprovadorNome: 'Gerência Operacional',
      codigoExterno: 'ERP-RQ-9001',
      urgencia: 'URGENTE',
      motivoUrgencia: 'Ruptura iminente de sacarias para embarque semanal',
      justificativa: 'Reposição de lote de sacaria para atendimento de programação de exportação.',
      status: 'AGUARDANDO_PRE_APROVACAO',
      exigePreAprovacao: true,
      valorTotalEstimado: 14800,
      itens: [
        {
          id: 'dev-rqi-1',
          materialId: 'dev-mat-sac-01',
          codigo: 'SAC-0001',
          descricao: 'Sacaria de Juta 60kg Padrão Exportação',
          unidade: 'UN',
          quantidade: 2000,
          valorEstimadoUnitario: 7.4,
          localEstoque: 'Sacarias',
          saldoFisico: 1850,
          saldoReservado: 250,
          saldoDisponivel: 1600,
          reservaAplicada: 0,
          atenderPorEstoque: false
        }
      ],
      historicoAprovacoes: [
        {
          id: 'dev-hist-1',
          etapa: 'ABERTURA',
          decisao: 'ENVIADA',
          autorNome: 'Operação Armazém',
          comentario: 'Solicitação acima de R$ 10.000 encaminhada para Pré-Aprovação.',
          dataHora: nowIso
        }
      ],
      criadoEm: nowIso,
      atualizadoEm: nowIso,
      isLocalMock: true
    },
    {
      id: 'dev-rq-002',
      numero: 'RQ-2026-0002',
      solicitanteId: 'dev-user-2',
      solicitanteNome: 'Segurança do Trabalho',
      solicitanteUsername: 'sst.dev',
      departamento: 'Qualidade e Segurança',
      centroCusto: 'CC-SST-02',
      codigoCC: '204',
      aprovadorNome: 'Coordenação SST',
      codigoExterno: 'ERP-RQ-9002',
      urgencia: 'NORMAL',
      justificativa: 'Reposição de estoque mínimo de EPIs no local EPIs.',
      status: 'AGUARDANDO_APROVACAO_COMPRA',
      exigePreAprovacao: false,
      valorTotalEstimado: 2450,
      itens: [
        {
          id: 'dev-rqi-2',
          materialId: 'dev-mat-epi-01',
          codigo: 'EPI-0001',
          descricao: 'Luva Nitrílica Antiderrapante Tamanho G',
          unidade: 'PAR',
          quantidade: 200,
          valorEstimadoUnitario: 12.25,
          localEstoque: 'EPIs',
          saldoFisico: 42,
          saldoReservado: 10,
          saldoDisponivel: 32,
          reservaAplicada: 0,
          atenderPorEstoque: false
        }
      ],
      historicoAprovacoes: [
        {
          id: 'dev-hist-2',
          etapa: 'ABERTURA',
          decisao: 'ENVIADA',
          autorNome: 'Segurança do Trabalho',
          comentario: 'Enviada direto para cotação (abaixo da alçada de pré-aprovação).',
          dataHora: nowIso
        }
      ],
      criadoEm: nowIso,
      atualizadoEm: nowIso,
      isLocalMock: true
    }
  ];

  const cotacoes: CotacaoCompra[] = [
    {
      id: 'dev-cot-001',
      numero: 'COT-2026-0001',
      rqId: 'dev-rq-002',
      rqNumero: 'RQ-2026-0002',
      codigoExterno: 'ERP-RQ-9002',
      departamento: 'Qualidade e Segurança',
      centroCusto: 'CC-SST-02',
      solicitanteNome: 'Segurança do Trabalho',
      fornecedorVencedorNome: 'Proteção Industrial Sul Ltda',
      valorTotalCotado: 2380,
      propostas: [
        { fornecedorId: 'f1', fornecedorNome: 'Proteção Industrial Sul Ltda', valorTotal: 2380, prazoEntregaDias: 4, condicaoPagamento: '28 DDL', selecionado: true },
        { fornecedorId: 'f2', fornecedorNome: 'Equipar EPIs Brasil', valorTotal: 2540, prazoEntregaDias: 5, condicaoPagamento: '21 DDL' },
        { fornecedorId: 'f3', fornecedorNome: 'SegurMax Suprimentos', valorTotal: 2690, prazoEntregaDias: 3, condicaoPagamento: '14 DDL' }
      ],
      status: 'AGUARDANDO_APROVACAO_COMPRA',
      criadoEm: nowIso,
      atualizadoEm: nowIso,
      isLocalMock: true
    }
  ];

  return {
    requisicoes,
    cotacoes,
    pedidos: [],
    requisicoesMaterial: [],
    movimentacoes: [],
    saldos,
    isDevSeeded: true,
    updatedAt: nowIso
  };
}

export function loadComprasLocalMvpState(): ComprasLocalMvpState {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STORAGE_KEY_COMPRAS_MVP_LOCAL);
      if (raw) {
        const parsed = JSON.parse(raw) as ComprasLocalMvpState;
        if (parsed && Array.isArray(parsed.requisicoes)) {
          return parsed;
        }
      }
    }
  } catch (_) {}

  // Em ambiente DEV local, inicia com seed isolado em memória/localStorage para demonstração do protótipo
  if (isComprasDevEnvironment()) {
    const devSeed = buildDevSeedState();
    saveComprasLocalMvpState(devSeed);
    return devSeed;
  }

  return createEmptyLocalState();
}

export function saveComprasLocalMvpState(state: ComprasLocalMvpState): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        STORAGE_KEY_COMPRAS_MVP_LOCAL,
        JSON.stringify({ ...state, updatedAt: new Date().toISOString() })
      );
    }
  } catch (_) {}
}

export function resetComprasDevMockData(populateMock: boolean): ComprasLocalMvpState {
  const next = populateMock ? buildDevSeedState() : createEmptyLocalState();
  saveComprasLocalMvpState(next);
  return next;
}

export function getSaldoDisponivelLocal(
  saldos: SaldoEstoqueLocal[],
  materialId?: string,
  codigoMaterial?: string,
  local?: string
): { saldoFisico: number; saldoReservado: number; saldoDisponivel: number } {
  const match = saldos.find(
    s =>
      ((materialId && s.materialId === materialId) ||
        (codigoMaterial && s.codigoMaterial.toLowerCase() === codigoMaterial.toLowerCase())) &&
      (!local || s.local === local)
  );
  if (!match) {
    return { saldoFisico: 0, saldoReservado: 0, saldoDisponivel: 0 };
  }
  return {
    saldoFisico: match.saldoFisico,
    saldoReservado: match.saldoReservado,
    saldoDisponivel: Math.max(0, match.saldoFisico - match.saldoReservado)
  };
}

export function criarRequisicaoCompraLocal(
  input: {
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
    urgencia: 'NORMAL' | 'URGENTE';
    motivoUrgencia?: string;
    justificativa: string;
    itens: RequisicaoCompraItem[];
  },
  state: ComprasLocalMvpState,
  parametros: SuprimentoParametro[]
): { nextState: ComprasLocalMvpState; created: RequisicaoCompra } {
  const alcadaPreAprovacao = getParamValueNumber(parametros, 'PAR-01', 10000);
  const reservaAutomatica = true;
  const nowIso = new Date().toISOString();
  const nextSeq = state.requisicoes.length + 1;
  const numero = `RQ-${new Date().getFullYear()}-${String(nextSeq).padStart(4, '0')}`;

  const valorTotalEstimado = input.itens.reduce(
    (acc, item) => acc + (item.atenderPorEstoque ? 0 : Number(item.quantidade || 0) * Number(item.valorEstimadoUnitario || 0)),
    0
  );

  const todosAtendidosPorEstoque =
    input.itens.length > 0 && input.itens.every(item => item.atenderPorEstoque && item.reservaAplicada >= item.quantidade);

  const exigePreAprovacao = !todosAtendidosPorEstoque && valorTotalEstimado > alcadaPreAprovacao;
  const status = todosAtendidosPorEstoque
    ? 'ATENDIDA_ALMOX'
    : exigePreAprovacao
      ? 'AGUARDANDO_PRE_APROVACAO'
      : 'EM_COTACAO';

  const nextSaldos = state.saldos.map(s => ({ ...s }));
  const novasMovs: MovimentacaoEstoque[] = [];

  if (reservaAutomatica) {
    input.itens.forEach(item => {
      if (item.atenderPorEstoque && item.reservaAplicada > 0) {
        const alvo = nextSaldos.find(
          s =>
            (item.materialId && s.materialId === item.materialId) ||
            s.codigoMaterial.toLowerCase() === item.codigo.toLowerCase()
        );
        if (alvo) {
          alvo.saldoReservado = Math.min(alvo.saldoFisico, alvo.saldoReservado + item.reservaAplicada);
        }
        novasMovs.push({
          id: `mov-res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          materialId: item.materialId || item.codigo,
          codigoMaterial: item.codigo,
          localEstoque: item.localEstoque || 'Almoxarifado',
          tipo: 'RESERVA',
          quantidade: item.reservaAplicada,
          documentoRef: numero,
          usuarioNome: input.solicitanteNome,
          criadoEm: nowIso,
          isLocalMock: isComprasDevEnvironment()
        });
      }
    });
  }

  const created: RequisicaoCompra = {
    id: `rq-local-${Date.now()}`,
    numero,
    solicitanteId: input.solicitanteId,
    solicitanteNome: input.solicitanteNome,
    solicitanteUsername: input.solicitanteUsername,
    departamentoId: input.departamentoId,
    departamento: input.departamento,
    centroCusto: input.centroCusto,
    codigoCC: input.codigoCC,
    aprovadorNome: input.aprovadorNome,
    aprovadorUsername: input.aprovadorUsername,
    codigoExterno: input.codigoExterno?.trim() || undefined,
    urgencia: input.urgencia,
    motivoUrgencia: input.urgencia === 'URGENTE' ? input.motivoUrgencia?.trim() : undefined,
    justificativa: input.justificativa.trim(),
    status,
    itens: input.itens,
    valorTotalEstimado,
    exigePreAprovacao,
    historicoAprovacoes: [
      {
        id: `hist-${Date.now()}`,
        etapa: 'ABERTURA',
        decisao: 'ENVIADA',
        autorNome: input.solicitanteNome,
        autorUsername: input.solicitanteUsername,
        comentario: todosAtendidosPorEstoque
          ? 'Atendida integralmente com reserva de saldo em estoque.'
          : exigePreAprovacao
            ? `Valor estimado acima da alçada (R$ ${alcadaPreAprovacao.toLocaleString('pt-BR')}) encaminhado para Pré-Aprovação.`
            : 'Encaminhada diretamente para cotação.',
        dataHora: nowIso
      }
    ],
    criadoEm: nowIso,
    atualizadoEm: nowIso,
    isLocalMock: isComprasDevEnvironment()
  };

  const nextState: ComprasLocalMvpState = {
    ...state,
    requisicoes: [created, ...state.requisicoes],
    saldos: nextSaldos,
    movimentacoes: [...novasMovs, ...state.movimentacoes],
    updatedAt: nowIso
  };
  saveComprasLocalMvpState(nextState);
  return { nextState, created };
}

export function decidirAprovacaoLocal(
  params: {
    tipoFila: 'PRE_APROVACAO' | 'COMPRA_COTADA';
    rqId: string;
    cotId?: string;
    decisao: 'APROVADA' | 'DEVOLVIDA' | 'REPROVADA';
    comentario: string;
    autorNome: string;
    autorUsername?: string;
  },
  state: ComprasLocalMvpState
): ComprasLocalMvpState {
  const nowIso = new Date().toISOString();
  const nextRequisicoes = state.requisicoes.map(rq => {
    if (rq.id !== params.rqId) return rq;

    // R4: Ninguém aprova a própria solicitação
    const mesmoAutor =
      params.autorUsername &&
      rq.solicitanteUsername &&
      params.autorUsername.toLowerCase().trim() === rq.solicitanteUsername.toLowerCase().trim();
    if (params.decisao === 'APROVADA' && mesmoAutor) {
      throw new Error('Regra R4: O solicitante não pode aprovar a própria solicitação.');
    }

    // R6: Devolver ou reprovar exige comentário/motivo
    if ((params.decisao === 'DEVOLVIDA' || params.decisao === 'REPROVADA') && !params.comentario.trim()) {
      throw new Error('Regra R6: Comentário ou motivo é obrigatório ao devolver ou reprovar.');
    }

    const novoStatus =
      params.decisao === 'APROVADA'
        ? params.tipoFila === 'PRE_APROVACAO'
          ? 'EM_COTACAO'
          : 'APROVADA'
        : params.decisao === 'DEVOLVIDA'
          ? 'DEVOLVIDA'
          : 'REPROVADA';

    return {
      ...rq,
      status: novoStatus as RequisicaoCompra['status'],
      atualizadoEm: nowIso,
      historicoAprovacoes: [
        ...rq.historicoAprovacoes,
        {
          id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          etapa: params.tipoFila === 'PRE_APROVACAO' ? ('PRE_APROVACAO' as const) : ('APROVACAO_COMPRA' as const),
          decisao: params.decisao,
          autorNome: params.autorNome,
          autorUsername: params.autorUsername,
          comentario: params.comentario.trim() || undefined,
          dataHora: nowIso
        }
      ]
    };
  });

  const nextCotacoes = state.cotacoes.map(cot => {
    if (!params.cotId || cot.id !== params.cotId) return cot;
    return {
      ...cot,
      status: (params.decisao === 'APROVADA'
        ? 'APROVADA'
        : params.decisao === 'DEVOLVIDA'
          ? 'DEVOLVIDA'
          : 'REPROVADA') as CotacaoCompra['status'],
      comentarioAprovacao: params.comentario.trim() || undefined,
      atualizadoEm: nowIso
    };
  });

  const nextState: ComprasLocalMvpState = {
    ...state,
    requisicoes: nextRequisicoes,
    cotacoes: nextCotacoes,
    updatedAt: nowIso
  };
  saveComprasLocalMvpState(nextState);
  return nextState;
}

export interface ComprasWorkflowSnapshot {
  requisicoes: RequisicaoCompra[];
  cotacoes: CotacaoCompra[];
  pedidos: PedidoCompra[];
  recebimentos: RecebimentoPedido[];
  aceitesServico: AceiteServicoRegistro[];
  saldos: SaldoEstoqueLocal[];
  movimentacoes: MovimentacaoEstoque[];
  requisicoesMaterial: RequisicaoMaterial[];
  historicoPrecos: RegistroPrecoHistorico[];
  contratos: ContratoRecorrente[];
  source: 'api' | 'local_dev';
}

export async function fetchComprasWorkflowSnapshot(): Promise<ComprasWorkflowSnapshot> {
  try {
    const resp = await fetch('/api/compras-workflow', {
      method: 'GET',
      headers: getComprasAuthHeaders(),
      cache: 'no-store'
    });
    const contentType = resp.headers.get('content-type') || '';
    if (resp.ok && contentType.includes('application/json')) {
      const json = await resp.json();
      if (json?.success) {
        return {
          requisicoes: json.requisicoes || [],
          cotacoes: json.cotacoes || [],
          pedidos: json.pedidos || [],
          recebimentos: json.recebimentos || [],
          aceitesServico: json.aceitesServico || [],
          saldos: json.saldos || [],
          movimentacoes: json.movimentacoes || [],
          requisicoesMaterial: json.requisicoesMaterial || [],
          historicoPrecos: json.historicoPrecos || [],
          contratos: json.contratos || [],
          source: 'api'
        };
      }
    }
    if (isComprasDevEnvironment()) {
      const local = loadComprasLocalMvpState();
      return {
        requisicoes: local.requisicoes,
        cotacoes: local.cotacoes,
        pedidos: local.pedidos,
        recebimentos: local.recebimentos || [],
        aceitesServico: local.aceitesServico || [],
        saldos: local.saldos || [],
        movimentacoes: local.movimentacoes || [],
        requisicoesMaterial: local.requisicoesMaterial || [],
        historicoPrecos: local.historicoPrecos || [],
        contratos: local.contratos || [],
        source: 'local_dev'
      };
    }
    throw new Error(`Falha ao carregar fluxo de compras (${resp.status})`);
  } catch (err) {
    if (isComprasDevEnvironment()) {
      const local = loadComprasLocalMvpState();
      return {
        requisicoes: local.requisicoes,
        cotacoes: local.cotacoes,
        pedidos: local.pedidos,
        recebimentos: local.recebimentos || [],
        aceitesServico: local.aceitesServico || [],
        saldos: local.saldos || [],
        movimentacoes: local.movimentacoes || [],
        requisicoesMaterial: local.requisicoesMaterial || [],
        historicoPrecos: local.historicoPrecos || [],
        contratos: local.contratos || [],
        source: 'local_dev'
      };
    }
    throw err;
  }
}

export async function persistComprasWorkflowAction(
  action:
    | 'create_rq'
    | 'decide_rq'
    | 'save_cot'
    | 'decide_cot'
    | 'create_pc'
    | 'update_pc_downward'
    | 'update_status'
    | 'register_arrival'
    | 'confirm_inspection'
    | 'deliver_fiscal'
    | 'register_service_acceptance'
    | 'create_rm'
    | 'approve_rm'
    | 'deliver_rm'
    | 'transfer_stock'
    | 'save_contract'
    | 'register_contract_check',
  payload: Record<string, any>
): Promise<{ success: boolean; status?: StatusDocumentoCompras; id?: string; numero?: string; valorTotal?: number }> {
  const resp = await fetch('/api/compras-workflow', {
    method: 'POST',
    headers: getComprasAuthHeaders(),
    body: JSON.stringify({ action, payload })
  });
  const contentType = resp.headers.get('content-type') || '';
  if (!resp.ok || !contentType.includes('application/json')) {
    const errBody = contentType.includes('application/json') ? await resp.json().catch(() => ({})) : {};
    throw new Error(errBody?.error || `Erro ao persistir fluxo de compras (${resp.status})`);
  }
  return await resp.json();
}

export function calcularPropostaCotacao(input: {
  fornecedorId: string;
  fornecedorNome: string;
  fornecedorEmail?: string;
  valorItens: number;
  frete?: number;
  impostos?: number;
  fatorConversao?: number;
  quantidadeCompra?: number;
  unidadeBase?: string;
  prazoEntregaDias: number;
  validadeDias?: number;
  condicaoPagamento: string;
  selecionado?: boolean;
}): CotacaoFornecedorProposta {
  const valorItens = Math.max(0, Number(input.valorItens || 0));
  const frete = Math.max(0, Number(input.frete || 0));
  const impostos = Math.max(0, Number(input.impostos || 0));
  const fator = Math.max(0.0001, Number(input.fatorConversao || 1));
  const qtdCompra = Math.max(0.0001, Number(input.quantidadeCompra || 1));
  const custoTotalAquisicao = Number((valorItens + frete + impostos).toFixed(2));
  const quantidadeBaseTotal = qtdCompra * fator;
  const custoUnitarioBase = Number((custoTotalAquisicao / quantidadeBaseTotal).toFixed(4));

  return {
    fornecedorId: input.fornecedorId,
    fornecedorNome: input.fornecedorNome.trim(),
    fornecedorEmail: input.fornecedorEmail?.trim() || undefined,
    valorItens,
    frete,
    impostos,
    fatorConversao: fator,
    quantidadeCompra: qtdCompra,
    unidadeBase: input.unidadeBase || 'UN',
    custoUnitarioBase,
    custoTotalAquisicao,
    valorTotal: custoTotalAquisicao,
    prazoEntregaDias: Math.max(0, Number(input.prazoEntregaDias || 0)),
    validadeDias: input.validadeDias,
    condicaoPagamento: input.condicaoPagamento.trim() || 'À vista',
    selecionado: Boolean(input.selecionado)
  };
}

export function calcularEconomiaContraMedia(propostas: CotacaoFornecedorProposta[]): {
  mediaValor: number;
  menorValor: number;
  economiaValor: number;
  economiaPct: number;
} {
  if (!propostas || propostas.length === 0) {
    return { mediaValor: 0, menorValor: 0, economiaValor: 0, economiaPct: 0 };
  }
  const totais = propostas.map(p => Number(p.custoTotalAquisicao ?? p.valorTotal ?? 0));
  const soma = totais.reduce((acc, v) => acc + v, 0);
  const mediaValor = Number((soma / totais.length).toFixed(2));
  const menorValor = Math.min(...totais);
  const economiaValor = Number(Math.max(0, mediaValor - menorValor).toFixed(2));
  const economiaPct = mediaValor > 0 ? Number(((economiaValor / mediaValor) * 100).toFixed(2)) : 0;
  return { mediaValor, menorValor, economiaValor, economiaPct };
}

export function validarMinimoCotacoes(
  quantidadePropostas: number,
  minimoExigido: number,
  justificativaExcecao?: string
): { valido: boolean; motivoBloqueio?: string } {
  if (quantidadePropostas <= 0) {
    return { valido: false, motivoBloqueio: 'Inclua ao menos uma proposta de fornecedor.' };
  }
  if (quantidadePropostas < minimoExigido && !String(justificativaExcecao || '').trim()) {
    return {
      valido: false,
      motivoBloqueio: `O mínimo exigido é de ${minimoExigido} cotações (PAR-04). Informe a justificativa de exceção para prosseguir.`
    };
  }
  return { valido: true };
}

export function validarEdicaoPcParaBaixo(
  pcAtual: PedidoCompra,
  novoValorTotal: number,
  novosItens?: PedidoCompraItem[]
): { valido: boolean; motivoBloqueio?: string } {
  if (novoValorTotal < 0) {
    return { valido: false, motivoBloqueio: 'O valor do Pedido de Compra não pode ser negativo.' };
  }
  if (novoValorTotal > Number(pcAtual.valorTotal || 0) + 0.001) {
    return {
      valido: false,
      motivoBloqueio: 'Edição do Pedido de Compra permitida apenas para baixo (valor não pode ultrapassar o original).'
    };
  }
  if (Array.isArray(pcAtual.itens) && Array.isArray(novosItens)) {
    for (const itemNovo of novosItens) {
      const orig = pcAtual.itens.find(i => i.codigo === itemNovo.codigo);
      if (orig && itemNovo.quantidade > orig.quantidade + 0.0001) {
        return {
          valido: false,
          motivoBloqueio: `Quantidade do item ${itemNovo.codigo} só pode ser reduzida ou mantida.`
        };
      }
    }
  }
  return { valido: true };
}

export function isPedidoAtrasado(pc: PedidoCompra, hojeIso?: string): boolean {
  const st = normalizeComprasStatus(String(pc.status || ''));
  if (st === 'CON' || st === 'REC' || st === 'REP/CAN' || pc.status === 'RECEBIDO' || pc.status === 'CANCELADO') {
    return false;
  }
  if (!pc.dataPrevistaEntrega) return false;
  const ref = (hojeIso || new Date().toISOString()).slice(0, 10);
  return pc.dataPrevistaEntrega.slice(0, 10) < ref;
}

export function buildPedidoCompraEmail(
  pc: PedidoCompra,
  webmailEnv: 'office' | 'live' = 'office'
): { subject: string; body: string; copyText: string; outlookWebUrl: string; mailtoHref: string } {
  const subject = `[Caprinexus] Pedido de Compra ${pc.numero} - ${pc.fornecedorNome}`;
  const valorFmt = Number(pc.valorTotal || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const entregaFmt = pc.dataPrevistaEntrega
    ? pc.dataPrevistaEntrega.slice(0, 10).split('-').reverse().join('/')
    : 'A confirmar';
  const body = [
    `Olá, equipe ${pc.fornecedorNome},`,
    '',
    `Segue confirmação do Pedido de Compra ${pc.numero}${pc.cotNumero ? ` (ref. ${pc.cotNumero})` : ''}.`,
    `Valor total: ${valorFmt}`,
    `Previsão de entrega: ${entregaFmt}`,
    pc.observacoes ? `Observações: ${pc.observacoes}` : '',
    '',
    'Por favor, confirmar recebimento e previsão de faturamento.',
    'Atenciosamente,',
    'Compras e Suprimentos - Caprinexus'
  ]
    .filter(Boolean)
    .join('\n');

  const to = pc.fornecedorEmail || '';
  const copyText = `Para: ${to || '(informar destinatário)'}\nAssunto: ${subject}\n\n${body}`;
  const params = new URLSearchParams();
  if (to) params.set('to', to);
  params.set('subject', subject);
  params.set('body', body);

  const baseUrl =
    webmailEnv === 'live'
      ? 'https://outlook.live.com/mail/0/deeplink/compose?'
      : 'https://outlook.office.com/mail/deeplink/compose?';
  const outlookWebUrl = `${baseUrl}${params.toString()}`.slice(0, 1950);
  const mailtoHref = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return { subject, body, copyText, outlookWebUrl, mailtoHref };
}

export function gerarCotacaoUnificadaLocal(
  rqsSelecionadas: RequisicaoCompra[],
  state: ComprasLocalMvpState
): { nextState: ComprasLocalMvpState; created: CotacaoCompra } {
  const nowIso = new Date().toISOString();
  const nextSeq = state.cotacoes.length + 1;
  const numero = `COT-${new Date().getFullYear()}-${String(nextSeq).padStart(4, '0')}`;
  const primeira = rqsSelecionadas[0];

  const created: CotacaoCompra = {
    id: `cot-local-${Date.now()}`,
    numero,
    rqId: primeira?.id || '',
    rqNumero: rqsSelecionadas.map(r => r.numero).join(', '),
    rqIds: rqsSelecionadas.map(r => r.id),
    rqNumeros: rqsSelecionadas.map(r => r.numero),
    unificadaCiclo: true,
    departamento: 'Ciclo Mensal Unificado',
    centroCusto: Array.from(new Set(rqsSelecionadas.map(r => r.centroCusto))).join(', '),
    solicitanteNome: Array.from(new Set(rqsSelecionadas.map(r => r.solicitanteNome))).join(', '),
    propostas: [],
    valorTotalCotado: 0,
    fornecedorVencedorNome: '',
    status: 'EMC',
    criadoEm: nowIso,
    atualizadoEm: nowIso,
    isLocalMock: isComprasDevEnvironment()
  };

  const rqIdSet = new Set(rqsSelecionadas.map(r => r.id));
  const nextRequisicoes = state.requisicoes.map(r =>
    rqIdSet.has(r.id) ? { ...r, status: 'EMC' as const, atualizadoEm: nowIso } : r
  );

  const nextState: ComprasLocalMvpState = {
    ...state,
    requisicoes: nextRequisicoes,
    cotacoes: [created, ...state.cotacoes],
    updatedAt: nowIso
  };
  saveComprasLocalMvpState(nextState);
  return { nextState, created };
}

export function adicionarPropostaCotacaoLocal(
  cotId: string,
  proposta: CotacaoFornecedorProposta,
  state: ComprasLocalMvpState
): ComprasLocalMvpState {
  const nowIso = new Date().toISOString();
  const nextCotacoes = state.cotacoes.map(cot => {
    if (cot.id !== cotId) return cot;
    const propostas = [...cot.propostas, proposta];
    const menor = propostas.reduce((best, cur) =>
      Number(cur.custoTotalAquisicao ?? cur.valorTotal) < Number(best.custoTotalAquisicao ?? best.valorTotal)
        ? cur
        : best
    );
    const atualizadas = propostas.map(p => ({
      ...p,
      selecionado: p.fornecedorId === menor.fornecedorId && p.fornecedorNome === menor.fornecedorNome
    }));
    const econ = calcularEconomiaContraMedia(atualizadas);
    return {
      ...cot,
      propostas: atualizadas,
      valorTotalCotado: Number(menor.custoTotalAquisicao ?? menor.valorTotal),
      fornecedorVencedorNome: menor.fornecedorNome,
      economiaContraMediaValor: econ.economiaValor,
      economiaContraMediaPct: econ.economiaPct,
      atualizadoEm: nowIso
    };
  });

  const nextState: ComprasLocalMvpState = { ...state, cotacoes: nextCotacoes, updatedAt: nowIso };
  saveComprasLocalMvpState(nextState);
  return nextState;
}

export function enviarCotacaoParaAprovacaoLocal(
  cotId: string,
  justificativaExcecao: string | undefined,
  state: ComprasLocalMvpState
): ComprasLocalMvpState {
  const nowIso = new Date().toISOString();
  const cotAlvo = state.cotacoes.find(c => c.id === cotId);
  const rqIds = new Set(cotAlvo?.rqIds && cotAlvo.rqIds.length > 0 ? cotAlvo.rqIds : cotAlvo ? [cotAlvo.rqId] : []);

  const nextCotacoes = state.cotacoes.map(c =>
    c.id === cotId
      ? {
          ...c,
          justificativaExcecao: justificativaExcecao?.trim() || c.justificativaExcecao,
          status: 'APC' as const,
          atualizadoEm: nowIso
        }
      : c
  );

  const nextRequisicoes = state.requisicoes.map(r =>
    rqIds.has(r.id) ? { ...r, status: 'APC' as const, atualizadoEm: nowIso } : r
  );

  const nextState: ComprasLocalMvpState = {
    ...state,
    cotacoes: nextCotacoes,
    requisicoes: nextRequisicoes,
    updatedAt: nowIso
  };
  saveComprasLocalMvpState(nextState);
  return nextState;
}

export function emitirPedidoCompraLocal(
  cot: CotacaoCompra,
  dataPrevistaEntrega: string,
  observacoes: string,
  state: ComprasLocalMvpState
): { nextState: ComprasLocalMvpState; created: PedidoCompra } {
  const nowIso = new Date().toISOString();
  const nextSeq = state.pedidos.length + 1;
  const numero = `PC-${new Date().getFullYear()}-${String(nextSeq).padStart(4, '0')}`;
  const vencedora = cot.propostas.find(p => p.selecionado) || cot.propostas[0];

  const rqIds = new Set(cot.rqIds && cot.rqIds.length > 0 ? cot.rqIds : [cot.rqId]);
  const itensDoPc: PedidoCompraItem[] = [];
  for (const rq of state.requisicoes) {
    if (!rqIds.has(rq.id)) continue;
    for (const item of rq.itens || []) {
      itensDoPc.push({
        codigo: item.codigo,
        descricao: item.descricao,
        unidade: item.unidade,
        quantidade: Number(item.quantidade || 0),
        valorUnitario: Number(item.valorEstimadoUnitario || 0),
        valorTotal: Number((Number(item.quantidade || 0) * Number(item.valorEstimadoUnitario || 0)).toFixed(2))
      });
    }
  }

  const created: PedidoCompra = {
    id: `pc-local-${Date.now()}`,
    numero,
    cotId: cot.id,
    cotNumero: cot.numero,
    rqId: cot.rqId,
    rqNumero: cot.rqNumero,
    codigoExterno: cot.codigoExterno,
    fornecedorNome: cot.fornecedorVencedorNome || vencedora?.fornecedorNome || 'Fornecedor Homologado',
    fornecedorEmail: vencedora?.fornecedorEmail,
    valorTotal: Number(cot.valorTotalCotado || vencedora?.valorTotal || 0),
    dataPrevistaEntrega: dataPrevistaEntrega || undefined,
    observacoes: observacoes.trim() || undefined,
    itens: itensDoPc.length > 0 ? itensDoPc : undefined,
    status: 'PED',
    criadoEm: nowIso,
    atualizadoEm: nowIso,
    isLocalMock: isComprasDevEnvironment()
  };

  const nextCotacoes = state.cotacoes.map(c =>
    c.id === cot.id ? { ...c, status: 'PED' as const, atualizadoEm: nowIso } : c
  );
  const nextRequisicoes = state.requisicoes.map(r =>
    rqIds.has(r.id) ? { ...r, status: 'PED' as const, atualizadoEm: nowIso } : r
  );

  const nextState: ComprasLocalMvpState = {
    ...state,
    pedidos: [created, ...state.pedidos],
    cotacoes: nextCotacoes,
    requisicoes: nextRequisicoes,
    updatedAt: nowIso
  };
  saveComprasLocalMvpState(nextState);
  return { nextState, created };
}

export function atualizarPcParaBaixoLocal(
  pcId: string,
  novoValorTotal: number,
  observacoes: string,
  state: ComprasLocalMvpState
): ComprasLocalMvpState {
  const nowIso = new Date().toISOString();
  const nextPedidos = state.pedidos.map(p =>
    p.id === pcId ? { ...p, valorTotal: novoValorTotal, observacoes, atualizadoEm: nowIso } : p
  );
  const nextState: ComprasLocalMvpState = { ...state, pedidos: nextPedidos, updatedAt: nowIso };
  saveComprasLocalMvpState(nextState);
  return nextState;
}

export function atualizarStatusPcLocal(
  pcId: string,
  status: StatusDocumentoCompras,
  state: ComprasLocalMvpState
): ComprasLocalMvpState {
  const nowIso = new Date().toISOString();
  const nextPedidos = state.pedidos.map(p =>
    p.id === pcId ? { ...p, status, atualizadoEm: nowIso } : p
  );
  const nextState: ComprasLocalMvpState = { ...state, pedidos: nextPedidos, updatedAt: nowIso };
  saveComprasLocalMvpState(nextState);
  return nextState;
}

export function avaliarToleranciaNfPar16(
  valorPedido: number,
  valorNf: number,
  parametros?: SuprimentoParametro[]
): {
  dentroTolerancia: boolean;
  diffValor: number;
  diffPct: number;
  limitePct: number;
  limiteValor: number;
  regraTexto: string;
} {
  const par16 = (parametros || DEFAULT_SUPRIMENTOS_PARAMETROS).find(p => p.codigo === 'PAR-16');
  const regraTexto = String(par16?.valor || '2% ou R$ 50,00').trim();
  const pctMatch = regraTexto.match(/(\d+(?:[.,]\d+)?)\s*%/);
  const valMatch = regraTexto.match(/R\$\s*(\d+(?:[.,]\d+)?)/i);

  const limitePct = pctMatch ? parseFloat(pctMatch[1].replace(',', '.')) : 2;
  const limiteValor = valMatch ? parseFloat(valMatch[1].replace('.', '').replace(',', '.')) : 50;

  const base = Math.max(0, Number(valorPedido || 0));
  const nf = Math.max(0, Number(valorNf || 0));
  const diffValor = Number(Math.abs(nf - base).toFixed(2));
  const diffPct = base > 0 ? Number(((diffValor / base) * 100).toFixed(2)) : (diffValor > 0 ? 100 : 0);

  const dentroTolerancia = diffPct <= limitePct || diffValor <= limiteValor;
  return { dentroTolerancia, diffValor, diffPct, limitePct, limiteValor, regraTexto };
}

export function registrarChegadaPortariaLocal(
  input: {
    pc: PedidoCompra;
    nfNumero: string;
    nfValor: number;
    volumes: number;
    fotoEvidenciaDataUrl?: string;
    fotoNome?: string;
    observacaoPortaria?: string;
    usuarioNome: string;
  },
  state: ComprasLocalMvpState
): { nextState: ComprasLocalMvpState; created: RecebimentoPedido } {
  const nowIso = new Date().toISOString();
  const itensIniciais: RecebimentoItemConferido[] =
    input.pc.itens && input.pc.itens.length > 0
      ? input.pc.itens.map(i => ({
          codigo: i.codigo,
          descricao: i.descricao,
          unidade: i.unidade,
          qtdPedida: Number(i.quantidade || 0),
          qtdRecebida: Number(i.quantidade || 0),
          valorUnitario: Number(i.valorUnitario || 0),
          avaria: false
        }))
      : [
          {
            codigo: input.pc.numero,
            descricao: `Itens do pedido ${input.pc.numero}`,
            unidade: 'UN',
            qtdPedida: 1,
            qtdRecebida: 1,
            valorUnitario: Number(input.pc.valorTotal || 0),
            avaria: false
          }
        ];

  const evento: RecebimentoHistoricoEvento = {
    acao: 'Chegada registrada na Portaria (Etapa 1)',
    status: 'AGUARDANDO_CONFERENCIA',
    usuario: input.usuarioNome,
    dataHora: nowIso,
    detalhe: `NF ${input.nfNumero} • ${input.volumes} volume(s)`
  };

  const created: RecebimentoPedido = {
    id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    pcId: input.pc.id,
    pcNumero: input.pc.numero,
    fornecedorNome: input.pc.fornecedorNome,
    nfNumero: input.nfNumero.trim(),
    nfValor: Number(input.nfValor || 0),
    volumes: Math.max(1, Number(input.volumes || 1)),
    fotoEvidenciaDataUrl: input.fotoEvidenciaDataUrl,
    fotoNome: input.fotoNome,
    observacaoPortaria: input.observacaoPortaria?.trim() || undefined,
    itensConferidos: itensIniciais,
    status: 'AGUARDANDO_CONFERENCIA',
    historico: [evento],
    registradoPor: input.usuarioNome,
    registradoEm: nowIso,
    atualizadoEm: nowIso,
    isLocalMock: isComprasDevEnvironment()
  };

  const nextState: ComprasLocalMvpState = {
    ...state,
    recebimentos: [created, ...(state.recebimentos || [])],
    updatedAt: nowIso
  };
  saveComprasLocalMvpState(nextState);
  return { nextState, created };
}

function sincronizarStatusPcERq(
  pcId: string,
  novoStatus: StatusDocumentoCompras,
  state: ComprasLocalMvpState,
  nowIso: string
): { pedidos: PedidoCompra[]; requisicoes: RequisicaoCompra[] } {
  const pcAlvo = state.pedidos.find(p => p.id === pcId);
  const nextPedidos = state.pedidos.map(p =>
    p.id === pcId ? { ...p, status: novoStatus, atualizadoEm: nowIso } : p
  );
  const rqIds = new Set<string>();
  if (pcAlvo?.rqId) rqIds.add(pcAlvo.rqId);
  const cotAlvo = pcAlvo ? state.cotacoes.find(c => c.id === pcAlvo.cotId) : undefined;
  if (cotAlvo?.rqIds) cotAlvo.rqIds.forEach(id => rqIds.add(id));
  const nextRequisicoes = state.requisicoes.map(r =>
    rqIds.has(r.id) ? { ...r, status: novoStatus, atualizadoEm: nowIso } : r
  );
  return { pedidos: nextPedidos, requisicoes: nextRequisicoes };
}

export function registrarConferenciaRecebimentoLocal(
  input: {
    recebimentoId: string;
    itensConferidos: RecebimentoItemConferido[];
    motivoDivergencia?: string;
    usuarioNome: string;
  },
  state: ComprasLocalMvpState,
  parametros?: SuprimentoParametro[]
): { nextState: ComprasLocalMvpState; updated?: RecebimentoPedido; novoStatus: 'EPA' | 'PRG' | 'REC' } {
  const nowIso = new Date().toISOString();
  const alvo = (state.recebimentos || []).find(r => r.id === input.recebimentoId);
  const pc = alvo ? state.pedidos.find(p => p.id === alvo.pcId) : undefined;

  const tol = avaliarToleranciaNfPar16(pc?.valorTotal ?? alvo?.nfValor ?? 0, alvo?.nfValor ?? 0, parametros);
  const temAvaria = input.itensConferidos.some(i => Boolean(i.avaria));
  const temExcesso = input.itensConferidos.some(i => Number(i.qtdRecebida) > Number(i.qtdPedida));
  const temFalta = input.itensConferidos.some(i => Number(i.qtdRecebida) < Number(i.qtdPedida));

  const divergenciaDetectada = temAvaria || temExcesso || !tol.dentroTolerancia || temFalta;
  let novoStatus: 'EPA' | 'PRG' | 'REC' = 'REC';
  if (temAvaria || temExcesso || !tol.dentroTolerancia) {
    novoStatus = 'PRG';
  } else if (temFalta) {
    novoStatus = 'EPA';
  }

  const evento: RecebimentoHistoricoEvento = {
    acao:
      novoStatus === 'PRG'
        ? 'Conferência com divergência/avaria — encaminhado para PRG'
        : novoStatus === 'EPA'
          ? 'Conferência com saldo menor — Entrega Parcial (EPA)'
          : 'Conferência aprovada dentro da tolerância PAR-16 (REC)',
    status: novoStatus,
    usuario: input.usuarioNome,
    dataHora: nowIso,
    detalhe: input.motivoDivergencia?.trim() || `Diferença NF: ${tol.diffPct}% (R$ ${tol.diffValor.toFixed(2)})`
  };

  let updatedRec: RecebimentoPedido | undefined;
  const nextRecebimentos = (state.recebimentos || []).map(r => {
    if (r.id !== input.recebimentoId) return r;
    updatedRec = {
      ...r,
      itensConferidos: input.itensConferidos,
      divergenciaDetectada,
      dentroToleranciaPar16: tol.dentroTolerancia,
      motivoDivergencia: input.motivoDivergencia?.trim() || undefined,
      status: novoStatus,
      conferidoPor: input.usuarioNome,
      conferidoEm: nowIso,
      atualizadoEm: nowIso,
      historico: [...(r.historico || []), evento]
    };
    return updatedRec;
  });

  const synced = alvo
    ? sincronizarStatusPcERq(alvo.pcId, novoStatus, state, nowIso)
    : { pedidos: state.pedidos, requisicoes: state.requisicoes };

  // A3: Entrada automática pós-conferência para itens sem avaria (quando REC ou EPA)
  let nextSaldos = [...(state.saldos || [])];
  let nextMovs = [...(state.movimentacoes || [])];
  let nextPrecos = [...(state.historicoPrecos || [])];

  if (alvo && (novoStatus === 'REC' || novoStatus === 'EPA')) {
    const docRef = `C10-${alvo.id}`;
    const jaLancado = nextMovs.some(m => m.documentoRef === docRef && m.tipo === 'ENTRADA');
    if (!jaLancado) {
      const localPadrao: LocalAlmoxarifadoHomologado =
        LOCAIS_ALMOXARIFADO_HOMOLOGADOS.find(l =>
          (alvo.fornecedorNome || '').toLowerCase().includes(l.toLowerCase())
        ) || 'Papelaria';

      for (const item of input.itensConferidos) {
        const qtdEnt = Number(item.qtdRecebida || 0);
        if (qtdEnt <= 0 || item.avaria) continue;
        const unit = Number(item.valorUnitario || 0);
        const idx = nextSaldos.findIndex(
          s => s.codigoMaterial.toUpperCase() === item.codigo.toUpperCase()
        );
        if (idx >= 0) {
          const cur = nextSaldos[idx];
          const novoCusto = calcularCustoMedioPonderado(
            cur.saldoFisico,
            Number(cur.custoMedio || unit),
            qtdEnt,
            unit
          );
          nextSaldos[idx] = {
            ...cur,
            saldoFisico: Number((cur.saldoFisico + qtdEnt).toFixed(4)),
            custoMedio: novoCusto,
            atualizadoEm: nowIso
          };
          nextMovs.unshift({
            id: `mov-ent-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            materialId: cur.materialId,
            codigoMaterial: cur.codigoMaterial,
            localEstoque: cur.local,
            tipo: 'ENTRADA',
            quantidade: qtdEnt,
            custoUnitario: unit,
            documentoRef: docRef,
            observacao: `Entrada automática C10 (${alvo.pcNumero} / NF ${alvo.nfNumero})`,
            usuarioNome: input.usuarioNome,
            criadoEm: nowIso
          });
        } else {
          const novoId = `mat-c10-${item.codigo}`;
          nextSaldos.push({
            materialId: novoId,
            codigoMaterial: item.codigo,
            descricaoMaterial: item.descricao,
            unidade: item.unidade || 'UN',
            local: localPadrao,
            saldoFisico: qtdEnt,
            saldoReservado: 0,
            custoMedio: unit,
            estoqueMinimo: 0,
            atualizadoEm: nowIso
          });
          nextMovs.unshift({
            id: `mov-ent-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            materialId: novoId,
            codigoMaterial: item.codigo,
            localEstoque: localPadrao,
            tipo: 'ENTRADA',
            quantidade: qtdEnt,
            custoUnitario: unit,
            documentoRef: docRef,
            observacao: `Entrada automática C10 (${alvo.pcNumero} / NF ${alvo.nfNumero})`,
            usuarioNome: input.usuarioNome,
            criadoEm: nowIso
          });
        }

        if (unit > 0) {
          nextPrecos.unshift({
            id: `prc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            codigoMaterial: item.codigo,
            descricaoMaterial: item.descricao,
            unidadeBase: item.unidade || 'UN',
            fornecedorNome: alvo.fornecedorNome,
            valorUnitario: unit,
            quantidade: qtdEnt,
            custoTotal: Number((qtdEnt * unit).toFixed(2)),
            pcNumero: alvo.pcNumero,
            documentoRef: alvo.pcNumero,
            registradoEm: nowIso
          });
        }
      }
    }
  }

  const nextState: ComprasLocalMvpState = {
    ...state,
    recebimentos: nextRecebimentos,
    pedidos: synced.pedidos,
    requisicoes: synced.requisicoes,
    saldos: nextSaldos,
    movimentacoes: nextMovs,
    historicoPrecos: nextPrecos,
    updatedAt: nowIso
  };
  saveComprasLocalMvpState(nextState);
  return { nextState, updated: updatedRec, novoStatus };
}

export function marcarEntregaFiscalLocal(
  recebimentoId: string,
  usuarioNome: string,
  state: ComprasLocalMvpState
): { nextState: ComprasLocalMvpState; updated?: RecebimentoPedido } {
  const nowIso = new Date().toISOString();
  const alvo = (state.recebimentos || []).find(r => r.id === recebimentoId);
  const evento: RecebimentoHistoricoEvento = {
    acao: 'NF entregue ao Fiscal — Recebimento Concluído (CON)',
    status: 'CON',
    usuario: usuarioNome,
    dataHora: nowIso
  };

  let updatedRec: RecebimentoPedido | undefined;
  const nextRecebimentos = (state.recebimentos || []).map(r => {
    if (r.id !== recebimentoId) return r;
    updatedRec = {
      ...r,
      status: 'CON',
      entregueFiscalPor: usuarioNome,
      entregueFiscalEm: nowIso,
      atualizadoEm: nowIso,
      historico: [...(r.historico || []), evento]
    };
    return updatedRec;
  });

  const synced = alvo
    ? sincronizarStatusPcERq(alvo.pcId, 'CON', state, nowIso)
    : { pedidos: state.pedidos, requisicoes: state.requisicoes };

  const nextState: ComprasLocalMvpState = {
    ...state,
    recebimentos: nextRecebimentos,
    pedidos: synced.pedidos,
    requisicoes: synced.requisicoes,
    updatedAt: nowIso
  };
  saveComprasLocalMvpState(nextState);
  return { nextState, updated: updatedRec };
}

export function registrarAceiteServicoLocal(
  input: {
    pc: PedidoCompra;
    tipoExecucao: 'TOTAL' | 'PARCIAL' | 'RECUSA';
    nota: number;
    comentario: string;
    evidenciaDataUrl?: string;
    evidenciaNome?: string;
    usuarioNome: string;
  },
  state: ComprasLocalMvpState
): { nextState: ComprasLocalMvpState; created: AceiteServicoRegistro } {
  const nowIso = new Date().toISOString();
  const notaValida = Math.min(5, Math.max(1, Math.round(Number(input.nota || 5))));
  const status: 'EPA' | 'PRG' | 'CON' =
    input.tipoExecucao === 'RECUSA'
      ? 'PRG'
      : input.tipoExecucao === 'PARCIAL'
        ? 'EPA'
        : 'CON';

  const evento: RecebimentoHistoricoEvento = {
    acao:
      input.tipoExecucao === 'RECUSA'
        ? 'Aceite recusado — ocorrência aberta em PRG'
        : input.tipoExecucao === 'PARCIAL'
          ? 'Aceite parcial de serviço (EPA)'
          : 'Aceite total de serviço concluído (CON)',
    status,
    usuario: input.usuarioNome,
    dataHora: nowIso,
    detalhe: `Nota ${notaValida}/5 • ${input.comentario.trim()}`
  };

  const created: AceiteServicoRegistro = {
    id: `srv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    pcId: input.pc.id,
    pcNumero: input.pc.numero,
    fornecedorNome: input.pc.fornecedorNome,
    tipoExecucao: input.tipoExecucao,
    nota: notaValida,
    comentario: input.comentario.trim(),
    evidenciaDataUrl: input.evidenciaDataUrl,
    evidenciaNome: input.evidenciaNome,
    status,
    historico: [evento],
    registradoPor: input.usuarioNome,
    registradoEm: nowIso,
    atualizadoEm: nowIso,
    isLocalMock: isComprasDevEnvironment()
  };

  const synced = sincronizarStatusPcERq(input.pc.id, status, state, nowIso);
  const nextState: ComprasLocalMvpState = {
    ...state,
    aceitesServico: [created, ...(state.aceitesServico || [])],
    pedidos: synced.pedidos,
    requisicoes: synced.requisicoes,
    updatedAt: nowIso
  };
  saveComprasLocalMvpState(nextState);
  return { nextState, created };
}

export function calcularCustoMedioPonderado(
  saldoAtual: number,
  custoAtual: number,
  qtdEntrada: number,
  custoEntrada: number
): number {
  const sAtual = Math.max(0, Number(saldoAtual || 0));
  const qEnt = Math.max(0, Number(qtdEntrada || 0));
  const totalQtd = sAtual + qEnt;
  if (totalQtd <= 0) return Number(custoEntrada || custoAtual || 0);
  const valorTotal = sAtual * Math.max(0, Number(custoAtual || 0)) + qEnt * Math.max(0, Number(custoEntrada || 0));
  return Number((valorTotal / totalQtd).toFixed(4));
}

export function verificarExigenciaAprovacaoRmPar14(
  critico: boolean,
  valorEstimado: number,
  parametros?: SuprimentoParametro[]
): boolean {
  const par14 = (parametros || DEFAULT_SUPRIMENTOS_PARAMETROS).find(p => p.codigo === 'PAR-14');
  const texto = String(par14?.valor || '').toLowerCase();
  if (critico) return true;
  if (texto.includes('todos')) return true;
  const valMatch = texto.match(/r\$\s*(\d+(?:[.,]\d+)?)/i);
  if (valMatch) {
    const limite = parseFloat(valMatch[1].replace('.', '').replace(',', '.'));
    if (Number.isFinite(limite) && valorEstimado > limite) return true;
  }
  return false;
}

export function criarRequisicaoMaterialLocal(
  input: {
    localEstoque: LocalAlmoxarifadoHomologado;
    solicitanteNome: string;
    departamento: string;
    centroCusto: string;
    itens: Array<{
      materialId?: string;
      codigo: string;
      descricao: string;
      unidade: string;
      quantidade: number;
      critico?: boolean;
      custoUnitario?: number;
    }>;
  },
  state: ComprasLocalMvpState,
  parametros?: SuprimentoParametro[]
): { ok: boolean; error?: string; nextState: ComprasLocalMvpState; created?: RequisicaoMaterial } {
  const nowIso = new Date().toISOString();
  if (!input.itens.length) {
    return { ok: false, error: 'Informe ao menos um item para retirada.', nextState: state };
  }

  let nextSaldos = [...(state.saldos || [])];
  const novasMovs: MovimentacaoEstoque[] = [];
  let exigeAprovacao = false;

  for (const item of input.itens) {
    const qtd = Number(item.quantidade || 0);
    if (qtd <= 0) {
      return { ok: false, error: `Quantidade inválida para ${item.codigo}.`, nextState: state };
    }
    const idx = nextSaldos.findIndex(
      s =>
        s.local === input.localEstoque &&
        (s.materialId === item.materialId || s.codigoMaterial.toUpperCase() === item.codigo.toUpperCase())
    );
    if (idx < 0) {
      return {
        ok: false,
        error: `Material ${item.codigo} não possui saldo cadastrado em ${input.localEstoque}.`,
        nextState: state
      };
    }
    const saldo = nextSaldos[idx];
    const disponivel = Number((saldo.saldoFisico - saldo.saldoReservado).toFixed(4));
    if (qtd > disponivel) {
      return {
        ok: false,
        error: `Saldo insuficiente para ${item.codigo} em ${input.localEstoque} (disponível: ${disponivel}).`,
        nextState: state
      };
    }
    const valorEst = qtd * Number(item.custoUnitario ?? saldo.custoMedio ?? 0);
    if (verificarExigenciaAprovacaoRmPar14(Boolean(item.critico || saldo.critico), valorEst, parametros)) {
      exigeAprovacao = true;
    }

    nextSaldos[idx] = {
      ...saldo,
      saldoReservado: Number((saldo.saldoReservado + qtd).toFixed(4)),
      atualizadoEm: nowIso
    };
    novasMovs.push({
      id: `mov-res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      materialId: saldo.materialId,
      codigoMaterial: saldo.codigoMaterial,
      localEstoque: input.localEstoque,
      tipo: 'RESERVA',
      quantidade: qtd,
      centroCusto: input.centroCusto,
      documentoRef: `RM-PEND`,
      observacao: `Reserva de estoque para ${input.departamento}`,
      usuarioNome: input.solicitanteNome,
      criadoEm: nowIso
    });
  }

  const nextSeq = (state.requisicoesMaterial || []).length + 1;
  const numero = `RM-${new Date().getFullYear()}-${String(nextSeq).padStart(4, '0')}`;
  const created: RequisicaoMaterial = {
    id: `rm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    numero,
    localEstoque: input.localEstoque,
    solicitanteNome: input.solicitanteNome,
    departamento: input.departamento,
    centroCusto: input.centroCusto,
    exigeAprovacao,
    itens: input.itens.map(i => ({
      materialId: i.materialId,
      codigo: i.codigo,
      descricao: i.descricao,
      unidade: i.unidade,
      quantidade: Number(i.quantidade)
    })),
    status: exigeAprovacao ? 'AGUARDANDO_APROVACAO' : 'ABERTA',
    criadoEm: nowIso,
    atualizadoEm: nowIso,
    isLocalMock: isComprasDevEnvironment()
  };

  const movsFinal = novasMovs.map(m => ({ ...m, documentoRef: numero }));
  const nextState: ComprasLocalMvpState = {
    ...state,
    saldos: nextSaldos,
    movimentacoes: [...movsFinal, ...(state.movimentacoes || [])],
    requisicoesMaterial: [created, ...(state.requisicoesMaterial || [])],
    updatedAt: nowIso
  };
  saveComprasLocalMvpState(nextState);
  return { ok: true, nextState, created };
}

export function aprovarRequisicaoMaterialLocal(
  rmId: string,
  aprovadorNome: string,
  state: ComprasLocalMvpState
): { nextState: ComprasLocalMvpState; updated?: RequisicaoMaterial } {
  const nowIso = new Date().toISOString();
  let updated: RequisicaoMaterial | undefined;
  const nextRms = (state.requisicoesMaterial || []).map(rm => {
    if (rm.id !== rmId) return rm;
    updated = { ...rm, status: 'APROVADA', aprovadoPor: aprovadorNome, aprovadoEm: nowIso, atualizadoEm: nowIso };
    return updated;
  });
  const nextState: ComprasLocalMvpState = { ...state, requisicoesMaterial: nextRms, updatedAt: nowIso };
  saveComprasLocalMvpState(nextState);
  return { nextState, updated };
}

export function entregarRequisicaoMaterialLocal(
  rmId: string,
  usuarioNome: string,
  state: ComprasLocalMvpState
): { ok: boolean; error?: string; nextState: ComprasLocalMvpState; updated?: RequisicaoMaterial } {
  const nowIso = new Date().toISOString();
  const alvo = (state.requisicoesMaterial || []).find(r => r.id === rmId);
  if (!alvo) return { ok: false, error: 'Requisição de material não encontrada.', nextState: state };
  if (alvo.status === 'AGUARDANDO_APROVACAO') {
    return { ok: false, error: 'Item crítico exige aprovação (PAR-14) antes da retirada.', nextState: state };
  }
  if (alvo.status === 'ENTREGUE') {
    return { ok: false, error: 'Requisição de material já foi entregue.', nextState: state };
  }

  let nextSaldos = [...(state.saldos || [])];
  const novasMovs: MovimentacaoEstoque[] = [];

  for (const item of alvo.itens) {
    const idx = nextSaldos.findIndex(
      s =>
        s.local === alvo.localEstoque &&
        (s.materialId === item.materialId || s.codigoMaterial.toUpperCase() === item.codigo.toUpperCase())
    );
    if (idx < 0) {
      return { ok: false, error: `Saldo não encontrado para ${item.codigo}.`, nextState: state };
    }
    const cur = nextSaldos[idx];
    if (cur.saldoFisico - item.quantidade < 0) {
      return { ok: false, error: `Bloqueio de saldo negativo para ${item.codigo}.`, nextState: state };
    }
    nextSaldos[idx] = {
      ...cur,
      saldoFisico: Number((cur.saldoFisico - item.quantidade).toFixed(4)),
      saldoReservado: Math.max(0, Number((cur.saldoReservado - item.quantidade).toFixed(4))),
      atualizadoEm: nowIso
    };
    novasMovs.push({
      id: `mov-sai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      materialId: cur.materialId,
      codigoMaterial: cur.codigoMaterial,
      localEstoque: alvo.localEstoque,
      tipo: 'SAIDA',
      quantidade: item.quantidade,
      custoUnitario: cur.custoMedio,
      centroCusto: alvo.centroCusto || alvo.departamento,
      documentoRef: alvo.numero,
      observacao: `Retirada RM ${alvo.numero} (${alvo.departamento})`,
      usuarioNome,
      criadoEm: nowIso
    });
  }

  let updated: RequisicaoMaterial | undefined;
  const nextRms = (state.requisicoesMaterial || []).map(rm => {
    if (rm.id !== rmId) return rm;
    updated = { ...rm, status: 'ENTREGUE', atualizadoEm: nowIso };
    return updated;
  });

  const nextState: ComprasLocalMvpState = {
    ...state,
    saldos: nextSaldos,
    movimentacoes: [...novasMovs, ...(state.movimentacoes || [])],
    requisicoesMaterial: nextRms,
    updatedAt: nowIso
  };
  saveComprasLocalMvpState(nextState);
  return { ok: true, nextState, updated };
}

export function transferirEstoqueEntreLocaisLocal(
  input: {
    codigoMaterial: string;
    localOrigem: LocalAlmoxarifadoHomologado;
    localDestino: LocalAlmoxarifadoHomologado;
    quantidade: number;
    observacao?: string;
    usuarioNome: string;
  },
  state: ComprasLocalMvpState
): { ok: boolean; error?: string; nextState: ComprasLocalMvpState; docRef?: string } {
  const nowIso = new Date().toISOString();
  if (input.localOrigem === input.localDestino) {
    return { ok: false, error: 'Local de origem e destino devem ser diferentes.', nextState: state };
  }
  const qtd = Number(input.quantidade || 0);
  if (qtd <= 0) {
    return { ok: false, error: 'Quantidade da transferência deve ser maior que zero.', nextState: state };
  }

  let nextSaldos = [...(state.saldos || [])];
  const idxOrig = nextSaldos.findIndex(
    s => s.local === input.localOrigem && s.codigoMaterial.toUpperCase() === input.codigoMaterial.toUpperCase()
  );
  if (idxOrig < 0) {
    return { ok: false, error: `Item ${input.codigoMaterial} não encontrado em ${input.localOrigem}.`, nextState: state };
  }
  const orig = nextSaldos[idxOrig];
  const disponivel = Number((orig.saldoFisico - orig.saldoReservado).toFixed(4));
  if (qtd > disponivel) {
    return { ok: false, error: `Saldo disponível insuficiente em ${input.localOrigem} (${disponivel}).`, nextState: state };
  }

  nextSaldos[idxOrig] = {
    ...orig,
    saldoFisico: Number((orig.saldoFisico - qtd).toFixed(4)),
    atualizadoEm: nowIso
  };

  const idxDest = nextSaldos.findIndex(
    s => s.local === input.localDestino && s.codigoMaterial.toUpperCase() === input.codigoMaterial.toUpperCase()
  );
  if (idxDest >= 0) {
    const dest = nextSaldos[idxDest];
    nextSaldos[idxDest] = {
      ...dest,
      saldoFisico: Number((dest.saldoFisico + qtd).toFixed(4)),
      custoMedio: calcularCustoMedioPonderado(dest.saldoFisico, Number(dest.custoMedio || 0), qtd, Number(orig.custoMedio || 0)),
      atualizadoEm: nowIso
    };
  } else {
    nextSaldos.push({
      ...orig,
      id: `saldo-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      local: input.localDestino,
      saldoFisico: qtd,
      saldoReservado: 0,
      atualizadoEm: nowIso
    });
  }

  const docRef = `TRF-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
  const movSaida: MovimentacaoEstoque = {
    id: `mov-trf-s-${Date.now()}`,
    materialId: orig.materialId,
    codigoMaterial: orig.codigoMaterial,
    localEstoque: input.localOrigem,
    tipo: 'SAIDA',
    quantidade: qtd,
    custoUnitario: orig.custoMedio,
    documentoRef: docRef,
    observacao: input.observacao?.trim() || `Transferência para ${input.localDestino}`,
    usuarioNome: input.usuarioNome,
    criadoEm: nowIso
  };
  const movEntrada: MovimentacaoEstoque = {
    id: `mov-trf-e-${Date.now() + 1}`,
    materialId: orig.materialId,
    codigoMaterial: orig.codigoMaterial,
    localEstoque: input.localDestino,
    tipo: 'ENTRADA',
    quantidade: qtd,
    custoUnitario: orig.custoMedio,
    documentoRef: docRef,
    observacao: input.observacao?.trim() || `Transferência recebida de ${input.localOrigem}`,
    usuarioNome: input.usuarioNome,
    criadoEm: nowIso
  };

  const nextState: ComprasLocalMvpState = {
    ...state,
    saldos: nextSaldos,
    movimentacoes: [movEntrada, movSaida, ...(state.movimentacoes || [])],
    updatedAt: nowIso
  };
  saveComprasLocalMvpState(nextState);
  return { ok: true, nextState, docRef };
}

export interface SugestaoReposicaoItem {
  codigoMaterial: string;
  descricaoMaterial: string;
  unidade: string;
  local: LocalAlmoxarifadoHomologado;
  saldoDisponivel: number;
  estoqueMinimo: number;
  quantidadeSugerida: number;
  critico: boolean;
}

export function listarSugestoesReposicaoA7(
  saldos: SaldoEstoqueLocal[],
  materiais?: SuprimentoMaterial[]
): SugestaoReposicaoItem[] {
  const matMap = new Map((materiais || []).map(m => [m.codigo.toUpperCase(), m]));
  const sugestoes: SugestaoReposicaoItem[] = [];

  for (const s of saldos || []) {
    const disponivel = Number((s.saldoFisico - s.saldoReservado).toFixed(4));
    const mat = matMap.get(s.codigoMaterial.toUpperCase());
    const min = Number(mat?.estoque_minimo ?? s.estoqueMinimo ?? 0);
    if (min > 0 && disponivel <= min) {
      const falta = Math.max(1, Math.ceil(min * 2 - disponivel));
      sugestoes.push({
        codigoMaterial: s.codigoMaterial,
        descricaoMaterial: s.descricaoMaterial,
        unidade: s.unidade,
        local: s.local,
        saldoDisponivel: disponivel,
        estoqueMinimo: min,
        quantidadeSugerida: falta,
        critico: Boolean(s.critico || mat?.tipo_controle === 'ESTOCAVEL' && disponivel <= 0)
      });
    }
  }
  return sugestoes.sort((a, b) => a.saldoDisponivel - b.saldoDisponivel);
}

export function avaliarAlertaContratoPar22(
  dataFim: string,
  parametros?: SuprimentoParametro[],
  refDateIso?: string
): {
  diasRestantes: number;
  nivel: 'VENCIDO' | 'CRITICO_30' | 'ALERTA_60' | 'VIGENTE';
  marco60: number;
  marco30: number;
} {
  const par22 = (parametros || DEFAULT_SUPRIMENTOS_PARAMETROS).find(p => p.codigo === 'PAR-22');
  const nums = (String(par22?.valor || '60 e 30 dias').match(/\d+/g) || [])
    .map(n => parseInt(n, 10))
    .filter(n => n > 0)
    .sort((a, b) => b - a);
  const marco60 = nums[0] || 60;
  const marco30 = nums[1] || 30;

  const ref = refDateIso ? new Date(`${refDateIso.slice(0, 10)}T00:00:00Z`) : new Date();
  const refZero = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), ref.getUTCDate()));
  const fim = new Date(`${String(dataFim || '').slice(0, 10)}T00:00:00Z`);

  if (Number.isNaN(fim.getTime())) {
    return { diasRestantes: 999, nivel: 'VIGENTE', marco60, marco30 };
  }

  const diasRestantes = Math.ceil((fim.getTime() - refZero.getTime()) / (1000 * 60 * 60 * 24));
  if (diasRestantes < 0) return { diasRestantes, nivel: 'VENCIDO', marco60, marco30 };
  if (diasRestantes <= marco30) return { diasRestantes, nivel: 'CRITICO_30', marco60, marco30 };
  if (diasRestantes <= marco60) return { diasRestantes, nivel: 'ALERTA_60', marco60, marco30 };
  return { diasRestantes, nivel: 'VIGENTE', marco60, marco30 };
}

export function criarContratoRecorrenteLocal(
  input: {
    fornecedorNome: string;
    objeto: string;
    valorMensal: number;
    dataInicio: string;
    dataFim: string;
    indiceReajuste: string;
    responsavel: string;
    departamento: string;
    centroCusto: string;
  },
  state: ComprasLocalMvpState
): { nextState: ComprasLocalMvpState; created: ContratoRecorrente } {
  const nowIso = new Date().toISOString();
  const nextSeq = (state.contratos || []).length + 1;
  const numero = `CTR-${new Date().getFullYear()}-${String(nextSeq).padStart(4, '0')}`;

  const created: ContratoRecorrente = {
    id: `ctr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    numero,
    fornecedorNome: input.fornecedorNome.trim(),
    objeto: input.objeto.trim(),
    valorMensal: Number(input.valorMensal || 0),
    dataInicio: input.dataInicio,
    dataFim: input.dataFim,
    indiceReajuste: input.indiceReajuste.trim() || 'IGP-M / IPCA',
    responsavel: input.responsavel.trim(),
    departamento: input.departamento,
    centroCusto: input.centroCusto,
    status: 'ATIVO',
    conferenciasMensais: [],
    criadoEm: nowIso,
    atualizadoEm: nowIso,
    isLocalMock: isComprasDevEnvironment()
  };

  const nextState: ComprasLocalMvpState = {
    ...state,
    contratos: [created, ...(state.contratos || [])],
    updatedAt: nowIso
  };
  saveComprasLocalMvpState(nextState);
  return { nextState, created };
}

export function registrarConferenciaMensalContratoLocal(
  input: {
    contratoId: string;
    competencia: string;
    nfNumero: string;
    valorNf: number;
    observacao?: string;
    conferidoPor: string;
  },
  state: ComprasLocalMvpState,
  parametros?: SuprimentoParametro[]
): { nextState: ComprasLocalMvpState; updated?: ContratoRecorrente; dentroTolerancia: boolean } {
  const nowIso = new Date().toISOString();
  let updated: ContratoRecorrente | undefined;
  let dentroTolerancia = true;

  const nextContratos = (state.contratos || []).map(ctr => {
    if (ctr.id !== input.contratoId) return ctr;
    const tol = avaliarToleranciaNfPar16(ctr.valorMensal, input.valorNf, parametros);
    dentroTolerancia = tol.dentroTolerancia;
    const check: ContratoConferenciaMensal = {
      id: `ctr-nf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      competencia: input.competencia,
      nfNumero: input.nfNumero.trim(),
      valorNf: Number(input.valorNf || 0),
      valorContratado: ctr.valorMensal,
      dentroTolerancia: tol.dentroTolerancia,
      observacao: input.observacao?.trim() || undefined,
      conferidoPor: input.conferidoPor,
      conferidoEm: nowIso
    };
    updated = {
      ...ctr,
      conferenciasMensais: [check, ...(ctr.conferenciasMensais || [])],
      atualizadoEm: nowIso
    };
    return updated;
  });

  const nextState: ComprasLocalMvpState = {
    ...state,
    contratos: nextContratos,
    updatedAt: nowIso
  };
  saveComprasLocalMvpState(nextState);
  return { nextState, updated, dentroTolerancia };
}

export function getUltimoPrecoPago(
  historicoPrecos: RegistroPrecoHistorico[] | undefined,
  codigoMaterial: string | undefined
): RegistroPrecoHistorico | null {
  if (!codigoMaterial || !historicoPrecos?.length) return null;
  const alvo = codigoMaterial.trim().toUpperCase();
  const matches = historicoPrecos
    .filter(p => String(p.codigoMaterial || '').trim().toUpperCase() === alvo)
    .sort((a, b) => String(b.registradoEm).localeCompare(String(a.registradoEm)));
  return matches[0] || null;
}

export function buildConsumoPorDepartamento(
  movimentacoes: MovimentacaoEstoque[] | undefined,
  requisicoesMaterial: RequisicaoMaterial[] | undefined
): Array<{
  codigoMaterial: string;
  localEstoque: string;
  departamento: string;
  centroCusto: string;
  quantidadeTotal: number;
  custoTotal: number;
  ultimaSaidaEm: string;
}> {
  const rmMap = new Map((requisicoesMaterial || []).map(r => [r.numero, r]));
  const agg = new Map<string, {
    codigoMaterial: string;
    localEstoque: string;
    departamento: string;
    centroCusto: string;
    quantidadeTotal: number;
    custoTotal: number;
    ultimaSaidaEm: string;
  }>();

  for (const m of movimentacoes || []) {
    if (m.tipo !== 'SAIDA') continue;
    const rm = rmMap.get(m.documentoRef);
    const departamento = rm?.departamento || 'Geral';
    const centroCusto = m.centroCusto || rm?.centroCusto || '-';
    const key = `${m.codigoMaterial}::${departamento}::${centroCusto}`;
    const custo = Number(m.quantidade || 0) * Number(m.custoUnitario || 0);
    const cur = agg.get(key);
    if (cur) {
      cur.quantidadeTotal = Number((cur.quantidadeTotal + Number(m.quantidade || 0)).toFixed(4));
      cur.custoTotal = Number((cur.custoTotal + custo).toFixed(2));
      if (String(m.criadoEm) > cur.ultimaSaidaEm) cur.ultimaSaidaEm = m.criadoEm;
    } else {
      agg.set(key, {
        codigoMaterial: m.codigoMaterial,
        localEstoque: String(m.localEstoque || ''),
        departamento,
        centroCusto,
        quantidadeTotal: Number(m.quantidade || 0),
        custoTotal: Number(custo.toFixed(2)),
        ultimaSaidaEm: m.criadoEm
      });
    }
  }
  return Array.from(agg.values()).sort((a, b) => b.custoTotal - a.custoTotal);
}

export function buildRelatorioFiscalRows(
  recebimentos: RecebimentoPedido[] | undefined,
  dataInicio?: string,
  dataFim?: string
): Array<{
  Pedido: string;
  NF: string;
  Fornecedor: string;
  Valor_NF: number;
  Volumes: number;
  Status: string;
  Data_Conferencia: string;
  Entrega_Fiscal: string;
}> {
  return (recebimentos || [])
    .filter(r => {
      const ref = (r.conferidoEm || r.registradoEm || '').slice(0, 10);
      if (dataInicio && ref < dataInicio) return false;
      if (dataFim && ref > dataFim) return false;
      return true;
    })
    .map(r => ({
      Pedido: r.pcNumero,
      NF: r.nfNumero,
      Fornecedor: r.fornecedorNome,
      Valor_NF: Number(r.nfValor || 0),
      Volumes: Number(r.volumes || 1),
      Status: r.status,
      Data_Conferencia: r.conferidoEm ? r.conferidoEm.slice(0, 10).split('-').reverse().join('/') : '-',
      Entrega_Fiscal: r.entregueFiscalEm ? r.entregueFiscalEm.slice(0, 10).split('-').reverse().join('/') : 'Pendente'
    }));
}

function extrairDiasCondicaoPagamento(condicao?: string): number {
  const txt = String(condicao || '').toLowerCase();
  if (!txt || txt.includes('vista')) return 0;
  const match = txt.match(/(\d+)/);
  return match ? Math.max(0, parseInt(match[1], 10)) : 30;
}

export function buildRelatorioFinanceiroRows(
  recebimentos: RecebimentoPedido[] | undefined,
  pedidos: PedidoCompra[] | undefined,
  cotacoes: CotacaoCompra[] | undefined
): Array<{
  Pedido: string;
  NF: string;
  Fornecedor: string;
  Condicao_Pagamento: string;
  Valor_NF: number;
  Vencimento_Previsto: string;
  Status: string;
}> {
  const pcMap = new Map((pedidos || []).map(p => [p.id, p]));
  const cotMap = new Map((cotacoes || []).map(c => [c.id, c]));

  return (recebimentos || [])
    .filter(r => r.status === 'REC' || r.status === 'CON' || r.status === 'EPA')
    .map(r => {
      const pc = pcMap.get(r.pcId);
      const cot = pc ? cotMap.get(pc.cotId) : undefined;
      const vencedora = cot?.propostas?.find(p => p.selecionado) || cot?.propostas?.[0];
      const condicao = vencedora?.condicaoPagamento || '30 dias';
      const dias = extrairDiasCondicaoPagamento(condicao);
      const baseDate = new Date(r.conferidoEm || r.registradoEm);
      baseDate.setUTCDate(baseDate.getUTCDate() + dias);
      const vencFmt = Number.isNaN(baseDate.getTime())
        ? '-'
        : baseDate.toISOString().slice(0, 10).split('-').reverse().join('/');
      return {
        Pedido: r.pcNumero,
        NF: r.nfNumero,
        Fornecedor: r.fornecedorNome,
        Condicao_Pagamento: condicao,
        Valor_NF: Number(r.nfValor || 0),
        Vencimento_Previsto: vencFmt,
        Status: r.status
      };
    });
}

export interface TrelloImportPreviewItem {
  codigoExterno: string;
  titulo: string;
  setor: string;
  statusOriginal: string;
  statusMapeado: StatusDocumentoCompras;
  etiquetas: string;
  duplicado: boolean;
}

function mapearStatusTrello(rawStatus: string): StatusDocumentoCompras {
  const norm = String(rawStatus || '').trim().toUpperCase();
  if (isValidComprasStatus(norm)) return norm;
  if (norm.includes('CONCLU') || norm.includes('DONE') || norm.includes('ENTREGUE')) return 'CON';
  if (norm.includes('PEDIDO') || norm.includes('PC')) return 'PED';
  if (norm.includes('APROV')) return 'APC';
  if (norm.includes('COT')) return 'EMC';
  if (norm.includes('ORCAM') || norm.includes('PRE')) return 'AOR';
  return 'RAS';
}

export function parseTrelloImportInput(
  rawText: string,
  existingRqs: RequisicaoCompra[]
): TrelloImportPreviewItem[] {
  const existingKeys = new Set<string>();
  for (const rq of existingRqs || []) {
    if (rq.numero) existingKeys.add(rq.numero.trim().toUpperCase());
    if (rq.codigoExterno) existingKeys.add(rq.codigoExterno.trim().toUpperCase());
  }

  const trimmed = String(rawText || '').trim();
  if (!trimmed) return [];

  const records: Array<{ codigo: string; titulo: string; setor: string; status: string; etiquetas: string }> = [];

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed);
    const cards = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.cards) ? parsed.cards : [];
    for (const c of cards) {
      const codigo = String(c.numero_rq || c.numero || c.idShort || c.id || '').trim();
      const titulo = String(c.titulo || c.name || '').trim();
      if (!titulo) continue;
      const setor = String(c.setor || c.departamento || c.listName || 'Armazém').trim();
      const status = String(c.status || c.list || 'RAS').trim();
      const labels = Array.isArray(c.labels)
        ? c.labels.map((l: any) => l?.name || l).filter(Boolean).join(', ')
        : String(c.etiquetas || '');
      records.push({ codigo: codigo || `TRELLO-${records.length + 1}`, titulo, setor, status, etiquetas: labels });
    }
  } else {
    const lines = trimmed.split(/\r?\n/).filter(l => l.trim());
    const startIdx = lines[0]?.toLowerCase().includes('titulo') || lines[0]?.toLowerCase().includes('numero') ? 1 : 0;
    for (let i = startIdx; i < lines.length; i++) {
      const cols = lines[i].split(/[;,]/).map(c => c.trim().replace(/^"|"$/g, ''));
      if (cols.length < 2) continue;
      const [codigo, titulo, setor = 'Armazém', status = 'RAS', etiquetas = ''] = cols;
      if (!titulo) continue;
      records.push({
        codigo: codigo || `TRELLO-${i + 1}`,
        titulo,
        setor,
        status,
        etiquetas
      });
    }
  }

  const seenInBatch = new Set<string>();
  return records.map(r => {
    const key = r.codigo.trim().toUpperCase();
    const duplicado = existingKeys.has(key) || seenInBatch.has(key);
    seenInBatch.add(key);
    return {
      codigoExterno: r.codigo,
      titulo: r.titulo,
      setor: r.setor,
      statusOriginal: r.status,
      statusMapeado: mapearStatusTrello(r.status),
      etiquetas: r.etiquetas,
      duplicado
    };
  });
}

export function aplicarImportacaoTrelloLocal(
  items: TrelloImportPreviewItem[],
  state: ComprasLocalMvpState,
  usuarioNome: string,
  usuarioUsername: string
): { nextState: ComprasLocalMvpState; importadas: RequisicaoCompra[] } {
  const nowIso = new Date().toISOString();
  const validos = items.filter(i => !i.duplicado);
  let seq = state.requisicoes.length;
  const importadas: RequisicaoCompra[] = validos.map(item => {
    seq += 1;
    return {
      id: `rq-trello-${Date.now()}-${seq}`,
      numero: `RQ-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`,
      codigoExterno: item.codigoExterno,
      solicitanteId: 'trello-import',
      solicitanteNome: usuarioNome,
      solicitanteUsername: usuarioUsername,
      departamento: item.setor || 'Armazém',
      centroCusto: item.setor || 'Geral',
      urgencia: item.etiquetas.toLowerCase().includes('urg') ? 'URGENTE' : 'NORMAL',
      motivoUrgencia: item.etiquetas.toLowerCase().includes('urg') ? 'Importado do Trello com etiqueta Urgente' : undefined,
      justificativa: `[Importado Trello • ${item.codigoExterno}] ${item.titulo}${item.etiquetas ? ` (${item.etiquetas})` : ''}`,
      status: item.statusMapeado,
      itens: [
        {
          id: `it-tr-${seq}`,
          codigo: item.codigoExterno,
          descricao: item.titulo,
          unidade: 'UN',
          quantidade: 1,
          valorEstimadoUnitario: 0,
          reservaAplicada: 0,
          atenderPorEstoque: false
        }
      ],
      valorTotalEstimado: 0,
      exigePreAprovacao: false,
      historicoAprovacoes: [
        {
          id: `hist-tr-${seq}`,
          etapa: 'ABERTURA',
          decisao: 'ENVIADA',
          autorNome: usuarioNome,
          autorUsername: usuarioUsername,
          comentario: `Importação única Trello (${item.codigoExterno})`,
          dataHora: nowIso
        }
      ],
      criadoEm: nowIso,
      atualizadoEm: nowIso,
      isLocalMock: isComprasDevEnvironment()
    };
  });

  const nextState: ComprasLocalMvpState = {
    ...state,
    requisicoes: [...importadas, ...state.requisicoes],
    updatedAt: nowIso
  };
  saveComprasLocalMvpState(nextState);
  return { nextState, importadas };
}

export type PerfilComprasOperacional =
  | 'MASTER'
  | 'CONTROLADORIA'
  | 'APROVADOR'
  | 'COMPRADORA'
  | 'PORTARIA'
  | 'ALMOXARIFE'
  | 'FISCAL'
  | 'SOLICITANTE';

export function resolvePerfilCompras(user: {
  username?: string;
  email?: string;
  role?: string;
  cargo?: string;
  isMaster?: boolean;
  isAdmin?: boolean;
  permissions?: Record<string, string[]>;
} | null | undefined): PerfilComprasOperacional {
  if (!user) return 'SOLICITANTE';
  const username = String(user.username || '').toLowerCase().trim();
  const email = String(user.email || '').toLowerCase().trim();
  const role = String(user.role || '').toLowerCase().trim();
  const cargo = String(user.cargo || '').toLowerCase().trim();

  if (
    user.isMaster ||
    user.isAdmin ||
    username === 'developments' ||
    email === 'developments@capricorniocoffees.com.br' ||
    ['admin', 'administrador', 'master'].includes(role)
  ) {
    return 'MASTER';
  }
  if (role.includes('control') || cargo.includes('controladoria')) return 'CONTROLADORIA';
  if (cargo.includes('comprador') || role.includes('comprador') || ['jessica'].includes(username)) return 'COMPRADORA';
  if (cargo.includes('aprovador') || ['otavio'].includes(username)) return 'APROVADOR';
  if (cargo.includes('portaria') || role.includes('portaria')) return 'PORTARIA';
  if (cargo.includes('almoxarif') || role.includes('almoxarif')) return 'ALMOXARIFE';
  if (cargo.includes('fiscal') || role.includes('fiscal')) return 'FISCAL';
  return 'SOLICITANTE';
}

const TABS_POR_PERFIL: Record<PerfilComprasOperacional, string[]> = {
  MASTER: ['*'],
  CONTROLADORIA: ['*'],
  SOLICITANTE: ['inicio', 'c1_nova', 'c2_minhas', 'c10_recebimento', 'a2_almoxarifado'],
  APROVADOR: ['inicio', 'c1_nova', 'c2_minhas', 'c3_aprovacoes', 'c12_contratos', 'e8_inteligencia'],
  COMPRADORA: ['inicio', 'c1_nova', 'c2_minhas', 'c4_ciclo', 'c5_cotacoes', 'c8_pedidos', 'c12_contratos', 'e8_inteligencia', 'materiais', 'categorias', 'fornecedores'],
  PORTARIA: ['inicio', 'c10_recebimento'],
  ALMOXARIFE: ['inicio', 'c10_recebimento', 'a2_almoxarifado', 'materiais'],
  FISCAL: ['inicio', 'c10_recebimento', 'e8_inteligencia']
};

export function canAccessComprasTab(perfil: PerfilComprasOperacional, tabId: string): boolean {
  const allowed = TABS_POR_PERFIL[perfil] || TABS_POR_PERFIL.SOLICITANTE;
  return allowed.includes('*') || allowed.includes(tabId);
}

export function validarJustificativaVencedorR15(
  propostas: CotacaoFornecedorProposta[],
  vencedorFornecedorId?: string,
  justificativa?: string
): { valido: boolean; diferencaValor: number; motivoBloqueio?: string } {
  if (!propostas || propostas.length === 0) return { valido: true, diferencaValor: 0 };
  const custos = propostas.map(p => Number(p.custoTotalAquisicao ?? p.valorTotal ?? 0));
  const menorCusto = Math.min(...custos);
  const escolhida =
    propostas.find(p => p.fornecedorId === vencedorFornecedorId) ||
    propostas.find(p => p.selecionado) ||
    propostas[0];
  const custoEscolhido = Number(escolhida?.custoTotalAquisicao ?? escolhida?.valorTotal ?? menorCusto);
  const diferencaValor = Number(Math.max(0, custoEscolhido - menorCusto).toFixed(2));

  if (diferencaValor > 0.01 && !String(justificativa || '').trim()) {
    return {
      valido: false,
      diferencaValor,
      motivoBloqueio: `Regra R15: A escolha custa R$ ${diferencaValor.toFixed(2)} acima do menor custo. Informe a justificativa.`
    };
  }
  return { valido: true, diferencaValor };
}

export interface PontoVariacaoPrecoI2 {
  indice: number;
  dataLabel: string;
  pcNumero: string;
  fornecedorNome: string;
  valorUnitario: number;
  custoTotal: number;
}

export function buildSerieVariacaoPrecosI2(
  historicoPrecos: RegistroPrecoHistorico[] | undefined,
  codigoMaterial?: string,
  parametros?: SuprimentoParametro[]
): {
  pontos: PontoVariacaoPrecoI2[];
  altasSeguidas: number;
  limitePar24: number;
  altaRecorrente: boolean;
  variacaoUltimaPct: number;
} {
  const par24 = (parametros || DEFAULT_SUPRIMENTOS_PARAMETROS).find(p => p.codigo === 'PAR-24');
  const limitePar24 = Math.max(2, parseInt(String(par24?.valor || '3').replace(/\D+/g, '') || '3', 10));

  const filtrados = (historicoPrecos || [])
    .filter(p => !codigoMaterial || String(p.codigoMaterial).toUpperCase() === codigoMaterial.toUpperCase())
    .sort((a, b) => String(a.registradoEm).localeCompare(String(b.registradoEm)));

  const pontos: PontoVariacaoPrecoI2[] = filtrados.map((p, idx) => ({
    indice: idx + 1,
    dataLabel: new Date(p.registradoEm).toLocaleDateString('pt-BR'),
    pcNumero: p.pcNumero || p.documentoRef,
    fornecedorNome: p.fornecedorNome,
    valorUnitario: Number(p.valorUnitario || 0),
    custoTotal: Number(p.custoTotal ?? p.valorUnitario ?? 0)
  }));

  let altasSeguidas = 0;
  for (let i = pontos.length - 1; i > 0; i--) {
    if (pontos[i].valorUnitario > pontos[i - 1].valorUnitario) {
      altasSeguidas += 1;
    } else {
      break;
    }
  }

  let variacaoUltimaPct = 0;
  if (pontos.length >= 2) {
    const prev = pontos[pontos.length - 2].valorUnitario;
    const curr = pontos[pontos.length - 1].valorUnitario;
    if (prev > 0) variacaoUltimaPct = Number((((curr - prev) / prev) * 100).toFixed(2));
  }

  return {
    pontos,
    altasSeguidas,
    limitePar24,
    altaRecorrente: altasSeguidas >= limitePar24,
    variacaoUltimaPct
  };
}

export { COMPRAS_WORKFLOW_STATUS_LIST, isValidComprasStatus, normalizeComprasStatus };

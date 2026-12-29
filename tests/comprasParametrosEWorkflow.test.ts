import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SUPRIMENTOS_PARAMETROS,
  mergeParametrosComPadroes,
  type SuprimentoParametro
} from '../src/services/comprasBaseService';
import {
  COMPRAS_WORKFLOW_STATUS_LIST,
  isValidComprasStatus,
  normalizeComprasStatus
} from '../src/types/comprasWorkflow';
import {
  adicionarPropostaCotacaoLocal,
  aplicarImportacaoTrelloLocal,
  aprovarRequisicaoMaterialLocal,
  avaliarAlertaContratoPar22,
  avaliarToleranciaNfPar16,
  buildConsumoPorDepartamento,
  buildPedidoCompraEmail,
  buildRelatorioFinanceiroRows,
  buildRelatorioFiscalRows,
  buildSerieVariacaoPrecosI2,
  calcularCustoMedioPonderado,
  calcularEconomiaContraMedia,
  calcularPropostaCotacao,
  canAccessComprasTab,
  criarContratoRecorrenteLocal,
  criarRequisicaoCompraLocal,
  criarRequisicaoMaterialLocal,
  decidirAprovacaoLocal,
  emitirPedidoCompraLocal,
  entregarRequisicaoMaterialLocal,
  enviarCotacaoParaAprovacaoLocal,
  gerarCotacaoUnificadaLocal,
  getUltimoPrecoPago,
  isPedidoAtrasado,
  listarSugestoesReposicaoA7,
  marcarEntregaFiscalLocal,
  parseTrelloImportInput,
  registrarAceiteServicoLocal,
  registrarChegadaPortariaLocal,
  registrarConferenciaMensalContratoLocal,
  registrarConferenciaRecebimentoLocal,
  resolvePerfilCompras,
  transferirEstoqueEntreLocaisLocal,
  validarEdicaoPcParaBaixo,
  validarJustificativaVencedorR15,
  validarMinimoCotacoes
} from '../src/services/comprasWorkflowService';
import type { ComprasLocalMvpState, PedidoCompra } from '../src/types/comprasWorkflow';

describe('Compras e Suprimentos — Fonte única PAR-01 a PAR-27 e Máquina de Estados', () => {
  it('mantém os 27 parâmetros PAR-01 a PAR-27 alinhados à Fase 3 sem duplicidades', () => {
    expect(DEFAULT_SUPRIMENTOS_PARAMETROS).toHaveLength(27);

    const byCode = new Map(DEFAULT_SUPRIMENTOS_PARAMETROS.map(p => [p.codigo, p]));
    expect(byCode.size).toBe(27);

    expect(byCode.get('PAR-01')?.valor).toBe('10000');
    expect(byCode.get('PAR-01')?.status_validacao).toBe('Aprovada');
    expect(byCode.get('PAR-02')?.valor).toBe('Jéssica e Otávio');
    expect(byCode.get('PAR-03')?.nome).toBe('Aprovador por departamento');
    expect(byCode.get('PAR-03')?.status_validacao).toBe('Aprovada');
    expect(byCode.get('PAR-04')?.valor).toBe('2');
    expect(byCode.get('PAR-06')?.nome).toBe('Motivos aceitos para exceção à cotação');
    expect(byCode.get('PAR-07')?.valor).toContain('Dia 10 ao dia 5');
    expect(byCode.get('PAR-08')?.valor).toBe('Papelaria,Limpeza,Suprimentos Gerais,EPIs');
    expect(byCode.get('PAR-09')?.nome).toBe('Base de cálculo da economia');
    expect(byCode.get('PAR-10')?.valor).toBe('Sacarias,Papelaria,EPIs');
    expect(byCode.get('PAR-11')?.nome).toContain('Aprovação após a cotação');
    expect(byCode.get('PAR-16')?.valor).toBe('2% ou R$ 50,00');
    expect(byCode.get('PAR-16')?.status_validacao).toBe('Pendente');
    expect(byCode.get('PAR-20')?.status_validacao).toBe('Pendente');
    expect(byCode.get('PAR-21')?.status_validacao).toBe('Pendente');
    expect(byCode.get('PAR-22')?.valor).toBe('60 e 30 dias');
    expect(byCode.get('PAR-22')?.status_validacao).toBe('Pendente');
    expect(byCode.get('PAR-27')?.nome).toBe('Meta de compras urgentes');
  });

  it('mergeParametrosComPadroes preserva integralmente significado e valores vindos do Turso', () => {
    const fromDb: SuprimentoParametro[] = [
      {
        codigo: 'PAR-01',
        grupo: 'Alçadas',
        nome: 'Alçada Customizada Diretoria',
        valor: '15000',
        tipo_dado: 'moeda',
        status_validacao: 'Aprovada',
        descricao: 'Regra customizada salva no Turso'
      },
      {
        codigo: 'PAR-10',
        grupo: '',
        nome: 'Locais de Estoque Homologados',
        valor: 'Sacarias,Papelaria,EPIs',
        tipo_dado: '',
        status_validacao: '',
        descricao: ''
      }
    ];

    const merged = mergeParametrosComPadroes(fromDb);
    expect(merged).toHaveLength(27);

    const par01 = merged.find(p => p.codigo === 'PAR-01');
    expect(par01?.nome).toBe('Alçada Customizada Diretoria');
    expect(par01?.valor).toBe('15000');
    expect(par01?.descricao).toBe('Regra customizada salva no Turso');

    const par10 = merged.find(p => p.codigo === 'PAR-10');
    expect(par10?.nome).toBe('Locais de Estoque Homologados');
    expect(par10?.grupo).toBe('Estoque');
    expect(par10?.tipo_dado).toBe('lista');
    expect(par10?.status_validacao).toBe('Aprovada');
  });

  it('valida os 15 status oficiais da máquina de estados e normaliza legados', () => {
    expect(COMPRAS_WORKFLOW_STATUS_LIST).toEqual([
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
    ]);

    expect(isValidComprasStatus('AOR')).toBe(true);
    expect(isValidComprasStatus('REP/CAN')).toBe(true);
    expect(isValidComprasStatus('INVALIDO')).toBe(false);

    expect(normalizeComprasStatus('AGUARDANDO_PRE_APROVACAO')).toBe('AOR');
    expect(normalizeComprasStatus('EM_COTACAO')).toBe('EMC');
    expect(normalizeComprasStatus('AGUARDANDO_APROVACAO_COMPRA')).toBe('APC');
    expect(normalizeComprasStatus('APROVADA')).toBe('PED');
    expect(normalizeComprasStatus('ATENDIDA_ALMOX')).toBe('CON');
    expect(normalizeComprasStatus('REPROVADA')).toBe('REP/CAN');
  });

  it('calcula conversão para unidade base, custo total de aquisição e economia contra média (C5–C7)', () => {
    const p1 = calcularPropostaCotacao({
      fornecedorId: 'f1',
      fornecedorNome: 'Fornecedor A',
      valorItens: 180,
      frete: 15,
      impostos: 5,
      quantidadeCompra: 2,
      fatorConversao: 10,
      unidadeBase: 'UN',
      prazoEntregaDias: 4,
      condicaoPagamento: '28 DDL'
    });
    expect(p1.custoTotalAquisicao).toBe(200);
    expect(p1.custoUnitarioBase).toBe(10);

    const p2 = calcularPropostaCotacao({
      fornecedorId: 'f2',
      fornecedorNome: 'Fornecedor B',
      valorItens: 260,
      frete: 40,
      impostos: 0,
      quantidadeCompra: 2,
      fatorConversao: 10,
      unidadeBase: 'UN',
      prazoEntregaDias: 5,
      condicaoPagamento: '21 DDL'
    });

    const econ = calcularEconomiaContraMedia([p1, p2]);
    expect(econ.mediaValor).toBe(250);
    expect(econ.menorValor).toBe(200);
    expect(econ.economiaValor).toBe(50);
    expect(econ.economiaPct).toBe(20);
  });

  it('bloqueia envio abaixo do mínimo de cotações sem justificativa de exceção (PAR-04)', () => {
    expect(validarMinimoCotacoes(1, 2, '').valido).toBe(false);
    expect(validarMinimoCotacoes(1, 2, 'Fornecedor exclusivo').valido).toBe(true);
    expect(validarMinimoCotacoes(2, 2, '').valido).toBe(true);
  });

  it('permite edição de PC apenas para baixo, sinaliza atraso e gera link Outlook Web (C8–C9)', () => {
    const pc = {
      id: 'pc-1',
      numero: 'PC-2026-0001',
      cotId: 'cot-1',
      rqId: 'rq-1',
      fornecedorNome: 'Fornecedor X',
      fornecedorEmail: 'vendas@fornecedorx.com.br',
      valorTotal: 1000,
      dataPrevistaEntrega: '2026-12-01',
      status: 'AEN' as const,
      criadoEm: '2026-11-20T10:00:00Z'
    };

    expect(validarEdicaoPcParaBaixo(pc, 1200).valido).toBe(false);
    expect(validarEdicaoPcParaBaixo(pc, 850).valido).toBe(true);
    expect(isPedidoAtrasado(pc, '2026-12-22')).toBe(true);

    const emailOffice = buildPedidoCompraEmail(pc, 'office');
    expect(emailOffice.outlookWebUrl.startsWith('https://outlook.office.com/mail/deeplink/compose?')).toBe(true);
    expect(emailOffice.mailtoHref.startsWith('mailto:')).toBe(true);

    const emailLive = buildPedidoCompraEmail(pc, 'live');
    expect(emailLive.outlookWebUrl.startsWith('https://outlook.live.com/mail/0/deeplink/compose?')).toBe(true);
  });

  it('executa Recebimento em 2 Etapas (C10) com tolerância PAR-16, EPA, PRG, REC e entrega ao fiscal (CON)', () => {
    const tolOk = avaliarToleranciaNfPar16(1000, 1015, DEFAULT_SUPRIMENTOS_PARAMETROS);
    expect(tolOk.dentroTolerancia).toBe(true);

    const tolFora = avaliarToleranciaNfPar16(1000, 1100, DEFAULT_SUPRIMENTOS_PARAMETROS);
    expect(tolFora.dentroTolerancia).toBe(false);

    const pc: PedidoCompra = {
      id: 'pc-c10',
      numero: 'PC-2026-0010',
      cotId: 'cot-10',
      rqId: 'rq-10',
      fornecedorNome: 'Fornecedor Alpha',
      valorTotal: 1000,
      itens: [
        { codigo: 'PAP-0001', descricao: 'Papel A4', unidade: 'CX', quantidade: 10, valorUnitario: 100, valorTotal: 1000 }
      ],
      status: 'PED',
      criadoEm: '2026-12-20T10:00:00Z'
    };

    const baseState: ComprasLocalMvpState = {
      requisicoes: [],
      cotacoes: [],
      pedidos: [pc],
      recebimentos: [],
      aceitesServico: [],
      requisicoesMaterial: [],
      movimentacoes: [],
      saldos: [],
      isDevSeeded: false,
      updatedAt: '2026-12-20T10:00:00Z'
    };

    const { nextState: st1, created: chegadaOk } = registrarChegadaPortariaLocal(
      { pc, nfNumero: 'NF-100', nfValor: 1010, volumes: 2, usuarioNome: 'Portaria' },
      baseState
    );
    expect(chegadaOk.status).toBe('AGUARDANDO_CONFERENCIA');

    // Saldo menor -> EPA
    const { nextState: stEpa, novoStatus: statusEpa } = registrarConferenciaRecebimentoLocal(
      {
        recebimentoId: chegadaOk.id,
        itensConferidos: [{ codigo: 'PAP-0001', descricao: 'Papel A4', unidade: 'CX', qtdPedida: 10, qtdRecebida: 6, valorUnitario: 100 }],
        usuarioNome: 'Conferente'
      },
      st1,
      DEFAULT_SUPRIMENTOS_PARAMETROS
    );
    expect(statusEpa).toBe('EPA');
    expect(stEpa.pedidos[0].status).toBe('EPA');

    // Conferência total dentro da tolerância -> REC -> entrega fiscal -> CON
    const { nextState: stRec, novoStatus: statusRec } = registrarConferenciaRecebimentoLocal(
      {
        recebimentoId: chegadaOk.id,
        itensConferidos: [{ codigo: 'PAP-0001', descricao: 'Papel A4', unidade: 'CX', qtdPedida: 10, qtdRecebida: 10, valorUnitario: 100 }],
        usuarioNome: 'Conferente'
      },
      stEpa,
      DEFAULT_SUPRIMENTOS_PARAMETROS
    );
    expect(statusRec).toBe('REC');

    const { nextState: stCon, updated: recCon } = marcarEntregaFiscalLocal(chegadaOk.id, 'Almoxarife', stRec);
    expect(recCon?.status).toBe('CON');
    expect(stCon.pedidos[0].status).toBe('CON');

    // Chegada fora da tolerância PAR-16 -> PRG
    const { nextState: stFora, created: chegadaFora } = registrarChegadaPortariaLocal(
      { pc, nfNumero: 'NF-101', nfValor: 1200, volumes: 1, usuarioNome: 'Portaria' },
      baseState
    );
    const { novoStatus: statusPrg } = registrarConferenciaRecebimentoLocal(
      {
        recebimentoId: chegadaFora.id,
        itensConferidos: [{ codigo: 'PAP-0001', descricao: 'Papel A4', unidade: 'CX', qtdPedida: 10, qtdRecebida: 10, valorUnitario: 100 }],
        motivoDivergencia: 'Valor NF acima de PAR-16',
        usuarioNome: 'Conferente'
      },
      stFora,
      DEFAULT_SUPRIMENTOS_PARAMETROS
    );
    expect(statusPrg).toBe('PRG');
  });

  it('executa Aceite de Serviço (C11) com Execução Total (CON), Parcial (EPA) e Recusa (PRG)', () => {
    const pcSrv: PedidoCompra = {
      id: 'pc-srv-1',
      numero: 'PC-2026-0020',
      cotId: 'cot-20',
      rqId: 'rq-20',
      fornecedorNome: 'Prestadora Beta',
      valorTotal: 2500,
      status: 'PED',
      criadoEm: '2026-12-20T10:00:00Z'
    };

    const baseState: ComprasLocalMvpState = {
      requisicoes: [],
      cotacoes: [],
      pedidos: [pcSrv],
      recebimentos: [],
      aceitesServico: [],
      requisicoesMaterial: [],
      movimentacoes: [],
      saldos: [],
      isDevSeeded: false,
      updatedAt: '2026-12-20T10:00:00Z'
    };

    const { nextState: stRecusa, created: recusa } = registrarAceiteServicoLocal(
      { pc: pcSrv, tipoExecucao: 'RECUSA', nota: 1, comentario: 'Serviço incompleto', usuarioNome: 'Solicitante' },
      baseState
    );
    expect(recusa.status).toBe('PRG');
    expect(stRecusa.pedidos[0].status).toBe('PRG');

    const { nextState: stParcial, created: parcial } = registrarAceiteServicoLocal(
      { pc: pcSrv, tipoExecucao: 'PARCIAL', nota: 3, comentario: 'Faltou acabamento', usuarioNome: 'Solicitante' },
      stRecusa
    );
    expect(parcial.status).toBe('EPA');

    const { nextState: stTotal, created: total } = registrarAceiteServicoLocal(
      { pc: pcSrv, tipoExecucao: 'TOTAL', nota: 5, comentario: 'Execução conforme escopo', usuarioNome: 'Solicitante' },
      stParcial
    );
    expect(total.status).toBe('CON');
    expect(stTotal.pedidos[0].status).toBe('CON');
  });

  it('executa entrada pós-conferência (A3), retirada com bloqueio/PAR-14 (A4), transferência (A5) e reposição (A7)', () => {
    expect(calcularCustoMedioPonderado(10, 20, 10, 30)).toBe(25);

    const pc: PedidoCompra = {
      id: 'pc-a3',
      numero: 'PC-2026-0030',
      cotId: 'cot-30',
      rqId: 'rq-30',
      fornecedorNome: 'Papelaria Central',
      valorTotal: 500,
      itens: [
        { codigo: 'PAP-0001', descricao: 'Papel A4', unidade: 'CX', quantidade: 10, valorUnitario: 50, valorTotal: 500 }
      ],
      status: 'PED',
      criadoEm: '2026-12-20T10:00:00Z'
    };

    const baseState: ComprasLocalMvpState = {
      requisicoes: [],
      cotacoes: [],
      pedidos: [pc],
      recebimentos: [],
      aceitesServico: [],
      historicoPrecos: [],
      requisicoesMaterial: [],
      movimentacoes: [],
      saldos: [
        {
          materialId: 'mat-1',
          codigoMaterial: 'PAP-0001',
          descricaoMaterial: 'Papel A4',
          unidade: 'CX',
          local: 'Papelaria',
          saldoFisico: 10,
          saldoReservado: 0,
          custoMedio: 30,
          estoqueMinimo: 15,
          critico: false
        }
      ],
      isDevSeeded: false,
      updatedAt: '2026-12-20T10:00:00Z'
    };

    // A3: Entrada automática pós-conferência em C10
    const { nextState: stCh, created: chegada } = registrarChegadaPortariaLocal(
      { pc, nfNumero: 'NF-300', nfValor: 500, volumes: 2, usuarioNome: 'Portaria' },
      baseState
    );
    const { nextState: stEnt } = registrarConferenciaRecebimentoLocal(
      {
        recebimentoId: chegada.id,
        itensConferidos: [{ codigo: 'PAP-0001', descricao: 'Papel A4', unidade: 'CX', qtdPedida: 10, qtdRecebida: 10, valorUnitario: 50 }],
        usuarioNome: 'Conferente'
      },
      stCh,
      DEFAULT_SUPRIMENTOS_PARAMETROS
    );
    expect(stEnt.saldos[0].saldoFisico).toBe(20);
    expect(stEnt.saldos[0].custoMedio).toBe(40);
    expect(stEnt.historicoPrecos?.length).toBe(1);

    // Idempotência: reexecutar conferência no mesmo recebimento não duplica entrada no estoque
    const { nextState: stDup } = registrarConferenciaRecebimentoLocal(
      {
        recebimentoId: chegada.id,
        itensConferidos: [{ codigo: 'PAP-0001', descricao: 'Papel A4', unidade: 'CX', qtdPedida: 10, qtdRecebida: 10, valorUnitario: 50 }],
        usuarioNome: 'Conferente'
      },
      stEnt,
      DEFAULT_SUPRIMENTOS_PARAMETROS
    );
    expect(stDup.saldos[0].saldoFisico).toBe(20);
    expect(stDup.movimentacoes.filter(m => m.tipo === 'ENTRADA').length).toBe(1);

    // A4: Bloqueia saldo negativo
    const rmFail = criarRequisicaoMaterialLocal(
      {
        localEstoque: 'Papelaria',
        solicitanteNome: 'João',
        departamento: 'Administração',
        centroCusto: 'CC-101',
        itens: [{ codigo: 'PAP-0001', descricao: 'Papel A4', unidade: 'CX', quantidade: 999 }]
      },
      stEnt,
      DEFAULT_SUPRIMENTOS_PARAMETROS
    );
    expect(rmFail.ok).toBe(false);

    // A4: Item crítico exige aprovação PAR-14 antes da baixa
    const rmCrit = criarRequisicaoMaterialLocal(
      {
        localEstoque: 'Papelaria',
        solicitanteNome: 'João',
        departamento: 'Administração',
        centroCusto: 'CC-101',
        itens: [{ codigo: 'PAP-0001', descricao: 'Papel A4', unidade: 'CX', quantidade: 5, critico: true }]
      },
      stEnt,
      DEFAULT_SUPRIMENTOS_PARAMETROS
    );
    expect(rmCrit.ok).toBe(true);
    expect(rmCrit.created?.status).toBe('AGUARDANDO_APROVACAO');

    const semAprovar = entregarRequisicaoMaterialLocal(rmCrit.created!.id, 'Almoxarife', rmCrit.nextState);
    expect(semAprovar.ok).toBe(false);

    const { nextState: stAprov } = aprovarRequisicaoMaterialLocal(rmCrit.created!.id, 'Gestor', rmCrit.nextState);
    const entregue = entregarRequisicaoMaterialLocal(rmCrit.created!.id, 'Almoxarife', stAprov);
    expect(entregue.ok).toBe(true);
    expect(entregue.nextState.saldos[0].saldoFisico).toBe(15);
    expect(entregue.nextState.saldos[0].saldoReservado).toBe(0);

    // A5: Transferência Papelaria -> EPIs
    const trf = transferirEstoqueEntreLocaisLocal(
      {
        codigoMaterial: 'PAP-0001',
        localOrigem: 'Papelaria',
        localDestino: 'EPIs',
        quantidade: 5,
        usuarioNome: 'Almoxarife'
      },
      entregue.nextState
    );
    expect(trf.ok).toBe(true);
    expect(trf.nextState.saldos.find(s => s.local === 'Papelaria')?.saldoFisico).toBe(10);
    expect(trf.nextState.saldos.find(s => s.local === 'EPIs')?.saldoFisico).toBe(5);

    // A7: Reposição (Papelaria ficou com 10 <= mínimo 15)
    const sugestoes = listarSugestoesReposicaoA7(trf.nextState.saldos);
    expect(sugestoes.some(s => s.codigoMaterial === 'PAP-0001' && s.local === 'Papelaria')).toBe(true);
  });

  it('controla Contratos Recorrentes (C12) com alertas de 60 e 30 dias (PAR-22) e conferência mensal NF', () => {
    expect(avaliarAlertaContratoPar22('2027-02-20', DEFAULT_SUPRIMENTOS_PARAMETROS, '2026-12-28').nivel).toBe('ALERTA_60');
    expect(avaliarAlertaContratoPar22('2027-01-15', DEFAULT_SUPRIMENTOS_PARAMETROS, '2026-12-28').nivel).toBe('CRITICO_30');
    expect(avaliarAlertaContratoPar22('2026-12-20', DEFAULT_SUPRIMENTOS_PARAMETROS, '2026-12-28').nivel).toBe('VENCIDO');

    const baseState: ComprasLocalMvpState = {
      requisicoes: [],
      cotacoes: [],
      pedidos: [],
      contratos: [],
      requisicoesMaterial: [],
      movimentacoes: [],
      saldos: [],
      isDevSeeded: false,
      updatedAt: '2026-12-28T10:00:00Z'
    };

    const { nextState: stCtr, created } = criarContratoRecorrenteLocal(
      {
        fornecedorNome: 'Tech Manutenção Ltda',
        objeto: 'Manutenção preventiva de empilhadeiras',
        valorMensal: 3000,
        dataInicio: '2026-01-01',
        dataFim: '2027-01-15',
        indiceReajuste: 'IPCA',
        responsavel: 'Otávio',
        departamento: 'Armazém',
        centroCusto: 'CC-204'
      },
      baseState
    );
    expect(created.numero).toMatch(/^CTR-2026-/);

    const checkOk = registrarConferenciaMensalContratoLocal(
      {
        contratoId: created.id,
        competencia: '2026-12',
        nfNumero: 'NF-9001',
        valorNf: 3030,
        conferidoPor: 'Controladoria'
      },
      stCtr,
      DEFAULT_SUPRIMENTOS_PARAMETROS
    );
    expect(checkOk.dentroTolerancia).toBe(true);
    expect(checkOk.updated?.conferenciasMensais.length).toBe(1);

    const checkFora = registrarConferenciaMensalContratoLocal(
      {
        contratoId: created.id,
        competencia: '2027-01',
        nfNumero: 'NF-9002',
        valorNf: 3400,
        conferidoPor: 'Controladoria'
      },
      checkOk.nextState,
      DEFAULT_SUPRIMENTOS_PARAMETROS
    );
    expect(checkFora.dentroTolerancia).toBe(false);
  });

  it('consolida E8 (último preço e consumo), E9 (relatórios fiscal/financeiro) e E10 (importador Trello anti-duplicidade)', () => {
    const ult = getUltimoPrecoPago(
      [
        {
          id: 'p1',
          codigoMaterial: 'PAP-0001',
          descricaoMaterial: 'Papel A4',
          unidadeBase: 'CX',
          fornecedorNome: 'Papelaria A',
          valorUnitario: 42,
          custoTotal: 420,
          pcNumero: 'PC-2026-0001',
          documentoRef: 'PC-2026-0001',
          registradoEm: '2026-12-10T10:00:00Z'
        },
        {
          id: 'p2',
          codigoMaterial: 'PAP-0001',
          descricaoMaterial: 'Papel A4',
          unidadeBase: 'CX',
          fornecedorNome: 'Papelaria B',
          valorUnitario: 45,
          custoTotal: 450,
          pcNumero: 'PC-2026-0002',
          documentoRef: 'PC-2026-0002',
          registradoEm: '2026-12-20T10:00:00Z'
        }
      ],
      'PAP-0001'
    );
    expect(ult?.valorUnitario).toBe(45);
    expect(ult?.fornecedorNome).toBe('Papelaria B');

    const consumo = buildConsumoPorDepartamento(
      [
        {
          id: 'm1',
          materialId: 'mat-1',
          codigoMaterial: 'PAP-0001',
          localEstoque: 'Papelaria',
          tipo: 'SAIDA',
          quantidade: 4,
          custoUnitario: 45,
          centroCusto: 'CC-101',
          documentoRef: 'RM-2026-0001',
          usuarioNome: 'Almoxarife',
          criadoEm: '2026-12-21T10:00:00Z'
        }
      ],
      [
        {
          id: 'rm-1',
          numero: 'RM-2026-0001',
          localEstoque: 'Papelaria',
          solicitanteNome: 'Ana',
          departamento: 'Administrativo',
          centroCusto: 'CC-101',
          itens: [{ codigo: 'PAP-0001', descricao: 'Papel A4', unidade: 'CX', quantidade: 4 }],
          status: 'ENTREGUE',
          criadoEm: '2026-12-21T09:00:00Z'
        }
      ]
    );
    expect(consumo[0].custoTotal).toBe(180);
    expect(consumo[0].departamento).toBe('Administrativo');

    const fiscal = buildRelatorioFiscalRows([
      {
        id: 'rec-1',
        pcId: 'pc-1',
        pcNumero: 'PC-2026-0001',
        fornecedorNome: 'Papelaria B',
        nfNumero: 'NF-777',
        nfValor: 450,
        volumes: 2,
        status: 'CON',
        registradoPor: 'Portaria',
        registradoEm: '2026-12-20T10:00:00Z',
        conferidoEm: '2026-12-20T11:00:00Z',
        entregueFiscalEm: '2026-12-20T14:00:00Z'
      }
    ]);
    expect(fiscal.length).toBe(1);
    expect(fiscal[0].NF).toBe('NF-777');

    const fin = buildRelatorioFinanceiroRows(
      [
        {
          id: 'rec-1',
          pcId: 'pc-1',
          pcNumero: 'PC-2026-0001',
          fornecedorNome: 'Papelaria B',
          nfNumero: 'NF-777',
          nfValor: 450,
          volumes: 2,
          status: 'REC',
          registradoPor: 'Portaria',
          registradoEm: '2026-12-01T10:00:00Z',
          conferidoEm: '2026-12-01T11:00:00Z'
        }
      ],
      [{ id: 'pc-1', numero: 'PC-2026-0001', cotId: 'cot-1', rqId: 'rq-1', fornecedorNome: 'Papelaria B', valorTotal: 450, status: 'REC', criadoEm: '2026-11-28T10:00:00Z' }],
      [{ id: 'cot-1', numero: 'COT-1', rqId: 'rq-1', rqNumero: 'RQ-1', departamento: 'Adm', centroCusto: 'CC-101', solicitanteNome: 'Ana', propostas: [{ fornecedorId: 'f1', fornecedorNome: 'Papelaria B', valorTotal: 450, prazoEntregaDias: 2, condicaoPagamento: '30 dias', selecionado: true }], valorTotalCotado: 450, fornecedorVencedorNome: 'Papelaria B', status: 'PED', criadoEm: '2026-11-28T10:00:00Z', atualizadoEm: '2026-11-28T10:00:00Z' }]
    );
    expect(fin[0].Vencimento_Previsto).toBe('31/12/2026');

    const baseState: ComprasLocalMvpState = {
      requisicoes: [
        {
          id: 'rq-existing',
          numero: 'RQ-2026-0001',
          codigoExterno: 'TR-100',
          solicitanteId: 'u1',
          solicitanteNome: 'Ana',
          solicitanteUsername: 'ana',
          departamento: 'Adm',
          centroCusto: 'CC-101',
          urgencia: 'NORMAL',
          justificativa: 'Existente',
          status: 'EMC',
          itens: [],
          valorTotalEstimado: 0,
          exigePreAprovacao: false,
          historicoAprovacoes: [],
          criadoEm: '2026-12-01T10:00:00Z',
          atualizadoEm: '2026-12-01T10:00:00Z'
        }
      ],
      cotacoes: [],
      pedidos: [],
      requisicoesMaterial: [],
      movimentacoes: [],
      saldos: [],
      isDevSeeded: false,
      updatedAt: '2026-12-28T10:00:00Z'
    };

    const preview = parseTrelloImportInput('TR-100,Duplicado,Adm,EMC,Papelaria\nTR-101,Novo Card,Armazém,AOR,Urgente', baseState.requisicoes);
    expect(preview[0].duplicado).toBe(true);
    expect(preview[1].duplicado).toBe(false);

    const { importadas } = aplicarImportacaoTrelloLocal(preview, baseState, 'Admin', 'admin');
    expect(importadas.length).toBe(1);
    expect(importadas[0].codigoExterno).toBe('TR-101');
  });

  it('valida RBAC por perfil (preservando developments) e regressão E2E completa RQ -> COT -> PC -> C10 -> A3/A4/A5/A7 -> C12 -> E8/E10', () => {
    expect(resolvePerfilCompras({ username: 'developments', role: 'user' })).toBe('MASTER');
    expect(resolvePerfilCompras({ isMaster: true, role: 'user' })).toBe('MASTER');
    expect(resolvePerfilCompras({ cargo: 'Portaria' })).toBe('PORTARIA');
    expect(resolvePerfilCompras({ cargo: 'Almoxarife' })).toBe('ALMOXARIFE');
    expect(resolvePerfilCompras({ cargo: 'Fiscal' })).toBe('FISCAL');
    expect(resolvePerfilCompras({ cargo: 'Compradora' })).toBe('COMPRADORA');

    expect(canAccessComprasTab('MASTER', 'parametros')).toBe(true);
    expect(canAccessComprasTab('PORTARIA', 'c10_recebimento')).toBe(true);
    expect(canAccessComprasTab('PORTARIA', 'parametros')).toBe(false);
    expect(canAccessComprasTab('SOLICITANTE', 'c1_nova')).toBe(true);

    const initialState: ComprasLocalMvpState = {
      requisicoes: [],
      cotacoes: [],
      pedidos: [],
      recebimentos: [],
      aceitesServico: [],
      historicoPrecos: [],
      contratos: [],
      requisicoesMaterial: [],
      movimentacoes: [],
      saldos: [
        {
          materialId: 'mat-e2e',
          codigoMaterial: 'PAP-0010',
          descricaoMaterial: 'Bobina Térmica',
          unidade: 'UN',
          local: 'Papelaria',
          saldoFisico: 2,
          saldoReservado: 0,
          custoMedio: 20,
          estoqueMinimo: 10
        }
      ],
      isDevSeeded: false,
      updatedAt: '2026-12-28T10:00:00Z'
    };

    // 1. RQ acima de PAR-01 (10000) -> AOR
    const { nextState: s1, created: rq } = criarRequisicaoCompraLocal(
      {
        solicitanteId: 'u1',
        solicitanteNome: 'Solicitante Teste',
        solicitanteUsername: 'solicitante',
        departamento: 'Armazém',
        centroCusto: 'CC-204',
        urgencia: 'NORMAL',
        justificativa: 'Compra E2E acima de PAR-01',
        itens: [
          {
            id: 'it-1',
            materialId: 'mat-e2e',
            codigo: 'PAP-0010',
            descricao: 'Bobina Térmica',
            unidade: 'UN',
            quantidade: 10,
            valorEstimadoUnitario: 1200,
            reservaAplicada: 0,
            atenderPorEstoque: false
          }
        ]
      },
      initialState,
      DEFAULT_SUPRIMENTOS_PARAMETROS
    );
    expect(normalizeComprasStatus(rq.status)).toBe('AOR');

    // 2. Pré-aprovação (AOR -> EMC) + Cotação Unificada -> Propostas -> APC -> Aprovada (PED)
    const s2 = decidirAprovacaoLocal(
      { tipoFila: 'PRE_APROVACAO', rqId: rq.id, decisao: 'APROVADA', comentario: 'OK', autorNome: 'Jessica', autorUsername: 'jessica' },
      s1
    );
    const { nextState: s3, created: cot } = gerarCotacaoUnificadaLocal([rq], s2);
    const prop1 = calcularPropostaCotacao({
      fornecedorId: 'f1',
      fornecedorNome: 'Fornecedor E2E',
      valorItens: 11000,
      prazoEntregaDias: 3,
      condicaoPagamento: '30 dias',
      selecionado: true
    });
    const prop2 = calcularPropostaCotacao({
      fornecedorId: 'f2',
      fornecedorNome: 'Fornecedor B',
      valorItens: 13000,
      prazoEntregaDias: 5,
      condicaoPagamento: '30 dias'
    });
    let s4 = adicionarPropostaCotacaoLocal(cot.id, prop1, s3);
    s4 = adicionarPropostaCotacaoLocal(cot.id, prop2, s4);
    const s5 = enviarCotacaoParaAprovacaoLocal(cot.id, undefined, s4);
    expect(s5.cotacoes[0].status).toBe('APC');

    const s6 = decidirAprovacaoLocal(
      { tipoFila: 'COMPRA_COTADA', rqId: rq.id, cotId: cot.id, decisao: 'APROVADA', comentario: 'Compra aprovada', autorNome: 'Otávio', autorUsername: 'otavio' },
      s5
    );
    const cotAprovada = s6.cotacoes[0];
    const { nextState: s7, created: pc } = emitirPedidoCompraLocal(cotAprovada, '2027-01-10', 'Entrega E2E', s6);
    expect(pc.status).toBe('PED');

    // 3. C10 Portaria -> Conferência dentro de PAR-16 -> A3 entrada + E8 preço -> Entrega Fiscal (CON)
    const { nextState: s8, created: chegada } = registrarChegadaPortariaLocal(
      { pc, nfNumero: 'NF-E2E-1', nfValor: 11000, volumes: 1, usuarioNome: 'Portaria' },
      s7
    );
    const { nextState: s9, novoStatus } = registrarConferenciaRecebimentoLocal(
      {
        recebimentoId: chegada.id,
        itensConferidos: [{ codigo: 'PAP-0010', descricao: 'Bobina Térmica', unidade: 'UN', qtdPedida: 10, qtdRecebida: 10, valorUnitario: 1100 }],
        usuarioNome: 'Almoxarife'
      },
      s8,
      DEFAULT_SUPRIMENTOS_PARAMETROS
    );
    expect(novoStatus).toBe('REC');
    expect(s9.saldos[0].saldoFisico).toBe(12);
    expect(getUltimoPrecoPago(s9.historicoPrecos, 'PAP-0010')?.valorUnitario).toBe(1100);

    const { nextState: s10 } = marcarEntregaFiscalLocal(chegada.id, 'Fiscal', s9);
    expect(s10.pedidos[0].status).toBe('CON');

    // 4. A4 Retirada RM -> A5 Transferência -> A7 Reposição
    const rmRes = criarRequisicaoMaterialLocal(
      {
        localEstoque: 'Papelaria',
        solicitanteNome: 'Solicitante',
        departamento: 'Armazém',
        centroCusto: 'CC-204',
        itens: [{ materialId: 'mat-e2e', codigo: 'PAP-0010', descricao: 'Bobina Térmica', unidade: 'UN', quantidade: 4 }]
      },
      s10,
      DEFAULT_SUPRIMENTOS_PARAMETROS
    );
    expect(rmRes.ok).toBe(true);
    const entRes = entregarRequisicaoMaterialLocal(rmRes.created!.id, 'Almoxarife', rmRes.nextState);
    expect(entRes.ok).toBe(true);
    expect(entRes.nextState.saldos[0].saldoFisico).toBe(8);
    expect(listarSugestoesReposicaoA7(entRes.nextState.saldos).length).toBeGreaterThan(0);

    // R4: Bloqueia autoaprovação e R6: exige comentário ao devolver/reprovar
    expect(() =>
      decidirAprovacaoLocal(
        {
          tipoFila: 'PRE_APROVACAO',
          rqId: rq.id,
          decisao: 'APROVADA',
          comentario: 'Auto',
          autorNome: 'Solicitante Teste',
          autorUsername: 'solicitante'
        },
        s1
      )
    ).toThrow(/R4/);

    expect(() =>
      decidirAprovacaoLocal(
        {
          tipoFila: 'PRE_APROVACAO',
          rqId: rq.id,
          decisao: 'DEVOLVIDA',
          comentario: '',
          autorNome: 'Jessica',
          autorUsername: 'jessica'
        },
        s1
      )
    ).toThrow(/R6/);

    // R15: Selecionar vencedor acima do menor custo exige justificativa
    const propCaro = calcularPropostaCotacao({
      fornecedorId: 'f-caro',
      fornecedorNome: 'Fornecedor Caro',
      valorItens: 1500,
      prazoEntregaDias: 2,
      condicaoPagamento: '30 dias'
    });
    const propBarato = calcularPropostaCotacao({
      fornecedorId: 'f-barato',
      fornecedorNome: 'Fornecedor Barato',
      valorItens: 1000,
      prazoEntregaDias: 5,
      condicaoPagamento: '30 dias',
      selecionado: true
    });
    expect(validarJustificativaVencedorR15([propCaro, propBarato], 'f-caro', '').valido).toBe(false);
    expect(validarJustificativaVencedorR15([propCaro, propBarato], 'f-caro', 'Entrega imediata').valido).toBe(true);

    // I2 / PAR-24: Detecção de 3 altas seguidas
    const serieI2 = buildSerieVariacaoPrecosI2(
      [
        { id: '1', codigoMaterial: 'PAP-0001', descricaoMaterial: 'Papel', fornecedorNome: 'A', valorUnitario: 10, custoTotal: 100, documentoRef: 'PC-1', registradoEm: '2026-10-01T10:00:00Z' },
        { id: '2', codigoMaterial: 'PAP-0001', descricaoMaterial: 'Papel', fornecedorNome: 'A', valorUnitario: 12, custoTotal: 120, documentoRef: 'PC-2', registradoEm: '2026-11-01T10:00:00Z' },
        { id: '3', codigoMaterial: 'PAP-0001', descricaoMaterial: 'Papel', fornecedorNome: 'A', valorUnitario: 15, custoTotal: 150, documentoRef: 'PC-3', registradoEm: '2026-12-01T10:00:00Z' },
        { id: '4', codigoMaterial: 'PAP-0001', descricaoMaterial: 'Papel', fornecedorNome: 'A', valorUnitario: 18, custoTotal: 180, documentoRef: 'PC-4', registradoEm: '2026-12-20T10:00:00Z' }
      ],
      'PAP-0001',
      DEFAULT_SUPRIMENTOS_PARAMETROS
    );
    expect(serieI2.altaRecorrente).toBe(true);
    expect(serieI2.altasSeguidas).toBe(3);
    expect(serieI2.variacaoUltimaPct).toBe(20);
  });
});

// tests/ncAc2Regression.test.ts
// Testes de Regressão e Validação das Funções Reais do Módulo NC/AC 2 Integrada do CAPRI NEXUS

import { 
  getExigenciasCriticidade, 
  validarEncerramentoNc, 
  getLocalDateStr, 
  formatLocalDateBr,
  calcularProximaEntrega,
  encontrarOcorrenciasSemelhantesComMotivo,
  syncNcAc2ToFirestore,
  getPendingSyncRecordIds
} from '../src/services/ncAc2Data';
import { 
  NcAc2Record, 
  NCAC2_SETORES_HOMOLOGADOS 
} from '../src/types/ncAc2Types';

async function runTests() {
  console.log('--- INICIANDO TESTES DE REGRESSÃO: NC/AC 2 INTEGRADA ---');
  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string) {
    if (condition) {
      console.log(`[PASS] ${testName}`);
      passed++;
    } else {
      console.error(`[FAIL] ${testName}`);
      failed++;
    }
  }

  // 1. TESTE DE REGRAS POR CRITICIDADE (SGQ)
  const exBaixa = getExigenciasCriticidade('Baixa');
  assert(!exBaixa.requerAprovacaoFormal, 'Criticidade Baixa NÃO exige aprovação formal');
  assert(!exBaixa.requerIshikawa, 'Criticidade Baixa NÃO exige Ishikawa');
  assert(!exBaixa.requerFmea, 'Criticidade Baixa NÃO exige FMEA');

  const exMedia = getExigenciasCriticidade('Média');
  assert(!exMedia.requerAprovacaoFormal, 'Criticidade Média NÃO exige aprovação formal');
  assert(exMedia.requerEficaciaFormal, 'Criticidade Média exige eficácia');

  const exCritica = getExigenciasCriticidade('Crítica');
  assert(exCritica.requerAprovacaoFormal, 'Criticidade Crítica EXIGE aprovação formal da qualidade');
  assert(exCritica.requerFmea, 'Criticidade Crítica EXIGE Matriz FMEA');
  assert(exCritica.requerIshikawa, 'Criticidade Crítica EXIGE Ishikawa 6M');

  // 2. TESTE DE BLOQUEIO DE ENCERRAMENTO COM CRITÉRIOS PENDENTES
  const ncTestePendente: NcAc2Record = {
    id: 'test-nc-001',
    numRegistro: 'NC/AC-2026-999',
    tipo: 'NC',
    dataAbertura: getLocalDateStr(),
    emitente: 'Auditor SGQ',
    departamento: 'Qualidade',
    origem: 'Interno',
    gravidade: 'Crítica',
    descricaoDesvio: 'Desvio grave simulado para teste de bloqueio',
    acaoImediataContencao: 'Contenção aplicada',
    ishikawa: {
      metodo: [], maquina: [], maoDeObra: [], material: [], medicao: [], meioAmbiente: [],
      causaRaizConclusiva: ''
    },
    fmea: [],
    planos5W2H: [
      {
        id: 'p1',
        what: 'Ação 1', why: 'Motivo', where: 'Local', whenStart: '2026-01-01', whenDeadline: '2026-01-10',
        who: 'Resp', how: 'Executar', howMuch: 0, priority: 'Alta', status: 'Em Andamento'
      }
    ],
    eficacia: { status: 'Pendente' },
    workflowStage: 'aberto',
    statusGeral: 'Aberto',
    criadoEm: new Date().toISOString()
  };

  const valPendente = validarEncerramentoNc(ncTestePendente);
  assert(!valPendente.podeEncerrar, 'NC Crítica com ações pendentes e sem causa NÃO pode encerrar');
  assert(valPendente.bloqueios.length >= 3, `Bloqueios detectados corretamente (${valPendente.bloqueios.length} bloqueios)`);

  // 3. TESTE DE ENCERRAMENTO REGULAR PARA NC MÉDIA SEM FORJAR APROVAÇÃO
  const ncMediaPronta: NcAc2Record = {
    ...ncTestePendente,
    id: 'test-nc-media-002',
    numRegistro: 'NC/AC-2026-006',
    gravidade: 'Média',
    planos5W2H: [
      {
        id: 'p1',
        what: 'Ação 1', why: 'Motivo', where: 'Local', whenStart: '2026-01-01', whenDeadline: '2026-10-30',
        who: 'Resp', how: 'Executar', howMuch: 0, priority: 'Média', status: 'Concluído',
        evidenciaConclusao: 'Evidência anexada com sucesso.'
      }
    ],
    eficacia: {
      status: 'Eficaz',
      parecer: 'Eficácia validada com êxito sem reincidência.',
      responsavel: 'Auditor SGQ'
    }
  };

  const valMedia = validarEncerramentoNc(ncMediaPronta);
  assert(valMedia.podeEncerrar, 'NC Média com ações concluídas e eficácia pode encerrar');

  // 4. TESTE DE DATA E FUSO HORÁRIO SEGURO
  const localDate = getLocalDateStr();
  assert(typeof localDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(localDate), `Formato de data local seguro: ${localDate}`);
  const formatada = formatLocalDateBr('2026-10-19');
  assert(formatada === '19/10/2026', `Formatação correta DD/MM/YYYY: ${formatada}`);

  // 5. TESTE DE CONSISTÊNCIA DE SETORES HOMOLOGADOS
  assert(NCAC2_SETORES_HOMOLOGADOS.length === 15, `Exatamente 15 setores homologados (${NCAC2_SETORES_HOMOLOGADOS.length})`);
  assert(NCAC2_SETORES_HOMOLOGADOS.includes('Produção'), 'Setores homologados contêm "Produção"');
  assert(NCAC2_SETORES_HOMOLOGADOS.includes('Rebenefício'), 'Setores homologados contêm "Rebenefício"');
  assert(!NCAC2_SETORES_HOMOLOGADOS.some(s => s.includes('&')), 'Nenhum setor homologado utiliza caractere comercial "&"');

  // 6. TESTE DE PRÓXIMA ENTREGA DINÂMICA
  const recAberta: NcAc2Record = { 
    ...ncTestePendente, 
    workflowStage: 'aberto', 
    status: 'ABERTA',
    planos5W2H: [],
    cincoPorques: undefined,
    ishikawa: undefined
  };
  const entregaEtapa1 = calcularProximaEntrega(recAberta);
  assert(entregaEtapa1.includes('Definir liderança responsável'), `Próxima entrega etapa 1: "${entregaEtapa1}"`);

  const recAtribuida: NcAc2Record = { 
    ...recAberta, 
    workflowStage: 'em_tratamento', 
    responsavelTratamento: 'Operador', 
    atribuicaoConfirmada: true,
    cincoPorques: { p1: '', causaRaizFinal: '' }
  };
  const entregaEtapa2 = calcularProximaEntrega(recAtribuida);
  assert(entregaEtapa2.includes('Investigar causas'), `Próxima entrega etapa 2: "${entregaEtapa2}"`);

  const recCausaDefinida: NcAc2Record = {
    ...recAtribuida,
    cincoPorques: { p1: 'p1', causaRaizFinal: 'Causa apurada' },
    planos5W2H: []
  };
  const entregaEtapa3 = calcularProximaEntrega(recCausaDefinida);
  assert(entregaEtapa3.includes('Elaborar plano de ação 5W2H'), `Próxima entrega etapa 3: "${entregaEtapa3}"`);

  const recAcoesEmAndamento: NcAc2Record = {
    ...recCausaDefinida,
    planos5W2H: [{ id: '1', what: 'Ação', why: '', where: '', whenStart: '', whenDeadline: '', who: '', how: '', howMuch: 0, priority: 'Média', status: 'Em Andamento' }]
  };
  const entregaEtapa4 = calcularProximaEntrega(recAcoesEmAndamento);
  assert(entregaEtapa4.includes('Executar e comprovar ações'), `Próxima entrega etapa 4: "${entregaEtapa4}"`);

  const recAcoesConcluidas: NcAc2Record = {
    ...recCausaDefinida,
    planos5W2H: [{ id: '1', what: 'Ação', why: '', where: '', whenStart: '', whenDeadline: '', who: '', how: '', howMuch: 0, priority: 'Média', status: 'Concluído', evidenciaConclusao: 'Evidência ok' }],
    eficacia: { status: 'Pendente' }
  };
  const entregaEtapa5 = calcularProximaEntrega(recAcoesConcluidas);
  assert(entregaEtapa5.includes('Verificar e atestar eficácia'), `Próxima entrega etapa 5: "${entregaEtapa5}"`);

  const recEncerrada: NcAc2Record = {
    ...recAcoesConcluidas,
    status: 'ENCERRADA',
    workflowStage: 'concluido'
  };
  const entregaEncerrada = calcularProximaEntrega(recEncerrada);
  assert(entregaEncerrada.includes('concluída e encerrada'), `Próxima entrega encerrada: "${entregaEncerrada}"`);

  // 7. TESTE DE STOPWORDS EM REINCIDÊNCIA (CASOS DE TESTE DISTINTOS NÃO SÃO FALSOS POSITIVOS)
  const casoAuditoria1: NcAc2Record = {
    ...ncTestePendente,
    id: 'aud-001',
    numRegistro: 'NC/AC-2026-017',
    titulo: 'TESTE AUDITORIA NCAC R4-01 — fluxo de teste',
    departamento: 'Qualidade'
  };
  const casoAuditoria2: NcAc2Record = {
    ...ncTestePendente,
    id: 'aud-002',
    numRegistro: 'NC/AC-2026-019',
    titulo: 'TESTE AUDITORIA NCAC R5-01 — fluxo completo interno',
    departamento: 'Rebenefício'
  };

  const semelhantesAudit = encontrarOcorrenciasSemelhantesComMotivo(
    casoAuditoria2.titulo || '',
    casoAuditoria2.departamento,
    undefined,
    casoAuditoria2.id,
    [casoAuditoria1, casoAuditoria2]
  );
  assert(semelhantesAudit.length === 0, 'Termos de auditoria/teste/fluxo NÃO geram reincidência falsa entre testes');

  // Teste com ocorrência técnica real idêntica (deve detectar similaridade)
  const casoTecnico1: NcAc2Record = {
    ...ncTestePendente,
    id: 'tec-001',
    numRegistro: 'NC/AC-2026-101',
    titulo: 'Vazamento contínuo de óleo hidráulico no redutor da esteira 02',
    departamento: 'Manutenção'
  };
  const casoTecnico2: NcAc2Record = {
    ...ncTestePendente,
    id: 'tec-002',
    numRegistro: 'NC/AC-2026-102',
    titulo: 'Vazamento contínuo de óleo hidráulico no redutor',
    departamento: 'Manutenção'
  };

  const semelhantesTecnicos = encontrarOcorrenciasSemelhantesComMotivo(
    casoTecnico2.titulo || '',
    casoTecnico2.departamento,
    undefined,
    casoTecnico2.id,
    [casoTecnico1]
  );
  assert(semelhantesTecnicos.length > 0, 'Ocorrência operacional técnica idêntica É detectada como semelhante');

  // 8. TESTE DE BLOQUEIO DE SALVAMENTO EM OCORRÊNCIAS ENCERRADAS (CAMADA DE DADOS)
  const tentativaMutacaoEncerrada: NcAc2Record = {
    ...recEncerrada,
    causaRaizFinal: 'TENTATIVA NÃO AUTORIZADA DE ALTERAÇÃO PÓS ENCERRAMENTO'
  };

  const syncResult = await syncNcAc2ToFirestore(tentativaMutacaoEncerrada);
  assert(!syncResult.success, 'syncNcAc2ToFirestore rejeita mutação em ocorrência ENCERRADA');
  assert(!syncResult.isRemoteConfirmed, 'Mutação em ocorrência encerrada NÃO tem confirmação remota');

  const pendingIds = getPendingSyncRecordIds();
  assert(!pendingIds.includes(tentativaMutacaoEncerrada.id), 'Ocorrência encerrada NÃO é enfileirada na fila de pendências locais');

  console.log(`\n--- RESULTADO: ${passed} PASSOU, ${failed} FALHOU ---`);
  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch(err => {
  console.error('Erro nos testes de regressão:', err);
  process.exit(1);
});

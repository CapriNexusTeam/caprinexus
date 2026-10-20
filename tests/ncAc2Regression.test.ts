// tests/ncAc2Regression.test.ts
// Testes de Regressão e Validação do Módulo NC/AC 2 Integrada do CAPRI NEXUS

import { 
  getExigenciasCriticidade, 
  validarEncerramentoNc, 
  getLocalDateStr, 
  formatLocalDateBr 
} from '../src/services/ncAc2Data';
import { NcAc2Record } from '../src/types/ncAc2Types';

function runTests() {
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

  console.log(`\n--- RESULTADO: ${passed} PASSOU, ${failed} FALHOU ---`);
  if (failed > 0) {
    process.exit(1);
  }
}

runTests();

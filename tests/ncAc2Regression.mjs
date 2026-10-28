// tests/ncAc2Regression.mjs
// Testes automatizados executando funções reais exportadas de src/services/ncAc2Data.ts e src/types/ncAc2Types.ts

import { 
  getExigenciasCriticidade, 
  validarEncerramentoNc, 
  getLocalDateStr, 
  formatLocalDateBr,
  calcularProximaEntrega,
  encontrarOcorrenciasSemelhantesComMotivo,
  syncNcAc2ToFirestore,
  getPendingSyncRecordIds,
  loadStoredNcAc2Setores
} from '../src/services/ncAc2Data.ts';
import { 
  NCAC2_SETORES_HOMOLOGADOS 
} from '../src/types/ncAc2Types.ts';

async function runRegressionMjs() {
  console.log('--- EXECUTANDO REGRESSÃO NCAC2 COM FUNÇÕES REAIS (MJS) ---');
  let passed = 0;
  let failed = 0;

  function assert(cond, name) {
    if (cond) {
      console.log(`[PASS] ${name}`);
      passed++;
    } else {
      console.error(`[FAIL] ${name}`);
      failed++;
    }
  }

  // 1. Criticidade
  const exBaixa = getExigenciasCriticidade('Baixa');
  assert(!exBaixa.requerAprovacaoFormal, 'Criticidade Baixa não exige aprovação formal');
  assert(!exBaixa.requerIshikawa, 'Criticidade Baixa não exige Ishikawa');

  const exCritica = getExigenciasCriticidade('Crítica');
  assert(exCritica.requerAprovacaoFormal, 'Criticidade Crítica exige aprovação formal');
  assert(exCritica.requerIshikawa, 'Criticidade Crítica exige Ishikawa');

  // 2. Setores Homologados
  assert(NCAC2_SETORES_HOMOLOGADOS.length === 15, `15 setores homologados (total: ${NCAC2_SETORES_HOMOLOGADOS.length})`);
  assert(NCAC2_SETORES_HOMOLOGADOS.includes('Produção'), 'Setores homologados contêm "Produção"');
  assert(NCAC2_SETORES_HOMOLOGADOS.includes('Rebenefício'), 'Setores homologados contêm "Rebenefício"');
  assert(!NCAC2_SETORES_HOMOLOGADOS.some(s => s.includes('&')), 'Nenhum setor contém caractere comercial "&"');

  const setoresCarregados = loadStoredNcAc2Setores();
  assert(setoresCarregados.length >= 15, `loadStoredNcAc2Setores traz todos os setores (${setoresCarregados.length})`);

  // 3. Bloqueio de Encerramento com Pendências
  const ncAbertaComPendencias = {
    id: 'test-nc-mjs-001',
    numRegistro: 'NC/AC-2026-901',
    tipo: 'NC',
    gravidade: 'Crítica',
    workflowStage: 'aberto',
    status: 'ABERTA',
    planos5W2H: [{ id: '1', status: 'Em Andamento' }]
  };
  const val = validarEncerramentoNc(ncAbertaComPendencias);
  assert(!val.podeEncerrar, 'NC Crítica com ações incompletas não pode ser encerrada');
  assert(val.bloqueios.length >= 3, `Bloqueios detectados: ${val.bloqueios.length}`);

  // 4. Próxima Entrega Dinâmica
  const ncAberta = {
    ...ncAbertaComPendencias,
    planos5W2H: []
  };
  const pEtapa1 = calcularProximaEntrega(ncAberta);
  assert(pEtapa1.includes('Definir liderança responsável'), `Próxima entrega etapa 1 ok: "${pEtapa1}"`);

  const ncAtribuida = {
    ...ncAberta,
    workflowStage: 'em_tratamento',
    responsavelTratamento: 'Gestor A',
    atribuicaoConfirmada: true
  };
  const pEtapa2 = calcularProximaEntrega(ncAtribuida);
  assert(pEtapa2.includes('Investigar causas'), `Próxima entrega etapa 2 ok: "${pEtapa2}"`);

  const ncEncerrada = {
    ...ncAtribuida,
    status: 'ENCERRADA',
    workflowStage: 'concluido'
  };
  const pEncerrada = calcularProximaEntrega(ncEncerrada);
  assert(pEncerrada.includes('concluída e encerrada'), `Próxima entrega encerrada ok: "${pEncerrada}"`);

  // 5. Filtragem de Stopwords em Auditoria
  const t1 = 'TESTE AUDITORIA NCAC R4-01 — fluxo de teste';
  const t2 = 'TESTE AUDITORIA NCAC R5-01 — fluxo completo interno';
  const semAudit = encontrarOcorrenciasSemelhantesComMotivo(t2, 'Rebenefício', undefined, 'id2', [
    { id: 'id1', titulo: t1, departamento: 'Qualidade' }
  ]);
  assert(semAudit.length === 0, 'Termos de auditoria/teste/fluxo não geram falsa reincidência');

  // 6. Bloqueio de Salvamento em Ocorrência Encerrada
  const mutacao = {
    ...ncEncerrada,
    causaRaizFinal: 'ALTERAÇÃO PROIBIDA PÓS ENCERRAMENTO'
  };
  const syncResult = await syncNcAc2ToFirestore(mutacao, 'ENCERRADA');
  assert(!syncResult.success, 'syncNcAc2ToFirestore rejeita alteração em ENCERRADA');
  assert(!syncResult.isRemoteConfirmed, 'Sem confirmação remota para mutação em ENCERRADA');

  const pendingIds = getPendingSyncRecordIds();
  assert(!pendingIds.includes(mutacao.id), 'Não enfileirado na lista de sync pendente');

  // 7. Primeiro Encerramento Legítimo
  const ncLegitima = {
    id: 'test-legitimo-001',
    numRegistro: 'NC/AC-2026-023',
    status: 'ENCERRADA',
    workflowStage: 'encerrada',
    statusGeral: 'Concluído'
  };
  const syncLegitimo = await syncNcAc2ToFirestore(ncLegitima, 'AGUARDANDO_EFICACIA');
  assert(!syncLegitimo.error?.includes('ENCERRADA'), 'syncNcAc2ToFirestore não bloqueia primeiro encerramento legítimo');

  // 8. Eficácia e Dispensa Formal em Gravidade Baixa
  const ncBaixaSemEficacia = {
    id: 'test-baixa-001',
    gravidade: 'Baixa',
    eficacia: { status: 'Pendente' },
    dispensaEficacia: false,
    planos5W2H: [{ id: '1', status: 'Concluído', evidenciaConclusao: 'Evidência ok' }]
  };
  const valBaixaSemEficacia = validarEncerramentoNc(ncBaixaSemEficacia);
  assert(!valBaixaSemEficacia.podeEncerrar, 'NC Baixa sem eficácia e sem dispensa é bloqueada');

  const ncBaixaComDispensa = {
    ...ncBaixaSemEficacia,
    dispensaEficacia: true,
    justificativaDispensaEficacia: 'Ação de contenção imediata eliminou a causa em definitivo no lote.',
    dispensadoPor: 'Auditor SGQ',
    dispensadoEm: '2026-10-28'
  };
  const valBaixaComDispensa = validarEncerramentoNc(ncBaixaComDispensa);
  assert(valBaixaComDispensa.podeEncerrar, 'NC Baixa com dispensa formal e justificativa válida pode encerrar');

  const ncCriticaComDispensa = {
    ...ncBaixaComDispensa,
    gravidade: 'Crítica'
  };
  const valCriticaComDispensa = validarEncerramentoNc(ncCriticaComDispensa);
  assert(!valCriticaComDispensa.podeEncerrar, 'NC Crítica JAMAIS pode dispensar eficácia');

  console.log(`\n--- RESULTADO MJS: ${passed} PASSOU, ${failed} FALHOU ---`);
  process.exit(failed > 0 ? 1 : 0);
}

runRegressionMjs().catch(err => {
  console.error('Erro na regressão MJS:', err);
  process.exit(1);
});

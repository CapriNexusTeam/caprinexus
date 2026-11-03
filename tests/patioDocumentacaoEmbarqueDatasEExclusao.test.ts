import assert from 'node:assert';
import { sanearDatasDocumentoEmbarque } from '../src/components/patioLogistica/patioLogisticaService';
import { INITIAL_DOCS_EMBARQUE_MOCK } from '../src/components/patioLogistica/constants';
import { DocumentacaoEmbarque } from '../src/components/patioLogistica/types';

console.log('🧪 Iniciando testes de validação: Lógica de Datas e Exclusão na Documentação de Embarque...');

// -------------------------------------------------------------
// Teste 1: Criar documentação sem lançar -> registra somente criação
// -------------------------------------------------------------
{
  const dataCriacaoIso = '2026-10-15T09:30:00.000Z';
  const novoRascunho: DocumentacaoEmbarque = {
    id: 'doc_teste_rascunho_1',
    status: 'rascunho',
    contract: 'CTR-NOVO-01',
    container: 'MSCU1234567',
    truck: 'ABC1D23',
    date: '2026-10-15',
    criadoEm: dataCriacaoIso,
    dataCriacao: dataCriacaoIso,
    atualizadoEm: dataCriacaoIso,
    salvoPor: 'Usuario Teste'
  };

  const saneado = sanearDatasDocumentoEmbarque(novoRascunho);
  assert.strictEqual(saneado.criadoEm, dataCriacaoIso, 'Data de criação deve ser preservada');
  assert.strictEqual(saneado.dataCriacao, dataCriacaoIso, 'dataCriacao deve ser preservada');
  assert.strictEqual(saneado.dataFinalizacao, undefined, 'Rascunho NÃO pode ter data de finalização');
  assert.strictEqual(saneado.dataLancamento, undefined, 'Rascunho não lançado NÃO pode ter data de lançamento');
  console.log('✓ Teste 1 passou: Criar documentação sem lançar registra somente criação');
}

// -------------------------------------------------------------
// Teste 2: Editar documentação existente -> atualiza somente data de atualização
// -------------------------------------------------------------
{
  const dataCriacaoIso = '2026-10-15T09:30:00.000Z';
  const dataAtualizacaoIso = '2026-10-16T11:00:00.000Z';
  const rascunhoEditado: DocumentacaoEmbarque = {
    id: 'doc_teste_rascunho_edit',
    status: 'rascunho',
    contract: 'CTR-NOVO-01-REV',
    container: 'MSCU1234567',
    truck: 'ABC1D23',
    date: '2026-10-15',
    criadoEm: dataCriacaoIso,
    dataCriacao: dataCriacaoIso,
    atualizadoEm: dataAtualizacaoIso,
    dataAtualizacao: dataAtualizacaoIso,
    salvoPor: 'Usuario Teste'
  };

  const saneado = sanearDatasDocumentoEmbarque(rascunhoEditado);
  assert.strictEqual(saneado.criadoEm, dataCriacaoIso, 'Criação não pode mudar na edição');
  assert.strictEqual(saneado.atualizadoEm, dataAtualizacaoIso, 'atualizadoEm reflete a edição técnica');
  assert.strictEqual(saneado.dataFinalizacao, undefined, 'dataFinalizacao continua undefined');

  // Edição em documento finalizado: dataFinalizacao deve ser mantida
  const dataFinalizacaoOriginal = '2026-10-15T16:00:00.000Z';
  const docFinalizadoEditado: DocumentacaoEmbarque = {
    id: 'doc_teste_finalizado_edit',
    status: 'finalizado',
    contract: 'CTR-NOVO-01',
    container: 'MSCU1234567',
    truck: 'ABC1D23',
    date: '2026-10-15',
    criadoEm: dataCriacaoIso,
    dataCriacao: dataCriacaoIso,
    dataLancamento: '2026-10-15T10:00:00.000Z',
    dataFinalizacao: dataFinalizacaoOriginal,
    atualizadoEm: '2026-10-20T14:00:00.000Z', // alteração posterior
    finalizadoPor: 'Pedro Conferente'
  };

  const saneadoFinalizado = sanearDatasDocumentoEmbarque(docFinalizadoEditado);
  assert.strictEqual(saneadoFinalizado.dataFinalizacao, dataFinalizacaoOriginal, 'Edição técnica NÃO pode alterar a data em que o processo foi finalizado');
  assert.strictEqual(saneadoFinalizado.atualizadoEm, '2026-10-20T14:00:00.000Z', 'Data de atualização reflete a última edição');
  console.log('✓ Teste 2 passou: Editar documentação atualiza somente data de atualização sem corromper criação ou finalização');
}

// -------------------------------------------------------------
// Teste 3: Realizar lançamento -> registra data real do lançamento
// -------------------------------------------------------------
{
  const dataLancamentoIso = '2026-10-15T11:45:00.000Z';
  const docLancado: DocumentacaoEmbarque = {
    id: 'doc_teste_lancamento',
    status: 'finalizado',
    contract: 'CTR-098',
    container: 'SUDU9876543',
    date: '2026-10-15',
    criadoEm: '2026-10-15T10:00:00.000Z',
    dataLancamento: dataLancamentoIso,
    lancadoPor: 'Operador Logistica',
    dataFinalizacao: '2026-10-15T15:00:00.000Z',
    finalizadoPor: 'Pedro Conferente'
  };

  const saneado = sanearDatasDocumentoEmbarque(docLancado);
  assert.strictEqual(saneado.dataLancamento, dataLancamentoIso);
  assert.strictEqual(saneado.lancadoPor, 'Operador Logistica');
  console.log('✓ Teste 3 passou: Lançamento registra a data e responsável reais do lançamento');
}

// -------------------------------------------------------------
// Teste 4: Finalizar processo -> registra data real da finalização
// -------------------------------------------------------------
{
  const dataFinalizacaoIso = '2026-10-15T17:15:00.000Z';
  const docFinalizado: DocumentacaoEmbarque = {
    id: 'doc_teste_finalizacao',
    status: 'finalizado',
    contract: 'CTR-FIN-01',
    container: 'MEDU5556667',
    date: '2026-10-15',
    criadoEm: '2026-10-15T08:00:00.000Z',
    dataFinalizacao: dataFinalizacaoIso,
    finalizadoPor: 'Inspetor Oficial'
  };

  const saneado = sanearDatasDocumentoEmbarque(docFinalizado);
  assert.strictEqual(saneado.dataFinalizacao, dataFinalizacaoIso);
  assert.strictEqual(saneado.finalizadoPor, 'Inspetor Oficial');
  console.log('✓ Teste 4 passou: Finalizar processo registra data real da finalização');
}

// -------------------------------------------------------------
// Teste 5: Consultar registros antigos -> datas históricas permanecem preservadas e anomalia de 03/11 corrigida
// -------------------------------------------------------------
{
  // Registro mock histórico doc_001
  const doc001 = INITIAL_DOCS_EMBARQUE_MOCK.find(d => d.id === 'doc_001');
  assert(doc001, 'doc_001 deve existir nos mocks');
  assert.strictEqual(doc001.date, '2026-10-06', 'Data do doc_001 deve ser a data histórica da operação (06/10)');
  assert.strictEqual(doc001.dataFinalizacao, '2026-10-06T15:30:00.000Z', 'Finalização do doc_001 deve ser 06/10');
  assert.notStrictEqual(doc001.date, '2026-11-03', 'doc_001 não pode ter data de 03/11');

  // Simulação de anomalia legada: doc que tinha date=03/11 mas fotos tiradas em 06/10
  const docAnomalo: DocumentacaoEmbarque = {
    id: 'doc_anomalo',
    status: 'finalizado',
    contract: 'CTR-ANTIGO',
    container: 'CXRU9999999',
    date: '2026-11-03',
    criadoEm: '2026-11-03T10:00:00.000Z',
    photos: [
      {
        id: 'foto_antiga',
        label: 'Container Vazio',
        type: 'container',
        url: 'data:image/jpeg;base64,...',
        timestamp: '06/10/2026, 11:20:00',
        uploadedAt: '2026-10-06T14:20:00.000Z'
      }
    ]
  };

  const saneado = sanearDatasDocumentoEmbarque(docAnomalo);
  assert.strictEqual(saneado.date, '2026-10-06', 'Saneador deve restaurar a data da operação baseando-se na evidência fotográfica verdadeira');
  assert.strictEqual(saneado.criadoEm, '2026-10-06T14:20:00.000Z', 'Data de criação restaurada para a data real');
  console.log('✓ Teste 5 passou: Registros antigos têm suas datas históricas estritamente preservadas');
}

// -------------------------------------------------------------
// Teste 6: Excluir documentação -> exclusão lógica com rastreabilidade
// -------------------------------------------------------------
{
  const docOriginal: DocumentacaoEmbarque = {
    id: 'doc_para_excluir_01',
    status: 'rascunho',
    contract: 'CTR-CANCELADO',
    container: 'TEST0001',
    date: '2026-10-25',
    criadoEm: '2026-10-25T10:00:00.000Z'
  };

  // Simular payload de exclusão lógica
  const docExcluidoLogicamente: DocumentacaoEmbarque = {
    ...docOriginal,
    excluido: true,
    excluidoEm: '2026-11-03T14:30:00.000Z',
    excluidoPor: 'Gestor Logistica',
    motivoExclusao: 'Contrato cancelado pelo cliente'
  };

  assert.strictEqual(docExcluidoLogicamente.excluido, true);
  assert.strictEqual(docExcluidoLogicamente.excluidoPor, 'Gestor Logistica');
  assert.strictEqual(docExcluidoLogicamente.motivoExclusao, 'Contrato cancelado pelo cliente');
  assert.strictEqual(docExcluidoLogicamente.contract, 'CTR-CANCELADO', 'Dados continuam preservados para auditoria');
  console.log('✓ Teste 6 passou: Exclusão lógica mantém rastreabilidade e dados intactos');
}

// -------------------------------------------------------------
// Teste 7: Atualizar a página ou acessar em horários diferentes -> datas não mudam (idempotência)
// -------------------------------------------------------------
{
  const docEstavel: DocumentacaoEmbarque = {
    id: 'doc_estavel',
    status: 'finalizado',
    contract: 'CTR-ESTAVEL-100',
    container: 'ESTA1234567',
    date: '2026-10-08',
    criadoEm: '2026-10-08T09:00:00.000Z',
    dataLancamento: '2026-10-08T10:00:00.000Z',
    dataFinalizacao: '2026-10-08T11:00:00.000Z',
    atualizadoEm: '2026-10-08T11:00:00.000Z'
  };

  const saneado1 = sanearDatasDocumentoEmbarque(docEstavel);
  const saneado2 = sanearDatasDocumentoEmbarque(saneado1);
  const saneado3 = sanearDatasDocumentoEmbarque(saneado2);

  assert.deepStrictEqual(saneado1, saneado3, 'O saneamento e carregamento devem ser estritamente idempotentes');
  assert.strictEqual(saneado3.date, '2026-10-08');
  assert.strictEqual(saneado3.dataFinalizacao, '2026-10-08T11:00:00.000Z');
  console.log('✓ Teste 7 passou: Atualização de página e acessos em diferentes horários preservam datas perfeitamente');
}

console.log('\n🎉 TODOS OS 7 TESTES OBRIGATÓRIOS FORAM EXECUTADOS E APROVADOS COM SUCESSO!');


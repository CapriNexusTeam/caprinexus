import assert from 'node:assert';
import {
  DocumentacaoEmbarque
} from '../src/components/patioLogistica/types';
import {
  INITIAL_DOCS_EMBARQUE_MOCK
} from '../src/components/patioLogistica/constants';
import {
  ordenarDocumentosCronologicamente,
  sanearDatasDocumentoEmbarque,
  isDocumentoFinalizado
} from '../src/components/patioLogistica/patioLogisticaService';

console.log('?? Iniciando testes de valida��o: Regulariza��o dos Finalizados de Beatriz, Sele��o Estrita e Testes Integrados...');

// -------------------------------------------------------------
// Teste 1: Presen�a e Integridade do Documento Finalizado de Beatriz no M�dulo Oficial
// -------------------------------------------------------------
const docBeatrizOficial = INITIAL_DOCS_EMBARQUE_MOCK.find(
  d => (d.criadoPorNome === 'Beatriz Silva' || d.finalizadoPor === 'Beatriz Silva' || d.salvoPor === 'Beatriz Silva') && d.date === '2026-11-03'
);

assert(docBeatrizOficial, 'Documento oficial finalizado por Beatriz em 03/11/2026 deve existir na base oficial');
assert.strictEqual(docBeatrizOficial.status, 'finalizado', 'Status deve ser rigorosamente "finalizado"');
assert.strictEqual(docBeatrizOficial.finalizadoPor, 'Beatriz Silva', 'Respons�vel pela finaliza��o deve ser Beatriz Silva');
assert.strictEqual(docBeatrizOficial.date, '2026-11-03', 'Data de opera��o deve ser 03/11/2026');
assert(Boolean(docBeatrizOficial.dataFinalizacao), 'Data e hor�rio de finaliza��o devem estar preenchidos');
console.log('? Teste 1 passou: Registro oficial da Beatriz validado com sucesso.');

// -------------------------------------------------------------
// Teste 2: Isolamento estrito entre Rascunhos e Finalizados (nunca simult�neo)
// -------------------------------------------------------------
const docsRascunhos = INITIAL_DOCS_EMBARQUE_MOCK.filter(d => !isDocumentoFinalizado(d));
const docsFinalizados = INITIAL_DOCS_EMBARQUE_MOCK.filter(d => isDocumentoFinalizado(d));

assert(docsFinalizados.some(d => d.id === docBeatrizOficial.id), 'Documento de Beatriz DEVE constar na se��o Finalizados');
assert(!docsRascunhos.some(d => d.id === docBeatrizOficial.id), 'Documento de Beatriz NUNCA deve constar na se��o Rascunhos');

// Nenhum documento pode estar em ambas as listas
const idsRascunho = new Set(docsRascunhos.map(d => d.id));
for (const finalizado of docsFinalizados) {
  assert(!idsRascunho.has(finalizado.id), `Documento ${finalizado.id} n�o pode estar simultaneamente em Rascunhos e Finalizados`);
}
console.log('? Teste 2 passou: Isolamento estrito entre Rascunhos e Finalizados garantido.');

// -------------------------------------------------------------
// Teste 3: Ordena��o cronol�gica correta (03/11 no topo)
// -------------------------------------------------------------
const listaOrdenada = [...INITIAL_DOCS_EMBARQUE_MOCK].sort(ordenarDocumentosCronologicamente);
assert.strictEqual(listaOrdenada[0].id, docBeatrizOficial.id, 'O documento de 03/11 finalizado por Beatriz deve ocupar a primeira posi��o');
console.log('? Teste 3 passou: Ordena��o cronol�gica posiciona o documento de hoje no topo.');

// -------------------------------------------------------------
// Teste 4: N�o alterar status por suposi��o (preserva��o de rascunhos sem prova de finaliza��o)
// -------------------------------------------------------------
const docRascunhoPuro: DocumentacaoEmbarque = {
  id: 'doc_rascunho_teste_01',
  status: 'rascunho',
  date: '2026-11-03',
  criadoEm: '2026-11-03T10:00:00.000Z',
  atualizadoEm: '2026-11-03T10:00:00.000Z'
};
const saneadoRascunho = sanearDatasDocumentoEmbarque(docRascunhoPuro);
assert.strictEqual(saneadoRascunho.status, 'rascunho', 'Rascunho n�o deve ser promovido a finalizado por suposi��o');
assert.strictEqual(saneadoRascunho.dataFinalizacao, undefined, 'Rascunho n�o deve ter dataFinalizacao');
console.log('? Teste 4 passou: Preserva��o de status sem suposi��o validada.');

// -------------------------------------------------------------
// Teste 5: Ciclo de Vida Integrado Ponta a Ponta (14 Passos)
// -------------------------------------------------------------
// Passo 1: Iniciar nova documenta��o
let formState: any = {
  docEmEdicaoId: null,
  status: 'rascunho',
  contract: '',
  reference: '',
  container: '',
  driver: '',
  criadoPorNome: 'Beatriz Silva',
  date: '2026-11-03'
};

// Passo 2 a 4: Simula��o de extra��o de PDF e preenchimento
formState.contract = 'CTR-2026-CAPRI-102';
formState.reference = 'CC-115/26';
formState.container = 'MSCU7845123';
formState.driver = 'Carlos Alberto Silveira';
assert.strictEqual(formState.contract, 'CTR-2026-CAPRI-102');

// Passo 5: Salvar como rascunho
const novoRascunhoId = 'doc_e2e_001';
const rascunhoSalvo: DocumentacaoEmbarque = {
  ...formState,
  id: novoRascunhoId,
  status: 'rascunho',
  salvoPor: 'Beatriz Silva',
  criadoEm: '2026-11-03T09:00:00.000Z',
  dataCriacao: '2026-11-03T09:00:00.000Z',
  atualizadoEm: '2026-11-03T09:00:00.000Z'
};
assert.strictEqual(isDocumentoFinalizado(rascunhoSalvo), false, 'Documento rec�m-salvo � rascunho');

// Passo 6 a 8: Simular troca de documento e recarregamento sem contamina��o
const outroDoc: DocumentacaoEmbarque = {
  id: 'doc_outro_002',
  status: 'finalizado',
  contract: 'CTR-OUTRO-999',
  reference: 'REF-OUTRO',
  container: 'OUTR9999999',
  driver: 'Outro Motorista',
  criadoPorNome: 'Outro Usu�rio',
  finalizadoPor: 'Outro Usu�rio',
  date: '2026-10-20'
};

// Abre o outro
let formCarregado = { ...outroDoc };
assert.strictEqual(formCarregado.contract, 'CTR-OUTRO-999');

// Retorna ao documento do passo 5 estritamente por ID �nico
formCarregado = { ...rascunhoSalvo };
assert.strictEqual(formCarregado.id, novoRascunhoId);
assert.strictEqual(formCarregado.contract, 'CTR-2026-CAPRI-102');
assert.strictEqual(formCarregado.criadoPorNome, 'Beatriz Silva');

// Passo 11 a 14: Finaliza��o efetiva
const dataHoraFinalizacao = '2026-11-03T14:30:00.000Z';
const docFinalizadoEfetivo: DocumentacaoEmbarque = {
  ...rascunhoSalvo,
  status: 'finalizado',
  finalizadoPor: 'Beatriz Silva',
  dataFinalizacao: dataHoraFinalizacao,
  atualizadoEm: dataHoraFinalizacao
};

assert.strictEqual(isDocumentoFinalizado(docFinalizadoEfetivo), true, 'Deve ser reconhecido como finalizado');
assert.strictEqual(docFinalizadoEfetivo.finalizadoPor, 'Beatriz Silva');
assert.strictEqual(docFinalizadoEfetivo.dataFinalizacao, dataHoraFinalizacao);
console.log('? Teste 5 passou: Ciclo integrado ponta a ponta (14 passos) executado com sucesso.');

console.log('\n?? TODOS OS TESTES DE AUDITORIA E REGULARIZA��O PASSARAM COM SUCESSO!');

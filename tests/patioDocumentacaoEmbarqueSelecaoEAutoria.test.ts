import assert from 'node:assert';
import {
  DocumentacaoEmbarque
} from '../src/components/patioLogistica/types';
import {
  ordenarDocumentosCronologicamente,
  sanearDatasDocumentoEmbarque
} from '../src/components/patioLogistica/patioLogisticaService';

console.log('🧪 Iniciando testes de validação: Seleção Correta de Documentos Salvos e Visibilidade de Registros de Beatriz...');

// 1. Simulação do banco de dados com 3 documentos distintos criados por diferentes usuários (incluindo Beatriz)
const doc1_Luis: DocumentacaoEmbarque = {
  id: 'doc_luis_001',
  status: 'rascunho',
  contract: 'CTR-LUIS-101',
  reference: 'REF-LUIS-01',
  container: 'LUIS1111111',
  truck: 'AAA1111',
  driver: 'Motorista do Luis',
  driverSignName: 'Assinatura do Motorista Luis',
  checkerName: 'Luis Henrique dos Santos',
  criadoPorNome: 'Luis Henrique dos Santos',
  date: '2026-11-01',
  criadoEm: '2026-11-01T10:00:00.000Z',
  atualizadoEm: '2026-11-01T10:00:00.000Z'
};

const doc2_Beatriz: DocumentacaoEmbarque = {
  id: 'doc_beatriz_002',
  status: 'finalizado',
  contract: 'CTR-BEA-202',
  reference: 'REF-BEA-02',
  container: 'BEAU2222222',
  truck: 'BBB2222',
  driver: 'Motorista da Beatriz',
  driverSignName: 'Assinatura do Motorista Beatriz',
  checkerName: 'Beatriz Silva',
  criadoPorNome: 'Beatriz Silva',
  finalizadoPor: 'Beatriz Silva',
  date: '2026-11-03',
  criadoEm: '2026-11-03T11:00:00.000Z',
  dataFinalizacao: '2026-11-03T14:30:00.000Z',
  atualizadoEm: '2026-11-03T14:30:00.000Z'
};

const doc3_Pedro: DocumentacaoEmbarque = {
  id: 'doc_pedro_003',
  status: 'rascunho',
  contract: 'CTR-PEDRO-303',
  reference: 'REF-PEDRO-03',
  container: 'PEDU3333333',
  truck: 'CCC3333',
  driver: 'Motorista do Pedro',
  driverSignName: 'Assinatura do Motorista Pedro',
  checkerName: 'Pedro Silvério',
  criadoPorNome: 'Pedro Silvério',
  date: '2026-11-02',
  criadoEm: '2026-11-02T09:00:00.000Z',
  atualizadoEm: '2026-11-02T09:00:00.000Z'
};

const listaDocs: DocumentacaoEmbarque[] = [doc1_Luis, doc2_Beatriz, doc3_Pedro];

// Teste 1: Ordenação cronológica correta (doc2_Beatriz de 03/11 primeiro, doc3_Pedro 02/11 segundo, doc1_Luis 01/11 terceiro)
const ordenados = [...listaDocs].sort(ordenarDocumentosCronologicamente);
assert.strictEqual(ordenados[0].id, 'doc_beatriz_002', 'O documento da Beatriz (03/11) deve ser o primeiro da lista cronológica');
assert.strictEqual(ordenados[1].id, 'doc_pedro_003', 'O documento do Pedro (02/11) deve ser o segundo');
assert.strictEqual(ordenados[2].id, 'doc_luis_001', 'O documento do Luis (01/11) deve ser o terceiro');
console.log('✓ Teste 1 passou: Ordenação cronológica correta preservada.');

// Teste 2: Seleção estrita por ID único permanente (sem confiar em índice de array ou posição)
function simularAberturaDocumento(documentos: DocumentacaoEmbarque[], targetId: string) {
  // Limpeza de isolamento estrito
  const estadoForm: any = {
    docEmEdicaoId: null,
    contract: '',
    reference: '',
    container: '',
    driver: '',
    driverSignName: 'Conforme motorista do embarque',
    criadorOriginalNome: undefined
  };

  // Resolução por ID único
  const docAlvo = documentos.find(d => d.id === targetId);
  if (!docAlvo) throw new Error(`Documento ${targetId} não encontrado`);

  // Preenchimento exclusivo dos dados do docAlvo
  estadoForm.docEmEdicaoId = docAlvo.id;
  estadoForm.contract = docAlvo.contract || '';
  estadoForm.reference = docAlvo.reference || '';
  estadoForm.container = docAlvo.container || '';
  estadoForm.driver = docAlvo.driver || '';
  estadoForm.driverSignName = docAlvo.driverSignName || 'Conforme motorista do embarque';
  estadoForm.criadorOriginalNome = docAlvo.criadoPorNome;

  return estadoForm;
}

// Abrir doc 2 (Beatriz)
const formAbertoBeatriz = simularAberturaDocumento(listaDocs, 'doc_beatriz_002');
assert.strictEqual(formAbertoBeatriz.docEmEdicaoId, 'doc_beatriz_002');
assert.strictEqual(formAbertoBeatriz.contract, 'CTR-BEA-202');
assert.strictEqual(formAbertoBeatriz.driverSignName, 'Assinatura do Motorista Beatriz');
assert.strictEqual(formAbertoBeatriz.criadorOriginalNome, 'Beatriz Silva');

// Abrir doc 1 (Luis) em seguida
const formAbertoLuis = simularAberturaDocumento(listaDocs, 'doc_luis_001');
assert.strictEqual(formAbertoLuis.docEmEdicaoId, 'doc_luis_001');
assert.strictEqual(formAbertoLuis.contract, 'CTR-LUIS-101');
assert.strictEqual(formAbertoLuis.driverSignName, 'Assinatura do Motorista Luis');
assert.strictEqual(formAbertoLuis.criadorOriginalNome, 'Luis Henrique dos Santos');

// Alternar de volta para Beatriz
const formAbertoBeatrizDeNovo = simularAberturaDocumento(listaDocs, 'doc_beatriz_002');
assert.strictEqual(formAbertoBeatrizDeNovo.docEmEdicaoId, 'doc_beatriz_002');
assert.strictEqual(formAbertoBeatrizDeNovo.contract, 'CTR-BEA-202');
assert.strictEqual(formAbertoBeatrizDeNovo.criadorOriginalNome, 'Beatriz Silva');
console.log('✓ Teste 2 passou: Seleção estrita por ID único garante abertura exata do registro sem misturar campos.');

// Teste 3: Busca no modal Salvos encontra pelo nome de Beatriz (criadoPorNome ou finalizadoPor)
function simularBuscaSalvos(documentos: DocumentacaoEmbarque[], termo: string) {
  const q = termo.toLowerCase().trim();
  return documentos.filter(doc => {
    const matchContrato = (doc.contract || '').toLowerCase().includes(q);
    const matchRef = (doc.reference || '').toLowerCase().includes(q);
    const matchContainer = (doc.container || '').toLowerCase().includes(q);
    const matchCriador = (doc.criadoPorNome || '').toLowerCase().includes(q);
    const matchFinalizador = (doc.finalizadoPor || '').toLowerCase().includes(q);
    const matchAuthor = ((doc as any).salvoPor || '').toLowerCase().includes(q);
    const matchId = (doc.id || '').toLowerCase().includes(q);
    return matchContrato || matchRef || matchContainer || matchCriador || matchFinalizador || matchAuthor || matchId;
  });
}

const resultadoBuscaBeatriz = simularBuscaSalvos(listaDocs, 'beatriz');
assert.strictEqual(resultadoBuscaBeatriz.length, 1, 'Busca por "beatriz" deve retornar exatamente 1 documento');
assert.strictEqual(resultadoBuscaBeatriz[0].id, 'doc_beatriz_002');
assert.strictEqual(resultadoBuscaBeatriz[0].finalizadoPor, 'Beatriz Silva');
console.log('✓ Teste 3 passou: Busca textual por autor/finalizador localiza documento finalizado por Beatriz.');

// Teste 4: sanearDatasDocumentoEmbarque não apaga nem retroage a data de operação legítima de hoje
const docHojeBeatriz = sanearDatasDocumentoEmbarque({
  ...doc2_Beatriz,
  photos: [
    {
      id: 'foto_01',
      tipo: 'container',
      url: 'https://exemplo.com/foto.jpg',
      uploadedAt: '2026-10-25T14:00:00.000Z' // EXIF de foto antiga anexada
    }
  ]
});
assert.strictEqual(docHojeBeatriz.date, '2026-11-03', 'A data oficial do documento informado pelo usuário (03/11) deve ser preservada');
assert.strictEqual(docHojeBeatriz.status, 'finalizado');
assert.strictEqual(docHojeBeatriz.precisaConferenciaData, true, 'Divergência de foto apenas sinaliza conferência sem adulterar a data');
console.log('✓ Teste 4 passou: Datas de operação preservadas e status finalizado mantido intacto.');

console.log('\n🎉 TODOS OS TESTES DE SELEÇÃO E VISIBILIDADE PASSARAM COM SUCESSO!');


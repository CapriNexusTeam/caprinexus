import assert from 'node:assert';
import { ordenarDocumentosCronologicamente } from '../src/components/patioLogistica/patioLogisticaService';
import { DocumentacaoEmbarque } from '../src/components/patioLogistica/types';

console.log('🧪 Iniciando testes de validação: Ordenação Cronológica e Estabilidade da Seção Salvos...');

// -------------------------------------------------------------
// Teste 1: Ordenação cronológica estrita por data de referência (mais recente primeiro)
// -------------------------------------------------------------
{
  const doc20 = {
    id: 'doc_20_out',
    date: '2026-10-20',
    contract: 'CTR-20-OUT',
    criadoEm: '2026-10-20T10:00:00.000Z',
    atualizadoEm: '2026-10-20T10:00:00.000Z',
    status: 'rascunho'
  } as DocumentacaoEmbarque;

  const doc15 = {
    id: 'doc_15_out',
    date: '2026-10-15',
    contract: 'CTR-15-OUT',
    criadoEm: '2026-10-15T10:00:00.000Z',
    atualizadoEm: '2026-10-15T10:00:00.000Z',
    status: 'rascunho'
  } as DocumentacaoEmbarque;

  const doc08 = {
    id: 'doc_08_out',
    date: '2026-10-08',
    contract: 'CTR-08-OUT',
    criadoEm: '2026-10-08T10:00:00.000Z',
    atualizadoEm: '2026-10-08T10:00:00.000Z',
    status: 'rascunho'
  } as DocumentacaoEmbarque;

  // Ordem desordenada de entrada
  const listaInicial = [doc15, doc08, doc20];
  const ordenados = [...listaInicial].sort(ordenarDocumentosCronologicamente);

  assert.strictEqual(ordenados[0].id, 'doc_20_out', 'Documento de 20/10 deve ser o primeiro');
  assert.strictEqual(ordenados[1].id, 'doc_15_out', 'Documento de 15/10 deve ser o segundo');
  assert.strictEqual(ordenados[2].id, 'doc_08_out', 'Documento de 08/10 deve ser o terceiro');
  console.log('✓ Teste 1 passou: Documentos organizados cronologicamente do mais recente para o mais antigo (20/10 -> 15/10 -> 08/10)');
}

// -------------------------------------------------------------
// Teste 2: Abrir, selecionar ou atualizar tecnicamente NÃO altera a posição na lista
// -------------------------------------------------------------
{
  const doc20 = {
    id: 'doc_20_out',
    date: '2026-10-20',
    criadoEm: '2026-10-20T10:00:00.000Z',
    atualizadoEm: '2026-10-20T10:00:00.000Z'
  } as DocumentacaoEmbarque;

  const doc15 = {
    id: 'doc_15_out',
    date: '2026-10-15',
    criadoEm: '2026-10-15T10:00:00.000Z',
    atualizadoEm: '2026-10-15T10:00:00.000Z'
  } as DocumentacaoEmbarque;

  // Documento antigo de 08/10 foi aberto e recebeu atualizadoEm de HOJE (03/11)
  const doc08AbertoHoje = {
    id: 'doc_08_out',
    date: '2026-10-08',
    criadoEm: '2026-10-08T10:00:00.000Z',
    atualizadoEm: '2026-11-03T15:10:00.000Z', // Touch técnico de abertura/edição
    salvoPor: 'Usuario Atual'
  } as DocumentacaoEmbarque;

  const listaComAbertura = [doc08AbertoHoje, doc20, doc15];
  const ordenados = [...listaComAbertura].sort(ordenarDocumentosCronologicamente);

  // Mesmo tendo atualizadoEm de hoje, doc08 DEVE permanecer em terceiro lugar!
  assert.strictEqual(ordenados[0].id, 'doc_20_out', '20/10 permanece em 1º lugar');
  assert.strictEqual(ordenados[1].id, 'doc_15_out', '15/10 permanece em 2º lugar');
  assert.strictEqual(ordenados[2].id, 'doc_08_out', '08/10 NUNCA sobe para o topo por ter sido aberto');
  console.log('✓ Teste 2 passou: Selecionar ou abrir documento antigo não altera sua posição na lista');
}

// -------------------------------------------------------------
// Teste 3: Alteração legítima no campo Data de Operação atualiza a posição corretamente
// -------------------------------------------------------------
{
  const doc20 = { id: 'doc_20', date: '2026-10-20' } as DocumentacaoEmbarque;
  const doc15 = { id: 'doc_15', date: '2026-10-15' } as DocumentacaoEmbarque;

  // Operador altera a data da operação de 08/10 para 25/10 (alteração legítima)
  const docRemarcado = { id: 'doc_remarcado', date: '2026-10-25' } as DocumentacaoEmbarque;

  const lista = [doc20, doc15, docRemarcado];
  const ordenados = [...lista].sort(ordenarDocumentosCronologicamente);

  assert.strictEqual(ordenados[0].id, 'doc_remarcado', 'Documento com data de operação em 25/10 passa a ser o primeiro');
  assert.strictEqual(ordenados[1].id, 'doc_20', '20/10 passa para segundo');
  assert.strictEqual(ordenados[2].id, 'doc_15', '15/10 passa para terceiro');
  console.log('✓ Teste 3 passou: Somente alteração legítima no campo Data da Operação altera a ordenação');
}

// -------------------------------------------------------------
// Teste 4: Formatos de data variados (DD/MM/AAAA e AAAA-MM-DD)
// -------------------------------------------------------------
{
  const docIso = { id: 'iso', date: '2026-10-22' } as DocumentacaoEmbarque;
  const docBr = { id: 'br', date: '21/10/2026' } as DocumentacaoEmbarque;
  const docAntigo = { id: 'antigo', date: '05/10/2026' } as DocumentacaoEmbarque;

  const ordenados = [docAntigo, docIso, docBr].sort(ordenarDocumentosCronologicamente);
  assert.strictEqual(ordenados[0].id, 'iso', '22/10 primeiro');
  assert.strictEqual(ordenados[1].id, 'br', '21/10 segundo');
  assert.strictEqual(ordenados[2].id, 'antigo', '05/10 terceiro');
  console.log('✓ Teste 4 passou: Suporte consistente para múltiplos formatos de data brasileira e ISO');
}

console.log('\n🎉 TODOS OS TESTES DE ORDENAÇÃO CRONOLÓGICA FORAM EXECUTADOS E APROVADOS COM SUCESSO!');


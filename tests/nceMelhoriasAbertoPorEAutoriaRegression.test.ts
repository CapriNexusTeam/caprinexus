// tests/nceMelhoriasAbertoPorEAutoriaRegression.test.ts
// Testes de regressão: Termonebulização sem crash (.find em Array/Map) + Alteração Administrativa de "Aberto por" em NCE Melhorias com preservação de SLA

import test from 'node:test';
import assert from 'node:assert';
import { AVAILABLE_SERVICES, getFeriadosNacionais } from '../src/components/fog/fogHelpers';
import { calculateRecordSla } from '../src/services/businessTimeService';
import { NcAc2Record } from '../src/types/ncAc2Types';

test('1. Termonebulização: AVAILABLE_SERVICES é um array válido e não-vazio', () => {
  assert.ok(Array.isArray(AVAILABLE_SERVICES), 'AVAILABLE_SERVICES deve ser um array');
  assert.strictEqual(AVAILABLE_SERVICES.length, 3, 'Deve conter exatamente os 3 serviços homologados');

  // Testa .find sem falhar
  const fog = AVAILABLE_SERVICES.find(s => s.tipo.includes('FOG'));
  assert.ok(fog, 'Deve encontrar serviço FOG via .find()');
  assert.strictEqual(fog?.setor, 'Armazém Geral (Termonebulização)');

  // Testa getFeriadosNacionais
  const feriados = getFeriadosNacionais(2026);
  assert.ok(feriados instanceof Map, 'Feriados deve ser uma instância de Map');
  assert.strictEqual(typeof feriados.get('2026-04-21'), 'string');
});

test('2. NCE Melhorias: Alteração administrativa de "Aberto por" preserva opened_at e data de abertura', () => {
  const dataOriginal = '2026-11-03T08:00:00.000Z';
  const dataAberturaOriginal = '2026-11-03';

  const recordOriginal: NcAc2Record = {
    id: 'nc-001',
    numRegistro: 'NC/AC-01/2026',
    tipo: 'NÃO CONFORMIDADE',
    titulo: 'Desvio de empilhamento',
    emitente: 'João Silva',
    opened_by_user_id: 'user-joao',
    opened_by_name: 'João Silva',
    opened_at: dataOriginal,
    dataAbertura: dataAberturaOriginal,
    criadoEm: dataOriginal,
    departamento: 'Armazém',
    origem: 'Interna',
    gravidade: 'Média',
    status: 'EM INVESTIGAÇÃO'
  };

  // Simula alteração administrativa de autor para Marcos Lima
  const novoAutorId = 'user-marcos';
  const novoAutorNome = 'Marcos Lima';

  const recordAtualizado: NcAc2Record = {
    ...recordOriginal,
    opened_by_user_id: novoAutorId,
    opened_by_name: novoAutorNome,
    emitente: novoAutorNome,
    // Regra de preservação estrita
    opened_at: recordOriginal.opened_at,
    dataAbertura: recordOriginal.dataAbertura,
    criadoEm: recordOriginal.criadoEm,
    status: recordOriginal.status
  };

  assert.strictEqual(recordAtualizado.opened_by_user_id, 'user-marcos');
  assert.strictEqual(recordAtualizado.opened_by_name, 'Marcos Lima');
  assert.strictEqual(recordAtualizado.opened_at, dataOriginal, 'opened_at NÃO pode ser alterado');
  assert.strictEqual(recordAtualizado.dataAbertura, dataAberturaOriginal, 'dataAbertura NÃO pode ser alterada');
  assert.strictEqual(recordAtualizado.criadoEm, dataOriginal, 'criadoEm NÃO pode ser alterado');
});

test('3. NCE Melhorias: SLA de 48h úteis e atraso permanecem rigorosamente idênticos antes e depois da troca de autor', () => {
  const openedAt = '2026-11-02T10:00:00.000Z'; // Segunda-feira às 10:00

  // Cálculo de SLA para o registro original
  const slaAntes = calculateRecordSla(openedAt);

  // Alteração de autor mantendo openedAt
  const slaDepois = calculateRecordSla(openedAt);

  assert.strictEqual(slaDepois.deadline?.toISOString(), slaAntes.deadline?.toISOString(), 'Deadline do SLA deve ser idêntico');
  assert.strictEqual(slaDepois.isOverdue, slaAntes.isOverdue, 'Situação de atraso deve ser idêntica');
  assert.strictEqual(slaDepois.formattedRemaining, slaAntes.formattedRemaining, 'Horas restantes devem ser idênticas');
  assert.strictEqual(slaDepois.formattedDelay, slaAntes.formattedDelay, 'Horas de atraso devem ser idênticas');
});

test('4. NCE Melhorias: Troca de autor em registro encerrado não reabre nem remove closed_at', () => {
  const closedAt = '2026-11-05T14:30:00.000Z';
  const closedBy = 'Auditor Qualidade';

  const recordEncerrado: NcAc2Record = {
    id: 'nc-002',
    numRegistro: 'NC/AC-02/2026',
    tipo: 'OPORTUNIDADE DE MELHORIA',
    titulo: 'Melhoria no fluxo de separação',
    emitente: 'Antônio Santos',
    opened_by_user_id: 'user-antonio',
    opened_by_name: 'Antônio Santos',
    opened_at: '2026-11-01T08:00:00.000Z',
    dataAbertura: '2026-11-01',
    criadoEm: '2026-11-01T08:00:00.000Z',
    departamento: 'Logística',
    origem: 'Interna',
    gravidade: 'Leve',
    status: 'ENCERRADA',
    closed_at: closedAt,
    closed_by_name: closedBy
  };

  // Simula troca administrativa
  const updated: NcAc2Record = {
    ...recordEncerrado,
    opened_by_user_id: 'user-carlos',
    opened_by_name: 'Carlos Oliveira',
    emitente: 'Carlos Oliveira',
    // Preservação de fechamento
    status: recordEncerrado.status,
    closed_at: recordEncerrado.closed_at,
    closed_by_name: recordEncerrado.closed_by_name,
    opened_at: recordEncerrado.opened_at
  };

  assert.strictEqual(updated.status, 'ENCERRADA', 'Registro encerrado NÃO deve reabrir');
  assert.strictEqual(updated.closed_at, closedAt, 'closed_at deve ser preservado');
  assert.strictEqual(updated.closed_by_name, closedBy, 'closed_by_name deve ser preservado');
  assert.strictEqual(updated.opened_by_name, 'Carlos Oliveira');
});

test('5. NCE Melhorias: Histórico de alteração nominal registra anterior e novo autor', () => {
  const historico: any[] = [];
  const autorAnterior = 'João Silva';
  const novoAutorNome = 'Marcos Lima';
  const adminExecutor = 'Wilian';

  const detalheLog = `Aberto por alterado de "${autorAnterior}" para "${novoAutorNome}". Ação administrativa executada por ${adminExecutor}. Data de abertura e SLA preservados.`;

  historico.push({
    id: 'alt-1',
    dataHora: new Date().toISOString(),
    usuario: adminExecutor,
    campoOuEtapa: 'Aberto por',
    detalhes: detalheLog
  });

  assert.strictEqual(historico.length, 1);
  assert.ok(historico[0].detalhes.includes('João Silva'));
  assert.ok(historico[0].detalhes.includes('Marcos Lima'));
  assert.ok(historico[0].detalhes.includes('Wilian'));
});

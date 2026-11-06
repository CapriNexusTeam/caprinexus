import { test } from 'node:test';
import assert from 'node:assert';
import { getKanbanColIdForRecord } from '../src/components/nc_ac2/tabs/NcAc2ListaMestreTab';
import type { NcAc2Record } from '../src/types/ncAc2Types';

test('Paridade entre Lista, Cards e Kanban em NC e Melhorias', async (t) => {
  const mockRecords: Partial<NcAc2Record>[] = [
    {
      id: 'nc-1',
      numRegistro: 'NC/AC-01/2026',
      titulo: 'Alças do Bag estourou no Embarque Belo Horizonte',
      descricaoDesvio: 'Desvio teste',
      emitente: 'filipe.almeida',
      status: 'EM INVESTIGAÇÃO',
      workflowStage: 'investigacao',
      tipo: 'NC'
    },
    {
      id: 'nc-2',
      numRegistro: 'NC/AC-02/2026',
      titulo: 'Guia para a PILHA SIMPLES + ENSAQUE + SAIDA DE CAF...',
      descricaoDesvio: 'Desvio teste 2',
      emitente: 'willian',
      status: 'ABERTA',
      workflowStage: 'aberto',
      tipo: 'NC'
    },
    {
      id: 'nc-3',
      numRegistro: 'NC/AC-03/2026',
      titulo: 'Baixa produtividade no Rebenefício...',
      descricaoDesvio: 'Desvio teste 3',
      emitente: 'willian',
      status: 'ABERTA',
      workflowStage: 'aberto',
      tipo: 'NC'
    },
    {
      id: 'nc-4',
      numRegistro: 'NC/AC-04/2026',
      titulo: 'Baixa produtividade nos dias 31/10 e 03/11',
      descricaoDesvio: 'Desvio teste 4',
      emitente: 'marcos.lima',
      status: 'ABERTA',
      workflowStage: 'aberto',
      tipo: 'NC'
    }
  ];

  await t.test('1. Total de registros em Lista e Cards (4) deve ser exatamente igual ao total no Kanban (4)', () => {
    const colunas: Record<string, number> = {
      ABERTA: 0,
      INVESTIGACAO: 0,
      PLANO_ACAO: 0,
      EXECUCAO: 0,
      EFICACIA: 0,
      ENCERRADA: 0
    };

    mockRecords.forEach(r => {
      const colId = getKanbanColIdForRecord(r as NcAc2Record);
      colunas[colId] = (colunas[colId] || 0) + 1;
    });

    const totalNoKanban = Object.values(colunas).reduce((acc, curr) => acc + curr, 0);

    assert.strictEqual(mockRecords.length, 4, 'Lista e Cards possuem 4 itens');
    assert.strictEqual(totalNoKanban, 4, 'Kanban deve possuir exatamente 4 itens');
    assert.strictEqual(colunas['ABERTA'], 3, 'Coluna Aberta deve ter 3 itens');
    assert.strictEqual(colunas['INVESTIGACAO'], 1, 'Coluna Em Investigação deve ter 1 item (NC/AC-01/2026)');
  });

  await t.test('2. Registros com EM INVESTIGAÇÃO e EM ANÁLISE são mapeados para a coluna INVESTIGACAO', () => {
    const r1 = { status: 'EM INVESTIGAÇÃO' } as NcAc2Record;
    const r2 = { status: 'EM ANÁLISE' } as NcAc2Record;
    const r3 = { workflowStage: 'analise_causa' } as NcAc2Record;
    const r4 = { workflowStage: 'investigacao' } as NcAc2Record;

    assert.strictEqual(getKanbanColIdForRecord(r1), 'INVESTIGACAO');
    assert.strictEqual(getKanbanColIdForRecord(r2), 'INVESTIGACAO');
    assert.strictEqual(getKanbanColIdForRecord(r3), 'INVESTIGACAO');
    assert.strictEqual(getKanbanColIdForRecord(r4), 'INVESTIGACAO');
  });

  await t.test('3. Registros de Plano de Ação são mapeados para a coluna PLANO_ACAO', () => {
    const r1 = { status: 'PLANO DE AÇÃO' } as NcAc2Record;
    const r2 = { status: 'EM PLANO DE AÇÃO' } as NcAc2Record;
    const r3 = { workflowStage: 'plano_5w2h' } as NcAc2Record;

    assert.strictEqual(getKanbanColIdForRecord(r1), 'PLANO_ACAO');
    assert.strictEqual(getKanbanColIdForRecord(r2), 'PLANO_ACAO');
    assert.strictEqual(getKanbanColIdForRecord(r3), 'PLANO_ACAO');
  });
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { TipoOperacaoPatio, VeiculoPatio, isOperacaoContainer } from '../src/components/patioLogistica/types';

test('1. TipoOperacaoPatio aceita "A Definir" como valor padrão e neutro', () => {
  const operacaoDefinir: TipoOperacaoPatio = 'A Definir';
  assert.strictEqual(operacaoDefinir, 'A Definir');
  // "A Definir" não deve ser tratado como contêiner
  assert.strictEqual(isOperacaoContainer(operacaoDefinir), false);
});

test('2. CadastrarEntradaModal: Remoção de Tipo de Operação, Cavalo Mecânico e Carreta / Reboque do JSX', () => {
  const modalPath = path.resolve(process.cwd(), 'src/components/patioLogistica/components/CadastrarEntradaModal.tsx');
  const content = fs.readFileSync(modalPath, 'utf-8');

  // Verifica que o label de placa foi atualizado para "Placa do Veículo/Cavalo *"
  assert.ok(
    content.includes('Placa do Veículo/Cavalo *'),
    'Deve conter o label renomeado "Placa do Veículo/Cavalo *"'
  );
  assert.strictEqual(
    content.includes('Placa do Veículo *'),
    false,
    'Não deve conter o label antigo "Placa do Veículo *"'
  );

  // Verifica exclusão dos campos de Cavalo Mecânico e Carreta / Reboque
  assert.strictEqual(
    content.includes('Cavalo Mecânico'),
    false,
    'Não deve conter o campo "Cavalo Mecânico"'
  );
  assert.strictEqual(
    content.includes('Carreta / Reboque'),
    false,
    'Não deve conter o campo "Carreta / Reboque"'
  );

  // Verifica que o select de "Tipo de Operação *" foi removido do formulário
  assert.strictEqual(
    content.includes('Tipo de Operação *'),
    false,
    'Não deve conter o select/campo "Tipo de Operação *"'
  );

  // Verifica que o banner superior de pré-seleção/alteração de operação foi removido
  assert.strictEqual(
    content.includes('Alterar Operação'),
    false,
    'Não deve conter banner com "Alterar Operação"'
  );

  // Verifica presença do campo Tipo de produto/carga e do botão oficial
  assert.ok(
    content.includes('Tipo de produto/carga *'),
    'Deve conter o campo "Tipo de produto/carga *"'
  );
  assert.ok(
    content.includes('Confirmar Entrada e Abrir Checklist ➔'),
    'Deve conter o botão de submissão "Confirmar Entrada e Abrir Checklist ➔"'
  );
});

test('3. Estrutura do Veículo gerado para entrada da Portaria', () => {
  const mockEntrada: VeiculoPatio = {
    id: 'patio_test_123',
    placa: 'BRA2E19',
    cavalo: undefined,
    carreta: undefined,
    motorista: 'João da Silva',
    transportadora: 'Transportes Expresso',
    operacao: 'A Definir',
    tipoProdutoCarga: 'Café',
    forracao: 'Sim',
    embarcadorExigeValidacao: false,
    status: 'Portaria',
    bloqueado: false,
    dataEntrada: '2026-11-18',
    horaEntrada: '15:30',
    fotos: [],
    checklistsConcluidos: {},
    criadoEm: new Date().toISOString()
  };

  assert.strictEqual(mockEntrada.operacao, 'A Definir');
  assert.strictEqual(mockEntrada.cavalo, undefined);
  assert.strictEqual(mockEntrada.carreta, undefined);
  assert.strictEqual(mockEntrada.status, 'Portaria');
  assert.strictEqual(isOperacaoContainer(mockEntrada.operacao), false);
});

test('4. PatioGestaoTab usa CadastrarEntradaModal e não contém formulário legado em 2 passos', () => {
  const tabPath = path.resolve(process.cwd(), 'src/components/patioLogistica/tabs/PatioGestaoTab.tsx');
  const content = fs.readFileSync(tabPath, 'utf-8');

  assert.ok(
    content.includes('<CadastrarEntradaModal'),
    'PatioGestaoTab deve utilizar o componente unificado CadastrarEntradaModal'
  );
  assert.strictEqual(
    content.includes('passoCadastro'),
    false,
    'PatioGestaoTab não deve mais conter o estado legado passoCadastro'
  );
  assert.strictEqual(
    content.includes('Passo 2 de 2: Dados do Veículo e Motorista'),
    false,
    'PatioGestaoTab não deve conter textos legados de Passo 2 de 2'
  );
});

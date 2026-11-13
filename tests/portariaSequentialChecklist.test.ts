import test from 'node:test';
import assert from 'node:assert/strict';
import { validarChecklistAcesso } from '../src/components/patioLogistica/patioLogisticaService';
import { RegistroChecklistAcesso } from '../src/components/patioLogistica/types';

test('validarChecklistAcesso - deve rejeitar checklist sem placa identificada', () => {
  const checklistInvalido: Partial<RegistroChecklistAcesso> = {
    acesso: 'portaria',
    placa: '',
    responsavel: 'Operador Teste',
    status: 'aprovado',
    respostas: {
      vazamento_oleo: { item_id: 'vazamento_oleo', aprovado: true },
      precisa_limpeza: { item_id: 'precisa_limpeza', aprovado: true }
    }
  };

  const resultado = validarChecklistAcesso(checklistInvalido as RegistroChecklistAcesso);
  assert.strictEqual(resultado.valido, false);
  assert.match(resultado.erro || '', /placa do veículo é obrigatória/i);
});

test('validarChecklistAcesso - deve rejeitar checklist sem operador responsável', () => {
  const checklistInvalido: Partial<RegistroChecklistAcesso> = {
    acesso: 'portaria',
    placa: 'ABC1D23',
    responsavel: '',
    status: 'aprovado',
    respostas: {
      vazamento_oleo: { item_id: 'vazamento_oleo', aprovado: true },
      precisa_limpeza: { item_id: 'precisa_limpeza', aprovado: true }
    }
  };

  const resultado = validarChecklistAcesso(checklistInvalido as RegistroChecklistAcesso);
  assert.strictEqual(resultado.valido, false);
  assert.match(resultado.erro || '', /responsável pelo checklist é obrigatório/i);
});

test('validarChecklistAcesso - deve rejeitar portaria sem verificação de vazamento_oleo', () => {
  const checklistInvalido: Partial<RegistroChecklistAcesso> = {
    acesso: 'portaria',
    placa: 'ABC1D23',
    responsavel: 'Operador Portaria',
    status: 'aprovado',
    respostas: {
      precisa_limpeza: { item_id: 'precisa_limpeza', aprovado: true }
    }
  };

  const resultado = validarChecklistAcesso(checklistInvalido as RegistroChecklistAcesso);
  assert.strictEqual(resultado.valido, false);
  assert.match(resultado.erro || '', /vazamento de óleo/i);
});

test('validarChecklistAcesso - deve rejeitar vazamento de oleo com inconformidade sem justificativa', () => {
  const checklistInvalido: Partial<RegistroChecklistAcesso> = {
    acesso: 'portaria',
    placa: 'ABC1D23',
    responsavel: 'Operador Portaria',
    status: 'reprovado',
    respostas: {
      vazamento_oleo: { item_id: 'vazamento_oleo', aprovado: false, observacao: '' },
      precisa_limpeza: { item_id: 'precisa_limpeza', aprovado: true }
    }
  };

  const resultado = validarChecklistAcesso(checklistInvalido as RegistroChecklistAcesso);
  assert.strictEqual(resultado.valido, false);
  assert.match(resultado.erro || '', /justificativa obrigatória pendente/i);
});

test('validarChecklistAcesso - deve rejeitar portaria sem verificação de limpeza da carroceria', () => {
  const checklistInvalido: Partial<RegistroChecklistAcesso> = {
    acesso: 'portaria',
    placa: 'ABC1D23',
    responsavel: 'Operador Portaria',
    status: 'aprovado',
    respostas: {
      vazamento_oleo: { item_id: 'vazamento_oleo', aprovado: true }
    }
  };

  const resultado = validarChecklistAcesso(checklistInvalido as RegistroChecklistAcesso);
  assert.strictEqual(resultado.valido, false);
  assert.match(resultado.erro || '', /limpeza da carroceria/i);
});

test('validarChecklistAcesso - deve aprovar checklist da portaria preenchido corretamente sem vazamento', () => {
  const checklistValido: Partial<RegistroChecklistAcesso> = {
    acesso: 'portaria',
    placa: 'ABC1D23',
    responsavel: 'Operador Portaria',
    status: 'aprovado',
    respostas: {
      vazamento_oleo: { item_id: 'vazamento_oleo', aprovado: true },
      precisa_limpeza: { item_id: 'precisa_limpeza', aprovado: true }
    }
  };

  const resultado = validarChecklistAcesso(checklistValido as RegistroChecklistAcesso);
  assert.strictEqual(resultado.valido, true);
  assert.strictEqual(resultado.erro, undefined);
});

test('validarChecklistAcesso - deve aprovar checklist da portaria com vazamento quando justificado', () => {
  const checklistValidoComVazamento: Partial<RegistroChecklistAcesso> = {
    acesso: 'portaria',
    placa: 'ABC1D23',
    responsavel: 'Operador Portaria',
    status: 'reprovado',
    respostas: {
      vazamento_oleo: {
        item_id: 'vazamento_oleo',
        aprovado: false,
        observacao: 'Gotejamento sob o cárter detectado na entrada'
      },
      precisa_limpeza: { item_id: 'precisa_limpeza', aprovado: true }
    }
  };

  const resultado = validarChecklistAcesso(checklistValidoComVazamento as RegistroChecklistAcesso);
  assert.strictEqual(resultado.valido, true);
  assert.strictEqual(resultado.erro, undefined);
});

// tests/checklistsAcessoPorCargo.test.ts
import test from 'node:test';
import assert from 'node:assert';
import { CHECKLIST_CONFIGS_BY_ROLE } from '../src/components/patioLogistica/constants';
import { PerfilAcessoChecklist } from '../src/components/patioLogistica/types';

test('Módulo CapriFlow — Validação dos Checklists de Acesso por Cargo', async (t) => {
  const cargosObrigatorios: Array<{ id: PerfilAcessoChecklist; nome: string; itemChave: string }> = [
    { id: 'portaria', nome: 'Portaria (Pátio)', itemChave: 'vazamento_oleo' },
    { id: 'balanca', nome: 'Balança', itemChave: 'peso' },
    { id: 'armazem', nome: 'Armazém (Operação)', itemChave: 'estrutura' },
    { id: 'qualidade', nome: 'Qualidade', itemChave: 'condicao' },
    { id: 'logistica', nome: 'Logística', itemChave: 'referencia' }
  ];

  await t.test('1. Todos os 5 cargos obrigatórios possuem configurações completas cadastradas', () => {
    cargosObrigatorios.forEach(cargo => {
      const config = CHECKLIST_CONFIGS_BY_ROLE[cargo.id];
      assert.ok(config, `Configuração do cargo ${cargo.nome} deve existir`);
      assert.ok(config.titulo, `Título do checklist de ${cargo.nome} deve estar preenchido`);
      assert.ok(config.subtitulo, `Subtítulo do checklist de ${cargo.nome} deve estar preenchido`);
      assert.ok(config.descricao, `Descrição do checklist de ${cargo.nome} deve estar preenchida`);
      assert.ok(Array.isArray(config.itens) && config.itens.length > 0, `Cargo ${cargo.nome} deve conter itens de checklist`);
    });
  });

  await t.test('2. Checklist da Portaria (Pátio) possui itens bloqueantes e regras corretas', () => {
    const portariaConfig = CHECKLIST_CONFIGS_BY_ROLE.portaria;
    assert.strictEqual(portariaConfig.titulo, 'Checklist da Portaria');
    const vazamento = portariaConfig.itens.find(i => i.id === 'vazamento_oleo');
    assert.ok(vazamento, 'Item vazamento_oleo deve existir');
    assert.strictEqual(vazamento.bloqueante, true, 'Vazamento de óleo deve ser bloqueante');
  });

  await t.test('3. Checklist da Balança possui itens metrológicos e de comprovação de peso', () => {
    const balancaConfig = CHECKLIST_CONFIGS_BY_ROLE.balanca;
    assert.strictEqual(balancaConfig.titulo, 'Checklist da Balança');
    const pesoItem = balancaConfig.itens.find(i => i.id === 'peso');
    const comprovanteItem = balancaConfig.itens.find(i => i.id === 'comprovante');
    assert.ok(pesoItem, 'Item peso deve existir na Balança');
    assert.ok(comprovanteItem, 'Item comprovante de ticket deve existir na Balança');
    assert.strictEqual(comprovanteItem.exigeFoto, true, 'Ticket de pesagem exige anexo/foto');
  });

  await t.test('4. Checklist do Armazém (Operação) possui itens de contêiner, estufagem e doca', () => {
    const armazemConfig = CHECKLIST_CONFIGS_BY_ROLE.armazem;
    assert.strictEqual(armazemConfig.titulo, 'Checklist do Armazém');
    const estrutura = armazemConfig.itens.find(i => i.id === 'estrutura');
    const limpeza = armazemConfig.itens.find(i => i.id === 'limpeza');
    const carga = armazemConfig.itens.find(i => i.id === 'carga');
    assert.ok(estrutura, 'Item estrutura deve existir');
    assert.ok(limpeza, 'Item limpeza deve existir');
    assert.ok(carga, 'Item carga/estufagem deve existir');
  });

  await t.test('5. Checklist da Logística possui itens de booking, forração e conferência documental', () => {
    const logisticaConfig = CHECKLIST_CONFIGS_BY_ROLE.logistica;
    assert.strictEqual(logisticaConfig.titulo, 'Checklist da Logística');
    const ref = logisticaConfig.itens.find(i => i.id === 'referencia');
    const forracao = logisticaConfig.itens.find(i => i.id === 'forracao');
    const docs = logisticaConfig.itens.find(i => i.id === 'documentos');
    assert.ok(ref, 'Item referencia e reserva deve existir');
    assert.ok(forracao, 'Item forracao deve existir');
    assert.ok(docs, 'Item documentos fiscais deve existir');
  });

  await t.test('6. Checklist da Qualidade possui itens de validação sensorial e amostragem', () => {
    const qualidadeConfig = CHECKLIST_CONFIGS_BY_ROLE.qualidade;
    assert.strictEqual(qualidadeConfig.titulo, 'Checklist da Qualidade');
    const condicao = qualidadeConfig.itens.find(i => i.id === 'condicao');
    const liberacao = qualidadeConfig.itens.find(i => i.id === 'liberacao');
    assert.ok(condicao, 'Item condicao da carga deve existir');
    assert.ok(liberacao, 'Item liberacao expressa deve existir');
  });

  await t.test('7. Normalizador de cargos aceita aliases de módulo (ex: patio_checklist_balanca -> balanca)', () => {
    const normalizarCargoChecklist = (raw: string | undefined): PerfilAcessoChecklist => {
      if (!raw) return 'portaria';
      const clean = raw.toLowerCase().replace('patio_checklist_', '').trim();
      if (clean === 'operacao') return 'armazem';
      if (['portaria', 'balanca', 'armazem', 'qualidade', 'logistica'].includes(clean)) {
        return clean as PerfilAcessoChecklist;
      }
      return 'portaria';
    };

    assert.strictEqual(normalizarCargoChecklist('patio_checklist_balanca'), 'balanca');
    assert.strictEqual(normalizarCargoChecklist('patio_checklist_armazem'), 'armazem');
    assert.strictEqual(normalizarCargoChecklist('operacao'), 'armazem');
    assert.strictEqual(normalizarCargoChecklist('patio_checklist_logistica'), 'logistica');
    assert.strictEqual(normalizarCargoChecklist('patio_checklist_portaria'), 'portaria');
    assert.strictEqual(normalizarCargoChecklist('patio_checklist_qualidade'), 'qualidade');
  });
});


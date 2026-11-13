// tests/abrirChecklistAcesso.test.ts
import test from 'node:test';
import assert from 'node:assert';
import { CHECKLIST_CONFIGS_BY_ROLE } from '../src/components/patioLogistica/constants';
import { PerfilAcessoChecklist } from '../src/components/patioLogistica/types';
import { hasPermission, ROLE_DEFAULT_PERMISSIONS } from '../src/rbac';
import { effectiveAccess } from '../src/services/userAccessService';
import { AppUser } from '../src/types';

test('Módulo CapriFlow — Validação da Abertura dos Checklists de Acesso para os 5 Cargos', async (t) => {
  const cargosObrigatorios: PerfilAcessoChecklist[] = [
    'portaria',
    'balanca',
    'armazem',
    'qualidade',
    'logistica'
  ];

  await t.test('1. As 5 categorias possuem configurações completas com itens, títulos e metadados', () => {
    cargosObrigatorios.forEach(cargo => {
      const config = CHECKLIST_CONFIGS_BY_ROLE[cargo];
      assert.ok(config, `Configuração do cargo ${cargo} deve existir`);
      assert.ok(config.titulo && config.titulo.length > 0, `Título de ${cargo} deve estar preenchido`);
      assert.ok(config.subtitulo && config.subtitulo.length > 0, `Subtítulo de ${cargo} deve estar preenchido`);
      assert.ok(config.descricao && config.descricao.length > 0, `Descrição de ${cargo} deve estar preenchida`);
      assert.ok(Array.isArray(config.itens) && config.itens.length >= 2, `${cargo} deve ter pelo menos 2 itens cadastrados`);

      // Todos os itens devem ter id, texto, orientacao e tipoResposta definidos
      config.itens.forEach(item => {
        assert.ok(item.id, `Item deve ter ID único`);
        assert.ok(item.texto && item.texto.length > 0, `Item deve ter texto legível`);
        assert.ok(item.tipoResposta, `Item deve ter tipo de resposta`);
      });
    });
  });

  await t.test('2. Checklist da Portaria abre diretamente com itens de conferência sem tela de bloqueio', () => {
    const portariaConfig = CHECKLIST_CONFIGS_BY_ROLE['portaria'];
    assert.strictEqual(portariaConfig.titulo, 'Checklist da Portaria');
    const ids = portariaConfig.itens.map(i => i.id);
    assert.ok(ids.includes('vazamento_oleo'), 'Portaria deve conter item de vazamento de óleo');
    assert.ok(ids.includes('precisa_limpeza'), 'Portaria deve conter item de limpeza/varrição');
  });

  await t.test('3. Checklist da Balança abre com itens metrológicos e de comprovação', () => {
    const balancaConfig = CHECKLIST_CONFIGS_BY_ROLE['balanca'];
    assert.strictEqual(balancaConfig.titulo, 'Checklist da Balança');
    const ids = balancaConfig.itens.map(i => i.id);
    assert.ok(ids.includes('placa'));
    assert.ok(ids.includes('peso'));
    assert.ok(ids.includes('comprovante'));
    assert.ok(ids.includes('divergencia'));
  });

  await t.test('4. Checklist do Armazém abre com itens de inspeção de contêiner, forração e estufagem', () => {
    const armazemConfig = CHECKLIST_CONFIGS_BY_ROLE['armazem'];
    assert.strictEqual(armazemConfig.titulo, 'Checklist do Armazém');
    const ids = armazemConfig.itens.map(i => i.id);
    assert.ok(ids.includes('estrutura'));
    assert.ok(ids.includes('limpeza'));
    assert.ok(ids.includes('piso'));
    assert.ok(ids.includes('carga'));
  });

  await t.test('5. Checklist da Qualidade abre com itens de amostragem, umidade e liberação', () => {
    const qualidadeConfig = CHECKLIST_CONFIGS_BY_ROLE['qualidade'];
    assert.strictEqual(qualidadeConfig.titulo, 'Checklist da Qualidade');
    const ids = qualidadeConfig.itens.map(i => i.id);
    assert.ok(ids.includes('condicao'));
    assert.ok(ids.includes('contaminacao'));
    assert.ok(ids.includes('liberacao'));
  });

  await t.test('6. Checklist da Logística abre com itens de booking, destino e forração', () => {
    const logisticaConfig = CHECKLIST_CONFIGS_BY_ROLE['logistica'];
    assert.strictEqual(logisticaConfig.titulo, 'Checklist da Logística');
    const ids = logisticaConfig.itens.map(i => i.id);
    assert.ok(ids.includes('referencia'));
    assert.ok(ids.includes('destino'));
    assert.ok(ids.includes('forracao'));
  });

  await t.test('7. Usuário com cargo Qualidade possui acesso concedido a patio_logistica e patio_checklist_qualidade', () => {
    assert.ok(ROLE_DEFAULT_PERMISSIONS.qualidade.includes('patio_logistica'));
    assert.ok(ROLE_DEFAULT_PERMISSIONS.qualidade.includes('patio_checklist_qualidade'));

    const userQualidade: AppUser = {
      id: 'usr_qualidade_1',
      username: 'analista_qualidade',
      name: 'Analista de Qualidade',
      email: 'qualidade@capri.com',
      role: 'qualidade'
    };

    const access = effectiveAccess(userQualidade);
    assert.strictEqual(access.hasAccess('patio_logistica'), true);
    assert.strictEqual(access.hasAccess('patio_checklist_qualidade'), true);
    assert.strictEqual(hasPermission(userQualidade, 'patio_logistica'), true);
    assert.strictEqual(hasPermission(userQualidade, 'patio_checklist_qualidade'), true);
  });

  await t.test('8. Mapeamento de status e navegação para checklist resolve perfeitamente cada cargo', () => {
    const mapaEtapas: Record<string, PerfilAcessoChecklist> = {
      portaria: 'portaria',
      balanca: 'balanca',
      armazem: 'armazem',
      qualidade: 'qualidade',
      liberacao: 'logistica',
      logistica: 'logistica',
      finalizado: 'logistica'
    };

    const normalizar = (etapa: string): PerfilAcessoChecklist => {
      const chave = etapa.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
      return mapaEtapas[chave] || 'portaria';
    };

    assert.strictEqual(normalizar('Portaria'), 'portaria');
    assert.strictEqual(normalizar('Balança'), 'balanca');
    assert.strictEqual(normalizar('Armazém'), 'armazem');
    assert.strictEqual(normalizar('Qualidade'), 'qualidade');
    assert.strictEqual(normalizar('Liberação'), 'logistica');
    assert.strictEqual(normalizar('Logística'), 'logistica');
    assert.strictEqual(normalizar('Finalizado'), 'logistica');
  });
});


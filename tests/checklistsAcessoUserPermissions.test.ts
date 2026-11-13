// tests/checklistsAcessoUserPermissions.test.ts
import test from 'node:test';
import assert from 'node:assert';
import {
  NAVIGATION_GROUPS,
  NAVIGATION_CONFIG,
  getPermissionNodes,
  normalizeNavigationId
} from '../src/constants/navigationConfig';
import {
  extractAllowedModulesFromUser,
  getOperationalModules,
  effectiveAccess,
  convertAllowedModulesToPermissions
} from '../src/services/userAccessService';
import { AppUser } from '../src/types';

test('Gestão de Usuários — Exibição e Edição de Checklists de Acesso em Permissões', async (t) => {
  await t.test('1. A nova categoria CHECKLISTS DE ACESSO deve existir em NAVIGATION_GROUPS', () => {
    const group = NAVIGATION_GROUPS.find(g => g.key === 'checklists_acesso');
    assert.ok(group, 'A categoria checklists_acesso deve estar presente');
    assert.strictEqual(group.label, 'Checklists de Acesso', 'O rótulo deve ser "Checklists de Acesso"');
  });

  await t.test('2. As 5 opções solicitadas devem estar cadastradas no grupo checklists_acesso', () => {
    const items = NAVIGATION_CONFIG.filter(item => item.group === 'checklists_acesso' && item.permissionNode);
    assert.strictEqual(items.length, 5, 'Devem existir exatamente 5 opções');

    const expectedLabels = ['Portaria', 'Logística', 'Qualidade', 'Armazém', 'Balança'];
    const currentLabels = items.map(i => i.label);
    assert.deepStrictEqual(currentLabels, expectedLabels, 'As 5 opções devem ser exatamente Portaria, Logística, Qualidade, Armazém, Balança');

    const expectedIds = [
      'patio_checklist_portaria',
      'patio_checklist_logistica',
      'patio_checklist_qualidade',
      'patio_checklist_armazem',
      'patio_checklist_balanca'
    ];
    const currentIds = items.map(i => i.id);
    assert.deepStrictEqual(currentIds, expectedIds, 'Os identificadores devem bater exatamente com as permissões do sistema');
  });

  await t.test('3. getPermissionNodes deve expor os 5 checklists como nós liberáveis na Gestão de Usuários', () => {
    const nodes = getPermissionNodes();
    const checklistNodes = nodes.filter(n => n.group === 'checklists_acesso');
    assert.strictEqual(checklistNodes.length, 5, 'Todos os 5 itens devem ser permissionNode: true');
  });

  await t.test('4. Teste de Fluxo: Liberar SOMENTE Portaria e confirmar isolamento', () => {
    const testUser: AppUser = {
      id: 'user-teste-portaria-123',
      username: 'operador.portaria',
      name: 'Operador da Portaria',
      email: 'portaria@caprinexus.com.br',
      role: 'requester',
      status: 'Ativo',
      useCustomPermissions: true,
      allowedModules: ['patio_checklist_portaria'],
      permissions: convertAllowedModulesToPermissions(['patio_checklist_portaria'])
    };

    // 1. Extração ao abrir o modal de permissões
    const extracted = extractAllowedModulesFromUser(testUser);
    assert.ok(extracted.allowedModules.includes('patio_checklist_portaria'), 'Portaria deve estar na lista de liberados');
    assert.strictEqual(extracted.allowedModules.includes('patio_checklist_logistica'), false, 'Logística deve estar bloqueada');
    assert.strictEqual(extracted.allowedModules.includes('patio_checklist_qualidade'), false, 'Qualidade deve estar bloqueada');
    assert.strictEqual(extracted.allowedModules.includes('patio_checklist_armazem'), false, 'Armazém deve estar bloqueado');
    assert.strictEqual(extracted.allowedModules.includes('patio_checklist_balanca'), false, 'Balança deve estar bloqueada');

    // 2. Resolução efetiva de acesso para navegação e renderização da tela
    const access = effectiveAccess(testUser);
    assert.strictEqual(access.hasAccess('patio_checklist_portaria'), true, 'Usuário tem acesso a Portaria');
    assert.strictEqual(access.hasAccess('patio_checklist_balanca'), false, 'Usuário NÃO tem acesso a Balança');
    assert.strictEqual(access.hasAccess('patio_checklist_armazem'), false, 'Usuário NÃO tem acesso a Armazém');
    assert.strictEqual(access.hasAccess('patio_checklist_qualidade'), false, 'Usuário NÃO tem acesso a Qualidade');
    assert.strictEqual(access.hasAccess('patio_checklist_logistica'), false, 'Usuário NÃO tem acesso a Logística');
    assert.strictEqual(access.hasAccess('patio_logistica'), true, 'Usuário tem acesso ao portal pai Pátio e Logística');
  });

  await t.test('5. Teste de Fluxo: Desmarcar Portaria e liberar Balança e Armazém', () => {
    const updatedUser: AppUser = {
      id: 'user-teste-balanca-456',
      username: 'operador.balanca',
      name: 'Operador da Balança e Armazém',
      email: 'balanca@caprinexus.com.br',
      role: 'requester',
      status: 'Ativo',
      useCustomPermissions: true,
      allowedModules: ['patio_checklist_balanca', 'patio_checklist_armazem'],
      permissions: convertAllowedModulesToPermissions(['patio_checklist_balanca', 'patio_checklist_armazem'])
    };

    const extracted = extractAllowedModulesFromUser(updatedUser);
    assert.strictEqual(extracted.allowedModules.includes('patio_checklist_portaria'), false, 'Portaria desmarcada');
    assert.strictEqual(extracted.allowedModules.includes('patio_checklist_balanca'), true, 'Balança marcada');
    assert.strictEqual(extracted.allowedModules.includes('patio_checklist_armazem'), true, 'Armazém marcado');
    assert.strictEqual(extracted.allowedModules.includes('patio_checklist_logistica'), false, 'Logística desmarcada');
    assert.strictEqual(extracted.allowedModules.includes('patio_checklist_qualidade'), false, 'Qualidade desmarcada');

    const access = effectiveAccess(updatedUser);
    assert.strictEqual(access.hasAccess('patio_checklist_balanca'), true);
    assert.strictEqual(access.hasAccess('patio_checklist_armazem'), true);
    assert.strictEqual(access.hasAccess('patio_checklist_portaria'), false);
  });
});


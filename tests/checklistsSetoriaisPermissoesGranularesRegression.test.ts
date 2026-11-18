import { test } from 'node:test';
import assert from 'node:assert/strict';

import { 
  buildDynamicSidebarPermissionTree,
  SYSTEM_MODULES,
  ROLE_DEFAULT_PERMISSIONS,
  effectiveAccess
} from '../src/rbac';
import { 
  NAVIGATION_CONFIG, 
  getPermissionNodes 
} from '../src/constants/navigationConfig';
import { 
  convertAllowedModulesToPermissions,
  getOperationalModules 
} from '../src/services/userAccessService';
import { AppUser } from '../src/types';

test('1. Permissões de Checklist Setoriais: Existência de todas as 5 chaves no NAVIGATION_CONFIG', () => {
  const checklistKeys = [
    'patio_checklist_portaria',
    'patio_checklist_logistica',
    'patio_checklist_qualidade',
    'patio_checklist_armazem',
    'patio_checklist_balanca'
  ];

  const permissionNodes = getPermissionNodes();
  const permissionNodeIds = permissionNodes.map(n => n.id);

  checklistKeys.forEach(key => {
    assert.ok(
      permissionNodeIds.includes(key),
      `A chave de permissão "${key}" deve existir como permissionNode no NAVIGATION_CONFIG`
    );

    const config = NAVIGATION_CONFIG.find(item => item.id === key);
    assert.ok(config, `Configuração para "${key}" deve existir`);
    assert.strictEqual(config?.group, 'checklists_acesso');
    assert.strictEqual(config?.iconName, 'ShieldCheck');
    assert.ok(config?.label.startsWith('Checklist d'), `Label de "${key}" deve ser padronizado`);
  });
});

test('2. Permissões de Checklist Setoriais: SYSTEM_MODULES possui todos os 5 checklists configurados', () => {
  const checklistKeys = [
    'patio_checklist_portaria',
    'patio_checklist_logistica',
    'patio_checklist_qualidade',
    'patio_checklist_armazem',
    'patio_checklist_balanca'
  ];

  checklistKeys.forEach(key => {
    const sysMod = SYSTEM_MODULES.find(m => m.id === key);
    assert.ok(sysMod, `Módulo "${key}" deve existir no SYSTEM_MODULES`);
    assert.strictEqual(sysMod?.category, 'Operações Balança');
    assert.ok(sysMod?.label.startsWith('Checklist d'), `Label oficial de "${key}" deve ser "Checklist da/do..."`);
  });
});

test('3. Árvore de Permissões: buildDynamicSidebarPermissionTree gera nós raiz sob Operações Balança', () => {
  const fakeSidebarItems = [
    { view: 'patio_checklist_portaria', label: 'Checklist da Portaria', group: 'operacoes_balanca' },
    { view: 'patio_checklist_logistica', label: 'Checklist da Logística', group: 'operacoes_balanca' },
    { view: 'patio_checklist_qualidade', label: 'Checklist da Qualidade', group: 'operacoes_balanca' },
    { view: 'patio_checklist_armazem', label: 'Checklist do Armazém', group: 'operacoes_balanca' },
    { view: 'patio_checklist_balanca', label: 'Checklist da Balança', group: 'operacoes_balanca' }
  ];

  const tree = buildDynamicSidebarPermissionTree(fakeSidebarItems as any);
  const treeIds = tree.map(n => n.id);

  assert.ok(treeIds.includes('patio_checklist_portaria'), 'Portaria deve estar na árvore de permissões');
  assert.ok(treeIds.includes('patio_checklist_logistica'), 'Logística deve estar na árvore de permissões');
  assert.ok(treeIds.includes('patio_checklist_qualidade'), 'Qualidade deve estar na árvore de permissões');
  assert.ok(treeIds.includes('patio_checklist_armazem'), 'Armazém deve estar na árvore de permissões');
  assert.ok(treeIds.includes('patio_checklist_balanca'), 'Balança deve estar na árvore de permissões');

  const armazemNode = tree.find(n => n.id === 'patio_checklist_armazem');
  assert.strictEqual(armazemNode?.groupKey, 'operacoes_balanca');
  assert.strictEqual(armazemNode?.groupLabel, 'Operações Balança');
});

test('4. Controle Granular e Herança Automática de Pátio: Usuário com apenas Armazém', () => {
  const mockUser: AppUser = {
    id: 'user_armazem_only',
    username: 'operador.armazem',
    name: 'Operador Armazém',
    email: 'operador.armazem@caprinexus.local',
    role: 'requester',
    status: 'Ativo',
    useCustomPermissions: true,
    allowedModules: ['patio_checklist_armazem'],
    permissions: {
      patio_checklist_armazem: ['view', 'create', 'edit']
    }
  };

  const access = effectiveAccess(mockUser);

  // Deve ter acesso garantido ao Armazém
  assert.strictEqual(access.hasAccess('patio_checklist_armazem'), true);
  // Deve ter recebido herança automática de patio_logistica para navegar ao módulo
  assert.strictEqual(access.hasAccess('patio_logistica'), true);

  // NÃO deve ter acesso aos demais checklists
  assert.strictEqual(access.hasAccess('patio_checklist_portaria'), false);
  assert.strictEqual(access.hasAccess('patio_checklist_balanca'), false);
  assert.strictEqual(access.hasAccess('patio_checklist_qualidade'), false);
  assert.strictEqual(access.hasAccess('patio_checklist_logistica'), false);
});

test('5. Controle Granular: Usuário com múltiplos checklists liberados (Qualidade + Logística)', () => {
  const mockUser: AppUser = {
    id: 'user_multi_chk',
    username: 'auditor.qualidade',
    name: 'Auditor Qualidade e Logística',
    email: 'auditor@caprinexus.local',
    role: 'requester',
    status: 'Ativo',
    useCustomPermissions: true,
    allowedModules: ['patio_checklist_qualidade', 'patio_checklist_logistica'],
    permissions: {
      patio_checklist_qualidade: ['view', 'create'],
      patio_checklist_logistica: ['view', 'create']
    }
  };

  const access = effectiveAccess(mockUser);

  assert.strictEqual(access.hasAccess('patio_checklist_qualidade'), true);
  assert.strictEqual(access.hasAccess('patio_checklist_logistica'), true);
  assert.strictEqual(access.hasAccess('patio_logistica'), true);

  assert.strictEqual(access.hasAccess('patio_checklist_portaria'), false);
  assert.strictEqual(access.hasAccess('patio_checklist_balanca'), false);
  assert.strictEqual(access.hasAccess('patio_checklist_armazem'), false);
});

test('6. Conversão de Permissões: convertAllowedModulesToPermissions mapeia todas as chaves corretamente', () => {
  const allowed = [
    'patio_checklist_portaria',
    'patio_checklist_balanca',
    'patio_checklist_armazem',
    'patio_checklist_qualidade',
    'patio_checklist_logistica'
  ];

  const perms = convertAllowedModulesToPermissions(allowed);

  allowed.forEach(key => {
    assert.ok(perms[key], `Permissões granulares de "${key}" devem existir`);
    assert.ok(perms[key].includes('view'), `Deve incluir "view" para "${key}"`);
    assert.ok(perms[key].includes('create'), `Deve incluir "create" para "${key}"`);
    assert.ok(perms[key].includes('edit'), `Deve incluir "edit" para "${key}"`);
  });
});

test('7. Filtro Operacional: getOperationalModules reconhece os 5 checklists como operacionais', () => {
  const modules = [
    'patio_checklist_portaria',
    'patio_checklist_logistica',
    'patio_checklist_qualidade',
    'patio_checklist_armazem',
    'patio_checklist_balanca',
    'modulo_inexistente_invalido'
  ];

  const operational = getOperationalModules(modules);

  assert.strictEqual(operational.length, 5);
  assert.ok(operational.includes('patio_checklist_portaria'));
  assert.ok(operational.includes('patio_checklist_logistica'));
  assert.ok(operational.includes('patio_checklist_qualidade'));
  assert.ok(operational.includes('patio_checklist_armazem'));
  assert.ok(operational.includes('patio_checklist_balanca'));
  assert.strictEqual(operational.includes('modulo_inexistente_invalido'), false);
});

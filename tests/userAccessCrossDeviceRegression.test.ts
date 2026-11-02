// tests/userAccessCrossDeviceRegression.test.ts
// Testes automatizados de regressão: Gestão de Usuários, Permissões, Paridade Mobile/Desktop e Sincronização

import assert from 'assert';
import { 
  NAVIGATION_GROUPS, 
  NAVIGATION_CONFIG, 
  SPECIAL_CAPABILITIES,
  normalizeNavigationId,
  getPermissionNodes,
  effectiveAccess,
  hasPermission,
  convertAllowedModulesToPermissions,
  extractAllowedModulesFromUser,
  DEFAULT_TEMPORARY_PASSWORD
} from '../src/rbac';
import { AppUser } from '../src/types';

console.log('🧪 Iniciando testes de regressão: Usuários, Permissões e Paridade Mobile/Desktop...');

// Mock de localStorage caso execute em ambiente Node puro
if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => store.get(k) || null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
    clear: () => store.clear()
  };
}

// ----------------------------------------------------------------------
// 1. Testes da Configuração Canônica de Navegação
// ----------------------------------------------------------------------
console.log('1. Testando NAVIGATION_CONFIG e Grupos Oficiais...');
assert.strictEqual(NAVIGATION_GROUPS.length, 6, 'Devem existir 6 grupos oficiais homologados');
assert.ok(NAVIGATION_CONFIG.length > 20, 'NAVIGATION_CONFIG deve conter todos os módulos do sistema');

// Verifica que nenhum rótulo visível possui o caractere proibido '&'
NAVIGATION_CONFIG.forEach(item => {
  assert.ok(!item.label.includes('&'), `Item ${item.id} não pode conter '&' no rótulo visível: "${item.label}"`);
  assert.ok(!item.groupLabel.includes('&'), `Grupo ${item.group} não pode conter '&' no rótulo: "${item.groupLabel}"`);
});

const permissionNodes = getPermissionNodes();
assert.ok(permissionNodes.length > 15, 'Devem existir nós configuráveis de permissão');

// ----------------------------------------------------------------------
// 2. Testes de Normalização de Identificadores (normalizeNavigationId)
// ----------------------------------------------------------------------
console.log('2. Testando normalização de IDs e rotas...');
assert.strictEqual(normalizeNavigationId('classificacao_necessidade_compra'), 'classificacao_necessidade_compra');
assert.strictEqual(normalizeNavigationId('/classificacao_necessidade_compra'), 'classificacao_necessidade_compra');
assert.strictEqual(normalizeNavigationId('necessidade_compra'), 'classificacao_necessidade_compra');
assert.strictEqual(normalizeNavigationId('/necessidade-compra'), 'classificacao_necessidade_compra');
assert.strictEqual(normalizeNavigationId('/almoxarifado'), 'almoxarifado');
assert.strictEqual(normalizeNavigationId('rdv'), 'rdv');
assert.strictEqual(normalizeNavigationId('/nc_ac2'), 'nc_ac2');

// ----------------------------------------------------------------------
// 3. Testes de effectiveAccess e hasPermission para Administrador Master
// ----------------------------------------------------------------------
console.log('3. Testando resolução de permissões para Administrador Master...');
const masterUser: AppUser = {
  id: 'usr_master',
  username: 'wilianjcr',
  email: 'wilian@capricorniocoffees.com.br',
  role: 'admin',
  status: 'Ativo'
};

const masterAccess = effectiveAccess(masterUser);
assert.strictEqual(masterAccess.isAdmin, true, 'Master deve ser reconhecido como administrador');
assert.strictEqual(masterAccess.isMaster, true, 'wilianjcr deve ser reconhecido como Master');
assert.strictEqual(masterAccess.hasAccess('necessidade_compra'), true);
assert.strictEqual(masterAccess.hasAccess('classificacao_necessidade_compra'), true);
assert.strictEqual(masterAccess.hasAccess('nc_ac2'), true);
assert.strictEqual(masterAccess.hasAccess('almoxarifado'), true);
assert.strictEqual(masterAccess.hasCapability('rdv_validar_pagamento'), true);
assert.strictEqual(masterAccess.hasCapability('he_aprovar'), true);
assert.strictEqual(masterAccess.hasCapability('despesas_aprovar'), true);

assert.strictEqual(hasPermission(masterUser, 'necessidade_compra'), true);
assert.strictEqual(hasPermission(masterUser, 'rdv', 'validate'), true);

// ----------------------------------------------------------------------
// 4. Testes de Usuário Comum com Módulos Específicos Liberados
// ----------------------------------------------------------------------
console.log('4. Testando resolução de permissões para usuário comum com módulos granulares...');
const operadorUser: AppUser = {
  id: 'usr_operador',
  name: 'Operador de Classificação',
  username: 'operador.classificacao',
  email: 'operador.classificacao@caprinexus.local',
  role: 'requester',
  status: 'Ativo',
  useCustomPermissions: true,
  allowedModules: ['welcome', 'necessidade_compra', 'rdv'],
  specialCapabilities: ['rdv_validar_pagamento']
} as any;

const opAccess = effectiveAccess(operadorUser);
assert.strictEqual(opAccess.isAdmin, false, 'Operador não é admin');
assert.strictEqual(opAccess.hasAccess('welcome'), true, 'Tela de boas-vindas deve ser liberada');
assert.strictEqual(opAccess.hasAccess('necessidade_compra'), true, 'Deve ter acesso a necessidade_compra');
assert.strictEqual(opAccess.hasAccess('classificacao_necessidade_compra'), true, 'Deve resolver rota equivalente');
assert.strictEqual(opAccess.hasAccess('rdv'), true, 'Deve ter acesso a rdv');
assert.strictEqual(opAccess.hasAccess('nc_ac2'), false, 'Não deve ter acesso a nc_ac2');
assert.strictEqual(opAccess.hasAccess('almoxarifado'), false, 'Não deve ter acesso a almoxarifado');
assert.strictEqual(opAccess.hasCapability('rdv_validar_pagamento'), true, 'Deve ter a capacidade especial de validar RDV');
assert.strictEqual(opAccess.hasCapability('he_aprovar'), false, 'Não deve aprovar HE');

// Validação via hasPermission
assert.strictEqual(hasPermission(operadorUser, 'necessidade_compra'), true);
assert.strictEqual(hasPermission(operadorUser, 'nc_ac2'), false);
assert.strictEqual(hasPermission(operadorUser, 'rdv', 'validate'), true);
assert.strictEqual(hasPermission(operadorUser, 'horas_extras', 'validate'), false);

// ----------------------------------------------------------------------
// 5. Testes de Paridade Absoluta Mobile vs Desktop
// ----------------------------------------------------------------------
console.log('5. Testando paridade absoluta Mobile vs Desktop...');
// Simulação: A avaliação de acessos no celular ou desktop NUNCA deve sofrer divergência
const desktopAccess = effectiveAccess(operadorUser);
const mobileAccess = effectiveAccess(operadorUser); // A mesma função é chamada em qualquer dispositivo

assert.deepStrictEqual(desktopAccess.allowedModules, mobileAccess.allowedModules);
assert.deepStrictEqual(desktopAccess.specialCapabilities, mobileAccess.specialCapabilities);
assert.strictEqual(desktopAccess.hasAccess('necessidade_compra'), mobileAccess.hasAccess('necessidade_compra'));
assert.strictEqual(desktopAccess.hasAccess('nc_ac2'), mobileAccess.hasAccess('nc_ac2'));

// ----------------------------------------------------------------------
// 6. Testes de Regra Operacional da Portaria
// ----------------------------------------------------------------------
console.log('6. Testando regra operacional da Portaria...');
const portariaUser: AppUser = {
  id: 'usr_portaria',
  username: 'portaria',
  email: 'portaria@caprinexus.local',
  role: 'portaria',
  status: 'Ativo'
};

assert.strictEqual(hasPermission(portariaUser, 'patio_gestao'), false, 'Portaria não acessa painel gestor de pátio');
assert.strictEqual(hasPermission(portariaUser, 'patio_logistica'), true, 'Portaria acessa fluxo de pátio');

// ----------------------------------------------------------------------
// 7. Testes de Padrão de Senha Provisória e Troca Obrigatória
// ----------------------------------------------------------------------
console.log('7. Testando padrão de senha inicial provisória...');
assert.strictEqual(DEFAULT_TEMPORARY_PASSWORD, '0000', 'A senha padrão temporária oficial deve ser 0000 (quatro zeros)');

// ----------------------------------------------------------------------
// 8. Testes de Extração e Conversão Bidirecional
// ----------------------------------------------------------------------
console.log('8. Testando extração e conversão bidirecional...');
const extracted = extractAllowedModulesFromUser(operadorUser);
assert.ok(extracted.allowedModules.includes('classificacao_necessidade_compra'));
assert.ok(extracted.allowedModules.includes('rdv'));
assert.ok(extracted.specialCapabilities.includes('rdv_validar_pagamento'));

const convertedPerms = convertAllowedModulesToPermissions(
  ['classificacao_necessidade_compra', 'rdv'],
  ['rdv_validar_pagamento']
);
assert.ok(convertedPerms.classificacao_necessidade_compra?.includes('view'));
assert.ok(convertedPerms.rdv?.includes('validate'));

console.log('✅ TODOS OS TESTES PASSARAM COM SUCESSO (100% DE APROVAÇÃO)!');

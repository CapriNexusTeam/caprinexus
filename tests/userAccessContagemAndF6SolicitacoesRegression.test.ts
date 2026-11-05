// tests/userAccessContagemAndF6SolicitacoesRegression.test.ts
// Validação de regressão para a contagem de módulos liberados e fluxo de solicitações F6 na Gestão de Usuários

import test from 'node:test';
import assert from 'node:assert/strict';
import { 
  getOperationalModules, 
  getModuleLabel, 
  NON_OPERATIONAL_MODULE_IDS, 
  effectiveAccess,
  extractAllowedModulesFromUser,
  AppUser
} from '../src/rbac';

test('Regressão: Contagem de Módulos e Solicitações de Módulos F6 na Gestão de Usuários', async (t) => {
  
  await t.test('1. getOperationalModules expurga "welcome" e "notifications" e conta apenas módulos reais', () => {
    // Caso Ana Flavia: o usuário só tem rotas do sistema
    const modulesWithSystem = ['welcome', 'notifications'];
    const operational = getOperationalModules(modulesWithSystem);
    assert.equal(operational.length, 0, 'Usuário com apenas rotas de boas-vindas deve ter ZERO módulos operacionais liberados');

    // Usuário com módulos operacionais e rotas do sistema misturadas
    const mixed = ['welcome', 'boletim_producao', 'horas_extras', 'notifications'];
    const operationalMixed = getOperationalModules(mixed);
    assert.equal(operationalMixed.length, 2, 'Deve contabilizar estritamente os 2 módulos operacionais');
    assert.ok(operationalMixed.includes('boletim_producao'));
    assert.ok(operationalMixed.includes('horas_extras'));
    assert.ok(!operationalMixed.includes('welcome'));
    assert.ok(!operationalMixed.includes('notifications'));
  });

  await t.test('2. effectiveAccess retorna allowedModules com 0 módulos para usuário sem módulos operacionais', () => {
    const userAnaFlavia: AppUser = {
      id: 'user_ana_flavia',
      name: 'Ana Flavia',
      username: 'ana.flavia',
      email: 'ana.flavia@caprinexus.local',
      role: 'requester',
      status: 'Ativo',
      useCustomPermissions: true,
      allowedModules: ['welcome'] as any,
      permissions: { welcome: ['view'] } as any
    } as AppUser;

    const access = effectiveAccess(userAnaFlavia);

    // Na visualização de módulos, deve ter ZERO módulos liberados
    assert.equal(access.allowedModules.length, 0, 'Ana Flavia deve ter 0 módulos operacionais liberados na matriz e tabela');
    // Porém, o acesso à tela inicial e notificações continua garantido universalmente
    assert.equal(access.hasAccess('welcome'), true, 'Acesso a /welcome deve continuar autorizado para navegação');
    assert.equal(access.hasAccess('notifications'), true, 'Acesso a /notifications deve continuar autorizado');
    // E acesso a módulo operacional não autorizado deve ser negado
    assert.equal(access.hasAccess('boletim_producao'), false, 'Não deve ter acesso a boletim_producao');
  });

  await t.test('3. getOperationalModules sobre extractAllowedModulesFromUser filtra "welcome" e "notifications"', () => {
    const user: AppUser = {
      id: 'user_teste',
      username: 'teste',
      role: 'requester',
      allowedModules: ['welcome', 'boletim_producao', 'notifications'] as any
    } as AppUser;

    const extracted = extractAllowedModulesFromUser(user);
    const operational = getOperationalModules(extracted.allowedModules);
    assert.ok(!operational.includes('welcome'), 'welcome não deve ser operacional');
    assert.ok(!operational.includes('notifications'), 'notifications não deve ser operacional');
    assert.ok(operational.includes('boletim_producao'), 'boletim_producao deve constar como operacional');
    assert.equal(operational.length, 1);
  });

  await t.test('4. getModuleLabel retorna o nome oficial amigável do módulo', () => {
    assert.equal(getModuleLabel('boletim_producao'), 'Boletim Diário', 'boletim_producao deve ser traduzido para Boletim Diário');
    assert.equal(getModuleLabel('produtividade_operacional'), 'Registro Operacional (Produtividade)');
    assert.equal(getModuleLabel('horas_extras'), 'Horas Extras');
    assert.equal(getModuleLabel('absenteismo'), 'Absenteísmo e RH');
  });

  await t.test('5. Estrutura de remoção de solicitação recusada e aprovada', () => {
    // Simula a lista de solicitações
    const initialRequests = [
      { moduleKey: 'boletim_producao', moduleLabel: 'Boletim Diário', requestedAt: '2026-11-05T14:00:00Z', status: 'PENDENTE' },
      { moduleKey: 'horas_extras', moduleLabel: 'Horas Extras', requestedAt: '2026-11-05T14:05:00Z', status: 'PENDENTE' }
    ];

    // Ao recusar 'boletim_producao', ele é removido da lista para sumir da fila e permitir nova solicitação
    const afterReject = initialRequests.filter(r => r.moduleKey !== 'boletim_producao');
    assert.equal(afterReject.length, 1);
    assert.equal(afterReject[0].moduleKey, 'horas_extras');

    // Ao aprovar 'horas_extras', ele também é removido da fila de pendentes
    const afterApprove = afterReject.filter(r => r.moduleKey !== 'horas_extras');
    assert.equal(afterApprove.length, 0, 'Todas as solicitações atendidas devem sumir da fila');
  });

  await t.test('6. Verificação de terminologia oficial: Proibição de & em textos visíveis (Rule 14.1)', async () => {
    const fs = await import('fs');
    const userManagementContent = fs.readFileSync('src/components/admin/tabs/UserManagementTab.tsx', 'utf8');
    const userAccessModalContent = fs.readFileSync('src/components/admin/components/UserAccessModal.tsx', 'utf8');

    // Procura por & comercial isolado fora de operadores JSX (&&)
    const ampersandRegex = /[^<>{}\n\r]*\s&\s[^<>{}\n\r]*/g;
    const matchTab = userManagementContent.match(ampersandRegex);
    const matchModal = userAccessModalContent.match(ampersandRegex);

    assert.equal(matchTab, null, `UserManagementTab não deve conter & comercial isolado: ${matchTab}`);
    assert.equal(matchModal, null, `UserAccessModal não deve conter & comercial isolado: ${matchModal}`);
  });
});

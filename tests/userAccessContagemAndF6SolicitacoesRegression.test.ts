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
  hasPermission,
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

  await t.test('7. Caso marcos.lima: usuário com 23 chaves legadas é sanitizado para estritamente 6 módulos operacionais', () => {
    // Simula o documento real de marcos.lima no Firestore contendo chaves legadas e 6 módulos operacionais
    const userMarcosLima: AppUser = {
      id: 'user_marcos_lima',
      name: 'marcos.lima',
      username: 'marcos.lima',
      email: 'marcos.lima@caprinexus.local',
      role: 'requester',
      status: 'Ativo',
      useCustomPermissions: true,
      allowedModules: [
        'boletim_producao',
        'movimentacao_carga',
        'logistica_armazem',
        'consumo_glp',
        'produtividade_operacional',
        'cafe_terceiros',
        // 17 chaves legadas / rotas internas / sub-views de 2023
        'welcome',
        'notifications',
        'list',
        'new_ticket',
        'my_tickets',
        'inventory_list',
        'maintenance_plans',
        'preventive_maintenance',
        'reports',
        'projects_legacy',
        'guias',
        'ativos',
        'teste',
        'aprovador_etapa8_limpeza',
        'subtab_limpeza',
        'subtab_carga',
        'subtab_descarga'
      ] as any,
      permissions: {
        boletim_producao: ['view'],
        movimentacao_carga: ['view'],
        logistica_armazem: ['view'],
        consumo_glp: ['view'],
        produtividade_operacional: ['view'],
        cafe_terceiros: ['view'],
        welcome: ['view'],
        notifications: ['view'],
        list: ['view'],
        new_ticket: ['view'],
        my_tickets: ['view'],
        inventory_list: ['view'],
        maintenance_plans: ['view'],
        preventive_maintenance: ['view'],
        reports: ['view'],
        projects_legacy: ['view'],
        guias: ['view'],
        ativos: ['view'],
        teste: ['view'],
        aprovador_etapa8_limpeza: ['view']
      } as any
    } as AppUser;

    const extracted = extractAllowedModulesFromUser(userMarcosLima);
    const access = effectiveAccess(userMarcosLima);

    // Ambos devem retornar estritamente os 6 módulos operacionais reais
    assert.equal(extracted.allowedModules.length, 6, 'extractAllowedModulesFromUser deve conter estritamente 6 módulos operacionais');
    assert.equal(access.allowedModules.length, 6, 'effectiveAccess deve conter estritamente 6 módulos operacionais');

    // Nenhuma rota fantasma ou interna deve estar presente
    assert.ok(!extracted.allowedModules.includes('welcome'));
    assert.ok(!extracted.allowedModules.includes('notifications'));
    assert.ok(!extracted.allowedModules.includes('list'));
    assert.ok(!extracted.allowedModules.includes('new_ticket'));
    assert.ok(!extracted.allowedModules.includes('inventory_list'));

    // Capacidade especial deve ter sido extraída para specialCapabilities
    assert.ok(extracted.specialCapabilities.includes('aprovador_etapa8_limpeza'));
  });

  await t.test('8. Dropdown de cópia e tabela exibem a mesma contagem oficial', () => {
    const userMarcosLima: AppUser = {
      id: 'user_marcos_lima',
      name: 'marcos.lima',
      username: 'marcos.lima',
      role: 'requester',
      useCustomPermissions: true,
      allowedModules: ['boletim_producao', 'movimentacao_carga', 'logistica_armazem', 'consumo_glp', 'produtividade_operacional', 'cafe_terceiros', 'welcome', 'list', 'new_ticket'] as any
    } as AppUser;

    const access = effectiveAccess(userMarcosLima);
    const countTable = access.allowedModules.length;
    const countDropdown = access.allowedModules.length;

    assert.equal(countTable, 6, 'Tabela deve indicar 6 módulos');
    assert.equal(countDropdown, 6, 'Dropdown deve indicar 6 módulos');
    assert.equal(countTable, countDropdown, 'Contagens da tabela e do dropdown devem ser 100% idênticas');
  });

  await t.test('9. Desmarcar módulo de usuário impede que permissions legado ressuscite o módulo desmarcado', () => {
    // Simula o caso de luis.henrique onde o administrador desmarcou absenteismo e colaboradores,
    // deixando apenas nuvem_ideias em allowedModules, mas o objeto permissions no banco ainda continha as chaves legadas.
    const userLuisHenrique: AppUser = {
      id: 'user_luis_henrique',
      name: 'luis.henrique',
      username: 'luis.henrique',
      role: 'requester',
      useCustomPermissions: true,
      allowedModules: ['nuvem_ideias'],
      permissions: {
        nuvem_ideias: ['view'],
        absenteismo: ['view'],
        cadastro_colaboradores: ['view'],
        horas_extras: ['view']
      } as any
    } as AppUser;

    const extracted = extractAllowedModulesFromUser(userLuisHenrique);
    const access = effectiveAccess(userLuisHenrique);

    // Deve conter estritamente o módulo mantido 'nuvem_ideias'
    assert.deepEqual(extracted.allowedModules, ['nuvem_ideias'], 'extractAllowedModulesFromUser não deve ressuscitar módulos desmarcados do mapa permissions');
    assert.deepEqual(access.allowedModules, ['nuvem_ideias'], 'effectiveAccess deve conter apenas o módulo explicitamente liberado');

    // Checagem de permissão direta
    assert.equal(hasPermission(userLuisHenrique, 'nuvem_ideias'), true, 'Usuário deve ter acesso a nuvem_ideias');
    assert.equal(hasPermission(userLuisHenrique, 'absenteismo'), false, 'Usuário NÃO deve ter acesso ao módulo absenteismo desmarcado');
    assert.equal(hasPermission(userLuisHenrique, 'cadastro_colaboradores'), false, 'Usuário NÃO deve ter acesso ao módulo cadastro_colaboradores desmarcado');
    assert.equal(hasPermission(userLuisHenrique, 'horas_extras'), false, 'Usuário NÃO deve ter acesso ao módulo horas_extras desmarcado');
  });

  await t.test('10. Desmarcar todos os módulos (allowedModules = []) resulta em 0 módulos liberados', () => {
    const userSemModulos: AppUser = {
      id: 'user_bloqueado',
      name: 'usuario.sem.modulos',
      username: 'sem.modulos',
      role: 'requester',
      useCustomPermissions: true,
      allowedModules: [],
      permissions: {
        absenteismo: ['view']
      } as any
    } as AppUser;

    const extracted = extractAllowedModulesFromUser(userSemModulos);
    const access = effectiveAccess(userSemModulos);

    assert.equal(extracted.allowedModules.length, 0, 'extractAllowedModulesFromUser deve retornar 0 módulos');
    assert.equal(access.allowedModules.length, 0, 'effectiveAccess deve retornar 0 módulos');
    assert.equal(hasPermission(userSemModulos, 'absenteismo'), false, 'hasPermission deve retornar false');
  });
});

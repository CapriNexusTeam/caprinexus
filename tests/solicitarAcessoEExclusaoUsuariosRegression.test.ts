import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';

test('Solicitação Direta de Acesso a Módulos e Exclusão de Usuários no Banco de Dados', async (t) => {
  const rootDir = process.cwd();

  await t.test('1. firestore.rules — Exclusão permitida para Admin com proteção de contas mestres', () => {
    const rulesPath = path.join(rootDir, 'firestore.rules');
    const rulesContent = fs.readFileSync(rulesPath, 'utf8');

    // 1.1 Deleção permitida no match /users/{userId} para administradores
    assert.match(
      rulesContent,
      /allow\s+delete:\s*if\s+isAdmin\(\)\s*&&/,
      'firestore.rules deve permitir exclusão de usuários por administradores autenticados'
    );

    // 1.2 Proteção contra exclusão de conta Master ou usuários mestres protegidos
    assert.match(
      rulesContent,
      /resource\.data\.isMaster\s*!=\s*true/,
      'firestore.rules deve impedir exclusão de contas com isMaster == true'
    );
    assert.match(
      rulesContent,
      /!\(userId\s+in\s+\[['"]master_wilian_admin['"],\s*['"]user_sergio_ti['"],\s*['"]user_pedro_silverio['"]\]\)/,
      'firestore.rules deve blindar os IDs mestres wilian, sergio e pedro contra exclusão'
    );
  });

  await t.test('2. userAccessService.ts — Serviços de solicitação, aprovação e rejeição de acesso a abas', () => {
    const servicePath = path.join(rootDir, 'src/services/userAccessService.ts');
    const serviceContent = fs.readFileSync(servicePath, 'utf8');

    // 2.1 Função requestModuleAccess
    assert.match(
      serviceContent,
      /export\s+async\s+function\s+requestModuleAccess\(/,
      'userAccessService deve exportar a função requestModuleAccess'
    );

    // 2.2 Função approveModuleAccessRequest
    assert.match(
      serviceContent,
      /export\s+async\s+function\s+approveModuleAccessRequest\(/,
      'userAccessService deve exportar a função approveModuleAccessRequest'
    );

    // 2.3 Função rejectModuleAccessRequest
    assert.match(
      serviceContent,
      /export\s+async\s+function\s+rejectModuleAccessRequest\(/,
      'userAccessService deve exportar a função rejectModuleAccessRequest'
    );

    // 2.4 Interface ModuleAccessRequestItem
    assert.match(
      serviceContent,
      /export\s+interface\s+ModuleAccessRequestItem/,
      'userAccessService deve definir o tipo ModuleAccessRequestItem'
    );
  });

  await t.test('3. Sidebar.tsx — Botão interativo de solicitação direta na notificação e indicador de Solicitado', () => {
    const sidebarPath = path.join(rootDir, 'src/components/Sidebar.tsx');
    const sidebarContent = fs.readFileSync(sidebarPath, 'utf8');

    // 3.1 Portal interativo com pointer-events-auto
    assert.match(
      sidebarContent,
      /accessDeniedItem\s*&&\s*typeof\s*document\s*!==\s*'undefined'\s*&&\s*createPortal\([\s\S]*?pointer-events-auto/,
      'O banner de acesso negado deve ser clicável com pointer-events-auto'
    );

    // 3.2 Botão "Solicitar Liberação"
    assert.match(
      sidebarContent,
      /handleRequestAccessForDeniedItem/,
      'Deve possuir handler para solicitar liberação do item negado'
    );
    assert.match(
      sidebarContent,
      /<span>Solicitar Liberação<\/span>/,
      'Deve exibir o botão Solicitar Liberação no banner de acesso negado'
    );
    assert.match(
      sidebarContent,
      /<span>Solicitação Enviada<\/span>/,
      'Deve exibir o feedback Solicitação Enviada após a solicitação ser registrada'
    );

    // 3.3 Indicador no NavItem para abas já solicitadas
    assert.match(
      sidebarContent,
      /<span>\{isRequested \? 'Solicitado' : 'Sem acesso'\}<\/span>/,
      'NavItem deve indicar Solicitado quando o usuário já tiver requisitado a liberação'
    );
  });

  await t.test('4. UserManagementTab.tsx — Visualização de solicitações de abas em Pendentes de Aprovação e Ações', () => {
    const tabPath = path.join(rootDir, 'src/components/admin/tabs/UserManagementTab.tsx');
    const tabContent = fs.readFileSync(tabPath, 'utf8');

    // 4.1 pendingRequests inclui solicitações de módulos
    assert.match(
      tabContent,
      /hasModuleRequest\s*=\s*Array\.isArray\(u\.requestedModules\)\s*&&\s*u\.requestedModules\.some\(r\s*=>\s*r\.status\s*===\s*'PENDENTE'\)/,
      'pendingRequests deve incluir usuários com solicitações de abas pendentes'
    );

    // 4.2 Aprovação de solicitações de módulo e novo usuário
    assert.match(
      tabContent,
      /approveModuleAccessRequest\(u\.id,\s*req\.moduleKey\)/,
      'handleApprovePending deve aprovar módulos pendentes chamando approveModuleAccessRequest'
    );

    // 4.3 Rejeição de solicitações de módulo
    assert.match(
      tabContent,
      /rejectModuleAccessRequest\(u\.id,\s*req\.moduleKey\)/,
      'handleRejectOrDelete deve rejeitar módulos chamando rejectModuleAccessRequest'
    );

    // 4.4 Exibição da aba solicitada no corpo da tabela
    assert.match(
      tabContent,
      /Aba:\s*\{req\.moduleLabel\s*\|\|\s*req\.moduleKey\}/,
      'Deve exibir visualmente a aba solicitada pelo usuário'
    );
  });

  await t.test('5. App.tsx — ProtectedRoute persiste a solicitação com requestModuleAccess', () => {
    const appPath = path.join(rootDir, 'src/App.tsx');
    const appContent = fs.readFileSync(appPath, 'utf8');

    assert.match(
      appContent,
      /requestModuleAccess\(user\.id,\s*requiredView,\s*requiredView,\s*user\)/,
      'ProtectedRoute deve persistir a solicitação chamando requestModuleAccess'
    );
  });
});

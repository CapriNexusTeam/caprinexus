import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';

test('Liberação Total de Administrador e Abertura de Todos os Checklists (Caprinexus)', async (t) => {
  const rootDir = process.cwd();

  await t.test('1. PatioLogisticaModuleView.tsx — Admin tem bypass prioritário em allowedChecklists e lê acesso/cargo', () => {
    const filePath = path.join(rootDir, 'src/components/patioLogistica/PatioLogisticaModuleView.tsx');
    const content = fs.readFileSync(filePath, 'utf8');

    // 1.1 isAdmin deve incluir isMasterAdmin
    assert.match(
      content,
      /const\s+isAdmin\s*=\s*user\?\.role\s*===\s*['"]admin['"]\s*\|\|\s*isMasterAdmin\(user\)/,
      'isAdmin deve contemplar role === admin e isMasterAdmin'
    );

    // 1.2 if (isAdmin) deve vir ANTES de if (user?.useCustomPermissions) em allowedChecklists
    const idxAdmin = content.indexOf('if (isAdmin) {\n      return [\'portaria\', \'balanca\', \'armazem\', \'qualidade\', \'logistica\'];');
    const idxAdminCrlf = content.indexOf('if (isAdmin) {\r\n      return [\'portaria\', \'balanca\', \'armazem\', \'qualidade\', \'logistica\'];');
    const actualIdxAdmin = idxAdmin !== -1 ? idxAdmin : idxAdminCrlf;
    const idxCustom = content.indexOf('if (user?.useCustomPermissions)');

    assert.ok(actualIdxAdmin !== -1, 'allowedChecklists deve retornar todos os 5 checklists para admin');
    assert.ok(idxCustom !== -1 && actualIdxAdmin < idxCustom, 'Checagem de isAdmin deve preceder useCustomPermissions');

    // 1.3 Suporte a searchParams acesso e cargo
    assert.match(
      content,
      /searchParams\.get\(['"]acesso['"]\)\s*\|\|\s*searchParams\.get\(['"]cargo['"]\)/,
      'PatioLogisticaModuleView deve ler tanto acesso quanto cargo da URL'
    );
  });

  await t.test('2. ChecklistsAcessoTab.tsx — Cards clicáveis por inteiro sem bloqueio de ícones decorativos', () => {
    const filePath = path.join(rootDir, 'src/components/patioLogistica/tabs/ChecklistsAcessoTab.tsx');
    const content = fs.readFileSync(filePath, 'utf8');

    assert.match(
      content,
      /w-full p-4 rounded-2xl border text-left transition-all cursor-pointer/,
      'Botão de seleção de checklist deve ter largura total e cursor-pointer'
    );

    assert.match(
      content,
      /pointer-events-none/,
      'Elementos decorativos internos dos cards de checklist devem ter pointer-events-none'
    );
  });

  await t.test('3. Sidebar.tsx — Menu lateral com bypass admin e clique direto nos checklists', () => {
    const filePath = path.join(rootDir, 'src/components/Sidebar.tsx');
    const content = fs.readFileSync(filePath, 'utf8');

    assert.match(
      content,
      /const\s+isPortariaUser\s*=\s*!isAdminUser\s*&&/,
      'Administradores nunca devem ser classificados como isPortariaUser'
    );

    assert.match(
      content,
      /if\s*\(isAdminUser\)\s*return\s*true;/,
      'shouldDisplayMenuItem deve exibir todos os itens não em revisão para admin'
    );

    assert.match(
      content,
      /item\.view\.startsWith\(['"]patio_checklist_['"]\)/,
      'handleMenuNavigation deve registrar o checklist alvo na navegação'
    );
  });

  await t.test('4. App.tsx — Rotas de checklists registradas e ProtectedRoute com bypass admin', () => {
    const filePath = path.join(rootDir, 'src/App.tsx');
    const content = fs.readFileSync(filePath, 'utf8');

    assert.match(
      content,
      /if\s*\(user\.role\s*===\s*['"]admin['"]\s*\|\|\s*isMasterAdmin\(user\)\)\s*\{\s*return\s*<>\{children\}<\/>;\s*\}/,
      'ProtectedRoute deve liberar acesso irrestrito para admin'
    );

    for (const rota of [
      '/patio_checklist_balanca',
      '/checklist_balanca',
      '/checklist-balanca',
      '/patio_checklist_logistica',
      '/patio_checklist_qualidade',
      '/patio_checklist_armazem',
      '/patio_checklist_portaria',
      '/checklists'
    ]) {
      assert.ok(content.includes(`path="${rota}"`), `Rota ${rota} deve estar registrada no App.tsx`);
    }
  });
});

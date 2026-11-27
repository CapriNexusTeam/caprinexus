import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';

test('Auditoria, Bugs A/B e RBAC Backend/Frontend — Operação Balança e Checklists (Caprinexus)', async (t) => {
  const rootDir = process.cwd();

  await t.test('1. Bug A — Estabilidade de abertura em Checklist por Acesso', () => {
    const viewContent = fs.readFileSync(
      path.join(rootDir, 'src/components/patioLogistica/PatioLogisticaModuleView.tsx'),
      'utf8'
    );
    const tabContent = fs.readFileSync(
      path.join(rootDir, 'src/components/patioLogistica/tabs/ChecklistsAcessoTab.tsx'),
      'utf8'
    );

    assert.match(
      viewContent,
      /if\s*\(!user\)\s*return;\s*[\r\n]+\s*const\s+idsValidos\s*=\s*tabsConfig\.map/,
      'PatioLogisticaModuleView não deve resetar activeTab antes da hidratação do usuário'
    );

    assert.match(
      viewContent,
      /const\s+acessoRestrito:\s*PerfilAcessoChecklist\s*\|\s*undefined\s*=\s*!isAdmin\s*&&\s*allowedChecklists\.length\s*===\s*1/,
      'acessoRestrito nunca deve restringir administradores'
    );

    assert.match(
      tabContent,
      /e\.stopPropagation\(\);\s*[\r\n]+\s*onSelecionarAcesso\(acesso\.id\);/,
      'Clique no card de Checklist por Acesso deve interromper propagação e acionar onSelecionarAcesso'
    );
  });

  await t.test('2. Bug B — Edição desbloqueada e persistência real em Pátio Inteiro → Abrir Checklist', () => {
    const viewContent = fs.readFileSync(
      path.join(rootDir, 'src/components/patioLogistica/PatioLogisticaModuleView.tsx'),
      'utf8'
    );
    const tabContent = fs.readFileSync(
      path.join(rootDir, 'src/components/patioLogistica/tabs/ChecklistsAcessoTab.tsx'),
      'utf8'
    );
    const portariaContent = fs.readFileSync(
      path.join(rootDir, 'src/components/patioLogistica/components/PortariaSequentialChecklist.tsx'),
      'utf8'
    );

    assert.match(
      tabContent,
      /preSelectionKeyRef\.current\s*===\s*currentKey/,
      'ChecklistsAcessoTab deve usar preSelectionKeyRef para não sobrescrever edições com snapshots em tempo real'
    );

    assert.match(
      viewContent,
      /const\s+handleSalvarChecklist\s*=\s*async\s*\(registro:\s*RegistroChecklistAcesso\)\s*=>\s*\{[\s\S]*?await\s+salvarChecklistFirestore\(registro\);/,
      'handleSalvarChecklist deve aguardar persistência real no banco antes de confirmar sucesso'
    );

    assert.match(
      portariaContent,
      /if\s*\(checklistEmEdicaoId\)\s*\{\s*setEtapaAtingidaMax\(5\);/,
      'PortariaSequentialChecklist deve liberar todas as etapas durante edição de registro existente'
    );
  });

  await t.test('3. RBAC Backend (api/turso.ts e tursoService.ts) — Verificação de token e 403 Forbidden', () => {
    const apiTurso = fs.readFileSync(path.join(rootDir, 'api/turso.ts'), 'utf8');
    const tursoService = fs.readFileSync(path.join(rootDir, 'src/services/tursoService.ts'), 'utf8');

    assert.match(
      tursoService,
      /getTursoAuthHeaders\(\)/,
      'tursoService deve enviar Authorization Bearer token nas chamadas ao backend'
    );

    assert.match(
      tursoService,
      /res\.status\s*===\s*401\s*\|\|\s*res\.status\s*===\s*403/,
      'tursoService não deve engolir respostas 401/403 do servidor'
    );

    assert.match(
      apiTurso,
      /async\s+function\s+verifyRequestUser\(/,
      'api/turso.ts deve validar token Firebase e buscar perfil autoritativo no servidor'
    );

    assert.match(
      apiTurso,
      /res\.status\(403\)\.json/,
      'api/turso.ts deve retornar 403 Forbidden para usuários sem permissão no setor do checklist'
    );

    assert.match(
      apiTurso,
      /filterChecklistRowsForUser\(/,
      'api/turso.ts deve filtrar consultas de checklists para operadores não-administradores'
    );
  });

  await t.test('4. RBAC Firestore (firestore.rules) — Segregação por setor e acesso total de Admin', () => {
    const rules = fs.readFileSync(path.join(rootDir, 'firestore.rules'), 'utf8');

    assert.match(
      rules,
      /function\s+hasChecklistAcessoPermission\(acesso\)/,
      'firestore.rules deve definir hasChecklistAcessoPermission(acesso)'
    );

    assert.match(
      rules,
      /match\s+\/patio_checklists\/\{docId\}\s*\{[\s\S]*?allow\s+read:\s*if\s+isAdmin\(\)\s*\|\|\s*hasChecklistAcessoPermission\(resource\.data\.acesso\);[\s\S]*?allow\s+delete:\s*if\s+isAdmin\(\);/,
      'firestore.rules deve restringir leitura/escrita em patio_checklists por setor e exclusão apenas para admin'
    );
  });
});

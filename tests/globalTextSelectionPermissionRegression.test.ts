import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

test('Permissão Global de Seleção e Cópia de Textos (Mouse & Teclado)', async (t) => {
  const repoRoot = process.cwd();

  await t.test('1. index.html: Remoção de bloqueio universal e ativação do realce azul', () => {
    const indexPath = path.join(repoRoot, 'index.html');
    assert.ok(fs.existsSync(indexPath), 'index.html deve existir');
    const indexHtml = fs.readFileSync(indexPath, 'utf-8');

    // Bloqueador universal antigo NÃO pode existir
    assert.doesNotMatch(indexHtml, /\*,\s*\*::before,\s*\*::after\s*\{\s*(-webkit-|-moz-|-ms-)?user-select:\s*none;/, 'index.html não deve bloquear seleção com * user-select: none');
    assert.doesNotMatch(indexHtml, /::selection\s*\{\s*background:\s*transparent;/, 'index.html não deve ocultar a seleção com background: transparent');

    // Permissão e realce de seleção DEVEM existir
    assert.match(indexHtml, /user-select:\s*text\s*!important;/, 'index.html deve forçar user-select: text !important');
    assert.match(indexHtml, /::selection\s*\{\s*background:\s*#2563eb\s*!important;\s*color:\s*#ffffff\s*!important;/, 'index.html deve definir ::selection visível e contrastante');
  });

  await t.test('2. src/index.css: Remoção de bloqueio universal e permissão global de seleção', () => {
    const cssPath = path.join(repoRoot, 'src', 'index.css');
    assert.ok(fs.existsSync(cssPath), 'src/index.css deve existir');
    const indexCss = fs.readFileSync(cssPath, 'utf-8');

    // Bloqueador universal antigo NÃO pode existir
    assert.doesNotMatch(indexCss, /\*,\s*\*::before,\s*\*::after\s*\{\s*(-webkit-|-moz-|-ms-)?user-select:\s*none;/, 'src/index.css não deve ter regra universal user-select: none');
    assert.doesNotMatch(indexCss, /::selection\s*\{\s*background:\s*transparent;/, 'src/index.css não deve ter background transparente para seleção');

    // Regra explícita de seleção ativa
    assert.match(indexCss, /user-select:\s*text\s*!important;/, 'src/index.css deve conter user-select: text !important');
    assert.match(indexCss, /::selection\s*\{\s*background:\s*#2563eb\s*!important;\s*color:\s*#ffffff\s*!important;/, 'src/index.css deve conter ::selection visível');
  });

  await t.test('3. Tabelas operacionais não possuem a classe select-none bloqueando o mouse', () => {
    const almoxEstoque = fs.readFileSync(path.join(repoRoot, 'src/components/almoxarifado/tabs/AlmoxarifadoEstoqueTab.tsx'), 'utf-8');
    const almoxMov = fs.readFileSync(path.join(repoRoot, 'src/components/almoxarifado/tabs/AlmoxarifadoMovimentacoesTab.tsx'), 'utf-8');
    const manOs = fs.readFileSync(path.join(repoRoot, 'src/components/ordensServico/tabs/ManutencaoOsTab.tsx'), 'utf-8');

    assert.doesNotMatch(almoxEstoque, /<table[^>]*className="[^"]*select-none/, 'AlmoxarifadoEstoqueTab não deve ter select-none na tabela');
    assert.doesNotMatch(almoxMov, /<table[^>]*className="[^"]*select-none/, 'AlmoxarifadoMovimentacoesTab não deve ter select-none na tabela');
    assert.doesNotMatch(manOs, /<table[^>]*className="[^"]*select-none/, 'ManutencaoOsTab não deve ter select-none na tabela');
  });

  await t.test('4. Telas principais e Layout não contêm select-none bloqueando todo o container', () => {
    const layout = fs.readFileSync(path.join(repoRoot, 'src/components/Layout.tsx'), 'utf-8');
    const login = fs.readFileSync(path.join(repoRoot, 'src/components/LoginView.tsx'), 'utf-8');
    const welcome = fs.readFileSync(path.join(repoRoot, 'src/components/WelcomeView.tsx'), 'utf-8');

    assert.doesNotMatch(layout, /div[^>]*className="[^"]*select-none[^"]*bg-\[#008080\]/, 'Layout retro container não deve conter select-none');
    assert.doesNotMatch(login, /div[^>]*className="[^"]*select-none[^"]*min-h-screen/, 'LoginView wrapper não deve conter select-none');
    assert.doesNotMatch(welcome, /div[^>]*className="[^"]*select-none[^"]*min-h-\[calc\(100vh-4rem\)\]/, 'WelcomeView wrapper não deve conter select-none');
  });
});

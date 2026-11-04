import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

test('Navegação Global de Subabas — Links Reais e Abertura Nativa em Nova Aba', async (t) => {
  const repoRoot = process.cwd();

  await t.test('1. ModuleTabs.tsx fornece links reais <a> com href e preserva SPA no clique simples', () => {
    const filePath = path.join(repoRoot, 'src/components/ModuleTabs.tsx');
    assert.ok(fs.existsSync(filePath), 'ModuleTabs.tsx deve existir');
    const code = fs.readFileSync(filePath, 'utf-8');

    // 1.1 Renderiza <a> com href
    assert.match(
      code,
      /<a[\s\S]*?href=\{tabHref\}[\s\S]*?role="tab"/,
      'ModuleTabs deve renderizar elementos <a> com href para habilitar o menu de contexto nativo do navegador'
    );

    // 1.2 buildTabHref e getInitialTabFromUrl exportadas
    assert.match(
      code,
      /export function buildTabHref\(/,
      'buildTabHref deve ser exportada para construção uniforme de rotas'
    );
    assert.match(
      code,
      /export function getInitialTabFromUrl</,
      'getInitialTabFromUrl deve ser exportada para recuperação resiliente da subaba ativa'
    );

    // 1.3 Preservação nativa de nova guia para middle-click e teclas modificadoras
    assert.match(
      code,
      /if\s*\(e\.ctrlKey\s*\|\|\s*e\.metaKey\s*\|\|\s*e\.shiftKey\s*\|\|\s*e\.altKey\s*\|\|\s*e\.button === 1\)\s*\{\s*return;\s*\}/,
      'handleTabClick deve ignorar modifier clicks e middle-button para permitir abertura nativa em nova guia'
    );

    // 1.4 Clique simples com botão esquerdo faz preventDefault e dispara onChange SPA
    assert.match(
      code,
      /e\.preventDefault\(\);\s*e\.currentTarget\.blur\(\);\s*onChange\(tab\.id\);/,
      'Clique esquerdo comum deve manter a fluidez de SPA sem recarregar a página inteira'
    );
  });

  await t.test('2. SubTabLink.tsx é componente universal com suporte a nova guia', () => {
    const filePath = path.join(repoRoot, 'src/components/SubTabLink.tsx');
    assert.ok(fs.existsSync(filePath), 'SubTabLink.tsx deve existir');
    const code = fs.readFileSync(filePath, 'utf-8');

    assert.match(
      code,
      /<a[\s\S]*?href=\{targetHref\}[\s\S]*?role="tab"/,
      'SubTabLink deve renderizar <a> com href'
    );
    assert.match(
      code,
      /if\s*\(e\.ctrlKey\s*\|\|\s*e\.metaKey\s*\|\|\s*e\.shiftKey\s*\|\|\s*e\.altKey\s*\|\|\s*e\.button === 1\)\s*\{\s*return;\s*\}/,
      'SubTabLink deve permitir middle-click e teclas modificadoras sem preventDefault'
    );
  });

  await t.test('3. FilaMaquinacaoTab.tsx migrou todas as 6 subabas para SubTabLink com URL e deep link', () => {
    const filePath = path.join(repoRoot, 'src/components/classificacao/tabs/FilaMaquinacaoTab.tsx');
    assert.ok(fs.existsSync(filePath), 'FilaMaquinacaoTab.tsx deve existir');
    const code = fs.readFileSync(filePath, 'utf-8');

    // Importações
    assert.match(code, /import\s*\{\s*SubTabLink\s*\}\s*from\s*['"]\.\.\/\.\.\/SubTabLink['"];/);
    assert.match(code, /import\s*\{\s*getInitialTabFromUrl\s*\}\s*from\s*['"]\.\.\/\.\.\/ModuleTabs['"];/);

    // Inicialização da sub-aba a partir de parâmetros da URL
    assert.match(
      code,
      /getInitialTabFromUrl<FilaSubTab>\('' as FilaSubTab,\s*'tab',/,
      'Deve recuperar a subaba inicial da URL param tab'
    );
    assert.match(
      code,
      /getInitialTabFromUrl<FilaSubTab>\('' as FilaSubTab,\s*'subtab',/,
      'Deve recuperar a subaba inicial da URL param subtab'
    );

    // As 6 subabas são SubTabLink
    assert.match(code, /<SubTabLink[\s\S]*?id="pcp_dashboard"/, 'Subaba pcp_dashboard deve ser SubTabLink');
    assert.match(code, /<SubTabLink[\s\S]*?id="sequencia_fila"/, 'Subaba sequencia_fila deve ser SubTabLink');
    assert.match(code, /<SubTabLink[\s\S]*?id="produtividade"/, 'Subaba produtividade deve ser SubTabLink');
    assert.match(code, /<SubTabLink[\s\S]*?id="cadastros"/, 'Subaba cadastros deve ser SubTabLink');
    assert.match(code, /<SubTabLink[\s\S]*?id="sugestoes"/, 'Subaba sugestoes deve ser SubTabLink');
    assert.match(code, /<SubTabLink[\s\S]*?id="logs"/, 'Subaba logs deve ser SubTabLink');

    // Passagem de onRegistrarLog para RebeneficioFilaTab
    assert.match(
      code,
      /<RebeneficioFilaTab[\s\S]*?onRegistrarLog=\{onRegistrarLog\}/,
      'RebeneficioFilaTab deve receber onRegistrarLog para registro em auditoria'
    );
  });

  await t.test('4. NcAc2ModuleView.tsx suporta deep link para subabas via getInitialTabFromUrl', () => {
    const filePath = path.join(repoRoot, 'src/components/nc_ac2/NcAc2ModuleView.tsx');
    assert.ok(fs.existsSync(filePath), 'NcAc2ModuleView.tsx deve existir');
    const code = fs.readFileSync(filePath, 'utf-8');

    assert.match(
      code,
      /import ModuleTabNav,\s*\{[^}]*getInitialTabFromUrl[^}]*\}\s*from\s*['"]\.\.\/ModuleTabNav['"];/,
      'Deve importar getInitialTabFromUrl em NcAc2ModuleView'
    );
    assert.match(
      code,
      /getInitialTabFromUrl<NcAc2SubTab>\('' as NcAc2SubTab,\s*'tab',/,
      'Deve ler a subaba inicial de NC/OM da URL'
    );
  });
});

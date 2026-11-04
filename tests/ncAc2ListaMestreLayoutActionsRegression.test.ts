// tests/ncAc2ListaMestreLayoutActionsRegression.test.ts
// Testes de regressão estática e estrutural para layout da Lista Mestre, barra de filtros e menu de ações desacoplado via Portal

import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

test('NC e Melhorias — Correções de Dimensionamento, Filtros e Menu de Ações (Portal)', async (t) => {
  const listaMestreFile = path.resolve('src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx');
  assert.ok(fs.existsSync(listaMestreFile), 'Arquivo NcAc2ListaMestreTab.tsx deve existir');
  const code = fs.readFileSync(listaMestreFile, 'utf-8');

  await t.test('1. Importação e uso de createPortal para desacoplar o menu de ações', () => {
    assert.match(code, /import\s+.*createPortal.*from\s+['"]react-dom['"]/, 'Deve importar createPortal de react-dom');
    assert.match(code, /createPortal\s*\(/, 'Deve invocar createPortal para renderizar o menu de ações');
    assert.match(code, /document\.body/, 'createPortal deve ter como alvo document.body');
  });

  await t.test('2. Proteção contra corte por overflow e posicionamento fixo inteligente', () => {
    // Menu renderizado com position fixed
    assert.match(code, /position:\s*['"]fixed['"]/, 'Menu de ações no Portal deve utilizar position: fixed');
    // Inteligência drop-up se próximo ao rodapé da tela
    assert.match(code, /isDropUp/, 'Deve calcular isDropUp para decidir abertura para cima ou para baixo');
    assert.match(code, /spaceBelow\s*<\s*menuEstimatedHeight/, 'Deve verificar espaço disponível abaixo do botão');
    assert.match(code, /bottom:\s*`\$\{Math\.max\(12,\s*window\.innerHeight\s*-\s*rect\.top/, 'Drop-up deve ancorar no bottom do viewport');
  });

  await t.test('3. Fechamento automático do menu de ações ao rolar, redimensionar ou pressionar Escape', () => {
    assert.match(code, /window\.addEventListener\(['"]scroll['"],\s*handleClose,\s*true\)/, 'Deve fechar menu no evento scroll');
    assert.match(code, /window\.addEventListener\(['"]resize['"],\s*handleClose\)/, 'Deve fechar menu no evento resize');
    assert.match(code, /e\.key\s*===\s*['"]Escape['"]/, 'Deve fechar menu ao teclar Escape');
  });

  await t.test('4. Dimensionamento e altura mínima da tabela desktop (eliminar corte e sensação de tela vazia)', () => {
    assert.match(code, /min-h-\[380px\]/, 'Tabela desktop deve ter altura mínima de pelo menos 380px');
    assert.match(code, /max-h-\[680px\]/, 'Tabela desktop deve manter rolagem vertical contida');
    assert.match(code, /overscroll-contain/, 'Tabela desktop deve usar overscroll-contain');
  });

  await t.test('5. Dimensionamento de colunas da tabela desktop', () => {
    // Registro / Título
    assert.match(code, /min-w-\[280px\]\s+max-w-\[480px\]/, 'Registro/Título deve ter min-w de 280px e max-w confortável');
    assert.match(code, /line-clamp-2\s+leading-snug/, 'Título deve ter line-clamp-2 leading-snug para não truncar excessivamente');
    
    // Eficácia
    assert.match(code, /min-w-\[160px\]/, 'Coluna Eficácia deve ter pelo menos 160px para acomodar badges');
    assert.match(code, /whitespace-nowrap\s+px-2\.5\s+py-1\s+rounded/, 'Badge de eficácia deve ter whitespace-nowrap para não quebrar texto');

    // Origem e Setor
    assert.match(code, /min-w-\[160px\]/, 'Coluna Origem e Setor devem ter min-w garantido');

    // Ações
    assert.match(code, /min-w-\[110px\]\s+w-28/, 'Coluna Ações deve ter largura estável');
  });

  await t.test('6. Organização da Barra de Filtros em 2 linhas funcionais e harmoniosas', () => {
    // Linha 1: Pesquisa + Tipo + Alternador de Visualização
    assert.match(code, /Linha 1: Pesquisa Principal \+ Filtro de Tipo/, 'Barra de filtros deve ter Linha 1 estruturada');
    assert.match(code, /Linha 2: Filtros Analíticos Secundários/, 'Barra de filtros deve ter Linha 2 estruturada');
    assert.match(code, /flex flex-wrap sm:flex-nowrap items-center justify-between gap-3/, 'Linha 1 deve ter layout flex responsivo com justify-between');
    assert.match(code, /pt-2 border-t border-slate-100 dark:border-slate-800\/80/, 'Linha 2 deve ter separação visual sutil');
  });
});


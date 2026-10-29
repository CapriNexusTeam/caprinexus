// tests/cursorSidebarScrollbarRegression.test.ts
// Testes automatizados de regressão: CustomCursor global, Sidebar redimensionável com persistência e Scrollbars ultrafinas

import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { 
  SIDEBAR_MIN_WIDTH, 
  SIDEBAR_MAX_WIDTH, 
  SIDEBAR_DEFAULT_WIDTH,
  clampSidebarWidth 
} from '../src/constants/sidebarConfig';

describe('Global UI — Cursor Personalizado, Sidebar Redimensionável e Scrollbars', () => {

  it('1. Limites de Largura da Sidebar (Clamping e Constantes)', () => {
    assert.strictEqual(SIDEBAR_MIN_WIDTH, 240, 'Largura mínima da sidebar deve ser 240px');
    assert.strictEqual(SIDEBAR_MAX_WIDTH, 520, 'Largura máxima da sidebar deve ser 520px');
    assert.strictEqual(SIDEBAR_DEFAULT_WIDTH, 300, 'Largura padrão homologada deve ser 300px');

    // Clamping dentro dos limites
    assert.strictEqual(clampSidebarWidth(200), 240, 'Valores abaixo de 240 devem ser travados em 240');
    assert.strictEqual(clampSidebarWidth(600), 520, 'Valores acima de 520 devem ser travados em 520');
    assert.strictEqual(clampSidebarWidth(320), 320, 'Valores entre 240 e 520 devem ser preservados');
  });

  it('2. Remoção do Cursor Artificial e Preservação do Cursor Nativo', () => {
    const cursorFile = path.resolve(process.cwd(), 'src/components/common/CustomCursor.tsx');
    assert.ok(fs.existsSync(cursorFile), 'Componente CustomCursor.tsx deve existir');

    const content = fs.readFileSync(cursorFile, 'utf8');

    // 1. Não deve registrar eventos de mousemove/mousetrail artificiais
    assert.strictEqual(
      content.includes('window.addEventListener(\'mousemove\''),
      false,
      'Não deve conter listener global de mousemove'
    );

    // 2. Não deve conter camadas invasivas com z-[999999] ou translate3d
    assert.strictEqual(
      content.includes('z-[999999]'),
      false,
      'Não deve conter camada de sobreposição z-[999999]'
    );
    assert.strictEqual(
      content.includes('translate3d'),
      false,
      'Não deve conter translate3d acompanhando o mouse'
    );

    // 3. Deve retornar null (desativado na raiz)
    assert.ok(
      content.includes('return null;'),
      'CustomCursor deve retornar null sem renderizar elementos decorativos'
    );
  });

  it('3. Layout.tsx não renderiza cursor artificial e integra SidebarResizeHandle', () => {
    const layoutFile = path.resolve(process.cwd(), 'src/components/Layout.tsx');
    const content = fs.readFileSync(layoutFile, 'utf8');

    assert.strictEqual(
      content.includes('<CustomCursor />'),
      false,
      'Layout.tsx NÃO deve renderizar <CustomCursor /> na raiz visual'
    );
    assert.strictEqual(
      content.includes('import { CustomCursor }'),
      false,
      'Layout.tsx NÃO deve importar CustomCursor'
    );
    assert.ok(
      content.includes('SidebarResizeHandle'),
      'Layout.tsx deve conter SidebarResizeHandle para redimensionamento por arraste'
    );
  });

  it('4. Scrollbars Ultrafinas e Discretas em index.css', () => {
    const cssFile = path.resolve(process.cwd(), 'src/index.css');
    const content = fs.readFileSync(cssFile, 'utf8');

    // Valida largura de 4px para webkit-scrollbar
    assert.ok(
      content.includes('width: 4px !important;'),
      'index.css deve definir scrollbar com largura de 4px'
    );

    // Valida suporte Firefox thin
    assert.ok(
      content.includes('scrollbar-width: thin;'),
      'index.css deve conter scrollbar-width: thin para navegadores Firefox'
    );

    // Trilha transparente
    assert.ok(
      content.includes('background: transparent !important;'),
      'Trilha da barra de rolagem deve ser transparente para não poluir visualmente'
    );
  });
});

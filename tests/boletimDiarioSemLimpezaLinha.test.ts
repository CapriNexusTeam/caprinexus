import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Boletim Diário — Remoção da aba Limpeza da Linha', () => {
  const rootDir = process.cwd();
  const warehouseViewPath = path.join(rootDir, 'src/components/warehouse/WarehouseModuleView.tsx');
  const logisticaArmazemPath = path.join(rootDir, 'src/components/logisticaArmazem/LogisticaArmazemModuleView.tsx');

  it('WarehouseModuleView.tsx (Boletim Diário) não deve importar nem exibir Limpeza da Linha', () => {
    const code = fs.readFileSync(warehouseViewPath, 'utf-8');

    assert.equal(code.includes('ChecklistLimpezaLinhaTab'), false, 'Boletim Diário não deve importar/renderizar ChecklistLimpezaLinhaTab');
    assert.equal(code.includes("'limpeza_linha'"), false, 'Boletim Diário não deve possuir sub-aba limpeza_linha');
    assert.equal(code.includes('Limpeza da Linha'), false, 'Boletim Diário não deve exibir rótulo Limpeza da Linha');
  });

  it('LogisticaArmazemModuleView.tsx deve preservar integralmente a aba Limpeza da Linha', () => {
    const code = fs.readFileSync(logisticaArmazemPath, 'utf-8');

    assert.ok(code.includes('ChecklistLimpezaLinhaTab'), 'Logística > Armazém deve manter ChecklistLimpezaLinhaTab');
    assert.ok(code.includes("id: 'limpeza_linha', label: 'Limpeza da Linha'"), 'Logística > Armazém deve manter a aba Limpeza da Linha');
  });
});


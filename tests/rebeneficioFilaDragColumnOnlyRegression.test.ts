import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

test('Fila de Rebenefício — Arraste Restrito à Coluna da Fila e Seleção de Textos', async (t) => {
  const repoRoot = process.cwd();
  const filePath = path.join(repoRoot, 'src/components/classificacao/tabs/RebeneficioFilaTab.tsx');
  assert.ok(fs.existsSync(filePath), 'RebeneficioFilaTab.tsx deve existir');
  const code = fs.readFileSync(filePath, 'utf-8');

  await t.test('1. A linha <tr> NÃO possui draggable e NÃO intercepta seleção nas outras colunas', () => {
    // Procura a linha da tabela paginatedGuias
    assert.doesNotMatch(
      code,
      /<tr[^>]*key=\{guia\.id\}[^>]*draggable=/,
      'A tag <tr> não deve conter o atributo draggable'
    );
    assert.doesNotMatch(
      code,
      /<tr[^>]*key=\{guia\.id\}[^>]*onDragStart=/,
      'A tag <tr> não deve conter o listener onDragStart'
    );
    assert.doesNotMatch(
      code,
      /<tr[^>]*key=\{guia\.id\}[^>]*className=\{`[^`]*select-none/,
      'A tag <tr> não deve conter select-none, permitindo seleção livre de textos nas demais colunas'
    );
  });

  await t.test('2. A tag <tr> mantém os eventos de drop target para alvo intuitivo', () => {
    assert.match(
      code,
      /<tr[^>]*key=\{guia\.id\}[\s\S]*?onDragOver=\{/,
      'A tag <tr> deve manter onDragOver para receber guias arrastadas'
    );
    assert.match(
      code,
      /<tr[^>]*key=\{guia\.id\}[\s\S]*?onDrop=\{/,
      'A tag <tr> deve manter onDrop para confirmar o novo posicionamento'
    );
    assert.match(
      code,
      /!e\.currentTarget\.contains\(e\.relatedTarget as Node\)/,
      'onDragLeave na <tr> deve verificar contains para evitar flickering entre colunas'
    );
  });

  await t.test('3. O arraste é restrito exclusivamente à primeira coluna (Fila)', () => {
    // Procura o <td> da coluna da fila
    assert.match(
      code,
      /<td\s+draggable=\{!isConcluido && !isCancelado && sortDataEnvio === 'none'\}/,
      'A primeira coluna <td> da fila deve ser a única com draggable={...}'
    );
    assert.match(
      code,
      /<td[\s\S]*?onDragStart=\{\(e\) => \{[\s\S]*?setDraggedIndex\(globalIdx\);/,
      'A coluna da fila deve iniciar o arraste definindo o índice arrastado'
    );
    assert.match(
      code,
      /e\.dataTransfer\.setDragImage\(tr,/,
      'Deve definir o setDragImage com a <tr> para preview visual nítido da linha sendo movida'
    );
    assert.match(
      code,
      /cursor-grab active:cursor-grabbing/,
      'A coluna da fila deve possuir cursor-grab e cursor-grabbing para sinalizar interatividade'
    );
  });

  await t.test('4. Botões de chevrons up/down não disparam o drag acidentalmente', () => {
    assert.match(
      code,
      /<button[^>]*disabled=\{globalIdx === 0\}[^>]*onMouseDown=\{\(e\) => e\.stopPropagation\(\)\}/,
      'ChevronUp deve parar propagação de mousedown para não iniciar drag'
    );
    assert.match(
      code,
      /<button[^>]*disabled=\{globalIdx === filteredGuias\.length - 1\}[^>]*onMouseDown=\{\(e\) => e\.stopPropagation\(\)\}/,
      'ChevronDown deve parar propagação de mousedown para não iniciar drag'
    );
  });
});


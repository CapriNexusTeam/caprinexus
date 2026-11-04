import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

test('Fila de Rebenefício — Confirmação de Aspecto e Soma Seletiva de Sacas (Passar o Mouse & Ctrl)', async (t) => {
  const repoRoot = process.cwd();
  const filePath = path.join(repoRoot, 'src/components/classificacao/tabs/RebeneficioFilaTab.tsx');
  assert.ok(fs.existsSync(filePath), 'RebeneficioFilaTab.tsx deve existir');
  const code = fs.readFileSync(filePath, 'utf-8');

  await t.test('1. Confirmação obrigatória ao alterar Aspecto', () => {
    // 1.1 Não altera diretamente na seleção; invoca handleAspectoSelectChange
    assert.match(
      code,
      /onChange=\{\(e\)\s*=>\s*handleAspectoSelectChange\(guia,\s*e\.target\.value\)\}/,
      'O dropdown de aspecto deve invocar handleAspectoSelectChange antes de persistir'
    );

    // 1.2 Não confirma se o valor for idêntico
    assert.match(
      code,
      /if\s*\(novoAspectoNormalizado\s*===\s*aspectoAtual\)\s*\{\s*return;\s*\}/,
      'Se o valor for idêntico ao atual, não deve abrir confirmação nem mutation'
    );

    // 1.3 Estado pendingAspectoChange guarda guia, aspecto anterior e novo aspecto
    assert.match(
      code,
      /setPendingAspectoChange\(\{\s*guia,\s*aspectoAnterior:\s*aspectoAtual,\s*novoAspecto:\s*novoAspectoNormalizado\s*\}\)/,
      'Deve registrar guia, aspectoAnterior e novoAspecto no estado pendingAspectoChange'
    );

    // 1.4 Modal de confirmação com título, valores anterior e novo, botões Cancelar e Confirmar
    assert.match(
      code,
      /ALTERAR ASPECTO\?/,
      'Modal de confirmação deve exibir título oficial ALTERAR ASPECTO?'
    );
    assert.match(
      code,
      /Aspecto atual:/,
      'Modal deve exibir o aspecto atual'
    );
    assert.match(
      code,
      /Novo aspecto:/,
      'Modal deve exibir o novo aspecto'
    );
    assert.match(
      code,
      /Confirma a alteração do Aspecto desta guia\?/,
      'Modal deve perguntar explicitamente a confirmação'
    );
    assert.match(
      code,
      /handleCancelAspectoChange/,
      'Modal deve possuir ação de Cancelar'
    );
    assert.match(
      code,
      /handleConfirmAspectoChange/,
      'Modal deve possuir ação de Confirmar Alteração'
    );

    // 1.5 Tratamento de cancelamento e de erro (rollback)
    assert.match(
      code,
      /const handleCancelAspectoChange\s*=\s*\(\)\s*=>\s*\{\s*setPendingAspectoChange\(null\);\s*\};/,
      'Ao cancelar, fecha confirmação e não persiste mutation'
    );
    assert.match(
      code,
      /Não foi possível alterar o Aspecto\. Tente novamente\./,
      'Em caso de erro na persistência, exibe notificação de erro'
    );

    // 1.6 Registro em Log/histórico se onRegistrarLog fornecido
    assert.match(
      code,
      /onRegistrarLog\(\s*['"]EDICAO['"],\s*`Alteração de Aspecto: Guia \$\{guia\.numeroGuia\}`/,
      'Deve registrar log oficial de auditoria quando onRegistrarLog estiver presente'
    );
  });

  await t.test('2. Soma Seletiva de Sacas por passagem de mouse / arraste e seleção com tecla Ctrl', () => {
    // 2.1 Coluna 6 (Quantidade de Sacas) possui eventos de mouse e clique para somar
    assert.match(
      code,
      /onMouseDown=\{\(e\)\s*=>\s*handleSacasMouseDown\(guia\.id,\s*filteredIdx,\s*e\)\}/,
      'A coluna de sacas deve iniciar a seleção no onMouseDown'
    );
    assert.match(
      code,
      /onMouseEnter=\{\(e\)\s*=>\s*handleSacasMouseEnter\(guia\.id,\s*filteredIdx,\s*e\)\}/,
      'A coluna de sacas deve somar em sequência ao passar o mouse com onMouseEnter'
    );
    assert.match(
      code,
      /onClick=\{\(e\)\s*=>\s*handleSacasClick\(guia\.id,\s*filteredIdx,\s*e\)\}/,
      'A coluna de sacas deve suportar clique direto com onClick'
    );

    // 2.2 Suporte a tecla Ctrl/Cmd e estado isCtrlActive para somar números de outras linhas
    assert.match(
      code,
      /const isCtrlOrCmd\s*=\s*e\.ctrlKey\s*\|\|\s*e\.metaKey\s*\|\|\s*isCtrlActive;/,
      'Deve verificar e.ctrlKey, e.metaKey ou isCtrlActive para adicionar linhas avulsas à soma'
    );
    assert.match(
      code,
      /const \[isCtrlActive,\s*setIsCtrlActive\]\s*=\s*useState\(false\);/,
      'Deve rastrear estado de Ctrl ativo no teclado'
    );

    // 2.3 Atributo de célula e texto copiável (select-text)
    assert.match(
      code,
      /data-sacas-cell="true"/,
      'Deve identificar a célula com data-sacas-cell="true"'
    );
    assert.match(
      code,
      /select-text/,
      'Deve permitir que o texto seja selecionável e copiado livremente com mouse'
    );

    // 2.4 Cálculo do total por useMemo e somatório numérico de Number(g.quantidadeSacas)
    assert.match(
      code,
      /const guiasSelecionadasVisiveis\s*=\s*useMemo\(/,
      'Deve calcular as guias selecionadas visíveis com useMemo'
    );
    assert.match(
      code,
      /const totalSacasSelecionadas\s*=\s*useMemo\(/,
      'Deve calcular o total de sacas selecionadas com useMemo'
    );
    assert.match(
      code,
      /Number\(g\.quantidadeSacas\)\s*\|\|\s*0/,
      'A soma deve utilizar o valor numérico de quantidadeSacas'
    );

    // 2.5 Resiliência a filtros: guias filtradas não entram no total e seleção é limpa
    assert.match(
      code,
      /filteredGuias\.filter\(g\s*=>\s*idSet\.has\(g\.id\)\)/,
      'guiasSelecionadasVisiveis deve cruzar exclusivamente com filteredGuias'
    );
    assert.match(
      code,
      /const currentVisibleIds\s*=\s*new Set\(filteredGuias\.map\(g\s*=>\s*g\.id\)\);/,
      'Deve limpar IDs que não estão mais presentes no conjunto filtrado'
    );

    // 2.6 Barra de resumo com contagem, total em sacas, indicador de Ctrl e botão de limpar soma
    assert.match(
      code,
      /guiasSelecionadasVisiveis\.length > 0 &&/,
      'Barra de resumo só é exibida quando houver itens selecionados'
    );
    assert.match(
      code,
      /TOTAL:\s*\{totalSacasSelecionadas\.toLocaleString\('pt-BR'\)\}\s*sacas/,
      'Barra de resumo deve exibir TOTAL no formato brasileiro de sacas'
    );
    assert.match(
      code,
      /CTRL ATIVO:\s*Clique para somar mais linhas/,
      'Barra de resumo deve apresentar indicador quando a tecla Ctrl estiver pressionada'
    );
    assert.match(
      code,
      /navigator\.clipboard\?\.writeText\(totalSacasSelecionadas\.toString\(\)\)/,
      'Deve possuir botão para copiar o total de sacas'
    );
    assert.match(
      code,
      /onClick=\{clearSacasSelection\}/,
      'Deve possuir botão para limpar soma'
    );

    // 2.7 Desmarcar soma com tecla Escape
    assert.match(
      code,
      /if\s*\(e\.key === 'Escape'(?:\s*&&\s*selectedSacasGuiaIds\.length > 0)?\)\s*\{\s*clearSacasSelection\(\);\s*\}/,
      'Deve desmarcar a soma ao pressionar a tecla Escape'
    );
  });
});

import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

test('Fila de Rebenefício — Confirmação de Aspecto e Soma Seletiva de Sacas', async (t) => {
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

  await t.test('2. Soma Seletiva de Sacas restrita exclusivamente à coluna Quantidade de Sacas', () => {
    // 2.1 Coluna 6 (Quantidade de Sacas) possui checkbox de seleção
    assert.match(
      code,
      /toggleSacasSelection\(guia\.id\)/,
      'A coluna de quantidade de sacas deve alternar a seleção pelo ID estável da guia'
    );

    // 2.2 Nenhuma outra coluna possui toggleSacasSelection ou checkbox de soma
    const sacasOccurrences = (code.match(/toggleSacasSelection/g) || []).length;
    // Definição da função + 1 chamada no checkbox
    assert.ok(
      sacasOccurrences <= 2,
      `toggleSacasSelection deve ocorrer apenas na definição e na coluna de sacas, encontrado: ${sacasOccurrences}`
    );

    // 2.3 Cálculo do total por useMemo e somatório numérico de Number(g.quantidadeSacas)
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

    // 2.4 Resiliência a filtros: guias filtradas não entram no total e seleção é limpa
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

    // 2.5 Barra de resumo com contagem, total em sacas e botão de limpar soma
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
      /onClick=\{clearSacasSelection\}/,
      'Deve possuir botão para limpar soma'
    );
  });
});

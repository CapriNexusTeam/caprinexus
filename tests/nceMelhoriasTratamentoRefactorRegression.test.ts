import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';

test('NCE Melhorias — Suíte de Regressão: Redesenho da Tela de Tratamento', async (t) => {
  const filePath = path.resolve('src/components/nc_ac2/tabs/NcAc2TratamentoView.tsx');
  const sourceCode = fs.readFileSync(filePath, 'utf-8');

  await t.test('1. Cabeçalho limpo: Título em destaque, badges organizados e remoção de CONTINUAR TRATAMENTO', () => {
    // Verifica que o botão poluente "CONTINUAR TRATAMENTO" foi removido
    assert.strictEqual(
      sourceCode.includes('<span>CONTINUAR TRATAMENTO</span>'),
      false,
      'O botão redundante "CONTINUAR TRATAMENTO" deve ter sido removido do cabeçalho'
    );

    // Verifica que "Agendar Reunião" foi promovido para o cabeçalho superior
    assert.match(
      sourceCode,
      /handleOpenQuickMeeting[\s\S]*?Agendar Reunião/,
      'O botão "Agendar Reunião" deve estar presente no cabeçalho superior'
    );

    // Verifica que o bloco duplicado "PRÓXIMO PASSO RECOMENDADO" foi removido
    assert.strictEqual(
      sourceCode.includes('Próximo Passo Recomendado ('),
      false,
      'O bloco "Próximo Passo Recomendado" foi removido para despoluir a visão'
    );
  });

  await t.test('2. Governança no Topo: Caixa opaca com borda âmbar e 5 cards compactos', () => {
    // Caixa de governança no topo com estilo âmbar e fundo sólido
    assert.match(
      sourceCode,
      /border-2 border-amber-500\/70 bg-slate-900 shadow-xl/,
      'A governança deve possuir destaque sólido opaco no topo com borda âmbar'
    );

    // Os 5 cards essenciais
    assert.match(sourceCode, /Aberto por/, 'Deve conter o card "Aberto por"');
    assert.match(sourceCode, /Encaminhado para/, 'Deve conter o card "Encaminhado para"');
    assert.match(sourceCode, /Prazo Limite/, 'Deve conter o card "Prazo Limite"');
    assert.match(sourceCode, /Status do SLA/, 'Deve conter o card "Status do SLA"');
    assert.match(sourceCode, /Status do Processo/, 'Deve conter o card "Status do Processo"');

    // Botão de edição para Administrador no "Aberto por"
    assert.match(
      sourceCode,
      /setIsModalEditarAutorOpen\(true\)/,
      'Administrador deve ter o botão para abrir a modal de edição de autor'
    );
  });

  await t.test('3. Eliminação da duplicidade no rodapé: Bloco inferior removido', () => {
    assert.strictEqual(
      sourceCode.includes('RODAPÉ / QUADRO DE PROCESSO FIXO E RASTREABILIDADE TOTAL'),
      false,
      'A governança duplicada no rodapé da página deve ter sido removida'
    );
  });

  await t.test('4. Investigação: Accordion exclusivo e remoção de Expandir/Recolher todos', () => {
    // Accordion exclusivo
    assert.match(
      sourceCode,
      /activeInvestigacaoAccordion[\s\S]*?toggleInvestigacaoAccordion/,
      'Deve implementar accordion exclusivo em Investigação'
    );

    // Remoção dos botões Expandir Todos / Recolher Todos
    assert.strictEqual(
      sourceCode.includes('Expandir Todos'),
      false,
      'Botões de expandir todos foram removidos em favor de navegação enxuta'
    );
    assert.strictEqual(
      sourceCode.includes('Recolher Todos'),
      false,
      'Botões de recolher todos foram removidos'
    );
  });

  await t.test('5. Plano de Ação: Botão único no cabeçalho da seção', () => {
    assert.match(
      sourceCode,
      /🎯 CRIAR AÇÃO/,
      'Deve possuir o botão unificado "🎯 CRIAR AÇÃO" no cabeçalho da seção'
    );
  });

  await t.test('6. Eficácia: Cards visuais interativos para Resolução e Recorrência', () => {
    // Card 1
    assert.match(
      sourceCode,
      /1\. A ação resolveu o problema observado\?/,
      'Deve conter a pergunta 1 em card visual'
    );
    // Card 2
    assert.match(
      sourceCode,
      /2\. O problema voltou a ocorrer após a execução das ações\?/,
      'Deve conter a pergunta 2 em card visual'
    );
  });

  await t.test('7. Autosave e persistência segura em background', () => {
    assert.match(
      sourceCode,
      /const triggerAutosave = useCallback/,
      'Deve implementar o callback de autosave com debounce'
    );
    assert.match(
      sourceCode,
      /lastAutosavedAt/,
      'Deve manter o indicador de última gravação automática'
    );
  });

  await t.test('8. Conformidade com regras de negócio e terminologia oficial', () => {
    // Não deve conter a palavra proibida "beneficiamento" em textos de interface
    assert.strictEqual(
      sourceCode.includes('beneficiamento'),
      false,
      'A palavra "beneficiamento" é estritamente proibida pelo AGENTS.md'
    );
  });
});

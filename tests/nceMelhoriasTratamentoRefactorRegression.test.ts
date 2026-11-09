import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';

test('NCE Melhorias — Suíte de Regressão: Redesenho da Tela de Tratamento e Estabilização das Etapas', async (t) => {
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

  await t.test('2. Governança no Topo: Caixa opaca com borda âmbar, SLA 48h e relógio dinâmico', () => {
    // Caixa de governança no topo com estilo âmbar e fundo sólido
    assert.match(
      sourceCode,
      /border-2 border-amber-500\/70 bg-slate-900 shadow-xl/,
      'A governança deve possuir destaque sólido opaco no topo com borda âmbar'
    );

    // Os cards essenciais
    assert.match(sourceCode, /Aberto por/, 'Deve conter o card "Aberto por"');
    assert.match(sourceCode, /Encaminhado para/, 'Deve conter o card "Encaminhado para"');
    assert.match(sourceCode, /Prazo de Tratamento/, 'Deve conter o card "Prazo de Tratamento"');
    assert.match(sourceCode, /48 horas úteis/, 'Deve destacar expressamente as 48 horas úteis');
    assert.match(sourceCode, /Relógio de SLA/, 'Deve conter o "Relógio de SLA"');
    assert.match(sourceCode, /Status do Processo/, 'Deve conter o card "Status do Processo"');

    // Botão de edição para Administrador no "Aberto por"
    assert.match(
      sourceCode,
      /setIsModalEditarAutorOpen\(true\)/,
      'Administrador deve ter o botão para abrir a modal de edição de autor'
    );
  });

  await t.test('3. Estabilização Visual das 6 Etapas: Grid estático, altura fixa e ícones semânticos', () => {
    // Grid estático em 6 colunas para evitar pulo de abas
    assert.match(
      sourceCode,
      /grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 w-full/,
      'As 6 etapas devem utilizar grid fixo para eliminar layout shift'
    );

    // Altura fixa dos botões
    assert.match(
      sourceCode,
      /h-\[58px\] p-2 rounded-xl text-left flex flex-col justify-between border/,
      'Os botões de etapas devem possuir altura fixa de 58px para ancorar a geometria'
    );

    // Ícones semânticos discretos
    assert.match(sourceCode, /FileText/, 'Deve utilizar FileText na Abertura');
    assert.match(sourceCode, /ArrowRightLeft/, 'Deve utilizar ArrowRightLeft no Tratamento');
    assert.match(sourceCode, /Search/, 'Deve utilizar Search na Investigação');
    assert.match(sourceCode, /Target/, 'Deve utilizar Target no Plano de Ação');
    assert.match(sourceCode, /ShieldCheck/, 'Deve utilizar ShieldCheck na Eficácia');
    assert.match(sourceCode, /CheckCircle2/, 'Deve utilizar CheckCircle2 no Encerramento');
  });

  await t.test('4. Atribuir a Mim (Etapa 2): Renomeado, confirmação expressa e autoria/SLA intactos', () => {
    // Não deve conter a nomenclatura ambígua "Assumir Condução"
    assert.strictEqual(
      sourceCode.includes('<span>Assumir Condução</span>'),
      false,
      'A nomenclatura antiga "Assumir Condução" deve ser substituída'
    );

    // Deve conter "Atribuir a Mim"
    assert.match(
      sourceCode,
      /handleAtribuirAMim/,
      'Deve implementar o handler handleAtribuirAMim'
    );
    assert.match(
      sourceCode,
      /<span>Atribuir a Mim<\/span>/,
      'Deve exibir o botão "Atribuir a Mim"'
    );
    assert.match(
      sourceCode,
      /Deseja se tornar o responsável pela condução deste tratamento\?/,
      'Deve exibir a confirmação prévia para assumir a responsabilidade'
    );

    // Distinção explícita entre SLA do Processo e Prazo da Etapa
    assert.match(
      sourceCode,
      /SLA do Processo:[\s\S]*?48 horas úteis/,
      'Etapa 2 deve distinguir claramente o SLA geral do processo do prazo da etapa'
    );
  });

  await t.test('5. Plano de Ação: Botão limpo "CRIAR AÇÃO" sem "+" e com ícone Target', () => {
    assert.match(
      sourceCode,
      /<Target className="w-4 h-4" \/>\s*<span>CRIAR AÇÃO<\/span>/,
      'Deve possuir o botão limpo "<Target /> CRIAR AÇÃO" sem o símbolo "+"'
    );
  });

  await t.test('6. Eficácia: Largura total (sem max-w-2xl) e grid responsivo de perguntas', () => {
    // Remoção do limitador estreito max-w-2xl
    assert.strictEqual(
      sourceCode.includes('space-y-4 max-w-2xl'),
      false,
      'Deve remover o limitador arbitrário max-w-2xl'
    );

    // Grid de perguntas 1 e 2 em 2 colunas no desktop
    assert.match(
      sourceCode,
      /grid grid-cols-1 lg:grid-cols-2 gap-4/,
      'Perguntas 1 e 2 devem ficar em 2 colunas no desktop'
    );

    // Perguntas visuais
    assert.match(
      sourceCode,
      /1\. A ação resolveu o problema observado\?/,
      'Deve conter a pergunta 1 em card visual'
    );
    assert.match(
      sourceCode,
      /2\. O problema voltou a ocorrer após a execução das ações\?/,
      'Deve conter a pergunta 2 em card visual'
    );

    // Seção de Evidências e Fundamentação
    assert.match(
      sourceCode,
      /3\. Evidências de Eficácia/,
      'Deve conter a seção 3 de evidências'
    );
    assert.match(
      sourceCode,
      /4\. Fundamentação Técnica e Parecer de Eficácia/,
      'Deve conter a seção 4 de fundamentação técnica'
    );
  });

  await t.test('7. Encerramento: Resumo consolidado em 6 áreas oficiais com status explícito', () => {
    assert.match(sourceCode, /1\. Problema e Ocorrência/);
    assert.match(sourceCode, /2\. Ação Imediata \/ Contenção/);
    assert.match(sourceCode, /3\. Causa Raiz Identificada/);
    assert.match(sourceCode, /4\. Ações 5W2H Realizadas/);
    assert.match(sourceCode, /5\. Resultado da Eficácia/);
    assert.match(sourceCode, /6\. Governança e SLA/);
    assert.match(sourceCode, /Não concluído \/ Pendente/);
  });

  await t.test('8. Autosave e persistência segura em background', () => {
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

  await t.test('9. Conformidade com regras de negócio e terminologia oficial', () => {
    // Não deve conter a palavra proibida "beneficiamento" em textos de interface
    assert.strictEqual(
      sourceCode.includes('beneficiamento'),
      false,
      'A palavra "beneficiamento" é estritamente proibida pelo AGENTS.md'
    );
  });
});

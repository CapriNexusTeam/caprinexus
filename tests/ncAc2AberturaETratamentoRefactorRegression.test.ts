import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('NC e Melhorias — Refatoração de Abertura, Lista Mestre e Etapa 3 (Investigação)', async (t) => {
  const listaMestreFile = path.resolve('src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx');
  const modalFile = path.resolve('src/components/nc_ac2/components/NcAc2NovaOcorrenciaModal.tsx');
  const tratamentoFile = path.resolve('src/components/nc_ac2/tabs/NcAc2TratamentoView.tsx');

  const listaMestreContent = fs.readFileSync(listaMestreFile, 'utf8');
  const modalContent = fs.readFileSync(modalFile, 'utf8');
  const tratamentoContent = fs.readFileSync(tratamentoFile, 'utf8');

  await t.test('1. Lista Mestre: Data primeiro com alternador desc/asc e Registro/Título segundo', () => {
    assert.match(listaMestreContent, /const\s*\[dataOrder,\s*setDataOrder\]\s*=\s*useState<'desc'\s*\|\s*'asc'>\('desc'\)/);
    
    // Verificação de thead
    const theadMatch = listaMestreContent.match(/<thead[\s\S]*?<\/thead>/);
    assert.ok(theadMatch, 'Deve conter a tag thead');
    const thead = theadMatch[0];
    
    const idxDataTh = thead.indexOf('Data');
    const idxRegistroTh = thead.indexOf('Registro / Título');
    assert.ok(idxDataTh !== -1, 'Cabeçalho Data deve existir');
    assert.ok(idxRegistroTh !== -1, 'Cabeçalho Registro / Título deve existir');
    assert.ok(idxDataTh < idxRegistroTh, 'Cabeçalho Data deve vir antes de Registro / Título');

    // Verificação de tbody
    const tbodyMatch = listaMestreContent.match(/<tbody[\s\S]*?<\/tbody>/);
    assert.ok(tbodyMatch, 'Deve conter a tag tbody');
    const tbody = tbodyMatch[0];

    // No tbody, dataAbertura formatada deve vir antes de rec.numRegistro / rec.titulo
    const idxDataTd = tbody.indexOf('rec.dataAbertura');
    const idxTituloTd = tbody.indexOf('rec.numRegistro');
    assert.ok(idxDataTd !== -1, 'Coluna de data deve ser renderizada na primeira célula do registro');
    assert.ok(idxTituloTd !== -1, 'Coluna de título deve ser renderizada na segunda célula do registro');
    assert.ok(idxDataTd < idxTituloTd, 'Célula de Data deve vir antes da célula de Registro / Título');
  });

  await t.test('2. Modal de Abertura: Título vem primeiro, setores iniciam vazios e sem infoCount', () => {
    // Inicialização vazia de setores
    assert.match(modalContent, /useState<string>\(''\)/);
    
    // Título vem antes de Descrição do Desvio
    const idxTitulo = modalContent.indexOf('Título da Ocorrência');
    const idxDescricao = modalContent.indexOf('O que você encontrou de errado?');
    assert.ok(idxTitulo !== -1, 'Campo de título deve existir');
    assert.ok(idxDescricao !== -1, 'Campo de descrição do desvio deve existir');
    assert.ok(idxTitulo < idxDescricao, 'Título deve vir antes da descrição no formulário');

    // Remoção de infoCount nos campos de setor, local e origem
    assert.doesNotMatch(modalContent, /infoCount=\{setoresHomologados\.length\}/);
    assert.doesNotMatch(modalContent, /infoCount=\{locaisDisponiveis\.length\}/);
    assert.doesNotMatch(modalContent, /infoCount=\{origensDesvio\.length\}/);

    // Ocultamento de Direcionamento do Tratamento Inicial
    assert.doesNotMatch(modalContent, /Direcionamento do Tratamento Inicial/);

    // Integração com inventário patrimonial
    assert.match(modalContent, /inventario_patrimonial/);
  });

  await t.test('3. Etapa 1 e Etapa 2: Ênfase nos títulos dos campos, remoção de botões de troca no condutor e remoção do Nível de Tratamento na Etapa 3', () => {
    // Etapa 1 possui exibição de Aberto por
    assert.match(tratamentoContent, /Aberto por:/);
    assert.match(tratamentoContent, /record\.emitente/);

    // Etapa 1 e Etapa 2 possuem ênfase visual padronizada nos labels
    assert.match(tratamentoContent, /font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5/);
    assert.match(tratamentoContent, /span className="w-1.5 h-1.5 rounded-full bg-emerald-500"/);

    // Etapa 2 não possui botões inline para trocar quem abriu por eu ao lado do input
    assert.doesNotMatch(tratamentoContent, /Quem abriu \(/);

    // Etapa 3 removeu o seletor Nível do Tratamento do cabeçalho
    assert.doesNotMatch(tratamentoContent, /<span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Nível do Tratamento:<\/span>/);
  });

  await t.test('4. Etapa 3: 3 opções em lista suspensa/cards expansíveis com 2 opções claras de porquês', () => {
    // Card 1: 6M Ishikawa (Obrigatório)
    assert.match(tratamentoContent, /1\. O que pode ter provocado esta ocorrência\? \(6M Ishikawa\)/);
    assert.match(tratamentoContent, /is6mOpen/);

    // Card 2: Porquês (Obrigatório com 2 opções de metodologia)
    assert.match(tratamentoContent, /2\. Encontrar a Causa Raiz através dos Porquês/);
    assert.match(tratamentoContent, /1ª Opção: 3 Porquês/);
    assert.match(tratamentoContent, /2ª Opção: 5 Porquês/);
    assert.match(tratamentoContent, /isPorquesOpen/);

    // Card 3: Matriz de Risco FMEA (Opcional / NC Crítica)
    assert.match(tratamentoContent, /3\. Matriz de Risco FMEA/);
    assert.match(tratamentoContent, /desejaFmea/);
  });

  await t.test('5. Histórico unificado no rodapé presente em todas as etapas com filtros', () => {
    assert.match(tratamentoContent, /Histórico de Alterações e Responsabilidade/);
    assert.match(tratamentoContent, /filtroHistorico/);
    assert.match(tratamentoContent, /Passagens de Condução/);
    assert.match(tratamentoContent, /Edições de Campos/);
  });

  await t.test('6. Reuniões vinculadas: botão sutil com pulso suave sem acúmulo de ++ e agendamento na mesma data', () => {
    // Botão de agendar com pulso e sem "+ +"
    assert.match(tratamentoContent, /animate-ping/);
    assert.match(tratamentoContent, /<span>Agendar Reunião<\/span>/);
    assert.doesNotMatch(tratamentoContent, /\+ \+ Agendar/);
    assert.doesNotMatch(tratamentoContent, /\+ v Agendar/);

    // Modal de agendamento suporta reaproveitamento da mesma data de reuniões existentes ou hoje
    assert.match(tratamentoContent, /Mesma data:/);
    assert.match(tratamentoContent, /Nova nesta mesma data/);
  });
});

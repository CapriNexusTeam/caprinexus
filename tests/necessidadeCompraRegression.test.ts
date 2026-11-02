import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseExcelClipboardText,
  parsePossibleNumber,
  formatReferenceDate,
  parseDateToIso,
  consolidateSources,
  calculatePurchaseNeed
} from '../src/services/purchaseNeedEngine';
import { NecessidadeCompraImportRecord } from '../src/components/classificacao/necessidadeCompra/types';

test('Necessidade de Compra - Parser de Colagem do Excel (Ctrl+C)', async (t) => {
  await t.test('Interpreta cabeçalho e registros tabulares separados por tabulação', () => {
    const rawExcel = [
      'Lote\tQualidade\tSacas\tUmidade\tPeneira',
      'LT-001\tCereja Descascado\t150\t11,5\t16+',
      'LT-002\tNatural Especial\t320\t11,8\t15/16',
      'LT-003\tBebida Dura\t80\t12,0\t14+'
    ].join('\r\n');

    const result = parseExcelClipboardText(rawExcel);

    assert.equal(result.error, undefined);
    assert.deepEqual(result.headers, ['Lote', 'Qualidade', 'Sacas', 'Umidade', 'Peneira']);
    assert.equal(result.validRows, 3);
    assert.equal(result.rows[0]['Lote'], 'LT-001');
    assert.equal(result.rows[0]['Sacas'], 150);
    assert.equal(result.rows[0]['Umidade'], 11.5);
    assert.equal(result.rows[1]['Sacas'], 320);
  });

  await t.test('Preserva zeros à esquerda em códigos textuais (ex: "00125")', () => {
    assert.equal(parsePossibleNumber('00125'), '00125');
    assert.equal(parsePossibleNumber('08'), '08');
    assert.equal(parsePossibleNumber('000987'), '000987');
  });

  await t.test('Converte números brasileiros com milhar e decimal corretamente', () => {
    assert.equal(parsePossibleNumber('1.500,50'), 1500.5);
    assert.equal(parsePossibleNumber('1500,50'), 1500.5);
    assert.equal(parsePossibleNumber('1.500'), 1500);
    assert.equal(parsePossibleNumber('25.400'), 25400);
    assert.equal(parsePossibleNumber('42'), 42);
    assert.equal(parsePossibleNumber(''), '');
  });

  await t.test('Valida conteúdo com menos de 2 linhas e alerta claramente', () => {
    const onlyHeader = 'Lote\tSacas\tStatus';
    const result = parseExcelClipboardText(onlyHeader);

    assert.ok(result.error);
    assert.match(result.error, /ao menos 1 linha de cabeçalho e 1 linha de dados/);
  });

  await t.test('Detecta linhas com colunas anômalas ou corrompidas', () => {
    const invalidData = [
      'Lote\tSacas',
      'LT-001\t100\textra1\textra2\textra3\textra4',
      'LT-002\t200'
    ].join('\n');

    const result = parseExcelClipboardText(invalidData);
    assert.ok(result.error);
    assert.equal(result.errorLine, 2);
    assert.match(result.error, /Linha 2 possui quantidade de colunas/);
  });
});

test('Necessidade de Compra - Data de Referência e Datas Históricas', async (t) => {
  await t.test('Formata data YYYY-MM-DD para DD/MM/AAAA', () => {
    assert.equal(formatReferenceDate('2026-10-25'), '25/10/2026');
    assert.equal(formatReferenceDate('2026-10-31'), '31/10/2026');
  });

  await t.test('Converte data brasileira para ISO YYYY-MM-DD', () => {
    assert.equal(parseDateToIso('25/10/2026'), '2026-10-25');
    assert.equal(parseDateToIso('31/10/2026'), '2026-10-31');
  });
});

test('Necessidade de Compra - Consolidação das Duas Fontes na Mesma Data', async (t) => {
  const mockStockImport: NecessidadeCompraImportRecord = {
    id: 'imp_STOCK_2026-10-25_v1',
    referenceDate: '2026-10-25',
    datasetType: 'STOCK_POSITION',
    importedAt: '2026-10-31T09:30:00Z',
    importedBy: 'operador@caprinexus.com.br',
    rowCount: 320,
    columnCount: 8,
    headers: ['Lote', 'Sacas'],
    version: 1,
    status: 'active',
    chunkCount: 2,
    createdAt: '2026-10-31T09:30:00Z',
    updatedAt: '2026-10-31T09:30:00Z'
  };

  const mockExportImport: NecessidadeCompraImportRecord = {
    id: 'imp_EXPORT_2026-10-25_v1',
    referenceDate: '2026-10-25',
    datasetType: 'EXPORT_CS',
    importedAt: '2026-10-31T09:45:00Z',
    importedBy: 'exportacao@caprinexus.com.br',
    rowCount: 140,
    columnCount: 6,
    headers: ['Contrato', 'SacasCompromissadas'],
    version: 1,
    status: 'active',
    chunkCount: 1,
    createdAt: '2026-10-31T09:45:00Z',
    updatedAt: '2026-10-31T09:45:00Z'
  };

  await t.test('Identifica consolidação completa quando ambas as fontes estão presentes', () => {
    const consolidation = consolidateSources('2026-10-25', [mockStockImport, mockExportImport]);
    assert.equal(consolidation.isComplete, true);
    assert.equal(consolidation.missingSources.length, 0);
    assert.equal(consolidation.totalStockRows, 320);
    assert.equal(consolidation.totalExportRows, 140);
    assert.equal(consolidation.stockStatus.isImported, true);
    assert.equal(consolidation.exportStatus.isImported, true);
  });

  await t.test('Identifica fonte ausente e sinaliza dados incompletos', () => {
    const consolidation = consolidateSources('2026-10-25', [mockStockImport]);
    assert.equal(consolidation.isComplete, false);
    assert.deepEqual(consolidation.missingSources, ['CS Exportação']);
    assert.equal(consolidation.stockStatus.isImported, true);
    assert.equal(consolidation.exportStatus.isImported, false);
  });
});

test('Necessidade de Compra - Motor de Cálculo Desacoplado (Sem Fórmulas Inventadas)', async (t) => {
  await t.test('Motor indica que aguarda homologação do modelo oficial do usuário', () => {
    const result = calculatePurchaseNeed([], []);
    assert.equal(result.isConfigured, false);
    assert.equal(result.statusMessage, 'Cálculo de Necessidade de Compra aguardando configuração das regras do modelo.');
    assert.equal(result.summary.totalItensNecessidade, 0);
    assert.equal(result.summary.totalSacasEstimadas, 0);
  });
});

test('Necessidade de Compra - Verificação de Regras Estruturais e Interface (Refatoração Visual)', async (t) => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  await t.test('NecessidadeCompraModuleView não contém o breadcrumb antigo', () => {
    const viewPath = path.resolve('src/components/classificacao/necessidadeCompra/NecessidadeCompraModuleView.tsx');
    const content = fs.readFileSync(viewPath, 'utf8');

    // Breadcrumb antigo continha: Módulo › Operações Classificação › Necessidade de Compra
    assert.equal(content.includes('Breadcrumb Contextual'), false);
    assert.equal(content.includes('<span>Módulo</span>'), false);
    assert.equal(content.includes('Operações Classificação</span>\n          <span>›</span>'), false);
  });

  await t.test('NecessidadeCompraModuleView define as 4 abas oficiais na ordem correta', () => {
    const viewPath = path.resolve('src/components/classificacao/necessidadeCompra/NecessidadeCompraModuleView.tsx');
    const content = fs.readFileSync(viewPath, 'utf8');

    assert.ok(content.includes("setActiveTab('dashboard')"), 'Deve conter aba dashboard');
    assert.ok(content.includes("setActiveTab('historico')"), 'Deve conter aba historico');
    assert.ok(content.includes("setActiveTab('sugestoes')"), 'Deve conter aba sugestoes');
    assert.ok(content.includes("setActiveTab('log')"), 'Deve conter aba log');

    // Ordem no seletor de abas
    const posDashboard = content.indexOf("setActiveTab('dashboard')");
    const posHistorico = content.indexOf("setActiveTab('historico')");
    const posSugestoes = content.indexOf("setActiveTab('sugestoes')");
    const posLog = content.indexOf("setActiveTab('log')");

    assert.ok(posDashboard < posHistorico, 'Dashboard deve vir antes de Histórico');
    assert.ok(posHistorico < posSugestoes, 'Histórico deve vir antes de Sugestões');
    assert.ok(posSugestoes < posLog, 'Sugestões deve vir antes de Log');

    // Componentes padronizados integrados
    assert.ok(content.includes('<ModuloSugestoesTab'), 'Deve renderizar ModuloSugestoesTab');
    assert.ok(content.includes('<ModuloLogsTab'), 'Deve renderizar ModuloLogsTab');
  });

  await t.test('Cards de Posição do Estoque e CS Exportação utilizam fundos sólidos sem vazamento', () => {
    const tabPath = path.resolve('src/components/classificacao/necessidadeCompra/tabs/NecessidadeCompraDashboardTab.tsx');
    const content = fs.readFileSync(tabPath, 'utf8');

    // Não deve utilizar opacidades translúcidas nos cards que deixem o fundo vazar
    assert.equal(content.includes('bg-slate-900/50'), false, 'Não deve conter bg-slate-900/50 nos cards');
    assert.equal(content.includes('bg-slate-900/90'), false, 'Não deve conter bg-slate-900/90 nos cards');

    // Deve conter bg-slate-900 sólido
    assert.ok(content.includes('bg-slate-900 border-emerald-500/40'), 'Posição do Estoque deve ter fundo sólido com destaque esmeralda');
    assert.ok(content.includes('bg-slate-900 border-blue-500/40'), 'CS Exportação deve ter fundo sólido com destaque azul');
  });
});



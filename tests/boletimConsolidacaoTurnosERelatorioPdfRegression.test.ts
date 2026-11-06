import { describe, it } from 'node:test';
import assert from 'node:assert';
import { 
  getDailyProductionSummary, 
  normalizeShiftName 
} from '../src/services/dailyProductionConsolidationService';
import { 
  prepareBoletimDiarioData, 
  exportBoletimDiarioPDF 
} from '../src/services/pdfExportService';
import { ProductionEntry } from '../src/types';

/**
 * Utilitário para extrair texto dos fluxos internos das páginas do jsPDF
 */
function extractPdfStreamText(doc: any): string {
  const totalPages = doc.internal.getNumberOfPages();
  let text = '';
  for (let i = 1; i <= totalPages; i++) {
    const pageLines: string[] = doc.internal.pages[i] || [];
    for (const line of pageLines) {
      const matches = line.match(/\((?:\\.|[^()\\])*\)/g);
      if (matches) {
        text += matches.map(m => m.slice(1, -1).replace(/\\([()\\])/g, '$1')).join(' ') + ' ';
      }
    }
    text += '\n';
  }
  return text;
}

describe('Regressão Completa — Boletim Diário / Consolidação de Múltiplos Turnos e PDF Oficial', () => {

  it('1. Deve consolidar turnos múltiplos (1º e 2º turno) no mesmo dia (420 sc + 380 sc = 800 sc)', () => {
    const selectedDate = '2026-08-04';
    const entries: ProductionEntry[] = [
      {
        id: 'e1',
        data: '2026-08-04',
        turno: '1º',
        setor: 'REBENEFÍCIO',
        atividade: 'REBENEFÍCIO (PRODUÇÃO)',
        tipoOperacao: 'PROPRIO',
        qtddSacas: 420,
        horasProducao: '06:00',
        horasSemProducao: '01:00',
        numColab: 3,
      },
      {
        id: 'e2',
        data: '2026-08-04',
        turno: '2º',
        setor: 'REBENEFÍCIO',
        atividade: 'REBENEFÍCIO (PRODUÇÃO)',
        tipoOperacao: 'PROPRIO',
        qtddSacas: 380,
        horasProducao: '06:00',
        horasSemProducao: '01:00',
        numColab: 3,
      },
    ];

    const summary = getDailyProductionSummary(entries, selectedDate, { metaDiaria: 800, metaHora: 64 });

    // Verificação de turnos detectados
    assert.strictEqual(summary.shifts.length, 2, 'Deve identificar exatamente 2 turnos no dia');
    assert.deepStrictEqual(summary.availableShifts, ['1º Turno', '2º Turno']);

    // Consolidação de Rebenefício Produção
    const rebenAct = summary.activities.find(a => a.key === 'REBENEFICIO_PRODUCAO');
    assert.ok(rebenAct, 'Atividade REBENEFICIO_PRODUCAO deve existir');
    assert.strictEqual(rebenAct.totalVolume, 800, 'Volume total consolidado deve ser 800 sc (420 + 380)');
    assert.strictEqual(rebenAct.byShift['1º Turno'].volume, 420, '1º Turno deve ter 420 sc');
    assert.strictEqual(rebenAct.byShift['2º Turno'].volume, 380, '2º Turno deve ter 380 sc');

    // Total diário
    assert.strictEqual(summary.totals.volumeTotalDia, 800);
    assert.strictEqual(summary.totals.volumeTotalKg, 48000);
    assert.strictEqual(summary.rebeneficio.producaoLiquida, 800);
    assert.strictEqual(summary.rebeneficio.metaAtingida, true, 'Meta diária de 800 sc deve estar atingida');
  });

  it('2. Deve calcular ritmo médio consolidado ponderado (volume_total / horas_produtivas) e NUNCA média simples', () => {
    const selectedDate = '2026-08-04';
    const entries: ProductionEntry[] = [
      {
        id: 'e1',
        data: '2026-08-04',
        turno: '1º',
        setor: 'EXPEDIÇÃO',
        atividade: 'EXPEDIÇÃO (EMBARQUE)',
        tipoOperacao: 'PROPRIO',
        qtddSacas: 400,
        horasProducao: '04:00', // Ritmo: 100 sc/h
        numColab: 4,
      },
      {
        id: 'e2',
        data: '2026-08-04',
        turno: '2º',
        setor: 'EXPEDIÇÃO',
        atividade: 'EXPEDIÇÃO (EMBARQUE)',
        tipoOperacao: 'PROPRIO',
        qtddSacas: 400,
        horasProducao: '08:00', // Ritmo: 50 sc/h
        numColab: 4,
      },
    ];

    const summary = getDailyProductionSummary(entries, selectedDate);
    const embAct = summary.activities.find(a => a.key === 'EXPEDICAO_EMBARQUE');
    assert.ok(embAct);

    // Média simples seria (100 + 50) / 2 = 75 sc/h (ERRADO!)
    // Ponderado correto: 800 sc / 12h = 66,67 -> 67 sc/h
    assert.strictEqual(embAct.totalVolume, 800);
    assert.strictEqual(embAct.horasProdDec, 12);
    assert.strictEqual(embAct.ritmoConsolidado, 67, 'Ritmo deve ser 67 sc/h (ponderado) e não 75 sc/h');
  });

  it('3. Conciliação matemática de titularidade: Capricórnio + Terceiros === Total Consolidado', () => {
    const selectedDate = '2026-08-04';
    const entries: ProductionEntry[] = [
      { id: '1', data: '2026-08-04', setor: 'RECEBIMENTO', atividade: 'RECEBIMENTO', tipoOperacao: 'PROPRIO', qtddSacas: 1500 },
      { id: '2', data: '2026-08-04', setor: 'REBENEFÍCIO', atividade: 'REBENEFÍCIO (PRODUÇÃO)', tipoOperacao: 'PROPRIO', qtddSacas: 800 },
      { id: '3', data: '2026-08-04', setor: 'EXPEDIÇÃO', atividade: 'EXPEDIÇÃO (EMBARQUE)', tipoOperacao: 'TERCEIRO', clienteTerceiro: 'Fazenda Santa Tereza', qtddSacas: 666 },
    ];

    const summary = getDailyProductionSummary(entries, selectedDate);

    assert.strictEqual(summary.ownership.capricornio.dia, 2300, 'Volume Próprio deve ser 1500 + 800 = 2300 sc');
    assert.strictEqual(summary.ownership.terceiros.dia, 666, 'Volume Terceiros deve ser 666 sc');
    assert.strictEqual(summary.ownership.total.dia, 2966, 'Total Consolidado deve ser 2300 + 666 = 2966 sc');
    assert.strictEqual(summary.ownership.isBalanced, true, 'Consistência matemática deve ser válida (100% conciliado)');
    assert.strictEqual(summary.ownership.divergenceSacas, 0);
  });

  it('4. Deve gerar o PDF oficial em exatamente 4 páginas executivas com detalhamento por turno', () => {
    const selectedDate = '2026-08-04';
    const entries: ProductionEntry[] = [
      { id: '1', data: '2026-08-04', turno: '1º', setor: 'RECEBIMENTO', atividade: 'RECEBIMENTO', tipoOperacao: 'PROPRIO', qtddSacas: 600, horasProducao: '06:00', numColab: 3 },
      { id: '2', data: '2026-08-04', turno: '2º', setor: 'RECEBIMENTO', atividade: 'RECEBIMENTO', tipoOperacao: 'PROPRIO', qtddSacas: 400, horasProducao: '04:00', numColab: 3 },
      { id: '3', data: '2026-08-04', turno: '1º', setor: 'REBENEFÍCIO', atividade: 'REBENEFÍCIO (PRODUÇÃO)', tipoOperacao: 'PROPRIO', qtddSacas: 420, horasProducao: '06:00', numColab: 3 },
      { id: '4', data: '2026-08-04', turno: '2º', setor: 'REBENEFÍCIO', atividade: 'REBENEFÍCIO (PRODUÇÃO)', tipoOperacao: 'PROPRIO', qtddSacas: 380, horasProducao: '06:00', numColab: 3 },
      { id: '5', data: '2026-08-04', turno: '1º', setor: 'EXPEDIÇÃO', atividade: 'EXPEDIÇÃO (EMBARQUE)', tipoOperacao: 'TERCEIRO', clienteTerceiro: 'Parceiro do Café', qtddSacas: 500, horasProducao: '05:00', numColab: 4 },
    ];

    const data = prepareBoletimDiarioData(entries, selectedDate, 'ALL');
    const doc = exportBoletimDiarioPDF(data);
    assert.ok(doc);

    // Relatório oficial executivo deve ter exatamente 4 páginas
    const totalPages = doc.internal.getNumberOfPages();
    assert.strictEqual(totalPages, 4, `PDF oficial do Boletim Diário deve ter exatamente 4 páginas (teve ${totalPages})`);

    const pdfText = extractPdfStreamText(doc);

    // Página 1: Resumo Executivo e Turnos
    assert.ok(pdfText.includes('RESUMO CONSOLIDADO POR TURNO DE TRABALHO'));
    assert.ok(pdfText.includes('DESTAQUES EXECUTIVOS DO DIA'));
    assert.ok(pdfText.includes('1º Turno'));
    assert.ok(pdfText.includes('2º Turno'));

    // Página 2: Desempenho Operacional e Guias
    assert.ok(pdfText.includes('DESEMPENHO OPERACIONAL POR SETOR E ATIVIDADE'));
    assert.ok(pdfText.includes('GUIAS E LOTES MOVIMENTADOS NO DIA'));
    assert.ok(pdfText.includes('800 sc'), 'Deve constar o total consolidado de 800 sc de Rebenefício');

    // Página 3: Rebenefício e Terceiros
    assert.ok(pdfText.includes('REBENEFÍCIO'));
    assert.ok(pdfText.includes('PRESTAÇÃO A TERCEIROS'));
    assert.ok(pdfText.includes('Parceiro do Café'));

    // Página 4: Ocorrências e Tendências
    assert.ok(pdfText.includes('OCORRÊNCIAS E PARADAS OPERACIONAIS NO DIA'));
    assert.ok(pdfText.includes('RANKINGS OPERACIONAIS (DIA E SEMANA)'));
    assert.ok(pdfText.includes('EVOLUÇÃO HISTÓRICA ANUAL'));

    // Rodapé
    assert.ok(pdfText.includes('Página 4 de 4'));
    assert.ok(!pdfText.includes('&'), 'Proibido caractere &');
    assert.ok(!pdfText.includes('beneficiamento'), 'Proibido termo beneficiamento');
    assert.ok(!pdfText.includes('Talos'), 'Proibido marca Talos');
  });

  it('5. Reprodutibilidade histórica: selecionar data retroativa não mistura com outras datas', () => {
    const entries: ProductionEntry[] = [
      { id: 'past1', data: '2026-05-10', turno: '1º', setor: 'RECEBIMENTO', atividade: 'RECEBIMENTO', tipoOperacao: 'PROPRIO', qtddSacas: 700 },
      { id: 'past2', data: '2026-05-10', turno: '2º', setor: 'RECEBIMENTO', atividade: 'RECEBIMENTO', tipoOperacao: 'PROPRIO', qtddSacas: 300 },
      { id: 'curr1', data: '2026-11-06', turno: '1º', setor: 'RECEBIMENTO', atividade: 'RECEBIMENTO', tipoOperacao: 'PROPRIO', qtddSacas: 9999 },
    ];

    const summary = getDailyProductionSummary(entries, '2026-05-10');
    assert.strictEqual(summary.totals.volumeTotalDia, 1000, 'Total deve ser exatamente 700 + 300 = 1000 sc da data retroativa');
    assert.strictEqual(summary.shifts.length, 2);
    assert.ok(!JSON.stringify(summary.totals.volumeTotalDia).includes('9999'), 'Não deve vazar dados da data corrente');
  });

});

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { 
  getMonthlyRebeneficioFromEntries, 
  getWeeklyMatrixFromEntries, 
  hoursToTime, 
  timeToHours,
  loadRebeneficioTarget,
  loadSectorTargets,
  parseDateSafe
} from '../src/services/warehouseData';
import { exportBoletimDiarioPDF, prepareBoletimDiarioData } from '../src/services/pdfExportService';
import { ProductionEntry } from '../src/types';

describe('Correção de Erro — Alteração de Data no Boletim Diário', () => {
  const sampleEntries: ProductionEntry[] = [
    {
      id: 'prod-001',
      data: '2026-11-06',
      setor: 'RECEBIMENTO',
      atividade: 'RECEBIMENTO',
      qtddSacas: 1500,
      tipoOperacao: 'PROPRIA',
      horasProducao: '08:00',
      horasSemProducao: '01:00',
      numColab: 4,
      detalhes: 'Lote teste próprio',
    },
    {
      id: 'prod-002',
      data: '2026-11-06',
      setor: 'REBENEFÍCIO',
      atividade: 'REBENEFÍCIO (PRODUÇÃO)',
      qtddSacas: 850,
      tipoOperacao: 'TERCEIRO',
      clienteTerceiro: 'Fazenda Santa Maria',
      horasProducao: '08:00',
      horasSemProducao: '00:30',
      numColab: 6,
      detalhes: 'Café de parceiro terceiro',
    },
    {
      id: 'prod-003',
      data: '2026-11-05',
      setor: 'REBENEFÍCIO',
      atividade: 'REBENEFÍCIO (PRODUÇÃO)',
      qtddSacas: 800,
      tipoOperacao: 'PROPRIA',
      horasProducao: '08:00',
      horasSemProducao: '00:00',
      numColab: 5,
      detalhes: 'Produção própria do dia anterior',
    },
    {
      id: 'prod-004',
      data: '2026-10-15',
      setor: 'EXPEDIÇÃO',
      atividade: 'EXPEDIÇÃO (EMBARQUE)',
      qtddSacas: 600,
      tipoOperacao: 'PROPRIA',
      horasProducao: '06:00',
      horasSemProducao: '00:00',
      numColab: 3,
      detalhes: 'Embarque do mês anterior',
    },
    {
      id: 'prod-005',
      data: '2025-08-20',
      setor: 'RECEBIMENTO',
      atividade: 'RECEBIMENTO',
      qtddSacas: 1200,
      tipoOperacao: 'PROPRIA',
      horasProducao: '07:30',
      horasSemProducao: '01:00',
      numColab: 4,
      detalhes: 'Entrada de ano anterior',
    }
  ];

  it('1. Cenário Obrigatório 1: Alterar a data para o dia anterior (de 2026-11-06 para 2026-11-05)', () => {
    const selectedDate = '2026-11-05';
    const data = prepareBoletimDiarioData(sampleEntries, selectedDate);
    assert.strictEqual(data.date, '2026-11-05');
    assert.strictEqual(data.totalDia, 800, 'Total do dia 2026-11-05 deve ser exatamente 800 sacas');
    assert.strictEqual(data.volumeProprioDia, 800);
    assert.strictEqual(data.volumeTerceiroDia, 0);

    const doc = exportBoletimDiarioPDF(data);
    assert.ok(doc, 'PDF deve ser gerado com sucesso para o dia anterior');
  });

  it('2. Cenário Obrigatório 2: Alterar para o dia seguinte (de 2026-11-06 para 2026-11-07)', () => {
    const selectedDate = '2026-11-07';
    const data = prepareBoletimDiarioData(sampleEntries, selectedDate);
    assert.strictEqual(data.date, '2026-11-07');
    assert.strictEqual(data.totalDia, 0, 'Dia 2026-11-07 sem lançamentos deve registrar 0 sacas');
    assert.strictEqual(data.volumeProprioDia, 0);
    assert.strictEqual(data.volumeTerceiroDia, 0);

    const doc = exportBoletimDiarioPDF(data);
    assert.ok(doc, 'PDF deve ser gerado sem erro para dia posterior');
  });

  it('3. Cenário Obrigatório 3: Selecionar datas de meses diferentes (2026-10-15)', () => {
    const selectedDate = '2026-10-15';
    const data = prepareBoletimDiarioData(sampleEntries, selectedDate);
    assert.strictEqual(data.date, '2026-10-15');
    assert.strictEqual(data.totalDia, 600, 'Dia 15/10/2026 deve consolidar 600 sacas');

    const monthlyTracker = getMonthlyRebeneficioFromEntries(sampleEntries, '2026-10', 800);
    assert.strictEqual(monthlyTracker.length, 31, 'Outubro deve possuir 31 dias');
    
    const doc = exportBoletimDiarioPDF(data);
    assert.ok(doc, 'PDF gerado com sucesso para mês diferente');
  });

  it('4. Cenário Obrigatório 4: Selecionar datas de anos diferentes (2025-08-20 e ano sem movimentações 2027-01-01)', () => {
    // Ano com dados (2025)
    const data2025 = prepareBoletimDiarioData(sampleEntries, '2025-08-20');
    assert.strictEqual(data2025.date, '2025-08-20');
    assert.strictEqual(data2025.totalDia, 1200);

    // Ano sem movimentações (2027)
    const data2027 = prepareBoletimDiarioData(sampleEntries, '2027-01-01');
    assert.strictEqual(data2027.date, '2027-01-01');
    assert.strictEqual(data2027.totalDia, 0);

    const doc2025 = exportBoletimDiarioPDF(data2025);
    const doc2027 = exportBoletimDiarioPDF(data2027);
    assert.ok(doc2025);
    assert.ok(doc2027);
  });

  it('5. Cenário Obrigatório 5: Selecionar uma data sem movimentações (0 sacas e sem erros)', () => {
    const emptyDate = '2026-06-15';
    const data = prepareBoletimDiarioData(sampleEntries, emptyDate);
    assert.strictEqual(data.totalDia, 0);
    assert.strictEqual(data.volumeProprioDia, 0);
    assert.strictEqual(data.volumeTerceiroDia, 0);
    assert.strictEqual(data.sectorCards.length, 8);

    const doc = exportBoletimDiarioPDF(data);
    assert.ok(doc);
  });

  it('6. Cenário Obrigatório 6: Alternar entre relatório diário e período personalizado', () => {
    // Relatório diário
    const dataDia = prepareBoletimDiarioData(sampleEntries, '2026-11-06', 'ALL', 'dia');
    assert.strictEqual(dataDia.dateMode, 'dia');
    assert.strictEqual(dataDia.totalDia, 2350);

    // Relatório por período (01/11/2026 a 06/11/2026)
    const dataPeriodo = prepareBoletimDiarioData(
      sampleEntries,
      '2026-11-06',
      'ALL',
      'periodo',
      '2026-11-01',
      '2026-11-06'
    );
    assert.strictEqual(dataPeriodo.dateMode, 'periodo');
    assert.strictEqual(dataPeriodo.totalDia, 3150, 'Soma do período deve incluir 1500 + 850 + 800 = 3150 sacas');
    assert.strictEqual(dataPeriodo.startDate, '2026-11-01');
    assert.strictEqual(dataPeriodo.endDate, '2026-11-06');

    // Alternar de volta para dia
    const dataDiaVolta = prepareBoletimDiarioData(sampleEntries, '2026-11-05', 'ALL', 'dia');
    assert.strictEqual(dataDiaVolta.dateMode, 'dia');
    assert.strictEqual(dataDiaVolta.totalDia, 800);
  });

  it('7. Cenário Obrigatório 7: Gerar o PDF após alterar a data em todas as modalidades', () => {
    const dates = ['2026-11-05', '2026-11-06', '2026-10-15', '2025-08-20', '2027-03-10'];
    for (const d of dates) {
      const data = prepareBoletimDiarioData(sampleEntries, d);
      const doc = exportBoletimDiarioPDF(data);
      assert.ok(doc, `PDF deve ser gerado sem exceção para ${d}`);
      assert.ok(doc.internal.getNumberOfPages() >= 1);
    }
  });

  it('8. Cenário Obrigatório 8: Conferir se os dados exibidos correspondem exatamente à data selecionada', () => {
    const data05 = prepareBoletimDiarioData(sampleEntries, '2026-11-05');
    assert.strictEqual(data05.date, '2026-11-05');
    assert.strictEqual(data05.totalDia, 800);

    const data06 = prepareBoletimDiarioData(sampleEntries, '2026-11-06');
    assert.strictEqual(data06.date, '2026-11-06');
    assert.strictEqual(data06.totalDia, 2350);

    // Não pode haver contaminação cruzada entre as datas
    assert.notStrictEqual(data05.totalDia, data06.totalDia);
  });

  it('9. Validação de Fuso Horário e Robustez de parseDateSafe', () => {
    // Testes de parseDateSafe com formatos variados
    const d1 = parseDateSafe('2026-11-06');
    assert.strictEqual(d1.getFullYear(), 2026);
    assert.strictEqual(d1.getMonth() + 1, 11);
    assert.strictEqual(d1.getDate(), 6);

    const d2 = parseDateSafe('06/11/2026');
    assert.strictEqual(d2.getFullYear(), 2026);
    assert.strictEqual(d2.getMonth() + 1, 11);
    assert.strictEqual(d2.getDate(), 6);

    const d3 = parseDateSafe('06-11-2026');
    assert.strictEqual(d3.getFullYear(), 2026);
    assert.strictEqual(d3.getMonth() + 1, 11);
    assert.strictEqual(d3.getDate(), 6);

    // Sem input ou vazio deve retornar Date válido atual sem crash
    const dEmpty = parseDateSafe('');
    assert.ok(!isNaN(dEmpty.getTime()));
  });
});

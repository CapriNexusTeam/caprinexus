import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  getDailyProductionSummary,
  normalizeShiftName,
  getCleanSacas,
} from '../src/services/dailyProductionConsolidationService';
import { ProductionEntry } from '../src/types';

describe('Serviço Central de Consolidação Diária de Produção e Múltiplos Turnos', () => {

  it('1. Deve consolidar múltiplos turnos para o mesmo dia e atividade (420 sc + 380 sc = 800 sc)', () => {
    const referenceDate = '2026-08-04';
    const entries: ProductionEntry[] = [
      {
        id: 'ent-1',
        data: referenceDate,
        turno: '1º',
        atividade: 'REBENEFÍCIO (PRODUÇÃO)',
        setor: 'REBENEFÍCIO',
        qtddSacas: 420,
        numGuia: 'GUIA-001',
        horasProducao: '05:20',
        horasSemProducao: '00:00',
        numColab: 4,
        detalhes: 'Lote 101',
      },
      {
        id: 'ent-2',
        data: referenceDate,
        turno: '2º',
        atividade: 'REBENEFÍCIO (PRODUÇÃO)',
        setor: 'REBENEFÍCIO',
        qtddSacas: 380,
        numGuia: 'GUIA-002',
        horasProducao: '04:45',
        horasSemProducao: '00:00',
        numColab: 4,
        detalhes: 'Lote 102',
      },
    ];

    // Visão 'ALL' (Padrão: Todos os Turnos)
    const summaryAll = getDailyProductionSummary(entries, referenceDate, { shiftFilter: 'ALL' });
    assert.strictEqual(summaryAll.totals.volumeTotalDia, 800, 'Total do dia deve ser 800 sc');
    assert.strictEqual(summaryAll.availableShifts.length, 2, 'Devem existir 2 turnos detectados');
    assert.ok(summaryAll.availableShifts.includes('1º Turno'));
    assert.ok(summaryAll.availableShifts.includes('2º Turno'));

    const rebenAct = summaryAll.activities.find(a => a.key === 'REBENEFICIO_PRODUCAO');
    assert.ok(rebenAct, 'Atividade Rebenefício (Produção) deve estar presente');
    assert.strictEqual(rebenAct?.totalVolume, 800, 'Volume consolidado deve ser 800 sc');
    assert.strictEqual(rebenAct?.byShift['1º Turno']?.volume, 420, '1º Turno deve ter 420 sc');
    assert.strictEqual(rebenAct?.byShift['2º Turno']?.volume, 380, '2º Turno deve ter 380 sc');

    // Visão filtrada '1º Turno'
    const summaryShift1 = getDailyProductionSummary(entries, referenceDate, { shiftFilter: '1º Turno' });
    const rebenShift1 = summaryShift1.activities.find(a => a.key === 'REBENEFICIO_PRODUCAO');
    assert.strictEqual(rebenShift1?.totalVolume, 420, '1º Turno filtrado deve mostrar 420 sc');

    // Visão filtrada '2º Turno'
    const summaryShift2 = getDailyProductionSummary(entries, referenceDate, { shiftFilter: '2º Turno' });
    const rebenShift2 = summaryShift2.activities.find(a => a.key === 'REBENEFICIO_PRODUCAO');
    assert.strictEqual(rebenShift2?.totalVolume, 380, '2º Turno filtrado deve mostrar 380 sc');

    // Retorno para 'ALL' volta a exibir 800 sc
    const summaryReAll = getDailyProductionSummary(entries, referenceDate, { shiftFilter: 'ALL' });
    assert.strictEqual(summaryReAll.activities.find(a => a.key === 'REBENEFICIO_PRODUCAO')?.totalVolume, 800);
  });

  it('2. Deve calcular o ritmo médio ponderado (volume_total / horas_totais) e NUNCA média simples', () => {
    // Exemplo do documento:
    // Turno 1: 400 sc / 4h = 100 sc/h
    // Turno 2: 400 sc / 8h = 50 sc/h
    // Errado (média simples): (100 + 50) / 2 = 75 sc/h
    // Correto (ponderado): 800 sc / 12h = 66,67 sc/h (67 sc/h)
    const referenceDate = '2026-08-04';
    const entries: ProductionEntry[] = [
      {
        id: 'ent-a',
        data: referenceDate,
        turno: '1º',
        atividade: 'EXPEDIÇÃO (EMBARQUE)',
        setor: 'EXPEDIÇÃO',
        qtddSacas: 400,
        numGuia: 'G-1',
        horasProducao: '04:00',
        horasSemProducao: '00:00',
        numColab: 3,
        detalhes: 'Embarque matutino',
      },
      {
        id: 'ent-b',
        data: referenceDate,
        turno: '2º',
        atividade: 'EXPEDIÇÃO (EMBARQUE)',
        setor: 'EXPEDIÇÃO',
        qtddSacas: 400,
        numGuia: 'G-2',
        horasProducao: '08:00',
        horasSemProducao: '00:00',
        numColab: 3,
        detalhes: 'Embarque vespertino/noturno',
      },
    ];

    const summary = getDailyProductionSummary(entries, referenceDate);
    const embarque = summary.activities.find(a => a.key === 'EXPEDICAO_EMBARQUE');
    assert.ok(embarque);
    assert.strictEqual(embarque.totalVolume, 800, 'Volume total deve ser 800 sc');
    assert.strictEqual(embarque.horasProdDec, 12, 'Horas produtivas devem ser 12h');
    assert.strictEqual(embarque.ritmoConsolidado, 67, 'Ritmo médio deve ser 800 / 12 = 66,67 -> 67 sc/h e NÃO 75');
    assert.notStrictEqual(embarque.ritmoConsolidado, 75, 'Não pode ser média simples (75)');
  });

  it('3. Deve fechar a conciliação de titularidade: Capricórnio (2.716) + Terceiros (666) = Total (3.382)', () => {
    const referenceDate = '2026-08-04';
    const entries: ProductionEntry[] = [
      // Capricórnio
      {
        id: 'c1',
        data: referenceDate,
        turno: '1º',
        atividade: 'RECEBIMENTO',
        setor: 'RECEBIMENTO',
        tipoOperacao: 'PROPRIA',
        qtddSacas: 1516,
        numGuia: 'CAP-01',
        horasProducao: '07:00',
        horasSemProducao: '00:00',
        numColab: 4,
        detalhes: 'Recebimento próprio',
      },
      {
        id: 'c2',
        data: referenceDate,
        turno: '2º',
        atividade: 'REBENEFÍCIO (PRODUÇÃO)',
        setor: 'REBENEFÍCIO',
        tipoOperacao: 'PROPRIA',
        qtddSacas: 1200,
        numGuia: 'CAP-02',
        horasProducao: '06:00',
        horasSemProducao: '00:00',
        numColab: 3,
        detalhes: 'Produção própria',
      },
      // Terceiros
      {
        id: 't1',
        data: referenceDate,
        turno: '1º',
        atividade: 'EXPEDIÇÃO (ENSAQUE)',
        setor: 'EXPEDIÇÃO',
        tipoOperacao: 'TERCEIRO',
        clienteTerceiro: 'CAPAL',
        qtddSacas: 400,
        numGuia: 'TERC-01',
        horasProducao: '03:00',
        horasSemProducao: '00:00',
        numColab: 2,
        detalhes: 'Prestação a terceiros',
      },
      {
        id: 't2',
        data: referenceDate,
        turno: '2º',
        atividade: 'EXPEDIÇÃO (EMBARQUE)',
        setor: 'EXPEDIÇÃO',
        tipoOperacao: 'TERCEIRO',
        clienteTerceiro: 'EISA',
        qtddSacas: 266,
        numGuia: 'TERC-02',
        horasProducao: '02:00',
        horasSemProducao: '00:00',
        numColab: 2,
        detalhes: 'Prestação a terceiros',
      },
    ];

    const summary = getDailyProductionSummary(entries, referenceDate);
    assert.strictEqual(summary.ownership.capricornio.dia, 2716, 'Capricórnio do dia deve ser 2.716 sc');
    assert.strictEqual(summary.ownership.terceiros.dia, 666, 'Terceiros do dia deve ser 666 sc');
    assert.strictEqual(summary.ownership.total.dia, 3382, 'Total consolidado do dia deve ser 3.382 sc');
    assert.strictEqual(summary.ownership.isBalanced, true, 'Titularidade deve estar balanceada sem divergência');
    assert.strictEqual(summary.ownership.divergenceSacas, 0, 'Divergência deve ser 0');
    assert.strictEqual(summary.ownership.capricornio.shareDia, 80.3, 'Capricórnio deve ter 80,3% de participação');
    assert.strictEqual(summary.ownership.terceiros.shareDia, 19.7, 'Terceiros deve ter 19,7% de participação');
  });

  it('4. Deve suportar dinamicamente 3 ou mais turnos sem limitação arbitrária', () => {
    const referenceDate = '2026-08-04';
    const entries: ProductionEntry[] = [
      { id: '1', data: referenceDate, turno: '1º Turno', atividade: 'RECEBIMENTO', setor: 'RECEBIMENTO', qtddSacas: 100, numGuia: 'G1', horasProducao: '02:00', horasSemProducao: '00:00', numColab: 2, detalhes: '' },
      { id: '2', data: referenceDate, turno: '2º Turno', atividade: 'RECEBIMENTO', setor: 'RECEBIMENTO', qtddSacas: 150, numGuia: 'G2', horasProducao: '02:00', horasSemProducao: '00:00', numColab: 2, detalhes: '' },
      { id: '3', data: referenceDate, turno: '3º Turno', atividade: 'RECEBIMENTO', setor: 'RECEBIMENTO', qtddSacas: 250, numGuia: 'G3', horasProducao: '02:00', horasSemProducao: '00:00', numColab: 2, detalhes: '' },
    ];

    const summary = getDailyProductionSummary(entries, referenceDate);
    assert.strictEqual(summary.availableShifts.length, 3, 'Devem existir 3 turnos');
    assert.deepStrictEqual(summary.availableShifts, ['1º Turno', '2º Turno', '3º Turno']);
    assert.strictEqual(summary.totals.volumeTotalDia, 500, 'Volume total deve ser 500 sc');
  });

  it('5. Deve separar paradas reais de "Sem Movimentação no Dia" / Sem Programação', () => {
    const referenceDate = '2026-08-04';
    const entries: ProductionEntry[] = [
      {
        id: 'p1',
        data: referenceDate,
        turno: '1º',
        atividade: 'RECEBIMENTO',
        setor: 'RECEBIMENTO',
        qtddSacas: 0,
        numGuia: '-',
        horasProducao: '00:00',
        horasSemProducao: '08:52',
        detalhes: 'SEM MOVIMENTAÇÕES NO DIA',
      },
      {
        id: 'p2',
        data: referenceDate,
        turno: '1º',
        atividade: 'REBENEFÍCIO (PRODUÇÃO)',
        setor: 'REBENEFÍCIO',
        qtddSacas: 300,
        numGuia: 'G-10',
        horasProducao: '05:00',
        horasSemProducao: '01:30',
        motivoParada: 'Manutenção preventiva no elevador de canecas',
        detalhes: 'Lote teste',
      },
    ];

    const summary = getDailyProductionSummary(entries, referenceDate);
    assert.strictEqual(summary.stoppages.realStoppages.length, 1, 'Deve haver apenas 1 parada real');
    assert.strictEqual(summary.stoppages.realStoppages[0].motivo, 'Manutenção preventiva no elevador de canecas');
    assert.strictEqual(summary.stoppages.realStoppages[0].isRealStoppage, true);

    assert.strictEqual(summary.stoppages.unprogrammed.length, 1, 'Deve haver 1 registro sem movimentação/sem programação');
    assert.strictEqual(summary.stoppages.unprogrammed[0].isRealStoppage, false);
    assert.strictEqual(summary.stoppages.unprogrammed[0].tipo, 'SEM_MOVIMENTACAO');
  });

  it('6. Deve calcular os KPIs de Rebenefício, meta diária de 800 sc e resumo mensal conciso quando sem produção', () => {
    const referenceDate = '2026-08-04';
    const entries: ProductionEntry[] = [
      {
        id: 'r1',
        data: referenceDate,
        turno: '1º',
        atividade: 'REBENEFÍCIO (PRODUÇÃO)',
        setor: 'REBENEFÍCIO',
        qtddSacas: 800,
        numGuia: 'R-100',
        horasProducao: '08:00',
        horasSemProducao: '00:00',
        numColab: 3,
        detalhes: '',
      },
    ];

    const summary = getDailyProductionSummary(entries, referenceDate, { metaDiaria: 800 });
    assert.strictEqual(summary.rebeneficio.producaoLiquida, 800);
    assert.strictEqual(summary.rebeneficio.metaDiaria, 800);
    assert.strictEqual(summary.rebeneficio.atingimentoPercent, 100);
    assert.strictEqual(summary.rebeneficio.metaAtingida, true);
    assert.strictEqual(summary.rebeneficio.taxaRetrabalhoPercent, 0);
  });
});


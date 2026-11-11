import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  NCE_SLA_CONFIG,
  DAILY_WORK_MINUTES,
  parseDateSafe,
  isDiaUtil,
  getEffectiveBusinessStart,
  calculateBusinessDeadline,
  calculateBusinessMinutesElapsed,
  formatBusinessHoursAndMinutes,
  calculateRecordSla,
  getBrazilDateTimeParts
} from '../src/services/businessTimeService';

describe('BusinessTimeService — Regras Oficiais de 48h Úteis para NCE Melhorias', () => {

  it('1. Valida configuração oficial: 48 horas úteis, Segunda a Sexta, 07:30 às 17:30 (10h/dia)', () => {
    assert.strictEqual(NCE_SLA_CONFIG.requiredBusinessHours, 48);
    assert.strictEqual(NCE_SLA_CONFIG.startHour, 7);
    assert.strictEqual(NCE_SLA_CONFIG.startMinute, 30);
    assert.strictEqual(NCE_SLA_CONFIG.endHour, 17);
    assert.strictEqual(NCE_SLA_CONFIG.endMinute, 30);
    assert.strictEqual(DAILY_WORK_MINUTES, 600); // 10 horas úteis por dia
  });

  it('2. (Teste 71) Abertura dentro do expediente: Segunda-feira 10:00', () => {
    // 2026-11-09 é uma Segunda-feira útil
    const openedAt = new Date('2026-11-09T10:00:00-03:00');
    const effectiveStart = getEffectiveBusinessStart(openedAt);
    
    // Início imediato às 10:00
    const parts = getBrazilDateTimeParts(effectiveStart);
    assert.strictEqual(parts.isoDateStr, '2026-11-09');
    assert.strictEqual(parts.hour, 10);
    assert.strictEqual(parts.minute, 0);

    // Na Segunda-feira (10:00 às 17:30) devem ser contabilizados exatamente 7h 30min (450 min)
    const endOfMonday = new Date('2026-11-09T17:30:00-03:00');
    const mondayMinutes = calculateBusinessMinutesElapsed(openedAt, endOfMonday);
    assert.strictEqual(mondayMinutes, 450, 'Segunda deve contabilizar exatamente 7h 30min (450 min)');

    // Às 22:00 da Segunda, o tempo deve continuar exatamente 450 min (relógio pausado fora do expediente)
    const nightMonday = new Date('2026-11-09T22:00:00-03:00');
    assert.strictEqual(calculateBusinessMinutesElapsed(openedAt, nightMonday), 450);

    // Na Terça-feira às 07:30, o tempo continua 450 min
    const tuesdayMorning = new Date('2026-11-10T07:30:00-03:00');
    assert.strictEqual(calculateBusinessMinutesElapsed(openedAt, tuesdayMorning), 450);

    // Na Terça-feira às 09:30 (+2h úteis de terça), o total deve ser 450 + 120 = 570 min (9h 30min úteis)
    const tuesdayMidday = new Date('2026-11-10T09:30:00-03:00');
    assert.strictEqual(calculateBusinessMinutesElapsed(openedAt, tuesdayMidday), 570);
  });

  it('3. (Teste 72) Abertura à noite: Segunda-feira 20:00', () => {
    // Abertura após as 17:30
    const openedAt = new Date('2026-11-09T20:00:00-03:00');
    const effectiveStart = getEffectiveBusinessStart(openedAt);

    // O contador deve iniciar na Terça-feira às 07:30
    const parts = getBrazilDateTimeParts(effectiveStart);
    assert.strictEqual(parts.isoDateStr, '2026-11-10');
    assert.strictEqual(parts.hour, 7);
    assert.strictEqual(parts.minute, 30);

    // Antes das 07:30 de terça, tempo útil decorrido é 0
    const tuesdayDawn = new Date('2026-11-10T06:45:00-03:00');
    assert.strictEqual(calculateBusinessMinutesElapsed(openedAt, tuesdayDawn), 0);

    // Às 08:30 de terça, tempo útil é exatamente 1 hora (60 min)
    const tuesdayOneHour = new Date('2026-11-10T08:30:00-03:00');
    assert.strictEqual(calculateBusinessMinutesElapsed(openedAt, tuesdayOneHour), 60);
  });

  it('4. (Teste 73) Abertura na Sexta-feira 16:30 com pausa no fim de semana', () => {
    // 2026-11-13 é uma Sexta-feira
    const openedAt = new Date('2026-11-13T16:30:00-03:00');

    // Sexta até 17:30 contabiliza exatamente 1 hora útil (60 min)
    const fridayClose = new Date('2026-11-13T17:30:00-03:00');
    assert.strictEqual(calculateBusinessMinutesElapsed(openedAt, fridayClose), 60);

    // Sábado 12:00: continua exatamente 60 min (0h no sábado)
    const saturday = new Date('2026-11-14T12:00:00-03:00');
    assert.strictEqual(calculateBusinessMinutesElapsed(openedAt, saturday), 60);

    // Domingo 18:00: continua exatamente 60 min (0h no domingo)
    const sunday = new Date('2026-11-15T18:00:00-03:00');
    assert.strictEqual(calculateBusinessMinutesElapsed(openedAt, sunday), 60);

    // Segunda 07:30: continua exatamente 60 min
    const mondayStart = new Date('2026-11-16T07:30:00-03:00');
    assert.strictEqual(calculateBusinessMinutesElapsed(openedAt, mondayStart), 60);

    // Segunda 10:30 (+3h úteis): totaliza 60 + 180 = 240 min (4h úteis)
    const monday1030 = new Date('2026-11-16T10:30:00-03:00');
    assert.strictEqual(calculateBusinessMinutesElapsed(openedAt, monday1030), 240);
  });

  it('5. (Teste 74) Feriado Oficial do Calendário corporativo fica pausado', () => {
    // 2026-07-09 é o Feriado Estadual da Revolução Constitucionalista de 1932 (Quinta-feira)
    assert.strictEqual(isDiaUtil('2026-07-09'), false, '09/07 deve ser feriado oficial');

    // Abertura na Quarta 2026-07-08 às 15:30 (conta 2h na quarta: 15:30 às 17:30 = 120 min)
    const wednesday = new Date('2026-07-08T15:30:00-03:00');
    const thursdayHoliday = new Date('2026-07-09T14:00:00-03:00');
    
    // Na quinta-feira de feriado, o tempo útil permanece exatamente 120 min (nenhuma hora computada)
    assert.strictEqual(calculateBusinessMinutesElapsed(wednesday, thursdayHoliday), 120);

    // Sexta 2026-07-10 às 07:30: ainda 120 min
    const fridayOpen = new Date('2026-07-10T07:30:00-03:00');
    assert.strictEqual(calculateBusinessMinutesElapsed(wednesday, fridayOpen), 120);

    // Sexta 2026-07-10 às 09:30 (+2h): totaliza 240 min
    const fridayTwoHours = new Date('2026-07-10T09:30:00-03:00');
    assert.strictEqual(calculateBusinessMinutesElapsed(wednesday, fridayTwoHours), 240);
  });

  it('6. (Teste 75) Cálculo exato de Deadline de 48 horas úteis e transição para Atraso', () => {
    // Abertura: Segunda 2026-11-09 às 10:00
    // Segunda: 10:00-17:30 = 7.5h úteis (restam 40.5h)
    // Terça (10-11): 10h úteis (restam 30.5h)
    // Quarta (11-11): 10h úteis (restam 20.5h)
    // Quinta (12-11): 10h úteis (restam 10.5h)
    // Sexta (13-11): 10h úteis (restam 0.5h = 30 min)
    // Próxima Segunda (16-11): 07:30 + 30 min = 08:00
    const openedAt = new Date('2026-11-09T10:00:00-03:00');
    const deadline = calculateBusinessDeadline(openedAt, 48);

    const parts = getBrazilDateTimeParts(deadline);
    assert.strictEqual(parts.isoDateStr, '2026-11-16', 'Deadline deve cair na próxima Segunda-feira');
    assert.strictEqual(parts.hour, 8, 'Hora do deadline deve ser 08:00');
    assert.strictEqual(parts.minute, 0, 'Minuto do deadline deve ser 00');

    // No instante exato do deadline (Segunda 16/11 08:00), foram decorridos exatamente 2880 minutos úteis (48h)
    const exactlyDeadline = new Date('2026-11-16T08:00:00-03:00');
    const slaOnDeadline = calculateRecordSla({ opened_at: openedAt.toISOString() }, exactlyDeadline);
    assert.strictEqual(slaOnDeadline.tempoUtilMinutos, 2880);
    assert.strictEqual(slaOnDeadline.tempoRestanteMinutos, 0);
    assert.strictEqual(slaOnDeadline.isAtrasado, false);
    assert.strictEqual(slaOnDeadline.atrasoMinutos, 0);

    // Após mais 2 horas úteis (Segunda 16/11 10:00): vira ATRASADO com +2h úteis (120 min)
    const twoHoursLate = new Date('2026-11-16T10:00:00-03:00');
    const slaLate = calculateRecordSla({ opened_at: openedAt.toISOString() }, twoHoursLate);
    assert.strictEqual(slaLate.tempoUtilMinutos, 3000);
    assert.strictEqual(slaLate.isAtrasado, true);
    assert.strictEqual(slaLate.atrasoMinutos, 120);
    assert.strictEqual(slaLate.slaStatus, 'ATRASADO');
    assert.strictEqual(slaLate.formatDelayTime, '2h úteis de atraso');
  });

  it('7. (Teste 76) Atraso no fim de semana não é acrescido (respeita estritamente horas úteis)', () => {
    // Registro aberto com atraso já iniciado na Sexta 17:00 (digamos que o prazo venceu às 16:00 de sexta)
    // Às 17:00 de sexta: atraso de 1h (60 min)
    // Às 17:30 de sexta: atraso de 1h 30min (90 min)
    // Durante sábado e domingo: o atraso deve permanecer estritamente 90 min!
    const openedAt = new Date('2026-11-09T07:30:00-03:00'); // Deadline: Sexta 13/11 15:30 (48h úteis)
    
    // Sexta 17:30: atraso de 2h (120 min úteis)
    const fridayEnd = new Date('2026-11-13T17:30:00-03:00');
    const slaFriday = calculateRecordSla({ opened_at: openedAt.toISOString() }, fridayEnd);
    assert.strictEqual(slaFriday.atrasoMinutos, 120);

    // Sábado 14:00: continua exatamente 120 min de atraso!
    const saturday = new Date('2026-11-14T14:00:00-03:00');
    const slaSaturday = calculateRecordSla({ opened_at: openedAt.toISOString() }, saturday);
    assert.strictEqual(slaSaturday.atrasoMinutos, 120);

    // Domingo 23:00: continua exatamente 120 min de atraso!
    const sunday = new Date('2026-11-15T23:00:00-03:00');
    const slaSunday = calculateRecordSla({ opened_at: openedAt.toISOString() }, sunday);
    assert.strictEqual(slaSunday.atrasoMinutos, 120);

    // Segunda 07:30: continua exatamente 120 min de atraso!
    const mondayStart = new Date('2026-11-16T07:30:00-03:00');
    const slaMonday = calculateRecordSla({ opened_at: openedAt.toISOString() }, mondayStart);
    assert.strictEqual(slaMonday.atrasoMinutos, 120);

    // Segunda 08:30 (+1h útil de segunda): atraso vai para 180 min (3h úteis)
    const mondayOneHour = new Date('2026-11-16T08:30:00-03:00');
    const slaMondayPlus = calculateRecordSla({ opened_at: openedAt.toISOString() }, mondayOneHour);
    assert.strictEqual(slaMondayPlus.atrasoMinutos, 180);
    assert.strictEqual(slaMondayPlus.formatDelayTime, '3h úteis de atraso');
  });

  it('8. (Teste 77) Conclusão do registro congela o contador do SLA em closed_at', () => {
    const openedAt = '2026-11-09T08:00:00-03:00';
    // Fechado na Terça 10/11 às 12:00:
    // Segunda: 08:00-17:30 = 9h 30m (570 min)
    // Terça: 07:30-12:00 = 4h 30m (270 min)
    // Total: 840 min (14h úteis)
    const closedAt = '2026-11-10T12:00:00-03:00';

    const record = {
      opened_at: openedAt,
      closed_at: closedAt,
      status: 'ENCERRADA',
      statusGeral: 'Concluído'
    };

    // Consulta realizada dias depois (em 2026-11-20)
    const laterDate = new Date('2026-11-20T15:00:00-03:00');
    const sla = calculateRecordSla(record, laterDate);

    assert.strictEqual(sla.isClosed, true);
    assert.strictEqual(sla.tempoUtilMinutos, 840, 'Deve congelar em exatamente 14h úteis');
    assert.strictEqual(sla.isAtrasado, false);
    assert.strictEqual(sla.situacaoFinal, 'CONCLUIDO_NO_PRAZO');
    assert.strictEqual(sla.formatElapsedTime, '14h úteis / 48h úteis');
  });

  it('9. (Teste 83) Mesmas regras e cálculo compartilhado para Não Conformidade e Oportunidade de Melhoria', () => {
    const openedIso = '2026-11-09T09:00:00-03:00';
    const nowRef = new Date('2026-11-10T14:00:00-03:00');

    const ncRecord = { tipo: 'NC', opened_at: openedIso };
    const omRecord = { tipo: 'OM', opened_at: openedIso };

    const slaNc = calculateRecordSla(ncRecord, nowRef);
    const slaOm = calculateRecordSla(omRecord, nowRef);

    assert.deepStrictEqual(slaNc.tempoUtilMinutos, slaOm.tempoUtilMinutos);
    assert.deepStrictEqual(slaNc.deadline, slaOm.deadline);
    assert.deepStrictEqual(slaNc.slaStatus, slaOm.slaStatus);
    assert.deepStrictEqual(slaNc.formatRemainingTime, slaOm.formatRemainingTime);
  });

  it('10. Quando registro for encerrado, SLA para de computar contra Date.now() e congela no encerramento', () => {
    // Registro aberto 03/11 e encerrado 04/11 (apenas dataEncerramento, sem closed_at explícito)
    const recordEncerrado = {
      tipo: 'NC',
      dataAbertura: '2026-11-03',
      dataEncerramento: '2026-11-04',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      statusGeral: 'Concluído'
    };

    // Consulta realizada muito tempo depois (ex: 2026-11-30)
    const futureDate = new Date('2026-11-30T10:00:00-03:00');
    const sla = calculateRecordSla(recordEncerrado, futureDate);

    assert.strictEqual(sla.isClosed, true);
    assert.strictEqual(sla.isAtrasado, false);
    assert.strictEqual(sla.slaStatus, 'CONCLUIDO_NO_PRAZO');
    assert.strictEqual(sla.formatDelayTime, 'Sem atraso');

    // Se já gravado como CONCLUIDO_NO_PRAZO, nunca altera para atrasado
    const recordComSituacaoFinal = {
      tipo: 'NC',
      dataAbertura: '2026-11-03',
      dataEncerramento: '2026-11-11',
      status: 'ENCERRADA',
      sla_situacao_final: 'CONCLUIDO_NO_PRAZO' as const
    };
    const slaGravado = calculateRecordSla(recordComSituacaoFinal, futureDate);
    assert.strictEqual(slaGravado.slaStatus, 'CONCLUIDO_NO_PRAZO');
    assert.strictEqual(slaGravado.isAtrasado, false);
  });

  it('11. Ocorrência atrasada formata tempo sem "+" ou "++"', () => {
    const openedAt = new Date('2026-11-03T07:30:00-03:00');
    // 48h úteis vencem em 09/11 às 15:30. Em 09/11 às 17:30 tem 2h de atraso
    const lateRef = new Date('2026-11-09T17:30:00-03:00');
    const sla = calculateRecordSla({ opened_at: openedAt.toISOString(), status: 'ABERTA' }, lateRef);

    assert.strictEqual(sla.isAtrasado, true);
    assert.strictEqual(sla.atrasoMinutos, 120);
    assert.strictEqual(sla.formattedDelay, '2h úteis de atraso');
    assert.ok(!sla.formattedDelay.startsWith('+'), 'Não pode conter prefixo +');
    assert.ok(!sla.formattedDelay.includes('++'), 'Não pode conter ++');
  });

});


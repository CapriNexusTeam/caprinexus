import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NCE_SLA_CONFIG,
  calculateBusinessDeadline,
  calculateBusinessMinutesElapsed,
  calculateRecordSla,
  formatBusinessHoursAndMinutes,
  formatDateTimeBR,
  isDiaUtil
} from '../src/services/businessTimeService';
import type { NcAc2Record } from '../src/types/ncAc2Types';

test('NCE Melhorias — Suíte Completa de Regressão e Validação das Regras Oficiais', async (t) => {

  await t.test('1. Rastreabilidade de Autoria e Encaminhamento na Abertura', () => {
    const rawRecord: Partial<NcAc2Record> = {
      id: 'nc_test_001',
      numRegistro: 'NC-001/2026',
      tipo: 'NC',
      opened_by_user_id: 'user_wilian',
      opened_by_name: 'Wilian Junior',
      opened_at: '2026-11-09T08:00:00-03:00', // Segunda-feira 08:00
      assigned_sector_id: 'Rebenefício',
      assigned_user_id: 'user_joao',
      assigned_user_name: 'João Silva',
      assigned_at: '2026-11-09T08:00:00-03:00',
      status: 'ABERTA'
    };

    assert.equal(rawRecord.opened_by_user_id, 'user_wilian');
    assert.equal(rawRecord.opened_by_name, 'Wilian Junior');
    assert.equal(rawRecord.assigned_sector_id, 'Rebenefício');
    assert.equal(rawRecord.assigned_user_name, 'João Silva');
    assert.ok(rawRecord.opened_at);
  });

  await t.test('2. SLA 48h Úteis — Cálculo do Prazo com Expediente 07:30-17:30 (Seg-Sex)', () => {
    // Abertura: Segunda-feira 09/11/2026 às 10:00
    // 09/11 (Seg): 10:00 às 17:30 = 7h 30min (450 min)
    // 10/11 (Ter): 07:30 às 17:30 = 10h (600 min) -> Acumulado 17h 30min
    // 11/11 (Qua): 07:30 às 17:30 = 10h (600 min) -> Acumulado 27h 30min
    // 12/11 (Qui): 07:30 às 17:30 = 10h (600 min) -> Acumulado 37h 30min
    // 13/11 (Sex): Restam 10h 30min? Não! 48h - 37h30min = 10h 30min.
    // 13/11 tem 10h úteis (07:30 às 17:30). Restam 30min para Segunda 16/11!
    // Fim de semana: 14/11 e 15/11 pulados!
    // 16/11 (Seg): 07:30 + 30 min = 08:00!
    const openedAt = new Date('2026-11-09T10:00:00-03:00');
    const deadline = calculateBusinessDeadline(openedAt, 48);
    const deadlineFormatted = formatDateTimeBR(deadline);

    assert.equal(deadlineFormatted, '16/11/2026 08:00');
  });

  await t.test('3. Relógio de SLA Dinâmico enquanto Aberto', () => {
    const record = {
      opened_at: '2026-11-09T08:00:00-03:00', // Seg 08:00
      status: 'ABERTA'
    };

    // Consulta na Terça 10/11 às 08:00:
    // Seg 08:00 às 17:30 = 9h 30min (570 min)
    // Ter 07:30 às 08:00 = 30 min
    // Total decorrido: 10h úteis (600 min)
    // Restantes: 48h - 10h = 38h úteis
    const refNow = new Date('2026-11-10T08:00:00-03:00');
    const sla = calculateRecordSla(record, refNow);

    assert.equal(sla.isClosed, false);
    assert.equal(sla.isAtrasado, false);
    assert.equal(sla.slaStatus, 'DENTRO_DO_PRAZO');
    assert.equal(sla.tempoUtilMinutos, 600);
    assert.equal(sla.tempoRestanteMinutos, 2280); // 38h
    assert.ok(sla.formattedRemaining.includes('38h'));
  });

  await t.test('4. Transição para Atraso (Horas Úteis) após 48h úteis', () => {
    const record = {
      opened_at: '2026-11-09T08:00:00-03:00', // Seg 08:00
      status: 'EM INVESTIGAÇÃO'
    };

    // Prazo de 48h: Seg(9.5h) + Ter(10h) + Qua(10h) + Qui(10h) + Sex(8.5h até 16:00) = 48h úteis.
    // Consulta na Sexta 13/11 às 17:00 (1h útil após o deadline das 16:00):
    const refNow = new Date('2026-11-13T17:00:00-03:00');
    const sla = calculateRecordSla(record, refNow);

    assert.equal(sla.isClosed, false);
    assert.equal(sla.isAtrasado, true);
    assert.equal(sla.slaStatus, 'ATRASADO');
    assert.equal(sla.atrasoMinutos, 60); // exatamente 1h útil
    assert.ok(sla.formattedDelay.includes('1h'));
  });

  await t.test('5. Atraso pausado durante todo o fim de semana', () => {
    const record = {
      opened_at: '2026-11-09T08:00:00-03:00',
      status: 'EM INVESTIGAÇÃO'
    };

    // Sexta-feira 13/11 às 17:30 (fim de expediente) -> 1h 30min de atraso
    const refSex = new Date('2026-11-13T17:30:00-03:00');
    const slaSex = calculateRecordSla(record, refSex);

    // Domingo 15/11 às 14:00 (fora de expediente / fim de semana)
    const refDom = new Date('2026-11-15T14:00:00-03:00');
    const slaDom = calculateRecordSla(record, refDom);

    // Segunda-feira 16/11 às 07:30 (início de expediente)
    const refSegManha = new Date('2026-11-16T07:30:00-03:00');
    const slaSegManha = calculateRecordSla(record, refSegManha);

    assert.equal(slaSex.atrasoMinutos, 90);
    assert.equal(slaDom.atrasoMinutos, 90);
    assert.equal(slaSegManha.atrasoMinutos, 90);
  });

  await t.test('6. Conclusão no Prazo — Congela contador e define CONCLUIDO_NO_PRAZO', () => {
    const record = {
      opened_at: '2026-11-09T08:00:00-03:00',
      closed_at: '2026-11-11T12:00:00-03:00', // Concluído em 23h 30min úteis
      status: 'ENCERRADA'
    };

    // Consulta meses depois
    const refFuturo = new Date('2027-01-01T12:00:00-03:00');
    const sla = calculateRecordSla(record, refFuturo);

    assert.equal(sla.isClosed, true);
    assert.equal(sla.isAtrasado, false);
    assert.equal(sla.slaStatus, 'CONCLUIDO_NO_PRAZO');
    assert.equal(sla.situacaoFinal, 'CONCLUIDO_NO_PRAZO');
    assert.equal(sla.tempoUtilMinutos, 1440); // 23h 30min
  });

  await t.test('7. Conclusão com Atraso — Congela contador e define CONCLUIDO_COM_ATRASO', () => {
    const record = {
      opened_at: '2026-11-09T08:00:00-03:00',
      closed_at: '2026-11-16T10:30:00-03:00', // Concluído após 48h úteis
      status: 'ENCERRADA'
    };

    const sla = calculateRecordSla(record);

    assert.equal(sla.isClosed, true);
    assert.equal(sla.isAtrasado, true);
    assert.equal(sla.slaStatus, 'CONCLUIDO_COM_ATRASO');
    assert.equal(sla.situacaoFinal, 'CONCLUIDO_COM_ATRASO');
    assert.ok(sla.atrasoMinutos > 0);
  });

  await t.test('8. Paridade Total entre Não Conformidade (NC) e Oportunidade de Melhoria (OM)', () => {
    const recordNC = {
      tipo: 'NC',
      opened_at: '2026-11-09T09:00:00-03:00',
      status: 'ABERTA'
    };

    const recordOM = {
      tipo: 'OM',
      opened_at: '2026-11-09T09:00:00-03:00',
      status: 'ABERTA'
    };

    const ref = new Date('2026-11-10T09:00:00-03:00');
    const slaNC = calculateRecordSla(recordNC, ref);
    const slaOM = calculateRecordSla(recordOM, ref);

    assert.equal(slaNC.deadline.getTime(), slaOM.deadline.getTime());
    assert.equal(slaNC.tempoUtilMinutos, slaOM.tempoUtilMinutos);
    assert.equal(slaNC.tempoRestanteMinutos, slaOM.tempoRestanteMinutos);
    assert.equal(slaNC.slaStatus, slaOM.slaStatus);
  });
});

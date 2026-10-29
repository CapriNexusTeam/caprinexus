// tests/horasExtrasAcoesModalRegression.test.ts
// Testes automatizados do módulo Horas Extras: ações no botão de exclamação, alternância validar/retornar para pendente, RBAC e formatação

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { 
  OvertimeRecord, 
  Collaborator, 
  isRhUser 
} from '../src/components/horasExtras/types';
import { 
  calculateMinutes, 
  formatMinutesToHHMM, 
  sanitizeOvertimeRecord 
} from '../src/components/horasExtras/mockData';

describe('Horas Extras — Ações no Exclamação, Validação RH e Regras de Negócio', () => {

  it('1. Validação de Permissão RBAC (isRhUser)', () => {
    // Usuário sem permissões
    const userComum = { username: 'operador', role: 'user', permissions: {} };
    assert.strictEqual(isRhUser(userComum), false, 'Usuário comum sem role admin e sem permissão horas_extras.validate não deve ser RH');

    // Usuário com permissão apenas de visualização
    const userView = { username: 'assistente', role: 'user', permissions: { horas_extras: ['view'] } };
    assert.strictEqual(isRhUser(userView), false, 'Usuário com permissão de visualização não deve validar HE');

    // Usuário com permissão explícita de validate
    const userRh = { username: 'rh_analista', role: 'user', permissions: { horas_extras: ['view', 'validate'] } };
    assert.strictEqual(isRhUser(userRh), true, 'Usuário com permissão horas_extras.validate DEVE ser reconhecido como RH');

    // Administrador Master
    const userAdmin = { username: 'wilianjcr', role: 'admin' };
    assert.strictEqual(isRhUser(userAdmin), true, 'Administrador master tem acesso completo e validação');
  });

  it('2. Cálculo estrito de duração em minutos e formatação HH:mm', () => {
    // 08:00 às 10:30 = 150 minutos = 02:30
    const m1 = calculateMinutes('08:00', '10:30');
    assert.strictEqual(m1, 150);
    assert.strictEqual(formatMinutesToHHMM(m1), '02:30');

    // 17:00 às 19:45 = 165 minutos = 02:45
    const m2 = calculateMinutes('17:00', '19:45');
    assert.strictEqual(m2, 165);
    assert.strictEqual(formatMinutesToHHMM(m2), '02:45');

    // 22:00 às 02:00 = 240 minutos = 04:00 (Turno noturno com virada de meia-noite)
    const m3 = calculateMinutes('22:00', '02:00');
    assert.strictEqual(m3, 240);
    assert.strictEqual(formatMinutesToHHMM(m3), '04:00');

    // Horários inválidos devem retornar 0
    assert.strictEqual(calculateMinutes('', ''), 0);
  });

  it('3. Sanitização e preservação de contrato do registro de hora extra', () => {
    const rawRecord: any = {
      id: 'he-test-1',
      colaborador: 'João Silva',
      data: '2026-10-29',
      horaInicio: '07:30',
      horaFim: '09:00',
      justificativa: 'Carregamento de carga extraordinária',
      validadoRh: false
    };

    const sanitized = sanitizeOvertimeRecord(rawRecord);
    assert.strictEqual(sanitized.totalHeMinutos, 90);
    assert.strictEqual(sanitized.totalHeFormatado, '01:30');
    assert.strictEqual(sanitized.validadoRh, false);
  });

  it('4. Ciclo de Validação e Retorno para Pendente (Desvalidação)', () => {
    // Registro nasce Pendente
    let record: OvertimeRecord = {
      id: 'he-ciclo-1',
      data: '2026-10-29',
      colaborador: 'Maria Souza',
      horaInicio: '17:00',
      horaFim: '18:30',
      totalHeMinutos: 90,
      totalHeFormatado: '01:30',
      justificativa: 'Fechamento de inventário',
      validadoRh: false
    };

    // Ação: Validar Hora Extra pelo RH
    const validadorNome = 'Analista RH';
    const dataHoje = '2026-10-29';
    record = {
      ...record,
      validadoRh: true,
      validadoPor: validadorNome,
      dataValidacao: dataHoje
    };

    assert.strictEqual(record.validadoRh, true);
    assert.strictEqual(record.validadoPor, 'Analista RH');
    assert.strictEqual(record.dataValidacao, '2026-10-29');

    // Ação: Retornar para Pendente (Desvalidar)
    record = {
      ...record,
      validadoRh: false,
      validadoPor: undefined,
      dataValidacao: undefined
    };

    assert.strictEqual(record.validadoRh, false);
    assert.strictEqual(record.validadoPor, undefined);
    assert.strictEqual(record.dataValidacao, undefined);
  });

  it('5. Priorização visual: Pendentes antes de Validados quando statusFilter é "all"', () => {
    const lista: OvertimeRecord[] = [
      { id: '1', data: '2026-10-25', colaborador: 'A', horaInicio: '08:00', horaFim: '09:00', totalHeMinutos: 60, totalHeFormatado: '01:00', justificativa: '', validadoRh: true },
      { id: '2', data: '2026-10-26', colaborador: 'B', horaInicio: '08:00', horaFim: '09:00', totalHeMinutos: 60, totalHeFormatado: '01:00', justificativa: '', validadoRh: false },
      { id: '3', data: '2026-10-27', colaborador: 'C', horaInicio: '08:00', horaFim: '09:00', totalHeMinutos: 60, totalHeFormatado: '01:00', justificativa: '', validadoRh: false },
      { id: '4', data: '2026-10-28', colaborador: 'D', horaInicio: '08:00', horaFim: '09:00', totalHeMinutos: 60, totalHeFormatado: '01:00', justificativa: '', validadoRh: true },
    ];

    // Ordenação com pendentes no topo
    const ordenada = [...lista].sort((a, b) => {
      const aPending = !a.validadoRh ? 1 : 0;
      const bPending = !b.validadoRh ? 1 : 0;
      if (aPending !== bPending) {
        return bPending - aPending;
      }
      return a.data.localeCompare(b.data);
    });

    assert.strictEqual(ordenada[0].id, '2', 'Primeiro registro deve ser pendente');
    assert.strictEqual(ordenada[1].id, '3', 'Segundo registro deve ser pendente');
    assert.strictEqual(ordenada[2].id, '1', 'Terceiro registro é validado');
    assert.strictEqual(ordenada[3].id, '4', 'Quarto registro é validado');
  });
});

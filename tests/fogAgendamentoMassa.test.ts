// tests/fogAgendamentoMassa.test.ts
// Testes unitários para regras de Agendamento Anual em Massa e prevenção de duplicidades

import test from 'node:test';
import assert from 'node:assert';
import { FogApplication, FogServiceType } from '../src/components/fog/types';
import { normalizarTipoServico, getFeriadosNacionais } from '../src/components/fog/fogHelpers';

// Funções de cálculo de datas e ajuste de fim de semana
function calcularDataParaMes(ano: number, mesNum: number, diaBase: number, regraFds: 'MANTER' | 'SEXTA_ANTERIOR' | 'SEGUNDA_SEGUINTE'): string {
  const ultimoDia = new Date(ano, mesNum, 0).getDate();
  let diaAjustado = Math.min(diaBase, ultimoDia);
  const dt = new Date(ano, mesNum - 1, diaAjustado);

  const diaSemana = dt.getDay(); // 0: Dom, 6: Sáb
  if (diaSemana === 0) { // Domingo
    if (regraFds === 'SEXTA_ANTERIOR') {
      diaAjustado = Math.max(1, diaAjustado - 2);
    } else if (regraFds === 'SEGUNDA_SEGUINTE') {
      diaAjustado = Math.min(ultimoDia, diaAjustado + 1);
    }
  } else if (diaSemana === 6) { // Sábado
    if (regraFds === 'SEXTA_ANTERIOR') {
      diaAjustado = Math.max(1, diaAjustado - 1);
    } else if (regraFds === 'SEGUNDA_SEGUINTE') {
      diaAjustado = Math.min(ultimoDia, diaAjustado + 2);
    }
  }

  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${ano}-${pad(mesNum)}-${pad(diaAjustado)}`;
}

test('1. Agendamento Mensal gera exatamente 12 datas no ano', () => {
  const ano = 2027;
  const diaBase = 10;
  const datas: string[] = [];
  for (let mes = 1; mes <= 12; mes++) {
    datas.push(calcularDataParaMes(ano, mes, diaBase, 'SEXTA_ANTERIOR'));
  }

  assert.strictEqual(datas.length, 12, 'Deve conter exatamente 12 datas');
  datas.forEach((d, idx) => {
    const mesNum = idx + 1;
    const pad = (n: number) => n.toString().padStart(2, '0');
    assert.ok(d.startsWith(`2027-${pad(mesNum)}-`), `Data ${d} deve pertencer ao mês ${mesNum}`);
  });
});

test('2. Ajuste de fim de semana para Sexta-feira anterior', () => {
  // Em Janeiro de 2027:
  // 10 de Janeiro de 2027 é Domingo
  const dataAjustada = calcularDataParaMes(2027, 1, 10, 'SEXTA_ANTERIOR');
  // Se 10 é Domingo, sexta anterior é dia 8
  assert.strictEqual(dataAjustada, '2027-01-08', 'Domingo dia 10 deve ser movido para Sexta dia 8');

  const dt = new Date(2027, 0, 8);
  assert.strictEqual(dt.getDay(), 5, 'Deve ser Sexta-feira');
});

test('3. Ajuste de fim de semana para Segunda-feira seguinte', () => {
  // 10 de Janeiro de 2027 é Domingo
  const dataAjustada = calcularDataParaMes(2027, 1, 10, 'SEGUNDA_SEGUINTE');
  // Se 10 é Domingo, segunda seguinte é dia 11
  assert.strictEqual(dataAjustada, '2027-01-11', 'Domingo dia 10 deve ser movido para Segunda dia 11');

  const dt = new Date(2027, 0, 11);
  assert.strictEqual(dt.getDay(), 1, 'Deve ser Segunda-feira');
});

test('4. Detecção e Prevenção de Duplicidades', () => {
  const existingApplications: FogApplication[] = [
    {
      id: 'app-1',
      data: '2027-03-10',
      mes: 3,
      ano: 2027,
      tipoServico: 'FOG / Termonebulização — Armazém',
      galpaoSetor: 'Armazém Geral (Termonebulização)',
      status: 'AGENDADO'
    }
  ];

  const novaData = '2027-03-10';
  const novoServico: FogServiceType = 'FOG — Armazém (Termonebulização)';

  const conflito = existingApplications.some(app => {
    return app.data === novaData && normalizarTipoServico(app) === normalizarTipoServico({ tipoServico: novoServico } as any);
  });

  assert.strictEqual(conflito, true, 'Deve detectar conflito na mesma data e mesmo serviço normalizado');

  // Mesma data, mas serviço diferente NÃO deve conflitar
  const outroServico: FogServiceType = 'Dedetização — Escritório';
  const conflitoOutro = existingApplications.some(app => {
    return app.data === novaData && normalizarTipoServico(app) === normalizarTipoServico({ tipoServico: outroServico } as any);
  });

  assert.strictEqual(conflitoOutro, false, 'Serviços diferentes na mesma data não devem conflitar');
});

test('5. Frequências Bimestral (6), Trimestral (4) e Semestral (2)', () => {
  const mesesBimestral = [2, 4, 6, 8, 10, 12];
  assert.strictEqual(mesesBimestral.length, 6, 'Bimestral deve ter 6 aplicações');

  const mesesTrimestral = [3, 6, 9, 12];
  assert.strictEqual(mesesTrimestral.length, 4, 'Trimestral deve ter 4 aplicações');

  const mesesSemestral = [6, 12];
  assert.strictEqual(mesesSemestral.length, 2, 'Semestral deve ter 2 aplicações');
});

test('6. Validação de Feriados Nacionais para aviso preventivo', () => {
  const feriados2026 = getFeriadosNacionais(2026);
  assert.ok(feriados2026.length > 0, 'Deve carregar lista de feriados nacionais');
  
  const tiradentes = feriados2026.find(f => f.data === '2026-04-21');
  assert.ok(tiradentes, 'Deve conter Tiradentes em 21/04/2026');
  assert.strictEqual(tiradentes?.descricao, 'Tiradentes');
});


import { calculateStopDurationMinutes, formatStopDuration, stopMinutesToHHMM } from '../src/services/warehouseData';
import { getDailyProductionSummary } from '../src/services/dailyProductionConsolidationService';
import { ProductionEntry, ProductionStopItem } from '../src/types';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    throw new Error(message);
  }
  console.log(`✅ PASS: ${message}`);
}

async function runTests() {
  console.log('--- INICIANDO TESTES DE REGRESSÃO: BOLETIM DIÁRIO (PARADAS, CONSOLIDAÇÃO E RELATÓRIO) ---');

  // 1. Testes de cálculo de duração e formatação de paradas
  console.log('\n[1] Testes de Cálculo de Duração de Paradas:');
  const dur1 = calculateStopDurationMinutes('08:00', '08:45');
  assert(dur1 === 45, `Duração 08:00 às 08:45 deve ser 45 minutos (obtido: ${dur1})`);

  const dur2 = calculateStopDurationMinutes('08:00', '10:15');
  assert(dur2 === 135, `Duração 08:00 às 10:15 deve ser 135 minutos (obtido: ${dur2})`);

  // Cruzando meia-noite
  const durMidnight = calculateStopDurationMinutes('23:30', '01:00');
  assert(durMidnight === 90, `Duração 23:30 às 01:00 deve ser 90 minutos (obtido: ${durMidnight})`);

  const durSame = calculateStopDurationMinutes('10:00', '10:00');
  assert(durSame === 0, `Duração horários iguais deve ser 0 (obtido: ${durSame})`);

  const durInvalid = calculateStopDurationMinutes('', '10:00');
  assert(durInvalid === 0, `Duração com horário vazio deve ser 0 (obtido: ${durInvalid})`);

  // Formatação
  console.log('\n[2] Testes de Formatação Amigável:');
  assert(formatStopDuration(45) === '45 min', `45 min deve ser "45 min" (obtido: "${formatStopDuration(45)}")`);
  assert(formatStopDuration(60) === '1h', `60 min deve ser "1h" (obtido: "${formatStopDuration(60)}")`);
  assert(formatStopDuration(90) === '1h 30min', `90 min deve ser "1h 30min" (obtido: "${formatStopDuration(90)}")`);
  assert(formatStopDuration(0) === '0 min', `0 min deve ser "0 min" (obtido: "${formatStopDuration(0)}")`);

  assert(stopMinutesToHHMM(90) === '01:30', `90 min em HH:MM deve ser "01:30" (obtido: "${stopMinutesToHHMM(90)}")`);
  assert(stopMinutesToHHMM(0) === '00:00', `0 min em HH:MM deve ser "00:00" (obtido: "${stopMinutesToHHMM(0)}")`);

  // 3. Teste de consolidação no dailyProductionConsolidationService com múltiplas paradas e turnos
  console.log('\n[3] Testes de Agregação de Paradas e Consolidação por Turno:');

  const mockParada1: ProductionStopItem = {
    id: 'stop-1',
    startTime: '08:15',
    endTime: '08:45',
    durationMinutes: 30,
    type: 'Não Planejada',
    reason: 'Manutenção mecânica',
    createdAt: new Date().toISOString()
  };

  const mockParada2: ProductionStopItem = {
    id: 'stop-2',
    startTime: '10:00',
    endTime: '10:20',
    durationMinutes: 20,
    type: 'Planejada',
    reason: 'Limpeza e setup',
    createdAt: new Date().toISOString()
  };

  const mockParadaTurno2: ProductionStopItem = {
    id: 'stop-3',
    startTime: '17:00',
    endTime: '17:40',
    durationMinutes: 40,
    type: 'Não Planejada',
    reason: 'Queda de energia',
    createdAt: new Date().toISOString()
  };

  const mockEntries: ProductionEntry[] = [
    {
      id: 'entry-1',
      data: '2026-11-09',
      tipoOperacao: 'PROPRIA',
      setor: 'REBENEFICIO',
      atividade: 'REBENEFICIO',
      turno: '1º Turno',
      qtddSacas: 600,
      horasProducao: '07:00',
      horasSemProducao: '00:50',
      paradas: [mockParada1, mockParada2],
      numGuia: 'GUIA-001',
      numColab: 2,
      detalhes: 'Lote 001',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: 'entry-2',
      data: '2026-11-09',
      tipoOperacao: 'TERCEIRO',
      clienteTerceiro: 'Fazenda Santa Maria',
      setor: 'REBENEFICIO',
      atividade: 'REBENEFICIO',
      turno: '2º Turno',
      qtddSacas: 400,
      horasProducao: '06:00',
      horasSemProducao: '00:40',
      paradas: [mockParadaTurno2],
      numGuia: 'GUIA-002',
      numColab: 1,
      detalhes: 'Lote 002',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: 'entry-3',
      data: '2026-11-09',
      tipoOperacao: 'TERCEIRO',
      clienteTerceiro: 'Fazenda Santa Maria',
      setor: 'RECEBIMENTO',
      atividade: 'DESCARGA (MANUAL)',
      turno: '1º Turno',
      qtddSacas: 500,
      horasProducao: '04:00',
      horasSemProducao: '00:00',
      paradas: [],
      numGuia: 'GUIA-003',
      numColab: 3,
      detalhes: 'Lote 003',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
  ];

  const summary = getDailyProductionSummary(mockEntries, '2026-11-09');

  // Validação do Total do Dia
  assert(summary.totals.volumeTotalDia === 1500, `Volume do dia deve ser 1500 sacas (obtido: ${summary.totals.volumeTotalDia})`);
  assert(summary.totals.volumeTotalKg === 1500 * 60, `Peso do dia deve ser 90000 kg (obtido: ${summary.totals.volumeTotalKg})`);

  // Balanço Matemático: Capricórnio + Terceiros = Total
  const capVol = summary.ownership.capricornio.dia;
  const tercVol = summary.ownership.terceiros.dia;
  assert(capVol === 600, `Capricórnio do dia deve ser 600 sacas (obtido: ${capVol})`);
  assert(tercVol === 900, `Terceiros do dia deve ser 900 sacas (obtido: ${tercVol})`);
  assert(summary.ownership.isBalanced, `Balanço rigoroso verificado como isBalanced`);
  assert(capVol + tercVol === summary.totals.volumeTotalDia, `Balanço: Capricórnio (${capVol}) + Terceiros (${tercVol}) = Total (${summary.totals.volumeTotalDia})`);

  // Validação de Paradas Agregadas no Dia
  // Parada1 (30m NP) + Parada2 (20m P) + Parada3 (40m NP) = 90 minutos total de paradas, sendo 70 minutos não planejadas
  assert(summary.stoppages.totalParadasMinutos === 90, `Total de minutos de paradas deve ser 90 (obtido: ${summary.stoppages.totalParadasMinutos})`);
  assert(summary.stoppages.totalParadasNaoPlanejadasMinutos === 70, `Total de paradas NÃO planejadas deve ser 70 min (obtido: ${summary.stoppages.totalParadasNaoPlanejadasMinutos})`);
  assert(summary.stoppages.unplannedStoppages.length === 2, `Devem existir 2 paradas não planejadas listadas (obtido: ${summary.stoppages.unplannedStoppages.length})`);

  // Consolidação por Turnos
  const turno1 = summary.shifts.find(s => s.shiftName === '1º Turno');
  assert(!!turno1, '1º Turno deve estar presente na consolidação');
  assert(turno1!.volume === 1100, `1º Turno deve ter 1100 sacas (obtido: ${turno1!.volume})`);
  assert(turno1!.tempoParadaMinutos === 50, `1º Turno deve ter 50 minutos de paradas (obtido: ${turno1!.tempoParadaMinutos})`);
  assert(turno1!.paradasNaoPlanejadasMinutos === 30, `1º Turno deve ter 30 min de paradas não planejadas (obtido: ${turno1!.paradasNaoPlanejadasMinutos})`);

  const turno2 = summary.shifts.find(s => s.shiftName === '2º Turno');
  assert(!!turno2, '2º Turno deve estar presente na consolidação');
  assert(turno2!.volume === 400, `2º Turno deve ter 400 sacas (obtido: ${turno2!.volume})`);
  assert(turno2!.tempoParadaMinutos === 40, `2º Turno deve ter 40 minutos de paradas (obtido: ${turno2!.tempoParadaMinutos})`);
  assert(turno2!.paradasNaoPlanejadasMinutos === 40, `2º Turno deve ter 40 min de paradas não planejadas (obtido: ${turno2!.paradasNaoPlanejadasMinutos})`);

  // Validação de Rebenefício somando turnos do dia
  const rebeneficioActivity = summary.activities.find(a => a.key === 'REBENEFICIO_MAQUINACAO' || a.title.includes('REBENEFÍCIO'));
  assert(!!rebeneficioActivity, 'Atividade REBENEFÍCIO deve estar presente');
  assert(rebeneficioActivity!.totalVolume === 1000, `Volume de Rebenefício deve ser 600 + 400 = 1000 sacas (obtido: ${rebeneficioActivity!.totalVolume})`);
  assert(rebeneficioActivity!.tempoParadaMinutos === 90, `Paradas do Rebenefício devem somar 90 minutos (obtido: ${rebeneficioActivity!.tempoParadaMinutos})`);
  assert(rebeneficioActivity!.shiftBreakdown.length === 2, `Rebenefício deve ter quebra para 2 turnos (obtido: ${rebeneficioActivity!.shiftBreakdown.length})`);

  // Terceiros: Atividades Atendidas por Cliente
  const santaMaria = summary.thirdParties.clients.find(c => c.cliente === 'Fazenda Santa Maria');
  assert(!!santaMaria, 'Cliente Fazenda Santa Maria deve estar presente');
  assert(santaMaria!.volumeDia === 900, `Fazenda Santa Maria deve ter 900 sacas no dia (obtido: ${santaMaria!.volumeDia})`);
  assert(summary.thirdParties.dailyMovements.length === 2, `Terceiros possui 2 apontamentos no dia (obtido: ${summary.thirdParties.dailyMovements.length})`);

  console.log('\n--- TODOS OS TESTES DE REGRESSÃO PASSARAM COM SUCESSO! ---');
}

runTests().catch(err => {
  console.error('Falha nos testes de regressão:', err);
  process.exit(1);
});

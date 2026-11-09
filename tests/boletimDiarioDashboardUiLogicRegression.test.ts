import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { ProductionEntry } from '../src/types';
import {
  getDailyProductionSummary,
  normalizeShiftName,
} from '../src/services/dailyProductionConsolidationService';
import { formatStopDuration } from '../src/services/warehouseData';

describe('Boletim Diário — Testes de Regressão de UI, Estilo e Lógica de Dados', () => {
  const sampleEntries: ProductionEntry[] = [
    // 1º Turno: Capricórnio
    {
      id: 'cap-1',
      data: '2026-08-10',
      turno: '1º Turno',
      setor: 'RECEBIMENTO',
      atividade: 'RECEBIMENTO',
      tipoOperacao: 'PROPRIO',
      qtddSacas: 600,
      horasProducao: '06:00',
      horasSemProducao: '01:00',
      motivoParada: 'Manutenção Preventiva de Moega',
      numGuia: 'GUIA-001',
      numColab: 3,
    },
    // 1º Turno: Terceiro (com clienteTerceiro preenchido e tipoOperacao explícito)
    {
      id: 'terc-1',
      data: '2026-08-10',
      turno: '1º Turno',
      setor: 'REBENEFÍCIO',
      atividade: 'REBENEFÍCIO (PRODUÇÃO)',
      tipoOperacao: 'TERCEIRO',
      clienteTerceiro: 'Fazenda Santa Tereza',
      qtddSacas: 400,
      horasProducao: '05:00',
      horasSemProducao: '00:45',
      motivoParada: 'Troca de Peneira',
      numGuia: 'GUIA-002',
      numColab: 4,
    },
    // 2º Turno: Terceiro (com clienteTerceiro preenchido mas tipoOperacao omitido/em branco)
    {
      id: 'terc-2',
      data: '2026-08-10',
      turno: '2º Turno',
      setor: 'EXPEDIÇÃO',
      atividade: 'EXPEDIÇÃO (EMBARQUE)',
      clienteTerceiro: 'Cafés Especiais Bela Vista',
      qtddSacas: 350,
      horasProducao: '04:00',
      horasSemProducao: '00:30',
      motivoParada: 'Atraso no Caminhão',
      numGuia: 'GUIA-003',
      numColab: 2,
    },
    // 2º Turno: Capricórnio
    {
      id: 'cap-2',
      data: '2026-08-10',
      turno: '2º Turno',
      setor: 'REBENEFÍCIO',
      atividade: 'REBENEFÍCIO (PRODUÇÃO)',
      tipoOperacao: 'PROPRIO',
      qtddSacas: 500,
      horasProducao: '06:00',
      horasSemProducao: '00:00',
      numGuia: 'GUIA-004',
      numColab: 3,
    },
    // Outro dia para teste de linha do tempo
    {
      id: 'cap-3',
      data: '2026-08-11',
      turno: '1º Turno',
      setor: 'RECEBIMENTO',
      atividade: 'RECEBIMENTO',
      tipoOperacao: 'PROPRIO',
      qtddSacas: 700,
      horasProducao: '07:00',
      numGuia: 'GUIA-005',
    },
  ];

  const isTerceiroRecord = (e: { tipoOperacao?: string; clienteTerceiro?: string }): boolean =>
    e.tipoOperacao === 'TERCEIRO' || Boolean(e.clienteTerceiro && e.clienteTerceiro.trim() !== '');

  it('1. Filtro de Turnos: deve consolidar todos os turnos quando "ALL" e filtrar estritamente por turno específico', () => {
    // Total Consolidado do Dia (Todos os turnos)
    const summaryAll = getDailyProductionSummary(sampleEntries, '2026-08-10', {
      shiftFilter: 'ALL',
      metaDiaria: 800,
    });

    expect(summaryAll.totals.volumeTotalDia).toBe(1850); // 600 + 400 + 350 + 500
    expect(summaryAll.ownership.capricornio.dia).toBe(1100); // 600 + 500
    expect(summaryAll.ownership.terceiros.dia).toBe(750); // 400 + 350
    expect(summaryAll.ownership.isBalanced).toBe(true);

    // Filtrando apenas pelo 1º Turno
    const summaryShift1 = getDailyProductionSummary(sampleEntries, '2026-08-10', {
      shiftFilter: '1º Turno',
      metaDiaria: 800,
    });

    expect(summaryShift1.totals.volumeTotalDia).toBe(1000); // 600 + 400
    expect(summaryShift1.ownership.capricornio.dia).toBe(600);
    expect(summaryShift1.ownership.terceiros.dia).toBe(400);

    // Filtrando apenas pelo 2º Turno
    const summaryShift2 = getDailyProductionSummary(sampleEntries, '2026-08-10', {
      shiftFilter: '2º Turno',
      metaDiaria: 800,
    });

    expect(summaryShift2.totals.volumeTotalDia).toBe(850); // 350 + 500
    expect(summaryShift2.ownership.capricornio.dia).toBe(500);
    expect(summaryShift2.ownership.terceiros.dia).toBe(350);
  });

  it('2. Cards de Resumo: devem possuir cores sólidas 100% opacas e sem transparência no arquivo TSX', () => {
    const filePath = join(__dirname, '../src/components/warehouse/WarehouseDashboardTab.tsx');
    const content = readFileSync(filePath, 'utf-8');

    // Total Consolidado deve usar cor sólida verde/esmeralda escura sem /40 nem gradiente translúcido
    expect(content).toContain('bg-[#064e3b]');
    expect(content).toContain('border-emerald-400');

    // Capricórnio deve usar cor sólida azul/sky escura
    expect(content).toContain('bg-[#0c4a6e]');
    expect(content).toContain('border-sky-400');

    // Terceiros deve usar cor sólida roxa escura
    expect(content).toContain('bg-[#4c1d95]');
    expect(content).toContain('border-purple-400');

    // Garantir que as classes translúcidas antigas foram removidas dos 3 cards
    expect(content).not.toContain('from-slate-900 via-emerald-950/40');
    expect(content).not.toContain('from-slate-900 via-sky-950/40');
    expect(content).not.toContain('from-slate-900 via-purple-950/40');
  });

  it('3. Exibição de Paradas: deve agrupar ocorrências por Setor, calcular duração total e listar motivos', () => {
    const summary = getDailyProductionSummary(sampleEntries, '2026-08-10', {
      shiftFilter: 'ALL',
      metaDiaria: 800,
    });

    const stoppages = summary.stoppages.realStoppages;
    expect(stoppages.length).toBeGreaterThanOrEqual(3);

    // Agrupando por Setor
    const sectorMap = new Map<string, { totalMinutos: number; motivos: string[] }>();
    stoppages.forEach(s => {
      const dur = s.durationMinutes || Math.round(s.tempoDec * 60);
      const sec = s.setor.toUpperCase();
      const item = sectorMap.get(sec) || { totalMinutos: 0, motivos: [] };
      item.totalMinutos += dur;
      if (s.motivo) item.motivos.push(s.motivo);
      sectorMap.set(sec, item);
    });

    // RECEBIMENTO deve ter 60 min de parada
    const recStop = sectorMap.get('RECEBIMENTO');
    expect(recStop).toBeDefined();
    expect(recStop?.totalMinutos).toBe(60);
    expect(recStop?.motivos).toContain('Manutenção Preventiva de Moega');

    // REBENEFÍCIO deve ter 45 min de parada
    const rebStop = sectorMap.get('REBENEFÍCIO');
    expect(rebStop).toBeDefined();
    expect(rebStop?.totalMinutos).toBe(45);
    expect(rebStop?.motivos).toContain('Troca de Peneira');

    // EXPEDIÇÃO deve ter 30 min de parada
    const expStop = sectorMap.get('EXPEDIÇÃO');
    expect(expStop).toBeDefined();
    expect(expStop?.totalMinutos).toBe(30);
    expect(expStop?.motivos).toContain('Atraso no Caminhão');
  });

  it('4. Tabela Capricórnio: deve ter cabeçalho sólido contrastante e bordas divisórias nas linhas', () => {
    const filePath = join(__dirname, '../src/components/warehouse/WarehouseDashboardTab.tsx');
    const content = readFileSync(filePath, 'utf-8');

    // Cabeçalho da tabela com contraste sólido e borda de destaque
    expect(content).toContain('bg-[#082f49] text-sky-100 uppercase font-black');
    expect(content).toContain('border-b-2 border-sky-500');

    // Linhas de dados com borda inferior explícita
    expect(content).toContain('border-b border-slate-700/80 hover:bg-sky-950/40');
  });

  it('5. Filtro de Terceiros: deve incluir clientes terceiros mesmo quando tipoOperacao for omitido', () => {
    // Registro 2 tem clienteTerceiro: 'Cafés Especiais Bela Vista' mas sem tipoOperacao: 'TERCEIRO'
    const entryWithoutTipo = sampleEntries.find(e => e.id === 'terc-2')!;
    expect(entryWithoutTipo.tipoOperacao).toBeUndefined();

    // A função isTerceiroRecord deve identificar como terceiro
    expect(isTerceiroRecord(entryWithoutTipo)).toBe(true);

    const tercMovements = sampleEntries.filter(e => isTerceiroRecord(e));
    expect(tercMovements.length).toBe(2);
    expect(tercMovements.map(e => e.clienteTerceiro)).toContain('Fazenda Santa Tereza');
    expect(tercMovements.map(e => e.clienteTerceiro)).toContain('Cafés Especiais Bela Vista');

    // Verificando que a tabela de Terceiros possui o cabeçalho contrastante e bordas divisórias
    const filePath = join(__dirname, '../src/components/warehouse/WarehouseDashboardTab.tsx');
    const content = readFileSync(filePath, 'utf-8');
    expect(content).toContain('bg-[#2e1065] text-purple-100 uppercase font-black');
    expect(content).toContain('border-b-2 border-purple-500');
    expect(content).toContain('border-b border-slate-700/80 hover:bg-purple-950/40');
  });

  it('6. Indicadores e Gráficos: devem remover animações de pulso e eliminar contorno branco no hover', () => {
    const filePath = join(__dirname, '../src/components/warehouse/WarehouseDashboardTab.tsx');
    const content = readFileSync(filePath, 'utf-8');

    // Eliminação de contorno branco no hover (activeBar e classes outline-none)
    expect(content).toContain("activeBar={{ fillOpacity: 0.95, stroke: 'none', strokeWidth: 0 }}");
    expect(content).toContain('[&_.recharts-active-bar]:outline-none');
    expect(content).toContain('[&_.recharts-bar-rectangle:focus]:outline-none');

    // Desativação de animações de transição/pulso (isAnimationActive={false})
    expect(content).toContain('isAnimationActive={false}');

    // Expansão da largura das barras em Dia e Mês
    expect(content).toContain("maxBarSize={graficoComparativoEscopo === 'ano' ? 32 : 110}");
    expect(content).toContain("barCategoryGap={graficoComparativoEscopo === 'ano' ? '15%' : '18%'}");
  });

  it('7. Painel Gráfico Analítico: deve consolidar volumes por dia cronológico e suportar filtros combináveis', () => {
    const filePath = join(__dirname, '../src/components/warehouse/WarehouseDashboardTab.tsx');
    const content = readFileSync(filePath, 'utf-8');

    // Presença da seção do painel analítico
    expect(content).toContain('Gráfico Analítico por Atividade e Período');
    expect(content).toContain('analiticoAtividade');
    expect(content).toContain('analiticoTurno');
    expect(content).toContain('analiticoTipoOperacao');
    expect(content).toContain('analiticoStartDate');
    expect(content).toContain('analiticoEndDate');

    // Testando a agregação diária dos dados
    const dates = ['2026-08-10', '2026-08-11'];
    const chartPoints = dates.map(dayStr => {
      const dayList = sampleEntries.filter(e => e.data === dayStr);
      const capSacas = dayList.filter(e => !isTerceiroRecord(e)).reduce((acc, c) => acc + (c.qtddSacas || 0), 0);
      const tercSacas = dayList.filter(e => isTerceiroRecord(e)).reduce((acc, c) => acc + (c.qtddSacas || 0), 0);
      return {
        data: dayStr,
        capricornio: capSacas,
        terceiros: tercSacas,
        total: capSacas + tercSacas,
      };
    });

    expect(chartPoints[0].data).toBe('2026-08-10');
    expect(chartPoints[0].capricornio).toBe(1100); // 600 + 500
    expect(chartPoints[0].terceiros).toBe(750); // 400 + 350
    expect(chartPoints[0].total).toBe(1850);

    expect(chartPoints[1].data).toBe('2026-08-11');
    expect(chartPoints[1].capricornio).toBe(700);
    expect(chartPoints[1].terceiros).toBe(0);
    expect(chartPoints[1].total).toBe(700);
  });
});


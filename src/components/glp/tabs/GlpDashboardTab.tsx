import React, { useState, useMemo } from 'react';
import { 
  BarChart3, 
  PieChart as PieChartIcon, 
  TrendingUp, 
  Calendar, 
  Filter, 
  DollarSign, 
  Clock, 
  RefreshCw, 
  Truck, 
  Users, 
  Award,
  Layers,
  ArrowUpRight,
  Flame,
  CheckCircle2
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from 'recharts';
import { GlpExchangeRecord, EquipmentInfo } from '../types';

interface GlpDashboardTabProps {
  records: GlpExchangeRecord[];
  equipments: EquipmentInfo[];
}

export const GlpDashboardTab: React.FC<GlpDashboardTabProps> = ({
  records,
  equipments,
}) => {
  // Filtros funcionais (Células Amarelas / Cards)
  const [dataInicio, setDataInicio] = useState<string>('2025-01-01');
  const [dataFim, setDataFim] = useState<string>('2026-12-31');
  const [anoFilter, setAnoFilter] = useState<string>('TODOS');
  const [empFilter, setEmpFilter] = useState<string>('TODOS');
  const [colabFilter, setColabFilter] = useState<string>('TODOS');

  const [lastUpdate] = useState<string>(() => {
    return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  });

  // Lista de anos disponíveis
  const availableYears = useMemo(() => {
    const years = Array.from(new Set(records.map(r => r.data.split('-')[0]))).filter(Boolean);
    return ['TODOS', ...years.sort()];
  }, [records]);

  // Lista de colaboradores
  const collaborators = useMemo(() => {
    const list = Array.from(new Set(records.map(r => r.colaborador))).filter(Boolean);
    if (!list.includes('Alexandre')) list.push('Alexandre');
    if (!list.includes('Claudio')) list.push('Claudio');
    if (!list.includes('Valter')) list.push('Valter');
    return ['TODOS', ...list.sort()];
  }, [records]);

  // Filtragem multi-critério dinâmica
  const filteredRecords = useMemo(() => {
    return records.filter(record => {
      // Filtro de Data
      if (dataInicio && record.data < dataInicio) return false;
      if (dataFim && record.data > dataFim) return false;

      // Filtro de Ano
      if (anoFilter !== 'TODOS') {
        const year = record.data.split('-')[0];
        if (year !== anoFilter) return false;
      }

      // Filtro de Empilhadeira
      if (empFilter !== 'TODOS' && record.empilhadeira !== empFilter) return false;

      // Filtro de Colaborador
      if (colabFilter !== 'TODOS' && record.colaborador !== colabFilter) return false;

      return true;
    });
  }, [records, dataInicio, dataFim, anoFilter, empFilter, colabFilter]);

  // KPIs Recalculados Dinamicamente
  const kpis = useMemo(() => {
    const totalTrocas = filteredRecords.length;
    const custoTotal = filteredRecords.reduce((sum, r) => sum + r.custo, 0);

    // Calcular horas operadas filtradas
    // Organizar por empilhadeira cronologicamente
    const calcEmpHours = (tag: 'EMP01' | 'EMP02') => {
      const empRecs = [...records]
        .filter(r => r.empilhadeira === tag)
        .sort((a, b) => a.data.localeCompare(b.data) || a.horario.localeCompare(b.horario));
      
      const base = equipments.find(e => e.tag === tag)?.horimetroBase || 0;
      let prev = base;
      let totalHoras = 0;
      let count = 0;

      empRecs.forEach(r => {
        const diff = Math.max(0, r.horimetro - prev);
        prev = r.horimetro;

        // Se este registro faz parte do filtro atual, contabiliza as horas
        const isInFilter = filteredRecords.some(fr => fr.id === r.id);
        if (isInFilter) {
          totalHoras += diff;
          count++;
        }
      });

      return { totalHoras: Math.round(totalHoras * 10) / 10, count };
    };

    const emp01Stats = calcEmpHours('EMP01');
    const emp02Stats = calcEmpHours('EMP02');

    const totalHoras = Math.round((emp01Stats.totalHoras + emp02Stats.totalHoras) * 10) / 10;
    const mediaHorasGeral = totalTrocas > 0 ? Math.round((totalHoras / totalTrocas) * 100) / 100 : 0;
    const mediaEmp01 = emp01Stats.count > 0 ? Math.round((emp01Stats.totalHoras / emp01Stats.count) * 100) / 100 : 0;
    const mediaEmp02 = emp02Stats.count > 0 ? Math.round((emp02Stats.totalHoras / emp02Stats.count) * 100) / 100 : 0;
    const custoPorHora = totalHoras > 0 ? custoTotal / totalHoras : 0;

    return {
      totalTrocas,
      custoTotal,
      totalHoras,
      mediaHorasGeral,
      emp01Stats,
      emp02Stats,
      mediaEmp01,
      mediaEmp02,
      custoPorHora,
    };
  }, [filteredRecords, records, equipments]);

  // 1. Consumo por Empilhadeira (EMP01 vs EMP02)
  const empilhadeiraComparisonData = useMemo(() => {
    const emp01Recs = filteredRecords.filter(r => r.empilhadeira === 'EMP01');
    const emp02Recs = filteredRecords.filter(r => r.empilhadeira === 'EMP02');

    return [
      {
        name: 'EMP01',
        label: 'Empilhadeira 01',
        trocas: emp01Recs.length,
        custo: emp01Recs.reduce((acc, r) => acc + r.custo, 0),
        horas: kpis.emp01Stats.totalHoras,
        mediaHoras: kpis.mediaEmp01,
      },
      {
        name: 'EMP02',
        label: 'Empilhadeira 02',
        trocas: emp02Recs.length,
        custo: emp02Recs.reduce((acc, r) => acc + r.custo, 0),
        horas: kpis.emp02Stats.totalHoras,
        mediaHoras: kpis.mediaEmp02,
      },
    ];
  }, [filteredRecords, kpis]);

  // 2. Trocas por Colaborador com % do Total (Garantindo soma exata de 100%)
  const colaboradorData = useMemo(() => {
    const map: { [name: string]: { count: number; custo: number } } = {};

    filteredRecords.forEach(r => {
      const name = r.colaborador || 'Não informado';
      if (!map[name]) {
        map[name] = { count: 0, custo: 0 };
      }
      map[name].count += 1;
      map[name].custo += r.custo;
    });

    const total = filteredRecords.length;
    if (total === 0) return [];

    const rawEntries = Object.entries(map).map(([name, data]) => ({
      name,
      trocas: data.count,
      custo: data.custo,
      percent: Math.round((data.count / total) * 1000) / 10,
    })).sort((a, b) => b.trocas - a.trocas);

    // Normalização fina para fechar exatamente em 100.0%
    const sum = rawEntries.reduce((acc, curr) => acc + curr.percent, 0);
    const diff = Math.round((100.0 - sum) * 10) / 10;
    if (diff !== 0 && rawEntries.length > 0) {
      rawEntries[0].percent = Math.round((rawEntries[0].percent + diff) * 10) / 10;
    }

    return rawEntries;
  }, [filteredRecords]);

  // 3. Consumo Mensal (Jan–Dez) para a tabela e gráfico
  const monthlyData = useMemo(() => {
    const months = [
      { num: '01', name: 'Jan' },
      { num: '02', name: 'Fev' },
      { num: '03', name: 'Mar' },
      { num: '04', name: 'Abr' },
      { num: '05', name: 'Mai' },
      { num: '06', name: 'Jun' },
      { num: '07', name: 'Jul' },
      { num: '08', name: 'Ago' },
      { num: '09', name: 'Set' },
      { num: '10', name: 'Out' },
      { num: '11', name: 'Nov' },
      { num: '12', name: 'Dez' },
    ];

    return months.map(m => {
      const monthRecs = filteredRecords.filter(r => {
        const parts = r.data.split('-');
        return parts[1] === m.num;
      });

      const emp01Count = monthRecs.filter(r => r.empilhadeira === 'EMP01').length;
      const emp02Count = monthRecs.filter(r => r.empilhadeira === 'EMP02').length;
      const totalMonthTrocas = monthRecs.length;
      const totalMonthCusto = monthRecs.reduce((acc, r) => acc + r.custo, 0);

      return {
        month: m.name,
        monthNum: m.num,
        EMP01: emp01Count,
        EMP02: emp02Count,
        totalTrocas: totalMonthTrocas,
        custoTotal: totalMonthCusto,
      };
    });
  }, [filteredRecords]);

  const COLORS = ['#f59e0b', '#3b82f6', '#10b981', '#8b5cf6', '#ec4899'];

  return (
    <div className="space-y-6">
      {/* Top Bar: Live Auto Update Indicator */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 px-1">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <BarChart3 size={20} className="text-amber-500" />
            Dashboard Executivo de Consumo de GLP (F_052)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Painel gerencial de indicadores energéticos, trocas e custos operacionais
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-1.5 rounded-xl shadow-sm">
          <RefreshCw size={12} className="text-emerald-500 animate-spin" style={{ animationDuration: '8s' }} />
          Atualização Automática: <strong className="text-slate-900 dark:text-slate-100 font-mono">{lastUpdate}</strong>
        </div>
      </div>

      {/* BLOCO DE FILTROS FUNCIONAIS (Células Amarelas / Cards de Filtro) */}
      <div className="bg-amber-50/70 dark:bg-amber-950/20 border-2 border-amber-300 dark:border-amber-700/50 rounded-2xl p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-amber-200 dark:border-amber-800/60">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-amber-500 text-slate-950">
              <Filter size={14} />
            </span>
            <h4 className="text-xs font-black text-amber-900 dark:text-amber-300 uppercase tracking-wider">
              Painel de Filtros Funcionais (Células de Critério Multi-Variável)
            </h4>
          </div>
          <span className="text-[11px] font-bold text-amber-800 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/60 px-2.5 py-0.5 rounded-full">
            {filteredRecords.length} lançamentos filtrados
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Data Início */}
          <div className="bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-amber-200 dark:border-amber-800/40 shadow-xs">
            <label className="block text-[10px] font-bold text-amber-800 dark:text-amber-400 uppercase mb-1">
              Data Início
            </label>
            <input
              type="date"
              value={dataInicio}
              onChange={(e) => setDataInicio(e.target.value)}
              className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
            />
          </div>

          {/* Data Fim */}
          <div className="bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-amber-200 dark:border-amber-800/40 shadow-xs">
            <label className="block text-[10px] font-bold text-amber-800 dark:text-amber-400 uppercase mb-1">
              Data Fim
            </label>
            <input
              type="date"
              value={dataFim}
              onChange={(e) => setDataFim(e.target.value)}
              className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
            />
          </div>

          {/* Ano */}
          <div className="bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-amber-200 dark:border-amber-800/40 shadow-xs">
            <label className="block text-[10px] font-bold text-amber-800 dark:text-amber-400 uppercase mb-1">
              Ano
            </label>
            <select
              value={anoFilter}
              onChange={(e) => setAnoFilter(e.target.value)}
              className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500 font-bold"
            >
              {availableYears.map(y => (
                <option key={y} value={y}>{y === 'TODOS' ? 'Todos os Anos' : y}</option>
              ))}
            </select>
          </div>

          {/* Empilhadeira */}
          <div className="bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-amber-200 dark:border-amber-800/40 shadow-xs">
            <label className="block text-[10px] font-bold text-amber-800 dark:text-amber-400 uppercase mb-1">
              Empilhadeira
            </label>
            <select
              value={empFilter}
              onChange={(e) => setEmpFilter(e.target.value)}
              className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500 font-bold"
            >
              <option value="TODOS">Todas (EMP01 e EMP02)</option>
              <option value="EMP01">EMP01 (Empilhadeira 01)</option>
              <option value="EMP02">EMP02 (Empilhadeira 02)</option>
            </select>
          </div>

          {/* Colaborador */}
          <div className="bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-amber-200 dark:border-amber-800/40 shadow-xs">
            <label className="block text-[10px] font-bold text-amber-800 dark:text-amber-400 uppercase mb-1">
              Colaborador
            </label>
            <select
              value={colabFilter}
              onChange={(e) => setColabFilter(e.target.value)}
              className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
            >
              {collaborators.map(c => (
                <option key={c} value={c}>{c === 'TODOS' ? 'Todos os Colaboradores' : c}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* TOP EXECUTIVE KPIS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* KPI 1: Total de Trocas */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total de Trocas</span>
            <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-amber-600">
              <Flame size={16} />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-slate-100 font-mono">
            {kpis.totalTrocas}
          </p>
          <span className="text-[10px] font-semibold text-slate-400 mt-1 block">
            Botijões de GLP trocados
          </span>
        </div>

        {/* KPI 2: Custo Total */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Custo Total GLP</span>
            <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600">
              <DollarSign size={16} />
            </div>
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
            R$ {kpis.custoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </p>
          <span className="text-[10px] font-semibold text-slate-400 mt-1 block">
            R$ 180,00 fixo por botijão
          </span>
        </div>

        {/* KPI 3: Horas Totais */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Horas Operadas</span>
            <div className="p-2 rounded-xl bg-blue-100 dark:bg-blue-950/50 text-blue-600">
              <Clock size={16} />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-slate-100 font-mono">
            {kpis.totalHoras.toFixed(1)} h
          </p>
          <span className="text-[10px] font-semibold text-slate-400 mt-1 block">
            Tempo de trabalho acumulado
          </span>
        </div>

        {/* KPI 4: Rendimento Médio */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Média Eficiência</span>
            <div className="p-2 rounded-xl bg-purple-100 dark:bg-purple-950/50 text-purple-600">
              <TrendingUp size={16} />
            </div>
          </div>
          <p className="text-2xl font-black text-purple-600 dark:text-purple-400 font-mono">
            {kpis.mediaHorasGeral.toFixed(2)} h
          </p>
          <span className="text-[10px] font-semibold text-slate-400 mt-1 block">
            Horas médias / botijão
          </span>
        </div>

        {/* KPI 5: Custo por Hora */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Custo / Hora</span>
            <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-amber-600">
              <Award size={16} />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-slate-100 font-mono">
            R$ {kpis.custoPorHora.toFixed(2)}
          </p>
          <span className="text-[10px] font-semibold text-slate-400 mt-1 block">
            Custo operacional de combustível
          </span>
        </div>
      </div>

      {/* GRÁFICOS ANALÍTICOS: Consumo por Empilhadeira & Trocas por Colaborador */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bloco 1: Consumo por Empilhadeira (EMP01 vs EMP02) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Truck size={16} className="text-amber-500" />
                1. Consumo por Empilhadeira (Trocas & Custo)
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Comparativo de volume e gasto entre as empilhadeiras do armazém
              </p>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={empilhadeiraComparisonData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip 
                  formatter={(value: any, name: any) => [
                    name === 'custo' ? `R$ ${Number(value).toFixed(2)}` : `${value} ${name === 'horas' ? 'h' : 'trocas'}`,
                    name === 'trocas' ? 'Nº de Trocas' : name === 'custo' ? 'Custo Total' : 'Horas Operadas'
                  ]}
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                <Bar dataKey="trocas" name="Nº de Trocas" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                <Bar dataKey="horas" name="Horas Operadas" fill="#3b82f6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="bg-amber-50 dark:bg-amber-950/30 p-3 rounded-xl border border-amber-200 dark:border-amber-900/50">
              <span className="font-black text-amber-800 dark:text-amber-300 block text-xs">EMP01 (Empilhadeira 01)</span>
              <p className="text-slate-600 dark:text-slate-400 mt-1">
                {empilhadeiraComparisonData[0].trocas} trocas · <strong>{empilhadeiraComparisonData[0].horas.toFixed(1)} h</strong> · R$ {empilhadeiraComparisonData[0].custo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 mt-0.5 block">
                Média: {empilhadeiraComparisonData[0].mediaHoras.toFixed(2)} h / botijão
              </span>
            </div>

            <div className="bg-blue-50 dark:bg-blue-950/30 p-3 rounded-xl border border-blue-200 dark:border-blue-900/50">
              <span className="font-black text-blue-800 dark:text-blue-300 block text-xs">EMP02 (Empilhadeira 02)</span>
              <p className="text-slate-600 dark:text-slate-400 mt-1">
                {empilhadeiraComparisonData[1].trocas} trocas · <strong>{empilhadeiraComparisonData[1].horas.toFixed(1)} h</strong> · R$ {empilhadeiraComparisonData[1].custo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 mt-0.5 block">
                Média: {empilhadeiraComparisonData[1].mediaHoras.toFixed(2)} h / botijão
              </span>
            </div>
          </div>
        </div>

        {/* Bloco 2: Trocas por Colaborador */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Users size={16} className="text-amber-500" />
                2. Trocas por Colaborador (% do Total)
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Distribuição de registros entre os operadores responsáveis
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={colaboradorData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="trocas"
                  >
                    {colaboradorData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(val: any, name: any, item: any) => [`${val} trocas (${item.payload.percent}%)`, 'Volume']}
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2">
              {colaboradorData.map((colab, idx) => (
                <div key={colab.name} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span 
                      className="w-3 h-3 rounded-full shrink-0" 
                      style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                    />
                    <span className="font-bold text-slate-800 dark:text-slate-200">{colab.name}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-black text-slate-900 dark:text-slate-100">{colab.trocas} trocas</span>
                    <span className="text-slate-500 dark:text-slate-400 text-[11px] block">{colab.percent}%</span>
                  </div>
                </div>
              ))}
              {colaboradorData.length > 0 && (
                <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between text-[11px] font-bold text-amber-700 dark:text-amber-300">
                  <span>Soma Total (100%)</span>
                  <span>{filteredRecords.length} trocas · 100.0%</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* BLOCO 3: Consumo Mensal (Jan–Dez) - Gráfico e Tabela Detalhada */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Calendar size={16} className="text-amber-500" />
              4. Consumo Mensal e Custos (Jan–Dez)
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Evolução mês a mês das trocas por empilhadeira e custo acumulado do período
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 rounded-xl">
            Total do Período: R$ {kpis.custoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
        </div>

        {/* Gráfico Mensal */}
        <div className="h-64 w-full mb-6">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip 
                formatter={(val: any, name: any) => [
                  name === 'custoTotal' ? `R$ ${Number(val).toFixed(2)}` : `${val} trocas`,
                  name === 'EMP01' ? 'Empilhadeira 01' : name === 'EMP02' ? 'Empilhadeira 02' : 'Custo Total Mês'
                ]}
                contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
              <Bar dataKey="EMP01" name="EMP01 (Trocas)" stackId="a" fill="#f59e0b" radius={[0, 0, 0, 0]} />
              <Bar dataKey="EMP02" name="EMP02 (Trocas)" stackId="a" fill="#3b82f6" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Tabela Mensal Consolidada */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                <th className="py-2.5 px-3">Mês</th>
                <th className="py-2.5 px-3 text-center">Trocas EMP01</th>
                <th className="py-2.5 px-3 text-center">Trocas EMP02</th>
                <th className="py-2.5 px-3 text-center">Total Trocas</th>
                <th className="py-2.5 px-3 text-right">Custo Mensal (R$)</th>
                <th className="py-2.5 px-3 text-right">% do Gasto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {monthlyData.map(m => {
                const percent = kpis.custoTotal > 0 ? Math.round((m.custoTotal / kpis.custoTotal) * 1000) / 10 : 0;
                return (
                  <tr key={m.month} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-200">{m.month}</td>
                    <td className="py-2.5 px-3 text-center font-semibold text-amber-600 dark:text-amber-400">{m.EMP01}</td>
                    <td className="py-2.5 px-3 text-center font-semibold text-blue-600 dark:text-blue-400">{m.EMP02}</td>
                    <td className="py-2.5 px-3 text-center font-black text-slate-900 dark:text-slate-100">{m.totalTrocas}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                      R$ {m.custoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-500 font-mono text-[11px]">{percent}%</td>
                  </tr>
                );
              })}
              {/* Linha de Totalização */}
              <tr className="bg-slate-100/80 dark:bg-slate-800/80 font-bold border-t-2 border-slate-300 dark:border-slate-700">
                <td className="py-3 px-3 text-slate-900 dark:text-slate-100 font-black">TOTAL ACUMULADO</td>
                <td className="py-3 px-3 text-center text-amber-600 dark:text-amber-400 font-black">
                  {monthlyData.reduce((acc, m) => acc + m.EMP01, 0)}
                </td>
                <td className="py-3 px-3 text-center text-blue-600 dark:text-blue-400 font-black">
                  {monthlyData.reduce((acc, m) => acc + m.EMP02, 0)}
                </td>
                <td className="py-3 px-3 text-center text-slate-900 dark:text-slate-100 font-black">
                  {kpis.totalTrocas}
                </td>
                <td className="py-3 px-3 text-right text-emerald-600 dark:text-emerald-400 font-black">
                  R$ {kpis.custoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </td>
                <td className="py-3 px-3 text-right text-slate-900 dark:text-slate-100 font-mono font-black">100%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

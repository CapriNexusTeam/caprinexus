import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import {
  Users,
  Clock,
  Calendar,
  Layers,
  FileCheck,
  TrendingDown,
  Filter,
  RotateCcw,
  Sparkles,
  AlertCircle,
  Activity,
  HeartPulse,
  UserCheck,
  ChevronDown
} from 'lucide-react';
import {
  AbsenceRecord,
  SlicerFilters,
  SlicerState,
  Genero,
  Departamento,
  MotivoAusencia,
  TipoMaoDeObra,
  Turno
} from '../types';

export interface DashboardTabProps {
  records?: AbsenceRecord[];
  movements?: AbsenceRecord[];
  filters?: SlicerFilters;
  slicers?: SlicerState;
  onFilterChange?: (key: keyof SlicerFilters, val: any) => void;
  onUpdateSlicers?: React.Dispatch<React.SetStateAction<SlicerState>>;
  onResetFilters?: () => void;
}

const DEPARTAMENTO_COLORS: Record<Departamento, string> = {
  Separação: '#f59e0b', // amber-500
  Cartonagem: '#3b82f6', // blue-500
  Montagem: '#10b981', // emerald-500
  Envase: '#8b5cf6' // violet-500
};

const MOTIVOS_LIST: MotivoAusencia[] = [
  'Atestado',
  'Atrasos Justificados',
  'Atrasos não Justificados',
  'Faltas Justificadas',
  'Acompanhamento',
  'Trânsito',
  'Faltas não Justificadas',
  'Odontológico',
  'Saída Antecipada'
];

export const DashboardTab: React.FC<DashboardTabProps> = ({
  records,
  movements,
  filters,
  slicers,
  onFilterChange,
  onUpdateSlicers,
  onResetFilters
}) => {
  const dataList = movements || records || [];
  
  const currentFilters: SlicerFilters = filters || slicers || {
    ano: 'TODOS',
    mes: 'TODOS',
    genero: 'TODOS',
    departamento: 'TODOS',
    motivo: 'TODOS',
    tipo: 'TODOS',
    turno: 'TODOS'
  };

  const handleFilterChange = (key: keyof SlicerFilters, val: any) => {
    if (onFilterChange) {
      onFilterChange(key, val);
    } else if (onUpdateSlicers) {
      onUpdateSlicers(prev => ({ ...prev, [key]: val }));
    }
  };

  const handleReset = () => {
    if (onResetFilters) {
      onResetFilters();
    } else if (onUpdateSlicers) {
      onUpdateSlicers({
        ano: 'TODOS',
        mes: 'TODOS',
        genero: 'TODOS',
        departamento: 'TODOS',
        motivo: 'TODOS',
        tipo: 'TODOS',
        turno: 'TODOS'
      });
    }
  };

  // Apply Slicer Filters
  const filteredRecords = useMemo(() => {
    return dataList.filter(rec => {
      if (currentFilters.ano !== 'TODOS' && rec.ano !== currentFilters.ano) return false;
      if (currentFilters.mes !== 'TODOS' && rec.mes !== currentFilters.mes) return false;
      if (currentFilters.genero !== 'TODOS' && rec.genero !== currentFilters.genero) return false;
      if (currentFilters.departamento !== 'TODOS' && rec.departamento !== currentFilters.departamento) return false;
      if (currentFilters.motivo !== 'TODOS' && rec.motivo !== currentFilters.motivo) return false;
      if (currentFilters.tipo && currentFilters.tipo !== 'TODOS' && rec.tipo !== currentFilters.tipo) return false;
      if (currentFilters.turno && currentFilters.turno !== 'TODOS' && rec.turno !== currentFilters.turno) return false;
      return true;
    });
  }, [dataList, currentFilters]);

  // Overall KPIs
  const totalFaltas = filteredRecords.length;
  const totalHorasPerdidas = useMemo(() => {
    return filteredRecords.reduce((acc, r) => acc + (r.horasPerdidas || 0), 0);
  }, [filteredRecords]);

  const atestadosCount = useMemo(() => {
    return filteredRecords.filter(r => r.motivo === 'Atestado').length;
  }, [filteredRecords]);

  const taxaAtestados = totalFaltas > 0 ? (atestadosCount / totalFaltas) * 100 : 0;

  const ultimaOcorrencia = useMemo(() => {
    if (filteredRecords.length === 0) return 'N/A';
    const dates = filteredRecords.map(r => r.data).filter(Boolean);
    dates.sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
    const raw = dates[0];
    if (!raw || typeof raw !== 'string') return 'N/A';
    if (raw.includes('-')) {
      const parts = raw.split('-');
      if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return raw;
  }, [filteredRecords]);

  // 1. Chart Anual Data
  const chartAnualData = useMemo(() => {
    const years = [2016, 2017, 2018, 2019, 2020];
    return years.map(y => {
      const count = filteredRecords.filter(r => r.ano === y).length;
      return { ano: String(y), faltas: count };
    });
  }, [filteredRecords]);

  // 2. Chart Mensal Data (Jan a Dez)
  const chartMensalData = useMemo(() => {
    const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    return months.map(m => {
      const count = filteredRecords.filter(r => r.mes === m).length;
      return { mes: m, faltas: count };
    });
  }, [filteredRecords]);

  // 3. Gender breakdown
  const genderBreakdown = useMemo(() => {
    const homens = filteredRecords.filter(r => r.genero === 'Homem').length;
    const mulheres = filteredRecords.filter(r => r.genero === 'Mulher').length;
    const pctHomem = totalFaltas > 0 ? (homens / totalFaltas) * 100 : 0;
    const pctMulher = totalFaltas > 0 ? (mulheres / totalFaltas) * 100 : 0;
    return { homens, mulheres, pctHomem, pctMulher };
  }, [filteredRecords, totalFaltas]);

  // 4. Dept Breakdown for Donut Chart
  const chartDeptoData = useMemo(() => {
    const depts: Departamento[] = ['Separação', 'Cartonagem', 'Montagem', 'Envase'];
    return depts.map(d => {
      const count = filteredRecords.filter(r => r.departamento === d).length;
      return {
        name: d,
        value: count,
        color: DEPARTAMENTO_COLORS[d]
      };
    });
  }, [filteredRecords]);

  // 5. Tipo Breakdown (Direto vs Indireto)
  const chartTipoData = useMemo(() => {
    const direto = filteredRecords.filter(r => r.tipo === 'Direto').length;
    const indireto = filteredRecords.filter(r => r.tipo === 'Indireto').length;
    return [
      { name: 'Mão de Obra Direta', tipo: 'Direto', count: direto, fill: '#3b82f6' },
      { name: 'Mão de Obra Indireta', tipo: 'Indireto', count: indireto, fill: '#8b5cf6' }
    ];
  }, [filteredRecords]);

  // 6. Motivos Table Data
  const motivosTableData = useMemo(() => {
    return MOTIVOS_LIST.map(m => {
      const count = filteredRecords.filter(r => r.motivo === m).length;
      const horas = filteredRecords
        .filter(r => r.motivo === m)
        .reduce((sum, r) => sum + (r.horasPerdidas || 0), 0);
      const taxaPct = totalFaltas > 0 ? (count / totalFaltas) * 100 : 0;
      return {
        motivo: m,
        faltas: count,
        horas: horas.toFixed(1),
        taxaPct: taxaPct.toFixed(1)
      };
    }).sort((a, b) => b.faltas - a.faltas);
  }, [filteredRecords, totalFaltas]);

  const isFilterActive =
    currentFilters.ano !== 'TODOS' ||
    currentFilters.mes !== 'TODOS' ||
    currentFilters.genero !== 'TODOS' ||
    currentFilters.departamento !== 'TODOS' ||
    currentFilters.motivo !== 'TODOS' ||
    (currentFilters.tipo && currentFilters.tipo !== 'TODOS');

  return (
    <div className="space-y-6">
      {/* 5 Slicers Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-3 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Filter size={16} className="text-amber-500" />
            <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Segmentações de Dados Interativas (Slicers do Painel)
            </span>
            {isFilterActive && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                Filtros Ativos ({filteredRecords.length} de {dataList.length} registros)
              </span>
            )}
          </div>

          {isFilterActive && (
            <button
              onClick={handleReset}
              className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw size={12} />
              Limpar Filtros
            </button>
          )}
        </div>

        {/* Slicer Pill Groups */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {/* 1. Ano */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
              Ano:
            </label>
            <select
              value={currentFilters.ano}
              onChange={e => handleFilterChange('ano', e.target.value === 'TODOS' ? 'TODOS' : Number(e.target.value))}
              className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500"
            >
              <option value="TODOS">Todos os Anos (2016-2020)</option>
              <option value="2016">2016</option>
              <option value="2017">2017</option>
              <option value="2018">2018</option>
              <option value="2019">2019</option>
              <option value="2020">2020</option>
            </select>
          </div>

          {/* 2. Mês */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
              Mês:
            </label>
            <select
              value={currentFilters.mes}
              onChange={e => handleFilterChange('mes', e.target.value)}
              className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500"
            >
              <option value="TODOS">Todos os Meses</option>
              <option value="Jan">Janeiro (Jan)</option>
              <option value="Fev">Fevereiro (Fev)</option>
              <option value="Mar">Março (Mar)</option>
              <option value="Abr">Abril (Abr)</option>
              <option value="Mai">Maio (Mai)</option>
              <option value="Jun">Junho (Jun)</option>
              <option value="Jul">Julho (Jul)</option>
              <option value="Ago">Agosto (Ago)</option>
              <option value="Set">Setembro (Set)</option>
              <option value="Out">Outubro (Out)</option>
              <option value="Nov">Novembro (Nov)</option>
              <option value="Dez">Dezembro (Dez)</option>
            </select>
          </div>

          {/* 3. Gênero */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
              Gênero:
            </label>
            <select
              value={currentFilters.genero}
              onChange={e => handleFilterChange('genero', e.target.value)}
              className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500"
            >
              <option value="TODOS">Todos os Gêneros</option>
              <option value="Homem">Homem</option>
              <option value="Mulher">Mulher</option>
            </select>
          </div>

          {/* 4. Departamento */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
              Departamento:
            </label>
            <select
              value={currentFilters.departamento}
              onChange={e => handleFilterChange('departamento', e.target.value)}
              className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500"
            >
              <option value="TODOS">Todos os Departamentos</option>
              <option value="Separação">Separação</option>
              <option value="Cartonagem">Cartonagem</option>
              <option value="Montagem">Montagem</option>
              <option value="Envase">Envase</option>
            </select>
          </div>

          {/* 5. Motivo */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
              Motivo da Falta:
            </label>
            <select
              value={currentFilters.motivo}
              onChange={e => handleFilterChange('motivo', e.target.value)}
              className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500"
            >
              <option value="TODOS">Todos os Motivos</option>
              {MOTIVOS_LIST.map(m => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Top 4 KPI Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Total de Ocorrências (Faltas/Atrasos)
          </span>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 font-mono">
            {totalFaltas.toLocaleString('pt-BR')}
          </p>
          <div className="flex items-center gap-1 text-[11px] text-amber-600 font-semibold mt-1">
            <Activity size={13} />
            <span>{dataList.length > 0 ? `${((totalFaltas / dataList.length) * 100).toFixed(0)}% da base total` : '-'}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Total de Horas Perdidas
          </span>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 font-mono">
            {totalHorasPerdidas.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}{' '}
            <span className="text-xs font-normal text-slate-400">h</span>
          </p>
          <div className="flex items-center gap-1 text-[11px] text-blue-600 font-semibold mt-1">
            <Clock size={13} />
            <span>Jornadas produtivas impactadas</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Taxa de Atestados Médicos
          </span>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 font-mono">
            {taxaAtestados.toFixed(1)}%
          </p>
          <div className="flex items-center gap-1 text-[11px] text-emerald-600 font-semibold mt-1">
            <HeartPulse size={13} />
            <span>{atestadosCount} atestados com CID</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Data Última Ocorrência
          </span>
          <p className="text-xl font-black text-slate-900 dark:text-white mt-1 font-mono">
            {ultimaOcorrencia}
          </p>
          <div className="flex items-center gap-1 text-[11px] text-indigo-600 font-semibold mt-1">
            <Calendar size={13} />
            <span>Rastreabilidade em tempo real</span>
          </div>
        </div>
      </div>

      {/* Row 1 Charts: Performance Anual & Performance Mensal */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Performance Anual */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <TrendingDown className="text-amber-500" size={16} />
              Performance Anual (Evolução de Ausências 2016–2020)
            </h3>
            <span className="text-[10px] font-mono font-bold text-slate-400">ChartAnual</span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartAnualData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="ano" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    borderColor: '#334155',
                    borderRadius: '0.75rem',
                    color: '#fff',
                    fontSize: '12px'
                  }}
                  formatter={(val: any) => [`${val} ausências`, 'Ocorrências']}
                />
                <Bar dataKey="faltas" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Performance Mensal */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <Calendar className="text-blue-500" size={16} />
              Performance Mensal (Sazonalidade das Faltas Jan–Dez)
            </h3>
            <span className="text-[10px] font-mono font-bold text-slate-400">ChartMensal</span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartMensalData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorFaltas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="mes" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    borderColor: '#334155',
                    borderRadius: '0.75rem',
                    color: '#fff',
                    fontSize: '12px'
                  }}
                  formatter={(val: any) => [`${val} faltas`, 'Total Mês']}
                />
                <Area type="monotone" dataKey="faltas" stroke="#3b82f6" strokeWidth={2.5} fillOpacity={1} fill="url(#colorFaltas)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2: Gender Indicator, Dept Donut & Tipo Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Análise por Gênero */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <Users className="text-emerald-500" size={16} />
                Análise por Gênero
              </h3>
              <span className="text-[10px] font-mono font-bold text-slate-400">PT_Genero</span>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Distribuição proporcional de faltas entre equipes masculinas e femininas.
            </p>

            <div className="mt-5 space-y-4">
              {/* Mulheres */}
              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block"></span>
                    Mulher
                  </span>
                  <span className="font-mono text-slate-900 dark:text-white">
                    {genderBreakdown.mulheres} ({genderBreakdown.pctMulher.toFixed(1)}%)
                  </span>
                </div>
                <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-rose-500 transition-all duration-500"
                    style={{ width: `${genderBreakdown.pctMulher}%` }}
                  />
                </div>
              </div>

              {/* Homens */}
              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block"></span>
                    Homem
                  </span>
                  <span className="font-mono text-slate-900 dark:text-white">
                    {genderBreakdown.homens} ({genderBreakdown.pctHomem.toFixed(1)}%)
                  </span>
                </div>
                <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all duration-500"
                    style={{ width: `${genderBreakdown.pctHomem}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/60 mt-4 text-[11px] text-slate-600 dark:text-slate-300">
            <strong>Equilíbrio Operacional:</strong> Diferença de apenas{' '}
            <span className="font-bold font-mono">
              {Math.abs(genderBreakdown.mulheres - genderBreakdown.homens)} ocorrências
            </span>{' '}
            entre gêneros na série histórica.
          </div>
        </div>

        {/* Análise por Departamento */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <Layers className="text-amber-500" size={16} />
              Análise por Departamento
            </h3>
            <span className="text-[10px] font-mono font-bold text-slate-400">ChartDepto</span>
          </div>

          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartDeptoData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={75}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {chartDeptoData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    borderColor: '#334155',
                    borderRadius: '0.75rem',
                    color: '#fff',
                    fontSize: '12px'
                  }}
                  formatter={(val: any) => [`${val} ocorrências`, 'Faltas']}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[10px] font-semibold mt-1">
            {chartDeptoData.map(d => (
              <div key={d.name} className="flex items-center justify-between p-1.5 bg-slate-50 dark:bg-slate-800 rounded-lg">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }}></span>
                  {d.name}
                </span>
                <span className="font-mono font-bold">{d.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Análise por Tipo (Direto vs Indireto) */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <UserCheck className="text-violet-500" size={16} />
              Tipo de Mão de Obra
            </h3>
            <span className="text-[10px] font-mono font-bold text-slate-400">ChartTipo</span>
          </div>

          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartTipoData} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis type="number" stroke="#94a3b8" fontSize={11} />
                <YAxis dataKey="tipo" type="category" stroke="#94a3b8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    borderColor: '#334155',
                    borderRadius: '0.75rem',
                    color: '#fff',
                    fontSize: '12px'
                  }}
                  formatter={(val: any) => [`${val} ocorrências`, 'Faltas']}
                />
                <Bar dataKey="count" fill="#3b82f6" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-2 text-center text-xs mt-3">
            <div className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/20">
              <span className="text-[10px] text-blue-600 dark:text-blue-400 font-bold block">Direto (Chão de Fábrica)</span>
              <span className="text-base font-black font-mono text-slate-900 dark:text-white">
                {chartTipoData[0].count}
              </span>
            </div>
            <div className="p-2 rounded-xl bg-purple-500/10 border border-purple-500/20">
              <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold block">Indireto (Apoio/Gestão)</span>
              <span className="text-base font-black font-mono text-slate-900 dark:text-white">
                {chartTipoData[1].count}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Análise Detalhada por Motivo da Falta */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/40">
          <div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <FileCheck className="text-amber-500" size={16} />
              Análise por Motivo da Falta (Contagem, Horas e % Taxa)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Estrutura idêntica à tabela analítica da planilha original com cálculo de relevância relativa.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded text-xs font-mono font-bold bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
            Total Geral: {totalFaltas}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                <th className="p-3">Motivo da Ausência</th>
                <th className="p-3 text-right">Ocorrências (Faltas)</th>
                <th className="p-3 text-right">Horas Perdidas (h)</th>
                <th className="p-3 text-right">% Taxa de Absenteísmo</th>
                <th className="p-3 w-48">Participação Relativa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-medium">
              {motivosTableData.map(row => (
                <tr key={row.motivo} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="p-3 font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                    {row.motivo}
                  </td>
                  <td className="p-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                    {row.faltas}
                  </td>
                  <td className="p-3 text-right font-mono text-slate-600 dark:text-slate-400">
                    {row.horas}
                  </td>
                  <td className="p-3 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                    {row.taxaPct}%
                  </td>
                  <td className="p-3">
                    <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-500 rounded-full"
                        style={{ width: `${Math.min(100, Number(row.taxaPct))}%` }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

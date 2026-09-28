import React, { useState, useMemo } from 'react';
import { 
  NcAcRecord, 
  NC_AC_DEPARTMENTS, 
  NC_AC_SEVERITIES,
  NcAcDepartment,
  NcAcSeverity
} from '../../../types/ncAcTypes';
import { 
  ClipboardCheck, 
  RotateCcw, 
  Clock, 
  Hourglass, 
  Activity, 
  ShieldCheck, 
  Award, 
  CheckCircle2, 
  Percent, 
  AlertTriangle, 
  BarChart3, 
  PieChart as PieIcon, 
  TrendingUp, 
  Building2,
  Calendar,
  Layers,
  Info
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  PieChart,
  Pie,
  Legend,
  LineChart,
  Line,
  CartesianGrid
} from 'recharts';

interface NcAcDashboardTabProps {
  records: NcAcRecord[];
  onSelectRecord?: (record: NcAcRecord) => void;
  onNavigateToTab?: (tab: any) => void;
}

const STATUS_STAGE_LABELS: Record<string, string> = {
  aberto_tratamento: '02 - Em Tratamento / Investigação',
  analise_causa: '03 - Em Análise de Causa',
  verificacao_eficacia_1: '04 - Verificação de Eficácia 1',
  verificacao_eficacia_2: '05 - Verificação de Eficácia 2',
  concluidas: '06 - Concluída & Encerrada',
  encerradas: '06 - Concluída & Encerrada',
};

const ORIGIN_COLORS: Record<string, string> = {
  'Cliente': '#0284c7', // Sky blue
  'Interno': '#d97706', // Amber
  'Fornecedor': '#16a34a', // Green
  'Auditoria': '#e11d48', // Red/Rose
};

export const NcAcDashboardTab: React.FC<NcAcDashboardTabProps> = ({
  records,
  onNavigateToTab
}) => {
  // Global Filters
  const [selectedYear, setSelectedYear] = useState<string>('2026');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [selectedDept, setSelectedDept] = useState<string>('all');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('all');

  // Available Years
  const availableYears = useMemo(() => {
    const years = new Set<string>();
    records.forEach(r => {
      if (r.dataAbertura) {
        years.add(r.dataAbertura.split('-')[0]);
      }
    });
    years.add('2026');
    years.add('2025');
    years.add('2024');
    return Array.from(years).sort().reverse();
  }, [records]);

  // Filtered records
  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const year = r.dataAbertura ? r.dataAbertura.split('-')[0] : '';
      const month = r.dataAbertura ? r.dataAbertura.split('-')[1] : '';

      if (selectedYear !== 'all' && year !== selectedYear) return false;
      if (selectedMonth !== 'all' && month !== selectedMonth.padStart(2, '0')) return false;
      if (selectedDept !== 'all' && r.departamento !== selectedDept) return false;
      if (selectedSeverity !== 'all' && r.gravidade !== selectedSeverity) return false;

      return true;
    });
  }, [records, selectedYear, selectedMonth, selectedDept, selectedSeverity]);

  const handleClearFilters = () => {
    setSelectedYear('all');
    setSelectedMonth('all');
    setSelectedDept('all');
    setSelectedSeverity('all');
  };

  // 8 KPIs calculation
  const totalCount = filteredRecords.length;
  
  const abertasCount = filteredRecords.filter(
    r => r.etapaStatus === 'aberto_tratamento'
  ).length;

  const analiseCausaCount = filteredRecords.filter(
    r => r.etapaStatus === 'analise_causa'
  ).length;

  const eficacia1Count = filteredRecords.filter(
    r => r.etapaStatus === 'verificacao_eficacia_1'
  ).length;

  const eficacia2Count = filteredRecords.filter(
    r => r.etapaStatus === 'verificacao_eficacia_2'
  ).length;

  const concluidasCount = filteredRecords.filter(
    r => r.etapaStatus === 'concluidas' || r.etapaStatus === 'encerradas'
  ).length;

  const noPrazoCount = filteredRecords.filter(r => r.situacaoPrazo === 'No Prazo').length;
  const emAtrasoCount = filteredRecords.filter(r => r.situacaoPrazo === 'Em Atraso').length;

  const pctNoPrazo = totalCount > 0 ? ((noPrazoCount / totalCount) * 100).toFixed(1) : '0,0';
  const pctEmAtraso = totalCount > 0 ? ((emAtrasoCount / totalCount) * 100).toFixed(1) : '0,0';

  // Chart 1: Ocorrências por Status/Etapa (Horizontal Bar Chart)
  const statusEtapaData = useMemo(() => {
    const counts: Record<string, number> = {
      '01 - Abertura Realizada': 0,
      '02 - Em Tratamento / Investigação': 0,
      '03 - Em Análise de Causa': 0,
      '04 - Verificação de Eficácia 1': 0,
      '05 - Verificação de Eficácia 2': 0,
      '06 - Concluída & Encerrada': 0,
    };

    filteredRecords.forEach(r => {
      if (r.etapaStatus === 'aberto_tratamento') {
        counts['01 - Abertura Realizada'] += 1;
        counts['02 - Em Tratamento / Investigação'] += 1;
      } else if (r.etapaStatus === 'analise_causa') {
        counts['03 - Em Análise de Causa'] += 1;
      } else if (r.etapaStatus === 'verificacao_eficacia_1') {
        counts['04 - Verificação de Eficácia 1'] += 1;
      } else if (r.etapaStatus === 'verificacao_eficacia_2') {
        counts['05 - Verificação de Eficácia 2'] += 1;
      } else if (r.etapaStatus === 'concluidas' || r.etapaStatus === 'encerradas') {
        counts['06 - Concluída & Encerrada'] += 1;
      }
    });

    return [
      { name: '06 - Concluída & Encerrada', quantidade: counts['06 - Concluída & Encerrada'] },
      { name: '05 - Verificação de Eficácia 2', quantidade: counts['05 - Verificação de Eficácia 2'] },
      { name: '04 - Verificação de Eficácia 1', quantidade: counts['04 - Verificação de Eficácia 1'] },
      { name: '03 - Em Análise de Causa', quantidade: counts['03 - Em Análise de Causa'] },
      { name: '02 - Em Tratamento / Investigação', quantidade: counts['02 - Em Tratamento / Investigação'] },
      { name: '01 - Abertura Realizada', quantidade: counts['01 - Abertura Realizada'] },
    ];
  }, [filteredRecords]);

  // Chart 2: Ocorrências por Departamento (Horizontal Bar Chart)
  const departamentoData = useMemo(() => {
    const counts: Record<string, number> = {};
    NC_AC_DEPARTMENTS.forEach(dept => {
      counts[dept] = 0;
    });

    filteredRecords.forEach(r => {
      if (counts[r.departamento] !== undefined) {
        counts[r.departamento] += 1;
      } else {
        counts[r.departamento] = 1;
      }
    });

    return NC_AC_DEPARTMENTS.map(dept => ({
      name: dept,
      quantidade: counts[dept] || 0,
    })).reverse();
  }, [filteredRecords]);

  // Chart 3: Ocorrências por Origem (Donut)
  const origemData = useMemo(() => {
    const counts: Record<string, number> = {
      Cliente: 0,
      Interno: 0,
      Fornecedor: 0,
      Auditoria: 0,
    };

    filteredRecords.forEach(r => {
      if (counts[r.origem] !== undefined) {
        counts[r.origem] += 1;
      }
    });

    return Object.entries(counts).map(([name, value]) => ({
      name,
      value,
    }));
  }, [filteredRecords]);

  // Chart 4: Ocorrências por Tipo (NC/AC/OM)
  const tipoData = useMemo(() => {
    const ncCount = filteredRecords.filter(r => r.tipo === 'NC').length;
    const acCount = filteredRecords.filter(r => r.tipo === 'AC').length;
    const omCount = filteredRecords.filter(r => r.tipo === 'OM').length;

    return [
      { name: 'NC', tipo: 'NC', quantidade: ncCount },
      { name: 'AC', tipo: 'AC', quantidade: acCount },
      { name: 'OM', tipo: 'OM', quantidade: omCount },
    ];
  }, [filteredRecords]);

  // Chart 5: Tendência Mensal de Abertura (12 months)
  const tendenciaData = useMemo(() => {
    const months = [
      { key: '2025-09', label: 'set/25' },
      { key: '2025-10', label: 'out/25' },
      { key: '2025-11', label: 'nov/25' },
      { key: '2025-12', label: 'dez/25' },
      { key: '2026-01', label: 'jan/26' },
      { key: '2026-02', label: 'fev/26' },
      { key: '2026-03', label: 'mar/26' },
      { key: '2026-04', label: 'abr/26' },
      { key: '2026-05', label: 'mai/26' },
      { key: '2026-06', label: 'jun/26' },
      { key: '2026-07', label: 'jul/26' },
      { key: '2026-08', label: 'ago/26' },
    ];

    const counts: Record<string, number> = {};
    months.forEach(m => {
      counts[m.key] = 0;
    });

    filteredRecords.forEach(r => {
      if (r.dataAbertura) {
        const ym = r.dataAbertura.substring(0, 7);
        if (counts[ym] !== undefined) {
          counts[ym] += 1;
        }
      }
    });

    return months.map(m => ({
      mes: m.label,
      quantidade: counts[m.key] ?? 0,
    }));
  }, [filteredRecords]);

  return (
    <div className="space-y-6 animate-reveal-down w-full">
      {/* Executive Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-teal-800 text-white shadow-xs">
            <ClipboardCheck size={22} />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Painel de Gestão de Não Conformidades e Ações Corretivas
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
              <span>SGQ & Melhoria Contínua</span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Clock size={12} className="text-slate-400" />
                Atualizado: {new Date().toLocaleDateString('pt-BR')} {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800/60 text-teal-800 dark:text-teal-200 text-xs font-semibold">
            <Info size={13} className="text-teal-600 dark:text-teal-400" />
            <span>Monitoramento em Tempo Real</span>
          </div>
        </div>
      </div>

      {/* Global Filter Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl shadow-xs border border-slate-200 dark:border-slate-800">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          {/* Ano */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Ano
            </label>
            <select
              value={selectedYear}
              onChange={e => setSelectedYear(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-teal-500 focus:outline-none"
            >
              <option value="all">Todos os Anos</option>
              {availableYears.map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          {/* Mês (nº) */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Mês
            </label>
            <select
              value={selectedMonth}
              onChange={e => setSelectedMonth(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-teal-500 focus:outline-none"
            >
              <option value="all">Todos os Meses</option>
              <option value="1">01 - Janeiro</option>
              <option value="2">02 - Fevereiro</option>
              <option value="3">03 - Março</option>
              <option value="4">04 - Abril</option>
              <option value="5">05 - Maio</option>
              <option value="6">06 - Junho</option>
              <option value="7">07 - Julho</option>
              <option value="8">08 - Agosto</option>
              <option value="9">09 - Setembro</option>
              <option value="10">10 - Outubro</option>
              <option value="11">11 - Novembro</option>
              <option value="12">12 - Dezembro</option>
            </select>
          </div>

          {/* Departamento */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Departamento
            </label>
            <select
              value={selectedDept}
              onChange={e => setSelectedDept(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-teal-500 focus:outline-none"
            >
              <option value="all">Todos os Setores</option>
              {NC_AC_DEPARTMENTS.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          {/* Gravidade */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Gravidade
            </label>
            <select
              value={selectedSeverity}
              onChange={e => setSelectedSeverity(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-teal-500 focus:outline-none"
            >
              <option value="all">Todas as Gravidades</option>
              {NC_AC_SEVERITIES.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Reset button */}
          <div>
            <button
              type="button"
              onClick={handleClearFilters}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer h-[38px]"
            >
              <RotateCcw size={14} />
              <span>Limpar Filtros</span>
            </button>
          </div>
        </div>
      </div>

      {/* 8 Metric KPI Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {/* Card 1: Total */}
        <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col items-center text-center">
          <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 mb-1">
            <ClipboardCheck size={18} />
          </div>
          <span className="text-xl font-black text-slate-900 dark:text-slate-100">{totalCount}</span>
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-tight">
            TOTAL GERAL
          </span>
        </div>

        {/* Card 2: Abertas / Tratamento */}
        <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col items-center text-center">
          <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 mb-1">
            <Hourglass size={18} />
          </div>
          <span className="text-xl font-black text-slate-900 dark:text-slate-100">{abertasCount}</span>
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-tight">
            EM TRATAMENTO
          </span>
        </div>

        {/* Card 3: Em Análise de Causa */}
        <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col items-center text-center">
          <div className="p-2 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400 mb-1">
            <Activity size={18} />
          </div>
          <span className="text-xl font-black text-slate-900 dark:text-slate-100">{analiseCausaCount}</span>
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-tight">
            ANÁLISE DE CAUSA
          </span>
        </div>

        {/* Card 4: Verificação de Eficácia 1 */}
        <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col items-center text-center">
          <div className="p-2 rounded-lg bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 mb-1">
            <ShieldCheck size={18} />
          </div>
          <span className="text-xl font-black text-slate-900 dark:text-slate-100">{eficacia1Count}</span>
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-tight">
            EFICÁCIA 1
          </span>
        </div>

        {/* Card 5: Verificação de Eficácia 2 */}
        <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col items-center text-center">
          <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 mb-1">
            <Award size={18} />
          </div>
          <span className="text-xl font-black text-slate-900 dark:text-slate-100">{eficacia2Count}</span>
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-tight">
            EFICÁCIA 2
          </span>
        </div>

        {/* Card 6: Concluídas / Encerradas */}
        <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col items-center text-center">
          <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 mb-1">
            <CheckCircle2 size={18} />
          </div>
          <span className="text-xl font-black text-slate-900 dark:text-slate-100">{concluidasCount}</span>
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-tight">
            CONCLUÍDAS
          </span>
        </div>

        {/* Card 7: % No Prazo */}
        <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col items-center text-center">
          <div className="p-2 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400 mb-1">
            <Percent size={18} />
          </div>
          <span className="text-xl font-black text-teal-600 dark:text-teal-400">{pctNoPrazo}%</span>
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-tight">
            NO PRAZO
          </span>
        </div>

        {/* Card 8: % Em Atraso */}
        <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col items-center text-center">
          <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 mb-1">
            <AlertTriangle size={18} />
          </div>
          <span className="text-xl font-black text-rose-600 dark:text-rose-400">{pctEmAtraso}%</span>
          <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-tight">
            EM ATRASO
          </span>
        </div>
      </div>

      {/* Row 1: Ocorrências por Status/Etapa + Ocorrências por Departamento */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Chart 1: Status / Etapa */}
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <div className="p-1.5 rounded-md bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300">
              <BarChart3 size={16} />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Ocorrências por Status / Etapa
            </h3>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={statusEtapaData}
                layout="vertical"
                margin={{ top: 5, right: 30, left: 160, bottom: 5 }}
              >
                <XAxis type="number" allowDecimals={false} stroke="#94a3b8" tick={{ fontSize: 11 }} />
                <YAxis 
                  type="category" 
                  dataKey="name" 
                  stroke="#94a3b8" 
                  tick={{ fontSize: 11, fill: '#64748b' }} 
                  width={155}
                />
                <Tooltip
                  formatter={(value: any) => [`${value} ocorrências`, 'Quantidade']}
                  contentStyle={{ backgroundColor: '#1e293b', color: '#fff', borderRadius: '8px', border: 'none' }}
                />
                <Bar dataKey="quantidade" fill="#0f766e" radius={[0, 4, 4, 0]} barSize={14}>
                  {statusEtapaData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill="#0f766e" />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Ocorrências por Departamento */}
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <div className="p-1.5 rounded-md bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300">
              <Building2 size={16} />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Ocorrências por Departamento
            </h3>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={departamentoData}
                layout="vertical"
                margin={{ top: 5, right: 30, left: 120, bottom: 5 }}
              >
                <XAxis type="number" allowDecimals={false} stroke="#94a3b8" tick={{ fontSize: 11 }} />
                <YAxis 
                  type="category" 
                  dataKey="name" 
                  stroke="#94a3b8" 
                  tick={{ fontSize: 11, fill: '#64748b' }} 
                  width={115}
                />
                <Tooltip
                  formatter={(value: any) => [`${value} ocorrências`, 'Quantidade']}
                  contentStyle={{ backgroundColor: '#1e293b', color: '#fff', borderRadius: '8px', border: 'none' }}
                />
                <Bar dataKey="quantidade" fill="#0284c7" radius={[0, 4, 4, 0]} barSize={12} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2: Ocorrências por Origem + Ocorrências por Tipo + Resumo por Tipo */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Origem (Donut) - Refined to eliminate text collision */}
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="p-1.5 rounded-md bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300">
                <PieIcon size={16} />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Ocorrências por Origem
              </h3>
            </div>

            <div className="h-48 w-full flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={origemData}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={70}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {origemData.map((entry) => (
                      <Cell key={`cell-${entry.name}`} fill={ORIGIN_COLORS[entry.name] || '#0f766e'} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(val: any) => [`${val} ocorrências (${totalCount > 0 ? ((val / totalCount) * 100).toFixed(1) : 0}%)`, 'Quantidade']}
                    contentStyle={{ backgroundColor: '#1e293b', color: '#fff', borderRadius: '8px', border: 'none' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Clean Legend List with percentages and counts (no overlaps) */}
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            {origemData.map((entry) => {
              const pct = totalCount > 0 ? ((entry.value / totalCount) * 100).toFixed(0) : '0';
              return (
                <div key={entry.name} className="flex items-center justify-between p-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50">
                  <div className="flex items-center gap-1.5 truncate">
                    <span 
                      className="w-2.5 h-2.5 rounded-full shrink-0" 
                      style={{ backgroundColor: ORIGIN_COLORS[entry.name] || '#0f766e' }}
                    />
                    <span className="font-medium text-slate-700 dark:text-slate-300 truncate">{entry.name}</span>
                  </div>
                  <span className="font-bold text-slate-900 dark:text-slate-100 ml-1 shrink-0">
                    {entry.value} <span className="text-[10px] text-slate-400 font-normal">({pct}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Tipo (Bar Chart) */}
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-1.5 rounded-md bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300">
              <BarChart3 size={16} />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Ocorrências por Tipo (NC / AC / OM)
            </h3>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tipoData} margin={{ top: 20, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="name" stroke="#94a3b8" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} stroke="#94a3b8" tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(val: any) => [`${val} registros`, 'Quantidade']}
                  contentStyle={{ backgroundColor: '#1e293b', color: '#fff', borderRadius: '8px', border: 'none' }}
                />
                <Bar dataKey="quantidade" fill="#0f766e" radius={[4, 4, 0, 0]} barSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Resumo por Tipo (Table) */}
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="p-1.5 rounded-md bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300">
                <Layers size={16} />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Resumo Consolidado por Tipo
              </h3>
            </div>

            <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-2.5">Tipo</th>
                    <th className="px-4 py-2.5 text-right">Quantidade</th>
                    <th className="px-4 py-2.5 text-right">% Relativa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-rose-500"></span> NC - Não Conformidade
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-slate-700 dark:text-slate-300">
                      {tipoData.find(t => t.tipo === 'NC')?.quantidade || 0}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-500 font-medium">
                      {totalCount > 0 ? (((tipoData.find(t => t.tipo === 'NC')?.quantidade || 0) / totalCount) * 100).toFixed(1) : 0}%
                    </td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-500"></span> AC - Ação Corretiva
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-slate-700 dark:text-slate-300">
                      {tipoData.find(t => t.tipo === 'AC')?.quantidade || 0}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-500 font-medium">
                      {totalCount > 0 ? (((tipoData.find(t => t.tipo === 'AC')?.quantidade || 0) / totalCount) * 100).toFixed(1) : 0}%
                    </td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-blue-500"></span> OM - Oportunidade Melhoria
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-slate-700 dark:text-slate-300">
                      {tipoData.find(t => t.tipo === 'OM')?.quantidade || 0}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-500 font-medium">
                      {totalCount > 0 ? (((tipoData.find(t => t.tipo === 'OM')?.quantidade || 0) / totalCount) * 100).toFixed(1) : 0}%
                    </td>
                  </tr>
                </tbody>
                <tfoot className="bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 font-black">
                  <tr>
                    <td className="px-4 py-2.5 text-slate-900 dark:text-slate-100">Total Consolidado</td>
                    <td className="px-4 py-2.5 text-right text-slate-900 dark:text-slate-100">{totalCount}</td>
                    <td className="px-4 py-2.5 text-right text-slate-900 dark:text-slate-100">100%</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span>Base consolidada SGQ</span>
            {onNavigateToTab && (
              <button
                type="button"
                onClick={() => onNavigateToTab('03_Lista_Mestre')}
                className="text-teal-700 dark:text-teal-400 font-bold hover:underline cursor-pointer"
              >
                Ver Lista Mestre &rarr;
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Tendência Mensal de Abertura de Ocorrências (Line Chart) */}
      <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-2 mb-4">
          <div className="p-1.5 rounded-md bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300">
            <TrendingUp size={16} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Tendência Mensal de Abertura de Ocorrências
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Histórico consolidado dos últimos 12 meses
            </p>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={tendenciaData} margin={{ top: 20, right: 30, left: 10, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="mes" stroke="#94a3b8" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} stroke="#94a3b8" tick={{ fontSize: 11 }} />
              <Tooltip
                formatter={(val: any) => [`${val} ocorrências`, 'Aberturas']}
                contentStyle={{ backgroundColor: '#1e293b', color: '#fff', borderRadius: '8px', border: 'none' }}
              />
              <Line 
                type="monotone" 
                dataKey="quantidade" 
                stroke="#0f766e" 
                strokeWidth={2.5} 
                dot={{ r: 4, fill: '#0f766e', strokeWidth: 2, stroke: '#fff' }} 
                activeDot={{ r: 6, fill: '#d97706' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

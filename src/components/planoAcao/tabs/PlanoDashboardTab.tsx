import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Flame,
  Filter,
  BarChart3,
  PieChart as PieIcon,
  TrendingUp,
  ShieldAlert,
  ArrowRight,
  Sparkles,
  Layers,
  Users,
  Target,
  Plus
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import {
  ActionItem,
  PlanoSector,
  PlanoPriority,
  PlanoStatus,
  PlanoFilterState,
  SectorSummary,
  ResponsavelSummary,
  PrioritySummary,
  PlanoCadastrosConfig
} from '../types';
import { SECTORS, CATEGORIES, PRIORITIES, STATUSES } from '../mockData';
import { calculateActionStats } from '../utils';

interface Props {
  actions: ActionItem[];
  cadastrosConfig?: PlanoCadastrosConfig;
  onOpenActionTable: () => void;
  onNewAction: () => void;
}

const PRIORITY_COLORS: Record<string, string> = {
  Crítica: '#ef4444', // Red
  Alta: '#f97316',    // Orange
  Média: '#eab308',   // Yellow / Amber
  Baixa: '#22c55e'    // Green
};

const STATUS_COLORS: Record<string, string> = {
  'Concluído': '#10b981',
  'Em Andamento': '#3b82f6',
  'Atrasado': '#ef4444',
  'Não Iniciado': '#94a3b8'
};

export const PlanoDashboardTab: React.FC<Props> = ({
  actions,
  cadastrosConfig,
  onOpenActionTable,
  onNewAction
}) => {
  const activeSectors = cadastrosConfig?.setores || SECTORS;
  const activeCategories = cadastrosConfig?.categorias || CATEGORIES;
  const activePriorities = cadastrosConfig?.prioridades || PRIORITIES;
  const activeStatuses = cadastrosConfig?.status || STATUSES;
  // Global Filters inside Dashboard
  const [filters, setFilters] = useState<PlanoFilterState>({
    setor: 'TODOS',
    categoria: 'TODOS',
    prioridade: 'TODOS',
    status: 'TODOS',
    responsavel: 'TODOS',
    termoBusca: ''
  });

  // Filtered Actions
  const filteredActions = useMemo(() => {
    return actions.filter(item => {
      if (filters.setor !== 'TODOS' && item.setor !== filters.setor) return false;
      if (filters.categoria !== 'TODOS' && item.categoria !== filters.categoria) return false;
      if (filters.prioridade !== 'TODOS' && item.prioridade !== filters.prioridade) return false;
      if (filters.status !== 'TODOS' && item.status !== filters.status) return false;
      if (filters.responsavel !== 'TODOS' && item.responsavel !== filters.responsavel) return false;
      if (filters.termoBusca.trim()) {
        const query = filters.termoBusca.toLowerCase();
        const matchP = item.pendencia.toLowerCase().includes(query);
        const matchA = item.descAcao.toLowerCase().includes(query);
        const matchR = item.responsavel.toLowerCase().includes(query);
        if (!matchP && !matchA && !matchR) return false;
      }
      return true;
    });
  }, [actions, filters]);

  // KPIs
  const total = filteredActions.length;
  const concluidos = filteredActions.filter(a => a.status === 'Concluído').length;
  const emAndamento = filteredActions.filter(a => a.status === 'Em Andamento').length;
  const atrasados = filteredActions.filter(a => {
    if (a.status === 'Atrasado') return true;
    if (a.status !== 'Concluído') {
      const stats = calculateActionStats(a);
      return stats.isAtrasado;
    }
    return false;
  }).length;
  const naoIniciados = filteredActions.filter(a => a.status === 'Não Iniciado').length;
  const criticos = filteredActions.filter(a => a.prioridade === 'Crítica').length;

  const pctConcluido = total > 0 ? (concluidos / total) * 100 : 0;
  const pctEmAndamento = total > 0 ? (emAndamento / total) * 100 : 0;
  const pctAtrasado = total > 0 ? (atrasados / total) * 100 : 0;

  // Sector Breakdown Table
  const sectorData: SectorSummary[] = useMemo(() => {
    return activeSectors.map(sec => {
      const secActions = filteredActions.filter(a => a.setor === sec);
      const secTotal = secActions.length;
      const secConcluido = secActions.filter(a => a.status === 'Concluído').length;
      const secEmAndamento = secActions.filter(a => a.status === 'Em Andamento').length;
      const secAtrasado = secActions.filter(a => {
        if (a.status === 'Atrasado') return true;
        if (a.status !== 'Concluído') {
          return calculateActionStats(a).isAtrasado;
        }
        return false;
      }).length;
      const secNaoIniciado = secActions.filter(a => a.status === 'Não Iniciado').length;
      const secPct = secTotal > 0 ? (secConcluido / secTotal) * 100 : 0;

      return {
        setor: sec,
        total: secTotal,
        concluido: secConcluido,
        emAndamento: secEmAndamento,
        atrasado: secAtrasado,
        naoIniciado: secNaoIniciado,
        percentConcluido: secPct
      };
    });
  }, [activeSectors, filteredActions]);

  // Responsavel Breakdown Table
  const responsaveisData: ResponsavelSummary[] = useMemo(() => {
    const map = new Map<string, { total: number; concluido: number; emAndamento: number; atrasado: number }>();

    filteredActions.forEach(a => {
      const resp = a.responsavel || 'Não Definido';
      const curr = map.get(resp) || { total: 0, concluido: 0, emAndamento: 0, atrasado: 0 };
      curr.total++;
      if (a.status === 'Concluído') curr.concluido++;
      else if (a.status === 'Em Andamento') curr.emAndamento++;
      
      const stats = calculateActionStats(a);
      if (stats.isAtrasado) curr.atrasado++;

      map.set(resp, curr);
    });

    const list: ResponsavelSummary[] = [];
    map.forEach((val, key) => {
      list.push({
        responsavel: key,
        total: val.total,
        concluido: val.concluido,
        emAndamento: val.emAndamento,
        atrasado: val.atrasado,
        percentConcluido: val.total > 0 ? (val.concluido / val.total) * 100 : 0
      });
    });

    return list.sort((a, b) => b.total - a.total);
  }, [filteredActions]);

  // Priority Distribution
  const priorityData: PrioritySummary[] = useMemo(() => {
    return activePriorities.map(p => {
      const count = filteredActions.filter(a => a.prioridade === p).length;
      return {
        prioridade: p,
        total: count,
        percentual: total > 0 ? (count / total) * 100 : 0,
        color: PRIORITY_COLORS[p] || '#6366f1'
      };
    });
  }, [activePriorities, filteredActions, total]);

  // Chart 1: BarClustered Data (Active Sectors only for clean visual)
  const chartBarData = useMemo(() => {
    return sectorData
      .filter(s => s.total > 0)
      .map(s => ({
        setor: s.setor,
        Concluído: s.concluido,
        'Em Andamento': s.emAndamento,
        Atrasado: s.atrasado,
        total: s.total
      }));
  }, [sectorData]);

  // Chart 2: Priority Pie Chart
  const chartPriorityPie = useMemo(() => {
    return priorityData.map(p => ({
      name: p.prioridade,
      value: p.total,
      color: p.color
    }));
  }, [priorityData]);

  // Chart 3: Status Pie Chart
  const chartStatusPie = useMemo(() => {
    return [
      { name: 'Concluído', value: concluidos, color: '#10b981' },
      { name: 'Em Andamento', value: emAndamento, color: '#3b82f6' },
      { name: 'Atrasado', value: atrasados, color: '#ef4444' },
      { name: 'Não Iniciado', value: naoIniciados, color: '#94a3b8' }
    ].filter(i => i.value > 0);
  }, [concluidos, emAndamento, atrasados, naoIniciados]);

  // Critical/Upcoming Actions
  const criticalActions = useMemo(() => {
    return filteredActions.filter(a => a.prioridade === 'Crítica' || a.status === 'Atrasado');
  }, [filteredActions]);

  return (
    <div className="space-y-6">
      {/* Top Banner / Filter Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-indigo-600" />
                Dashboard Executivo — Plano de Ação & Melhoria Contínua (5W2H)
              </h2>
              <span className="bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 text-xs px-2.5 py-0.5 rounded-full font-semibold border border-indigo-200 dark:border-indigo-800">
                Kaizen Tracker
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Acompanhamento de pendências operacionais, prioridades, prazos de entrega e taxa de resolução por setor.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onNewAction}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Nova Ação
            </button>
            <button
              onClick={onOpenActionTable}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <Layers className="w-4 h-4" />
              Ver Apontamento
            </button>
          </div>
        </div>

        {/* Global Filter Bar */}
        <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Setor */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
              Setor
            </label>
            <select
              value={filters.setor}
              onChange={(e) => setFilters(prev => ({ ...prev, setor: e.target.value }))}
              className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-800 dark:text-slate-200"
            >
              <option value="TODOS">Todos os Setores ({activeSectors.length})</option>
              {activeSectors.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Prioridade */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
              Prioridade
            </label>
            <select
              value={filters.prioridade}
              onChange={(e) => setFilters(prev => ({ ...prev, prioridade: e.target.value }))}
              className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-800 dark:text-slate-200"
            >
              <option value="TODOS">Todas as Prioridades</option>
              {activePriorities.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          {/* Status */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
              Status
            </label>
            <select
              value={filters.status}
              onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
              className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-800 dark:text-slate-200"
            >
              <option value="TODOS">Todos os Status</option>
              {activeStatuses.map(st => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          {/* Categoria */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
              Categoria
            </label>
            <select
              value={filters.categoria}
              onChange={(e) => setFilters(prev => ({ ...prev, categoria: e.target.value }))}
              className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-800 dark:text-slate-200"
            >
              <option value="TODOS">Todas as Categorias ({activeCategories.length})</option>
              {activeCategories.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* Limpar */}
          <div className="flex items-end">
            <button
              onClick={() => setFilters({
                setor: 'TODOS',
                categoria: 'TODOS',
                prioridade: 'TODOS',
                status: 'TODOS',
                responsavel: 'TODOS',
                termoBusca: ''
              })}
              className="w-full py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-lg transition-colors"
            >
              Limpar Filtros
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {/* Total */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] uppercase font-bold tracking-wider">Total de Pendências</span>
            <Target className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {total}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1 font-medium">
            <span>Base ativa</span>
          </div>
        </div>

        {/* Concluído */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] uppercase font-bold tracking-wider">Concluído</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
            {concluidos}
          </div>
          <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1 font-bold">
            {pctConcluido.toFixed(1)}% do total
          </div>
        </div>

        {/* Em Andamento */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] uppercase font-bold tracking-wider">Em Andamento</span>
            <Clock className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-black text-blue-600 dark:text-blue-400">
            {emAndamento}
          </div>
          <div className="text-[11px] text-blue-700 dark:text-blue-400 mt-1 font-bold">
            {pctEmAndamento.toFixed(1)}% em execução
          </div>
        </div>

        {/* Atrasado */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] uppercase font-bold tracking-wider">Atrasado</span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <div className={`text-2xl font-black ${atrasados > 0 ? 'text-rose-600' : 'text-slate-800 dark:text-slate-200'}`}>
            {atrasados}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 font-medium">
            {atrasados > 0 ? `${pctAtrasado.toFixed(1)}% com prazo vencido` : '0% sem atrasos'}
          </div>
        </div>

        {/* Não Iniciado */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] uppercase font-bold tracking-wider">Não Iniciado</span>
            <Layers className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-black text-slate-700 dark:text-slate-300">
            {naoIniciados}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 font-medium">
            Aguardando abertura
          </div>
        </div>

        {/* Críticas */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] uppercase font-bold tracking-wider">Críticas</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400">
            {criticos}
          </div>
          <div className="text-[11px] text-amber-700 dark:text-amber-300 mt-1 font-bold">
            Prioridade máxima
          </div>
        </div>
      </div>

      {/* 2 Native Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: BarClustered (Status por Setor) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-indigo-600" />
                Pendências por Setor (Concluído x Em Andamento)
              </h3>
              <p className="text-[11px] text-slate-400">Distribuição comparativa de status nos setores ativos</p>
            </div>
            <span className="text-xs font-mono font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
              BarClustered
            </span>
          </div>

          <div className="h-64 w-full">
            {chartBarData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartBarData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                  <XAxis dataKey="setor" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#f8fafc'
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Bar dataKey="Concluído" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Em Andamento" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Atrasado" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Nenhum dado filtrado para exibição do gráfico
              </div>
            )}
          </div>
        </div>

        {/* Chart 2: Priority Pie & Status Breakdown */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <PieIcon className="w-4 h-4 text-amber-500" />
                Distribuição por Prioridade (Kaizen Matrix)
              </h3>
              <p className="text-[11px] text-slate-400">Percentual de criticidade e esforço</p>
            </div>
            <span className="text-xs font-mono font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
              PieChart
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartPriorityPie}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {chartPriorityPie.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number, name: string) => [`${value} itens (${((value / total) * 100 || 0).toFixed(1)}%)`, name]}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#f8fafc'
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2 text-xs">
              {priorityData.map(p => (
                <div key={p.prioridade} className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full flex-shrink-0"
                      style={{ backgroundColor: p.color }}
                    />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{p.prioridade}</span>
                  </div>
                  <div className="text-right font-mono">
                    <span className="font-bold text-slate-900 dark:text-white mr-2">{p.total}</span>
                    <span className="text-[11px] text-slate-500">({p.percentual.toFixed(1)}%)</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Analytical Tables Grid: Setor vs Responsável */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Table 1: Pendências por Setor (14 Setores) */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-600" />
                Matriz de Pendências por Setor (14 Setores da Planta)
              </h3>
              <p className="text-[11px] text-slate-400">Total, Concluído, Em Andamento e % de Resolução</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="py-2.5 px-3">Setor</th>
                  <th className="py-2.5 px-3 text-center">Total</th>
                  <th className="py-2.5 px-3 text-center">Concluído</th>
                  <th className="py-2.5 px-3 text-center">Andamento</th>
                  <th className="py-2.5 px-3 text-center">Atrasado</th>
                  <th className="py-2.5 px-4 text-right">% Conclusão</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {sectorData.map(sec => {
                  const isActive = sec.total > 0;
                  return (
                    <tr
                      key={sec.setor}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                        isActive ? 'font-medium' : 'opacity-60 text-slate-400'
                      }`}
                    >
                      <td className="py-2 px-3 flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-indigo-500' : 'bg-slate-300'}`} />
                        <span className="font-semibold text-slate-900 dark:text-white">{sec.setor}</span>
                      </td>
                      <td className="py-2 px-3 text-center font-bold">{sec.total}</td>
                      <td className="py-2 px-3 text-center text-emerald-600 dark:text-emerald-400 font-semibold">{sec.concluido}</td>
                      <td className="py-2 px-3 text-center text-blue-600 dark:text-blue-400">{sec.emAndamento}</td>
                      <td className="py-2 px-3 text-center text-rose-600 font-semibold">{sec.atrasado}</td>
                      <td className="py-2 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 bg-slate-200 dark:bg-slate-700 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-emerald-500 h-1.5 rounded-full"
                              style={{ width: `${sec.percentConcluido}%` }}
                            />
                          </div>
                          <span className="font-mono font-bold text-[11px] w-10 text-right">
                            {sec.percentConcluido.toFixed(0)}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Table 2: Pendências por Responsável */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-600" />
                Pendências por Responsável
              </h3>
              <p className="text-[11px] text-slate-400">Detalhamento individual e duplas</p>
            </div>
            <span className="text-xs text-slate-500 font-medium">{responsaveisData.length} atribuições</span>
          </div>

          <div className="overflow-x-auto max-h-[460px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold uppercase tracking-wider text-[10px] sticky top-0">
                <tr>
                  <th className="py-2.5 px-3">Colaborador / Dupla</th>
                  <th className="py-2.5 px-2 text-center">Tot</th>
                  <th className="py-2.5 px-2 text-center text-emerald-600">Conc</th>
                  <th className="py-2.5 px-2 text-center text-blue-600">And</th>
                  <th className="py-2.5 px-3 text-right">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {responsaveisData.map(r => (
                  <tr key={r.responsavel} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white truncate max-w-[140px]">
                      {r.responsavel}
                    </td>
                    <td className="py-2 px-2 text-center font-bold">{r.total}</td>
                    <td className="py-2 px-2 text-center font-semibold text-emerald-600 dark:text-emerald-400">{r.concluido}</td>
                    <td className="py-2 px-2 text-center text-blue-600 dark:text-blue-400">{r.emAndamento}</td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-[11px]">
                      {r.percentConcluido.toFixed(0)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Cronograma Gantt & Linha do Tempo das Ações 5W2H */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-600" />
              Cronograma Gantt & Linha do Tempo de Execução (5W2H)
            </h3>
            <p className="text-[11px] text-slate-400">
              Acompanhamento temporal dos prazos de entrega, marcos de conclusão e status por responsável
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
              {filteredActions.length} Ações no Cronograma
            </span>
          </div>
        </div>

        {/* Gantt Bars List */}
        <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
          {filteredActions.slice(0, 10).map((action) => {
            const stats = calculateActionStats(action);
            const isCompleted = action.status === 'Concluído';
            const isOverdue = stats.isAtrasado;
            
            return (
              <div
                key={action.id}
                className="p-3 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:bg-white dark:hover:bg-slate-800 transition-all space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      #{action.id}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white max-w-md truncate">
                      {action.pendencia}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded font-medium bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                      {action.setor}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 font-mono text-[11px]">
                    <span className="text-slate-500">Resp: <strong>{action.responsavel}</strong></span>
                    <span className="text-slate-400">{action.dataInicio} ➔ <strong>{action.prazo}</strong></span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        isCompleted
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : isOverdue
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                      }`}
                    >
                      {action.status}
                    </span>
                  </div>
                </div>

                {/* Progress Timeline Bar */}
                <div className="w-full bg-slate-200 dark:bg-slate-700/80 rounded-full h-2 overflow-hidden relative">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isCompleted
                        ? 'bg-emerald-500 w-full'
                        : isOverdue
                        ? 'bg-rose-500 w-4/5'
                        : 'bg-indigo-500 w-1/2'
                    }`}
                  />
                </div>

                {/* 5W2H details preview if present */}
                <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                  <span>Como (Ação): {action.descAcao}</span>
                  {action.quantoCusta !== undefined && action.quantoCusta > 0 && (
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                      Orçamento: R$ {action.quantoCusta.toLocaleString('pt-BR')}
                    </span>
                  )}
                  {action.validacaoEficacia && (
                    <span className={`font-semibold ${action.validacaoEficacia.eficaz ? 'text-emerald-600' : 'text-amber-600'}`}>
                      Eficácia: {action.validacaoEficacia.eficaz ? '✓ Eficaz' : '⚠ Em Verificação'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Critical Actions Callout Section */}
      {criticalActions.length > 0 && (
        <div className="bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-600" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Ações com Prioridade Crítica em Acompanhamento ({criticalActions.length})
              </h3>
            </div>
            <button
              onClick={onOpenActionTable}
              className="text-xs text-amber-700 dark:text-amber-300 hover:underline font-bold flex items-center gap-1"
            >
              Abrir todas no Apontamento
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {criticalActions.slice(0, 3).map(action => (
              <div
                key={action.id}
                className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/80 rounded-lg p-3 text-xs space-y-1.5 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-amber-700 dark:text-amber-400">
                    Ação #{action.id} • {action.setor}
                  </span>
                  <span className="bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 font-bold px-1.5 py-0.5 rounded text-[10px]">
                    {action.prioridade}
                  </span>
                </div>
                <p className="font-semibold text-slate-800 dark:text-slate-200 line-clamp-2">
                  {action.pendencia}
                </p>
                <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800">
                  <span>Resp: <strong>{action.responsavel}</strong></span>
                  <span>Prazo: {action.prazo}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

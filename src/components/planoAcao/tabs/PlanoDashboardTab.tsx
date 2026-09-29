import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Flame,
  Filter,
  PieChart as PieIcon,
  TrendingUp,
  Users,
  Target,
  BarChart3,
  Layers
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
      { name: 'Atrasado', value: atrasados, color: '#f97316' },
      { name: 'Não Iniciado', value: naoIniciados, color: '#64748b' }
    ].filter(i => i.value > 0);
  }, [concluidos, emAndamento, atrasados, naoIniciados]);



  return (
    <div className="space-y-6">
      {/* Barra Sutil de Filtros */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Busca Sutil */}
          <div className="relative min-w-[200px] flex-1">
            <input
              type="text"
              value={filters.termoBusca}
              onChange={(e) => setFilters(prev => ({ ...prev, termoBusca: e.target.value }))}
              placeholder="Buscar ação, pendência, responsável..."
              className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          {/* Setor */}
          <div className="min-w-[140px]">
            <select
              value={filters.setor}
              onChange={(e) => setFilters(prev => ({ ...prev, setor: e.target.value }))}
              className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-slate-200 cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="TODOS">Todos os Setores</option>
              {activeSectors.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Prioridade */}
          <div className="min-w-[140px]">
            <select
              value={filters.prioridade}
              onChange={(e) => setFilters(prev => ({ ...prev, prioridade: e.target.value }))}
              className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-slate-200 cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="TODOS">Todas as Prioridades</option>
              {activePriorities.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          {/* Status */}
          <div className="min-w-[130px]">
            <select
              value={filters.status}
              onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
              className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-slate-200 cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="TODOS">Todos os Status</option>
              {activeStatuses.map(st => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          {/* Categoria */}
          <div className="min-w-[140px]">
            <select
              value={filters.categoria}
              onChange={(e) => setFilters(prev => ({ ...prev, categoria: e.target.value }))}
              className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-slate-200 cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="TODOS">Todas as Categorias</option>
              {activeCategories.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* Limpar (se algum ativo) */}
          {(filters.setor !== 'TODOS' || filters.prioridade !== 'TODOS' || filters.status !== 'TODOS' || filters.categoria !== 'TODOS' || filters.termoBusca) && (
            <button
              onClick={() => setFilters({
                setor: 'TODOS',
                categoria: 'TODOS',
                prioridade: 'TODOS',
                status: 'TODOS',
                responsavel: 'TODOS',
                termoBusca: ''
              })}
              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Limpar
            </button>
          )}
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

        {/* Concluído (Verde Sólido) */}
        <div className="bg-emerald-600 dark:bg-emerald-600 border border-emerald-700 rounded-xl p-4 shadow-sm text-white">
          <div className="flex items-center justify-between text-emerald-100 mb-1">
            <span className="text-[11px] uppercase font-bold tracking-wider text-emerald-100">Concluído</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-200" />
          </div>
          <div className="text-2xl font-black text-white">
            {concluidos}
          </div>
          <div className="text-[11px] text-emerald-100 mt-1 font-bold">
            {pctConcluido.toFixed(1)}% do total
          </div>
        </div>

        {/* Em Andamento (Azul Sólido) */}
        <div className="bg-blue-600 dark:bg-blue-600 border border-blue-700 rounded-xl p-4 shadow-sm text-white">
          <div className="flex items-center justify-between text-blue-100 mb-1">
            <span className="text-[11px] uppercase font-bold tracking-wider text-blue-100">Em Andamento</span>
            <Clock className="w-4 h-4 text-blue-200" />
          </div>
          <div className="text-2xl font-black text-white">
            {emAndamento}
          </div>
          <div className="text-[11px] text-blue-100 mt-1 font-bold">
            {pctEmAndamento.toFixed(1)}% em execução
          </div>
        </div>

        {/* Atrasado (Laranja Sólido de Atenção) */}
        <div className="bg-orange-500 dark:bg-orange-600 border border-orange-600 rounded-xl p-4 shadow-sm text-white">
          <div className="flex items-center justify-between text-orange-100 mb-1">
            <span className="text-[11px] uppercase font-bold tracking-wider text-orange-100">Atrasado</span>
            <AlertTriangle className="w-4 h-4 text-orange-200" />
          </div>
          <div className="text-2xl font-black text-white">
            {atrasados}
          </div>
          <div className="text-[11px] text-orange-100 mt-1 font-bold">
            {atrasados > 0 ? `${pctAtrasado.toFixed(1)}% com prazo vencido` : '0% sem atrasos'}
          </div>
        </div>

        {/* Não Iniciado (Cinza Sólido) */}
        <div className="bg-slate-600 dark:bg-slate-700 border border-slate-700 rounded-xl p-4 shadow-sm text-white">
          <div className="flex items-center justify-between text-slate-200 mb-1">
            <span className="text-[11px] uppercase font-bold tracking-wider text-slate-200">Não Iniciado</span>
            <Layers className="w-4 h-4 text-slate-300" />
          </div>
          <div className="text-2xl font-black text-white">
            {naoIniciados}
          </div>
          <div className="text-[11px] text-slate-200 mt-1 font-medium">
            Aguardando abertura
          </div>
        </div>

        {/* Críticas (Vermelho Sólido Mantido) */}
        <div className="bg-red-600 dark:bg-red-600 border border-red-700 rounded-xl p-4 shadow-md shadow-red-600/20 text-white">
          <div className="flex items-center justify-between text-red-100 mb-1">
            <span className="text-[11px] uppercase font-black tracking-wider text-white">Críticas</span>
            <Flame className="w-4 h-4 text-white" />
          </div>
          <div className="text-2xl font-black text-white">
            {criticos}
          </div>
          <div className="text-[11px] text-red-100 mt-1 font-bold">
            Prioridade máxima
          </div>
        </div>
      </div>

      {/* 2 Native Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Status por Setor */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-center text-center mb-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center justify-center gap-2 text-center">
              <BarChart3 className="w-4 h-4 text-indigo-600" />
              Pendências por Setor (Concluído x Em Andamento)
            </h3>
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
                  <Bar dataKey="Atrasado" fill="#f97316" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Nenhum dado filtrado para exibição do gráfico
              </div>
            )}
          </div>
        </div>

        {/* Chart 2: Priority Pie */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-center text-center mb-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center justify-center gap-2 text-center">
              <PieIcon className="w-4 h-4 text-amber-500" />
              Distribuição por Prioridade
            </h3>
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

      {/* Analytical Tables Grid: Setor vs Responsável (Divisão Igual 50% / 50%) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Table 1: Matriz de Pendências por Setor */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600" />
              Matriz de Pendências por Setor
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="py-2.5 px-3">Setor</th>
                  <th className="py-2.5 px-3 text-center">Total</th>
                  <th className="py-2.5 px-3 text-center">Concluído</th>
                  <th className="py-2.5 px-3 text-center">Em Andamento</th>
                  <th className="py-2.5 px-3 text-center">Atrasado</th>
                  <th className="py-2.5 px-3 text-center">% Conclusão</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300 font-normal">
                {sectorData.map(sec => {
                  const isActive = sec.total > 0;
                  return (
                    <tr
                      key={sec.setor}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                        isActive ? 'font-medium' : 'opacity-60 text-slate-400'
                      }`}
                    >
                      <td className="py-2.5 px-3 flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-indigo-500' : 'bg-slate-300'}`} />
                        <span className="font-semibold text-slate-900 dark:text-white">{sec.setor}</span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-slate-800 dark:text-slate-100">{sec.total}</td>
                      <td className="py-2.5 px-3 text-center text-emerald-600 dark:text-emerald-400 font-semibold">{sec.concluido}</td>
                      <td className="py-2.5 px-3 text-center text-blue-600 dark:text-blue-400">{sec.emAndamento}</td>
                      <td className="py-2.5 px-3 text-center text-orange-600 dark:text-orange-400 font-semibold">{sec.atrasado}</td>
                      <td className="py-2.5 px-3 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-16 bg-slate-200 dark:bg-slate-700 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-emerald-500 h-1.5 rounded-full"
                              style={{ width: `${sec.percentConcluido}%` }}
                            />
                          </div>
                          <span className="font-mono font-bold text-[11px] w-8 text-right">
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
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" />
              Pendências por Responsável
            </h3>
            <span className="text-xs text-slate-500 font-medium">{responsaveisData.length} atribuições</span>
          </div>

          <div className="overflow-x-auto max-h-[460px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold uppercase tracking-wider text-[10px] sticky top-0 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="py-2.5 px-3">Colaborador / Dupla</th>
                  <th className="py-2.5 px-3 text-center">Total</th>
                  <th className="py-2.5 px-3 text-center">Concluído</th>
                  <th className="py-2.5 px-3 text-center">Em Andamento</th>
                  <th className="py-2.5 px-3 text-center">% Conclusão</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300 font-normal">
                {responsaveisData.map(r => (
                  <tr key={r.responsavel} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white truncate max-w-[160px]">
                      {r.responsavel}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-slate-800 dark:text-slate-100">{r.total}</td>
                    <td className="py-2.5 px-3 text-center font-semibold text-emerald-600 dark:text-emerald-400">{r.concluido}</td>
                    <td className="py-2.5 px-3 text-center text-blue-600 dark:text-blue-400">{r.emAndamento}</td>
                    <td className="py-2.5 px-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <div className="w-16 bg-slate-200 dark:bg-slate-700 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="bg-emerald-500 h-1.5 rounded-full"
                            style={{ width: `${r.percentConcluido}%` }}
                          />
                        </div>
                        <span className="font-mono font-bold text-[11px] w-8 text-right">
                          {r.percentConcluido.toFixed(0)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

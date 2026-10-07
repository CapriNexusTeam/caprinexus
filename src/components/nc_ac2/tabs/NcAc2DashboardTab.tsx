import React, { useMemo } from 'react';
import { NcAc2Record } from '../../../types/ncAc2Types';
import { 
  ShieldAlert, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  TrendingUp, 
  Target, 
  Building2, 
  Flame,
  ArrowRight,
  Sparkles
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  PieChart, 
  Pie, 
  Cell, 
  CartesianGrid 
} from 'recharts';

interface NcAc2DashboardTabProps {
  records: NcAc2Record[];
  onSelectRecord: (recordId: string, targetTab?: string) => void;
  onNavigateTab: (tab: any) => void;
}

const COLORS_SEVERIDADE: Record<string, string> = {
  'Crítica': '#ef4444',
  'Alta': '#f97316',
  'Média': '#f59e0b',
  'Baixa': '#10b981'
};

const COLORS_STATUS_5W2H: Record<string, string> = {
  'Concluído': '#10b981',
  'Em Andamento': '#3b82f6',
  'Atrasado': '#ef4444',
  'Não Iniciado': '#94a3b8'
};

export const NcAc2DashboardTab: React.FC<NcAc2DashboardTabProps> = ({
  records,
  onSelectRecord,
  onNavigateTab
}) => {
  // Métricas Consolidadas
  const totalRecords = records.length;
  const abertas = records.filter(r => r.statusGeral !== 'Concluído' && r.statusGeral !== 'Cancelado').length;
  const concluidas = records.filter(r => r.statusGeral === 'Concluído').length;

  // Planos 5W2H em todos os desvios
  const all5W2H = useMemo(() => {
    return records.flatMap(r => r.planos5W2H.map(p => ({ ...p, parentNum: r.numRegistro, parentId: r.id })));
  }, [records]);

  const totalAcoes = all5W2H.length;
  const acoesConcluidas = all5W2H.filter(a => a.status === 'Concluído').length;
  const acoesEmAndamento = all5W2H.filter(a => a.status === 'Em Andamento').length;
  const acoesAtrasadas = all5W2H.filter(a => a.status === 'Atrasado').length;

  const taxaConclusaoAcoes = totalAcoes > 0 ? Math.round((acoesConcluidas / totalAcoes) * 100) : 0;

  // RPN Máximo do FMEA
  const maxRpn = useMemo(() => {
    let max = 0;
    records.forEach(r => {
      r.fmea.forEach(f => {
        if (f.rpn > max) max = f.rpn;
      });
    });
    return max;
  }, [records]);

  // Eficácia Validada
  const totalValidadas = records.filter(r => r.eficacia.status === 'Eficaz' || r.eficacia.status === 'Ineficaz').length;
  const totalEficazes = records.filter(r => r.eficacia.status === 'Eficaz').length;
  const taxaEficacia = totalValidadas > 0 ? Math.round((totalEficazes / totalValidadas) * 100) : 100;

  // Dados por Departamento
  const dataDepto = useMemo(() => {
    const map = new Map<string, number>();
    records.forEach(r => {
      const dep = r.departamento || 'Não Informado';
      map.set(dep, (map.get(dep) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [records]);

  // Dados por Gravidade
  const dataGravidade = useMemo(() => {
    const map = new Map<string, number>();
    ['Crítica', 'Alta', 'Média', 'Baixa'].forEach(g => map.set(g, 0));
    records.forEach(r => {
      map.set(r.gravidade, (map.get(r.gravidade) || 0) + 1);
    });
    return Array.from(map.entries())
      .filter(([_, value]) => value > 0)
      .map(([name, value]) => ({ name, value }));
  }, [records]);

  // Dados de Status 5W2H
  const dataStatus5W2H = useMemo(() => {
    const map = new Map<string, number>();
    all5W2H.forEach(a => {
      map.set(a.status, (map.get(a.status) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [all5W2H]);

  return (
    <div className="space-y-6">
      {/* 1. CARDS DE KPIS EXECUTIVOS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total e Abertas */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-rose-500/10 rounded-bl-full pointer-events-none transition-transform group-hover:scale-110"></div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Não Conformidades
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
              <ShieldAlert size={18} />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900 dark:text-white">
              {totalRecords}
            </span>
            <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-900">
              {abertas} ativas
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            {concluidas} ocorrências encerradas com eficácia
          </p>
        </div>

        {/* Card 2: Ações 5W2H */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-sky-500/10 rounded-bl-full pointer-events-none transition-transform group-hover:scale-110"></div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Planos de Ação 5W2H
            </span>
            <div className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-500 flex items-center justify-center">
              <Target size={18} />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900 dark:text-white">
              {totalAcoes}
            </span>
            <span className="text-xs font-semibold text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50 px-2 py-0.5 rounded-md border border-sky-200 dark:border-sky-900">
              {taxaConclusaoAcoes}% concluídas
            </span>
          </div>
          <div className="flex items-center gap-2 mt-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">{acoesConcluidas} ok</span>
            <span>•</span>
            <span className="text-blue-600 dark:text-blue-400 font-bold">{acoesEmAndamento} ativas</span>
            {acoesAtrasadas > 0 && (
              <>
                <span>•</span>
                <span className="text-rose-600 dark:text-rose-400 font-bold">{acoesAtrasadas} atrasadas</span>
              </>
            )}
          </div>
        </div>

        {/* Card 3: Criticidade FMEA */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/10 rounded-bl-full pointer-events-none transition-transform group-hover:scale-110"></div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              RPN Máximo FMEA
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <Flame size={18} />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className={`text-3xl font-black ${
              maxRpn >= 200 ? 'text-rose-600 dark:text-rose-400' : maxRpn >= 100 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
            }`}>
              {maxRpn}
            </span>
            <span className={`text-xs font-bold px-2 py-0.5 rounded-md border ${
              maxRpn >= 200 
                ? 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                : maxRpn >= 100
                ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
                : 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
            }`}>
              {maxRpn >= 200 ? 'Risco Crítico' : maxRpn >= 100 ? 'Risco Moderado' : 'Risco Controlado'}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Prioridade de Risco calculada (S × O × D)
          </p>
        </div>

        {/* Card 4: Eficácia das Ações */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-bl-full pointer-events-none transition-transform group-hover:scale-110"></div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Taxa de Eficácia
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900 dark:text-white">
              {taxaEficacia}%
            </span>
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-900">
              {totalEficazes} de {totalValidadas || 1}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Validação formal pós-implantação do 5W2H
          </p>
        </div>
      </div>

      {/* 2. GRÁFICOS VISUAIS ESTRATÉGICOS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Gráfico 1: Ocorrências por Departamento */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1 flex items-center gap-2">
            <Building2 size={16} className="text-indigo-500" />
            Distribuição de Não Conformidades por Departamento
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Volume total de desvios reportados por área operacional
          </p>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dataDepto} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis 
                  dataKey="name" 
                  tick={{ fontSize: 11 }} 
                  angle={-15} 
                  textAnchor="end" 
                  interval={0}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                />
                <Bar dataKey="count" name="Desvios" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Gráfico 2: Distribuição por Gravidade */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1 flex items-center gap-2">
            <AlertTriangle size={16} className="text-rose-500" />
            Classificação por Severidade / Gravidade
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Proporção de risco dos desvios identificados
          </p>

          <div className="h-64 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={dataGravidade}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={5}
                  dataKey="value"
                  label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                >
                  {dataGravidade.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS_SEVERIDADE[entry.name] || '#64748b'} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 3. LISTA RÁPIDA DE DESVIOS ATIVOS E AÇÕES 5W2H */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Sparkles size={16} className="text-amber-500" />
              Ocorrências Recentes e Ciclo de Tratamento
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Acesso rápido com 1 clique para navegar diretamente para o Ishikawa, FMEA ou Plano 5W2H
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('registro')}
            className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-sm cursor-pointer"
          >
            + Registrar Novo Desvio
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold bg-slate-50/50 dark:bg-slate-800/30">
                <th className="py-2.5 px-3">Registro</th>
                <th className="py-2.5 px-3">Data</th>
                <th className="py-2.5 px-3">Departamento</th>
                <th className="py-2.5 px-3">Gravidade</th>
                <th className="py-2.5 px-3">Causa Raiz (Ishikawa)</th>
                <th className="py-2.5 px-3 text-center">FMEA (Max RPN)</th>
                <th className="py-2.5 px-3 text-center">Planos 5W2H</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {records.map(rec => {
                const recMaxRpn = rec.fmea.reduce((max, f) => f.rpn > max ? f.rpn : max, 0);
                const qtdAcoes = rec.planos5W2H.length;
                const qtdConcluidas = rec.planos5W2H.filter(p => p.status === 'Concluído').length;

                return (
                  <tr 
                    key={rec.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-slate-100">
                      {rec.numRegistro}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {rec.dataAbertura.split('-').reverse().join('/')}
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-700 dark:text-slate-300">
                      {rec.departamento}
                    </td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        rec.gravidade === 'Crítica'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                          : rec.gravidade === 'Alta'
                          ? 'bg-orange-100 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300'
                          : rec.gravidade === 'Média'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                      }`}>
                        {rec.gravidade}
                      </span>
                    </td>
                    <td className="py-3 px-3 max-w-[240px] truncate text-slate-600 dark:text-slate-400" title={rec.ishikawa.causaRaizConclusiva || 'Pendente de análise'}>
                      {rec.ishikawa.causaRaizConclusiva ? (
                        <span className="text-slate-800 dark:text-slate-200 font-medium">
                          {rec.ishikawa.causaRaizConclusiva}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">Pendente de análise</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center">
                      {recMaxRpn > 0 ? (
                        <span className={`font-mono font-black text-xs px-2 py-0.5 rounded-md ${
                          recMaxRpn >= 200
                            ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                            : recMaxRpn >= 100
                            ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                            : 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                        }`}>
                          {recMaxRpn}
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span className="font-bold text-slate-700 dark:text-slate-300">
                        {qtdConcluidas}/{qtdAcoes}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        rec.statusGeral === 'Concluído'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}>
                        {rec.statusGeral}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectRecord(rec.id, 'plano5w2h')}
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-600 dark:text-indigo-400 font-bold transition flex items-center gap-1 ml-auto cursor-pointer"
                      >
                        Abrir 5W2H
                        <ArrowRight size={12} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

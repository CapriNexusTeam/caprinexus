import React, { useMemo } from 'react';
import { NuvemIdeiaItem } from '../../../types';
import { NuvemTab, normalizarStatusIdeia, STATUS_CONFIG } from '../types';
import { 
  Lightbulb, 
  CheckCircle2, 
  Clock, 
  XCircle, 
  TrendingUp, 
  Users, 
  ArrowRight,
  ShieldCheck,
  Building2,
  Sparkles,
  PieChart,
  BarChart3,
  SlidersHorizontal,
  Flame
} from 'lucide-react';

interface NuvemDashboardTabProps {
  ideias: NuvemIdeiaItem[];
  onNavigateTab: (tab: NuvemTab) => void;
  onOpenNovaModal?: () => void;
  onOpenIdeiaDetalhes?: (ideia: NuvemIdeiaItem) => void;
}

export const NuvemDashboardTab: React.FC<NuvemDashboardTabProps> = ({ 
  ideias, 
  onNavigateTab,
  onOpenNovaModal,
  onOpenIdeiaDetalhes
}) => {
  // Métricas principais normalizadas com dados reais
  const stats = useMemo(() => {
    const total = ideias.length;
    const novas = ideias.filter(i => normalizarStatusIdeia(i.status) === 'NOVA').length;
    const emAnalise = ideias.filter(i => normalizarStatusIdeia(i.status) === 'EM_ANALISE').length;
    const aprovadas = ideias.filter(i => normalizarStatusIdeia(i.status) === 'APROVADA').length;
    const emImplantacao = ideias.filter(i => normalizarStatusIdeia(i.status) === 'EM_IMPLANTACAO').length;
    const implementadas = ideias.filter(i => normalizarStatusIdeia(i.status) === 'IMPLEMENTADA').length;
    const naoAprovadas = ideias.filter(i => normalizarStatusIdeia(i.status) === 'NAO_APROVADA').length;
    const taxaImplementacao = total > 0 ? Math.round((implementadas / total) * 100) : 0;

    return { 
      total, 
      novas, 
      emAnalise, 
      aprovadas, 
      emImplantacao, 
      implementadas, 
      naoAprovadas, 
      taxaImplementacao 
    };
  }, [ideias]);

  // Contagem por Setor
  const setorDistribution = useMemo(() => {
    const map: Record<string, number> = {};
    ideias.forEach(i => {
      const s = i.setor || 'Geral';
      map[s] = (map[s] || 0) + 1;
    });
    return Object.entries(map).map(([setor, count]) => ({
      setor,
      count,
      pct: stats.total > 0 ? Math.round((count / stats.total) * 100) : 0
    })).sort((a, b) => b.count - a.count);
  }, [ideias, stats.total]);

  // Contagem por Benefício
  const beneficioDistribution = useMemo(() => {
    const map: Record<string, number> = {};
    ideias.forEach(i => {
      const b = i.beneficioEsperado || 'Outros';
      map[b] = (map[b] || 0) + 1;
    });
    return Object.entries(map).map(([beneficio, count]) => ({
      beneficio,
      count,
      pct: stats.total > 0 ? Math.round((count / stats.total) * 100) : 0
    })).sort((a, b) => b.count - a.count);
  }, [ideias, stats.total]);

  // Participação de Colaboradores (Dados Reais)
  const topColaboradores = useMemo(() => {
    const map: Record<string, { count: number; implementadas: number }> = {};
    ideias.forEach(i => {
      const nome = i.colaborador.split('(')[0].trim();
      if (!map[nome]) {
        map[nome] = { count: 0, implementadas: 0 };
      }
      map[nome].count += 1;
      if (normalizarStatusIdeia(i.status) === 'IMPLEMENTADA') {
        map[nome].implementadas += 1;
      }
    });

    return Object.entries(map)
      .map(([nome, dados]) => ({ nome, ...dados }))
      .sort((a, b) => b.implementadas !== a.implementadas ? b.implementadas - a.implementadas : b.count - a.count)
      .slice(0, 5);
  }, [ideias]);

  // Ideias Recentes Cadastradas
  const ideiasRecentes = useMemo(() => {
    return [...ideias]
      .sort((a, b) => b.data.localeCompare(a.data))
      .slice(0, 5);
  }, [ideias]);

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* 1. Indicadores Principais com Preenchimento Sólido Coerente e Alta Legibilidade */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
        
        {/* Total de Ideias */}
        <div 
          onClick={() => onNavigateTab('banco_ideias')}
          className="p-4 rounded-2xl bg-slate-900 text-white shadow-md shadow-slate-900/20 cursor-pointer hover:scale-[1.02] transition-all"
        >
          <div className="flex items-center justify-between text-slate-300 mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Total</span>
            <Lightbulb size={16} className="text-amber-400" />
          </div>
          <div className="text-2xl font-black">{stats.total}</div>
          <div className="text-[10px] text-slate-300 font-medium mt-0.5">Cadastradas</div>
        </div>

        {/* Novas */}
        <div 
          onClick={() => onNavigateTab('banco_ideias')}
          className="p-4 rounded-2xl bg-sky-600 text-white shadow-md shadow-sky-600/20 cursor-pointer hover:scale-[1.02] transition-all"
        >
          <div className="flex items-center justify-between text-sky-100 mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Novas</span>
            <Clock size={16} />
          </div>
          <div className="text-2xl font-black">{stats.novas}</div>
          <div className="text-[10px] text-sky-100 font-medium mt-0.5">Aguardando</div>
        </div>

        {/* Em Análise */}
        <div 
          onClick={() => onNavigateTab('banco_ideias')}
          className="p-4 rounded-2xl bg-amber-600 text-white shadow-md shadow-amber-600/20 cursor-pointer hover:scale-[1.02] transition-all"
        >
          <div className="flex items-center justify-between text-amber-100 mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Em Análise</span>
            <SlidersHorizontal size={16} />
          </div>
          <div className="text-2xl font-black">{stats.emAnalise}</div>
          <div className="text-[10px] text-amber-100 font-medium mt-0.5">Em Triagem</div>
        </div>

        {/* Aprovadas */}
        <div 
          onClick={() => onNavigateTab('banco_ideias')}
          className="p-4 rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-600/20 cursor-pointer hover:scale-[1.02] transition-all"
        >
          <div className="flex items-center justify-between text-indigo-100 mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Aprovadas</span>
            <CheckCircle2 size={16} />
          </div>
          <div className="text-2xl font-black">{stats.aprovadas}</div>
          <div className="text-[10px] text-indigo-100 font-medium mt-0.5">Planejadas</div>
        </div>

        {/* Em Implementação */}
        <div 
          onClick={() => onNavigateTab('banco_ideias')}
          className="p-4 rounded-2xl bg-blue-600 text-white shadow-md shadow-blue-600/20 cursor-pointer hover:scale-[1.02] transition-all"
        >
          <div className="flex items-center justify-between text-blue-100 mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Implantação</span>
            <TrendingUp size={16} />
          </div>
          <div className="text-2xl font-black">{stats.emImplantacao}</div>
          <div className="text-[10px] text-blue-100 font-medium mt-0.5">Em Execução</div>
        </div>

        {/* Implementadas */}
        <div 
          onClick={() => onNavigateTab('banco_ideias')}
          className="p-4 rounded-2xl bg-emerald-600 text-white shadow-md shadow-emerald-600/20 cursor-pointer hover:scale-[1.02] transition-all"
        >
          <div className="flex items-center justify-between text-emerald-100 mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Concluídas</span>
            <ShieldCheck size={16} />
          </div>
          <div className="text-2xl font-black">{stats.implementadas}</div>
          <div className="text-[10px] text-emerald-100 font-medium mt-0.5">{stats.taxaImplementacao}% do total</div>
        </div>

        {/* Não Aprovadas */}
        <div 
          onClick={() => onNavigateTab('banco_ideias')}
          className="p-4 rounded-2xl bg-rose-600 text-white shadow-md shadow-rose-600/20 cursor-pointer hover:scale-[1.02] transition-all"
        >
          <div className="flex items-center justify-between text-rose-100 mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Não Aprovadas</span>
            <XCircle size={16} />
          </div>
          <div className="text-2xl font-black">{stats.naoAprovadas}</div>
          <div className="text-[10px] text-rose-100 font-medium mt-0.5">Inviáveis</div>
        </div>

      </div>

      {/* 2. Distribuição por Setor & Benefício Esperado */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        
        {/* Ideias por Setor */}
        <div className="p-5 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
              <Building2 size={16} className="text-amber-500" />
              <span>Ideias por Setor</span>
            </h4>
            <span className="text-[11px] text-slate-400 font-semibold">{setorDistribution.length} setores ativos</span>
          </div>

          <div className="space-y-3">
            {setorDistribution.length === 0 ? (
              <p className="text-slate-400 text-xs italic py-4 text-center">Nenhuma ideia cadastrada ainda.</p>
            ) : (
              setorDistribution.map(({ setor, count, pct }) => (
                <div key={setor} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-700 dark:text-slate-300">{setor}</span>
                    <span className="text-slate-500 font-mono">{count} ({pct}%)</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div 
                      className="h-full bg-amber-500 rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(5, pct)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Ideias por Benefício Esperado */}
        <div className="p-5 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
              <Sparkles size={16} className="text-indigo-500" />
              <span>Ideias por Benefício Esperado</span>
            </h4>
            <span className="text-[11px] text-slate-400 font-semibold">{beneficioDistribution.length} categorias</span>
          </div>

          <div className="space-y-3">
            {beneficioDistribution.length === 0 ? (
              <p className="text-slate-400 text-xs italic py-4 text-center">Nenhuma ideia cadastrada ainda.</p>
            ) : (
              beneficioDistribution.map(({ beneficio, count, pct }) => (
                <div key={beneficio} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-700 dark:text-slate-300">{beneficio}</span>
                    <span className="text-slate-500 font-mono">{count} ({pct}%)</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div 
                      className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(5, pct)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

      {/* 3. Colaboradores Participantes & Ideias Recentes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        
        {/* Participação de Colaboradores */}
        <div className="p-5 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
              <Users size={16} className="text-amber-500" />
              <span>Colaboradores Participantes</span>
            </h4>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {topColaboradores.length === 0 ? (
              <p className="text-slate-400 text-xs italic py-4 text-center">Nenhum autor registrado ainda.</p>
            ) : (
              topColaboradores.map((colab, idx) => (
                <div key={colab.nome} className="py-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold text-[11px] flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">{colab.nome}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-slate-900 dark:text-slate-100">{colab.count} ideia(s)</span>
                    {colab.implementadas > 0 && (
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 block font-semibold">
                        {colab.implementadas} concluída(s)
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Ideias Recentes do Banco */}
        <div className="lg:col-span-2 p-5 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
              <Lightbulb size={16} className="text-amber-500" />
              <span>Últimas Ideias Registradas</span>
            </h4>
            <button
              type="button"
              onClick={() => onNavigateTab('banco_ideias')}
              className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Ver todas</span>
              <ArrowRight size={13} />
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {ideiasRecentes.length === 0 ? (
              <p className="text-slate-400 text-xs italic py-4 text-center">Nenhuma ideia no banco de dados.</p>
            ) : (
              ideiasRecentes.map(item => {
                const st = normalizarStatusIdeia(item.status);
                const cfg = STATUS_CONFIG[st] || STATUS_CONFIG.NOVA;
                return (
                  <div 
                    key={item.id}
                    onClick={() => {
                      if (onOpenIdeiaDetalhes) onOpenIdeiaDetalhes(item);
                    }}
                    className="py-3 flex items-start justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-xl px-2 transition-colors cursor-pointer"
                  >
                    <div className="space-y-0.5 flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                          {item.colaborador}
                        </span>
                        <span className="text-slate-400 text-[10px]">•</span>
                        <span className="text-amber-600 dark:text-amber-400 font-semibold text-[11px]">
                          {item.setor}
                        </span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 line-clamp-1 text-xs">
                        {item.ideia}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${cfg.badgeBg} ${cfg.badgeText} ${cfg.badgeBorder}`}>
                        {cfg.label}
                      </span>
                      <span className="block text-[10px] text-slate-400 mt-1">
                        {item.data.includes('-') ? item.data.split('-').reverse().join('/') : item.data}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>

    </div>
  );
};

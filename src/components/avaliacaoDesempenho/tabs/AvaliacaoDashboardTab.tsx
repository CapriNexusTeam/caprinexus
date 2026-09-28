import React, { useMemo } from 'react';
import { AvaliacaoDesempenhoItem, CargoOperacional } from '../../../types';
import { AvaliacaoTab, CLASSIFICACAO_CONFIG } from '../types';
import { 
  Award, 
  TrendingUp, 
  Users, 
  CheckCircle2, 
  Star, 
  Truck, 
  Warehouse, 
  Wrench, 
  ArrowRight,
  Sparkles,
  BarChart3,
  Flame
} from 'lucide-react';

interface AvaliacaoDashboardTabProps {
  avaliacoes: AvaliacaoDesempenhoItem[];
  onNavigateTab: (tab: AvaliacaoTab) => void;
  onViewFicha: (item: AvaliacaoDesempenhoItem) => void;
}

export const AvaliacaoDashboardTab: React.FC<AvaliacaoDashboardTabProps> = ({
  avaliacoes,
  onNavigateTab,
  onViewFicha
}) => {
  // Métricas Globais
  const stats = useMemo(() => {
    const total = avaliacoes.length;
    if (total === 0) {
      return {
        total: 0,
        mediaFinal: 0,
        mediaMetas: 0,
        mediaCompetencias: 0,
        supera: 0,
        atende: 0,
        parcial: 0,
        critico: 0
      };
    }

    const somaFinal = avaliacoes.reduce((acc, a) => acc + (a.notaFinal || 0), 0);
    const somaMetas = avaliacoes.reduce((acc, a) => acc + (a.notaMetas || 0), 0);
    const somaComp = avaliacoes.reduce((acc, a) => acc + (a.notaCompetencias || 0), 0);

    const supera = avaliacoes.filter(a => a.classificacao === 'Supera as Expectativas').length;
    const atende = avaliacoes.filter(a => a.classificacao === 'Atende Plenamente').length;
    const parcial = avaliacoes.filter(a => a.classificacao === 'Atende Parcialmente').length;
    const critico = avaliacoes.filter(a => a.classificacao === 'Abaixo do Esperado').length;

    return {
      total,
      mediaFinal: Math.round(somaFinal / total),
      mediaMetas: Math.round(somaMetas / total),
      mediaCompetencias: Math.round(somaComp / total),
      supera,
      atende,
      parcial,
      critico
    };
  }, [avaliacoes]);

  // Médias por Grupo / Cargo
  const mediasPorCargo = useMemo(() => {
    const grupos: { cargo: string; icon: any; color: string; list: AvaliacaoDesempenhoItem[] }[] = [
      { cargo: 'Empilhadeiristas', icon: Truck, color: 'text-amber-500', list: avaliacoes.filter(a => a.cargo === 'Empilhadeirista') },
      { cargo: 'Operadores & Conferentes', icon: Warehouse, color: 'text-emerald-500', list: avaliacoes.filter(a => a.cargo === 'Operador de Armazém' || a.cargo === 'Conferente') },
      { cargo: 'Manutenção (Mecânica/Elétrica)', icon: Wrench, color: 'text-indigo-500', list: avaliacoes.filter(a => a.cargo.includes('Manutenção')) },
    ];

    return grupos.map(g => {
      const count = g.list.length;
      const media = count > 0 ? Math.round(g.list.reduce((acc, a) => acc + a.notaFinal, 0) / count) : 0;
      const mediaMetas = count > 0 ? Math.round(g.list.reduce((acc, a) => acc + a.notaMetas, 0) / count) : 0;
      return {
        ...g,
        count,
        media,
        mediaMetas
      };
    });
  }, [avaliacoes]);

  // Ranking Top Destaques
  const topDestaques = useMemo(() => {
    return [...avaliacoes].sort((a, b) => b.notaFinal - a.notaFinal).slice(0, 5);
  }, [avaliacoes]);

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* 1. Indicadores Executivos Principais */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="p-5 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm relative overflow-hidden group hover:border-indigo-500/50 transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Média Geral de Desempenho
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <h3 className="text-3xl font-black text-slate-900 dark:text-slate-100">
                  {stats.mediaFinal}%
                </h3>
                <span className="text-xs font-bold text-indigo-500">Geral</span>
              </div>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-500/30 group-hover:scale-110 transition-transform">
              <Award size={24} />
            </div>
          </div>
          <div className="mt-3 text-xs text-slate-500">
            <span>Base consolidada de {stats.total} avaliação(ões)</span>
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm relative overflow-hidden group hover:border-emerald-500/50 transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Atingimento de Metas
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <h3 className="text-3xl font-black text-slate-900 dark:text-slate-100">
                  {stats.mediaMetas}%
                </h3>
                <span className="text-xs font-bold text-emerald-500">Operacional</span>
              </div>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/30 group-hover:scale-110 transition-transform">
              <TrendingUp size={24} />
            </div>
          </div>
          <div className="mt-3 text-xs text-slate-500">
            <span>Indicadores mensuráveis de chão de fábrica</span>
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm relative overflow-hidden group hover:border-blue-500/50 transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Competências & Zelo
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <h3 className="text-3xl font-black text-slate-900 dark:text-slate-100">
                  {stats.mediaCompetencias}%
                </h3>
                <span className="text-xs font-bold text-blue-500">Média</span>
              </div>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-blue-500/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-500/30 group-hover:scale-110 transition-transform">
              <Star size={24} />
            </div>
          </div>
          <div className="mt-3 text-xs text-slate-500">
            <span>Segurança, disciplina e postura operacional</span>
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm relative overflow-hidden group hover:border-amber-500/50 transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Supera Expectativas
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <h3 className="text-3xl font-black text-slate-900 dark:text-slate-100">
                  {stats.supera}
                </h3>
                <span className="text-xs font-bold text-amber-500">Destaques</span>
              </div>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/30 group-hover:scale-110 transition-transform">
              <Sparkles size={24} />
            </div>
          </div>
          <div className="mt-3 text-xs text-slate-500">
            <span>{stats.atende} colaboradores atendem plenamente</span>
          </div>
        </div>

      </div>

      {/* 2. Médias por Função Operacional e Ação Rápida */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {mediasPorCargo.map((item, idx) => {
          const Icon = item.icon;
          return (
            <div
              key={idx}
              className="p-6 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 ${item.color}`}>
                    <Icon size={20} />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-slate-900 dark:text-slate-100">
                      {item.cargo}
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      {item.count} colaborador(es) avaliado(s)
                    </p>
                  </div>
                </div>
                <span className="text-2xl font-black text-slate-900 dark:text-slate-100">
                  {item.media}%
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>Atingimento de Metas</span>
                  <strong className="text-slate-800 dark:text-slate-200">{item.mediaMetas}%</strong>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-indigo-500 rounded-full"
                    style={{ width: `${item.media}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 3. Ranking de Destaques Operacionais & Distribuição de Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Ranking de Destaques */}
        <div className="p-6 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
              <Award size={18} className="text-amber-500" />
              <span>Ranking dos Destaques Operacionais</span>
            </h4>
            <button
              type="button"
              onClick={() => onNavigateTab('historico')}
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Ver Todas
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {topDestaques.map((item, idx) => (
              <div key={item.id} className="py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-xs ${
                    idx === 0 
                      ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20' 
                      : idx === 1 
                      ? 'bg-slate-300 dark:bg-slate-700 text-slate-900 dark:text-slate-100' 
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}>
                    {idx + 1}º
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {item.colaboradorNome}
                    </p>
                    <p className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold">
                      {item.cargo} • {item.periodo}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-base font-black text-slate-900 dark:text-slate-100">
                      {item.notaFinal}%
                    </span>
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                      {item.classificacao}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onViewFicha(item)}
                    className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs transition-colors"
                    title="Visualizar Ficha"
                  >
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Distribuição por Faixa de Desempenho e Botão de Nova Avaliação */}
        <div className="p-6 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-6 flex flex-col justify-between">
          
          <div className="space-y-4">
            <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
              <BarChart3 size={18} className="text-indigo-500" />
              <span>Distribuição por Faixa de Desempenho</span>
            </h4>

            <div className="space-y-3">
              {Object.entries(CLASSIFICACAO_CONFIG).map(([chave, cfg]) => {
                const count = avaliacoes.filter(a => a.classificacao === chave).length;
                const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
                return (
                  <div key={chave} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-700 dark:text-slate-300">{cfg.label} ({cfg.faixa})</span>
                      <span className="text-slate-500">{count} ({pct}%)</span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          chave === 'Supera as Expectativas' ? 'bg-emerald-500' :
                          chave === 'Atende Plenamente' ? 'bg-blue-500' :
                          chave === 'Atende Parcialmente' ? 'bg-amber-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/60 dark:border-indigo-900/40 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Ciclo de Avaliação Operacional Ativo
              </p>
              <p className="text-[11px] text-slate-500">
                Avalie os operadores de empilhadeira, armazém e técnicos de manutenção.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('nova_avaliacao')}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase tracking-wider shrink-0 shadow-md shadow-indigo-600/20 transition-all cursor-pointer"
            >
              Nova Avaliação
            </button>
          </div>

        </div>

      </div>

    </div>
  );
};

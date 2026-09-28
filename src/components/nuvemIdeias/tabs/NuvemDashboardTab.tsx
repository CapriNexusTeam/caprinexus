import React, { useMemo } from 'react';
import { NuvemIdeiaItem } from '../../../types';
import { NuvemTab, SETORES_DISPONIVEIS, BENEFICIOS_DISPONIVEIS } from '../types';
import { 
  Lightbulb, 
  CheckCircle2, 
  Clock, 
  XCircle, 
  TrendingUp, 
  Award, 
  Sparkles, 
  Users, 
  ArrowRight,
  ShieldCheck,
  Zap,
  DollarSign
} from 'lucide-react';

interface NuvemDashboardTabProps {
  ideias: NuvemIdeiaItem[];
  onNavigateTab: (tab: NuvemTab) => void;
}

export const NuvemDashboardTab: React.FC<NuvemDashboardTabProps> = ({ ideias, onNavigateTab }) => {
  // Métricas principais
  const stats = useMemo(() => {
    const total = ideias.length;
    const aplicadas = ideias.filter(i => i.status === 'APLICADA').length;
    const emImplantacao = ideias.filter(i => i.status === 'EM_IMPLANTACAO').length;
    const emAnalise = ideias.filter(i => i.status === 'EM_ANALISE').length;
    const recusadas = ideias.filter(i => i.status === 'RECUSADA').length;
    const taxaAplicacao = total > 0 ? Math.round(((aplicadas + emImplantacao) / total) * 100) : 0;

    return { total, aplicadas, emImplantacao, emAnalise, recusadas, taxaAplicacao };
  }, [ideias]);

  // Contagem por Setor
  const setorDistribution = useMemo(() => {
    const map: Record<string, number> = {};
    SETORES_DISPONIVEIS.forEach(s => { map[s] = 0; });
    ideias.forEach(i => {
      map[i.setor] = (map[i.setor] || 0) + 1;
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
    BENEFICIOS_DISPONIVEIS.forEach(b => { map[b] = 0; });
    ideias.forEach(i => {
      map[i.beneficioEsperado] = (map[i.beneficioEsperado] || 0) + 1;
    });
    return Object.entries(map).map(([beneficio, count]) => ({
      beneficio,
      count,
      pct: stats.total > 0 ? Math.round((count / stats.total) * 100) : 0
    })).sort((a, b) => b.count - a.count);
  }, [ideias, stats.total]);

  // Ranking de Colaboradores Inovadores
  const topColaboradores = useMemo(() => {
    const map: Record<string, { count: number; aplicadas: number }> = {};
    ideias.forEach(i => {
      const nome = i.colaborador.split('(')[0].trim();
      if (!map[nome]) {
        map[nome] = { count: 0, aplicadas: 0 };
      }
      map[nome].count += 1;
      if (i.status === 'APLICADA') map[nome].aplicadas += 1;
    });

    return Object.entries(map)
      .map(([nome, dados]) => ({ nome, ...dados }))
      .sort((a, b) => b.aplicadas !== a.aplicadas ? b.aplicadas - a.aplicadas : b.count - a.count)
      .slice(0, 5);
  }, [ideias]);

  // Tópicos / Nuvem Visual de Palavras-Chave
  const nuvemTopicos = [
    { termo: 'Segurança Operacional', peso: 'text-xl font-black text-amber-500', icon: ShieldCheck },
    { termo: 'Empilhadeiras', peso: 'text-2xl font-black text-indigo-500', icon: Zap },
    { termo: 'Armazém de Café', peso: 'text-3xl font-black text-emerald-500', icon: Sparkles },
    { termo: 'Redução de Rasgos', peso: 'text-lg font-bold text-amber-600 dark:text-amber-400' },
    { termo: '5S & Limpeza', peso: 'text-base font-semibold text-blue-500' },
    { termo: 'Esteiras de Rebenefício', peso: 'text-xl font-bold text-cyan-600 dark:text-cyan-400' },
    { termo: 'Ergonomia', peso: 'text-2xl font-black text-rose-500' },
    { termo: 'Ensaque a Vácuo', peso: 'text-base font-semibold text-slate-500' },
    { termo: 'Iluminação LED', peso: 'text-lg font-bold text-amber-400' },
    { termo: 'Check-list F_052', peso: 'text-sm font-semibold text-violet-500' },
    { termo: 'Rastreabilidade QR Code', peso: 'text-xl font-bold text-emerald-600' },
    { termo: 'Economia de Energia', peso: 'text-sm font-medium text-amber-500', icon: DollarSign },
  ];

  // Ideias Aplicadas em Destaque
  const aplicadasRecentes = useMemo(() => {
    return ideias.filter(i => i.status === 'APLICADA').slice(0, 3);
  }, [ideias]);

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* 1. Grade de Indicadores Principais */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="p-5 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm relative overflow-hidden group hover:border-amber-500/50 transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Total de Ideias
              </p>
              <h3 className="text-3xl font-black text-slate-900 dark:text-slate-100 mt-1">
                {stats.total}
              </h3>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/30 group-hover:scale-110 transition-transform">
              <Lightbulb size={24} />
            </div>
          </div>
          <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Banco Colaborativo</span>
            <span>ativo no sistema</span>
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm relative overflow-hidden group hover:border-emerald-500/50 transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Ideias Aplicadas
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <h3 className="text-3xl font-black text-slate-900 dark:text-slate-100">
                  {stats.aplicadas}
                </h3>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  {stats.taxaAplicacao}% conversão
                </span>
              </div>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/30 group-hover:scale-110 transition-transform">
              <CheckCircle2 size={24} />
            </div>
          </div>
          <div className="mt-3 text-xs text-slate-500">
            <span>+{stats.emImplantacao} em fase de implantação</span>
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm relative overflow-hidden group hover:border-blue-500/50 transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Em Análise / Triagem
              </p>
              <h3 className="text-3xl font-black text-slate-900 dark:text-slate-100 mt-1">
                {stats.emAnalise}
              </h3>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-blue-500/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-500/30 group-hover:scale-110 transition-transform">
              <Clock size={24} />
            </div>
          </div>
          <div className="mt-3 text-xs text-slate-500">
            <span>Aguardando parecer da gestão</span>
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm relative overflow-hidden group hover:border-rose-500/50 transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
                Não Aplicadas
              </p>
              <h3 className="text-3xl font-black text-slate-900 dark:text-slate-100 mt-1">
                {stats.recusadas}
              </h3>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center border border-rose-500/30 group-hover:scale-110 transition-transform">
              <XCircle size={24} />
            </div>
          </div>
          <div className="mt-3 text-xs text-slate-500">
            <span>Com justificativa registrada</span>
          </div>
        </div>

      </div>

      {/* 2. Nuvem Visual de Tópicos e Banner de Ação Rápida */}
      <div className="p-6 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
              <Sparkles size={18} />
            </div>
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                Nuvem Visual de Ideias & Focos Operacionais
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Temas mais recorrentes apontados pelos operadores e líderes de turno
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('nova_ideia')}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-md shadow-amber-500/20 transition-all cursor-pointer shrink-0"
          >
            <span>Registrar Nova Ideia</span>
            <ArrowRight size={14} />
          </button>
        </div>

        {/* Nuvem Interativa */}
        <div className="p-6 rounded-2xl bg-slate-50/60 dark:bg-slate-950/40 border border-slate-200/60 dark:border-slate-800/60 flex flex-wrap items-center justify-center gap-3 sm:gap-4 py-8">
          {nuvemTopicos.map((topico, idx) => (
            <div
              key={idx}
              className={`px-3.5 py-1.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/60 dark:border-slate-800/80 shadow-xs hover:scale-105 hover:border-amber-500/50 transition-all cursor-default select-none ${topico.peso}`}
            >
              {topico.termo}
            </div>
          ))}
        </div>
      </div>

      {/* 3. Distribuição por Setor & Benefício */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Setores */}
        <div className="p-6 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
              <TrendingUp size={16} className="text-amber-500" />
              <span>Ideias por Setor de Aplicação</span>
            </h4>
            <span className="text-xs text-slate-500">Distribuição</span>
          </div>

          <div className="space-y-3">
            {setorDistribution.map(({ setor, count, pct }) => (
              <div key={setor} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-700 dark:text-slate-300">{setor}</span>
                  <span className="text-slate-500">{count} ideias ({pct}%)</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div 
                    className="h-full bg-amber-500 rounded-full transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Benefícios */}
        <div className="p-6 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
              <Award size={16} className="text-emerald-500" />
              <span>Foco & Benefícios Esperados</span>
            </h4>
            <span className="text-xs text-slate-500">Impacto</span>
          </div>

          <div className="space-y-3">
            {beneficioDistribution.map(({ beneficio, count, pct }) => (
              <div key={beneficio} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-700 dark:text-slate-300">{beneficio}</span>
                  <span className="text-slate-500">{count} ({pct}%)</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div 
                    className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* 4. Colaboradores Mais Participativos & Destaques Aplicados */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Top Colaboradores */}
        <div className="p-6 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
              <Users size={16} className="text-amber-500" />
              <span>Destaques da Equipe Inovadora</span>
            </h4>
            <span className="text-xs text-slate-500">Mais ideias aplicadas</span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {topColaboradores.map((colab, idx) => (
              <div key={idx} className="py-3 flex items-center justify-between">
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
                      {colab.nome}
                    </p>
                    <p className="text-xs text-slate-500">
                      {colab.count} ideia(s) submetida(s)
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-black border border-emerald-500/20">
                    <CheckCircle2 size={12} />
                    <span>{colab.aplicadas} Aplicada(s)</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Últimas Ideias Aplicadas na Prática */}
        <div className="p-6 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-500" />
              <span>Ideias Transformadas em Ação</span>
            </h4>
            <button
              type="button"
              onClick={() => onNavigateTab('mural_ideias')}
              className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline"
            >
              Ver Todas
            </button>
          </div>

          <div className="space-y-3">
            {aplicadasRecentes.map(item => (
              <div 
                key={item.id}
                className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-amber-600 dark:text-amber-400">{item.setor}</span>
                  <span className="text-slate-400">Aplicada em {item.dataAplicacao?.split('-').reverse().join('/') || item.data}</span>
                </div>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  {item.ideia}
                </p>
                {item.acaoTomada && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 bg-white/70 dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-800">
                    <strong className="text-emerald-600 dark:text-emerald-400">Ação Prática: </strong>
                    {item.acaoTomada}
                  </p>
                )}
                <div className="text-[11px] text-slate-500 flex items-center justify-between">
                  <span>Autor: <strong className="text-slate-700 dark:text-slate-300">{item.colaborador}</strong></span>
                  <span>Resp: <strong className="text-slate-700 dark:text-slate-300">{item.responsavelAcao || 'Operações'}</strong></span>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
};

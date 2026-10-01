// src/components/produtividadeOperacional/tabs/RebeneficioTab.tsx
// Setor 2: Rebenefício • Produtividade Operacional

import React, { useState } from 'react';
import { 
  Layers, 
  Calendar, 
  TrendingUp, 
  Target, 
  Clock, 
  FileSpreadsheet, 
  Sliders, 
  Zap,
  Activity
} from 'lucide-react';

export const RebeneficioTab: React.FC = () => {
  const [selectedPeriodo, setSelectedPeriodo] = useState<string>('todos');

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. CABEÇALHO PRÓPRIO DO SETOR: REBENEFÍCIO
         ========================================================================= */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-cyan-500/20 shadow-md">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0 shadow-xs">
              <Layers size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 font-mono">
                  SETOR 02 • PROCESSAMENTO
                </span>
                <span className="text-[10px] font-bold text-slate-400">
                  Usinagem & Maquinação
                </span>
              </div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight mt-0.5">
                Rebenefício
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Registros históricos de maquinação de café, bicas de preparo, rendimento por lote e produtividade das linhas de benefício.
              </p>
            </div>
          </div>

          {/* Filtro de Período Rápido */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 text-xs text-slate-700 dark:text-slate-300 w-full sm:w-auto">
              <Calendar size={14} className="text-cyan-500 shrink-0" />
              <span className="font-bold text-[11px] uppercase tracking-wider text-slate-400">Período:</span>
              <select
                value={selectedPeriodo}
                onChange={(e) => setSelectedPeriodo(e.target.value)}
                className="bg-transparent font-bold text-slate-800 dark:text-slate-200 outline-none cursor-pointer text-xs"
              >
                <option value="todos" className="bg-slate-900 text-white">Histórico Completo</option>
                <option value="mes_atual" className="bg-slate-900 text-white">Mês Atual</option>
                <option value="ultimo_mes" className="bg-slate-900 text-white">Mês Anterior</option>
                <option value="ano_atual" className="bg-slate-900 text-white">Ano Vigente (2026)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          2. PAINEL DE ESTRUTURA PARA INDICADORES E METAS
         ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Volume Maquinado */}
        <div className="p-4 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Volume Maquinado</span>
            <Activity size={16} className="text-cyan-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            —
          </div>
          <p className="text-[10px] text-slate-400">
            Aguardando registros de rebenefício
          </p>
        </div>

        {/* Card 2: Rendimento Médio */}
        <div className="p-4 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Rendimento Médio</span>
            <TrendingUp size={16} className="text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            —
          </div>
          <p className="text-[10px] text-slate-400">
            Percentual bica corrida vs preparado
          </p>
        </div>

        {/* Card 3: Meta de Maquinação */}
        <div className="p-4 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Meta do Período</span>
            <Target size={16} className="text-amber-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            —
          </div>
          <p className="text-[10px] text-slate-400">
            Planejamento operacional das máquinas
          </p>
        </div>

        {/* Card 4: Ritmo de Produção */}
        <div className="p-4 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Ritmo Horário</span>
            <Clock size={16} className="text-indigo-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            —
          </div>
          <p className="text-[10px] text-slate-400">
            Sacas/hora por linha de benefício
          </p>
        </div>
      </div>

      {/* =========================================================================
          3. ESTRUTURA PARA REGISTROS HISTÓRICOS & ANÁLISES (LAYOUT LIMPO)
         ========================================================================= */}
      <div className="rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-md p-6 sm:p-8">
        <div className="flex flex-col items-center justify-center text-center max-w-xl mx-auto py-8">
          <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-600 dark:text-cyan-400 flex items-center justify-center mb-4 shadow-inner">
            <Sliders size={32} />
          </div>
          
          <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-wide">
            Registros Históricos de Rebenefício
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
            Esta seção está estruturada para centralizar o histórico de produção do <strong>Rebenefício</strong>. 
            Em breve você poderá registrar lotes processados, acompanhar rendimento de bicas, calcular médias de sacas/hora e analisar históricos detalhados por maquinário e equipe.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full mt-6 text-left">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80">
              <span className="text-[10px] font-bold text-cyan-500 uppercase tracking-wider block mb-1">
                01. Apontamentos
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Lote de entrada, saca líquida e quebras.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80">
              <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider block mb-1">
                02. Rendimentos
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Peneiras, catação e separação granulométrica.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80">
              <span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider block mb-1">
                03. Consolidação
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Relatórios executivos e metas por turno.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

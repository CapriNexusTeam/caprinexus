// src/components/produtividadeOperacional/tabs/ExpedicaoTab.tsx
// Setor 3: Expedição • Produtividade Operacional

import React, { useState } from 'react';
import { 
  Truck, 
  Calendar, 
  TrendingUp, 
  Target, 
  Clock, 
  FileSpreadsheet, 
  Container, 
  Send,
  Boxes,
  ArrowLeft
} from 'lucide-react';

interface ExpedicaoTabProps {
  onVoltar?: () => void;
}

export const ExpedicaoTab: React.FC<ExpedicaoTabProps> = ({ onVoltar }) => {
  const [selectedPeriodo, setSelectedPeriodo] = useState<string>('todos');

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. CABEÇALHO PRÓPRIO DO SETOR: EXPEDIÇÃO
         ========================================================================= */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-amber-500/20 shadow-md">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0 shadow-xs">
              <Truck size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-mono">
                  SETOR 03 • SAÍDA
                </span>
                <span className="text-[10px] font-bold text-slate-400">
                  Embarque e Logística
                </span>
              </div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight mt-0.5">
                Expedição
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Registros históricos de carregamentos rodoviários, estufagem de contêineres, ordens de embarque e volume expedido por destino.
              </p>
            </div>
          </div>

          {/* Filtro de Período Rápido e Botão Voltar */}
          <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
            {onVoltar && (
              <button
                type="button"
                onClick={onVoltar}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer shadow-xs active:scale-95 border border-slate-200 dark:border-slate-700"
                title="Voltar para a seleção dos 4 Setores"
              >
                <ArrowLeft size={14} />
                <span>Voltar aos Setores</span>
              </button>
            )}

            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 text-xs text-slate-700 dark:text-slate-300 w-full sm:w-auto">
              <Calendar size={14} className="text-amber-500 shrink-0" />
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
        {/* Card 1: Volume Expedido */}
        <div className="p-4 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Volume Expedido</span>
            <Boxes size={16} className="text-amber-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            —
          </div>
          <p className="text-[10px] text-slate-400">
            Aguardando registros de expedição
          </p>
        </div>

        {/* Card 2: Contêineres / Carretas */}
        <div className="p-4 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Veículos Carregados</span>
            <Container size={16} className="text-blue-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            —
          </div>
          <p className="text-[10px] text-slate-400">
            Total de unidades despachadas
          </p>
        </div>

        {/* Card 3: Meta de Embarque */}
        <div className="p-4 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Meta do Período</span>
            <Target size={16} className="text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            —
          </div>
          <p className="text-[10px] text-slate-400">
            Cronograma mensal de exportação
          </p>
        </div>

        {/* Card 4: Tempo Médio de Estufagem */}
        <div className="p-4 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Tempo Médio</span>
            <Clock size={16} className="text-indigo-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            —
          </div>
          <p className="text-[10px] text-slate-400">
            Duração de carregamento por veículo
          </p>
        </div>
      </div>

      {/* =========================================================================
          3. ESTRUTURA PARA REGISTROS HISTÓRICOS E ANÁLISES (LAYOUT LIMPO)
         ========================================================================= */}
      <div className="rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-md p-6 sm:p-8">
        <div className="flex flex-col items-center justify-center text-center max-w-xl mx-auto py-8">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4 shadow-inner">
            <Send size={32} />
          </div>
          
          <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-wide">
            Registros Históricos de Expedição
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
            Esta seção está estruturada para centralizar o histórico de produção da <strong>Expedição</strong>. 
            Em breve você poderá registrar lotes expedidos, contêineres carregados, consultar médias de expedição diária e gerar análises de cumprimento de prazos portuários.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full mt-6 text-left">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80">
              <span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider block mb-1">
                01. Embarques
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Ticket, transportadora, placa e lacres.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80">
              <span className="text-[10px] font-bold text-blue-500 uppercase tracking-wider block mb-1">
                02. Volumes
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Sacas, big bags, granel e tonelagem.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80">
              <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider block mb-1">
                03. Indicadores
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                OTIF, tempo de permanência e metas.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { ModuleContainer } from '../../ModuleContainer';
import { ModuleBanner } from '../../ModuleBanner';
import { 
  Truck, 
  Layers, 
  PackageCheck, 
  ArrowRight,
  Tv
} from 'lucide-react';

export type OperacaoFilaTipo = 'RECEBIMENTO' | 'REBENEFICIO' | 'EXPEDICAO';

interface FilaSelecaoOperacoesViewProps {
  onSelectOperacao: (operacao: OperacaoFilaTipo) => void;
  rebeneficioGuiasCount?: number;
  recebimentoGuiasCount?: number;
  expedicaoGuiasCount?: number;
}

export const FilaSelecaoOperacoesView: React.FC<FilaSelecaoOperacoesViewProps> = ({
  onSelectOperacao,
  rebeneficioGuiasCount = 0,
  recebimentoGuiasCount = 0,
  expedicaoGuiasCount = 0
}) => {
  // Estado neutro inicial: nenhum card vem pré-selecionado por padrão
  const [hoveredOperacao, setHoveredOperacao] = useState<OperacaoFilaTipo | null>(null);

  return (
    <div className="relative min-h-screen">
      {/* Background Temático Homologado TALOS (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/roasted_coffee_beans.jpg?v=1" 
          alt="Identificação Visual de Fila de Operações" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10 p-3 sm:p-5 lg:p-7 space-y-6 max-w-[1600px] mx-auto min-h-screen text-slate-800 dark:text-slate-200">
        {/* Banner Oficial do Módulo — Subtítulo único conforme solicitado */}
        <ModuleBanner
          title="FILA DE MAQUINAÇÃO E OPERAÇÕES"
          subtitle="Selecione o fluxo operacional para gerenciar filas, programações produtivas e simulações."
          icon={<Layers size={24} className="text-white" />}
          themeColor="amber"
          backgroundImage="/roasted_coffee_beans.jpg?v=1"
        />

        {/* Grid dos 3 Cards Principais — Começam todos neutros e selecionam no hover */}
        <div 
          onMouseLeave={() => setHoveredOperacao(null)}
          className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 items-stretch pt-2"
        >
          
          {/* ============================================================ */}
          {/* CARD 1 — RECEBIMENTO (AZUL / CYAN) */}
          {/* ============================================================ */}
          <div
            onClick={() => onSelectOperacao('RECEBIMENTO')}
            onMouseEnter={() => setHoveredOperacao('RECEBIMENTO')}
            onFocus={() => setHoveredOperacao('RECEBIMENTO')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onSelectOperacao('RECEBIMENTO'); }}
            className={`group relative bg-white dark:bg-slate-900 rounded-3xl border-2 p-6 sm:p-8 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden focus:outline-none ${
              hoveredOperacao === 'RECEBIMENTO'
                ? 'border-cyan-500 dark:border-cyan-400 shadow-2xl ring-4 ring-cyan-500/25 -translate-y-2 scale-[1.015]'
                : 'border-slate-200/90 dark:border-slate-800 shadow-md hover:border-cyan-400'
            }`}
          >
            {/* Gradiente de Fundo Decorativo no Hover */}
            <div className={`absolute inset-0 bg-gradient-to-br from-cyan-500/[0.10] via-transparent to-transparent transition-opacity duration-200 ${
              hoveredOperacao === 'RECEBIMENTO' ? 'opacity-100' : 'opacity-0'
            }`}></div>
            
            <div className="relative z-10 space-y-5">
              {/* Topo com Ícone e Badge */}
              <div className="flex items-center justify-between">
                <div className={`w-16 h-16 rounded-2xl border flex items-center justify-center transition-all duration-200 shadow-sm ${
                  hoveredOperacao === 'RECEBIMENTO'
                    ? 'bg-cyan-600 text-white border-cyan-500 scale-105 shadow-md'
                    : 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border-cyan-500/30'
                }`}>
                  <Truck size={32} />
                </div>
                <span className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border transition-colors ${
                  hoveredOperacao === 'RECEBIMENTO'
                    ? 'bg-cyan-600 text-white border-cyan-500 shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                }`}>
                  Operação 01
                </span>
              </div>

              {/* Título e Descrição */}
              <div>
                <span className="text-xs font-black uppercase tracking-widest text-cyan-600 dark:text-cyan-400 block mb-1">
                  Fluxo de Entrada
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight leading-tight">
                  Fila de Recebimento
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2.5 leading-relaxed">
                  Sequenciamento de descarga, agendamento de lotes de entrada, produtividade diária e simulação de capacidade para o próximo dia operacional.
                </p>
              </div>

              {/* Destaques Operacionais */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                  <span className="font-medium">Status da Fila:</span>
                  <span className="font-mono font-bold text-cyan-700 dark:text-cyan-300">
                    {recebimentoGuiasCount > 0 ? `${recebimentoGuiasCount} guias ativas` : 'Pronta p/ operação'}
                  </span>
                </div>
                {/* Modo Apresentação com Identidade Visual Azul/Cyan */}
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-500 dark:text-slate-400">Painel TV:</span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 shrink-0"></span>
                    Modo Apresentação — Recebimento
                  </span>
                </div>
              </div>
            </div>

            {/* Rodapé com Botão de Ação */}
            <div className="relative z-10 pt-6 mt-6 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
              <span className={`text-xs font-bold transition-colors ${
                hoveredOperacao === 'RECEBIMENTO'
                  ? 'text-cyan-600 dark:text-cyan-400'
                  : 'text-slate-500'
              }`}>
                Acessar Fila de Recebimento
              </span>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-200 shadow-xs ${
                hoveredOperacao === 'RECEBIMENTO'
                  ? 'bg-cyan-600 text-white translate-x-1 shadow-md'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}>
                <ArrowRight size={18} />
              </div>
            </div>
          </div>

          {/* ============================================================ */}
          {/* CARD 2 — REBENEFÍCIO (LARANJA / AMBER) */}
          {/* ============================================================ */}
          <div
            onClick={() => onSelectOperacao('REBENEFICIO')}
            onMouseEnter={() => setHoveredOperacao('REBENEFICIO')}
            onFocus={() => setHoveredOperacao('REBENEFICIO')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onSelectOperacao('REBENEFICIO'); }}
            className={`group relative bg-white dark:bg-slate-900 rounded-3xl border-2 p-6 sm:p-8 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden focus:outline-none ${
              hoveredOperacao === 'REBENEFICIO'
                ? 'border-amber-500 dark:border-amber-400 shadow-2xl ring-4 ring-amber-500/30 -translate-y-2 scale-[1.015]'
                : 'border-slate-200/90 dark:border-slate-800 shadow-md hover:border-amber-400'
            }`}
          >
            {/* Gradiente de Fundo Decorativo no Hover */}
            <div className={`absolute inset-0 bg-gradient-to-br from-amber-500/[0.12] via-transparent to-transparent transition-opacity duration-200 ${
              hoveredOperacao === 'REBENEFICIO' ? 'opacity-100' : 'opacity-0'
            }`}></div>
            
            <div className="relative z-10 space-y-5">
              {/* Topo com Ícone e Badge Neutro inicial */}
              <div className="flex items-center justify-between">
                <div className={`w-16 h-16 rounded-2xl border flex items-center justify-center transition-all duration-200 shadow-sm ${
                  hoveredOperacao === 'REBENEFICIO'
                    ? 'bg-amber-600 text-white border-amber-500 scale-105 shadow-md'
                    : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                }`}>
                  <Layers size={32} />
                </div>
                <span className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border transition-colors ${
                  hoveredOperacao === 'REBENEFICIO'
                    ? 'bg-amber-600 text-white border-amber-500 shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                }`}>
                  Operação 02
                </span>
              </div>

              {/* Título e Descrição — Padronizado com 'Maquinação e Rebenefício' */}
              <div>
                <span className="text-xs font-black uppercase tracking-widest text-amber-600 dark:text-amber-400 block mb-1">
                  Maquinação e Rebenefício
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight leading-tight">
                  Fila de Rebenefício
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2.5 leading-relaxed">
                  Sequenciamento oficial da fila de maquinação, PCP e simuladores operacionais, histórico de produtividade e estimativa de entrega de lotes.
                </p>
              </div>

              {/* Destaques Operacionais */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                  <span className="font-medium">Guias na Esteira Ativa:</span>
                  <span className="font-mono font-black text-amber-700 dark:text-amber-400 text-sm">
                    {rebeneficioGuiasCount} {rebeneficioGuiasCount === 1 ? 'guia' : 'guias'}
                  </span>
                </div>
                {/* Modo Apresentação com Identidade Visual Laranja/Amber */}
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-500 dark:text-slate-400">Painel TV:</span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span>
                    Modo Apresentação — Rebenefício
                  </span>
                </div>
              </div>
            </div>

            {/* Rodapé com Botão de Ação */}
            <div className="relative z-10 pt-6 mt-6 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
              <span className={`text-xs font-bold transition-colors ${
                hoveredOperacao === 'REBENEFICIO'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-500'
              }`}>
                Acessar Fila de Rebenefício
              </span>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-200 shadow-sm ${
                hoveredOperacao === 'REBENEFICIO'
                  ? 'bg-amber-600 text-white translate-x-1 shadow-md'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}>
                <ArrowRight size={18} />
              </div>
            </div>
          </div>

          {/* ============================================================ */}
          {/* CARD 3 — EXPEDIÇÃO (VERDE / EMERALD) */}
          {/* ============================================================ */}
          <div
            onClick={() => onSelectOperacao('EXPEDICAO')}
            onMouseEnter={() => setHoveredOperacao('EXPEDICAO')}
            onFocus={() => setHoveredOperacao('EXPEDICAO')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onSelectOperacao('EXPEDICAO'); }}
            className={`group relative bg-white dark:bg-slate-900 rounded-3xl border-2 p-6 sm:p-8 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden focus:outline-none ${
              hoveredOperacao === 'EXPEDICAO'
                ? 'border-emerald-500 dark:border-emerald-400 shadow-2xl ring-4 ring-emerald-500/25 -translate-y-2 scale-[1.015]'
                : 'border-slate-200/90 dark:border-slate-800 shadow-md hover:border-emerald-400'
            }`}
          >
            {/* Gradiente de Fundo Decorativo no Hover */}
            <div className={`absolute inset-0 bg-gradient-to-br from-emerald-500/[0.10] via-transparent to-transparent transition-opacity duration-200 ${
              hoveredOperacao === 'EXPEDICAO' ? 'opacity-100' : 'opacity-0'
            }`}></div>
            
            <div className="relative z-10 space-y-5">
              {/* Topo com Ícone e Badge Neutro inicial */}
              <div className="flex items-center justify-between">
                <div className={`w-16 h-16 rounded-2xl border flex items-center justify-center transition-all duration-200 shadow-sm ${
                  hoveredOperacao === 'EXPEDICAO'
                    ? 'bg-emerald-600 text-white border-emerald-500 scale-105 shadow-md'
                    : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                }`}>
                  <PackageCheck size={32} />
                </div>
                <span className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border transition-colors ${
                  hoveredOperacao === 'EXPEDICAO'
                    ? 'bg-emerald-600 text-white border-emerald-500 shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                }`}>
                  Operação 03
                </span>
              </div>

              {/* Título e Descrição */}
              <div>
                <span className="text-xs font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400 block mb-1">
                  Fluxo de Saída
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight leading-tight">
                  Fila de Expedição
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2.5 leading-relaxed">
                  Programação de embarque e carregamento, fila de espera de caminhões para despacho, produtividade de carregamento e acompanhamento de ordens.
                </p>
              </div>

              {/* Destaques Operacionais */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                  <span className="font-medium">Status da Fila:</span>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                    {expedicaoGuiasCount > 0 ? `${expedicaoGuiasCount} guias ativas` : 'Pronta p/ operação'}
                  </span>
                </div>
                {/* Modo Apresentação com Identidade Visual Verde/Emerald */}
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-500 dark:text-slate-400">Painel TV:</span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                    Modo Apresentação — Expedição
                  </span>
                </div>
              </div>
            </div>

            {/* Rodapé com Botão de Ação */}
            <div className="relative z-10 pt-6 mt-6 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
              <span className={`text-xs font-bold transition-colors ${
                hoveredOperacao === 'EXPEDICAO'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500'
              }`}>
                Acessar Fila de Expedição
              </span>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-200 shadow-xs ${
                hoveredOperacao === 'EXPEDICAO'
                  ? 'bg-emerald-600 text-white translate-x-1 shadow-md'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}>
                <ArrowRight size={18} />
              </div>
            </div>
          </div>

        </div>
      </ModuleContainer>
    </div>
  );
};

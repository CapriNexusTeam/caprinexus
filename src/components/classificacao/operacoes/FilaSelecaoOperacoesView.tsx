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
          src="/fila_maquinacao_bg.jpg?v=1" 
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
          backgroundImage="/fila_maquinacao_bg.jpg?v=1"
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
            className={`group relative rounded-3xl border-2 p-6 sm:p-8 transition-all duration-300 cursor-pointer flex flex-col justify-between overflow-hidden focus:outline-none ${
              hoveredOperacao === 'RECEBIMENTO'
                ? 'border-cyan-400 dark:border-cyan-300 shadow-2xl ring-4 ring-cyan-500/30 -translate-y-2 scale-[1.015]'
                : 'border-slate-300/80 dark:border-slate-700/80 shadow-lg hover:border-cyan-400'
            }`}
          >
            {/* Foto Exclusiva de Fundo: Fila de Recebimento */}
            <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none select-none">
              <img 
                src="/recebimento_bg.jpg?v=1" 
                alt="Foto Fila de Recebimento"
                className="w-full h-full object-cover object-center transform transition-transform duration-500 group-hover:scale-105"
              />
              {/* Sobreposição escura discreta para garantir 100% de contraste e legibilidade */}
              <div className="absolute inset-0 bg-slate-950/80 dark:bg-slate-950/85 backdrop-blur-[1.5px] transition-colors duration-300 group-hover:bg-slate-950/75 dark:group-hover:bg-slate-950/80"></div>
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-cyan-950/40"></div>
            </div>

            {/* Gradiente de Fundo Decorativo no Hover */}
            <div className={`absolute inset-0 z-0 bg-gradient-to-br from-cyan-500/[0.15] via-transparent to-transparent transition-opacity duration-300 pointer-events-none ${
              hoveredOperacao === 'RECEBIMENTO' ? 'opacity-100' : 'opacity-0'
            }`}></div>
            
            <div className="relative z-10 space-y-5">
              {/* Topo com Ícone e Badge */}
              <div className="flex items-center justify-between">
                <div className={`w-16 h-16 rounded-2xl border flex items-center justify-center transition-all duration-300 shadow-md ${
                  hoveredOperacao === 'RECEBIMENTO'
                    ? 'bg-cyan-500 text-white border-cyan-400 scale-105 shadow-cyan-500/30 shadow-lg'
                    : 'bg-cyan-950/70 text-cyan-300 border-cyan-500/40'
                }`}>
                  <Truck size={32} />
                </div>
                <span className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border transition-colors ${
                  hoveredOperacao === 'RECEBIMENTO'
                    ? 'bg-cyan-500 text-white border-cyan-400 shadow-xs'
                    : 'bg-slate-900/80 text-cyan-300 border-cyan-500/30 backdrop-blur-xs'
                }`}>
                  Operação 01
                </span>
              </div>

              {/* Título e Descrição */}
              <div>
                <span className="text-xs font-black uppercase tracking-widest text-cyan-400 block mb-1">
                  Fluxo de Entrada
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight drop-shadow-sm">
                  Fila de Recebimento
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-2.5 leading-relaxed font-normal">
                  Sequenciamento de descarga, agendamento de lotes de entrada, produtividade diária e simulação de capacidade para o próximo dia operacional.
                </p>
              </div>

              {/* Destaques Operacionais */}
              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-700/80 backdrop-blur-xs space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-200">
                  <span className="font-medium text-slate-300">Status da Fila:</span>
                  <span className="font-mono font-bold text-cyan-300">
                    {recebimentoGuiasCount > 0 ? `${recebimentoGuiasCount} guias ativas` : 'Pronta p/ operação'}
                  </span>
                </div>
                {/* Modo Apresentação com Identidade Visual Azul/Cyan */}
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-400">Painel TV:</span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-cyan-950/80 text-cyan-300 border border-cyan-700/60">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0"></span>
                    Modo Apresentação — Recebimento
                  </span>
                </div>
              </div>
            </div>

            {/* Rodapé com Botão de Ação */}
            <div className="relative z-10 pt-6 mt-6 border-t border-slate-700/60 flex items-center justify-between">
              <span className={`text-xs font-bold transition-colors ${
                hoveredOperacao === 'RECEBIMENTO'
                  ? 'text-cyan-300'
                  : 'text-slate-300'
              }`}>
                Acessar Fila de Recebimento
              </span>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300 shadow-xs ${
                hoveredOperacao === 'RECEBIMENTO'
                  ? 'bg-cyan-500 text-white translate-x-1 shadow-md shadow-cyan-500/40'
                  : 'bg-slate-800 text-slate-300 border border-slate-700'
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
            className={`group relative rounded-3xl border-2 p-6 sm:p-8 transition-all duration-300 cursor-pointer flex flex-col justify-between overflow-hidden focus:outline-none ${
              hoveredOperacao === 'REBENEFICIO'
                ? 'border-amber-400 dark:border-amber-300 shadow-2xl ring-4 ring-amber-500/35 -translate-y-2 scale-[1.015]'
                : 'border-slate-300/80 dark:border-slate-700/80 shadow-lg hover:border-amber-400'
            }`}
          >
            {/* Foto Exclusiva de Fundo: Fila de Rebenefício */}
            <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none select-none">
              <img 
                src="/rebeneficio_bg.jpg?v=1" 
                alt="Foto Fila de Rebenefício"
                className="w-full h-full object-cover object-center transform transition-transform duration-500 group-hover:scale-105"
              />
              {/* Sobreposição escura discreta para garantir 100% de contraste e legibilidade */}
              <div className="absolute inset-0 bg-slate-950/80 dark:bg-slate-950/85 backdrop-blur-[1.5px] transition-colors duration-300 group-hover:bg-slate-950/75 dark:group-hover:bg-slate-950/80"></div>
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-amber-950/40"></div>
            </div>

            {/* Gradiente de Fundo Decorativo no Hover */}
            <div className={`absolute inset-0 z-0 bg-gradient-to-br from-amber-500/[0.18] via-transparent to-transparent transition-opacity duration-300 pointer-events-none ${
              hoveredOperacao === 'REBENEFICIO' ? 'opacity-100' : 'opacity-0'
            }`}></div>
            
            <div className="relative z-10 space-y-5">
              {/* Topo com Ícone e Badge Neutro inicial */}
              <div className="flex items-center justify-between">
                <div className={`w-16 h-16 rounded-2xl border flex items-center justify-center transition-all duration-300 shadow-md ${
                  hoveredOperacao === 'REBENEFICIO'
                    ? 'bg-amber-500 text-white border-amber-400 scale-105 shadow-amber-500/30 shadow-lg'
                    : 'bg-amber-950/70 text-amber-300 border-amber-500/40'
                }`}>
                  <Layers size={32} />
                </div>
                <span className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border transition-colors ${
                  hoveredOperacao === 'REBENEFICIO'
                    ? 'bg-amber-500 text-white border-amber-400 shadow-xs'
                    : 'bg-slate-900/80 text-amber-300 border-amber-500/30 backdrop-blur-xs'
                }`}>
                  Operação 02
                </span>
              </div>

              {/* Título e Descrição — Padronizado com 'Maquinação e Rebenefício' */}
              <div>
                <span className="text-xs font-black uppercase tracking-widest text-amber-400 block mb-1">
                  Maquinação e Rebenefício
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight drop-shadow-sm">
                  Fila de Rebenefício
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-2.5 leading-relaxed font-normal">
                  Sequenciamento oficial da fila de maquinação, PCP e simuladores operacionais, histórico de produtividade e estimativa de entrega de lotes.
                </p>
              </div>

              {/* Destaques Operacionais */}
              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-700/80 backdrop-blur-xs space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-200">
                  <span className="font-medium text-slate-300">Guias na Esteira Ativa:</span>
                  <span className="font-mono font-black text-amber-400 text-sm">
                    {rebeneficioGuiasCount} {rebeneficioGuiasCount === 1 ? 'guia' : 'guias'}
                  </span>
                </div>
                {/* Modo Apresentação com Identidade Visual Laranja/Amber */}
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-400">Painel TV:</span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-amber-950/80 text-amber-300 border border-amber-700/60">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0"></span>
                    Modo Apresentação — Rebenefício
                  </span>
                </div>
              </div>
            </div>

            {/* Rodapé com Botão de Ação */}
            <div className="relative z-10 pt-6 mt-6 border-t border-slate-700/60 flex items-center justify-between">
              <span className={`text-xs font-bold transition-colors ${
                hoveredOperacao === 'REBENEFICIO'
                  ? 'text-amber-300'
                  : 'text-slate-300'
              }`}>
                Acessar Fila de Rebenefício
              </span>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300 shadow-sm ${
                hoveredOperacao === 'REBENEFICIO'
                  ? 'bg-amber-500 text-white translate-x-1 shadow-md shadow-amber-500/40'
                  : 'bg-slate-800 text-slate-300 border border-slate-700'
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
            className={`group relative rounded-3xl border-2 p-6 sm:p-8 transition-all duration-300 cursor-pointer flex flex-col justify-between overflow-hidden focus:outline-none ${
              hoveredOperacao === 'EXPEDICAO'
                ? 'border-emerald-400 dark:border-emerald-300 shadow-2xl ring-4 ring-emerald-500/30 -translate-y-2 scale-[1.015]'
                : 'border-slate-300/80 dark:border-slate-700/80 shadow-lg hover:border-emerald-400'
            }`}
          >
            {/* Foto Exclusiva de Fundo: Fila de Expedição */}
            <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none select-none">
              <img 
                src="/expedicao_bg.jpg?v=1" 
                alt="Foto Fila de Expedição"
                className="w-full h-full object-cover object-center transform transition-transform duration-500 group-hover:scale-105"
              />
              {/* Sobreposição escura discreta para garantir 100% de contraste e legibilidade */}
              <div className="absolute inset-0 bg-slate-950/80 dark:bg-slate-950/85 backdrop-blur-[1.5px] transition-colors duration-300 group-hover:bg-slate-950/75 dark:group-hover:bg-slate-950/80"></div>
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-emerald-950/40"></div>
            </div>

            {/* Gradiente de Fundo Decorativo no Hover */}
            <div className={`absolute inset-0 z-0 bg-gradient-to-br from-emerald-500/[0.15] via-transparent to-transparent transition-opacity duration-300 pointer-events-none ${
              hoveredOperacao === 'EXPEDICAO' ? 'opacity-100' : 'opacity-0'
            }`}></div>
            
            <div className="relative z-10 space-y-5">
              {/* Topo com Ícone e Badge Neutro inicial */}
              <div className="flex items-center justify-between">
                <div className={`w-16 h-16 rounded-2xl border flex items-center justify-center transition-all duration-300 shadow-md ${
                  hoveredOperacao === 'EXPEDICAO'
                    ? 'bg-emerald-500 text-white border-emerald-400 scale-105 shadow-emerald-500/30 shadow-lg'
                    : 'bg-emerald-950/70 text-emerald-300 border-emerald-500/40'
                }`}>
                  <PackageCheck size={32} />
                </div>
                <span className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border transition-colors ${
                  hoveredOperacao === 'EXPEDICAO'
                    ? 'bg-emerald-500 text-white border-emerald-400 shadow-xs'
                    : 'bg-slate-900/80 text-emerald-300 border-emerald-500/30 backdrop-blur-xs'
                }`}>
                  Operação 03
                </span>
              </div>

              {/* Título e Descrição */}
              <div>
                <span className="text-xs font-black uppercase tracking-widest text-emerald-400 block mb-1">
                  Fluxo de Saída
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight drop-shadow-sm">
                  Fila de Expedição
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-2.5 leading-relaxed font-normal">
                  Programação de embarque e carregamento, fila de espera de caminhões para despacho, produtividade de carregamento e acompanhamento de ordens.
                </p>
              </div>

              {/* Destaques Operacionais */}
              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-700/80 backdrop-blur-xs space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-200">
                  <span className="font-medium text-slate-300">Status da Fila:</span>
                  <span className="font-mono font-bold text-emerald-300">
                    {expedicaoGuiasCount > 0 ? `${expedicaoGuiasCount} guias ativas` : 'Pronta p/ operação'}
                  </span>
                </div>
                {/* Modo Apresentação com Identidade Visual Verde/Emerald */}
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-400">Painel TV:</span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-700/60">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0"></span>
                    Modo Apresentação — Expedição
                  </span>
                </div>
              </div>
            </div>

            {/* Rodapé com Botão de Ação */}
            <div className="relative z-10 pt-6 mt-6 border-t border-slate-700/60 flex items-center justify-between">
              <span className={`text-xs font-bold transition-colors ${
                hoveredOperacao === 'EXPEDICAO'
                  ? 'text-emerald-300'
                  : 'text-slate-300'
              }`}>
                Acessar Fila de Expedição
              </span>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300 shadow-xs ${
                hoveredOperacao === 'EXPEDICAO'
                  ? 'bg-emerald-500 text-white translate-x-1 shadow-md shadow-emerald-500/40'
                  : 'bg-slate-800 text-slate-300 border border-slate-700'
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

import React, { useState } from 'react';
import { ModuleContainer } from '../../ModuleContainer';
import { ModuleBanner } from '../../ModuleBanner';
import { 
  Truck, 
  Globe, 
  PackageCheck, 
  ArrowRight,
  ArrowLeft,
  ChevronRight
} from 'lucide-react';

export type ExpedicaoAmbienteTipo = 'MERCADO_INTERNO' | 'EXPORTACAO';

interface FilaExpedicaoSelecaoViewProps {
  onSelectAmbiente: (ambiente: ExpedicaoAmbienteTipo) => void;
  onVoltar: () => void;
  mercadoInternoGuiasCount?: number;
  exportacaoGuiasCount?: number;
}

export const FilaExpedicaoSelecaoView: React.FC<FilaExpedicaoSelecaoViewProps> = ({
  onSelectAmbiente,
  onVoltar,
  mercadoInternoGuiasCount = 0,
  exportacaoGuiasCount = 0
}) => {
  const [hoveredAmbiente, setHoveredAmbiente] = useState<ExpedicaoAmbienteTipo | null>(null);

  return (
    <div className="relative min-h-screen">
      {/* Background Temático Homologado TALOS (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/expedicao_bg.jpg?v=1" 
          alt="" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-emerald-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10 p-3 sm:p-5 lg:p-7 space-y-6 max-w-[1600px] mx-auto min-h-screen text-slate-800 dark:text-slate-200">
        {/* Breadcrumb de Contexto Visual */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-semibold text-slate-300">
          <button 
            type="button" 
            onClick={onVoltar} 
            className="hover:text-emerald-400 transition-colors cursor-pointer"
          >
            Fila de Maquinação
          </button>
          <ChevronRight size={14} className="text-slate-500" />
          <span className="text-emerald-400">Fila de Expedição</span>
        </nav>

        {/* Banner Oficial da Fila de Expedição com Botão de Retorno */}
        <ModuleBanner
          title="FILA DE EXPEDIÇÃO"
          subtitle="Selecione o ambiente operacional de expedição: Mercado Interno ou Exportação."
          icon={<PackageCheck size={24} className="text-white" />}
          themeColor="emerald"
          backgroundImage="/expedicao_bg.jpg?v=1"
          actions={
            <button
              type="button"
              onClick={onVoltar}
              className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs backdrop-blur-md border border-white/20 transition-all cursor-pointer shadow-xs active:scale-95"
              title="Voltar para a Fila de Maquinação"
            >
              <ArrowLeft size={14} />
              <span>Voltar para Fila de Maquinação</span>
            </button>
          }
        />

        {/* Grid dos 2 Cards de Seleção — Responsivo: lado a lado no desktop, vertical no mobile */}
        <div 
          onMouseLeave={() => setHoveredAmbiente(null)}
          className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 items-stretch pt-2"
        >
          {/* ============================================================ */}
          {/* CARD 1 — MERCADO INTERNO (TEAL / ESMERALDA CLARO) */}
          {/* ============================================================ */}
          <div
            onClick={() => onSelectAmbiente('MERCADO_INTERNO')}
            onMouseEnter={() => setHoveredAmbiente('MERCADO_INTERNO')}
            onFocus={() => setHoveredAmbiente('MERCADO_INTERNO')}
            role="button"
            tabIndex={0}
            aria-label="Acessar ambiente de Expedição Mercado Interno"
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onSelectAmbiente('MERCADO_INTERNO'); }}
            className={`group relative rounded-3xl border-2 p-6 sm:p-8 transition-all duration-300 cursor-pointer flex flex-col justify-between overflow-hidden focus:outline-none ${
              hoveredAmbiente === 'MERCADO_INTERNO'
                ? 'border-teal-400 dark:border-teal-300 shadow-2xl ring-4 ring-teal-500/30 -translate-y-2 scale-[1.015]'
                : 'border-slate-300/80 dark:border-slate-700/80 shadow-lg hover:border-teal-400'
            }`}
          >
            {/* Foto de Fundo com Overlay */}
            <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none select-none">
              <img 
                src="/expedicao_bg.jpg?v=1" 
                alt=""
                className="w-full h-full object-cover object-center transform transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-slate-950/80 dark:bg-slate-950/85 backdrop-blur-[1.5px] transition-colors duration-300 group-hover:bg-slate-950/75 dark:group-hover:bg-slate-950/80"></div>
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-teal-950/40"></div>
            </div>

            {/* Gradiente de Fundo no Hover */}
            <div className={`absolute inset-0 z-0 bg-gradient-to-br from-teal-500/[0.18] via-transparent to-transparent transition-opacity duration-300 pointer-events-none ${
              hoveredAmbiente === 'MERCADO_INTERNO' ? 'opacity-100' : 'opacity-0'
            }`}></div>

            <div className="relative z-10 space-y-5">
              {/* Topo com Ícone e Badge */}
              <div className="flex items-center justify-between">
                <div className={`w-16 h-16 rounded-2xl border flex items-center justify-center transition-all duration-300 shadow-md ${
                  hoveredAmbiente === 'MERCADO_INTERNO'
                    ? 'bg-teal-500 text-white border-teal-400 scale-105 shadow-teal-500/30 shadow-lg'
                    : 'bg-teal-950/70 text-teal-300 border-teal-500/40'
                }`}>
                  <Truck size={32} />
                </div>
                <span className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border transition-colors ${
                  hoveredAmbiente === 'MERCADO_INTERNO'
                    ? 'bg-teal-500 text-white border-teal-400 shadow-xs'
                    : 'bg-slate-900/80 text-teal-300 border-teal-500/30 backdrop-blur-xs'
                }`}>
                  Operação 3.1
                </span>
              </div>

              {/* Título e Descrição */}
              <div>
                <span className="text-xs font-black uppercase tracking-widest text-teal-400 block mb-1">
                  Distribuição Nacional
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight drop-shadow-sm">
                  Mercado Interno
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-2.5 leading-relaxed font-normal">
                  Programação de embarque rodoviário para o mercado doméstico, fila de espera de caminhões, produtividade de carregamento e acompanhamento de ordens nacionais.
                </p>
              </div>

              {/* Destaques Operacionais */}
              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-700/80 backdrop-blur-xs space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-200">
                  <span className="font-medium text-slate-300">Status da Fila:</span>
                  <span className="font-mono font-bold text-teal-300">
                    {mercadoInternoGuiasCount > 0 ? `${mercadoInternoGuiasCount} guias ativas` : 'Pronta p/ operação'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-400">Painel TV:</span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-teal-950/80 text-teal-300 border border-teal-700/60">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-400 shrink-0"></span>
                    Modo Apresentação — Mercado Interno
                  </span>
                </div>
              </div>
            </div>

            {/* Rodapé com Botão de Ação */}
            <div className="relative z-10 pt-6 mt-6 border-t border-slate-700/60 flex items-center justify-between">
              <span className={`text-xs font-bold transition-colors ${
                hoveredAmbiente === 'MERCADO_INTERNO'
                  ? 'text-teal-300'
                  : 'text-slate-300'
              }`}>
                Acessar Mercado Interno
              </span>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300 shadow-xs ${
                hoveredAmbiente === 'MERCADO_INTERNO'
                  ? 'bg-teal-500 text-white translate-x-1 shadow-md shadow-teal-500/40'
                  : 'bg-slate-800 text-slate-300 border border-slate-700'
              }`}>
                <ArrowRight size={18} />
              </div>
            </div>
          </div>

          {/* ============================================================ */}
          {/* CARD 2 — EXPORTAÇÃO (ESMERALDA / VERDE FLORESTA) */}
          {/* ============================================================ */}
          <div
            onClick={() => onSelectAmbiente('EXPORTACAO')}
            onMouseEnter={() => setHoveredAmbiente('EXPORTACAO')}
            onFocus={() => setHoveredAmbiente('EXPORTACAO')}
            role="button"
            tabIndex={0}
            aria-label="Acessar ambiente de Expedição Exportação"
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onSelectAmbiente('EXPORTACAO'); }}
            className={`group relative rounded-3xl border-2 p-6 sm:p-8 transition-all duration-300 cursor-pointer flex flex-col justify-between overflow-hidden focus:outline-none ${
              hoveredAmbiente === 'EXPORTACAO'
                ? 'border-emerald-400 dark:border-emerald-300 shadow-2xl ring-4 ring-emerald-500/30 -translate-y-2 scale-[1.015]'
                : 'border-slate-300/80 dark:border-slate-700/80 shadow-lg hover:border-emerald-400'
            }`}
          >
            {/* Foto de Fundo com Overlay */}
            <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none select-none">
              <img 
                src="/expedicao_bg.jpg?v=1" 
                alt=""
                className="w-full h-full object-cover object-center transform transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-slate-950/80 dark:bg-slate-950/85 backdrop-blur-[1.5px] transition-colors duration-300 group-hover:bg-slate-950/75 dark:group-hover:bg-slate-950/80"></div>
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-emerald-950/40"></div>
            </div>

            {/* Gradiente de Fundo no Hover */}
            <div className={`absolute inset-0 z-0 bg-gradient-to-br from-emerald-500/[0.18] via-transparent to-transparent transition-opacity duration-300 pointer-events-none ${
              hoveredAmbiente === 'EXPORTACAO' ? 'opacity-100' : 'opacity-0'
            }`}></div>

            <div className="relative z-10 space-y-5">
              {/* Topo com Ícone e Badge */}
              <div className="flex items-center justify-between">
                <div className={`w-16 h-16 rounded-2xl border flex items-center justify-center transition-all duration-300 shadow-md ${
                  hoveredAmbiente === 'EXPORTACAO'
                    ? 'bg-emerald-500 text-white border-emerald-400 scale-105 shadow-emerald-500/30 shadow-lg'
                    : 'bg-emerald-950/70 text-emerald-300 border-emerald-500/40'
                }`}>
                  <Globe size={32} />
                </div>
                <span className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border transition-colors ${
                  hoveredAmbiente === 'EXPORTACAO'
                    ? 'bg-emerald-500 text-white border-emerald-400 shadow-xs'
                    : 'bg-slate-900/80 text-emerald-300 border-emerald-500/30 backdrop-blur-xs'
                }`}>
                  Operação 3.2
                </span>
              </div>

              {/* Título e Descrição */}
              <div>
                <span className="text-xs font-black uppercase tracking-widest text-emerald-400 block mb-1">
                  Comércio Exterior
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight drop-shadow-sm">
                  Exportação
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-2.5 leading-relaxed font-normal">
                  Programação de embarque internacional, contêineres, estufagem para portos, acompanhamento de ordens de exportação e produtividade de despacho.
                </p>
              </div>

              {/* Destaques Operacionais */}
              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-700/80 backdrop-blur-xs space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-200">
                  <span className="font-medium text-slate-300">Status da Fila:</span>
                  <span className="font-mono font-bold text-emerald-300">
                    {exportacaoGuiasCount > 0 ? `${exportacaoGuiasCount} guias ativas` : 'Pronta p/ operação'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-400">Painel TV:</span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-700/60">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0"></span>
                    Modo Apresentação — Exportação
                  </span>
                </div>
              </div>
            </div>

            {/* Rodapé com Botão de Ação */}
            <div className="relative z-10 pt-6 mt-6 border-t border-slate-700/60 flex items-center justify-between">
              <span className={`text-xs font-bold transition-colors ${
                hoveredAmbiente === 'EXPORTACAO'
                  ? 'text-emerald-300'
                  : 'text-slate-300'
              }`}>
                Acessar Exportação
              </span>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300 shadow-xs ${
                hoveredAmbiente === 'EXPORTACAO'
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

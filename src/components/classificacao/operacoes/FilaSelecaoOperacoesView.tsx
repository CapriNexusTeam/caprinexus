import React from 'react';
import { ModuleContainer } from '../../ModuleContainer';
import { ModuleBanner } from '../../ModuleBanner';
import { 
  Truck, 
  Layers, 
  PackageCheck, 
  ArrowRight, 
  Sparkles,
  Clock,
  CheckCircle2,
  AlertCircle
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
  return (
    <div className="relative min-h-screen">
      {/* Background Tematico Homologado TALOS (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/roasted_coffee_beans.jpg?v=1" 
          alt="Identificacao Visual de Fila de Operacoes" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10 p-3 sm:p-5 lg:p-7 space-y-6 max-w-[1600px] mx-auto min-h-screen text-slate-800 dark:text-slate-200">
        {/* Banner Oficial do Modulo */}
        <ModuleBanner
          title="FILA DE MAQUINAÇÃO & OPERAÇÕES"
          subtitle="Selecione o fluxo operacional para gerenciar filas, programações, produtividade e simulações."
          icon={<Layers size={24} className="text-white" />}
          themeColor="amber"
          backgroundImage="/roasted_coffee_beans.jpg?v=1"
          actions={
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-black uppercase tracking-wider">
              <Sparkles size={14} />
              <span>Modo Experimental</span>
            </div>
          }
        />

        {/* Informacao Orientativa da Navegacao */}
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
          <span>Selecione uma das 3 operacoes abaixo para acessar seu respectivo painel operacional:</span>
          <span className="font-medium text-slate-600 dark:text-slate-300">Cada operacao possui fila, produtividade e apresentacao independentes</span>
        </div>

        {/* Grid dos 3 Cards Principais */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 items-stretch pt-2">
          
          {/* ============================================================ */}
          {/* CARD 1 — RECEBIMENTO */}
          {/* ============================================================ */}
          <div
            onClick={() => onSelectOperacao('RECEBIMENTO')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onSelectOperacao('RECEBIMENTO'); }}
            className="group relative bg-white dark:bg-slate-900 rounded-3xl border-2 border-slate-200/90 dark:border-slate-800 p-6 sm:p-8 shadow-lg hover:shadow-2xl transition-all duration-300 cursor-pointer flex flex-col justify-between overflow-hidden hover:border-cyan-500/80 dark:hover:border-cyan-500/80 hover:-translate-y-1.5 focus:outline-none focus:ring-4 focus:ring-cyan-500/20"
          >
            {/* Gradiente de Fundo Decorativo no Hover */}
            <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/[0.06] via-transparent to-transparent opacity-80 group-hover:opacity-100 transition-opacity"></div>
            
            <div className="relative z-10 space-y-5">
              {/* Topo com Icone e Badge */}
              <div className="flex items-center justify-between">
                <div className="w-16 h-16 rounded-2xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 flex items-center justify-center group-hover:scale-110 group-hover:bg-cyan-600 group-hover:text-white transition-all duration-300 shadow-sm">
                  <Truck size={32} />
                </div>
                <span className="px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800">
                  Operacao 01
                </span>
              </div>

              {/* Titulo e Descricao */}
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
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                  <span className="font-medium">Apresentacao TV:</span>
                  <span className="font-bold text-slate-700 dark:text-slate-300">TV 1 — Recebimento</span>
                </div>
              </div>
            </div>

            {/* Rodape com Botao de Acao */}
            <div className="relative z-10 pt-6 mt-6 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 group-hover:text-cyan-600 dark:group-hover:text-cyan-400 transition-colors">
                Acessar Fila de Recebimento
              </span>
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 group-hover:bg-cyan-600 group-hover:text-white flex items-center justify-center transition-all duration-300 shadow-xs group-hover:translate-x-1">
                <ArrowRight size={18} />
              </div>
            </div>
          </div>

          {/* ============================================================ */}
          {/* CARD 2 — REBENEFÍCIO (FILA ATUAL PRESERVADA) */}
          {/* ============================================================ */}
          <div
            onClick={() => onSelectOperacao('REBENEFICIO')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onSelectOperacao('REBENEFICIO'); }}
            className="group relative bg-white dark:bg-slate-900 rounded-3xl border-2 border-amber-500/60 dark:border-amber-500/50 p-6 sm:p-8 shadow-xl hover:shadow-2xl transition-all duration-300 cursor-pointer flex flex-col justify-between overflow-hidden hover:border-amber-500 dark:hover:border-amber-400 hover:-translate-y-1.5 focus:outline-none focus:ring-4 focus:ring-amber-500/20 ring-1 ring-amber-500/20"
          >
            {/* Gradiente de Fundo Decorativo no Hover */}
            <div className="absolute inset-0 bg-gradient-to-br from-amber-500/[0.08] via-transparent to-transparent opacity-90 group-hover:opacity-100 transition-opacity"></div>
            
            <div className="relative z-10 space-y-5">
              {/* Topo com Icone e Badge */}
              <div className="flex items-center justify-between">
                <div className="w-16 h-16 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center justify-center group-hover:scale-110 group-hover:bg-amber-600 group-hover:text-white transition-all duration-300 shadow-sm">
                  <Layers size={32} />
                </div>
                <span className="px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700">
                  Operacao 02 • Ativa
                </span>
              </div>

              {/* Titulo e Descricao */}
              <div>
                <span className="text-xs font-black uppercase tracking-widest text-amber-600 dark:text-amber-400 block mb-1">
                  Maquinação & Beneficiamento
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight leading-tight">
                  Fila de Rebenefício
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2.5 leading-relaxed">
                  Sequenciamento oficial da fila de maquinação, PCP e simuladores operacionais, histórico de produtividade e estimativa de entrega de lotes.
                </p>
              </div>

              {/* Destaques Operacionais */}
              <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40 space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-700 dark:text-slate-200">
                  <span className="font-medium">Guias na Esteira Ativa:</span>
                  <span className="font-mono font-black text-amber-700 dark:text-amber-300 text-sm">
                    {rebeneficioGuiasCount} {rebeneficioGuiasCount === 1 ? 'guia' : 'guias'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-700 dark:text-slate-200">
                  <span className="font-medium">Apresentacao TV:</span>
                  <span className="font-bold text-amber-800 dark:text-amber-200">TV 2 — Rebenefício</span>
                </div>
              </div>
            </div>

            {/* Rodape com Botao de Acao */}
            <div className="relative z-10 pt-6 mt-6 border-t border-amber-100 dark:border-amber-900/40 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                Acessar Fila de Rebenefício
              </span>
              <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center transition-all duration-300 shadow-sm group-hover:translate-x-1 group-hover:bg-amber-700">
                <ArrowRight size={18} />
              </div>
            </div>
          </div>

          {/* ============================================================ */}
          {/* CARD 3 — EXPEDIÇÃO */}
          {/* ============================================================ */}
          <div
            onClick={() => onSelectOperacao('EXPEDICAO')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onSelectOperacao('EXPEDICAO'); }}
            className="group relative bg-white dark:bg-slate-900 rounded-3xl border-2 border-slate-200/90 dark:border-slate-800 p-6 sm:p-8 shadow-lg hover:shadow-2xl transition-all duration-300 cursor-pointer flex flex-col justify-between overflow-hidden hover:border-emerald-500/80 dark:hover:border-emerald-500/80 hover:-translate-y-1.5 focus:outline-none focus:ring-4 focus:ring-emerald-500/20"
          >
            {/* Gradiente de Fundo Decorativo no Hover */}
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/[0.06] via-transparent to-transparent opacity-80 group-hover:opacity-100 transition-opacity"></div>
            
            <div className="relative z-10 space-y-5">
              {/* Topo com Icone e Badge */}
              <div className="flex items-center justify-between">
                <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center justify-center group-hover:scale-110 group-hover:bg-emerald-600 group-hover:text-white transition-all duration-300 shadow-sm">
                  <PackageCheck size={32} />
                </div>
                <span className="px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  Operacao 03
                </span>
              </div>

              {/* Titulo e Descricao */}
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
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                  <span className="font-medium">Apresentacao TV:</span>
                  <span className="font-bold text-slate-700 dark:text-slate-300">TV 3 — Expedição</span>
                </div>
              </div>
            </div>

            {/* Rodape com Botao de Acao */}
            <div className="relative z-10 pt-6 mt-6 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                Acessar Fila de Expedição
              </span>
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 group-hover:bg-emerald-600 group-hover:text-white flex items-center justify-center transition-all duration-300 shadow-xs group-hover:translate-x-1">
                <ArrowRight size={18} />
              </div>
            </div>
          </div>

        </div>
      </ModuleContainer>
    </div>
  );
};

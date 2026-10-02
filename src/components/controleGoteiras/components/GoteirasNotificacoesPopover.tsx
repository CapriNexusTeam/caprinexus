// src/components/controleGoteiras/components/GoteirasNotificacoesPopover.tsx
// Componente de Notificações Exclusivas do Módulo de Pluviometria e Goteiras

import React, { useState, useRef, useEffect } from 'react';
import { 
  Bell, 
  Lightbulb, 
  CheckCircle2, 
  Clock, 
  ChevronRight, 
  X, 
  Sparkles,
  CloudRain,
  Layers,
  ArrowRight
} from 'lucide-react';
import { GoteiraSugestao, PluviometroRegistro } from '../types';

interface GoteirasNotificacoesPopoverProps {
  sugestoes: GoteiraSugestao[];
  recordsGoteirasCount?: number;
  goteirasPendentesCount?: number;
  ultimosRegistrosPluv?: PluviometroRegistro[];
  onNavigateToTab: (tabId: 'painel_analise' | 'registro_goteiras' | 'sugestoes' | 'logs') => void;
}

export const GoteirasNotificacoesPopover: React.FC<GoteirasNotificacoesPopoverProps> = ({
  sugestoes,
  goteirasPendentesCount = 0,
  ultimosRegistrosPluv = [],
  onNavigateToTab
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Fecha ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Sugestões pendentes e aplicadas recentes
  const pendentes = sugestoes.filter(s => s.status === 'PENDENTE');
  const aplicadas = sugestoes.filter(s => s.status === 'APLICADO').slice(0, 3);

  // Total de itens que requerem atenção
  const totalAtencao = pendentes.length;

  return (
    <div className="relative" ref={popoverRef}>
      {/* Botão de Sino de Notificação */}
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className={`relative p-2 rounded-xl transition-all flex items-center justify-center cursor-pointer border ${
          isOpen
            ? 'bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border-cyan-500/40 ring-2 ring-cyan-500/20'
            : totalAtencao > 0
            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/20'
            : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200/90 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/90'
        }`}
        title="Notificações exclusivas de Pluviometria e Goteiras"
        aria-label="Notificações do módulo"
      >
        <Bell size={18} className={totalAtencao > 0 ? 'text-amber-500 dark:text-amber-400' : ''} />
        
        {/* Indicador de Notificação Pendente com Pulsação Discreta */}
        {totalAtencao > 0 && (
          <>
            <span className="absolute -top-1 -right-1 flex h-4 w-4">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-4 w-4 bg-amber-500 text-slate-950 font-black text-[9px] items-center justify-center shadow-xs">
                {totalAtencao > 9 ? '9+' : totalAtencao}
              </span>
            </span>
          </>
        )}
      </button>

      {/* Popover Suspenso de Notificações */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Cabeçalho */}
          <div className="bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 dark:from-slate-950 dark:to-slate-900 p-3.5 text-white flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center border border-cyan-500/30">
                <Bell size={16} />
              </div>
              <div>
                <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                  Notificações do Módulo
                  <span className="px-1.5 py-0.2 rounded-md bg-cyan-500/20 text-cyan-300 text-[9px] font-mono">
                    Exclusivo
                  </span>
                </h4>
                <p className="text-[10px] text-slate-400">
                  Pluviometria, Goteiras e Sugestões
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          {/* Corpo com Lista de Notificações */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            
            {/* Bloco 1: Sugestões Pendentes */}
            {pendentes.length > 0 && (
              <div className="p-3 bg-amber-500/5 dark:bg-amber-500/10">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400 text-[11px] font-black uppercase tracking-wider">
                    <Lightbulb size={13} className="animate-pulse" />
                    Sugestões Pendentes ({pendentes.length})
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      onNavigateToTab('sugestoes');
                    }}
                    className="text-[10px] text-cyan-600 dark:text-cyan-400 hover:underline font-bold flex items-center gap-0.5 cursor-pointer"
                  >
                    Ver todas
                    <ChevronRight size={12} />
                  </button>
                </div>

                <div className="space-y-2">
                  {pendentes.slice(0, 3).map(s => (
                    <div
                      key={s.id}
                      onClick={() => {
                        setIsOpen(false);
                        onNavigateToTab('sugestoes');
                      }}
                      className="p-2.5 rounded-xl bg-white dark:bg-slate-800/90 border border-amber-200/80 dark:border-amber-500/30 hover:border-amber-400 dark:hover:border-amber-400 transition cursor-pointer shadow-xs"
                    >
                      <div className="flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-400 mb-1">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {s.criadoPor}
                        </span>
                        <span>{s.data} às {s.hora}</span>
                      </div>
                      <p className="text-xs text-slate-800 dark:text-slate-100 font-medium line-clamp-2">
                        "{s.sugestao}"
                      </p>
                      <div className="mt-1.5 flex items-center justify-between">
                        <span className="inline-block px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-[9px] font-mono text-slate-600 dark:text-slate-300">
                          {s.ondeSeAplica || 'Geral'}
                        </span>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                          <Clock size={10} />
                          Pendente
                        </span>
                      </div>
                    </div>
                  ))}
                  {pendentes.length > 3 && (
                    <p className="text-[10px] text-center text-slate-500 font-medium pt-1">
                      + {pendentes.length - 3} outra(s) sugestão(ões) pendente(s)
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Bloco 2: Sugestões Aplicadas Recentemente */}
            {aplicadas.length > 0 && (
              <div className="p-3">
                <div className="text-[11px] font-black text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <CheckCircle2 size={13} className="text-emerald-500" />
                  Sugestões Aplicadas Recentes
                </div>
                <div className="space-y-1.5">
                  {aplicadas.map(s => (
                    <div 
                      key={s.id}
                      onClick={() => {
                        setIsOpen(false);
                        onNavigateToTab('sugestoes');
                      }}
                      className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer text-xs"
                    >
                      <div className="flex items-center justify-between text-[10px] text-slate-400 mb-0.5">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 size={10} />
                          Aplicado
                        </span>
                        <span>{s.data}</span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-200 line-clamp-1">
                        {s.sugestao}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Bloco 3: Alertas de Goteiras & Clima */}
            <div className="p-3 bg-slate-50/50 dark:bg-slate-800/30">
              <div className="text-[11px] font-black text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Sparkles size={13} className="text-cyan-500" />
                Resumo Operacional
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div 
                  onClick={() => {
                    setIsOpen(false);
                    onNavigateToTab('registro_goteiras');
                  }}
                  className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-cyan-500/40 transition cursor-pointer"
                >
                  <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 font-bold mb-0.5">
                    <Layers size={11} className="text-cyan-500" />
                    Pendências Telhado
                  </div>
                  <div className="text-sm font-black text-slate-800 dark:text-slate-100">
                    {goteirasPendentesCount} goteiras
                  </div>
                </div>

                <div 
                  onClick={() => {
                    setIsOpen(false);
                    onNavigateToTab('registro_goteiras');
                  }}
                  className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-500/40 transition cursor-pointer"
                >
                  <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 font-bold mb-0.5">
                    <CloudRain size={11} className="text-blue-500" />
                    Última Chuva
                  </div>
                  <div className="text-sm font-black text-slate-800 dark:text-slate-100 truncate">
                    {ultimosRegistrosPluv[0]?.volumeMm ? `${ultimosRegistrosPluv[0].volumeMm} mm` : 'Sem registros'}
                  </div>
                </div>
              </div>
            </div>

            {/* Caso não tenha nenhuma sugestão */}
            {sugestoes.length === 0 && (
              <div className="p-6 text-center">
                <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 mx-auto flex items-center justify-center mb-2">
                  <Lightbulb size={20} />
                </div>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Nenhuma sugestão registrada
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Utilize a aba Sugestões para registrar melhorias ou ideias.
                </p>
              </div>
            )}
          </div>

          {/* Rodapé com atalho direto para a aba de sugestões */}
          <div className="p-2.5 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-[10px] text-slate-400">
              Notificações em tempo real
            </span>
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onNavigateToTab('sugestoes');
              }}
              className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
            >
              Ir para Sugestões
              <ArrowRight size={12} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

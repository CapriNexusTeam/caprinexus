// src/components/fog/FogNotificationCenter.tsx
// Central de Notificações Operacionais Integrada ao Calendário de Termonebulização
// Atende aos requisitos 13, 14 e 15 (Destaque pulsante discreto, separação de tipos e confirmação rápida)

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { FogApplication } from './types';
import { normalizarTipoServico, SERVICE_CONFIG } from './fogHelpers';
import { 
  Bell, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  Calendar as CalendarIcon, 
  X,
  ChevronRight,
  ShieldCheck
} from 'lucide-react';

export interface FogNotificationCenterProps {
  applications: FogApplication[];
  hojeIso: string;
  isReadOnly?: boolean;
  onConfirm?: (app: FogApplication) => void;
  onSelectApp?: (app: FogApplication) => void;
  className?: string;
}

export const FogNotificationCenter: React.FC<FogNotificationCenterProps> = ({
  applications,
  hojeIso,
  isReadOnly = false,
  onConfirm,
  onSelectApp,
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Fecha o dropdown ao clicar fora ou pressionar ESC
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // 1. PENDÊNCIAS DE CONFIRMAÇÃO: Apenas aplicações com data ultrapassada (< hojeIso) não realizadas
  const pendencias = useMemo(() => {
    const hojeTime = new Date(`${hojeIso}T00:00:00`).getTime();
    return applications
      .filter(app => {
        if (!app.data) return false;
        return app.data < hojeIso && app.status !== 'REALIZADO' && app.status !== 'CANCELADO';
      })
      .map(app => {
        const appTime = new Date(`${app.data}T00:00:00`).getTime();
        const diasAtraso = Math.max(1, Math.round((hojeTime - appTime) / (1000 * 60 * 60 * 24)));
        return {
          app,
          diasAtraso,
          dataFmt: app.data.split('-').reverse().join('/'),
          tipo: normalizarTipoServico(app)
        };
      })
      .sort((a, b) => b.app.data.localeCompare(a.app.data));
  }, [applications, hojeIso]);

  // 2. LEMBRETES: Aplicações para hoje (0), amanhã (1) ou daqui a 2 dias
  const lembretes = useMemo(() => {
    const hojeTime = new Date(`${hojeIso}T00:00:00`).getTime();
    return applications
      .filter(app => {
        if (!app.data || app.status === 'REALIZADO' || app.status === 'CANCELADO') return false;
        const appTime = new Date(`${app.data}T00:00:00`).getTime();
        const diffDias = Math.round((appTime - hojeTime) / (1000 * 60 * 60 * 24));
        return diffDias >= 0 && diffDias <= 2;
      })
      .map(app => {
        const appTime = new Date(`${app.data}T00:00:00`).getTime();
        const diffDias = Math.round((appTime - hojeTime) / (1000 * 60 * 60 * 24));
        return {
          app,
          diffDias,
          dataFmt: app.data.split('-').reverse().join('/'),
          tipo: normalizarTipoServico(app),
          rotuloTempo: diffDias === 0 ? 'Hoje' : diffDias === 1 ? 'Amanhã' : 'Em 2 dias'
        };
      })
      .sort((a, b) => a.diffDias - b.diffDias);
  }, [applications, hojeIso]);

  const totalCount = pendencias.length + lembretes.length;
  const hasUrgent = pendencias.length > 0;

  return (
    <div className={`relative inline-block ${className}`} ref={containerRef}>
      {/* Botão do Ícone de Notificações com Destaque e Pulsação Discreta (Requisito 13 & 14) */}
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className={`relative p-2 rounded-xl border transition-all duration-300 flex items-center justify-center cursor-pointer select-none ${
          hasUrgent
            ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/50 text-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.25)] ring-1 ring-amber-500/40'
            : totalCount > 0
            ? 'bg-sky-500/15 hover:bg-sky-500/25 border-sky-500/40 text-sky-400'
            : 'bg-slate-800/80 hover:bg-slate-700/80 border-slate-700/80 text-slate-400 hover:text-white'
        }`}
        title={`Central de Notificações (${totalCount} ativa${totalCount === 1 ? '' : 's'})`}
        aria-label="Notificações Operacionais"
      >
        <Bell 
          size={18} 
          className={hasUrgent ? 'animate-pulse text-amber-400' : totalCount > 0 ? 'text-sky-400' : 'text-slate-400'} 
        />

        {/* Indicador Numérico com Radar Ping (Requisito 14) */}
        {totalCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 w-4">
            {hasUrgent && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
            )}
            <span className={`relative inline-flex rounded-full h-4 w-4 items-center justify-center text-[9px] font-black text-slate-950 font-mono ${
              hasUrgent ? 'bg-amber-400 shadow-xs' : 'bg-sky-400 text-slate-950'
            }`}>
              {totalCount > 9 ? '9+' : totalCount}
            </span>
          </span>
        )}
      </button>

      {/* Painel Suspenso de Notificações com Separação Rigorosa dos Tipos (Requisito 15) */}
      {isOpen && (
        <div className="absolute right-0 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 top-full mt-2.5 w-[330px] sm:w-[400px] max-w-[92vw] bg-slate-900/95 backdrop-blur-xl border border-slate-800 rounded-2xl shadow-2xl z-50 overflow-hidden text-left font-sans ring-1 ring-white/10 animate-in fade-in zoom-in-95 duration-150">
          
          {/* Cabeçalho do Painel */}
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/30">
                <Bell size={15} />
              </span>
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-white">
                  Notificações do Calendário
                </h3>
                <p className="text-[10px] text-slate-400">
                  {totalCount > 0 ? `${totalCount} item${totalCount === 1 ? '' : 's'} necessitando de atenção` : 'Todas as rotinas em dia'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          {/* Conteúdo com Scroll */}
          <div className="p-3 space-y-3.5 max-h-[420px] overflow-y-auto">
            
            {/* 1. SEÇÃO: ⚠ PENDÊNCIA DE CONFIRMAÇÃO (Requisito 15) */}
            {pendencias.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                    <span>⚠</span>
                    <span>Pendência de confirmação</span>
                  </span>
                  <span className="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-300 font-mono text-[10px] font-black">
                    {pendencias.length}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {pendencias.map(p => {
                    const cfg = SERVICE_CONFIG[p.tipo];
                    return (
                      <div
                        key={p.app.id}
                        className="p-2.5 rounded-xl bg-amber-500/[0.08] hover:bg-amber-500/[0.14] border border-amber-500/40 transition-all flex flex-col gap-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                              <span className="truncate">{p.tipo}</span>
                            </div>
                            <p className="text-[11px] text-slate-300 mt-0.5 flex items-center gap-1.5 font-mono">
                              <CalendarIcon size={11} className="text-amber-400 shrink-0" />
                              <span>{p.dataFmt}</span>
                              <span className="text-amber-400/90 font-bold">
                                • {p.diasAtraso === 1 ? 'Ontem' : `Há ${p.diasAtraso} dias`}
                              </span>
                            </p>
                          </div>
                        </div>

                        {/* Botão de Confirmação Rápida no Próprio Alerta */}
                        {!isReadOnly && onConfirm && (
                          <div className="flex items-center justify-end gap-2 pt-1 border-t border-amber-500/20">
                            {onSelectApp && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectApp(p.app);
                                  setIsOpen(false);
                                }}
                                className="px-2 py-1 text-[10px] font-bold text-slate-300 hover:text-white transition cursor-pointer"
                              >
                                Ver Detalhes
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                onConfirm(p.app);
                                setIsOpen(false);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] transition flex items-center gap-1 shadow-xs cursor-pointer active:scale-95"
                            >
                              <CheckCircle2 size={13} />
                              <span>Confirmar Realização</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 2. SEÇÃO: 🔔 LEMBRETE (Requisito 15) */}
            {lembretes.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-black uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                    <span>🔔</span>
                    <span>Lembrete</span>
                  </span>
                  <span className="px-1.5 py-0.2 rounded-full bg-sky-500/20 text-sky-300 font-mono text-[10px] font-black">
                    {lembretes.length}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {lembretes.map(l => (
                    <div
                      key={l.app.id}
                      onClick={() => {
                        if (onSelectApp) {
                          onSelectApp(l.app);
                          setIsOpen(false);
                        }
                      }}
                      className="p-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 transition-all flex items-center justify-between gap-2 cursor-pointer group"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                          <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />
                          <span className="truncate">{l.tipo}</span>
                        </div>
                        <p className="text-[11px] text-slate-300 mt-0.5 flex items-center gap-1.5 font-mono">
                          <CalendarIcon size={11} className="text-sky-400 shrink-0" />
                          <span>{l.dataFmt}</span>
                          <span className="text-sky-400 font-bold">• {l.rotuloTempo}</span>
                        </p>
                      </div>

                      <ChevronRight size={14} className="text-slate-500 group-hover:text-slate-300 shrink-0 transition" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ESTADO VAZIO: Nenhuma pendência ou lembrete */}
            {totalCount === 0 && (
              <div className="py-8 px-4 text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <ShieldCheck size={26} />
                </div>
                <h4 className="text-xs font-black uppercase text-white tracking-wider">
                  Tudo em Dia!
                </h4>
                <p className="text-[11px] text-slate-400 max-w-[240px] mx-auto leading-relaxed">
                  Não existem aplicações pendentes de confirmação nem lembretes imediatos no momento.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

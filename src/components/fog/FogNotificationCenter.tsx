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
  ShieldCheck,
  Check,
  CheckCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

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
  const { user } = useAuth();
  const currentUserId = user?.id || user?.email || user?.username || 'usuario_padrao';
  const safeUserKey = currentUserId.replace(/[^a-zA-Z0-9_]/g, '_');
  const storageKey = `capri_nexus_read_notifs_fog_${safeUserKey}`;

  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Armazenamento individual de IDs lidos no LocalStorage por usuário
  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(readIds));
      window.dispatchEvent(new Event('capri_nexus_notificacoes_updated'));
    } catch (e) {
      console.warn('Erro ao salvar leituras no localStorage:', e);
    }
  }, [readIds, storageKey]);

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

  const isAppRead = (appId: string, prefix: string) => {
    return readIds.includes(appId) || readIds.includes(`${prefix}_${appId}`);
  };

  const handleToggleLida = (appId: string, prefix: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const idKey = `${prefix}_${appId}`;
    if (isAppRead(appId, prefix)) {
      setReadIds(prev => prev.filter(x => x !== idKey && x !== appId));
    } else {
      setReadIds(prev => [...prev, idKey]);
    }
  };

  const handleMarkAllAsRead = () => {
    const allIds: string[] = [];
    pendencias.forEach(p => {
      allIds.push(`fog_pend_${p.app.id}`);
      allIds.push(p.app.id);
    });
    lembretes.forEach(l => {
      allIds.push(`fog_lemb_${l.app.id}`);
      allIds.push(l.app.id);
    });
    setReadIds(Array.from(new Set([...readIds, ...allIds])));
  };

  const unreadPendencias = useMemo(() => {
    return pendencias.filter(p => !isAppRead(p.app.id, 'fog_pend'));
  }, [pendencias, readIds]);

  const unreadLembretes = useMemo(() => {
    return lembretes.filter(l => !isAppRead(l.app.id, 'fog_lemb'));
  }, [lembretes, readIds]);

  const unreadCount = unreadPendencias.length + unreadLembretes.length;
  const hasUrgent = unreadPendencias.length > 0;

  return (
    <div className={`relative inline-block ${className}`} ref={containerRef}>
      {/* Botão do Ícone de Notificações com Destaque e Pulsação Discreta */}
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className={`relative p-2 rounded-xl border transition-all duration-300 flex items-center justify-center cursor-pointer select-none ${
          hasUrgent
            ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/50 text-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.25)] ring-1 ring-amber-500/40'
            : unreadCount > 0
            ? 'bg-sky-500/15 hover:bg-sky-500/25 border-sky-500/40 text-sky-400'
            : 'bg-slate-800/80 hover:bg-slate-700/80 border-slate-700/80 text-slate-400 hover:text-white'
        }`}
        title={`Central de Notificações (${unreadCount} não lida${unreadCount === 1 ? '' : 's'})`}
        aria-label="Notificações Operacionais"
      >
        <Bell 
          size={18} 
          className={hasUrgent ? 'animate-pulse text-amber-400' : unreadCount > 0 ? 'text-sky-400' : 'text-slate-400'} 
        />

        {/* Indicador Numérico com Radar Ping: Apenas aparece se houver notificação para ler */}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 w-4">
            {hasUrgent && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
            )}
            <span className={`relative inline-flex rounded-full h-4 w-4 items-center justify-center text-[9px] font-black text-slate-950 font-mono ${
              hasUrgent ? 'bg-amber-400 shadow-xs' : 'bg-sky-400 text-slate-950'
            }`}>
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          </span>
        )}
      </button>

      {/* Painel Suspenso de Notificações com Separação Rigorosa dos Tipos */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-2.5 w-[330px] sm:w-[400px] max-w-[92vw] bg-slate-900/95 backdrop-blur-xl border border-slate-800 rounded-2xl shadow-2xl z-[100] overflow-hidden text-left font-sans ring-1 ring-white/10 animate-in fade-in zoom-in-95 duration-150">
          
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
                  {unreadCount > 0 ? `${unreadCount} não lida${unreadCount === 1 ? '' : 's'}` : 'Todas as rotinas lidas ou em dia'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllAsRead}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[10px] font-bold transition flex items-center gap-1 cursor-pointer border border-slate-700"
                  title="Marcar todas as notificações como lidas"
                >
                  <CheckCheck size={12} className="text-emerald-400" />
                  <span>Marcar lidas</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Conteúdo com Scroll */}
          <div className="p-3 space-y-3.5 max-h-[420px] overflow-y-auto">
            
            {/* 1. SEÇÃO: ⚠ PENDÊNCIA DE CONFIRMAÇÃO */}
            {pendencias.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                    <span>⚠</span>
                    <span>Pendência de confirmação</span>
                  </span>
                  <span className="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-300 font-mono text-[10px] font-black">
                    {unreadPendencias.length}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {pendencias.map(p => {
                    const isRead = isAppRead(p.app.id, 'fog_pend');
                    return (
                      <div
                        key={p.app.id}
                        className={`p-2.5 rounded-xl border transition-all flex flex-col gap-2 ${
                          !isRead
                            ? 'bg-amber-500/[0.08] hover:bg-amber-500/[0.14] border-amber-500/40'
                            : 'bg-slate-800/40 hover:bg-slate-800/60 border-slate-700/50 opacity-80'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={(e) => handleToggleLida(p.app.id, 'fog_pend', e)}
                            className="mt-0.5 shrink-0 cursor-pointer p-0.5 group"
                            title={isRead ? 'Marcada como lida (clique para alternar)' : 'Marcar como lida'}
                          >
                            {isRead ? (
                              <span className="w-3.5 h-3.5 rounded-full border border-slate-600 bg-transparent flex items-center justify-center text-slate-400 group-hover:border-amber-500">
                                <Check size={8} />
                              </span>
                            ) : (
                              <span className="w-3.5 h-3.5 rounded-full border-2 border-amber-500 bg-amber-400 block shadow-xs group-hover:scale-125 transition-transform" />
                            )}
                          </button>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-white">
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
                                  if (!isRead) {
                                    setReadIds(prev => [...prev, `fog_pend_${p.app.id}`, p.app.id]);
                                  }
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
                                if (!isRead) {
                                  setReadIds(prev => [...prev, `fog_pend_${p.app.id}`, p.app.id]);
                                }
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

            {/* 2. SEÇÃO: 🔔 LEMBRETE */}
            {lembretes.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-black uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                    <span>🔔</span>
                    <span>Lembrete</span>
                  </span>
                  <span className="px-1.5 py-0.2 rounded-full bg-sky-500/20 text-sky-300 font-mono text-[10px] font-black">
                    {unreadLembretes.length}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {lembretes.map(l => {
                    const isRead = isAppRead(l.app.id, 'fog_lemb');
                    return (
                      <div
                        key={l.app.id}
                        onClick={() => {
                          if (!isRead) {
                            setReadIds(prev => [...prev, `fog_lemb_${l.app.id}`, l.app.id]);
                          }
                          if (onSelectApp) {
                            onSelectApp(l.app);
                            setIsOpen(false);
                          }
                        }}
                        className={`p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 cursor-pointer group ${
                          !isRead
                            ? 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80'
                            : 'bg-slate-900/50 hover:bg-slate-900 border-slate-800/60 opacity-80'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={(e) => handleToggleLida(l.app.id, 'fog_lemb', e)}
                          className="mt-0.5 shrink-0 cursor-pointer p-0.5 group"
                          title={isRead ? 'Marcado como lido (clique para alternar)' : 'Marcar como lido'}
                        >
                          {isRead ? (
                            <span className="w-3.5 h-3.5 rounded-full border border-slate-600 bg-transparent flex items-center justify-center text-slate-400 group-hover:border-sky-500">
                              <Check size={8} />
                            </span>
                          ) : (
                            <span className="w-3.5 h-3.5 rounded-full border-2 border-sky-500 bg-sky-400 block shadow-xs group-hover:scale-125 transition-transform" />
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-white">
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
                    );
                  })}
                </div>
              </div>
            )}

            {/* ESTADO VAZIO: Nenhuma pendência ou lembrete */}
            {pendencias.length === 0 && lembretes.length === 0 && (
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

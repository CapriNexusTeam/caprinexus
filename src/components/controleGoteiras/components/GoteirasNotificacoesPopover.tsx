// src/components/controleGoteiras/components/GoteirasNotificacoesPopover.tsx
// Componente de Notificações Exclusivas do Módulo de Pluviometria e Goteiras com Controle Individual por Usuário

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
  Bell, 
  Lightbulb, 
  CheckCircle2, 
  Clock, 
  ChevronRight, 
  X, 
  CloudRain, 
  Droplets,
  Layers,
  Check,
  CheckCheck
} from 'lucide-react';
import { GoteiraSugestao, GoteiraRecord, PluviometroRegistro, GoteiraLog } from '../types';
import { useAuth } from '../../../context/AuthContext';

export interface GoteirasNotificacoesPopoverProps {
  sugestoes: GoteiraSugestao[];
  recordsGoteiras?: GoteiraRecord[];
  recordsGoteirasCount?: number;
  goteirasPendentesCount?: number;
  ultimosRegistrosPluv?: PluviometroRegistro[];
  logs?: GoteiraLog[];
  onNavigateToTab: (tabId: 'painel_analise' | 'registro_goteiras' | 'sugestoes' | 'logs') => void;
}

interface ModuleNotification {
  id: string;
  tipo: 'SUGESTAO' | 'GOTEIRA' | 'CHUVA' | 'EVENTO';
  titulo: string;
  detalhes: string;
  subdetalhes?: string;
  dataHora: string;
  timestamp: number;
  targetTab: 'painel_analise' | 'registro_goteiras' | 'sugestoes' | 'logs';
}

export const GoteirasNotificacoesPopover: React.FC<GoteirasNotificacoesPopoverProps> = ({
  sugestoes = [],
  recordsGoteiras = [],
  ultimosRegistrosPluv = [],
  logs = [],
  onNavigateToTab
}) => {
  const { user } = useAuth();
  const currentUserId = user?.id || user?.email || user?.username || 'usuario_padrao';

  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Armazenamento individual de IDs lidos no LocalStorage por usuário (Item 17)
  const storageKey = `capri_nexus_read_notifs_goteiras_${currentUserId.replace(/[^a-zA-Z0-9_]/g, '_')}`;

  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Salva no LocalStorage sempre que a lista de lidas mudar
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(readIds));
    } catch (e) {
      console.warn('Erro ao salvar leituras no localStorage:', e);
    }
  }, [readIds, storageKey]);

  // Fecha o popover ao clicar fora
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

  // Construção consolidada de notificações EXCLUSIVAS do módulo (Item 16 e 18)
  const notifications = useMemo<ModuleNotification[]>(() => {
    const list: ModuleNotification[] = [];

    // 1. Sugestões do módulo
    sugestoes.forEach((s) => {
      const isPendente = s.status === 'PENDENTE';
      const ts = s.dataHoraIso ? new Date(s.dataHoraIso).getTime() : Date.now();

      list.push({
        id: `sug_${s.id}`,
        tipo: 'SUGESTAO',
        titulo: isPendente ? 'Sugestão Pendente' : 'Nova Sugestão',
        detalhes: s.sugestao,
        subdetalhes: `Onde se Aplica: ${s.ondeSeAplica || 'Geral'} | Por: ${s.criadoPor || 'Colaborador'}`,
        dataHora: `${s.data} ${s.hora ? `às ${s.hora}` : ''}`.trim(),
        timestamp: isNaN(ts) ? Date.now() : ts,
        targetTab: 'sugestoes'
      });
    });

    // 2. Apontamentos recentes de chuva
    ultimosRegistrosPluv.slice(0, 5).forEach((p) => {
      const ts = p.criadoEm ? new Date(p.criadoEm).getTime() : Date.now();
      list.push({
        id: `pluv_${p.id}`,
        tipo: 'CHUVA',
        titulo: `Novo Apontamento de Chuva (${p.volumeMm} mm)`,
        detalhes: p.observacoes ? `Observação: ${p.observacoes}` : `Medição de ${p.volumeMm} mm no pluviômetro`,
        subdetalhes: `Data: ${p.data}${p.hora ? ` | Hora: ${p.hora}` : ''}`,
        dataHora: p.data,
        timestamp: isNaN(ts) ? Date.now() : ts,
        targetTab: 'registro_goteiras'
      });
    });

    // 3. Goteiras recentes ou pendentes
    recordsGoteiras.slice(0, 8).forEach((r) => {
      const ts = r.criadoEm ? new Date(r.criadoEm).getTime() : Date.now() - 100000;
      list.push({
        id: `got_${r.id}`,
        tipo: 'GOTEIRA',
        titulo: `Goteira #${r.id} (${r.status})`,
        detalhes: `Local: ${r.localRua || 'Galpão'}${r.numeroTerca ? ` | Terça ${r.numeroTerca}` : ''}`,
        subdetalhes: `Prioridade: ${r.prioridade} | Posição: ${r.quadradoPosicao || '-'}`,
        dataHora: r.dataVerificacao || 'Recente',
        timestamp: isNaN(ts) ? Date.now() : ts,
        targetTab: 'registro_goteiras'
      });
    });

    // Ordenação decrescente: mais recentes primeiro
    return list.sort((a, b) => b.timestamp - a.timestamp);
  }, [sugestoes, ultimosRegistrosPluv, recordsGoteiras]);

  // Contagem de Não Lidas individual para este usuário (Item 17 e 18)
  const unreadCount = useMemo(() => {
    return notifications.filter(n => !readIds.includes(n.id)).length;
  }, [notifications, readIds]);

  // Marcar uma como lida
  const handleMarkAsRead = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!readIds.includes(id)) {
      setReadIds(prev => [...prev, id]);
    }
  };

  // Marcar todas como lidas
  const handleMarkAllAsRead = () => {
    const allIds = notifications.map(n => n.id);
    setReadIds(allIds);
  };

  // Abrir notificação: marca como lida e navega para a aba correta
  const handleNotificationClick = (item: ModuleNotification) => {
    handleMarkAsRead(item.id);
    setIsOpen(false);
    onNavigateToTab(item.targetTab);
  };

  return (
    <div className="relative" ref={popoverRef}>
      {/* Botão de Sino de Notificação */}
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className={`relative p-2 rounded-xl transition-all flex items-center justify-center cursor-pointer border ${
          isOpen
            ? 'bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border-cyan-500/40 ring-2 ring-cyan-500/20'
            : unreadCount > 0
            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/20'
            : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200/90 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/90'
        }`}
        title={`Notificações de Pluviometria e Goteiras (${unreadCount} não lida${unreadCount === 1 ? '' : 's'})`}
        aria-label="Notificações do módulo"
      >
        <Bell size={18} className={unreadCount > 0 ? 'text-amber-500 dark:text-amber-400 fill-amber-500/20' : ''} />
        
        {/* Indicador de Notificação Pendente (Item 17 e 18) */}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-4 w-4 bg-amber-500 text-slate-950 font-black text-[9px] items-center justify-center shadow-xs">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          </span>
        )}
      </button>

      {/* Popover Suspenso de Notificações - Responsivo para Mobile (Item 22) */}
      {isOpen && (
        <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-20 sm:top-full mt-1.5 w-auto sm:w-96 max-w-[calc(100vw-1.5rem)] sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl z-[99999] overflow-hidden flex flex-col max-h-[82vh] sm:max-h-[500px] animate-scale-in">
          {/* Cabeçalho do Popover */}
          <div className="bg-gradient-to-r from-slate-900 to-slate-850 dark:from-slate-950 dark:to-slate-900 p-3.5 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center border border-cyan-500/30">
                <Bell size={15} />
              </div>
              <div>
                <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                  Notificações do Módulo
                  {unreadCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-md bg-amber-500 text-slate-950 text-[9px] font-black">
                      {unreadCount} nova{unreadCount === 1 ? '' : 's'}
                    </span>
                  )}
                </h4>
                <p className="text-[10px] text-slate-400">
                  Eventos de Pluviometria, Goteiras e Sugestões
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllAsRead}
                  className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold text-slate-200 transition flex items-center gap-1 cursor-pointer"
                  title="Marcar todas como lidas"
                >
                  <CheckCheck size={12} />
                  <span>Ler todas</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer"
                title="Fechar"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Lista com Rolagem Interna sem Quebra no Mobile (Item 22) */}
          <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 flex-1 custom-scrollbar">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                <Bell size={24} className="mx-auto mb-2 opacity-40 text-slate-400" />
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Nenhuma notificação recente
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Novos eventos do módulo aparecerão aqui.
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const isRead = readIds.includes(item.id);

                return (
                  <div
                    key={item.id}
                    onClick={() => handleNotificationClick(item)}
                    className={`p-3 transition-colors cursor-pointer text-left relative flex items-start gap-2.5 ${
                      !isRead
                        ? 'bg-amber-50/60 dark:bg-amber-950/20 hover:bg-amber-100/60 dark:hover:bg-amber-950/30'
                        : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    {/* Ícone de Tipo */}
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      item.tipo === 'SUGESTAO'
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        : item.tipo === 'CHUVA'
                        ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                        : 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400'
                    }`}>
                      {item.tipo === 'SUGESTAO' && <Lightbulb size={15} />}
                      {item.tipo === 'CHUVA' && <Droplets size={15} />}
                      {item.tipo === 'GOTEIRA' && <CloudRain size={15} />}
                      {item.tipo === 'EVENTO' && <Layers size={15} />}
                    </div>

                    {/* Conteúdo Textual */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className={`text-xs font-black truncate ${
                          !isRead ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'
                        }`}>
                          {item.titulo}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">
                          {item.dataHora}
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-snug line-clamp-2 break-words">
                        {item.detalhes}
                      </p>

                      {item.subdetalhes && (
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                          {item.subdetalhes}
                        </p>
                      )}

                      {/* Botão de Marcar como Lida / Indicador de Lida (Item 18) */}
                      <div className="mt-2 flex items-center justify-between gap-2">
                        {!isRead ? (
                          <button
                            type="button"
                            onClick={(e) => handleMarkAsRead(item.id, e)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 hover:bg-amber-500/30 text-amber-800 dark:text-amber-300 text-[10px] font-extrabold transition cursor-pointer"
                          >
                            <Check size={11} />
                            <span>Marcar como lida</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 font-medium">
                            <CheckCircle2 size={11} className="text-emerald-500" />
                            <span>Lida</span>
                          </span>
                        )}

                        <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-bold hover:underline flex items-center gap-0.5">
                          <span>Ver</span>
                          <ChevronRight size={11} />
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

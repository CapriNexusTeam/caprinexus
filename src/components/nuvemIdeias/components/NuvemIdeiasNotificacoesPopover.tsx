import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
  Bell, 
  Check, 
  X, 
  Lightbulb, 
  Calendar, 
  User, 
  Building2, 
  CheckCheck,
  Clock,
  Sparkles
} from 'lucide-react';
import { NuvemIdeiaItem } from '../../../types';
import { normalizarStatusIdeia, STATUS_CONFIG } from '../types';
import { useAuth } from '../../../context/AuthContext';

export interface NuvemIdeiasNotificacoesPopoverProps {
  ideias?: NuvemIdeiaItem[];
  onSelectIdeia?: (ideia: NuvemIdeiaItem) => void;
  onNavigateToTab?: (tabId: string) => void;
}

export const NuvemIdeiasNotificacoesPopover: React.FC<NuvemIdeiasNotificacoesPopoverProps> = ({
  ideias = [],
  onSelectIdeia,
  onNavigateToTab
}) => {
  const { user } = useAuth();
  const currentUserId = user?.id || user?.email || user?.username || 'usuario_ideias';

  const [isOpen, setIsOpen] = useState(false);
  const [apenasNaoLidas, setApenasNaoLidas] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [popoverCoords, setPopoverCoords] = useState<{ top: number; right: number }>({ top: 80, right: 24 });

  // IDs lidos salvos no localStorage
  const readStorageKey = `nuvem_ideias_notifs_read_${currentUserId}`;
  const [readIds, setReadIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(readStorageKey);
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch (_) {
      return new Set();
    }
  });

  const saveReadIds = (newSet: Set<string>) => {
    setReadIds(newSet);
    try {
      localStorage.setItem(readStorageKey, JSON.stringify(Array.from(newSet)));
    } catch (_) {}
  };

  const updatePopoverCoords = () => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const distanceFromRight = window.innerWidth - rect.right;
      setPopoverCoords({
        top: rect.bottom + 8,
        right: Math.max(12, distanceFromRight)
      });
    }
  };

  // Notificações contextuais derivadas dos eventos reais de ideias
  const notifications = useMemo(() => {
    return ideias.map(item => {
      const st = normalizarStatusIdeia(item.status);
      const isNova = st === 'NOVA';
      const isEmAnalise = st === 'EM_ANALISE';
      const isAprovada = st === 'APROVADA';
      const isImplementada = st === 'IMPLEMENTADA';

      let titulo = `Ideia: ${item.setor}`;
      let mensagem = `${item.colaborador}: "${item.ideia.substring(0, 75)}${item.ideia.length > 75 ? '...' : ''}"`;
      let tipo = 'info';

      if (isNova) {
        titulo = `Nova Ideia Cadastrada • ${item.setor}`;
        tipo = 'nova';
      } else if (isEmAnalise) {
        titulo = `Ideia em Análise • ${item.setor}`;
        tipo = 'analise';
      } else if (isAprovada) {
        titulo = `Ideia Aprovada • ${item.setor}`;
        tipo = 'aprovada';
      } else if (isImplementada) {
        titulo = `Ideia Implementada com Sucesso!`;
        tipo = 'implementada';
      }

      const notifId = `notif-${item.id}-${st}`;
      const isRead = readIds.has(notifId);

      return {
        id: notifId,
        ideiaId: item.id,
        rawItem: item,
        titulo,
        mensagem,
        data: item.data,
        isRead,
        tipo,
        status: st
      };
    }).sort((a, b) => b.data.localeCompare(a.data));
  }, [ideias, readIds]);

  const unreadCount = useMemo(() => {
    return notifications.filter(n => !n.isRead).length;
  }, [notifications]);

  const displayedNotifications = useMemo(() => {
    if (apenasNaoLidas) {
      return notifications.filter(n => !n.isRead);
    }
    return notifications.slice(0, 30);
  }, [notifications, apenasNaoLidas]);

  const handleMarkAsRead = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const next = new Set(readIds);
    next.add(id);
    saveReadIds(next);
  };

  const handleMarkAllAsRead = () => {
    const next = new Set(readIds);
    notifications.forEach(n => next.add(n.id));
    saveReadIds(next);
  };

  // Fechar popover com clique externo
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current && 
        !popoverRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  return (
    <div className="relative inline-block">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          updatePopoverCoords();
          setIsOpen(!isOpen);
        }}
        className={`relative p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-center ${
          isOpen
            ? 'bg-amber-500 text-slate-950 border-amber-600 shadow-sm'
            : 'bg-white/80 dark:bg-slate-900/80 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-xs'
        }`}
        title="Notificações da Nuvem de Ideias"
        aria-label="Notificações"
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-amber-500 text-slate-950 text-[10px] font-black rounded-full flex items-center justify-center ring-2 ring-white dark:ring-slate-900 shadow-xs animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div 
          ref={popoverRef}
          style={{ top: `${popoverCoords.top}px`, right: `${popoverCoords.right}px` }}
          className="fixed z-[250] w-[92vw] sm:w-96 max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden animate-scale-up"
        >
          {/* Header */}
          <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <Bell size={15} />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Notificações do Módulo
                </h4>
                <p className="text-[10px] text-slate-400">
                  {unreadCount} não lida(s) de {notifications.length} eventos
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllAsRead}
                  className="px-2 py-1 text-[10px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                  title="Marcar todas como lidas"
                >
                  Ler todas
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {/* Filtro: Todas | Não Lidas */}
          <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] bg-slate-50/50 dark:bg-slate-900/50">
            <span className="font-semibold text-slate-500">Exibir:</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setApenasNaoLidas(false)}
                className={`px-2 py-0.5 rounded-md font-bold cursor-pointer ${
                  !apenasNaoLidas 
                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300' 
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                Todas
              </button>
              <button
                type="button"
                onClick={() => setApenasNaoLidas(true)}
                className={`px-2 py-0.5 rounded-md font-bold cursor-pointer ${
                  apenasNaoLidas 
                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300' 
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                Não Lidas ({unreadCount})
              </button>
            </div>
          </div>

          {/* Lista de Notificações com scroll fino */}
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-slate-800">
            {displayedNotifications.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                Nenhuma notificação {apenasNaoLidas ? 'não lida' : ''} no momento.
              </div>
            ) : (
              displayedNotifications.map(n => (
                <div
                  key={n.id}
                  onClick={() => {
                    handleMarkAsRead(n.id);
                    if (onSelectIdeia) onSelectIdeia(n.rawItem);
                    if (onNavigateToTab) onNavigateToTab('banco_ideias');
                    setIsOpen(false);
                  }}
                  className={`p-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer flex items-start gap-2.5 ${
                    !n.isRead ? 'bg-amber-50/40 dark:bg-amber-950/15' : ''
                  }`}
                >
                  <div className={`p-1.5 rounded-xl shrink-0 mt-0.5 ${
                    n.status === 'IMPLEMENTADA'
                      ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                      : n.status === 'APROVADA'
                        ? 'bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400'
                        : 'bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400'
                  }`}>
                    <Lightbulb size={14} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-xs text-slate-800 dark:text-slate-200 truncate">
                        {n.titulo}
                      </span>
                      {!n.isRead && (
                        <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 mt-0.5">
                      {n.mensagem}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                      <span>{n.data.includes('-') ? n.data.split('-').reverse().join('/') : n.data}</span>
                      <button
                        type="button"
                        onClick={(e) => handleMarkAsRead(n.id, e)}
                        className="hover:underline font-semibold text-slate-500"
                      >
                        {n.isRead ? 'Lida' : 'Marcar como lida'}
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

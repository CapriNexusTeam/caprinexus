// src/components/classificacao/components/QualilabNotificacoesPopover.tsx
// Componente de Notificações Exclusivo do Registro Operacional (QUALILAB)

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  Bell, 
  Lightbulb, 
  CheckCircle2, 
  ChevronRight, 
  X, 
  Coffee,
  Check, 
  CheckCheck, 
  Inbox, 
  Trash2, 
  MoreVertical, 
  Settings, 
  AlertTriangle, 
  Radio, 
  Clock, 
  Sparkles,
  FileSpreadsheet
} from 'lucide-react';
import { 
  QualilabSugestao, 
  QualilabApontamento, 
  QualilabLog,
  QualilabNotificacaoItem,
  QualilabSubTab
} from '../qualilabTypes';
import { NotificacaoFrequencia } from '../types';
import { formatarDataBr } from '../calculations';
import { useAuth } from '../../../context/AuthContext';
import { useNotify } from '../../../context/NotificationContext';

export interface QualilabNotificacoesPopoverProps {
  notificacoesDb?: QualilabNotificacaoItem[];
  onDeleteNotificacao?: (id: string) => Promise<void>;
  onClearNotificacoes?: () => Promise<void>;
  sugestoes?: QualilabSugestao[];
  apontamentos?: QualilabApontamento[];
  logs?: QualilabLog[];
  onNavigateToTab: (subTab: QualilabSubTab) => void;
}

interface NotifModuleConfig {
  frequencia: NotificacaoFrequencia;
  permitirDesktop: boolean;
}

export const QualilabNotificacoesPopover: React.FC<QualilabNotificacoesPopoverProps> = ({
  notificacoesDb = [],
  onDeleteNotificacao,
  onClearNotificacoes,
  sugestoes = [],
  apontamentos = [],
  logs = [],
  onNavigateToTab
}) => {
  const { user } = useAuth();
  const { notify } = useNotify();
  const currentUserId = user?.id || user?.email || user?.username || 'usuario_padrao';

  const [isOpen, setIsOpen] = useState(false);
  const [apenasNaoLidas, setApenasNaoLidas] = useState(false);
  const [showConfigMenu, setShowConfigMenu] = useState(false);
  const [showConfirmClearModal, setShowConfirmClearModal] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const configMenuRef = useRef<HTMLDivElement>(null);
  const threeDotsButtonRef = useRef<HTMLButtonElement>(null);
  const [menuCoords, setMenuCoords] = useState<{ top: number; right: number } | null>(null);
  const [popoverCoords, setPopoverCoords] = useState<{ top: number; right: number }>({ top: 80, right: 24 });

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

  useEffect(() => {
    if (!isOpen) return;
    updatePopoverCoords();
    const handleScrollOrResize = () => {
      updatePopoverCoords();
    };
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setShowConfigMenu(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Chave individual por usuário para salvar a preferência de notificação do Qualilab
  const userConfigStorageKey = useMemo(() => {
    return `capri_nexus_notif_config_qualilab_${currentUserId.replace(/[^a-zA-Z0-9_]/g, '_')}`;
  }, [currentUserId]);

  // Configurações do Módulo com Padrão Inicial: INSTANTÂNEA
  const [moduleConfig, setModuleConfig] = useState<NotifModuleConfig>(() => {
    try {
      const savedKey = `capri_nexus_notif_config_qualilab_${currentUserId.replace(/[^a-zA-Z0-9_]/g, '_')}`;
      const saved = localStorage.getItem(savedKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.frequencia) return parsed;
      }
    } catch {}
    return {
      frequencia: 'Instantanea',
      permitirDesktop: false
    };
  });

  const handleUpdateConfig = (updates: Partial<NotifModuleConfig>) => {
    setModuleConfig(prev => {
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem(userConfigStorageKey, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const FREQUENCIA_OPTIONS: { id: NotificacaoFrequencia; label: string; desc: string }[] = useMemo(() => [
    {
      id: 'Instantanea',
      label: 'Instantânea',
      desc: 'Alertas imediatos em tempo real ao ocorrerem mudanças no Registro Operacional'
    },
    {
      id: 'Periodica',
      label: 'Periódica',
      desc: 'Alertas consolidados em intervalos periódicos'
    },
    {
      id: 'Nunca',
      label: 'Nunca',
      desc: 'Desativar avisos e notificações deste módulo'
    }
  ], []);

  const handleToggleConfigMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (showConfigMenu) {
      setShowConfigMenu(false);
    } else {
      if (threeDotsButtonRef.current) {
        const rect = threeDotsButtonRef.current.getBoundingClientRect();
        const menuWidth = 320;
        const distanceFromRight = window.innerWidth - rect.right;
        const maxRight = Math.max(8, window.innerWidth - menuWidth - 8);
        const right = Math.min(Math.max(8, distanceFromRight - 4), maxRight);

        setMenuCoords({
          top: rect.bottom + 6,
          right: right
        });
      }
      setShowConfigMenu(true);
    }
  };

  const handleSelectFrequencia = (freq: NotificacaoFrequencia) => {
    handleUpdateConfig({ frequencia: freq });
    setShowConfigMenu(false);
    const labels: Record<NotificacaoFrequencia, string> = {
      Instantanea: 'Instantânea',
      Periodica: 'Periódica',
      Nunca: 'Nunca'
    };
    notify.success(`Frequência de notificações do Registro Operacional: ${labels[freq]}`);
  };

  // Fecha o menu de 3 pontos em resize ou scroll
  useEffect(() => {
    if (!showConfigMenu) return;
    const handleClose = () => setShowConfigMenu(false);
    window.addEventListener('resize', handleClose);
    window.addEventListener('scroll', handleClose, true);
    return () => {
      window.removeEventListener('resize', handleClose);
      window.removeEventListener('scroll', handleClose, true);
    };
  }, [showConfigMenu]);

  // Armazenamento individual de IDs lidos no LocalStorage por usuário
  const storageKey = `capri_nexus_read_notifs_qualilab_${currentUserId.replace(/[^a-zA-Z0-9_]/g, '_')}`;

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

  // Fecha o popover ao clicar fora no desktop
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setShowConfigMenu(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Consolidação de todas as notificações do Registro Operacional
  const allNotifications = useMemo(() => {
    const list: QualilabNotificacaoItem[] = [];

    // 1. Notificações persistidas no banco
    notificacoesDb.forEach(n => {
      list.push(n);
    });

    // 2. Sugestões Pendentes
    sugestoes
      .filter(s => s.status === 'PENDENTE')
      .forEach(s => {
        const id = `sug-ql-${s.id}`;
        if (!list.some(x => x.id === id)) {
          const ts = s.dataHoraIso ? new Date(s.dataHoraIso).getTime() : Date.now();
          list.push({
            id,
            tipo: 'SUGESTAO',
            titulo: 'Sugestão Pendente — Registro Operacional',
            detalhes: `"${s.sugestao.substring(0, 55)}${s.sugestao.length > 55 ? '...' : ''}"`,
            subdetalhes: `Onde: ${s.ondeSeAplica} • Autor: ${s.criadoPor}`,
            dataHora: `${s.data} às ${s.hora}`,
            timestamp: isNaN(ts) ? Date.now() : ts,
            targetSubTab: 'sugestoes'
          });
        }
      });

    // 3. Apontamentos Não Conformes ou Atrasados
    const hoje = new Date().toISOString().split('T')[0];
    apontamentos
      .filter(a => a.status !== 'Concluído' && (a.naoConforme || (a.prazo && a.prazo < hoje)))
      .forEach(a => {
        const id = `alerta-ql-${a.id}`;
        if (!list.some(x => x.id === id)) {
          const isAtrasado = a.prazo && a.prazo < hoje;
          list.push({
            id,
            tipo: 'AVISO',
            titulo: isAtrasado ? `Apontamento em Atraso (${a.categoria})` : `Alerta de Não Conformidade (${a.categoria})`,
            detalhes: `Lote/Ref: ${a.loteRef} • ${a.subtipo} • Resp: ${a.responsavel}`,
            subdetalhes: `Prazo: ${formatarDataBr(a.prazo)} • Status: ${a.status}`,
            dataHora: formatarDataBr(a.dataEntrada),
            timestamp: a.criadoEm ? new Date(a.criadoEm).getTime() : Date.now(),
            targetSubTab: 'registro'
          });
        }
      });

    // 4. Apontamentos Em Andamento Recentes
    apontamentos
      .filter(a => a.status === 'Em Andamento')
      .slice(0, 8)
      .forEach(a => {
        const id = `andamento-ql-${a.id}`;
        if (!list.some(x => x.id === id)) {
          list.push({
            id,
            tipo: 'REGISTRO',
            titulo: `Tarefa em Andamento: ${a.categoria}`,
            detalhes: `Lote ${a.loteRef} (${a.fornecedorCliente || 'Sem cliente'})`,
            subdetalhes: `Resp: ${a.responsavel} • Entrada: ${formatarDataBr(a.dataEntrada)}`,
            dataHora: formatarDataBr(a.dataEntrada),
            timestamp: a.criadoEm ? new Date(a.criadoEm).getTime() : Date.now(),
            targetSubTab: 'registro'
          });
        }
      });

    return list.sort((a, b) => b.timestamp - a.timestamp);
  }, [notificacoesDb, sugestoes, apontamentos]);

  // Lista filtrada
  const displayedNotifications = useMemo(() => {
    if (apenasNaoLidas) {
      return allNotifications.filter(n => !readIds.includes(n.id) && !n.lida);
    }
    return allNotifications;
  }, [allNotifications, apenasNaoLidas, readIds]);

  const unreadCount = useMemo(() => {
    return allNotifications.filter(n => !readIds.includes(n.id) && !n.lida).length;
  }, [allNotifications, readIds]);

  const handleToggleLida = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (readIds.includes(id)) {
      setReadIds(prev => prev.filter(x => x !== id));
    } else {
      setReadIds(prev => [...prev, id]);
    }
  };

  const handleMarkAllAsRead = () => {
    const allIds = allNotifications.map(n => n.id);
    setReadIds(allIds);
    notify.success('Todas as notificações do Registro Operacional foram marcadas como lidas.');
  };

  const handleDeleteItem = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      if (onDeleteNotificacao) {
        await onDeleteNotificacao(id);
      }
      setReadIds(prev => prev.filter(x => x !== id));
      notify.success('Notificação removida.');
    } catch (_) {
      notify.error('Erro ao remover notificação.');
    }
  };

  const handleConfirmClearAll = async () => {
    try {
      if (onClearNotificacoes) {
        await onClearNotificacoes();
      }
      setReadIds([]);
      setShowConfirmClearModal(false);
      setShowConfigMenu(false);
      notify.success('Histórico de notificações limpo com sucesso.');
    } catch (_) {
      notify.error('Erro ao limpar histórico de notificações.');
    }
  };

  const getTipoIcon = (tipo: string) => {
    switch (tipo) {
      case 'SUGESTAO':
        return <Lightbulb size={14} className="text-purple-500" />;
      case 'AVISO':
        return <AlertTriangle size={14} className="text-amber-500" />;
      case 'CADASTRO':
        return <Coffee size={14} className="text-teal-500" />;
      default:
        return <Coffee size={14} className="text-blue-500" />;
    }
  };

  return (
    <div className="relative inline-flex items-center">
      {/* Botão Sino do Cabeçalho */}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          setIsOpen(!isOpen);
          setShowConfigMenu(false);
        }}
        className={`relative p-2 sm:p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-center ${
          isOpen
            ? 'bg-amber-500 text-slate-950 border-amber-600 shadow-md shadow-amber-500/20'
            : 'bg-white/80 dark:bg-slate-900/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-slate-800 shadow-xs'
        }`}
        title="Notificações do Registro Operacional"
        aria-label="Notificações do Registro Operacional"
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-red-600 text-white font-mono text-[10px] font-black shadow-xs animate-in zoom-in-50">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Popover em Portal (Garante sobreposição absoluta sobre toda a tela) */}
      {isOpen && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[99995] pointer-events-none flex items-center justify-center p-3 sm:p-0 sm:block sm:inset-auto">
          {/* Backdrop para fechar e dar foco */}
          <div 
            className="fixed inset-0 z-0 bg-slate-950/65 backdrop-blur-xs sm:bg-transparent pointer-events-auto"
            onClick={() => {
              setIsOpen(false);
              setShowConfigMenu(false);
            }}
            aria-hidden="true"
          />

          <div 
            ref={popoverRef}
            style={
              typeof window !== 'undefined' && window.innerWidth >= 640
                ? {
                    position: 'fixed',
                    top: `${popoverCoords.top}px`,
                    right: `${popoverCoords.right}px`,
                    zIndex: 99999
                  }
                : undefined
            }
            className="relative sm:fixed z-10 w-full max-w-sm sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl shadow-2xl p-4 text-slate-800 dark:text-slate-100 select-none animate-in fade-in zoom-in-95 duration-150 backdrop-blur-md pointer-events-auto"
            onClick={(e) => e.stopPropagation()}
          >
          {/* Header do Popover */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Bell size={14} />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  Notificações do Registro Operacional
                </h4>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {unreadCount} não lida{unreadCount !== 1 ? 's' : ''} • Frequência: {moduleConfig.frequencia}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {/* Menu de 3 Pontos */}
              <button
                ref={threeDotsButtonRef}
                type="button"
                onClick={handleToggleConfigMenu}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                title="Opções de Notificação"
              >
                <MoreVertical size={16} />
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Menu Suspenso de Configurações (3 Pontos) */}
          {showConfigMenu && (
            <div className="p-3 my-2 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 text-xs space-y-2 animate-in fade-in">
              <div className="font-bold text-slate-700 dark:text-slate-300 text-[11px] uppercase tracking-wider">
                Frequência de Notificações
              </div>
              <div className="space-y-1">
                {FREQUENCIA_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectFrequencia(opt.id)}
                    className={`w-full text-left p-2 rounded-xl text-xs flex items-center justify-between transition cursor-pointer ${
                      moduleConfig.frequencia === opt.id
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : 'hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {moduleConfig.frequencia === opt.id && <Check size={14} />}
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowConfirmClearModal(true)}
                  className="w-full text-left p-2 rounded-xl text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-2 cursor-pointer font-semibold"
                >
                  <Trash2 size={13} />
                  <span>Limpar todo o histórico de notificações</span>
                </button>
              </div>
            </div>
          )}

          {/* Barra de Ações Rápidas: Filtro de não lidas e Marcar todas como lidas */}
          <div className="flex items-center justify-between py-2 text-xs text-slate-600 dark:text-slate-400">
            <label className="flex items-center gap-1.5 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={apenasNaoLidas}
                onChange={(e) => setApenasNaoLidas(e.target.checked)}
                className="rounded text-amber-600 focus:ring-amber-500"
              />
              <span>Mostrar apenas não lidas</span>
            </label>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck size={13} />
                <span>Marcar todas como lidas</span>
              </button>
            )}
          </div>

          {/* Lista de Notificações com Scroll */}
          <div className="max-h-[360px] overflow-y-auto space-y-1.5 pr-1 divide-y divide-slate-100 dark:divide-slate-800/60">
            {displayedNotifications.length === 0 ? (
              <div className="py-10 text-center text-slate-400 dark:text-slate-500">
                <Inbox size={28} className="mx-auto mb-1.5 opacity-40" />
                <p className="text-xs">Nenhuma notificação no Registro Operacional</p>
              </div>
            ) : (
              displayedNotifications.map((notif) => {
                const isLida = readIds.includes(notif.id) || !!notif.lida;

                return (
                  <div
                    key={notif.id}
                    onClick={() => {
                      handleToggleLida(notif.id);
                      if (notif.targetSubTab) {
                        onNavigateToTab(notif.targetSubTab);
                        setIsOpen(false);
                      }
                    }}
                    className={`pt-2 first:pt-0 p-2 rounded-xl transition cursor-pointer flex items-start gap-2.5 ${
                      isLida
                        ? 'opacity-70 hover:opacity-100 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        : 'bg-amber-50/50 dark:bg-amber-950/20 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                    }`}
                  >
                    {/* Indicador de Leitura (Bolinha) */}
                    <button
                      type="button"
                      onClick={(e) => handleToggleLida(notif.id, e)}
                      className="mt-1 shrink-0 p-0.5 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700"
                      title={isLida ? "Marcar como não lida" : "Marcar como lida"}
                    >
                      <span className={`block w-2.5 h-2.5 rounded-full ${
                        isLida ? 'bg-slate-300 dark:bg-slate-700' : 'bg-amber-500 shadow-xs shadow-amber-500/50'
                      }`} />
                    </button>

                    {/* Ícone */}
                    <div className="mt-0.5 shrink-0">
                      {getTipoIcon(notif.tipo)}
                    </div>

                    {/* Conteúdo */}
                    <div className="flex-1 min-w-0 text-xs">
                      <div className="flex items-center justify-between gap-1">
                        <span className={`font-bold truncate ${isLida ? 'text-slate-700 dark:text-slate-300' : 'text-slate-900 dark:text-white'}`}>
                          {notif.titulo}
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {notif.dataHora}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 mt-0.5">
                        {notif.detalhes}
                      </p>

                      {notif.subdetalhes && (
                        <p className="text-[10px] text-slate-400 mt-0.5 font-medium truncate">
                          {notif.subdetalhes}
                        </p>
                      )}
                    </div>

                    {/* Excluir */}
                    <button
                      type="button"
                      onClick={(e) => handleDeleteItem(notif.id, e)}
                      className="mt-0.5 p-1 rounded-lg text-slate-300 hover:text-red-500 dark:text-slate-600 dark:hover:text-red-400 opacity-0 group-hover:opacity-100 hover:opacity-100 transition"
                      title="Excluir notificação"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
        </div>,
        document.body
      )}

      {/* Modal de Confirmação para Limpar Histórico */}
      {showConfirmClearModal && (
        <div 
          className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs select-none"
          onClick={() => setShowConfirmClearModal(false)}
        >
          <div 
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 text-slate-800 dark:text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 text-red-600 dark:text-red-400 mb-3 font-bold text-sm">
              <Trash2 size={18} />
              <span>Limpar Histórico de Notificações</span>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 mb-4">
              Esta ação excluirá definitivamente as notificações do Registro Operacional do banco de dados. Deseja prosseguir?
            </p>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowConfirmClearModal(false)}
                className="px-3 py-1.5 text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={handleConfirmClearAll}
                className="px-4 py-1.5 text-xs font-bold bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-md transition"
              >
                Confirmar Limpeza
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

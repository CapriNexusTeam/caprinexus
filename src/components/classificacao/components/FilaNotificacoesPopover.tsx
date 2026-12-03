// src/components/classificacao/components/FilaNotificacoesPopover.tsx
// Componente de Notificações Exclusivo do Módulo de Fila de Maquinação
// Inclui: Filtro de não lidas (checkbox), marcador individual circular (bolinha), marcar todas,
// limpeza de histórico do banco com confirmação, exclusão individual do banco e menu de configurações (⋮).

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  Bell, 
  Lightbulb, 
  CheckCircle2, 
  ChevronRight, 
  X, 
  Layers,
  Check,
  CheckCheck,
  Inbox,
  Trash2,
  MoreVertical,
  Settings,
  AlertTriangle,
  Radio,
  PlayCircle,
  Clock,
  Sparkles
} from 'lucide-react';
import { 
  FilaSugestao, 
  GuiaRebeneficio, 
  FilaLog,
  FilaNotificacaoItem,
  NotificacaoFrequencia,
  FilaSubTab
} from '../types';
import { formatarDataHoraBR } from '../calculations';
import { useAuth } from '../../../context/AuthContext';
import { useNotify } from '../../../context/NotificationContext';

export interface FilaNotificacoesPopoverProps {
  notificacoesDb?: FilaNotificacaoItem[];
  onDeleteNotificacao?: (id: string) => Promise<void>;
  onClearNotificacoes?: () => Promise<void>;
  sugestoes?: FilaSugestao[];
  guias?: GuiaRebeneficio[];
  logs?: FilaLog[];
  onNavigateToTab: (subTab: FilaSubTab) => void;
}

interface NotifModuleConfig {
  frequencia: NotificacaoFrequencia;
  permitirDesktop: boolean;
}

export const FilaNotificacoesPopover: React.FC<FilaNotificacoesPopoverProps> = ({
  notificacoesDb = [],
  onDeleteNotificacao,
  onClearNotificacoes,
  sugestoes = [],
  guias = [],
  logs = [],
  onNavigateToTab
}) => {
  const { user } = useAuth();
  const { notify } = useNotify();
  const currentUserId = user?.id || user?.email || user?.username || 'usuario_padrao';

  const [isOpen, setIsOpen] = useState(false);
  const [apenasNaoLidas, setApenasNaoLidas] = useState(true);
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

  // Chave individual por usuário para salvar a preferência de notificação da Fila
  const userConfigStorageKey = useMemo(() => {
    return `capri_nexus_notif_config_rebeneficio_${currentUserId.replace(/[^a-zA-Z0-9_]/g, '_')}`;
  }, [currentUserId]);

  // Configurações do Módulo com Padrão Inicial: INSTANTÂNEA
  const [moduleConfig, setModuleConfig] = useState<NotifModuleConfig>(() => {
    try {
      const savedKey = `capri_nexus_notif_config_rebeneficio_${currentUserId.replace(/[^a-zA-Z0-9_]/g, '_')}`;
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
      desc: 'Alertas imediatos em tempo real ao ocorrerem mudanças na Fila'
    },
    {
      id: 'Periodica',
      label: 'Periódica',
      desc: 'Alertas consolidados em intervalos periódicos'
    },
    {
      id: 'Nunca',
      label: 'Nunca',
      desc: 'Desativar avisos e notificações desta Fila'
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
    notify.success(`Frequência de notificações da Fila definida como: ${labels[freq]}`);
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
  const storageKey = `capri_nexus_read_notifs_rebeneficio_${currentUserId.replace(/[^a-zA-Z0-9_]/g, '_')}`;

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

  // Consolidação de todas as notificações do módulo de Fila de Maquinação
  const allNotifications = useMemo(() => {
    const list: FilaNotificacaoItem[] = [];

    // 1. Notificações persistidas no banco
    notificacoesDb.forEach(n => {
      list.push(n);
    });

    // 2. Notificações dinâmicas de Sugestões Pendentes
    sugestoes
      .filter(s => s.status === 'PENDENTE')
      .forEach(s => {
        const id = `sug-${s.id}`;
        if (!list.some(x => x.id === id)) {
          const ts = s.dataHoraIso ? new Date(s.dataHoraIso).getTime() : Date.now();
          list.push({
            id,
            tipo: 'SUGESTAO',
            titulo: `Sugestão Pendente na Fila`,
            detalhes: `"${s.sugestao.substring(0, 55)}${s.sugestao.length > 55 ? '...' : ''}"`,
            subdetalhes: `Onde: ${s.ondeSeAplica} • Autor: ${s.criadoPor}`,
            dataHora: formatarDataHoraBR(s.dataHoraIso || s.data, s.hora),
            timestamp: isNaN(ts) ? Date.now() : ts,
            targetSubTab: 'sugestoes'
          });
        }
      });

    // 3. Guias com alerta de Limpeza de Linha
    guias
      .filter(g => g.necessarioLimparLinha && (g.status === 'Pendente' || g.status === 'Em execução'))
      .forEach(g => {
        const id = `limpeza-${g.id}`;
        if (!list.some(x => x.id === id)) {
          list.push({
            id,
            tipo: 'AVISO',
            titulo: g.tipoLimpezaQualidade === 'completa' ? 'Limpeza Completa Obrigatória' : 'Limpeza Padrão Obrigatória',
            detalhes: `Guia #${g.numeroGuia} (${g.depositante}) exige ${g.tipoLimpezaQualidade === 'completa' ? 'Limpeza Completa' : 'Limpeza Padrão'} prévia da linha.`,
            subdetalhes: `Sacas: ${g.quantidadeSacas.toLocaleString('pt-BR')} • Status: ${g.status}`,
            dataHora: formatarDataHoraBR(g.atualizadoEm || g.criadoEm),
            timestamp: g.criadoEm ? new Date(g.criadoEm).getTime() : Date.now(),
            targetSubTab: 'sequencia_fila'
          });
        }
      });

    // 4. Guia em execução ativa
    const emExec = guias.filter(g => g.status === 'Em execução');
    emExec.forEach(g => {
      const id = `exec-${g.id}`;
      if (!list.some(x => x.id === id)) {
        list.push({
          id,
          tipo: 'FILA',
          titulo: `Guia em Execução`,
          detalhes: `Guia #${g.numeroGuia} - ${g.depositante} (${g.quantidadeSacas.toLocaleString('pt-BR')} sacas)`,
          subdetalhes: `Início: ${g.dataInicioProcessamento || '-'} • Prev. Término: ${g.previsaoTermino || '-'}`,
          dataHora: formatarDataHoraBR(g.dataInicioProcessamento || g.atualizadoEm),
          timestamp: g.atualizadoEm ? new Date(g.atualizadoEm).getTime() : Date.now(),
          targetSubTab: 'sequencia_fila'
        });
      }
    });

    return list.sort((a, b) => b.timestamp - a.timestamp);
  }, [notificacoesDb, sugestoes, guias]);

  // Lista filtrada segundo a opção "☑ Mostrar apenas não lidas"
  const displayedNotifications = useMemo(() => {
    if (apenasNaoLidas) {
      return allNotifications.filter(n => !readIds.includes(n.id) && !n.lida);
    }
    return allNotifications;
  }, [allNotifications, apenasNaoLidas, readIds]);

  const unreadCount = useMemo(() => {
    return allNotifications.filter(n => !readIds.includes(n.id) && !n.lida).length;
  }, [allNotifications, readIds]);

  // Marcar como lida individualmente via bolinha/indicador
  const handleToggleLida = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (readIds.includes(id)) {
      setReadIds(prev => prev.filter(x => x !== id));
    } else {
      setReadIds(prev => [...prev, id]);
    }
  };

  // Marcar todas como lidas
  const handleMarkAllAsRead = () => {
    const allIds = allNotifications.map(n => n.id);
    setReadIds(allIds);
    notify.success('Todas as notificações da Fila foram marcadas como lidas.');
  };

  // Exclusão individual de notificação do banco de dados
  const handleDeleteItem = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      if (onDeleteNotificacao) {
        await onDeleteNotificacao(id);
      }
      setReadIds(prev => prev.filter(x => x !== id));
      notify.success('Notificação removida.');
    } catch (err: any) {
      notify.error(`Erro ao excluir notificação: ${err.message}`);
    }
  };

  // Confirmação e Limpeza total do histórico de notificações
  const handleConfirmarLimpezaTotal = async () => {
    try {
      if (onClearNotificacoes) {
        await onClearNotificacoes();
      }
      setReadIds([]);
      setShowConfirmClearModal(false);
      notify.success('Histórico de notificações limpo com sucesso.');
    } catch (err: any) {
      notify.error(`Erro ao limpar notificações: ${err.message}`);
    }
  };

  // Abrir notificação: marca como lida e navega para a aba correta
  const handleNotificationClick = (item: FilaNotificacaoItem) => {
    if (!readIds.includes(item.id)) {
      setReadIds(prev => [...prev, item.id]);
    }
    setIsOpen(false);
    if (item.targetSubTab) {
      onNavigateToTab(item.targetSubTab);
    }
  };

  const renderIconForTipo = (tipo: string) => {
    switch (tipo) {
      case 'SUGESTAO':
        return <Lightbulb size={14} className="text-amber-500" />;
      case 'AVISO':
        return <AlertTriangle size={14} className="text-rose-500" />;
      case 'FILA':
      case 'GUIA':
        return <PlayCircle size={14} className="text-emerald-500" />;
      default:
        return <Layers size={14} className="text-amber-500" />;
    }
  };

  return (
    <div className="relative inline-block">
      {/* Botão de Disparo no Cabeçalho (Sino com Badge) */}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          if (!isOpen) {
            updatePopoverCoords();
            setIsOpen(true);
            setShowConfigMenu(false);
          } else {
            setIsOpen(false);
            setShowConfigMenu(false);
          }
        }}
        className={`relative p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-center ${
          isOpen
            ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-500/25'
            : unreadCount > 0
            ? 'bg-amber-500/20 text-amber-400 border-amber-500/40 hover:bg-amber-500/30'
            : 'bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 hover:text-white border-slate-700/80'
        }`}
        title={`Notificações da Fila de Maquinação (${unreadCount} não lida${unreadCount === 1 ? '' : 's'})`}
        aria-label="Abrir Notificações da Fila"
      >
        <Bell size={18} className={unreadCount > 0 && !isOpen ? 'animate-bounce' : ''} />

        {/* Badge Numérica de Não Lidas */}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 px-1.5 min-w-[18px] h-[18px] rounded-full bg-rose-600 text-white font-mono font-black text-[10px] flex items-center justify-center shadow-md animate-pulse">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Popover Card - Renderizado via createPortal diretamente no document.body (na frente de tudo) */}
      {isOpen && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[99995] pointer-events-none flex items-center justify-center p-3 sm:p-0 sm:block sm:inset-auto">
          {/* Backdrop: escuro com blur no mobile, transparente no desktop */}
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
                ? { top: `${popoverCoords.top}px`, right: `${popoverCoords.right}px` }
                : undefined
            }
            className="relative sm:fixed z-10 w-full max-w-sm sm:max-w-none sm:w-[440px] max-h-[85vh] sm:max-h-[80vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-scale-in text-slate-800 dark:text-slate-100 pointer-events-auto"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Central de Notificações da Fila"
          >
            {/* Cabeçalho do Popover */}
            <div className="bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 dark:from-slate-950 dark:to-slate-900 p-3.5 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30">
                <Bell size={15} />
              </div>
              <div>
                <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                  Notificações
                  {unreadCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-md bg-amber-500 text-slate-950 text-[9px] font-black">
                      {unreadCount} não lida{unreadCount === 1 ? '' : 's'}
                    </span>
                  )}
                </h4>
                <p className="text-[10px] text-slate-400">
                  Fila de Maquinação
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {/* Botão de 3 Pontos Verticais (⋮) para Configurações */}
              <button
                ref={threeDotsButtonRef}
                type="button"
                onClick={handleToggleConfigMenu}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  showConfigMenu ? 'bg-amber-500/30 text-amber-300' : 'hover:bg-white/10 text-slate-300 hover:text-white'
                }`}
                title="Configurações de Frequência"
              >
                <MoreVertical size={16} />
              </button>

              {/* Botão Fechar */}
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setShowConfigMenu(false);
                }}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer"
                title="Fechar"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Barra de Controle: Filtro de Não Lidas + Ações */}
          <div className="bg-slate-50 dark:bg-slate-850 px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
            {/* Opção: ☑ Mostrar apenas não lidas */}
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={apenasNaoLidas}
                onChange={(e) => setApenasNaoLidas(e.target.checked)}
                className="rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
              />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Mostrar apenas não lidas
              </span>
            </label>

            {/* Ações Coletivas */}
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllAsRead}
                  className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <CheckCheck size={13} />
                  <span>Marcar todas</span>
                </button>
              )}

              {allNotifications.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowConfirmClearModal(true)}
                  className="text-[11px] font-bold text-slate-500 hover:text-rose-600 transition flex items-center gap-1 cursor-pointer"
                  title="Limpar histórico"
                >
                  <Trash2 size={13} />
                  <span>Limpar</span>
                </button>
              )}
            </div>
          </div>

          {/* Lista de Notificações */}
          <div className="overflow-y-auto custom-scrollbar flex-1 divide-y divide-slate-100 dark:divide-slate-800">
            {displayedNotifications.length === 0 ? (
              <div className="p-8 text-center">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto mb-2">
                  <Inbox size={22} />
                </div>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {apenasNaoLidas ? 'Nenhuma notificação não lida' : 'Nenhuma notificação recente'}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Tudo em dia na Fila de Maquinação
                </p>
              </div>
            ) : (
              displayedNotifications.map((item) => {
                const isLida = readIds.includes(item.id) || item.lida === true;
                return (
                  <div
                    key={item.id}
                    onClick={() => handleNotificationClick(item)}
                    className={`p-3 sm:p-3.5 transition flex items-start gap-3 cursor-pointer group ${
                      isLida 
                        ? 'opacity-65 hover:opacity-100 hover:bg-slate-50 dark:hover:bg-slate-800/50' 
                        : 'bg-amber-50/40 dark:bg-amber-950/20 hover:bg-amber-50/80 dark:hover:bg-amber-950/30'
                    }`}
                  >
                    {/* Marcador Circular Individual (Bolinha) */}
                    <button
                      type="button"
                      onClick={(e) => handleToggleLida(item.id, e)}
                      className={`mt-1 w-3.5 h-3.5 rounded-full border transition cursor-pointer shrink-0 flex items-center justify-center ${
                        isLida
                          ? 'border-slate-300 dark:border-slate-600 bg-transparent hover:border-amber-500'
                          : 'border-amber-500 bg-amber-500 shadow-xs shadow-amber-500/50'
                      }`}
                      title={isLida ? 'Marcar como não lida' : 'Marcar como lida'}
                    >
                      {isLida && <span className="w-1 h-1 rounded-full bg-slate-400"></span>}
                    </button>

                    {/* Conteúdo da Notificação */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {renderIconForTipo(item.tipo)}
                          <h5 className={`text-xs font-bold truncate ${
                            isLida ? 'text-slate-700 dark:text-slate-300' : 'text-slate-900 dark:text-white font-black'
                          }`}>
                            {item.titulo}
                          </h5>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">
                          {item.dataHora}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                        {item.detalhes}
                      </p>

                      {item.subdetalhes && (
                        <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 truncate">
                          {item.subdetalhes}
                        </p>
                      )}
                    </div>

                    {/* Excluir Individual */}
                    <button
                      type="button"
                      onClick={(e) => handleDeleteItem(item.id, e)}
                      className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-500 transition cursor-pointer"
                      title="Excluir notificação"
                    >
                      <Trash2 size={13} />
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

      {/* Menu de Configuração dos 3 Pontos (⋮) via Portal */}
      {showConfigMenu && menuCoords && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[100000] pointer-events-none flex items-center justify-center p-4 sm:block sm:inset-auto">
          <div 
            className="fixed inset-0 z-0 bg-slate-950/50 sm:bg-transparent pointer-events-auto"
            onClick={() => setShowConfigMenu(false)}
            aria-hidden="true"
          />
          <div
            ref={configMenuRef}
            className="relative sm:fixed z-10 w-full max-w-xs sm:w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-3 animate-scale-in pointer-events-auto"
            style={
              typeof window !== 'undefined' && window.innerWidth >= 640
                ? { top: `${menuCoords.top}px`, right: `${menuCoords.right}px` }
                : undefined
            }
            onClick={(e) => e.stopPropagation()}
          >
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
              <Settings size={14} className="text-amber-500" />
              Frequência de Notificações
            </span>
            <button
              type="button"
              onClick={() => setShowConfigMenu(false)}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X size={14} />
            </button>
          </div>

          <div className="space-y-1">
            {FREQUENCIA_OPTIONS.map((opt) => {
              const isSelected = moduleConfig.frequencia === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectFrequencia(opt.id)}
                  className={`w-full text-left p-2.5 rounded-xl transition cursor-pointer border ${
                    isSelected
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-200'
                      : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <Radio size={13} className={isSelected ? 'text-amber-600' : 'text-slate-400'} />
                      {opt.label}
                    </span>
                    {isSelected && <Check size={14} className="text-amber-600" />}
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 pl-4">
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
        </div>,
        document.body
      )}

      {/* Modal de Confirmação para Limpeza Total */}
      {showConfirmClearModal && (
        <div 
          className="fixed inset-0 z-[100000] flex items-center justify-center p-3 bg-slate-950/80 backdrop-blur-sm"
          onClick={() => setShowConfirmClearModal(false)}
        >
          <div 
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 flex items-center justify-center shrink-0">
                <Trash2 size={20} />
              </div>
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  Limpar Notificações?
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Fila de Maquinação
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              Deseja realmente limpar todo o histórico de notificações deste módulo? Esta ação é irreversível.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmClearModal(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarLimpezaTotal}
                className="px-4 py-2 rounded-xl text-xs font-black text-white bg-rose-600 hover:bg-rose-500 shadow-md shadow-rose-600/30 cursor-pointer"
              >
                Limpar Tudo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

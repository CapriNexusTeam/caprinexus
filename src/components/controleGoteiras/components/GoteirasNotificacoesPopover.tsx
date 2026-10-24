// src/components/controleGoteiras/components/GoteirasNotificacoesPopover.tsx
// Componente de Notificações do Módulo de Pluviometria e Goteiras
// Inclui: Filtro de não lidas (checkbox), marcador individual circular (bolinha), marcar todas,
// limpeza de histórico do banco com confirmação, exclusão individual do banco e menu de configurações (⋮).

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  Bell, 
  Lightbulb, 
  CheckCircle2, 
  ChevronRight, 
  ChevronLeft,
  X, 
  CloudRain, 
  Droplets,
  Layers,
  Check,
  CheckCheck,
  Inbox,
  Trash2,
  MoreVertical,
  Settings,
  AlertTriangle,
  Radio,
  Eye,
  ExternalLink
} from 'lucide-react';
import { 
  GoteiraSugestao, 
  GoteiraRecord, 
  PluviometroRegistro, 
  GoteiraLog,
  GoteiraNotificacaoItem,
  NotificacaoFrequencia 
} from '../types';
import { useAuth } from '../../../context/AuthContext';
import { useNotify } from '../../../context/NotificationContext';

export interface GoteirasNotificacoesPopoverProps {
  notificacoesDb?: GoteiraNotificacaoItem[];
  onDeleteNotificacao?: (id: string) => Promise<void>;
  onClearNotificacoes?: () => Promise<void>;
  sugestoes?: GoteiraSugestao[];
  recordsGoteiras?: GoteiraRecord[];
  ultimosRegistrosPluv?: PluviometroRegistro[];
  logs?: GoteiraLog[];
  onNavigateToTab: (tabId: 'painel_analise' | 'registro_goteiras' | 'sugestoes' | 'logs') => void;
}

// Helper oficial para formatação brasileira de Data e Hora
const formatarDataHoraBR = (data?: string, hora?: string): string => {
  if (!data && !hora) return '-';
  
  let dataFormatada = data || '';
  if (dataFormatada.includes('-')) {
    const parts = dataFormatada.split('-');
    if (parts.length === 3 && parts[0].length === 4) {
      dataFormatada = `${parts[2].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[0]}`;
    }
  }

  if (data && data.includes('T')) {
    try {
      const d = new Date(data);
      if (!isNaN(d.getTime())) {
        const dia = String(d.getDate()).padStart(2, '0');
        const mes = String(d.getMonth() + 1).padStart(2, '0');
        const ano = d.getFullYear();
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        return `${dia}/${mes}/${ano} — ${hh}:${mm}`;
      }
    } catch {}
  }

  const horaFormatada = hora ? (hora.length > 5 ? hora.slice(0, 5) : hora) : '';
  if (dataFormatada && horaFormatada) {
    return `${dataFormatada} — ${horaFormatada}`;
  }
  return dataFormatada || horaFormatada || '-';
};

const CONFIG_STORAGE_KEY = 'capri_nexus_notif_config_goteiras';

interface NotifModuleConfig {
  frequencia: NotificacaoFrequencia;
  permitirDesktop: boolean;
}

export const GoteirasNotificacoesPopover: React.FC<GoteirasNotificacoesPopoverProps> = ({
  notificacoesDb = [],
  onDeleteNotificacao,
  onClearNotificacoes,
  sugestoes = [],
  recordsGoteiras = [],
  ultimosRegistrosPluv = [],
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
  const configMenuRef = useRef<HTMLDivElement>(null);
  const threeDotsButtonRef = useRef<HTMLButtonElement>(null);
  const [menuCoords, setMenuCoords] = useState<{ top: number; right: number } | null>(null);

  // Chave individual por usuário para salvar a preferência de notificação (Item 10)
  const userConfigStorageKey = useMemo(() => {
    return `capri_nexus_notif_config_goteiras_${currentUserId.replace(/[^a-zA-Z0-9_]/g, '_')}`;
  }, [currentUserId]);

  // Configurações do Módulo com Padrão Inicial: INSTANTÂNEA para todos os usuários (Item 10)
  const [moduleConfig, setModuleConfig] = useState<NotifModuleConfig>(() => {
    try {
      const savedKey = `capri_nexus_notif_config_goteiras_${currentUserId.replace(/[^a-zA-Z0-9_]/g, '_')}`;
      const saved = localStorage.getItem(savedKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.frequencia) return parsed;
      }
    } catch {}
    return {
      frequencia: 'Instantanea', // Padrão oficial: Instantânea (Item 10)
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
      desc: 'Alertas imediatos em tempo real ao registrar ocorrências'
    },
    {
      id: 'Periodica',
      label: 'Periódica',
      desc: 'Alertas consolidados em intervalos periódicos'
    },
    {
      id: 'Nunca',
      label: 'Nunca',
      desc: 'Desativar alertas e avisos deste módulo'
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
    setShowConfigMenu(false); // Fecha automaticamente ao selecionar opção (Item 11)
    const labels: Record<NotificacaoFrequencia, string> = {
      Instantanea: 'Instantânea',
      Periodica: 'Periódica',
      Nunca: 'Nunca'
    };
    notify.success(`Frequência de notificações definida como: ${labels[freq]}`);
  };

  // Fecha o menu de 3 pontos em resize ou scroll para evitar desencaixe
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

  const handleToggleDesktopNotifs = async () => {
    const newValue = !moduleConfig.permitirDesktop;
    if (newValue && typeof window !== 'undefined' && 'Notification' in window) {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        notify.warning('Permissão para notificações do navegador não foi concedida.');
        handleUpdateConfig({ permitirDesktop: false });
        return;
      }
    }
    handleUpdateConfig({ permitirDesktop: newValue });
    notify.success(`Notificações do desktop ${newValue ? 'ativadas' : 'desativadas'} para este módulo.`);
  };

  // Armazenamento individual de IDs lidos no LocalStorage por usuário
  const storageKey = `capri_nexus_read_notifs_goteiras_${currentUserId.replace(/[^a-zA-Z0-9_]/g, '_')}`;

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

  // Notificações reais registradas no Firestore para o módulo
  const allNotifications = useMemo<GoteiraNotificacaoItem[]>(() => {
    if (!notificacoesDb || notificacoesDb.length === 0) {
      return [];
    }
    return [...notificacoesDb].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  }, [notificacoesDb]);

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

  // Paginação Padronizada (12 registros por página)
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 12;

  useEffect(() => {
    setCurrentPage(1);
  }, [apenasNaoLidas]);

  const totalPages = Math.ceil(displayedNotifications.length / pageSize) || 1;
  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedNotifications = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return displayedNotifications.slice(start, start + pageSize);
  }, [displayedNotifications, safePage, pageSize]);

  const startIndex = displayedNotifications.length > 0 ? (safePage - 1) * pageSize + 1 : 0;
  const endIndex = Math.min(safePage * pageSize, displayedNotifications.length);

  // Estado para Modal de Detalhes da Notificação e controle de permissões
  const [notificacaoDetalhes, setNotificacaoDetalhes] = useState<GoteiraNotificacaoItem | null>(null);
  const isAdmin = user?.role === 'admin' || (user as any)?.isAdmin === true;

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
    notify.success('Todas as notificações foram marcadas como lidas.');
  };

  // Exclusão individual de notificação do banco de dados
  const handleDeleteItem = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      if (onDeleteNotificacao) {
        await onDeleteNotificacao(id);
      }
      setReadIds(prev => prev.filter(x => x !== id));
      notify.success('Notificação removida do banco de dados.');
    } catch (err: any) {
      notify.error(`Erro ao excluir notificação: ${err.message}`);
    }
  };

  // Confirmação e Limpeza total do histórico de notificações do banco de dados
  const handleConfirmarLimpezaTotal = async () => {
    try {
      if (onClearNotificacoes) {
        await onClearNotificacoes();
      }
      setReadIds([]);
      setShowConfirmClearModal(false);
      notify.success('Histórico de notificações limpo com sucesso do banco de dados.');
    } catch (err: any) {
      notify.error(`Erro ao limpar notificações: ${err.message}`);
    }
  };

  // Abrir notificação: marca como lida e navega para a aba correta
  const handleNotificationClick = (item: GoteiraNotificacaoItem) => {
    if (!readIds.includes(item.id)) {
      setReadIds(prev => [...prev, item.id]);
    }
    setIsOpen(false);
    onNavigateToTab(item.targetTab);
  };

  const renderPopoverContent = () => {
    return (
      <>
        {/* Cabeçalho do Popover com botão de 3 pontos (⋮) e Fechar */}
        <div className="bg-gradient-to-r from-slate-900 to-slate-850 dark:from-slate-950 dark:to-slate-900 p-3.5 text-white flex items-center justify-between border-b border-slate-800 shrink-0 relative">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center border border-cyan-500/30">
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
                Pluviometria e Goteiras
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 relative">
            {/* Botão de 3 Pontos Verticais (⋮) para Configurações de Frequência (Item 8) */}
            <button
              ref={threeDotsButtonRef}
              type="button"
              onClick={handleToggleConfigMenu}
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                showConfigMenu ? 'bg-cyan-500/30 text-cyan-300' : 'hover:bg-white/10 text-slate-300 hover:text-white'
              }`}
              title="Configurações de Notificações"
              aria-label="Configurações de Notificações"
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

        {/* Barra de Controle: Filtro de Não Lidas + Ações de Leitura */}
        <div className="bg-slate-50 dark:bg-slate-850 px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          {/* Opção: ☑ Mostrar apenas não lidas */}
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={apenasNaoLidas}
              onChange={(e) => setApenasNaoLidas(e.target.checked)}
              className="rounded text-cyan-600 focus:ring-cyan-500 cursor-pointer"
            />
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Mostrar apenas não lidas
            </span>
          </label>

          {/* Ações Coletivas Cotidianas */}
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                className="text-[11px] font-bold text-cyan-600 dark:text-cyan-400 hover:underline flex items-center gap-1 cursor-pointer"
                title="Marcar todas como lidas"
              >
                <CheckCheck size={13} />
                <span className="hidden sm:inline">Marcar todas como lidas</span>
                <span className="sm:hidden">Ler todas</span>
              </button>
            )}
          </div>
        </div>

        {/* Lista com Rolagem Interna Paginada (12 por página) */}
        <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 flex-1 custom-scrollbar">
          {displayedNotifications.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              <Inbox size={26} className="mx-auto mb-2 opacity-40 text-slate-400" />
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {apenasNaoLidas
                  ? 'Nenhuma notificação não lida'
                  : 'Nenhuma notificação no histórico'}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">
                {apenasNaoLidas
                  ? 'Desmarque o filtro acima para ver todo o histórico.'
                  : 'Novos apontamentos e avisos deste módulo aparecerão aqui.'}
              </p>
            </div>
          ) : (
            paginatedNotifications.map((item) => {
              const isRead = readIds.includes(item.id) || !!item.lida;

              return (
                <div
                  key={item.id}
                  onClick={() => {
                    handleToggleLida(item.id);
                    setNotificacaoDetalhes(item);
                  }}
                  className={`p-3 transition-colors cursor-pointer text-left relative flex items-start gap-2.5 ${
                    !isRead
                      ? 'bg-amber-50/60 dark:bg-amber-950/20 hover:bg-amber-100/60 dark:hover:bg-amber-950/30'
                      : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  {/* Ação Individual: Bolinha / Indicador para Marcar como Lida */}
                  <button
                    type="button"
                    onClick={(e) => handleToggleLida(item.id, e)}
                    className="mt-1 shrink-0 cursor-pointer p-0.5 group"
                    title={isRead ? 'Marcada como lida (clique para alternar)' : 'Marcar como lida'}
                  >
                    {isRead ? (
                      <span className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-slate-600 bg-transparent flex items-center justify-center text-slate-400 group-hover:border-amber-500">
                        <Check size={8} />
                      </span>
                    ) : (
                      <span className="w-3.5 h-3.5 rounded-full border-2 border-amber-500 bg-amber-400 block shadow-xs group-hover:scale-125 transition-transform" />
                    )}
                  </button>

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

                    {/* Rodapé do Item: Acesso aos Detalhes da Notificação */}
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleLida(item.id);
                          setNotificacaoDetalhes(item);
                        }}
                        className="inline-flex items-center gap-1 text-[10px] text-cyan-600 dark:text-cyan-400 font-bold hover:underline cursor-pointer"
                        title="Ver detalhes da notificação"
                      >
                        <Eye size={12} />
                        <span>Ver detalhes</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleNotificationClick(item);
                        }}
                        className="text-[10px] text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 font-semibold flex items-center gap-0.5 cursor-pointer"
                        title="Ir para a aba correspondente no módulo"
                      >
                        <span>Acessar aba</span>
                        <ChevronRight size={11} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Rodapé Oficial da Central: Paginação Padronizada de até 12 Registros por Página */}
        <div className="p-2.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 shrink-0">
          <div>
            Mostrando <strong>{startIndex}–{endIndex}</strong> de <strong>{displayedNotifications.length}</strong>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors flex items-center gap-0.5 cursor-pointer disabled:cursor-not-allowed text-[11px]"
              title="Página Anterior"
            >
              <ChevronLeft size={13} /> Anterior
            </button>
            <span className="font-bold text-slate-700 dark:text-slate-300 px-1 text-[11px]">
              {safePage}/{totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors flex items-center gap-0.5 cursor-pointer disabled:cursor-not-allowed text-[11px]"
              title="Próxima Página"
            >
              Próxima <ChevronRight size={13} />
            </button>
          </div>
        </div>
      </>
    );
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
        
        {/* Indicador de Notificação Pendente */}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-4 w-4 bg-amber-500 text-slate-950 font-black text-[9px] items-center justify-center shadow-xs">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          </span>
        )}
      </button>

      {/* Popover Desktop: Posicionado diretamente abaixo do sino */}
      {isOpen && (
        <div className="hidden sm:flex absolute right-0 top-full mt-2 w-96 max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl z-[99999] overflow-hidden flex-col max-h-[520px] animate-scale-in">
          {renderPopoverContent()}
        </div>
      )}

      {/* Popover Mobile: montado no Portal do Body com máxima elevação */}
      {isOpen && typeof document !== 'undefined' && createPortal(
        <div className="sm:hidden fixed inset-0 z-[999999] flex items-center justify-center p-3 pointer-events-auto">
          <div 
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs z-0" 
            onClick={() => {
              setIsOpen(false);
              setShowConfigMenu(false);
            }} 
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-sm mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-scale-in">
            {renderPopoverContent()}
          </div>
        </div>,
        document.body
      )}

      {/* Modal de Confirmação de Limpeza de Histórico do Banco */}
      {showConfirmClearModal && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[1000000] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-2xl text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-500 mx-auto flex items-center justify-center">
              <AlertTriangle size={24} />
            </div>
            <h3 className="text-base font-black text-slate-900 dark:text-white">
              Limpar Histórico de Notificações?
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Esta ação removerá todas as notificações do banco de dados deste módulo. O histórico de <strong>LOGS</strong> e os apontamentos de goteiras continuarão <strong>100% preservados e intactos</strong>.
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmClearModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarLimpezaTotal}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-md cursor-pointer"
              >
                Sim, Limpar Banco
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Menu Flutuante de Configuração dos Três Pontos (⋮) via Portal no document.body para visibilidade irrestrita (Itens 8, 9, 10, 11) */}
      {showConfigMenu && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[10000000] pointer-events-auto">
          {/* Backdrop para fechar ao clicar fora (Item 11) */}
          <div 
            className="fixed inset-0 bg-slate-950/20 dark:bg-slate-950/40 backdrop-blur-[0.5px]" 
            onClick={() => setShowConfigMenu(false)}
            aria-hidden="true"
          />

          {/* Container do Menu suspenso sobreposto a todos os elementos */}
          <div 
            ref={configMenuRef}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: menuCoords ? `${menuCoords.top}px` : '70px',
              right: menuCoords ? `${menuCoords.right}px` : '16px',
            }}
            className="w-80 max-w-[calc(100vw-32px)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-3.5 space-y-3 z-[10000001] animate-scale-in"
          >
            {/* Cabeçalho do Menu de Configuração */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                  <Settings size={13} />
                </div>
                <div>
                  <h5 className="text-xs font-black text-slate-800 dark:text-white">
                    Frequência de Notificações
                  </h5>
                  <p className="text-[10px] text-slate-400">
                    Preferência individual salva por usuário
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowConfigMenu(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                title="Fechar menu"
              >
                <X size={14} />
              </button>
            </div>

            {/* Opções de Frequência: Nunca | Periódica | Instantânea (Itens 9, 10, 11) */}
            <div className="space-y-1.5">
              {FREQUENCIA_OPTIONS.map((opt) => {
                const isSelected = moduleConfig.frequencia === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectFrequencia(opt.id)}
                    className={`w-full p-2.5 rounded-xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 ring-1 ring-cyan-500/30'
                        : 'border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      <span className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        isSelected 
                          ? 'border-cyan-500 bg-cyan-500 text-white' 
                          : 'border-slate-300 dark:border-slate-600'
                      }`}>
                        {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-black">
                          {opt.label}
                        </span>
                        {opt.id === 'Instantanea' && (
                          <span className="px-1.5 py-0.2 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[9px] font-bold">
                            Padrão
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 leading-tight mt-0.5">
                        {opt.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Opção adicional: Alertas de Navegador (Desktop) */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="flex items-center justify-between gap-2 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer text-xs">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Alertas no Navegador (Desktop)
                </span>
                <input
                  type="checkbox"
                  checked={moduleConfig.permitirDesktop}
                  onChange={handleToggleDesktopNotifs}
                  className="rounded text-cyan-600 focus:ring-cyan-500 cursor-pointer"
                />
              </label>
            </div>

            {/* Opção Administrativa Exclusiva: Limpeza de Histórico do Banco */}
            {isAdmin && allNotifications.length > 0 && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setShowConfigMenu(false);
                    setShowConfirmClearModal(true);
                  }}
                  className="w-full p-2 rounded-xl text-left flex items-center gap-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer text-xs font-bold"
                  title="Limpar histórico de notificações do banco de dados (Apenas Administrador)"
                >
                  <Trash2 size={13} />
                  <span>Limpar Histórico do Banco...</span>
                </button>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* Modal Padronizado de Detalhes da Notificação */}
      {notificacaoDetalhes && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[10000000] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
            {/* Cabeçalho do Modal */}
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  notificacaoDetalhes.tipo === 'SUGESTAO'
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                    : notificacaoDetalhes.tipo === 'CHUVA'
                    ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                    : 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400'
                }`}>
                  {notificacaoDetalhes.tipo === 'SUGESTAO' && <Lightbulb size={20} />}
                  {notificacaoDetalhes.tipo === 'CHUVA' && <Droplets size={20} />}
                  {notificacaoDetalhes.tipo === 'GOTEIRA' && <CloudRain size={20} />}
                  {notificacaoDetalhes.tipo === 'EVENTO' && <Layers size={20} />}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-100 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800">
                      Pluviometria e Goteiras
                    </span>
                    <span className="text-xs text-slate-400">
                      {notificacaoDetalhes.dataHora}
                    </span>
                  </div>
                  <h4 className="text-sm font-black text-slate-900 dark:text-white mt-0.5">
                    {notificacaoDetalhes.titulo}
                  </h4>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setNotificacaoDetalhes(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                title="Fechar"
              >
                <X size={18} />
              </button>
            </div>

            {/* Conteúdo de Detalhes */}
            <div className="space-y-3 py-1">
              <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Descrição da Ocorrência
                </span>
                <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed font-medium">
                  {notificacaoDetalhes.detalhes}
                </p>
              </div>

              {notificacaoDetalhes.subdetalhes && (
                <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Informações Complementares
                  </span>
                  <p className="text-xs text-slate-700 dark:text-slate-300">
                    {notificacaoDetalhes.subdetalhes}
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                <span>Destino operacional: <strong>{notificacaoDetalhes.targetTab}</strong></span>
                <span className="text-[11px] font-mono text-slate-400">ID: {notificacaoDetalhes.id}</span>
              </div>
            </div>

            {/* Rodapé de Ações do Modal */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (window.confirm('Deseja excluir permanentemente esta notificação do banco de dados?')) {
                        await handleDeleteItem(notificacaoDetalhes.id);
                        setNotificacaoDetalhes(null);
                      }
                    }}
                    className="text-xs font-semibold text-rose-500 hover:text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
                    title="Excluir notificação do banco de dados (Ação Administrativa)"
                  >
                    <Trash2 size={13} />
                    <span>Excluir notificação</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => setNotificacaoDetalhes(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const item = notificacaoDetalhes;
                    setNotificacaoDetalhes(null);
                    handleNotificationClick(item);
                  }}
                  className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-black shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink size={14} />
                  <span>Acessar no Módulo</span>
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

import React, { useState, useMemo, useEffect } from 'react';
import { useUI } from '../context/UIContext';
import { useAuth } from '../context/AuthContext';
import { hasPermission } from '../rbac';
import { TalosNotification, View, NotificationPriority } from '../types';
import { formatTimeAgo } from '../utils';
import { 
  Bell, 
  CheckCheck, 
  Check, 
  AlertTriangle, 
  AlertCircle, 
  FileText, 
  Clock, 
  X, 
  ArrowRight, 
  RotateCw, 
  ShieldAlert, 
  Package, 
  Bug, 
  Calendar, 
  Layers, 
  Flame, 
  Search,
  Trash2,
  Info,
  Maximize2,
  ExternalLink,
  CloudRain,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

const MODULE_META: Record<string, { icon: React.ElementType, bg: string, text: string, border: string }> = {
  OS: { 
    icon: FileText, 
    bg: 'bg-blue-50 dark:bg-blue-950/60', 
    text: 'text-blue-700 dark:text-blue-300', 
    border: 'border-blue-200 dark:border-blue-800' 
  },
  NC_AC: { 
    icon: ShieldAlert, 
    bg: 'bg-amber-50 dark:bg-amber-950/60', 
    text: 'text-amber-700 dark:text-amber-300', 
    border: 'border-amber-200 dark:border-amber-800' 
  },
  PLANO_ACAO: { 
    icon: Layers, 
    bg: 'bg-indigo-50 dark:bg-indigo-950/60', 
    text: 'text-indigo-700 dark:text-indigo-300', 
    border: 'border-indigo-200 dark:border-indigo-800' 
  },
  ALMOXARIFADO: { 
    icon: Package, 
    bg: 'bg-emerald-50 dark:bg-emerald-950/60', 
    text: 'text-emerald-700 dark:text-emerald-300', 
    border: 'border-emerald-200 dark:border-emerald-800' 
  },
  HORAS_EXTRAS: { 
    icon: Clock, 
    bg: 'bg-purple-50 dark:bg-purple-950/60', 
    text: 'text-purple-700 dark:text-purple-300', 
    border: 'border-purple-200 dark:border-purple-800' 
  },
  FOG: { 
    icon: CloudRain, 
    bg: 'bg-cyan-50 dark:bg-cyan-950/60', 
    text: 'text-cyan-700 dark:text-cyan-300', 
    border: 'border-cyan-200 dark:border-cyan-800' 
  },
  GOTEIRAS: { 
    icon: CloudRain, 
    bg: 'bg-cyan-50 dark:bg-cyan-950/60', 
    text: 'text-cyan-700 dark:text-cyan-300', 
    border: 'border-cyan-200 dark:border-cyan-800' 
  },
  GLP: { 
    icon: Flame, 
    bg: 'bg-orange-50 dark:bg-orange-950/60', 
    text: 'text-orange-700 dark:text-orange-300', 
    border: 'border-orange-200 dark:border-orange-800' 
  },
  INVENTARIO: { 
    icon: Calendar, 
    bg: 'bg-cyan-50 dark:bg-cyan-950/60', 
    text: 'text-cyan-700 dark:text-cyan-300', 
    border: 'border-cyan-200 dark:border-cyan-800' 
  },
  SISTEMA: { 
    icon: Bell, 
    bg: 'bg-slate-50 dark:bg-slate-800', 
    text: 'text-slate-700 dark:text-slate-300', 
    border: 'border-slate-200 dark:border-slate-700' 
  },
};

const PRIORITY_BADGE: Record<NotificationPriority, { border: string, badge: string, dot: string, label: string }> = {
  'CRÍTICA': {
    border: 'border-l-4 border-l-rose-600 dark:border-l-rose-500',
    badge: 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800',
    dot: 'bg-rose-500 animate-ping',
    label: 'CRÍTICA'
  },
  'IMPORTANTE': {
    border: 'border-l-4 border-l-amber-500 dark:border-l-amber-400',
    badge: 'bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800',
    dot: 'bg-amber-500',
    label: 'IMPORTANTE'
  },
  'ATENÇÃO': {
    border: 'border-l-4 border-l-blue-500 dark:border-l-blue-400',
    badge: 'bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800',
    dot: 'bg-blue-500',
    label: 'ATENÇÃO'
  },
  'INFO': {
    border: 'border-l-4 border-l-slate-400 dark:border-l-slate-600',
    badge: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700',
    dot: 'bg-slate-400',
    label: 'INFO'
  },
};

interface NotificationCardProps {
  notification: TalosNotification;
  onRead: (id: string) => void;
  onDismiss: (id: string) => void;
  onNavigate: (view: View) => void;
}

const NotificationCard: React.FC<NotificationCardProps> = ({ notification, onRead, onDismiss, onNavigate }) => {
  const modMeta = MODULE_META[notification.modulo || 'SISTEMA'] || MODULE_META.SISTEMA;
  const ModIcon = modMeta.icon;
  
  const priorityKey = (notification.priority || notification.prioridade || 'INFO') as NotificationPriority;
  const prioConfig = PRIORITY_BADGE[priorityKey] || PRIORITY_BADGE.INFO;

  const handleAction = () => {
    onRead(notification.id);
    if (notification.dadosRelacionados?.checklistId) {
      try {
        sessionStorage.setItem('capri_target_checklist_id', String(notification.dadosRelacionados.checklistId));
      } catch (_) {}
    }
    if (notification.targetView) {
      onNavigate(notification.targetView);
    }
  };

  const actionLabel = notification.acoes?.[0]?.label || (notification.targetView ? 'Acessar Módulo' : undefined);

  return (
    <div 
      className={`relative p-3.5 sm:p-4 rounded-xl border transition-all duration-200 ${prioConfig.border} ${
        notification.lida 
          ? 'bg-white/60 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80 opacity-70 hover:opacity-100' 
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-xs hover:shadow-md'
      }`}
    >
      <div className="flex items-start gap-3">
        {/* Module Icon Badge */}
        <div className={`p-2 rounded-lg flex-shrink-0 ${modMeta.bg} ${modMeta.text} ${modMeta.border} border`}>
          <ModIcon size={18} />
        </div>

        {/* Content Area */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            {/* Module Tag */}
            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${modMeta.bg} ${modMeta.text}`}>
              {notification.moduloLabel || notification.modulo || 'Sistema'}
            </span>

            {/* Priority Tag */}
            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${prioConfig.badge}`}>
              {prioConfig.label}
            </span>

            {/* Deadline Badge */}
            {notification.diasRestantes !== undefined && (
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                notification.diasRestantes < 0 
                  ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 font-mono' 
                  : notification.diasRestantes <= 2 
                    ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300' 
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}>
                {notification.diasRestantes < 0 
                  ? `Vencido há ${Math.abs(notification.diasRestantes)}d` 
                  : notification.diasRestantes === 0 
                    ? 'Vence Hoje' 
                    : `Vence em ${notification.diasRestantes}d`}
              </span>
            )}

            {/* Unread indicator dot */}
            {!notification.lida && (
              <span className="relative flex h-2 w-2 ml-auto" title="Não lida">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-600"></span>
              </span>
            )}
          </div>

          {/* Title */}
          <h4 className={`text-xs sm:text-sm font-bold leading-tight ${notification.lida ? 'text-slate-700 dark:text-slate-300' : 'text-slate-900 dark:text-slate-100'}`}>
            {notification.titulo}
          </h4>

          {/* Message */}
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed break-words">
            {notification.mensagem}
          </p>

          {/* Bottom Actions & Meta */}
          <div className="flex items-center justify-between gap-2 mt-3 pt-2 border-t border-slate-100 dark:border-slate-800/60 flex-wrap">
            <span className="text-[10px] text-slate-400 font-mono">
              {formatTimeAgo(notification.dataCriacao)}
            </span>

            <div className="flex items-center gap-1.5">
              {!notification.lida && (
                <button
                  type="button"
                  onClick={() => onRead(notification.id)}
                  className="px-2 py-1 rounded-md text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-1 cursor-pointer"
                  title="Marcar como lida"
                >
                  <Check size={12} />
                  <span>Marcar Lida</span>
                </button>
              )}

              {notification.targetView && (
                <button
                  type="button"
                  onClick={handleAction}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white shadow-xs inline-flex items-center gap-1 transition-all cursor-pointer"
                >
                  <span>{actionLabel || 'Acessar Módulo'}</span>
                  <ArrowRight size={12} />
                </button>
              )}

              <button
                type="button"
                onClick={() => onDismiss(notification.id)}
                className="p-1 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                title="Descartar notificação"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const NotificationPanel: React.FC = () => {
  const { user } = useAuth();
  const { 
    talosNotifications, 
    markTalosNotificationAsRead, 
    markAllTalosNotificationsAsRead, 
    dismissTalosNotification,
    refreshTalosNotifications,
    closeNotificationPanel,
    setView,
    addNotification
  } = useUI();

  const [mainTab, setMainTab] = useState<'unread' | 'all'>('unread');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | NotificationPriority>('ALL');
  const [selectedModule, setSelectedModule] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Counts
  const unreadCount = useMemo(() => talosNotifications.filter(n => !n.lida).length, [talosNotifications]);
  const totalCount = talosNotifications.length;

  // Filtering
  const filteredNotifications = useMemo(() => {
    return talosNotifications.filter((n) => {
      // Main tab: unread vs all
      if (mainTab === 'unread' && n.lida) return false;

      // Priority filter
      const p = (n.priority || n.prioridade || 'INFO') as NotificationPriority;
      if (priorityFilter !== 'ALL' && p !== priorityFilter) return false;

      // Module filter
      if (selectedModule !== 'ALL' && n.modulo !== selectedModule) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = n.titulo.toLowerCase().includes(q);
        const matchMsg = n.mensagem.toLowerCase().includes(q);
        const matchMod = (n.moduloLabel || n.modulo || '').toLowerCase().includes(q);
        if (!matchTitle && !matchMsg && !matchMod) return false;
      }

      return true;
    });
  }, [talosNotifications, mainTab, priorityFilter, selectedModule, searchQuery]);

  // Estados de Paginação Padronizada (12 notificações por página)
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 12;

  // Reinício na primeira página ao alterar busca ou filtros
  useEffect(() => {
    setCurrentPage(1);
  }, [mainTab, priorityFilter, selectedModule, searchQuery]);

  const totalFiltered = filteredNotifications.length;
  const totalPages = Math.ceil(totalFiltered / pageSize) || 1;
  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedNotifications = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredNotifications.slice(start, start + pageSize);
  }, [filteredNotifications, safePage, pageSize]);

  const startIndex = totalFiltered > 0 ? (safePage - 1) * pageSize + 1 : 0;
  const endIndex = Math.min(safePage * pageSize, totalFiltered);

  // Verificação de filtros ativos e ação de limpeza
  const hasActiveFilters = searchQuery.trim().length > 0 || priorityFilter !== 'ALL' || selectedModule !== 'ALL';

  const handleClearFilters = () => {
    setSearchQuery('');
    setPriorityFilter('ALL');
    setSelectedModule('ALL');
  };

  const handleNavigate = (view: View) => {
    if (view !== 'notifications' && view !== 'welcome' && !hasPermission(user, view as any, 'view')) {
      addNotification('Você não possui autorização para acessar o módulo desta notificação.', 'error');
      return;
    }
    setView(view);
    closeNotificationPanel();
  };

  const handleOpenFullNotifications = () => {
    handleNavigate('notifications');
  };

  return (
    <>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 z-[120] bg-black/40 backdrop-blur-xs transition-opacity animate-fade-in"
        onClick={closeNotificationPanel}
      />

      {/* Slide-in Notification Drawer Panel */}
      <div className="fixed top-0 right-0 bottom-0 z-[130] w-full sm:w-[480px] bg-slate-50 dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden animate-slide-left">
        
        {/* Header */}
        <div className="p-4 sm:p-5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div 
              onClick={handleOpenFullNotifications}
              className="flex items-center gap-2.5 cursor-pointer group select-none transition-colors"
              title="Clique para abrir a Central Completa de Notificações"
            >
              <div className="p-2 rounded-xl bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 group-hover:bg-amber-100 group-hover:text-amber-600 dark:group-hover:bg-amber-950/70 dark:group-hover:text-amber-400 transition-colors">
                <Bell size={20} />
              </div>
              <div>
                <h2 className="font-black text-base sm:text-lg text-slate-900 dark:text-slate-100 leading-tight group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors flex items-center gap-1.5">
                  <span>Central de Notificações</span>
                  <ExternalLink size={14} className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-400" />
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {unreadCount > 0 ? `${unreadCount} alerta(s) não lido(s)` : 'Nenhuma notificação pendente'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleOpenFullNotifications}
                className="p-2 text-slate-400 hover:text-amber-500 dark:hover:text-amber-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Abrir Central Completa de Notificações"
              >
                <Maximize2 size={17} />
              </button>
              <button
                type="button"
                onClick={refreshTalosNotifications}
                className="p-2 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Sincronizar notificações"
              >
                <RotateCw size={17} />
              </button>
              <button
                type="button"
                onClick={closeNotificationPanel}
                className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Fechar painel"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Main Tabs: Somente não lidas vs Todas */}
          <div className="grid grid-cols-2 gap-2 mt-4 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/60 text-xs">
            <button
              type="button"
              onClick={() => setMainTab('unread')}
              className={`py-1.5 rounded-lg font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                mainTab === 'unread'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <span>Somente não lidas</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-indigo-600 text-white font-mono font-bold">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMainTab('all')}
              className={`py-1.5 rounded-lg font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                mainTab === 'all'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <span>Todas ({totalCount})</span>
            </button>
          </div>

          {/* Search Input */}
          <div className="relative mt-3">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por O.S., colaborador, módulo..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-8 py-1.5 text-xs rounded-lg bg-slate-100 dark:bg-slate-800 border-none text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500 outline-none"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Priority Quick Filter */}
          <div className="flex items-center gap-1.5 mt-2.5 overflow-x-auto pb-1 scrollbar-hide text-xs">
            <button
              type="button"
              onClick={() => setPriorityFilter('ALL')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all whitespace-nowrap cursor-pointer text-[11px] ${
                priorityFilter === 'ALL'
                  ? 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
              }`}
            >
              Todas Prioridades
            </button>

            <button
              type="button"
              onClick={() => setPriorityFilter('CRÍTICA')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all whitespace-nowrap flex items-center gap-1 cursor-pointer text-[11px] ${
                priorityFilter === 'CRÍTICA'
                  ? 'bg-rose-600 text-white'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 hover:bg-rose-100'
              }`}
            >
              <AlertTriangle size={12} />
              <span>Críticas</span>
            </button>

            <button
              type="button"
              onClick={() => setPriorityFilter('IMPORTANTE')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all whitespace-nowrap flex items-center gap-1 cursor-pointer text-[11px] ${
                priorityFilter === 'IMPORTANTE'
                  ? 'bg-amber-600 text-white'
                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 hover:bg-amber-100'
              }`}
            >
              <AlertCircle size={12} />
              <span>Importantes</span>
            </button>

            <button
              type="button"
              onClick={() => setPriorityFilter('ATENÇÃO')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all whitespace-nowrap flex items-center gap-1 cursor-pointer text-[11px] ${
                priorityFilter === 'ATENÇÃO'
                  ? 'bg-blue-600 text-white'
                  : 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 hover:bg-blue-100'
              }`}
            >
              <Clock size={12} />
              <span>Atenção</span>
            </button>

            <button
              type="button"
              onClick={() => setPriorityFilter('INFO')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all whitespace-nowrap flex items-center gap-1 cursor-pointer text-[11px] ${
                priorityFilter === 'INFO'
                  ? 'bg-slate-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
              }`}
            >
              <Info size={12} />
              <span>Info</span>
            </button>
          </div>
        </div>

        {/* Notifications Scrollable List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {paginatedNotifications.length > 0 ? (
            paginatedNotifications.map((notif) => (
              <NotificationCard
                key={notif.id}
                notification={notif}
                onRead={markTalosNotificationAsRead}
                onDismiss={dismissTalosNotification}
                onNavigate={handleNavigate}
              />
            ))
          ) : hasActiveFilters ? (
            <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3 shadow-xs">
                <Search size={28} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Nenhuma notificação encontrada
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs leading-relaxed">
                Nenhuma notificação encontrada para os filtros selecionados.
              </p>
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-4 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <RotateCw size={13} />
                <span>Limpar filtros</span>
              </button>
            </div>
          ) : totalCount === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
              <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center mb-3 shadow-xs">
                <Bell size={32} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Nenhuma notificação registrada
              </h3>
              <p className="text-xs text-slate-400 mt-1 max-w-xs leading-relaxed">
                Você ainda não possui notificações ou alertas registrados no sistema.
              </p>
            </div>
          ) : mainTab === 'unread' && unreadCount === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
              <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3 shadow-xs">
                <CheckCheck size={32} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Tudo em dia
              </h3>
              <p className="text-xs text-slate-400 mt-1 max-w-xs leading-relaxed">
                Não há notificações não lidas pendentes para a sua conta no momento.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
              <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center mb-3 shadow-xs">
                <Bell size={32} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Nenhuma notificação encontrada
              </h3>
              <p className="text-xs text-slate-400 mt-1 max-w-xs leading-relaxed">
                Nenhum registro corresponde aos critérios selecionados.
              </p>
            </div>
          )}
        </div>

        {/* Rodapé Oficial da Central: Paginação Padronizada de até 12 Registros por Página */}
        {totalFiltered > 0 && (
          <div className="px-4 py-2.5 bg-slate-100/90 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 shrink-0 select-none">
            <div>
              Mostrando <strong>{startIndex}–{endIndex}</strong> de <strong>{totalFiltered}</strong>
              {totalFiltered !== totalCount && (
                <span className="text-slate-400 dark:text-slate-500 ml-1">
                  (de {totalCount})
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-0.5 cursor-pointer disabled:cursor-not-allowed text-[11px] font-semibold text-slate-700 dark:text-slate-300"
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
                className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-0.5 cursor-pointer disabled:cursor-not-allowed text-[11px] font-semibold text-slate-700 dark:text-slate-300"
                title="Próxima Página"
              >
                Próxima <ChevronRight size={13} />
              </button>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="p-3 sm:p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={markAllTalosNotificationsAsRead}
            disabled={unreadCount === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <CheckCheck size={16} />
            <span>Marcar Todas como Lidas</span>
          </button>

          <button
            type="button"
            onClick={closeNotificationPanel}
            className="px-4 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>

      </div>
    </>
  );
};

export default NotificationPanel;

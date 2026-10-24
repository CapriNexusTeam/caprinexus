import React, { useState, useMemo } from 'react';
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
  Radio,
  Send,
  ExternalLink,
  Smartphone
} from 'lucide-react';
import { Card, Spinner, Badge } from '../../ui';
import { TalosNotification, View, NotificationPriority } from '../../../types';
import { formatTimeAgo } from '../../../utils';
import { useUI } from '../../../context/UIContext';
import { useAuth } from '../../../context/AuthContext';
import { hasPermission } from '../../../rbac';
import { pushNotificationService } from '../../../services/pushNotificationService';
import { notificationService } from '../../../services/notificationService';

export interface NotificationsTabProps {
  userEmail?: string;
  onNavigate?: (view: View) => void;
}

const MODULE_META: Record<string, { icon: React.ElementType; bg: string; text: string; border: string }> = {
  OS: {
    icon: FileText,
    bg: 'bg-blue-50 dark:bg-blue-950/60',
    text: 'text-blue-700 dark:text-blue-300',
    border: 'border-blue-200 dark:border-blue-800',
  },
  NC_AC: {
    icon: ShieldAlert,
    bg: 'bg-amber-50 dark:bg-amber-950/60',
    text: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-200 dark:border-amber-800',
  },
  PLANO_ACAO: {
    icon: Layers,
    bg: 'bg-indigo-50 dark:bg-indigo-950/60',
    text: 'text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-200 dark:border-indigo-800',
  },
  ALMOXARIFADO: {
    icon: Package,
    bg: 'bg-emerald-50 dark:bg-emerald-950/60',
    text: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-200 dark:border-emerald-800',
  },
  HORAS_EXTRAS: {
    icon: Clock,
    bg: 'bg-purple-50 dark:bg-purple-950/60',
    text: 'text-purple-700 dark:text-purple-300',
    border: 'border-purple-200 dark:border-purple-800',
  },
  FOG: {
    icon: Bug,
    bg: 'bg-rose-50 dark:bg-rose-950/60',
    text: 'text-rose-700 dark:text-rose-300',
    border: 'border-rose-200 dark:border-rose-800',
  },
  GLP: {
    icon: Flame,
    bg: 'bg-orange-50 dark:bg-orange-950/60',
    text: 'text-orange-700 dark:text-orange-300',
    border: 'border-orange-200 dark:border-orange-800',
  },
  INVENTARIO: {
    icon: Calendar,
    bg: 'bg-cyan-50 dark:bg-cyan-950/60',
    text: 'text-cyan-700 dark:text-cyan-300',
    border: 'border-cyan-200 dark:border-cyan-800',
  },
  SISTEMA: {
    icon: Bell,
    bg: 'bg-slate-50 dark:bg-slate-800',
    text: 'text-slate-700 dark:text-slate-300',
    border: 'border-slate-200 dark:border-slate-700',
  },
};

const PRIORITY_BADGE: Record<NotificationPriority, { border: string; badge: string; dot: string; label: string }> = {
  CRÍTICA: {
    border: 'border-l-4 border-l-rose-600 dark:border-l-rose-500',
    badge: 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800',
    dot: 'bg-rose-500 animate-ping',
    label: 'CRÍTICA',
  },
  IMPORTANTE: {
    border: 'border-l-4 border-l-amber-500 dark:border-l-amber-400',
    badge: 'bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800',
    dot: 'bg-amber-500',
    label: 'IMPORTANTE',
  },
  ATENÇÃO: {
    border: 'border-l-4 border-l-blue-500 dark:border-l-blue-400',
    badge: 'bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800',
    dot: 'bg-blue-500',
    label: 'ATENÇÃO',
  },
  INFO: {
    border: 'border-l-4 border-l-slate-400 dark:border-l-slate-600',
    badge: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700',
    dot: 'bg-slate-400',
    label: 'INFORMATIVO',
  },
};

export const NotificationsTab: React.FC<NotificationsTabProps> = ({ userEmail, onNavigate }) => {
  const { user } = useAuth();
  const {
    talosNotifications,
    markTalosNotificationAsRead,
    markAllTalosNotificationsAsRead,
    dismissTalosNotification,
    refreshTalosNotifications,
    setView,
    addNotification,
  } = useUI();

  const [filterMode, setFilterMode] = useState<'unread' | 'critical' | 'all'>('unread');
  const [selectedModule, setSelectedModule] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isRequestingPush, setIsRequestingPush] = useState(false);

  // Status de push no navegador
  const pushPermission = typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported';

  // Contadores
  const unreadCount = useMemo(() => talosNotifications.filter((n) => !n.lida).length, [talosNotifications]);
  const criticalCount = useMemo(
    () =>
      talosNotifications.filter((n) => (n.priority || n.prioridade) === 'CRÍTICA' || (n.priority || n.prioridade) === 'IMPORTANTE').length,
    [talosNotifications]
  );
  const totalCount = talosNotifications.length;

  // Filtragem
  const filteredNotifications = useMemo(() => {
    return talosNotifications.filter((n) => {
      if (filterMode === 'unread' && n.lida) return false;
      if (filterMode === 'critical') {
        const p = n.priority || n.prioridade;
        if (p !== 'CRÍTICA' && p !== 'IMPORTANTE') return false;
      }

      if (selectedModule !== 'ALL' && n.modulo !== selectedModule) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = (n.titulo || '').toLowerCase().includes(q);
        const matchMsg = (n.mensagem || '').toLowerCase().includes(q);
        const matchMod = (n.moduloLabel || n.modulo || '').toLowerCase().includes(q);
        if (!matchTitle && !matchMsg && !matchMod) return false;
      }

      return true;
    });
  }, [talosNotifications, filterMode, selectedModule, searchQuery]);

  const handleNavigateToModule = (targetView?: View) => {
    if (!targetView) return;
    if (targetView !== 'welcome' && targetView !== 'notifications' && !hasPermission(user, targetView as any, 'view')) {
      addNotification('Você não possui autorização para acessar o módulo desta notificação.', 'error');
      return;
    }
    if (onNavigate) {
      onNavigate(targetView);
    } else {
      setView(targetView);
    }
  };

  const handleRequestPush = async () => {
    setIsRequestingPush(true);
    try {
      const email = userEmail || 'operador@capricorniocoffees.com.br';
      const granted = await pushNotificationService.requestPermission(email);
      if (granted) {
        addNotification('Notificações no navegador ativadas com sucesso!', 'success');
      } else {
        addNotification('Permissão de notificações não foi concedida pelo navegador.', 'info');
      }
    } catch (e: any) {
      console.error(e);
      addNotification('Erro ao solicitar permissão de notificações.', 'error');
    } finally {
      setIsRequestingPush(false);
    }
  };

  const handleSendTestNotification = () => {
    notificationService.emit('info', 'Teste do Sistema de Notificações executado com sucesso!', 'Central de Alertas');
    addNotification('Notificação de teste disparada!', 'success');
  };

  return (
    <div className="space-y-6">
      {/* 4 Cards de Indicadores do Topo */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Alertas Não Lidos</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
              <Bell size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-500 font-mono mt-1">
            {unreadCount}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Pendentes de visualização</p>
        </div>

        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Críticos / Importantes</span>
            <div className="p-2 rounded-xl bg-rose-500/10 text-rose-500">
              <AlertTriangle size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400 font-mono mt-1">
            {criticalCount}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Atenção prioritária</p>
        </div>

        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Registrado</span>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
              <Layers size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-blue-600 dark:text-blue-400 font-mono mt-1">
            {totalCount}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Histórico de notificações</p>
        </div>

        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Web Push (Desktop)</span>
            <div className={`p-2 rounded-xl ${pushPermission === 'granted' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-slate-500/10 text-slate-400'}`}>
              <Smartphone size={18} />
            </div>
          </div>
          <div className="text-lg sm:text-xl font-black text-slate-800 dark:text-slate-100 mt-1 uppercase truncate">
            {pushPermission === 'granted' ? 'Ativo' : pushPermission === 'denied' ? 'Bloqueado' : 'Pendente'}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Notificações em segundo plano</p>
        </div>
      </div>

      {/* Banner de Ativação do Web Push (se não autorizado) */}
      {pushPermission !== 'granted' && pushPermission !== 'unsupported' && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-transparent border border-amber-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-500 shrink-0">
              <Radio size={20} />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                Ative as Notificações na Área de Trabalho
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Receba alertas operacionais imediatos de novas Ordens de Serviço, Não Conformidades e Lotes mesmo com a aba fechada.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRequestPush}
            disabled={isRequestingPush}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors shrink-0 shadow-sm cursor-pointer disabled:opacity-50"
          >
            {isRequestingPush ? 'Solicitando...' : 'Habilitar Web Push'}
          </button>
        </div>
      )}

      {/* Barra de Filtros, Modos & Ações */}
      <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Sub-abas de visualização */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => setFilterMode('unread')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              filterMode === 'unread'
                ? 'bg-white dark:bg-slate-800 text-amber-500 shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Não Lidas ({unreadCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('critical')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              filterMode === 'critical'
                ? 'bg-white dark:bg-slate-800 text-rose-500 shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Críticas ({criticalCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              filterMode === 'all'
                ? 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Todas ({totalCount})
          </button>
        </div>

        {/* Busca e Módulo */}
        <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3.5 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar em alertas..."
              className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <select
            value={selectedModule}
            onChange={(e) => setSelectedModule(e.target.value)}
            className="px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
          >
            <option value="ALL">Todos os Módulos</option>
            {Object.keys(MODULE_META).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        {/* Ações Rápidas */}
        <div className="flex items-center gap-2 shrink-0">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllTalosNotificationsAsRead}
              className="px-3 py-1.5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
              title="Marcar todas como lidas"
            >
              <CheckCheck size={14} /> Marcar Lidas
            </button>
          )}

          <button
            type="button"
            onClick={refreshTalosNotifications}
            className="p-2 text-slate-400 hover:text-amber-500 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
            title="Sincronizar Alertas"
          >
            <RotateCw size={15} />
          </button>

          <button
            type="button"
            onClick={handleSendTestNotification}
            className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Disparar alerta de teste"
          >
            <Send size={13} /> Testar
          </button>
        </div>
      </div>

      {/* Lista de Alertas e Notificações */}
      {filteredNotifications.length === 0 ? (
        <Card className="p-12 text-center border border-slate-200/80 dark:border-slate-800">
          <Bell size={36} className="mx-auto text-slate-400 mb-2 opacity-50" />
          <h4 className="text-base font-bold text-slate-700 dark:text-slate-200">
            Nenhuma notificação encontrada
          </h4>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            {filterMode === 'unread'
              ? 'Tudo em dia! Você visualizou todos os alertas recentes.'
              : 'Nenhum alerta corresponde aos filtros selecionados.'}
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredNotifications.map((notif) => {
            const priority = (notif.priority || notif.prioridade || 'INFO') as NotificationPriority;
            const pStyle = PRIORITY_BADGE[priority] || PRIORITY_BADGE.INFO;
            const meta = MODULE_META[notif.modulo] || MODULE_META.SISTEMA;
            const Icon = meta.icon;

            return (
              <div
                key={notif.id}
                className={`p-4 rounded-2xl border transition-all ${pStyle.border} ${
                  notif.lida
                    ? 'bg-white/60 dark:bg-slate-900/60 border-slate-200/70 dark:border-slate-800/70 opacity-80'
                    : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 shadow-sm'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  {/* Ícone e Conteúdo */}
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className={`p-2.5 rounded-xl border ${meta.bg} ${meta.text} ${meta.border} shrink-0`}>
                      <Icon size={20} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${pStyle.badge}`}>
                          {priority}
                        </span>
                        <span className="text-[10px] font-bold uppercase text-slate-400">
                          {notif.moduloLabel || notif.modulo}
                        </span>
                        <span className="text-slate-300 dark:text-slate-700">•</span>
                        <span className="text-[11px] text-slate-400 font-mono">
                          {formatTimeAgo(notif.dataCriacao)}
                        </span>
                        {!notif.lida && (
                          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" title="Nova notificação" />
                        )}
                      </div>

                      <h5 className="font-bold text-sm text-slate-900 dark:text-slate-100 leading-snug">
                        {notif.titulo}
                      </h5>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        {notif.mensagem}
                      </p>

                      {/* Ações da Notificação */}
                      <div className="flex items-center gap-3 mt-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                        {notif.targetView && (
                          <button
                            type="button"
                            onClick={() => handleNavigateToModule(notif.targetView)}
                            className="text-xs font-bold text-amber-500 hover:text-amber-400 flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <span>Ir para {notif.moduloLabel || 'o Módulo'}</span>
                            <ArrowRight size={13} />
                          </button>
                        )}

                        {!notif.lida && (
                          <button
                            type="button"
                            onClick={() => markTalosNotificationAsRead(notif.id)}
                            className="text-xs font-semibold text-slate-500 hover:text-emerald-500 flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Check size={13} /> Marcar como lida
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Botão de Dispensar */}
                  <button
                    type="button"
                    onClick={() => dismissTalosNotification(notif.id)}
                    className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                    title="Remover alerta"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

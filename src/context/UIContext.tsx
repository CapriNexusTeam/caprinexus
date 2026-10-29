import React, { createContext, useState, useContext, useCallback, useRef, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { View, NotificationItem, Ticket, TalosNotification } from '../types';
import { useAuth } from './AuthContext';
import { useData } from './DataContext';
import { ThemeMode } from '../theme/types';
import { notificationEngine, canUserAccessNotification } from '../services/notificationEngine';
import { notificationService } from '../services/notificationService';

const VALID_VIEWS: View[] = [
  'welcome',
  'list', 
  'new_ticket', 
  'my_tickets', 
  'auditing',
  'backup',
  'user_management',
  'calendar',
  'inventory_list',
  'maintenance_plans',
  'preventive_maintenance',
  'reports',
  'projects',
  'guias',
  'new_guia',
  'boletim_producao',
  'nc_ac',
  'almoxarifado',
  'consumo_glp',
  'fog',
  'horas_extras',
  'ordens_servico',
  'plano_acao',
  'inventario_patrimonial',
  'movimentacao_carga',
  'cafe_terceiros',
  'absenteismo',
  'logistica_armazem',
  'patio_logistica',
  'produtividade_operacional',
  'logistica_balanca',
  'controle_lotes',
  'calculadora_paletizacao',
  'nuvem_ideias',
  'controle_goteiras',
  'avaliacao_desempenho',
  'classificacao_rebeneficio',
  'classificacao_registro',
  'classificacao_fila',
  'teste',
  'ativos',
  'assets_list',
  'assets_create',
  'notifications',
  'despesas_viagem',
  'rdv'
];

export type TestViewMode = 'auto' | 'desktop' | 'mobile';

export function isWilianUser(userOrIdent?: any): boolean {
  if (!userOrIdent) return false;
  if (typeof userOrIdent === 'object') {
    const username = (userOrIdent.username || '').toLowerCase().trim();
    const email = (userOrIdent.email || '').toLowerCase().trim();
    return (
      username === 'wilianjcr' ||
      username === 'wilian' ||
      email === 'wilianjcr@gmail.com' ||
      email.startsWith('wilianjcr@') ||
      email.startsWith('wilian@')
    );
  }
  const clean = String(userOrIdent).toLowerCase().trim();
  return clean === 'wilianjcr' || clean === 'wilian' || clean.startsWith('wilianjcr@') || clean.startsWith('wilian@');
}

import { 
  SIDEBAR_MIN_WIDTH, 
  SIDEBAR_DEFAULT_WIDTH, 
  SIDEBAR_MAX_WIDTH, 
  SIDEBAR_STORAGE_KEY, 
  clampSidebarWidth, 
  getInitialSidebarWidth 
} from '../constants/sidebarConfig';

interface UIContextType {
  view: View;
  viewHistory: View[];
  theme: ThemeMode;
  notifications: NotificationItem[];
  talosNotifications: TalosNotification[];
  unreadTalosNotificationCount: number;
  isNotificationPanelOpen: boolean;
  canGoBack: boolean;
  ticketForModal: Ticket | null;
  sidebarWidth: number;
  setSidebarWidth: (width: number | ((prev: number) => number)) => void;
  resetSidebarWidth: () => void;
  setView: (view: View, payload?: any) => void;
  goBack: () => void;
  setTheme: (theme: ThemeMode) => void;
  testViewMode: TestViewMode;
  setTestViewMode: (mode: TestViewMode) => void;
  isWilian: boolean;
  isAuthorizedAdmin: boolean;
  effectiveViewportMode: 'mobile' | 'desktop';
  isEffectiveMobile: boolean;
  isEffectiveDesktop: boolean;
  addNotification: (message: string, type?: 'success' | 'info' | 'warning' | 'error', title?: string) => void;
  removeNotification: (id: number | string) => void;
  toggleNotificationPanel: () => void;
  openNotificationPanel: () => void;
  closeNotificationPanel: () => void;
  markTalosNotificationAsRead: (id: string) => void;
  markAllTalosNotificationsAsRead: () => void;
  dismissTalosNotification: (id: string) => void;
  refreshTalosNotifications: () => void;
  setTicketForModal: React.Dispatch<React.SetStateAction<Ticket | null>>;
  ticketFilter: Partial<Ticket> & { isOverdue?: boolean } | null;
  setTicketFilter: React.Dispatch<React.SetStateAction<Partial<Ticket> & { isOverdue?: boolean } | null>>;
  showRestrictedTabs: boolean;
  setShowRestrictedTabs: React.Dispatch<React.SetStateAction<boolean>>;
  toggleRestrictedTabs: () => void;
}

const UIContext = createContext<UIContextType | undefined>(undefined);

export const UIProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthLoading } = useAuth();
  const { dataLoading, tickets } = useData();
  const navigate = useNavigate();
  const location = useLocation();
  const viewPath = location.pathname.replace('/', '').trim();
  const view = (viewPath || 'welcome') as View;

  const isWilian = useMemo(() => isWilianUser(user), [user]);
  const isAuthorizedAdmin = useMemo(() => isWilian || user?.role === 'admin', [isWilian, user]);

  // Modo de visualização de teste (Permitido para administradores e Wilianjcr)
  const [testViewModeState, setTestViewModeState] = useState<TestViewMode>(() => {
    try {
      const saved = sessionStorage.getItem('capri_test_view_mode') || localStorage.getItem('capri_test_view_mode');
      if (saved === 'desktop' || saved === 'mobile' || saved === 'auto') {
        return saved;
      }
    } catch {}
    return 'auto';
  });

  // Se o usuário logado NÃO for administrador autorizado, forçar sempre 'auto' com segurança estrita
  const testViewMode: TestViewMode = isAuthorizedAdmin ? testViewModeState : 'auto';

  const setTestViewMode = useCallback((mode: TestViewMode) => {
    if (!isAuthorizedAdmin) {
      // Bloqueio de segurança: não-autorizados não podem ativar modos de teste
      return;
    }
    setTestViewModeState(mode);
    try {
      sessionStorage.setItem('capri_test_view_mode', mode);
      localStorage.setItem('capri_test_view_mode', mode);
    } catch {}
  }, [isAuthorizedAdmin]);

  // Modo F6: Visualização temporária de abas restritas (somente para descoberta visual, sem concessão de permissão)
  const [showRestrictedTabs, setShowRestrictedTabs] = useState<boolean>(false);

  const toggleRestrictedTabs = useCallback(() => {
    setShowRestrictedTabs(prev => !prev);
  }, []);

  // Atalho global F6 para alternância do modo de visualização de abas restritas (somente usuário autenticado)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleF6Shortcut = (e: KeyboardEvent) => {
      if (e.key !== 'F6' || e.repeat) return;
      if (!user) return;
      e.preventDefault();
      e.stopPropagation();
      setShowRestrictedTabs(prev => !prev);
    };

    window.addEventListener('keydown', handleF6Shortcut, true);
    return () => window.removeEventListener('keydown', handleF6Shortcut, true);
  }, [user]);

  // Logout desativa automaticamente o modo F6 (sessão limpa)
  useEffect(() => {
    if (!user) {
      setShowRestrictedTabs(false);
    }
  }, [user]);

  // Rastreamento dinâmico de viewport com suporte a simulação administrativa
  const [windowWidth, setWindowWidth] = useState<number>(() => (typeof window !== 'undefined' ? window.innerWidth : 1200));

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const naturalMode: 'mobile' | 'desktop' = windowWidth < 1024 ? 'mobile' : 'desktop';
  const effectiveViewportMode: 'mobile' | 'desktop' =
    testViewMode === 'desktop' ? 'desktop' : testViewMode === 'mobile' ? 'mobile' : naturalMode;
  const isEffectiveMobile = effectiveViewportMode === 'mobile';
  const isEffectiveDesktop = effectiveViewportMode === 'desktop';

  // Largura dinâmica da sidebar (Desktop fixada)
  const [sidebarWidth, setSidebarWidthState] = useState<number>(() => getInitialSidebarWidth());

  const setSidebarWidth = useCallback((newWidthOrUpdater: number | ((prev: number) => number)) => {
    setSidebarWidthState(prev => {
      const nextRaw = typeof newWidthOrUpdater === 'function' ? newWidthOrUpdater(prev) : newWidthOrUpdater;
      const nextClamped = clampSidebarWidth(nextRaw);
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(nextClamped));
      } catch {}
      if (typeof document !== 'undefined') {
        document.documentElement.style.setProperty('--sidebar-width', `${nextClamped}px`);
      }
      return nextClamped;
    });
  }, []);

  const resetSidebarWidth = useCallback(() => {
    setSidebarWidth(SIDEBAR_DEFAULT_WIDTH);
  }, [setSidebarWidth]);

  useEffect(() => {
    // Sincroniza a variável CSS global na inicialização
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--sidebar-width', `${sidebarWidth}px`);
    }
  }, [sidebarWidth]);

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const savedTheme = localStorage.getItem('theme') as ThemeMode;
    const validThemes: ThemeMode[] = ['dark-modern', 'light-modern', 'dark-solid', 'light-solid', 'retro'];
    return validThemes.includes(savedTheme) 
      ? savedTheme 
      : 'dark-modern';
  });
  
  // Centralized system notifications (Layer B - Sininho & Firestore Realtime)
  const [talosNotifications, setTalosNotifications] = useState<TalosNotification[]>([]);
  const [isNotificationPanelOpen, setIsNotificationPanelOpen] = useState(false);
  const unreadTalosNotificationCount = useMemo(() => talosNotifications.filter(n => !n.lida).length, [talosNotifications]);
  const [ticketForModal, setTicketForModal] = useState<Ticket | null>(null);
  
  const [ticketFilter, setTicketFilter] = useState<Partial<Ticket> & { isOverdue?: boolean } | null>(null);

  // Assinatura única em tempo real via NotificationEngine com cleanup
  useEffect(() => {
    if (!user) {
      setTalosNotifications([]);
      return;
    }

    const unsubscribe = notificationEngine.subscribeToNotifications(user, (items) => {
      setTalosNotifications(items);
    });

    return () => {
      unsubscribe();
    };
  }, [user]);

  const refreshTalosNotifications = useCallback(() => {
    // Listener do Firestore é em tempo real; mantido para compatibilidade de interface
  }, []);

  const addNotification = useCallback((message: string, type: 'success' | 'info' | 'warning' | 'error' = 'info', title?: string) => {
    notificationService.emit(type, message, title);
  }, []);

  const removeNotification = useCallback((id: number | string) => {
    notificationService.dismiss(String(id));
  }, []);

  const toggleNotificationPanel = useCallback(() => {
    setIsNotificationPanelOpen(prev => !prev);
  }, []);

  const openNotificationPanel = useCallback(() => {
    setIsNotificationPanelOpen(true);
  }, []);

  const closeNotificationPanel = useCallback(() => {
    setIsNotificationPanelOpen(false);
  }, []);
  
  const markTalosNotificationAsRead = useCallback((id: string) => {
    const target = talosNotifications.find(n => n.id === id);
    if (target && !canUserAccessNotification(user, target)) {
      console.warn('[UIContext] Tentativa não autorizada de marcar notificação como lida:', id);
      return;
    }
    if (user?.email) {
      notificationEngine.markAsRead(id, user.email, user);
    }
    setTalosNotifications(prev => prev.map(n => n.id === id ? { ...n, lida: true } : n));
  }, [user, talosNotifications]);

  const markAllTalosNotificationsAsRead = useCallback(() => {
    const unreadAuthorized = talosNotifications.filter(n => !n.lida && canUserAccessNotification(user, n));
    const unreadIds = unreadAuthorized.map(n => n.id);
    if (user?.email && unreadIds.length > 0) {
      notificationEngine.markAllAsRead(unreadIds, user.email, user);
    }
    setTalosNotifications(prev => prev.map(n => ({ ...n, lida: true })));
  }, [talosNotifications, user]);

  const dismissTalosNotification = useCallback((id: string) => {
    const target = talosNotifications.find(n => n.id === id);
    if (target && !canUserAccessNotification(user, target)) {
      console.warn('[UIContext] Tentativa não autorizada de descartar notificação:', id);
      return;
    }
    if (user?.email) {
      notificationEngine.dismissNotification(id, user.email, user);
    }
    setTalosNotifications(prev => prev.filter(n => n.id !== id));
  }, [user, talosNotifications]);

  const setTheme = (newTheme: ThemeMode) => {
      setThemeState(newTheme);
      localStorage.setItem('theme', newTheme);
  };
  
  useEffect(() => {
    // Rotas públicas que não exigem autenticação NUNCA devem ser redirecionadas para /welcome
    const isPublic = 
      location.pathname.startsWith('/r/') ||
      location.pathname.startsWith('/v/') ||
      location.pathname.startsWith('/calendario-pragas') ||
      location.pathname.startsWith('/fog-externo') ||
      location.pathname.startsWith('/ativo/') ||
      (typeof window !== 'undefined' && (
        window.location.hash.includes('/r/') ||
        window.location.hash.includes('/v/') ||
        window.location.hash.includes('8F4K92XQ') ||
        window.location.hash.includes('calendario-pragas') ||
        window.location.hash.includes('fog-externo') ||
        window.location.hash.includes('/ativo/') ||
        window.location.search.includes('view_public_termonebulizacao') ||
        window.location.hash.includes('view_public_termonebulizacao') ||
        window.location.pathname.includes('/r/') ||
        window.location.pathname.includes('/v/') ||
        window.location.pathname.includes('8F4K92XQ') ||
        window.location.pathname.includes('calendario-pragas') ||
        window.location.pathname.includes('fog-externo') ||
        window.location.pathname.includes('/ativo/') ||
        window.location.href.includes('/r/') ||
        window.location.href.includes('8F4K92XQ')
      ));

    if (!isAuthLoading && !user && !isPublic) {
      try {
        navigate('/welcome');
      } catch {}
    }
  }, [user, isAuthLoading, navigate, location.pathname]);

  // Mantém talos_current_view sincronizado com a rota ativa
  useEffect(() => {
    if (view && view !== 'welcome' && VALID_VIEWS.includes(view)) {
      try {
        localStorage.setItem('talos_current_view', view);
      } catch {}
    }
  }, [view]);

  const handleSetView = (newView: View, payload?: any) => {
    console.log(`[Talos UIContext] Navigating from "${view}" to "${newView}"`, payload || '');
    if ((newView === 'list' || newView === 'preventive_maintenance' || newView === 'my_tickets') && !payload) {
        setTicketFilter(null);
    } else if (newView === 'list' && payload?.filter) {
        setTicketFilter(payload.filter);
    }

    try {
      localStorage.setItem('talos_current_view', newView);
    } catch {}
    navigate(`/${newView}`);
    setIsNotificationPanelOpen(false);
  };

  const goBack = () => {
    navigate(-1);
    setIsNotificationPanelOpen(false);
  };

  const value = {
    view,
    viewHistory: [],
    theme,
    notifications: [],
    talosNotifications,
    unreadTalosNotificationCount,
    isNotificationPanelOpen,
    canGoBack: location.key !== 'default',
    ticketForModal,
    sidebarWidth,
    setSidebarWidth,
    resetSidebarWidth,
    setView: handleSetView,
    goBack,
    setTheme,
    testViewMode,
    setTestViewMode,
    isWilian,
    isAuthorizedAdmin,
    effectiveViewportMode,
    isEffectiveMobile,
    isEffectiveDesktop,
    addNotification,
    removeNotification,
    toggleNotificationPanel,
    openNotificationPanel,
    closeNotificationPanel,
    markTalosNotificationAsRead,
    markAllTalosNotificationsAsRead,
    dismissTalosNotification,
    refreshTalosNotifications,
    setTicketForModal,
    ticketFilter,
    setTicketFilter,
    showRestrictedTabs,
    setShowRestrictedTabs,
    toggleRestrictedTabs
  };

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
};

export const useUI = () => {
  const context = useContext(UIContext);
  if (context === undefined) {
    throw new Error('useUI must be used within a UIProvider');
  }
  return context;
};

import React, { useState, useEffect } from 'react';
import { Menu } from 'lucide-react';
import { UserRole, View, AppUser } from '../types';
import { ROLE_DISPLAY_NAMES, hasPermission } from '../rbac';

import { Button, Spinner, Card } from './ui';
import { useUI } from '../context/UIContext';
import GlobalBackground from './GlobalBackground';
import ProfileModal from './ProfileModal';
import Sidebar from './Sidebar';
import Header from './Header';
import { MobileBottomNav } from './navigation/MobileBottomNav';
import { PwaInstallPrompt } from './pwa/PwaInstallPrompt';
import { NotificationPromptModal } from './pwa/NotificationPromptModal';
import { CookieConsentBanner } from './pwa/CookieConsentBanner';
import { OsAberturaGlobalModal } from './ordensServico/components/OsAberturaGlobalModal';
import { NotificationPanel } from './NotificationPanel';
import { manutencaoService } from '../services/manutencaoService';
import { RetroDesktop } from './retro/RetroDesktop';
import { RetroWindowWrapper } from './retro/RetroWindowWrapper';
import { RetroTaskbar } from './retro/RetroTaskbar';
import { MENU_ITEMS_CONFIG } from './Sidebar';
import { SidebarResizeHandle } from './SidebarResizeHandle';
import { CustomCursor } from './common/CustomCursor';

interface LayoutProps {
  userEmail: string;
  username?: string;
  userRole: UserRole;
  user?: AppUser;
  view: View;
  setView: (view: View) => void;
  onLogout: () => void;
  ticketCount: number;
  preventiveCount?: number;
  inventoryCount?: number;
  plansCount?: number;
  projectsCount?: number;
  guiasCount?: number;
  unreadNotificationCount?: number;
  children: React.ReactNode;
  goBack: () => void;
  canGoBack: boolean;
  theme: string;
  setTheme: (theme: string) => void;
}

// RoleAvatar, ProfileModal, Sidebar extracted to separate files


const Layout: React.FC<LayoutProps> = ({ children, username, ...props }) => {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const { 
      isNotificationPanelOpen, 
      toggleNotificationPanel, 
      addNotification, 
      testViewMode, 
      setTestViewMode, 
      isWilian,
      isAuthorizedAdmin,
      isEffectiveMobile,
      sidebarWidth,
      setSidebarWidth,
      resetSidebarWidth
    } = useUI();
    const isWelcome = props.view === 'welcome';
    
    const [profileModalOpen, setProfileModalOpen] = useState(false);

    const displayName = props.user?.username || username;
    const canCreateOs = hasPermission(props.user || ({ role: props.userRole } as any), 'ordens_servico', 'create');

    const forcedMobile = isAuthorizedAdmin && testViewMode === 'mobile';
    const forcedDesktop = isAuthorizedAdmin && testViewMode === 'desktop';

    const [isPinned, setIsPinned] = useState<boolean>(() => {
        try {
            return localStorage.getItem('talos_sidebar_pinned') === 'true';
        } catch {
            return false;
        }
    });

    const togglePin = () => {
        setIsPinned(prev => {
            const next = !prev;
            try {
                localStorage.setItem('talos_sidebar_pinned', String(next));
            } catch {
                // ignore
            }
            return next;
        });
    };

    const mainRef = React.useRef<HTMLElement>(null);

    const resetScrollToTop = () => {
        if (mainRef.current) {
            mainRef.current.scrollTop = 0;
            if (typeof mainRef.current.scrollTo === 'function') {
                mainRef.current.scrollTo({ top: 0, left: 0, behavior: 'instant' });
            }
        }
        window.scrollTo(0, 0);
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
    };

    useEffect(() => {
        // Always reset scroll to the top when navigating between views
        resetScrollToTop();
    }, [props.view]);

    // Global listener for explicit scroll reset events (e.g. from tab navigation)
    useEffect(() => {
        const handleGlobalResetScroll = () => {
            resetScrollToTop();
        };
        window.addEventListener('talos_reset_scroll', handleGlobalResetScroll);
        return () => window.removeEventListener('talos_reset_scroll', handleGlobalResetScroll);
    }, []);

    // Atalho global de teclado: Alt + N para abrir o modal de Nova O.S
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.altKey && (e.key === 'n' || e.key === 'N')) {
                e.preventDefault();
                manutencaoService.openNovaOsModal();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    const handleNavigation = (view: View) => {
        props.setView(view);
        if (!isPinned || forcedMobile || isEffectiveMobile) {
            setSidebarOpen(false);
        }
        resetScrollToTop();
    };

    const isRetro = props.theme === 'retro';
    const [activeRetroFolder, setActiveRetroFolder] = useState<string | null>(null);
    const currentModuleConfig = MENU_ITEMS_CONFIG.find(item => item.view === props.view);
    const currentModuleLabel = currentModuleConfig?.label || String(props.view);

    const mainClass = `flex-1 w-full min-h-0 relative pb-16 md:pb-0 ${isWelcome ? 'is-welcome-main pt-16 overflow-y-auto' : 'custom-scroll overflow-y-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6'}`;

    if (isRetro) {
      return (
        <div className="relative h-screen w-full max-w-full font-sans text-black flex flex-col overflow-hidden select-none bg-[#008080]">
            <ProfileModal 
                isOpen={profileModalOpen} 
                onClose={() => setProfileModalOpen(false)} 
                userEmail={props.userEmail} 
                username={username || displayName} 
                userRole={props.userRole} 
            />

            {/* Retro Desktop or Window Wrapper */}
            <div className="flex-1 w-full min-h-0 relative overflow-hidden">
                {isWelcome ? (
                    <RetroDesktop 
                        onNavigate={handleNavigation}
                        userRole={props.userRole}
                        userEmail={props.userEmail}
                        username={username || displayName}
                        activeFolder={activeRetroFolder}
                        setActiveFolder={setActiveRetroFolder}
                    />
                ) : (
                    <RetroWindowWrapper
                        view={props.view}
                        label={currentModuleLabel}
                        onClose={() => handleNavigation('welcome')}
                        onMinimize={() => handleNavigation('welcome')}
                        canGoBack={props.canGoBack}
                        goBack={props.goBack}
                        username={username || displayName}
                        userRole={props.userRole}
                        theme={props.theme}
                        setTheme={props.setTheme}
                        onOpenNovaOs={() => manutencaoService.openNovaOsModal()}
                    >
                        {children}
                    </RetroWindowWrapper>
                )}
            </div>

            {/* Retro Taskbar */}
            <RetroTaskbar 
                currentView={props.view}
                onNavigate={handleNavigation}
                userRole={props.userRole}
                userEmail={props.userEmail}
                username={username || displayName}
                theme={props.theme}
                setTheme={props.setTheme}
                onLogout={props.onLogout}
                onOpenProfile={() => setProfileModalOpen(true)}
                onToggleNotifications={toggleNotificationPanel}
                unreadNotificationCount={props.unreadNotificationCount}
                onOpenNovaOs={() => manutencaoService.openNovaOsModal()}
                activeFolderName={activeRetroFolder}
                onToggleFolder={(folder) => setActiveRetroFolder(folder)}
            />

            {/* Modais Globais */}
            <OsAberturaGlobalModal />
            <PwaInstallPrompt />
            <NotificationPromptModal />
            <CookieConsentBanner />
            {isNotificationPanelOpen && <NotificationPanel />}
        </div>
      );
    }

    return (
    <div className={`relative h-screen w-full max-w-full font-sans text-slate-800 dark:text-slate-200 flex flex-col overflow-hidden ${
        forcedMobile ? 'capri-force-mobile-root' : ''
    }`}>
        {/* Badge Indicador de Modo de Teste (Exclusivo para Wilianjcr quando em modo forçado) */}
        {isAuthorizedAdmin && testViewMode !== 'auto' && (
            <div className="fixed top-2 left-1/2 -translate-x-1/2 z-[100] pointer-events-none select-none">
                <div className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider shadow-lg border backdrop-blur-md flex items-center gap-1.5 animate-in fade-in duration-300 ${
                    testViewMode === 'mobile'
                        ? 'bg-amber-500/90 text-slate-950 border-amber-400 shadow-amber-500/30'
                        : 'bg-indigo-600/90 text-white border-indigo-400 shadow-indigo-600/30'
                }`}>
                    <span className="w-2 h-2 rounded-full bg-current animate-pulse" />
                    <span>Modo de Teste: {testViewMode === 'mobile' ? 'MOBILE' : 'DESKTOP'}</span>
                </div>
            </div>
        )}

        {/* Cursor Personalizado Exclusivo Global */}
        <CustomCursor />

        {/* Main Content wrapper */}
        <div className="relative z-10 flex flex-row h-full w-full overflow-hidden min-h-0">
            <ProfileModal 
                isOpen={profileModalOpen} 
                onClose={() => setProfileModalOpen(false)} 
                userEmail={props.userEmail} 
                username={username || displayName} 
                userRole={props.userRole} 
            />

            {/* Pinned Desktop Sidebar (Oculta se forcedMobile estiver ativo) */}
            {isPinned && !forcedMobile && (
                <aside 
                    style={{ width: `${sidebarWidth}px` }}
                    className={`shrink-0 h-full border-r border-slate-200 dark:border-slate-800 flex-col bg-white dark:bg-slate-900 z-30 shadow-md relative transition-[width] duration-75 ease-out select-none ${
                        forcedDesktop ? 'flex' : 'hidden md:flex'
                    }`}
                >
                    <Sidebar 
                        {...props} 
                        username={username || displayName}
                        setView={handleNavigation} 
                        isPinned={isPinned}
                        onTogglePin={togglePin}
                        onOpenProfile={() => setProfileModalOpen(true)}
                    />
                    
                    {/* Divisor / Resize Handle arrastável horizontalmente */}
                    <SidebarResizeHandle 
                        sidebarWidth={sidebarWidth}
                        onWidthChange={setSidebarWidth}
                        onReset={resetSidebarWidth}
                    />
                </aside>
            )}

            {/* Unified Overlay Sidebar (Mobile & Desktop when unpinned) */}
            <div className={`fixed inset-0 z-[60] flex transition-transform duration-300 ${
                isPinned && !forcedMobile ? (forcedDesktop ? 'hidden' : 'md:hidden') : ''
            } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
                <aside className="w-80 max-w-[85vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-full shadow-2xl relative z-50">
                    <Sidebar 
                        {...props} 
                        username={username || displayName}
                        setView={handleNavigation} 
                        isPinned={isPinned}
                        onTogglePin={togglePin}
                        onOpenProfile={() => setProfileModalOpen(true)}
                    />
                </aside>
                {/* Backdrop */}
                <div 
                    className={`fixed inset-0 bg-black/40 z-40 transition-opacity duration-300 ${sidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} 
                    onClick={() => setSidebarOpen(false)}
                ></div>
            </div>

            {/* Right Column (Header + Main Content) */}
            <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden relative">
                <Header 
                    isWelcome={isWelcome}
                    setSidebarOpen={setSidebarOpen}
                    setView={handleNavigation}
                    toggleNotificationPanel={toggleNotificationPanel}
                    unreadNotificationCount={props.unreadNotificationCount}
                    userRole={props.userRole}
                    userEmail={props.userEmail}
                    username={username || displayName}
                    theme={props.theme}
                    setTheme={props.setTheme}
                    onLogout={props.onLogout}
                    setProfileModalOpen={setProfileModalOpen}
                />

                {/* Main Content Area */}
                <main ref={mainRef} className={mainClass}>
                    {children}
                </main>

                {/* Mobile Touch Bottom Navigation Bar */}
                <div className={forcedDesktop ? 'hidden' : (forcedMobile ? 'block' : 'md:hidden')}>
                    <MobileBottomNav
                        currentView={props.view}
                        onNavigate={handleNavigation}
                        onOpenQuickOs={() => manutencaoService.openNovaOsModal()}
                        onOpenMenu={() => setSidebarOpen(true)}
                        canCreateOs={canCreateOs}
                    />
                </div>

                {/* Pop-up / Modal Global Flutuante de Abertura de O.S (Acessível em todas as telas) */}
                <OsAberturaGlobalModal />

                {/* PWA Smart Install Banner */}
                <PwaInstallPrompt />

                {/* Web Push Notification Opt-In Prompt */}
                <NotificationPromptModal />

                {/* Discreet Essential Cookies Banner */}
                <CookieConsentBanner />

                {/* Central Drawer Global de Notificações */}
                {isNotificationPanelOpen && <NotificationPanel />}
            </div>
        </div>
    </div>
  );
};

export default Layout;

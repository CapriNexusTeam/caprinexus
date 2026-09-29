import React from 'react';
import { Menu, Bell } from 'lucide-react';
import { UserRole, View } from '../types';
import { TalosBrainLogo } from './TalosBrainLogo';

interface HeaderProps {
    isWelcome: boolean;
    setSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
    setView: (view: View) => void;
    toggleNotificationPanel: () => void;
    unreadNotificationCount?: number;
    userRole: UserRole;
    userEmail: string;
    username?: string;
    theme: string;
    setTheme: (theme: string) => void;
    onLogout: () => void;
    setProfileModalOpen: (open: boolean) => void;
}

const Header: React.FC<HeaderProps> = ({
    isWelcome,
    setSidebarOpen,
    setView,
    toggleNotificationPanel,
    unreadNotificationCount = 0
}) => {
    let headerClass = "";
    if (isWelcome) {
        headerClass = "absolute top-0 left-0 right-0 z-50 bg-slate-900/30 backdrop-blur-md border-b border-white/10 h-16";
    } else {
        headerClass = "relative z-50 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md shadow-xs h-16 border-b border-slate-200 dark:border-slate-800 opacity-100";
    }

    return (
        <header className={`flex items-center justify-between px-6 ${headerClass}`}>
            {/* Left Side: Botão de Menu de Navegação + Logo CAPRI NEXUS */}
            <div className="flex items-center gap-3.5 pointer-events-auto">
                <div 
                    className={`talos-menu-btn-container ${isWelcome ? 'is-welcome' : ''}`}
                >
                    <span className="talos-menu-btn-contour" aria-hidden="true" />
                    <button
                        type="button"
                        onClick={(e) => { e.preventDefault(); setSidebarOpen(s => !s); }}
                        className={`talos-menu-btn-inner p-2 ${isWelcome ? 'bg-slate-950/70 hover:bg-slate-900 text-white/80' : 'bg-white/95 dark:bg-slate-900/95 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'}`}
                        title="Menu de Navegação"
                        aria-label="Abrir menu de navegação lateral"
                    >
                        <Menu size={24} />
                    </button>
                </div>

                {/* Logo CAPRI NEXUS Oficial com Ícone do Cérebro */}
                <button
                    type="button"
                    onClick={(e) => {
                        e.preventDefault();
                        if (setView) setView('welcome');
                    }}
                    className="flex items-center gap-2.5 text-left outline-none rounded-lg p-1 -m-1 cursor-pointer transition-opacity hover:opacity-85 group"
                    title="Ir para a Tela Inicial (CAPRI NEXUS)"
                    aria-label="CAPRI NEXUS - Ir para a Tela Inicial"
                >
                    <TalosBrainLogo className="h-8 w-8 shrink-0 transition-transform duration-200 group-hover:scale-105" />
                    <span className="talos-brand-gradient text-xl font-black tracking-wider uppercase whitespace-nowrap leading-none">
                        CAPRI NEXUS
                    </span>
                </button>
            </div>

            {/* Right Side: Apenas o Botão de Notificações com Sininho e Quantidade */}
            <div className="flex items-center gap-2 pointer-events-auto">
                <button 
                    type="button"
                    onClick={(e) => { e.preventDefault(); toggleNotificationPanel(); }} 
                    className={`group flex items-center gap-2 px-3 py-1.5 rounded-full transition-all cursor-pointer font-medium text-xs border ${
                        isWelcome 
                            ? 'bg-slate-900/60 hover:bg-slate-800/80 text-white border-white/15 hover:border-amber-400/40 shadow-sm' 
                            : 'bg-slate-100/90 hover:bg-slate-200/90 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 shadow-xs'
                    }`} 
                    title="Notificações do Sistema"
                    aria-label="Notificações do Sistema"
                >
                    <Bell 
                        size={17} 
                        className={`transition-transform group-hover:scale-110 ${
                            unreadNotificationCount > 0 
                                ? 'text-amber-500 dark:text-amber-400 fill-amber-500/20' 
                                : 'text-slate-500 dark:text-slate-400'
                        }`} 
                    />
                    <span 
                        className={`inline-flex items-center justify-center px-1.5 py-0.5 text-[11px] font-bold rounded-full transition-colors ${
                            unreadNotificationCount > 0
                                ? 'bg-red-500 text-white min-w-[18px] shadow-xs'
                                : 'text-slate-400 dark:text-slate-500 bg-slate-200/70 dark:bg-slate-700/60 px-2'
                        }`}
                    >
                        {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                    </span>
                </button>
            </div>
        </header>
    );
};

export default Header;

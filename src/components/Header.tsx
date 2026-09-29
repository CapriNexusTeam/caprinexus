import React, { useState, useRef, useEffect } from 'react';
import { Menu, Bell, Settings, Moon, Sun, LogOut } from 'lucide-react';
import { UserRole, View } from '../types';
import { ROLE_DISPLAY_NAMES } from '../rbac';
import RoleAvatar from './RoleAvatar';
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
    unreadNotificationCount,
    userRole,
    userEmail,
    username,
    theme,
    setTheme,
    onLogout,
    setProfileModalOpen
}) => {
    const [isProfileDropdownOpen, setProfileDropdownOpen] = useState(false);
    const profileDropdownRef = useRef<HTMLDivElement>(null);

    const cycleTheme = () => {
        const themes = ['dark-modern', 'light-modern', 'dark-solid', 'light-solid'];
        const currentIndex = themes.indexOf(theme);
        const nextIndex = (currentIndex + 1) % themes.length;
        setTheme(themes[nextIndex]);
    };

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target as Node)) {
                setProfileDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    let headerClass = "";
    if (isWelcome) {
        headerClass = "absolute top-0 left-0 right-0 z-50 bg-slate-900/30 backdrop-blur-md border-b border-white/10 h-16";
    } else {
        headerClass = "relative z-50 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md shadow-xs h-16 border-b border-slate-200 dark:border-slate-800 opacity-100";
    }

    return (
        <header className={`flex items-center justify-between px-6 ${headerClass}`}>
            {/* Left Side */}
            <div className="flex items-center gap-4 pointer-events-auto">
                <div 
                    className={`talos-menu-btn-container ${isWelcome ? 'is-welcome' : ''}`}
                >
                    <span className="talos-menu-btn-contour" aria-hidden="true" />
                    <button
                        type="button"
                        onClick={(e) => { e.preventDefault(); setSidebarOpen(s => !s); }}
                        className={`talos-menu-btn-inner p-2 ${isWelcome ? 'bg-slate-950/70 hover:bg-slate-900 text-white/80' : 'bg-white/95 dark:bg-slate-900/95 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'}`}
                        title="Menu de Navegação"
                    >
                        <Menu size={24} />
                    </button>
                </div>
                <button 
                    type="button"
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setView('welcome');
                    }}
                    className="flex items-center gap-2.5 hover:opacity-80 transition-opacity cursor-pointer text-left outline-none rounded-lg p-1 -m-1"
                    title="Ir para a Tela Inicial (CAPRI NEXUS)"
                >
                     <TalosBrainLogo className="h-8 w-8 shrink-0" />
                     <span className="talos-brand-gradient text-xl font-black tracking-wider uppercase inline-block">
                       CAPRI NEXUS
                     </span>
                </button>
            </div>

            {/* Right Side */}
            <div className="flex items-center gap-2 pointer-events-auto">
                 <button 
                    type="button"
                    onClick={(e) => { e.preventDefault(); toggleNotificationPanel(); }} 
                    className={`relative p-2 rounded-full transition-colors ${isWelcome ? 'text-white/80 hover:bg-white/10' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'}`} 
                    title="Notificações"
                 >
                    <Bell size={20}/>
                    {unreadNotificationCount && unreadNotificationCount > 0 && (
                        <span className="absolute top-1 right-1 flex h-4 w-4">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-4 w-4 bg-red-500 text-white text-[10px] items-center justify-center font-bold">
                                {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                            </span>
                        </span>
                    )}
                </button>
                
                <div className="relative" ref={profileDropdownRef}>
                    <button 
                        type="button"
                        onClick={(e) => { e.preventDefault(); setProfileDropdownOpen(p => !p); }} 
                        className="flex items-center gap-2 p-1 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                    >
                        <RoleAvatar role={userRole} email={userEmail} username={username} />
                    </button>
                    {isProfileDropdownOpen && (
                        <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 py-1 animate-scale-in z-[100]">
                            <div className="px-4 py-2.5 border-b dark:border-slate-700 mb-1 bg-slate-50/60 dark:bg-slate-800/60">
                                <div className="flex items-center justify-between gap-2 mb-1">
                                    <span className="talos-brand-gradient text-xs font-black tracking-wider uppercase shrink-0">CAPRI NEXUS</span>
                                    <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 font-mono font-bold uppercase shrink-0">ENTERPRISE</span>
                                </div>
                                <p className="font-semibold text-sm text-slate-800 dark:text-slate-100 truncate">{username || userEmail.split('@')[0]}</p>
                                <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">{ROLE_DISPLAY_NAMES[userRole]}</p>
                            </div>
                            <button 
                                type="button"
                                onClick={(e) => { e.preventDefault(); setProfileModalOpen(true); setProfileDropdownOpen(false); }} 
                                className="w-full text-left flex items-center gap-3 px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                            >
                                <Settings size={16}/> Configurações de Perfil
                            </button>
                            <div className="px-3 py-2 space-y-2.5">
                                {/* Grupo 1: Com Arte de Fundo */}
                                <div>
                                    <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1 mb-1">
                                        <span>Com Arte de Fundo</span>
                                        <span className="text-[9px] font-medium text-amber-500/90 lowercase">padrão</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-900/80 p-1 rounded-xl">
                                        <button
                                            type="button"
                                            onClick={(e) => { e.preventDefault(); setTheme('dark-modern'); }}
                                            className={`px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                                theme === 'dark-modern' 
                                                    ? 'bg-slate-800 text-amber-400 shadow-xs border border-slate-700' 
                                                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                                            }`}
                                            title="Tema Escuro com Papel de Parede"
                                        >
                                            <Moon size={13} />
                                            <span className="text-[11px]">Escuro</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => { e.preventDefault(); setTheme('light-modern'); }}
                                            className={`px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                                theme === 'light-modern' 
                                                    ? 'bg-white text-amber-600 shadow-xs border border-slate-200' 
                                                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                                            }`}
                                            title="Tema Claro com Papel de Parede"
                                        >
                                            <Sun size={13} />
                                            <span className="text-[11px]">Claro</span>
                                        </button>
                                    </div>
                                </div>

                                {/* Grupo 2: Fundo Sólido (Sem Arte) */}
                                <div>
                                    <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1 mb-1">
                                        <span>Fundo Sólido (Sem Arte)</span>
                                        <span className="text-[9px] font-medium text-blue-500/90 lowercase">foco</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-900/80 p-1 rounded-xl">
                                        <button
                                            type="button"
                                            onClick={(e) => { e.preventDefault(); setTheme('dark-solid'); }}
                                            className={`px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                                theme === 'dark-solid' 
                                                    ? 'bg-slate-800 text-amber-400 shadow-xs border border-slate-700' 
                                                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                                            }`}
                                            title="Tema Escuro com Fundo Sólido (sem papel de parede)"
                                        >
                                            <Moon size={13} />
                                            <span className="text-[11px]">Escuro</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => { e.preventDefault(); setTheme('light-solid'); }}
                                            className={`px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                                theme === 'light-solid' 
                                                    ? 'bg-white text-amber-600 shadow-xs border border-slate-200' 
                                                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                                            }`}
                                            title="Tema Claro com Fundo Sólido (sem papel de parede)"
                                        >
                                            <Sun size={13} />
                                            <span className="text-[11px]">Claro</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                            <div className="h-px bg-slate-200 dark:bg-slate-700 my-1"></div>
                             <button 
                                type="button"
                                onClick={(e) => { e.preventDefault(); onLogout(); }} 
                                className="w-full text-left flex items-center gap-3 px-4 py-2 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/50"
                            >
                                <LogOut size={16}/> Sair
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
};

export default Header;

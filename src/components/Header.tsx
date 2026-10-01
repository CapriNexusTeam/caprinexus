import React, { useState, useRef, useEffect } from 'react';
import { Menu, Bell, Moon, Sun, Palette, Settings, Key, LogOut, ChevronDown, User, Shield, Check } from 'lucide-react';
import { UserRole, View } from '../types';
import { TalosBrainLogo } from './TalosBrainLogo';
import RoleAvatar from './RoleAvatar';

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
    unreadNotificationCount = 0,
    userRole,
    userEmail,
    username,
    theme,
    setTheme,
    onLogout,
    setProfileModalOpen
}) => {
    const [themeMenuOpen, setThemeMenuOpen] = useState(false);
    const [userMenuOpen, setUserMenuOpen] = useState(false);

    const themeMenuRef = useRef<HTMLDivElement>(null);
    const userMenuRef = useRef<HTMLDivElement>(null);

    // Fecha dropdowns ao clicar fora
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
                setThemeMenuOpen(false);
            }
            if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
                setUserMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const displayName = username || userEmail.split('@')[0] || 'Usuário';

    let headerClass = "";
    if (isWelcome) {
        headerClass = "absolute top-0 left-0 right-0 z-50 bg-slate-900/30 backdrop-blur-md border-b border-white/10 h-16";
    } else {
        headerClass = "relative z-50 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md shadow-xs h-16 border-b border-slate-200 dark:border-slate-800 opacity-100";
    }

    return (
        <header className={`flex items-center justify-between px-4 sm:px-6 ${headerClass}`}>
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

            {/* Right Side: Notificações + Seletor de Temas + Menu do Usuário (Alterar Senha / Perfil) */}
            <div className="flex items-center gap-2 sm:gap-2.5 pointer-events-auto">
                {/* 1. Botão de Notificações */}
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
                        size={16} 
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

                {/* 2. Menu Seletor de Temas */}
                <div className="relative" ref={themeMenuRef}>
                    <button
                        type="button"
                        onClick={() => setThemeMenuOpen(prev => !prev)}
                        className={`p-2 rounded-full border transition-all cursor-pointer flex items-center justify-center ${
                            isWelcome
                                ? 'bg-slate-900/60 hover:bg-slate-800/80 text-white border-white/15'
                                : 'bg-slate-100/90 hover:bg-slate-200/90 dark:bg-slate-800/80 dark:hover:bg-slate-750 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700 shadow-xs'
                        }`}
                        title="Alterar Tema Visual do Sistema"
                        aria-label="Alterar Tema Visual"
                    >
                        <Palette size={16} className="text-indigo-600 dark:text-indigo-400" />
                    </button>

                    {themeMenuOpen && (
                        <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
                            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                                    <Palette size={14} className="text-indigo-600 dark:text-indigo-400" />
                                    <span>Temas do Sistema</span>
                                </span>
                            </div>

                            {/* Grupo 1: Com Arte de Fundo Oficial */}
                            <div className="mb-2.5">
                                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1 mb-1">
                                    Com Arte Temática
                                </div>
                                <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-800/70 p-1 rounded-xl">
                                    <button
                                        type="button"
                                        onClick={() => { setTheme('dark-modern'); setThemeMenuOpen(false); }}
                                        className={`px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                            theme === 'dark-modern'
                                                ? 'bg-slate-900 text-amber-400 shadow-xs border border-slate-700'
                                                : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                                        }`}
                                    >
                                        <Moon size={12} />
                                        <span>Escuro</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => { setTheme('light-modern'); setThemeMenuOpen(false); }}
                                        className={`px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                            theme === 'light-modern'
                                                ? 'bg-white text-amber-600 shadow-xs border border-slate-200'
                                                : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                                        }`}
                                    >
                                        <Sun size={12} />
                                        <span>Claro</span>
                                    </button>
                                </div>
                            </div>

                            {/* Grupo 2: Fundo Sólido */}
                            <div>
                                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1 mb-1">
                                    Fundo Sólido (Foco)
                                </div>
                                <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-800/70 p-1 rounded-xl">
                                    <button
                                        type="button"
                                        onClick={() => { setTheme('dark-solid'); setThemeMenuOpen(false); }}
                                        className={`px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                            theme === 'dark-solid'
                                                ? 'bg-slate-900 text-amber-400 shadow-xs border border-slate-700'
                                                : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                                        }`}
                                    >
                                        <Moon size={12} />
                                        <span>Escuro</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => { setTheme('light-solid'); setThemeMenuOpen(false); }}
                                        className={`px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                            theme === 'light-solid'
                                                ? 'bg-white text-amber-600 shadow-xs border border-slate-200'
                                                : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                                        }`}
                                    >
                                        <Sun size={12} />
                                        <span>Claro</span>
                                    </button>
                                </div>
                            </div>

                            {/* Grupo 3: 5º Tema — Retrô (Computador Clássico 90s) */}
                            <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-700/60">
                                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1 mb-1">
                                    Experiência Nostálgica
                                </div>
                                <button
                                    type="button"
                                    onClick={() => { setTheme('retro'); setThemeMenuOpen(false); }}
                                    className={`w-full px-2.5 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                                        theme === 'retro'
                                            ? 'bg-amber-600 text-white shadow-xs font-black'
                                            : 'bg-slate-100 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                                    }`}
                                >
                                    <span className="flex items-center gap-2">
                                        <span className="text-base select-none">🖥️</span>
                                        <span className="font-sans font-bold">Retrô (Clássico)</span>
                                    </span>
                                    {theme === 'retro' && <Check size={14} className="text-white shrink-0" />}
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* 3. Menu de Perfil / Usuário (Alterar Senha, Perfil e Logout) */}
                <div className="relative" ref={userMenuRef}>
                    <button
                        type="button"
                        onClick={() => setUserMenuOpen(prev => !prev)}
                        className={`flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full border transition-all cursor-pointer ${
                            isWelcome
                                ? 'bg-slate-900/60 hover:bg-slate-800/80 text-white border-white/15'
                                : 'bg-slate-100/90 hover:bg-slate-200/90 dark:bg-slate-800/80 dark:hover:bg-slate-750 text-slate-800 dark:text-slate-100 border-slate-200/80 dark:border-slate-700 shadow-xs'
                        }`}
                        title="Meu Perfil e Opções"
                        aria-label="Abrir menu do usuário"
                    >
                        <RoleAvatar role={userRole} username={displayName} size="w-7 h-7" />
                        <span className="text-xs font-bold max-w-[90px] sm:max-w-[130px] truncate hidden sm:inline">
                            {displayName}
                        </span>
                        <ChevronDown size={13} className={`text-slate-400 transition-transform duration-150 ${userMenuOpen ? 'rotate-180' : ''}`} />
                    </button>

                    {userMenuOpen && (
                        <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                            {/* Cabeçalho do usuário */}
                            <div className="px-3 py-2.5 border-b border-slate-100 dark:border-slate-800">
                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                    {displayName}
                                </p>
                                <span className="inline-block mt-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wide">
                                    {userRole}
                                </span>
                            </div>

                            {/* Itens do Menu */}
                            <div className="py-1 space-y-0.5">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setUserMenuOpen(false);
                                        setProfileModalOpen(true);
                                    }}
                                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 transition-colors cursor-pointer"
                                >
                                    <Settings size={14} className="text-slate-400" />
                                    <span>Configurações de Perfil</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setUserMenuOpen(false);
                                        setProfileModalOpen(true);
                                    }}
                                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 transition-colors cursor-pointer"
                                >
                                    <Key size={14} className="text-amber-500" />
                                    <span>Alterar Senha</span>
                                </button>
                            </div>

                            <div className="h-px bg-slate-100 dark:bg-slate-800 my-1" />

                            {/* Logout */}
                            <button
                                type="button"
                                onClick={() => {
                                    setUserMenuOpen(false);
                                    onLogout();
                                }}
                                className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2.5 transition-colors cursor-pointer"
                            >
                                <LogOut size={14} />
                                <span>Sair do Sistema</span>
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
};

export default Header;

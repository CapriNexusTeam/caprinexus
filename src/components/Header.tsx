import React, { useState, useRef, useEffect } from 'react';
import { Menu, Bell, Moon, Sun, Palette, Settings, Key, LogOut, ChevronDown, User, Shield, Check } from 'lucide-react';
import { UserRole, View } from '../types';
import { TalosBrainLogo } from './TalosBrainLogo';
import RoleAvatar from './RoleAvatar';
import { AVATAR_UPDATED_EVENT, fetchUserAvatarFromTurso, loadUserAvatar, saveUserAvatar } from '../services/avatarStorage';
import { AvatarConfig } from '../types/avatar';
import AvatarRenderer from './avatar/AvatarRenderer';
import AvatarStudioModal from './avatar/AvatarStudioModal';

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
    const [avatarStudioOpen, setAvatarStudioOpen] = useState(false);

    const themeMenuRef = useRef<HTMLDivElement>(null);
    const userMenuRef = useRef<HTMLDivElement>(null);

    const displayName = username || userEmail.split('@')[0] || 'Usuário';
    const avatarIdentity = username || userEmail || displayName;
    const [customAvatarConfig, setCustomAvatarConfig] = useState<AvatarConfig | null>(() =>
        loadUserAvatar(avatarIdentity)
    );

    useEffect(() => {
        const syncAvatar = () => {
            setCustomAvatarConfig(loadUserAvatar(avatarIdentity));
        };
        syncAvatar();
        void fetchUserAvatarFromTurso(avatarIdentity);
        window.addEventListener(AVATAR_UPDATED_EVENT, syncAvatar);
        return () => window.removeEventListener(AVATAR_UPDATED_EVENT, syncAvatar);
    }, [avatarIdentity]);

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
                        if (setView) {
                            setView('welcome');
                        }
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

            {/* Right Side: Notificações + Seletor de Temas + Menu do Usuário */}
            <div className="flex items-center gap-2 sm:gap-2.5 pointer-events-auto">

                {/* 1. Botão do Sino de Notificações Globais */}
                <div className="relative group/bell">
                    <button
                        type="button"
                        onClick={toggleNotificationPanel}
                        className={`relative p-2 rounded-full border transition-all cursor-pointer flex items-center justify-center ${isWelcome
                            ? 'bg-slate-900/60 hover:bg-slate-800/80 text-white border-white/15'
                            : 'bg-slate-100/90 hover:bg-slate-200/90 dark:bg-slate-800/80 dark:hover:bg-slate-750 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700 shadow-xs'
                            }`}
                        aria-label="Abrir central de notificações"
                    >
                        <Bell size={16} className={unreadNotificationCount > 0 ? "text-amber-500 dark:text-amber-400" : "text-slate-600 dark:text-slate-300"} />
                        {unreadNotificationCount > 0 && (
                            <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-rose-600 text-[9px] font-black text-white shadow-xs animate-in zoom-in duration-200">
                                {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                            </span>
                        )}
                    </button>
                    <span className="pointer-events-none opacity-0 group-hover/bell:opacity-100 transition-opacity duration-150 absolute right-0 top-full mt-2 px-2.5 py-1 rounded-lg bg-slate-900/95 text-white text-[11px] font-semibold whitespace-nowrap border border-slate-700 shadow-lg z-50">
                        Central de Notificações
                    </span>
                </div>

                {/* 2. Menu Seletor de Temas */}
                <div className="relative" ref={themeMenuRef}>
                    <button
                        type="button"
                        onClick={() => setThemeMenuOpen(prev => !prev)}
                        className={`p-2 rounded-full border transition-all cursor-pointer flex items-center justify-center ${isWelcome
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
                                        className={`px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${theme === 'dark-modern'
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
                                        className={`px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${theme === 'light-modern'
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
                                        className={`px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${theme === 'dark-solid'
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
                                        className={`px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${theme === 'light-solid'
                                            ? 'bg-white text-amber-600 shadow-xs border border-slate-200'
                                            : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                                            }`}
                                    >
                                        <Sun size={12} />
                                        <span>Claro</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* 3. Menu de Perfil / Usuário (Alterar Senha, Perfil e Logout) */}
                <div className="relative" ref={userMenuRef}>
                    <button
                        type="button"
                        onClick={() => setUserMenuOpen(prev => !prev)}
                        className={`flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full border transition-all cursor-pointer ${isWelcome
                            ? 'bg-slate-900/60 hover:bg-slate-800/80 text-white border-white/15'
                            : 'bg-slate-100/90 hover:bg-slate-200/90 dark:bg-slate-800/80 dark:hover:bg-slate-750 text-slate-800 dark:text-slate-100 border-slate-200/80 dark:border-slate-700 shadow-xs'
                            }`}
                        title="Meu Perfil e Opções"
                        aria-label="Abrir menu do usuário"
                    >
                        <RoleAvatar
                            role={userRole}
                            email={userEmail}
                            username={displayName}
                            size="w-9 h-9"
                            avatarConfig={customAvatarConfig}
                        />
                        <span className="text-xs font-bold max-w-[90px] sm:max-w-[130px] truncate hidden sm:inline">
                            {displayName}
                        </span>
                        <ChevronDown size={13} className={`text-slate-400 transition-transform duration-150 ${userMenuOpen ? 'rotate-180' : ''}`} />
                    </button>

                    {userMenuOpen && (
                        <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                            {/* Cabeçalho do usuário */}
                            <div className="px-3 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-3">
                                <AvatarRenderer
                                    config={customAvatarConfig}
                                    name={displayName}
                                    sizeClass="w-11 h-11"
                                    className="rounded-full ring-2 ring-amber-400/50 shrink-0"
                                    hideExtraBadge
                                />
                                <div className="min-w-0">
                                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                        {displayName}
                                    </p>
                                    <span className="inline-block mt-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wide">
                                        {userRole}
                                    </span>
                                </div>
                            </div>

                            {/* Itens do Menu */}
                            <div className="py-1 space-y-0.5">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setUserMenuOpen(false);
                                        setAvatarStudioOpen(true);
                                    }}
                                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 flex items-center gap-2.5 transition-colors cursor-pointer"
                                >
                                    <User size={14} className="text-indigo-500" />
                                    <span>Personalizar Avatar</span>
                                </button>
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

            <AvatarStudioModal
                isOpen={avatarStudioOpen}
                onClose={() => setAvatarStudioOpen(false)}
                currentName={displayName}
                currentConfig={customAvatarConfig}
                onSave={nextConfig => {
                    saveUserAvatar(avatarIdentity, nextConfig);
                    setCustomAvatarConfig(nextConfig);
                }}
            />
        </header>
    );
};

export default Header;

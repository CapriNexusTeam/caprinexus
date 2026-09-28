// src/components/navigation/MobileBottomNav.tsx - Barra de navegação inferior touch para celulares e tablets

import React from 'react';
import { LayoutDashboard, PlusCircle, Bell, Menu, Wrench } from 'lucide-react';
import { View } from '../../types';

interface MobileBottomNavProps {
  currentView: View;
  onNavigate: (view: View) => void;
  onOpenNewOs?: () => void;
  onOpenQuickOs?: () => void;
  onToggleSidebar?: () => void;
  onOpenMenu?: () => void;
  onToggleNotifications?: () => void;
  onOpenNotifications?: () => void;
  unreadCount?: number;
  canCreateOs?: boolean;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentView,
  onNavigate,
  onOpenNewOs,
  onOpenQuickOs,
  onToggleSidebar,
  onOpenMenu,
  onToggleNotifications,
  onOpenNotifications,
  unreadCount = 0,
  canCreateOs = true
}) => {
  const isDashboardActive = currentView === 'dashboard' || currentView === 'welcome';
  const handleOpenOs = onOpenNewOs || onOpenQuickOs;
  const handleToggleSidebar = onToggleSidebar || onOpenMenu;
  const handleToggleNotifications = onToggleNotifications || onOpenNotifications;

  return (
    <nav 
      aria-label="Navegação Mobile"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200/90 dark:border-slate-800 shadow-[0_-4px_20px_rgba(0,0,0,0.1)] pb-safe"
    >
      <div className="flex items-center justify-around px-2 py-1.5 h-16 max-w-lg mx-auto">
        
        {/* 1. Início / Dashboard */}
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className={`flex flex-col items-center justify-center flex-1 h-full min-h-[44px] transition-colors ${
            isDashboardActive 
              ? 'text-amber-600 dark:text-amber-400 font-bold' 
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <LayoutDashboard size={20} className={isDashboardActive ? 'stroke-[2.5]' : 'stroke-2'} />
          <span className="text-[10px] mt-1 tracking-tight">Início</span>
        </button>

        {/* 2. Botão Central: + Nova OS (ou Abrir OS) */}
        {canCreateOs && (
          <div className="flex flex-col items-center justify-center -mt-5 flex-1">
            <button
              type="button"
              onClick={handleOpenOs}
              className="w-13 h-13 rounded-full bg-gradient-to-tr from-amber-500 via-amber-600 to-amber-500 text-slate-950 flex items-center justify-center shadow-lg shadow-amber-500/40 border-2 border-white dark:border-slate-900 active:scale-95 transition-transform cursor-pointer"
              title="Abrir Nova Ordem de Serviço"
            >
              <PlusCircle size={28} className="stroke-[2.5]" />
            </button>
            <span className="text-[10px] font-extrabold text-amber-600 dark:text-amber-400 mt-1 uppercase tracking-wider">
              Nova O.S
            </span>
          </div>
        )}

        {/* 3. Notificações / Alertas */}
        <button
          type="button"
          onClick={handleToggleNotifications}
          className="flex flex-col items-center justify-center flex-1 h-full min-h-[44px] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 relative transition-colors cursor-pointer"
        >
          <div className="relative">
            <Bell size={20} className="stroke-2" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center animate-pulse">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </div>
          <span className="text-[10px] mt-1 tracking-tight">Alertas</span>
        </button>

        {/* 4. Menu Completo (Abre Sidebar) */}
        <button
          type="button"
          onClick={handleToggleSidebar}
          className="flex flex-col items-center justify-center flex-1 h-full min-h-[44px] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
        >
          <Menu size={20} className="stroke-2" />
          <span className="text-[10px] mt-1 tracking-tight">Menu</span>
        </button>

      </div>
    </nav>
  );
};

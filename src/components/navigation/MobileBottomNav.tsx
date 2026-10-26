import React from 'react';
import { LayoutDashboard, PlusCircle, Menu, Truck, ClipboardCheck } from 'lucide-react';
import { View } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { hasPermission } from '../../rbac';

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
  const { user } = useAuth();
  const canPatio = hasPermission(user, 'patio_logistica');
  const canPortariaChecklist = hasPermission(user, 'patio_checklist_portaria');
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
          onClick={() => onNavigate('welcome')}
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

        {/* 3. Pátio e Logística ou Checklist Portaria */}
        {canPatio && (
          <button
            type="button"
            onClick={() => onNavigate('patio_logistica')}
            className={`flex flex-col items-center justify-center flex-1 h-full min-h-[44px] transition-colors cursor-pointer ${
              currentView === 'patio_logistica'
                ? 'text-teal-600 dark:text-teal-400 font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Truck size={20} className={currentView === 'patio_logistica' ? 'stroke-[2.5]' : 'stroke-2'} />
            <span className="text-[10px] mt-1 tracking-tight">Pátio</span>
          </button>
        )}
        {!canPatio && canPortariaChecklist && (
          <button
            type="button"
            onClick={() => onNavigate('patio_checklist_portaria')}
            className={`flex flex-col items-center justify-center flex-1 h-full min-h-[44px] transition-colors cursor-pointer ${
              currentView === 'patio_checklist_portaria'
                ? 'text-teal-600 dark:text-teal-400 font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <ClipboardCheck size={20} className={currentView === 'patio_checklist_portaria' ? 'stroke-[2.5]' : 'stroke-2'} />
            <span className="text-[10px] mt-1 tracking-tight">Checklist</span>
          </button>
        )}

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

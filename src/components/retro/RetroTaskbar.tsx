import React, { useState, useEffect } from 'react';
import { View, UserRole } from '../../types';
import { 
  RetroStartLogo, 
  RetroComputerIcon, 
  RetroFolderIcon, 
  RetroFileExeIcon, 
  RetroToolsIcon, 
  RetroSpeakerIcon,
  RetroControlPanelIcon
} from './RetroIcons';
import { RetroStartMenu } from './RetroStartMenu';
import { MENU_ITEMS_CONFIG } from '../Sidebar';

interface RetroTaskbarProps {
  currentView: View;
  onNavigate: (view: View) => void;
  userRole: UserRole;
  userEmail: string;
  username?: string;
  theme: string;
  setTheme: (theme: string) => void;
  onLogout: () => void;
  onOpenProfile: () => void;
  onToggleNotifications: () => void;
  unreadNotificationCount?: number;
  onOpenNovaOs?: () => void;
  activeFolderName?: string | null;
  onToggleFolder?: (folderName: string | null) => void;
}

export const RetroTaskbar: React.FC<RetroTaskbarProps> = ({
  currentView,
  onNavigate,
  userRole,
  userEmail,
  username,
  theme,
  setTheme,
  onLogout,
  onOpenProfile,
  onToggleNotifications,
  unreadNotificationCount,
  onOpenNovaOs,
  activeFolderName,
  onToggleFolder
}) => {
  const [startMenuOpen, setStartMenuOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState<string>('');

  // Atualização em tempo real do relógio clássico
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      setCurrentTime(`${hours}:${minutes}`);
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  // Busca o rótulo amigável do módulo ativo
  const activeModuleItem = MENU_ITEMS_CONFIG.find(item => item.view === currentView);
  const isDesktop = currentView === 'welcome';

  return (
    <>
      <RetroStartMenu 
        isOpen={startMenuOpen}
        onClose={() => setStartMenuOpen(false)}
        onNavigate={onNavigate}
        userRole={userRole}
        userEmail={userEmail}
        username={username}
        theme={theme}
        setTheme={setTheme}
        onLogout={onLogout}
        onOpenProfile={onOpenProfile}
        onToggleNotifications={onToggleNotifications}
        unreadNotificationCount={unreadNotificationCount}
        onOpenNovaOs={onOpenNovaOs}
      />

      <footer className="fixed bottom-0 left-0 right-0 h-[38px] z-[999990] retro-taskbar flex items-center justify-between px-1 select-none font-sans">
        {/* Lado Esquerdo: Iniciar + Inicialização Rápida + Janelas Abertas */}
        <div className="flex items-center gap-1.5 h-full overflow-x-auto min-w-0 flex-1 py-0.5">
          
          {/* Botão Iniciar */}
          <button
            type="button"
            onClick={() => setStartMenuOpen(prev => !prev)}
            className={`retro-start-btn shrink-0 ${startMenuOpen ? 'active' : ''}`}
            title="Menu Iniciar CAPRI NEXUS 98"
          >
            <RetroStartLogo size={16} />
            <span className="font-extrabold tracking-wide">Iniciar</span>
          </button>

          {/* Divisor 3D */}
          <div className="h-5 w-[2px] bg-[#808080] border-r border-[#ffffff] mx-0.5 shrink-0" />

          {/* Barra de Inicialização Rápida (Quick Launch) */}
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('welcome')}
              className="p-1 hover:bg-[#dfdfdf] rounded-none cursor-pointer"
              title="Mostrar Área de Trabalho"
            >
              <RetroComputerIcon size={16} />
            </button>
            {onOpenNovaOs && (
              <button
                type="button"
                onClick={onOpenNovaOs}
                className="p-1 hover:bg-[#dfdfdf] rounded-none cursor-pointer"
                title="Nova Ordem de Serviço (Alt+N)"
              >
                <RetroToolsIcon size={16} />
              </button>
            )}
          </div>

          {/* Divisor 3D */}
          <div className="h-5 w-[2px] bg-[#808080] border-r border-[#ffffff] mx-0.5 shrink-0" />

          {/* Lista de Janelas / Tarefas em Execução */}
          <div className="flex items-center gap-1 min-w-0 overflow-x-auto">
            {/* Botão Desktop */}
            <button
              type="button"
              onClick={() => onNavigate('welcome')}
              className={`retro-taskbar-item shrink-0 ${isDesktop && !activeFolderName ? 'active' : ''}`}
              title="Área de Trabalho do Sistema"
            >
              <RetroComputerIcon size={14} />
              <span className="truncate">Área de Trabalho</span>
            </button>

            {/* Se houver pasta aberta na Área de Trabalho */}
            {activeFolderName && isDesktop && (
              <button
                type="button"
                onClick={() => onToggleFolder?.(activeFolderName)}
                className="retro-taskbar-item active shrink-0"
                title={`Pasta: ${activeFolderName}`}
              >
                <RetroFolderIcon size={14} />
                <span className="truncate">{activeFolderName}</span>
              </button>
            )}

            {/* Janela do Módulo Aberto */}
            {!isDesktop && activeModuleItem && (
              <button
                type="button"
                onClick={() => {}}
                className="retro-taskbar-item active shrink-0"
                title={activeModuleItem.label}
              >
                <RetroFileExeIcon size={14} />
                <span className="truncate">{activeModuleItem.label}</span>
              </button>
            )}
          </div>
        </div>

        {/* Lado Direito: Bandeja do Sistema (Systray) */}
        <div className="retro-systray shrink-0 ml-1">
          {/* Seletor Rápido de Temas */}
          <button
            type="button"
            onClick={() => {
              // Alterna para o próximo tema da lista
              const nextTheme = theme === 'retro' ? 'dark-modern' : 'retro';
              setTheme(nextTheme);
            }}
            title="Alternar Tema (Voltar para Dark Moderno ou Retrô)"
            className="cursor-pointer hover:opacity-75 transition-opacity"
          >
            <RetroControlPanelIcon size={15} />
          </button>

          {/* Alto-falante / Som */}
          <span title="Volume do Sistema">
            <RetroSpeakerIcon size={14} />
          </span>

          {/* Notificações */}
          <button
            type="button"
            onClick={onToggleNotifications}
            className="relative cursor-pointer hover:opacity-80"
            title="Painel de Notificações"
          >
            <span className="text-[12px]">🔔</span>
            {unreadNotificationCount && unreadNotificationCount > 0 ? (
              <span className="absolute -top-1.5 -right-2 bg-red-600 text-white font-mono text-[9px] px-1 rounded-none leading-tight font-bold">
                {unreadNotificationCount}
              </span>
            ) : null}
          </button>

          {/* Relógio Digital Clássico */}
          <div className="font-mono text-[11px] font-bold tracking-tight text-black pl-1 border-l border-[#808080]">
            {currentTime || '12:00'}
          </div>
        </div>
      </footer>
    </>
  );
};

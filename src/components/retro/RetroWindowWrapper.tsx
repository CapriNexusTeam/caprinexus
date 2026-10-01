import React, { useState } from 'react';
import { View, UserRole } from '../../types';
import { 
  RetroFileExeIcon, 
  RetroComputerIcon, 
  RetroToolsIcon,
  RetroControlPanelIcon
} from './RetroIcons';

interface RetroWindowWrapperProps {
  view: View;
  label: string;
  onClose: () => void;
  onMinimize: () => void;
  canGoBack?: boolean;
  goBack?: () => void;
  children: React.ReactNode;
  username?: string;
  userRole: UserRole;
  theme: string;
  setTheme: (theme: string) => void;
  onOpenNovaOs?: () => void;
}

export const RetroWindowWrapper: React.FC<RetroWindowWrapperProps> = ({
  view,
  label,
  onClose,
  onMinimize,
  canGoBack,
  goBack,
  children,
  username,
  userRole,
  theme,
  setTheme,
  onOpenNovaOs
}) => {
  const [isMaximized, setIsMaximized] = useState(true);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  return (
    <div 
      className={`relative w-full h-[calc(100vh-38px)] select-none box-border flex flex-col ${
        isMaximized ? 'p-0.5' : 'p-3'
      }`}
      style={{ backgroundColor: '#008080' }}
    >
      {/* Moldura da Janela do Software (Raised Bevel) */}
      <div 
        className="retro-bevel-raised w-full h-full flex flex-col overflow-hidden shadow-[4px_4px_12px_rgba(0,0,0,0.6)]"
        style={{ backgroundColor: '#c0c0c0' }}
      >
        {/* Barra de Título Clássica */}
        <div className="retro-titlebar shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <RetroFileExeIcon size={16} />
            <span className="truncate font-sans tracking-wide">
              {label} - CAPRI NEXUS Pro 98
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button 
              type="button" 
              className="retro-window-btn" 
              onClick={onMinimize}
              title="Minimizar (Voltar para a Área de Trabalho)"
            >
              _
            </button>
            <button 
              type="button" 
              className="retro-window-btn" 
              onClick={() => setIsMaximized(prev => !prev)}
              title={isMaximized ? "Restaurar Janela" : "Maximizar Janela"}
            >
              □
            </button>
            <button 
              type="button" 
              className="retro-window-btn" 
              onClick={onClose}
              title="Fechar Janela"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Barra de Menus Clássica */}
        <div className="retro-menubar shrink-0 relative">
          <div className="relative">
            <span 
              className="retro-menu-item"
              onClick={() => setActiveMenu(activeMenu === 'file' ? null : 'file')}
            >
              <u>A</u>rquivo
            </span>
            {activeMenu === 'file' && (
              <div 
                className="absolute left-0 top-full retro-bevel-raised py-1 z-50 text-black shadow-lg font-sans text-[11px]"
                style={{ backgroundColor: '#c0c0c0', minWidth: '170px' }}
                onMouseLeave={() => setActiveMenu(null)}
              >
                {onOpenNovaOs && (
                  <div 
                    className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                    onClick={() => { onOpenNovaOs(); setActiveMenu(null); }}
                  >
                    Nova O.S (Alt+N)
                  </div>
                )}
                <div 
                  className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                  onClick={() => { onClose(); setActiveMenu(null); }}
                >
                  Área de Trabalho
                </div>
                <div className="border-t border-[#808080] my-0.5" />
                <div 
                  className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer font-bold"
                  onClick={() => { onClose(); setActiveMenu(null); }}
                >
                  Fechar (Sair do Módulo)
                </div>
              </div>
            )}
          </div>

          <div className="relative">
            <span 
              className="retro-menu-item"
              onClick={() => setActiveMenu(activeMenu === 'view' ? null : 'view')}
            >
              <u>E</u>xibir
            </span>
            {activeMenu === 'view' && (
              <div 
                className="absolute left-0 top-full retro-bevel-raised py-1 z-50 text-black shadow-lg font-sans text-[11px]"
                style={{ backgroundColor: '#c0c0c0', minWidth: '160px' }}
                onMouseLeave={() => setActiveMenu(null)}
              >
                <div 
                  className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                  onClick={() => { setIsMaximized(prev => !prev); setActiveMenu(null); }}
                >
                  {isMaximized ? "Restaurar Janela" : "Maximizar"}
                </div>
                <div 
                  className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                  onClick={() => { 
                    window.dispatchEvent(new Event('talos_reset_scroll')); 
                    setActiveMenu(null); 
                  }}
                >
                  Rolar ao Topo
                </div>
              </div>
            )}
          </div>

          <div className="relative">
            <span 
              className="retro-menu-item"
              onClick={() => setActiveMenu(activeMenu === 'options' ? null : 'options')}
            >
              <u>T</u>emas
            </span>
            {activeMenu === 'options' && (
              <div 
                className="absolute left-0 top-full retro-bevel-raised py-1 z-50 text-black shadow-lg font-sans text-[11px]"
                style={{ backgroundColor: '#c0c0c0', minWidth: '160px' }}
                onMouseLeave={() => setActiveMenu(null)}
              >
                <div 
                  className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                  onClick={() => { setTheme('dark-modern'); setActiveMenu(null); }}
                >
                  🌑 Dark Moderno
                </div>
                <div 
                  className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                  onClick={() => { setTheme('light-modern'); setActiveMenu(null); }}
                >
                  ☀️ Light Moderno
                </div>
                <div 
                  className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                  onClick={() => { setTheme('dark-solid'); setActiveMenu(null); }}
                >
                  ⬛ Dark Sólido
                </div>
                <div 
                  className="px-3 py-1 hover:bg-[#000080] hover:text-white cursor-pointer"
                  onClick={() => { setTheme('light-solid'); setActiveMenu(null); }}
                >
                  ⬜ Light Sólido
                </div>
              </div>
            )}
          </div>

          <span 
            className="retro-menu-item"
            onClick={() => alert(`CAPRI NEXUS 98\nMódulo: ${label}\nUsuário: ${username || 'Operador'}\nAmbiente Homologado.`)}
          >
            A<u>j</u>uda
          </span>
        </div>

        {/* Barra de Ferramentas com Atalhos Rápidos */}
        <div className="px-2 py-1 flex items-center gap-1 border-b border-[#808080] bg-[#c0c0c0] shrink-0 text-[11px] overflow-x-auto">
          {canGoBack && goBack && (
            <button
              type="button"
              onClick={goBack}
              className="retro-bevel-raised px-2 py-0.5 flex items-center gap-1 font-bold active:bg-[#a0a0a0] cursor-pointer"
              title="Voltar ao módulo anterior"
            >
              <span>⬅</span>
              <span>Voltar</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="retro-bevel-raised px-2 py-0.5 flex items-center gap-1 active:bg-[#a0a0a0] cursor-pointer font-sans"
            title="Voltar para a Área de Trabalho"
          >
            <RetroComputerIcon size={14} />
            <span>Desktop</span>
          </button>

          {onOpenNovaOs && (
            <button
              type="button"
              onClick={onOpenNovaOs}
              className="retro-bevel-raised px-2 py-0.5 flex items-center gap-1 active:bg-[#a0a0a0] cursor-pointer font-sans"
              title="Abrir Nova O.S (Alt+N)"
            >
              <RetroToolsIcon size={14} />
              <span>Nova O.S</span>
            </button>
          )}

          <div className="h-4 w-[1px] bg-[#808080] border-r border-[#ffffff] mx-1" />

          {/* Atalho de alternância rápida de tema */}
          <button
            type="button"
            onClick={() => setTheme('dark-modern')}
            className="retro-bevel-raised px-2 py-0.5 flex items-center gap-1 active:bg-[#a0a0a0] cursor-pointer font-sans text-slate-700 hover:text-black ml-auto"
            title="Sair do modo Retrô e voltar ao tema Moderno"
          >
            <RetroControlPanelIcon size={14} />
            <span className="hidden sm:inline">Tema Moderno</span>
          </button>
        </div>

        {/* Área de Conteúdo da Janela (Sunken Bevel) */}
        <div className="flex-1 w-full min-h-0 retro-bevel-sunken m-0.5 overflow-y-auto bg-slate-100 dark:bg-slate-900/90 text-slate-900 dark:text-slate-100">
          {children}
        </div>

        {/* Barra de Status Clássica */}
        <div className="retro-statusbar shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-none bg-green-600 inline-block border border-black" />
            <span className="font-sans font-bold">Pronto</span>
          </div>
          <div className="font-mono text-[10px] text-slate-600 truncate max-w-xs">
            {label}
          </div>
          <div className="font-sans text-[10px] text-slate-700">
            {username || 'Operador'} ({userRole.toUpperCase()})
          </div>
        </div>
      </div>
    </div>
  );
};

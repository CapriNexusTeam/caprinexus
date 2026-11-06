import React, { useState, useRef, useEffect } from 'react';
import { View, UserRole } from '../../types';
import { hasPermission } from '../../rbac';
import { useAuth } from '../../context/AuthContext';
import { 
  RetroFolderIcon, 
  RetroComputerIcon, 
  RetroRecycleBinIcon, 
  RetroFileExeIcon, 
  RetroControlPanelIcon, 
  RetroToolsIcon,
  RetroHelpIcon,
  RetroStartLogo
} from './RetroIcons';
import { MENU_ITEMS_CONFIG, MenuItemConfig } from '../Sidebar';

interface RetroStartMenuProps {
  isOpen: boolean;
  onClose: () => void;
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
}

export const RetroStartMenu: React.FC<RetroStartMenuProps> = ({
  isOpen,
  onClose,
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
  onOpenNovaOs
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [activeSubmenu, setActiveSubmenu] = useState<string | null>(null);

  // Fecha o menu ao clicar fora
  useEffect(() => {
    if (!isOpen) {
      setActiveSubmenu(null);
      return;
    }

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleItemClick = (view: View) => {
    onNavigate(view);
    onClose();
  };

  const { user } = useAuth();
  const permitted = (v: View) => hasPermission(user || ({ role: userRole } as any), v);

  const gestaoItems = MENU_ITEMS_CONFIG.filter(i => i.group === 'gestao' && permitted(i.view));
  const producaoItems = MENU_ITEMS_CONFIG.filter(i => i.group === 'operacoes_classificacao' && permitted(i.view));
  const armazemItems = MENU_ITEMS_CONFIG.filter(i => (i.group === 'operacoes_armazem' || i.group === 'operacoes_balanca') && permitted(i.view));
  const manutencaoItems = MENU_ITEMS_CONFIG.filter(i => i.group === 'manutencao' && permitted(i.view));
  const adminItems = MENU_ITEMS_CONFIG.filter(i => i.group === 'admin' && permitted(i.view));

  return (
    <div 
      ref={menuRef}
      className="fixed bottom-[38px] left-1 z-[999999] flex select-none shadow-[4px_4px_10px_rgba(0,0,0,0.6)] retro-bevel-raised"
      style={{ backgroundColor: '#c0c0c0', minWidth: '220px' }}
    >
      {/* Banner Vertical "CAPRI NEXUS 98" */}
      <div 
        className="w-8 shrink-0 flex items-end justify-center pb-4 text-white font-bold tracking-widest text-[13px]"
        style={{ 
          background: 'linear-gradient(180deg, #000080 0%, #1084d0 60%, #000080 100%)',
          writingMode: 'vertical-rl',
          transform: 'rotate(180deg)',
          letterSpacing: '2px',
          textShadow: '1px 1px 2px #000000'
        }}
      >
        <span className="font-mono text-amber-300">CAPRI</span> NEXUS 98
      </div>

      {/* Lista de Itens do Menu Iniciar */}
      <div className="flex-1 py-1 text-[12px] flex flex-col font-sans" style={{ minWidth: '190px' }}>
        
        {/* Programas */}
        <div 
          className="relative group px-3 py-1.5 flex items-center justify-between cursor-pointer hover:bg-[#000080] hover:text-white"
          onMouseEnter={() => setActiveSubmenu('programs')}
        >
          <div className="flex items-center gap-2.5">
            <RetroFolderIcon size={20} />
            <span className="font-bold"><u>P</u>rogramas</span>
          </div>
          <span className="text-[10px]">▶</span>

          {/* Submenu Programas */}
          {activeSubmenu === 'programs' && (
            <div 
              className="absolute left-[100%] top-0 retro-bevel-raised py-1 shadow-xl z-50 text-black"
              style={{ backgroundColor: '#c0c0c0', minWidth: '210px' }}
            >
              {/* Gestão */}
              {gestaoItems.length > 0 && (
                <div 
                  className="px-3 py-1.5 flex items-center justify-between hover:bg-[#000080] hover:text-white cursor-pointer"
                  onClick={() => { onNavigate(gestaoItems[0].view); onClose(); }}
                >
                  <div className="flex items-center gap-2">
                    <RetroFolderIcon size={16} />
                    <span>Gestão & RH</span>
                  </div>
                  <span className="text-[9px]">({gestaoItems.length})</span>
                </div>
              )}

              {/* Produção */}
              {producaoItems.length > 0 && (
                <div 
                  className="px-3 py-1.5 flex items-center justify-between hover:bg-[#000080] hover:text-white cursor-pointer"
                  onClick={() => { onNavigate('classificacao_fila'); onClose(); }}
                >
                  <div className="flex items-center gap-2">
                    <RetroFolderIcon size={16} />
                    <span>Produção & PCP</span>
                  </div>
                  <span className="text-[9px]">({producaoItems.length})</span>
                </div>
              )}

              {/* Armazém & Balança */}
              {armazemItems.length > 0 && (
                <div 
                  className="px-3 py-1.5 flex items-center justify-between hover:bg-[#000080] hover:text-white cursor-pointer"
                  onClick={() => { onNavigate('boletim_producao'); onClose(); }}
                >
                  <div className="flex items-center gap-2">
                    <RetroFolderIcon size={16} />
                    <span>Armazém & Balança</span>
                  </div>
                  <span className="text-[9px]">({armazemItems.length})</span>
                </div>
              )}

              {/* Manutenção & Qualidade */}
              {manutencaoItems.length > 0 && (
                <div 
                  className="px-3 py-1.5 flex items-center justify-between hover:bg-[#000080] hover:text-white cursor-pointer"
                  onClick={() => { onNavigate('ordens_servico'); onClose(); }}
                >
                  <div className="flex items-center gap-2">
                    <RetroFolderIcon size={16} />
                    <span>Operações Manutenção</span>
                  </div>
                  <span className="text-[9px]">({manutencaoItems.length})</span>
                </div>
              )}

              {/* Administração */}
              {adminItems.length > 0 && (
                <div 
                  className="px-3 py-1.5 flex items-center justify-between hover:bg-[#000080] hover:text-white cursor-pointer"
                  onClick={() => { onNavigate('user_management'); onClose(); }}
                >
                  <div className="flex items-center gap-2">
                    <RetroFolderIcon size={16} />
                    <span>Administração</span>
                  </div>
                  <span className="text-[9px]">({adminItems.length})</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Área de Trabalho (Desktop) */}
        <div 
          className="px-3 py-1.5 flex items-center gap-2.5 cursor-pointer hover:bg-[#000080] hover:text-white"
          onClick={() => { onNavigate('welcome'); onClose(); }}
          onMouseEnter={() => setActiveSubmenu(null)}
        >
          <RetroComputerIcon size={20} />
          <span>Área de <u>T</u>rabalho</span>
        </div>

        {/* Nova Ordem de Serviço */}
        {onOpenNovaOs && (
          <div 
            className="px-3 py-1.5 flex items-center gap-2.5 cursor-pointer hover:bg-[#000080] hover:text-white"
            onClick={() => { onOpenNovaOs(); onClose(); }}
            onMouseEnter={() => setActiveSubmenu(null)}
          >
            <RetroToolsIcon size={20} />
            <span><u>N</u>ova O.S (Alt+N)</span>
          </div>
        )}

        {/* Linha Divisória */}
        <div className="my-1 border-t border-[#808080] border-b border-[#ffffff]"></div>

        {/* Painel de Controle (Aparência / Temas) */}
        <div 
          className="relative group px-3 py-1.5 flex items-center justify-between cursor-pointer hover:bg-[#000080] hover:text-white"
          onMouseEnter={() => setActiveSubmenu('settings')}
        >
          <div className="flex items-center gap-2.5">
            <RetroControlPanelIcon size={20} />
            <span><u>C</u>onfigurações & Temas</span>
          </div>
          <span className="text-[10px]">▶</span>

          {/* Submenu Temas */}
          {activeSubmenu === 'settings' && (
            <div 
              className="absolute left-[100%] top-0 retro-bevel-raised py-1 shadow-xl z-50 text-black"
              style={{ backgroundColor: '#c0c0c0', minWidth: '190px' }}
            >
              <div className="px-3 py-1 text-[11px] font-bold text-slate-700 border-b border-slate-400 mb-1">
                SELECIONAR TEMA
              </div>
              
              <div 
                className={`px-3 py-1.5 flex items-center justify-between hover:bg-[#000080] hover:text-white cursor-pointer ${theme === 'dark-modern' ? 'font-bold bg-[#dfdfdf]' : ''}`}
                onClick={() => { setTheme('dark-modern'); onClose(); }}
              >
                <span>🌑 Dark Moderno</span>
                {theme === 'dark-modern' && <span>✓</span>}
              </div>

              <div 
                className={`px-3 py-1.5 flex items-center justify-between hover:bg-[#000080] hover:text-white cursor-pointer ${theme === 'light-modern' ? 'font-bold bg-[#dfdfdf]' : ''}`}
                onClick={() => { setTheme('light-modern'); onClose(); }}
              >
                <span>☀️ Light Moderno</span>
                {theme === 'light-modern' && <span>✓</span>}
              </div>

              <div 
                className={`px-3 py-1.5 flex items-center justify-between hover:bg-[#000080] hover:text-white cursor-pointer ${theme === 'dark-solid' ? 'font-bold bg-[#dfdfdf]' : ''}`}
                onClick={() => { setTheme('dark-solid'); onClose(); }}
              >
                <span>⬛ Dark Sólido</span>
                {theme === 'dark-solid' && <span>✓</span>}
              </div>

              <div 
                className={`px-3 py-1.5 flex items-center justify-between hover:bg-[#000080] hover:text-white cursor-pointer ${theme === 'light-solid' ? 'font-bold bg-[#dfdfdf]' : ''}`}
                onClick={() => { setTheme('light-solid'); onClose(); }}
              >
                <span>⬜ Light Sólido</span>
                {theme === 'light-solid' && <span>✓</span>}
              </div>

              <div 
                className={`px-3 py-1.5 flex items-center justify-between hover:bg-[#000080] hover:text-white cursor-pointer ${theme === 'retro' ? 'font-bold bg-[#dfdfdf]' : ''}`}
                onClick={() => { setTheme('retro'); onClose(); }}
              >
                <span>🖥️ Retrô (Ativo)</span>
                {theme === 'retro' && <span>✓</span>}
              </div>
            </div>
          )}
        </div>

        {/* Notificações */}
        <div 
          className="px-3 py-1.5 flex items-center justify-between cursor-pointer hover:bg-[#000080] hover:text-white"
          onClick={() => { onToggleNotifications(); onClose(); }}
          onMouseEnter={() => setActiveSubmenu(null)}
        >
          <div className="flex items-center gap-2.5">
            <span className="text-[16px]">🔔</span>
            <span><u>N</u>otificações</span>
          </div>
          {unreadNotificationCount && unreadNotificationCount > 0 ? (
            <span className="bg-[#000080] text-white px-1.5 py-0.2 rounded text-[10px] font-bold">
              {unreadNotificationCount}
            </span>
          ) : null}
        </div>

        {/* Perfil */}
        <div 
          className="px-3 py-1.5 flex items-center gap-2.5 cursor-pointer hover:bg-[#000080] hover:text-white"
          onClick={() => { onOpenProfile(); onClose(); }}
          onMouseEnter={() => setActiveSubmenu(null)}
        >
          <span className="text-[16px]">👤</span>
          <span><u>P</u>erfil: {username || userEmail}</span>
        </div>

        {/* Linha Divisória */}
        <div className="my-1 border-t border-[#808080] border-b border-[#ffffff]"></div>

        {/* Desligar / Sair */}
        <div 
          className="px-3 py-1.5 flex items-center gap-2.5 cursor-pointer hover:bg-[#000080] hover:text-white font-bold"
          onClick={() => { onClose(); onLogout(); }}
          onMouseEnter={() => setActiveSubmenu(null)}
        >
          <span className="text-[16px]">🚪</span>
          <span>Desligar o Sistema...</span>
        </div>

      </div>
    </div>
  );
};

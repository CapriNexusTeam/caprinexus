import React, { useState } from 'react';
import { View, UserRole } from '../../types';
import { hasPermission } from '../../rbac';
import { 
  RetroFolderIcon, 
  RetroFolderOpenIcon, 
  RetroComputerIcon, 
  RetroRecycleBinIcon, 
  RetroFileDocIcon, 
  RetroFileExeIcon, 
  RetroToolsIcon, 
  RetroChartIcon, 
  RetroBoxIcon, 
  RetroScaleIcon, 
  RetroUsersIcon,
  RetroHelpIcon
} from './RetroIcons';
import { MENU_ITEMS_CONFIG, MenuItemConfig } from '../Sidebar';

interface DesktopFolderItem {
  view: View;
  name: string;
  description: string;
  icon: React.ReactNode;
}

interface DesktopFolder {
  id: string;
  name: string;
  path: string;
  icon: React.ReactNode;
  items: DesktopFolderItem[];
}

interface RetroDesktopProps {
  onNavigate: (view: View) => void;
  userRole: UserRole;
  userEmail: string;
  username?: string;
  activeFolder: string | null;
  setActiveFolder: (folderId: string | null) => void;
}

export const RetroDesktop: React.FC<RetroDesktopProps> = ({
  onNavigate,
  userRole,
  userEmail,
  username,
  activeFolder,
  setActiveFolder
}) => {
  const [selectedIcon, setSelectedIcon] = useState<string | null>(null);
  const [showMyComputerModal, setShowMyComputerModal] = useState<boolean>(false);
  const [isFolderMaximized, setIsFolderMaximized] = useState<boolean>(false);

  const permitted = (v: View) => hasPermission({ role: userRole } as any, v);

  const filterPermitted = (items: DesktopFolderItem[]): DesktopFolderItem[] => 
    items.filter(item => permitted(item.view));

  // Mapeamento dos módulos em pastas temáticas clássicas dos anos 90
  const folders: DesktopFolder[] = [
    {
      id: 'favoritos',
      name: 'Favoritos',
      path: 'C:\\CAPRI_NEXUS\\Favoritos',
      icon: <RetroFolderIcon size={36} />,
      items: filterPermitted([
        { view: 'classificacao_fila', name: 'Fila de Maquinação.exe', description: 'Sequência de beneficiamento', icon: <RetroFileExeIcon size={32} /> },
        { view: 'ordens_servico', name: 'Ordem de Serviço.exe', description: 'Manutenção e chamados', icon: <RetroToolsIcon size={32} /> },
        { view: 'almoxarifado', name: 'Almoxarifado.exe', description: 'Estoque e requisições', icon: <RetroBoxIcon size={32} /> },
        { view: 'logistica_balanca', name: 'Logística Balança.exe', description: 'Pesagem e controle de fluxo', icon: <RetroScaleIcon size={32} /> },
      ])
    },
    {
      id: 'gestao',
      name: 'Gestão',
      path: 'C:\\CAPRI_NEXUS\\Gestao',
      icon: <RetroFolderIcon size={36} />,
      items: filterPermitted([
        { view: 'absenteismo', name: 'Absenteísmo e RH.exe', description: 'Controle de faltas e presenças', icon: <RetroUsersIcon size={32} /> },
        { view: 'horas_extras', name: 'Horas Extras.exe', description: 'Apontamento de horas suplementares', icon: <RetroChartIcon size={32} /> },
        { view: 'nuvem_ideias', name: 'Nuvem de Ideias.exe', description: 'Banco de melhorias e sugestões', icon: <RetroFileDocIcon size={32} /> },
      ])
    },
    {
      id: 'producao',
      name: 'Produção',
      path: 'C:\\CAPRI_NEXUS\\Producao',
      icon: <RetroFolderIcon size={36} />,
      items: filterPermitted([
        { view: 'classificacao_fila', name: 'Fila de Maquinação.exe', description: 'Sequenciamento do PCP', icon: <RetroFileExeIcon size={32} /> },
        { view: 'classificacao_registro', name: 'Registro Operacional.exe', description: 'Apontamentos de lotes e bicas', icon: <RetroFileDocIcon size={32} /> },
      ])
    },
    {
      id: 'armazem',
      name: 'Armazém & Balança',
      path: 'C:\\CAPRI_NEXUS\\Armazem_Balanca',
      icon: <RetroFolderIcon size={36} />,
      items: filterPermitted([
        { view: 'boletim_producao', name: 'Registro Operacional Armazém.exe', description: 'Boletim diário de armazenagem', icon: <RetroFileDocIcon size={32} /> },
        { view: 'movimentacao_carga', name: 'Movimentação de Carga.exe', description: 'Carregamentos e descarregamentos', icon: <RetroBoxIcon size={32} /> },
        { view: 'logistica_armazem', name: 'Logística Armazém.exe', description: 'Espaço físico e quadras', icon: <RetroBoxIcon size={32} /> },
        { view: 'logistica_balanca', name: 'Logística Balança.exe', description: 'Pesagens rodoviárias', icon: <RetroScaleIcon size={32} /> },
        { view: 'patio_logistica', name: 'Pátio e Logística (CapriFlow).exe', description: 'Controle de pátio e checklists', icon: <RetroBoxIcon size={32} /> },
        { view: 'cafe_terceiros', name: 'Café de Terceiros.exe', description: 'Lotes de produtores externos', icon: <RetroFileDocIcon size={32} /> },
        { view: 'consumo_glp', name: 'Consumo de Gás GLP.exe', description: 'Monitoramento de abastecimento', icon: <RetroFileDocIcon size={32} /> },
        { view: 'produtividade_operacional', name: 'Produtividade Operacional.exe', description: 'Histórico de produtividade dos setores', icon: <RetroChartIcon size={32} /> },
      ])
    },
    {
      id: 'manutencao',
      name: 'Manutenção',
      path: 'C:\\CAPRI_NEXUS\\Manutencao',
      icon: <RetroFolderIcon size={36} />,
      items: filterPermitted([
        { view: 'ordens_servico', name: 'Ordem de Serviço.exe', description: 'Corretivas, preventivas e OS', icon: <RetroToolsIcon size={32} /> },
        { view: 'almoxarifado', name: 'Almoxarifado.exe', description: 'Catálogo de peças e ferramentas', icon: <RetroBoxIcon size={32} /> },
        { view: 'inventario_patrimonial', name: 'Registro Patrimonial.exe', description: 'Ativos e equipamentos da planta', icon: <RetroComputerIcon size={32} /> },
        { view: 'fog', name: 'Termonebulização.exe', description: 'Controle de pragas e insetos', icon: <RetroFileDocIcon size={32} /> },
      ])
    },
    {
      id: 'qualidade',
      name: 'Qualidade',
      path: 'C:\\CAPRI_NEXUS\\Qualidade',
      icon: <RetroFolderIcon size={36} />,
      items: filterPermitted([
        { view: 'nc_ac', name: 'Não Conformidades (NC-AC).exe', description: 'Tratativa de anomalias', icon: <RetroFileDocIcon size={32} /> },
        { view: 'plano_acao', name: 'Plano de Ação (5W2H).exe', description: 'Matriz de execução de melhorias', icon: <RetroChartIcon size={32} /> },
        { view: 'controle_goteiras', name: 'Pluviometria e Goteiras.exe', description: 'Monitoramento climático e telhados', icon: <RetroFileDocIcon size={32} /> },
      ])
    },
    {
      id: 'admin',
      name: 'Administração',
      path: 'C:\\CAPRI_NEXUS\\Sistema',
      icon: <RetroFolderIcon size={36} />,
      items: filterPermitted([
        { view: 'user_management', name: 'Usuários e Permissões.exe', description: 'Gestão de acessos', icon: <RetroUsersIcon size={32} /> },
        { view: 'auditing', name: 'Log do Sistema.exe', description: 'Trilha de auditoria', icon: <RetroFileDocIcon size={32} /> },
        { view: 'backup', name: 'Backup e Restauração.exe', description: 'Cópias de segurança', icon: <RetroComputerIcon size={32} /> },
        { view: 'recycle_bin', name: 'Lixeira do Sistema.exe', description: 'Itens excluídos', icon: <RetroRecycleBinIcon size={32} /> },
      ])
    }
  ];

  // Identifica a pasta atualmente aberta
  const currentOpenedFolder = folders.find(f => f.id === activeFolder);

  return (
    <div 
      className="relative w-full h-[calc(100vh-38px)] overflow-hidden select-none"
      style={{ backgroundColor: '#008080' }}
      onClick={() => setSelectedIcon(null)}
    >
      {/* Marca d'água clássica centralizada do CAPRI NEXUS */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none opacity-25 select-none">
        <img 
          src="/talos-logo.png" 
          alt="CAPRI NEXUS Watermark" 
          className="w-48 h-48 object-contain filter grayscale contrast-200"
        />
        <div className="text-white font-mono font-black text-2xl tracking-[6px] mt-2 drop-shadow-[2px_2px_0px_#000000]">
          CAPRI NEXUS 98
        </div>
        <div className="text-teal-200 font-sans text-xs tracking-wider mt-1 drop-shadow-[1px_1px_0px_#000000]">
          Sistema Operacional Integrado • Versão 2.4
        </div>
      </div>

      {/* Grid de Ícones da Área de Trabalho (Estilo Windows 95/98) */}
      <div className="relative z-10 p-4 flex flex-col flex-wrap gap-4 items-start max-h-[calc(100vh-60px)] content-start">
        
        {/* 🖥️ Meu Computador */}
        <div 
          className={`w-[78px] flex flex-col items-center text-center p-1.5 cursor-pointer rounded-xs ${
            selectedIcon === 'my-computer' 
              ? 'bg-[#000080] text-white outline-1 outline-dotted outline-[#ffffff]' 
              : 'hover:bg-[#000080]/30 text-white'
          }`}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedIcon('my-computer');
            setShowMyComputerModal(true);
          }}
          title="Meu Computador (Informações do Sistema)"
        >
          <RetroComputerIcon size={34} />
          <span 
            className="text-[11px] font-sans mt-1 leading-tight tracking-tight drop-shadow-[1px_1px_1px_#000000]"
          >
            Meu Computador
          </span>
        </div>

        {/* Pastas do Sistema */}
        {folders.map(folder => (
          <div 
            key={folder.id}
            className={`w-[78px] flex flex-col items-center text-center p-1.5 cursor-pointer rounded-xs ${
              selectedIcon === folder.id 
                ? 'bg-[#000080] text-white outline-1 outline-dotted outline-[#ffffff]' 
                : 'hover:bg-[#000080]/30 text-white'
            }`}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedIcon(folder.id);
              // Single-click para abrir pasta conforme preferência do usuário
              setActiveFolder(folder.id);
            }}
            title={`Pasta: ${folder.name}`}
          >
            {activeFolder === folder.id ? <RetroFolderOpenIcon size={34} /> : folder.icon}
            <span 
              className="text-[11px] font-sans mt-1 leading-tight tracking-tight drop-shadow-[1px_1px_1px_#000000] break-words w-full"
            >
              {folder.name}
            </span>
          </div>
        ))}

        {/* 🗑️ Lixeira */}
        <div 
          className={`w-[78px] flex flex-col items-center text-center p-1.5 cursor-pointer rounded-xs ${
            selectedIcon === 'trash' 
              ? 'bg-[#000080] text-white outline-1 outline-dotted outline-[#ffffff]' 
              : 'hover:bg-[#000080]/30 text-white'
          }`}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedIcon('trash');
            onNavigate('recycle_bin');
          }}
          title="Lixeira do Sistema"
        >
          <RetroRecycleBinIcon size={34} />
          <span 
            className="text-[11px] font-sans mt-1 leading-tight tracking-tight drop-shadow-[1px_1px_1px_#000000]"
          >
            Lixeira
          </span>
        </div>

      </div>

      {/* =========================================================================
          JANELA RETRÔ DA PASTA ABERTA (Capri Explorer 98)
          ========================================================================= */}
      {currentOpenedFolder && (
        <div 
          className={`absolute z-30 retro-bevel-raised flex flex-col shadow-[8px_8px_16px_rgba(0,0,0,0.6)] ${
            isFolderMaximized 
              ? 'inset-2' 
              : 'top-12 left-4 sm:left-32 right-4 sm:right-auto sm:w-[580px] h-[420px]'
          }`}
          style={{ backgroundColor: '#c0c0c0' }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Barra de Título Clássica */}
          <div className="retro-titlebar">
            <div className="flex items-center gap-1.5 min-w-0">
              <RetroFolderIcon size={16} />
              <span className="truncate">{currentOpenedFolder.name} - Capri Explorer</span>
            </div>
            <div className="flex items-center gap-1">
              <button 
                type="button" 
                className="retro-window-btn" 
                onClick={() => setActiveFolder(null)}
                title="Minimizar"
              >
                _
              </button>
              <button 
                type="button" 
                className="retro-window-btn" 
                onClick={() => setIsFolderMaximized(prev => !prev)}
                title={isFolderMaximized ? "Restaurar" : "Maximizar"}
              >
                □
              </button>
              <button 
                type="button" 
                className="retro-window-btn" 
                onClick={() => setActiveFolder(null)}
                title="Fechar"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Menus Superiores */}
          <div className="retro-menubar">
            <span className="retro-menu-item"><u>A</u>rquivo</span>
            <span className="retro-menu-item"><u>E</u>ditar</span>
            <span className="retro-menu-item"><u>E</u>xibir</span>
            <span className="retro-menu-item"><u>F</u>avoritos</span>
            <span className="retro-menu-item">A<u>j</u>uda</span>
          </div>

          {/* Barra de Ferramentas / Endereço */}
          <div className="px-2 py-1 flex items-center gap-2 border-b border-[#808080] text-[11px] bg-[#c0c0c0]">
            <span className="text-slate-600 font-bold">Endereço:</span>
            <div className="flex-1 retro-bevel-sunken px-2 py-0.5 bg-white text-black font-mono text-[11px] truncate">
              {currentOpenedFolder.path}
            </div>
          </div>

          {/* Área de Conteúdo dos Arquivos (Branca, chanfro afundado) */}
          <div className="flex-1 retro-bevel-sunken m-1 p-4 bg-white overflow-y-auto">
            {currentOpenedFolder.items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 font-sans text-xs">
                <span>Esta pasta está vazia ou sem permissões de acesso.</span>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {currentOpenedFolder.items.map(item => (
                  <div 
                    key={item.view}
                    className="flex flex-col items-center text-center p-2 rounded cursor-pointer hover:bg-[#000080] hover:text-white group border border-transparent hover:border-dotted hover:border-white transition-none"
                    onClick={() => onNavigate(item.view)}
                    title={`${item.name}\n${item.description}`}
                  >
                    <div className="shrink-0 mb-1.5 group-hover:scale-105">
                      {item.icon}
                    </div>
                    <span className="text-[11px] font-sans font-medium text-black group-hover:text-white leading-tight break-words max-w-full">
                      {item.name}
                    </span>
                    <span className="text-[9px] text-slate-500 group-hover:text-slate-200 mt-0.5 line-clamp-1">
                      {item.description}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Barra de Status */}
          <div className="retro-statusbar">
            <span>{currentOpenedFolder.items.length} objeto(s)</span>
            <span className="font-mono text-[10px] text-slate-500">C:\\CAPRI_NEXUS 98</span>
            <span>Meu Computador</span>
          </div>
        </div>
      )}

      {/* =========================================================================
          JANELA: MEU COMPUTADOR (Propriedades do Sistema)
          ========================================================================= */}
      {showMyComputerModal && (
        <div 
          className="absolute z-40 top-16 left-6 sm:left-40 sm:w-[480px] retro-bevel-raised shadow-2xl flex flex-col"
          style={{ backgroundColor: '#c0c0c0' }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="retro-titlebar">
            <div className="flex items-center gap-1.5">
              <RetroComputerIcon size={16} />
              <span>Propriedades do Sistema - CAPRI NEXUS 98</span>
            </div>
            <button 
              type="button" 
              className="retro-window-btn"
              onClick={() => setShowMyComputerModal(false)}
            >
              ✕
            </button>
          </div>

          <div className="p-4 space-y-4 text-[12px] font-sans">
            <div className="flex items-start gap-4">
              <RetroComputerIcon size={48} />
              <div className="space-y-1">
                <div className="font-bold text-sm">Sistema CAPRI NEXUS 98</div>
                <div className="text-slate-700">Segunda Edição (SE) • Build 2026.10</div>
                <div className="text-slate-600 text-[11px]">Ambiente: Talos Coffee Production Platform</div>
              </div>
            </div>

            <div className="retro-bevel-sunken p-3 bg-white space-y-1 font-mono text-[11px]">
              <div><strong>Usuário Ativo:</strong> {username || userEmail}</div>
              <div><strong>Nível de Acesso:</strong> {userRole.toUpperCase()}</div>
              <div><strong>Unidade Principal:</strong> C:\CAPRI_NEXUS (Turso Cloud DB)</div>
              <div><strong>Memória Alocada:</strong> 64.0 MB RAM virtual</div>
              <div><strong>Status da Rede:</strong> Conectado à Nuvem Capri</div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button 
                type="button"
                className="retro-bevel-raised px-4 py-1 font-bold text-[12px] active:bg-[#a0a0a0] cursor-pointer"
                onClick={() => setShowMyComputerModal(false)}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

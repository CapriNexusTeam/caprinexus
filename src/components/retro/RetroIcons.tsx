import React from 'react';

interface RetroIconProps {
  size?: number;
  className?: string;
}

// 📁 Pasta Clássica Amarela (Windows 95/98 Style)
export const RetroFolderIcon: React.FC<RetroIconProps> = ({ size = 32, className = '' }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 32 32" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 ${className}`}
    shapeRendering="crispEdges"
  >
    {/* Tab traseira da pasta */}
    <path d="M2 7 H12 L15 10 H28 V15 H2 Z" fill="#D4A017" />
    <path d="M2 7 H12 L15 10 H28" stroke="#000000" strokeWidth="1" />
    {/* Folha branca interna */}
    <rect x="5" y="9" width="20" height="8" fill="#FFFFFF" stroke="#808080" strokeWidth="1" />
    {/* Corpo frontal da pasta */}
    <path d="M2 12 H29 L27 27 H4 L2 12 Z" fill="#FFE57F" stroke="#000000" strokeWidth="1" />
    {/* Brilho da borda superior */}
    <line x1="3" y1="13" x2="28" y2="13" stroke="#FFF9C4" strokeWidth="1" />
    {/* Sombra inferior da pasta */}
    <line x1="5" y1="26" x2="26" y2="26" stroke="#C69214" strokeWidth="1" />
  </svg>
);

// 📂 Pasta Aberta
export const RetroFolderOpenIcon: React.FC<RetroIconProps> = ({ size = 32, className = '' }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 32 32" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 ${className}`}
    shapeRendering="crispEdges"
  >
    <path d="M2 6 H12 L15 9 H28 V15 H2 Z" fill="#C69214" stroke="#000000" strokeWidth="1" />
    {/* Folhas de documentos saindo */}
    <rect x="6" y="8" width="18" height="12" fill="#FFFFFF" stroke="#808080" strokeWidth="1" />
    <line x1="9" y1="11" x2="21" y2="11" stroke="#000080" strokeWidth="1" />
    <line x1="9" y1="14" x2="19" y2="14" stroke="#808080" strokeWidth="1" />
    {/* Aba frontal inclinada */}
    <path d="M1 16 H30 L25 28 H6 L1 16 Z" fill="#FFE082" stroke="#000000" strokeWidth="1" />
    <line x1="2" y1="17" x2="29" y2="17" stroke="#FFF8E1" strokeWidth="1" />
  </svg>
);

// 🖥️ Meu Computador (Monitor CRT Bege + Gabinete)
export const RetroComputerIcon: React.FC<RetroIconProps> = ({ size = 32, className = '' }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 32 32" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 ${className}`}
    shapeRendering="crispEdges"
  >
    {/* Monitor Gabinete Bege */}
    <rect x="3" y="3" width="26" height="19" fill="#D4D0C8" stroke="#000000" strokeWidth="1" />
    <line x1="4" y1="4" x2="28" y2="4" stroke="#FFFFFF" strokeWidth="1" />
    <line x1="4" y1="4" x2="4" y2="21" stroke="#FFFFFF" strokeWidth="1" />
    <line x1="28" y1="5" x2="28" y2="21" stroke="#808080" strokeWidth="1" />
    {/* Tela Azul com Scanlines */}
    <rect x="6" y="5" width="20" height="13" fill="#000080" stroke="#808080" strokeWidth="1" />
    <line x1="7" y1="7" x2="15" y2="7" stroke="#00FFFF" strokeWidth="1" />
    <line x1="7" y1="10" x2="23" y2="10" stroke="#FFFFFF" strokeWidth="1" />
    <line x1="7" y1="13" x2="19" y2="13" stroke="#00FF00" strokeWidth="1" />
    {/* Led do Monitor */}
    <rect x="24" y="19" width="2" height="2" fill="#00FF00" stroke="#008000" strokeWidth="0.5" />
    {/* Base do Monitor */}
    <path d="M12 22 H20 L22 25 H10 L12 22 Z" fill="#C0C0C0" stroke="#000000" strokeWidth="1" />
    {/* Gabinete / Teclado abaixo */}
    <rect x="2" y="25" width="28" height="5" fill="#D4D0C8" stroke="#000000" strokeWidth="1" />
    <line x1="5" y1="27" x2="15" y2="27" stroke="#808080" strokeWidth="1" />
    <rect x="22" y="27" width="4" height="2" fill="#808080" stroke="#000000" strokeWidth="0.5" />
  </svg>
);

// 📄 Arquivo / Documento de Texto (.txt / .doc)
export const RetroFileDocIcon: React.FC<RetroIconProps> = ({ size = 32, className = '' }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 32 32" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 ${className}`}
    shapeRendering="crispEdges"
  >
    {/* Documento com orelha dobrada */}
    <path d="M5 3 H20 L27 10 V29 H5 V3 Z" fill="#FFFFFF" stroke="#000000" strokeWidth="1" />
    {/* Dobra da orelha */}
    <path d="M20 3 V10 H27" fill="#D4D0C8" stroke="#000000" strokeWidth="1" />
    {/* Linhas de texto clássicas azuis e pretas */}
    <line x1="8" y1="8" x2="16" y2="8" stroke="#000080" strokeWidth="1.5" />
    <line x1="8" y1="12" x2="23" y2="12" stroke="#808080" strokeWidth="1" />
    <line x1="8" y1="15" x2="23" y2="15" stroke="#808080" strokeWidth="1" />
    <line x1="8" y1="18" x2="21" y2="18" stroke="#808080" strokeWidth="1" />
    <line x1="8" y1="21" x2="23" y2="21" stroke="#808080" strokeWidth="1" />
    <line x1="8" y1="24" x2="18" y2="24" stroke="#808080" strokeWidth="1" />
  </svg>
);

// ⚙️ Executável / Programa (.exe / Aplicação)
export const RetroFileExeIcon: React.FC<RetroIconProps> = ({ size = 32, className = '' }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 32 32" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 ${className}`}
    shapeRendering="crispEdges"
  >
    {/* Janelinha do programa */}
    <rect x="3" y="4" width="26" height="24" fill="#C0C0C0" stroke="#000000" strokeWidth="1" />
    {/* Barra de título azul */}
    <rect x="4" y="5" width="24" height="5" fill="#000080" />
    <rect x="24" y="6" width="3" height="3" fill="#C0C0C0" stroke="#000000" strokeWidth="0.5" />
    {/* Área interna branca */}
    <rect x="5" y="11" width="22" height="15" fill="#FFFFFF" stroke="#808080" strokeWidth="1" />
    {/* Ícone de engrenagem / processo dentro */}
    <circle cx="16" cy="18" r="4" fill="#D4A017" stroke="#000000" strokeWidth="1" />
    <line x1="16" y1="12" x2="16" y2="24" stroke="#000000" strokeWidth="1.5" />
    <line x1="10" y1="18" x2="22" y2="18" stroke="#000000" strokeWidth="1.5" />
    <circle cx="16" cy="18" r="2" fill="#FFFFFF" />
  </svg>
);

// 🗑️ Lixeira Clássica
export const RetroRecycleBinIcon: React.FC<RetroIconProps> = ({ size = 32, className = '' }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 32 32" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 ${className}`}
    shapeRendering="crispEdges"
  >
    {/* Tampa da lixeira */}
    <rect x="6" y="4" width="20" height="3" fill="#C0C0C0" stroke="#000000" strokeWidth="1" />
    <rect x="12" y="2" width="8" height="2" fill="#808080" stroke="#000000" strokeWidth="1" />
    {/* Papéis amassados saindo */}
    <polygon points="10,6 14,3 16,7" fill="#FFFFFF" stroke="#808080" strokeWidth="0.5" />
    <polygon points="18,7 21,3 23,6" fill="#D4D0C8" stroke="#808080" strokeWidth="0.5" />
    {/* Cesto aramado / corpo metálico */}
    <path d="M7 8 L9 28 H23 L25 8 Z" fill="#A0A0A0" stroke="#000000" strokeWidth="1" />
    {/* Ranhuras verticais da lixeira */}
    <line x1="11" y1="10" x2="12" y2="26" stroke="#404040" strokeWidth="1" />
    <line x1="16" y1="10" x2="16" y2="26" stroke="#404040" strokeWidth="1" />
    <line x1="21" y1="10" x2="20" y2="26" stroke="#404040" strokeWidth="1" />
    <line x1="8" y1="9" x2="24" y2="9" stroke="#FFFFFF" strokeWidth="1" />
  </svg>
);

// 💾 Disquete 3.5" (Salvar / Backup / Armazenamento)
export const RetroFloppyIcon: React.FC<RetroIconProps> = ({ size = 32, className = '' }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 32 32" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 ${className}`}
    shapeRendering="crispEdges"
  >
    {/* Corpo do disquete preto/azul escuro */}
    <path d="M4 3 H25 L28 6 V29 H4 V3 Z" fill="#1A365D" stroke="#000000" strokeWidth="1" />
    {/* Chapa metálica deslizante superior */}
    <rect x="9" y="3" width="14" height="11" fill="#C0C0C0" stroke="#000000" strokeWidth="1" />
    <rect x="13" y="5" width="4" height="7" fill="#1A365D" stroke="#808080" strokeWidth="0.5" />
    {/* Etiqueta de papel branca inferior */}
    <rect x="7" y="16" width="18" height="12" fill="#FFFFFF" stroke="#000000" strokeWidth="1" />
    <line x1="10" y1="19" x2="22" y2="19" stroke="#E53E3E" strokeWidth="1.5" />
    <line x1="10" y1="23" x2="20" y2="23" stroke="#808080" strokeWidth="1" />
  </svg>
);

// 🔧 Ferramentas / Manutenção (Chave Inglesa e Fenda)
export const RetroToolsIcon: React.FC<RetroIconProps> = ({ size = 32, className = '' }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 32 32" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 ${className}`}
    shapeRendering="crispEdges"
  >
    {/* Chave de boca cruzada */}
    <path d="M7 25 L18 14 M6 26 L17 15" stroke="#C0C0C0" strokeWidth="3" />
    <circle cx="21" cy="11" r="5" fill="#C0C0C0" stroke="#000000" strokeWidth="1" />
    <polygon points="19,9 23,9 21,13" fill="#008080" />
    {/* Chave de fenda amarela */}
    <line x1="25" y1="7" x2="11" y2="21" stroke="#D4D0C8" strokeWidth="2.5" />
    <rect x="6" y="22" width="7" height="4" transform="rotate(-45 6 22)" fill="#D4A017" stroke="#000000" strokeWidth="1" />
  </svg>
);

// 📊 Gráfico / Relatório / Indicadores
export const RetroChartIcon: React.FC<RetroIconProps> = ({ size = 32, className = '' }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 32 32" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 ${className}`}
    shapeRendering="crispEdges"
  >
    <rect x="3" y="3" width="26" height="26" fill="#FFFFFF" stroke="#000000" strokeWidth="1" />
    <line x1="6" y1="24" x2="26" y2="24" stroke="#000000" strokeWidth="1.5" />
    <line x1="6" y1="6" x2="6" y2="24" stroke="#000000" strokeWidth="1.5" />
    {/* Barras clássicas */}
    <rect x="9" y="15" width="4" height="9" fill="#000080" stroke="#000000" strokeWidth="0.5" />
    <rect x="15" y="9" width="4" height="15" fill="#D4A017" stroke="#000000" strokeWidth="0.5" />
    <rect x="21" y="6" width="4" height="18" fill="#008000" stroke="#000000" strokeWidth="0.5" />
  </svg>
);

// 📦 Caixa / Almoxarifado / Estoque
export const RetroBoxIcon: React.FC<RetroIconProps> = ({ size = 32, className = '' }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 32 32" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 ${className}`}
    shapeRendering="crispEdges"
  >
    {/* Caixa de papelão isométrica */}
    <polygon points="16,3 28,9 16,15 4,9" fill="#D7B56D" stroke="#000000" strokeWidth="1" />
    <polygon points="4,9 16,15 16,28 4,22" fill="#B38F46" stroke="#000000" strokeWidth="1" />
    <polygon points="16,15 28,9 28,22 16,28" fill="#8C6B2D" stroke="#000000" strokeWidth="1" />
    {/* Fita adesiva */}
    <polygon points="14,4 18,6 18,16 14,14" fill="#E6D3A3" />
  </svg>
);

// ⚖️ Balança Clássica
export const RetroScaleIcon: React.FC<RetroIconProps> = ({ size = 32, className = '' }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 32 32" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 ${className}`}
    shapeRendering="crispEdges"
  >
    <line x1="16" y1="5" x2="16" y2="27" stroke="#000000" strokeWidth="2" />
    <rect x="10" y="26" width="12" height="3" fill="#D4A017" stroke="#000000" strokeWidth="1" />
    <line x1="5" y1="9" x2="27" y2="9" stroke="#000000" strokeWidth="2" />
    {/* Pratos */}
    <line x1="5" y1="9" x2="2" y2="17" stroke="#808080" strokeWidth="1" />
    <line x1="5" y1="9" x2="8" y2="17" stroke="#808080" strokeWidth="1" />
    <path d="M1 17 Q5 22 9 17 Z" fill="#D4A017" stroke="#000000" strokeWidth="1" />
    <line x1="27" y1="9" x2="24" y2="17" stroke="#808080" strokeWidth="1" />
    <line x1="27" y1="9" x2="30" y2="17" stroke="#808080" strokeWidth="1" />
    <path d="M23 17 Q27 22 31 17 Z" fill="#D4A017" stroke="#000000" strokeWidth="1" />
  </svg>
);

// 👥 Usuários / RH / Pessoas
export const RetroUsersIcon: React.FC<RetroIconProps> = ({ size = 32, className = '' }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 32 32" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 ${className}`}
    shapeRendering="crispEdges"
  >
    {/* Usuário da esquerda */}
    <circle cx="11" cy="9" r="4" fill="#FFE082" stroke="#000000" strokeWidth="1" />
    <path d="M5 24 C5 17 8 16 11 16 C14 16 17 17 17 24 Z" fill="#000080" stroke="#000000" strokeWidth="1" />
    {/* Usuário da direita */}
    <circle cx="21" cy="11" r="3.5" fill="#FFE082" stroke="#000000" strokeWidth="1" />
    <path d="M16 26 C16 20 18.5 19 21 19 C23.5 19 26 20 26 26 Z" fill="#D4A017" stroke="#000000" strokeWidth="1" />
  </svg>
);

// ❓ Ajuda / Manual
export const RetroHelpIcon: React.FC<RetroIconProps> = ({ size = 32, className = '' }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 32 32" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 ${className}`}
    shapeRendering="crispEdges"
  >
    <rect x="4" y="3" width="24" height="26" rx="2" fill="#000080" stroke="#000000" strokeWidth="1" />
    <rect x="7" y="5" width="18" height="22" fill="#1084D0" />
    <text x="16" y="21" fill="#FFE57F" fontSize="16" fontWeight="900" fontFamily="sans-serif" textAnchor="middle">?</text>
  </svg>
);

// 🎨 Painel de Controle / Alternar Tema
export const RetroControlPanelIcon: React.FC<RetroIconProps> = ({ size = 32, className = '' }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 32 32" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 ${className}`}
    shapeRendering="crispEdges"
  >
    <rect x="3" y="4" width="26" height="24" fill="#D4D0C8" stroke="#000000" strokeWidth="1" />
    <rect x="6" y="7" width="20" height="8" fill="#808080" stroke="#000000" strokeWidth="1" />
    <line x1="8" y1="11" x2="24" y2="11" stroke="#00FF00" strokeWidth="1.5" />
    <circle cx="12" cy="20" r="3" fill="#D4A017" stroke="#000000" strokeWidth="1" />
    <circle cx="20" cy="20" r="3" fill="#000080" stroke="#000000" strokeWidth="1" />
  </svg>
);

// 🚩 Logo Oficial Iniciar (Classic 4-color Window Flag)
export const RetroStartLogo: React.FC<RetroIconProps> = ({ size = 16, className = '' }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 16 16" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 ${className}`}
    shapeRendering="crispEdges"
  >
    <rect x="1" y="1" width="6" height="6" fill="#FF4B4B" />
    <rect x="9" y="1" width="6" height="6" fill="#2ECC71" />
    <rect x="1" y="9" width="6" height="6" fill="#3498DB" />
    <rect x="9" y="9" width="6" height="6" fill="#F1C40F" />
  </svg>
);

// 🔊 Alto-falante Systray
export const RetroSpeakerIcon: React.FC<RetroIconProps> = ({ size = 16, className = '' }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 16 16" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 ${className}`}
    shapeRendering="crispEdges"
  >
    <polygon points="2,6 5,6 8,3 8,13 5,10 2,10" fill="#D4A017" stroke="#000000" strokeWidth="0.8" />
    <path d="M10 5 C12 6.5 12 9.5 10 11" stroke="#000000" strokeWidth="1" fill="none" />
    <path d="M12 3 C15 5.5 15 10.5 12 13" stroke="#000000" strokeWidth="1" fill="none" />
  </svg>
);

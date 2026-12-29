import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ShoppingCart, UserPlus, Check, X, Search, LayoutDashboard, Users, UserCheck, Car, DollarSign, Clock, Lightbulb, Award, FileSpreadsheet, Truck, Layers, Warehouse, Flame, Boxes, Box, Wrench, Building2, ShieldAlert, ShieldCheck, Target, Shield, Database, Trash2, Cpu, Info, CloudRain, ChevronDown, ChevronRight, ChevronUp, Scale, Briefcase, Pin, Settings, Bookmark, SlidersHorizontal, Wind, Bug, TrendingUp, Receipt, ClipboardCheck, RotateCcw, RotateCw, Lock } from 'lucide-react';
import {
  fetchNcAc2CadastrosFromFirestore,
  fetchNcAc2FromFirestoreDetailed,
  saveStoredNcAc2Records,
  notifyNcAc2CadastrosUpdated
} from '../services/ncAc2Data';
import { updateCheckerService } from '../services/updateCheckerService';
import { systemSyncService } from '../services/systemSyncService';
import { flushPendingRegistrosOperacionais, REGISTRO_OPERACIONAL_OUTBOX_KEY } from './produtividadeOperacional/services/registroOperacionalService';
import { MercadoInternoService } from './classificacao/mercadoInterno/mercadoInternoService';
import { UserRole, View, AppUser } from '../types';
import { hasPermission, isAdminOrMaster, ROLE_DISPLAY_NAMES } from '../rbac';
import { requestModuleAccess, fetchUserFromTursoByIdentity } from '../services/userAccessService';
import { useUI } from '../context/UIContext';
import RoleAvatar from './RoleAvatar';
import { OsStatusGiroflex, useOsPendencySummary } from './manutencao/OsStatusGiroflex';
import { NcStatusGiroflex, useNcPendencySummary } from './nc_ac2/components/NcStatusGiroflex';
import { fetchUserFavoritesFromTurso, saveUserFavoritesToTurso } from '../services/tursoService';
import {
  isUserWilianjcr,
  isUserAuthorizedForRevisao,
  getRevisorInfo,
  getRevisorVisualTheme,
  getStoredItensEmRevisao,
  syncItensEmRevisao,
  moverParaRevisao,
  restaurarDaRevisao,
  ItemEmRevisao
} from '../services/revisaoService';

interface NavItemProps {
  icon: React.ReactNode;
  label: string;
  isActive: boolean;
  isHighlighted?: boolean;
  isRestricted?: boolean;
  isRequested?: boolean;
  viewKey?: View;
  onClick: (e: React.MouseEvent) => void;
  count?: number;
  isFavorite?: boolean;
  onToggleFavorite?: (e: React.MouseEvent) => void;
  onMoveUp?: (e: React.MouseEvent) => void;
  onMoveDown?: (e: React.MouseEvent) => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  canReview?: boolean;
  onMoveToReview?: (e: React.MouseEvent) => void;
  onRestoreFromReview?: (e: React.MouseEvent) => void;
  reviewWatermark?: React.ReactNode;
  alertBadge?: React.ReactNode;
}

const NavItem: React.FC<NavItemProps> = ({
  icon,
  label,
  isActive,
  isHighlighted,
  isRestricted = false,
  isRequested = false,
  viewKey,
  onClick,
  count,
  isFavorite,
  onToggleFavorite,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
  canReview,
  onMoveToReview,
  onRestoreFromReview,
  reviewWatermark,
  alertBadge
}) => {
  const hasReorder = Boolean(onMoveUp || onMoveDown);
  const hasWrench = Boolean(canReview && onMoveToReview);
  const hasFav = Boolean(onToggleFavorite);
  const hasRestore = Boolean(onRestoreFromReview);

  const paddingRightClass = hasReorder
    ? (hasWrench ? 'pr-24' : 'pr-16')
    : (hasWrench && hasFav ? 'pr-14' : hasFav || hasWrench || hasRestore ? 'pr-9' : '');

  return (
    <div className="relative group/nav flex items-center">
      <button
        type="button"
        data-sidebar-view={viewKey}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onClick(e);
        }}
        aria-disabled={isRestricted || undefined}
        title={isRestricted ? 'Sem acesso — clique para ver a informação de permissão' : undefined}
        className={`w-full flex items-center gap-3 px-3 py-2.5 min-h-[44px] rounded-lg text-[11px] font-medium transition-all outline-none ${paddingRightClass} ${isRestricted
          ? 'text-slate-400 dark:text-slate-500 bg-slate-100/40 dark:bg-slate-900/40 hover:bg-amber-50/70 dark:hover:bg-amber-950/20 border border-dashed border-slate-300/70 dark:border-slate-700/70 cursor-not-allowed'
          : isActive
            ? 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 font-semibold border-l-4 border-indigo-600 dark:border-indigo-400 shadow-xs cursor-pointer'
            : isHighlighted
              ? 'ring-2 ring-indigo-500/80 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-100 shadow-xs cursor-pointer'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
          } ${isHighlighted && isActive && !isRestricted ? 'ring-2 ring-indigo-500/80 shadow-xs' : ''}`}
      >
        <span className="shrink-0 pointer-events-none">{icon}</span>
        {reviewWatermark && (
          <span className="shrink-0 flex items-center pointer-events-none">{reviewWatermark}</span>
        )}
        <span className="flex-1 text-left uppercase font-semibold text-[11px] tracking-wider truncate pointer-events-none">{label}</span>
        {isRestricted && (
          <span
            className={`shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wide border ${isRequested ? 'text-sky-700 dark:text-sky-400 bg-sky-100/70 dark:bg-sky-950/30 border-sky-300/70 dark:border-sky-800/60' : 'text-amber-700 dark:text-amber-400 bg-amber-100/70 dark:bg-amber-950/30 border-amber-300/70 dark:border-amber-800/60'}`}
            aria-label={isRequested ? 'Solicitado' : 'Sem acesso'}
          >
            <Lock size={10} />
            <span>{isRequested ? 'Solicitado' : 'Sem acesso'}</span>
          </span>
        )}
        {alertBadge}
        {typeof count !== 'undefined' && (
          <span className="text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-200 font-semibold rounded-full px-2 py-0.5 shrink-0">
            {count}
          </span>
        )}
      </button>

      <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1 z-10">
        {hasReorder && (
          <div className="flex items-center gap-0.5 opacity-0 group-hover/nav:opacity-100 transition-opacity">
            <button
              type="button"
              disabled={!canMoveUp}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (canMoveUp && onMoveUp) onMoveUp(e);
              }}
              title="Mover para cima"
              aria-label="Mover favorito para cima"
              className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-20 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed transition-all"
            >
              <ChevronUp size={13} />
            </button>
            <button
              type="button"
              disabled={!canMoveDown}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (canMoveDown && onMoveDown) onMoveDown(e);
              }}
              title="Mover para baixo"
              aria-label="Mover favorito para baixo"
              className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-20 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed transition-all"
            >
              <ChevronDown size={13} />
            </button>
          </div>
        )}

        {hasWrench && onMoveToReview && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onMoveToReview(e);
            }}
            title="Mover para Em Revisão"
            aria-label="Mover para Em Revisão"
            className="opacity-0 group-hover/nav:opacity-100 p-1 rounded-md text-slate-400 dark:text-slate-500 hover:text-amber-500 dark:hover:text-amber-400 hover:bg-amber-100/50 dark:hover:bg-amber-950/40 hover:scale-110 transition-all cursor-pointer"
          >
            <Wrench size={13} className="stroke-current" />
          </button>
        )}

        {hasRestore && onRestoreFromReview && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onRestoreFromReview(e);
            }}
            title="Concluir revisão e restaurar ao menu original"
            aria-label="Concluir revisão e restaurar ao menu original"
            className="opacity-0 group-hover/nav:opacity-100 p-1 rounded-md text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 hover:bg-emerald-100/50 dark:hover:bg-emerald-950/40 hover:scale-110 transition-all cursor-pointer"
          >
            <RotateCcw size={13} className="stroke-current" />
          </button>
        )}

        {hasFav && onToggleFavorite && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleFavorite(e);
            }}
            title={isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
            aria-label={isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
            className={`p-1 rounded-md transition-all cursor-pointer ${isFavorite
              ? 'opacity-100 text-amber-500 hover:text-amber-600 dark:text-amber-400 hover:scale-110'
              : 'opacity-0 group-hover/nav:opacity-100 text-slate-400 dark:text-slate-500 hover:text-amber-500 dark:hover:text-amber-400 hover:scale-110'
              }`}
          >
            <Bookmark
              size={14}
              className={isFavorite ? 'fill-amber-400 text-amber-500 dark:text-amber-400' : 'stroke-current'}
            />
          </button>
        )}
      </div>
    </div>
  );
};

type AccentColor = 'amber' | 'indigo' | 'emerald' | 'orange' | 'sky' | 'teal' | 'rose';

interface AccordionGroupProps {
  title: string;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  badge?: React.ReactNode;
  hasActiveChild?: boolean;
  icon?: React.ReactNode;
  accentColor?: AccentColor;
}

const ACCENT_STYLES: Record<AccentColor, {
  containerBorder: string;
  iconBox: string;
  activeBorder: string;
  activeBg: string;
  activeText: string;
  hoverText: string;
  indicatorDot: string;
}> = {
  amber: {
    containerBorder: 'hover:border-amber-400/50 dark:hover:border-amber-500/40',
    iconBox: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 ring-1 ring-amber-500/30',
    activeBorder: 'border-l-amber-500 dark:border-l-amber-400',
    activeBg: 'bg-amber-500/10 dark:bg-amber-950/30 border-amber-300/60 dark:border-amber-700/50',
    activeText: 'text-amber-800 dark:text-amber-300',
    hoverText: 'group-hover:text-amber-600 dark:group-hover:text-amber-400',
    indicatorDot: 'bg-amber-500'
  },
  indigo: {
    containerBorder: 'hover:border-indigo-400/50 dark:hover:border-indigo-500/40',
    iconBox: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 ring-1 ring-indigo-500/30',
    activeBorder: 'border-l-indigo-500 dark:border-l-indigo-400',
    activeBg: 'bg-indigo-500/10 dark:bg-indigo-950/30 border-indigo-300/60 dark:border-indigo-700/50',
    activeText: 'text-indigo-800 dark:text-indigo-300',
    hoverText: 'group-hover:text-indigo-600 dark:group-hover:text-indigo-400',
    indicatorDot: 'bg-indigo-500'
  },
  emerald: {
    containerBorder: 'hover:border-emerald-400/50 dark:hover:border-emerald-500/40',
    iconBox: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/30',
    activeBorder: 'border-l-emerald-500 dark:border-l-emerald-400',
    activeBg: 'bg-emerald-500/10 dark:bg-emerald-950/30 border-emerald-300/60 dark:border-emerald-700/50',
    activeText: 'text-emerald-800 dark:text-emerald-300',
    hoverText: 'group-hover:text-emerald-600 dark:group-hover:text-emerald-400',
    indicatorDot: 'bg-emerald-500'
  },
  orange: {
    containerBorder: 'hover:border-orange-400/50 dark:hover:border-orange-500/40',
    iconBox: 'bg-orange-500/15 text-orange-600 dark:text-orange-400 ring-1 ring-orange-500/30',
    activeBorder: 'border-l-orange-500 dark:border-l-orange-400',
    activeBg: 'bg-orange-500/10 dark:bg-orange-950/30 border-orange-300/60 dark:border-orange-700/50',
    activeText: 'text-orange-800 dark:text-orange-300',
    hoverText: 'group-hover:text-orange-600 dark:group-hover:text-orange-400',
    indicatorDot: 'bg-orange-500'
  },
  sky: {
    containerBorder: 'hover:border-sky-400/50 dark:hover:border-sky-500/40',
    iconBox: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 ring-1 ring-sky-500/30',
    activeBorder: 'border-l-sky-500 dark:border-l-sky-400',
    activeBg: 'bg-sky-500/10 dark:bg-sky-950/30 border-sky-300/60 dark:border-sky-700/50',
    activeText: 'text-sky-800 dark:text-sky-300',
    hoverText: 'group-hover:text-sky-600 dark:group-hover:text-sky-400',
    indicatorDot: 'bg-sky-500'
  },
  teal: {
    containerBorder: 'hover:border-teal-400/50 dark:hover:border-teal-500/40',
    iconBox: 'bg-teal-500/15 text-teal-600 dark:text-teal-400 ring-1 ring-teal-500/30',
    activeBorder: 'border-l-teal-500 dark:border-l-teal-400',
    activeBg: 'bg-teal-500/10 dark:bg-teal-950/30 border-teal-300/60 dark:border-teal-700/50',
    activeText: 'text-teal-800 dark:text-teal-300',
    hoverText: 'group-hover:text-teal-600 dark:group-hover:text-teal-400',
    indicatorDot: 'bg-teal-500'
  },
  rose: {
    containerBorder: 'hover:border-rose-400/50 dark:hover:border-rose-500/40',
    iconBox: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 ring-1 ring-rose-500/30',
    activeBorder: 'border-l-rose-500 dark:border-l-rose-400',
    activeBg: 'bg-rose-500/10 dark:bg-rose-950/30 border-rose-300/60 dark:border-rose-700/50',
    activeText: 'text-rose-800 dark:text-rose-300',
    hoverText: 'group-hover:text-rose-600 dark:group-hover:text-rose-400',
    indicatorDot: 'bg-rose-500'
  }
};

const AccordionGroup: React.FC<AccordionGroupProps> = ({
  title,
  children,
  badge,
  isOpen,
  onToggle,
  hasActiveChild,
  icon,
  accentColor = 'amber'
}) => {
  const hasValidChildren = React.Children.toArray(children).some(child => !!child);

  if (!hasValidChildren) return null;

  const style = ACCENT_STYLES[accentColor] || ACCENT_STYLES.amber;

  return (
    <div className={`rounded-xl border border-slate-200/70 dark:border-slate-800/80 p-1 mb-2 bg-slate-50/50 dark:bg-slate-900/60 shadow-2xs ${style.containerBorder}`}>
      <button
        type="button"
        onClick={onToggle}
        className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[11px] font-semibold uppercase tracking-wider cursor-pointer select-none group ${isOpen
          ? `${style.activeBg} ${style.activeText} shadow-2xs border border-transparent`
          : hasActiveChild
            ? `${style.activeText} bg-slate-100/70 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60`
            : `text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 border border-transparent`
          }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className={`shrink-0 ${isOpen ? style.activeText : `text-slate-400 ${style.hoverText}`
            }`}>
            {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </span>
          {icon && (
            <span className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${style.iconBox}`}>
              {icon}
            </span>
          )}
          <span className={`flex-1 text-left uppercase font-semibold text-[11px] tracking-wider truncate whitespace-nowrap ${isOpen ? style.activeText : ''
            }`}>
            {title}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {hasActiveChild && !isOpen && (
            <span className={`w-2 h-2 rounded-full ${style.indicatorDot} shadow-xs animate-pulse`} title="Módulo ativo nesta categoria" />
          )}
          {badge}
        </div>
      </button>
      {isOpen && (
        <div className="mt-1 pl-2 ml-1.5 border-l-2 border-slate-200 dark:border-slate-800/80 space-y-0.5 pt-0.5">
          {children}
        </div>
      )}
    </div>
  );
};

export interface SidebarProps {
  userEmail: string;
  userRole: UserRole;
  user?: AppUser;
  username?: string;
  view: View;
  setView: (view: View) => void;
  onLogout: () => void;
  ticketCount: number;
  preventiveCount?: number;
  inventoryCount?: number;
  plansCount?: number;
  projectsCount?: number;
  guiasCount?: number;
  isPinned?: boolean;
  onTogglePin?: () => void;
  onOpenProfile?: () => void;
}

export interface MenuItemConfig {
  view: View;
  label: string;
  icon: React.ReactNode;
  group: 'gestao' | 'operacoes_armazem' | 'operacoes_classificacao' | 'operacoes_balanca' | 'manutencao' | 'admin';
}

export const MENU_ITEMS_CONFIG: MenuItemConfig[] = [
  // Gestão
  { view: 'absenteismo', label: 'Absenteísmo e RH', icon: <Users size={18} />, group: 'gestao' },
  { view: 'cadastro_colaboradores', label: 'Cadastro', icon: <UserCheck size={18} />, group: 'gestao' },
  { view: 'horas_extras', label: 'Horas Extras', icon: <Clock size={18} />, group: 'gestao' },
  { view: 'nuvem_ideias', label: 'Nuvem de Ideias', icon: <Lightbulb size={18} />, group: 'gestao' },
  { view: 'despesas_viagem', label: 'DESPESAS DE VIAGEM', icon: <DollarSign size={18} />, group: 'gestao' },
  { view: 'projects', label: 'Projetos e Melhoria Contínua', icon: <Target size={18} />, group: 'gestao' },

  // Operações Armazém
  { view: 'boletim_producao', label: 'Boletim Diário', icon: <FileSpreadsheet size={18} />, group: 'operacoes_armazem' },
  { view: 'movimentacao_carga', label: 'Movimentação de Carga', icon: <Truck size={18} />, group: 'operacoes_armazem' },
  { view: 'cafe_terceiros', label: 'Café de Terceiros', icon: <Layers size={18} />, group: 'operacoes_armazem' },
  { view: 'logistica_armazem', label: 'Logística Armazém', icon: <Warehouse size={18} />, group: 'operacoes_armazem' },
  { view: 'consumo_glp', label: 'Consumo de Gás GLP', icon: <Flame size={18} />, group: 'operacoes_armazem' },
  { view: 'produtividade_operacional', label: 'Registro Operacional', icon: <TrendingUp size={18} />, group: 'operacoes_armazem' },

  // Operações Classificação
  { view: 'classificacao_registro', label: 'Registro Operacional', icon: <SlidersHorizontal size={18} />, group: 'operacoes_classificacao' },
  { view: 'classificacao_fila', label: 'Fila de Maquinação', icon: <Layers size={18} />, group: 'operacoes_classificacao' },
  { view: 'classificacao_necessidade_compra', label: 'Necessidade de Compra', icon: <ShoppingCart size={18} />, group: 'operacoes_classificacao' },

  // Operações Balança / Pátio e Portaria
  { view: 'controle_lotes', label: 'Controle de Lotes', icon: <Scale size={18} />, group: 'operacoes_balanca' },
  { view: 'calculadora_paletizacao', label: 'Calculadora de Paletização', icon: <Box size={18} />, group: 'operacoes_balanca' },
  { view: 'patio_logistica', label: 'Pátio e Logística', icon: <Truck size={18} />, group: 'operacoes_balanca' },
  { view: 'patio_checklist_portaria', label: 'Checklist da Portaria', icon: <ShieldCheck size={18} />, group: 'operacoes_balanca' },
  { view: 'patio_checklist_logistica', label: 'Checklist da Logística', icon: <ShieldCheck size={18} />, group: 'operacoes_balanca' },
  { view: 'patio_checklist_qualidade', label: 'Checklist da Qualidade', icon: <ShieldCheck size={18} />, group: 'operacoes_balanca' },
  { view: 'patio_checklist_armazem', label: 'Checklist do Armazém', icon: <ShieldCheck size={18} />, group: 'operacoes_balanca' },
  { view: 'patio_checklist_balanca', label: 'Checklist da Balança', icon: <ShieldCheck size={18} />, group: 'operacoes_balanca' },

  // Manutenção e Qualidade (ordem homologada)
  { view: 'almoxarifado', label: 'Almoxarifado', icon: <Boxes size={18} />, group: 'manutencao' },
  { view: 'compras_suprimentos', label: 'Compras e Suprimentos', icon: <ShoppingCart size={18} />, group: 'manutencao' },
  { view: 'ordens_servico', label: 'Ordem de Serviço', icon: <Wrench size={18} />, group: 'manutencao' },
  { view: 'inventario_patrimonial', label: 'Registro Patrimonial', icon: <Building2 size={18} />, group: 'manutencao' },
  { view: 'fog', label: 'Termonebulização', icon: <Bug size={18} />, group: 'manutencao' },
  { view: 'nc_ac2', label: 'NC/AC E OM', icon: <ClipboardCheck size={18} />, group: 'manutencao' },
  { view: 'controle_goteiras', label: 'Pluviometria e Goteiras', icon: <CloudRain size={18} />, group: 'manutencao' },
  { view: 'rdv', label: 'RDV — Relatório de Viagem', icon: <Car size={18} />, group: 'manutencao' },

  // Administração
  { view: 'user_management', label: 'Usuários e Permissões', icon: <Users size={18} />, group: 'admin' },
  { view: 'auditing', label: 'Log do Sistema', icon: <Shield size={18} />, group: 'admin' },
  { view: 'backup', label: 'Backup e Restauração do Sistema', icon: <Database size={18} />, group: 'admin' }
];

const Sidebar: React.FC<SidebarProps> = ({
  userEmail,
  userRole,
  user,
  username,
  view,
  setView,
  ticketCount,
  preventiveCount,
  inventoryCount,
  plansCount,
  projectsCount,
  guiasCount,
  isPinned,
  onTogglePin,
  onOpenProfile
}) => {
  const userOrRole = user || userRole;
  const containerRef = React.useRef<HTMLDivElement>(null);
  const { showRestrictedTabs, addNotification } = useUI();
  const showRestrictedItems = showRestrictedTabs;
  const [accessDeniedItem, setAccessDeniedItem] = useState<MenuItemConfig | null>(null);
  const [localRequestedKeys, setLocalRequestedKeys] = useState<string[]>([]);
  const requestedModuleKeys = React.useMemo(() => {
    const fromUser = user?.requestedModules?.filter(r => r.status === 'PENDENTE').map(r => r.moduleKey) || [];
    return Array.from(new Set([...fromUser, ...localRequestedKeys]));
  }, [user?.requestedModules, localRequestedKeys]);
  const [isSubmittingAccessRequest, setIsSubmittingAccessRequest] = useState(false);
  const [requestSuccessItem, setRequestSuccessItem] = useState<string | null>(null);

  const handleRequestAccessForDeniedItem = async (item: MenuItemConfig) => {
    if (!user?.id) {
      if (addNotification) {
        addNotification('Usuário não autenticado para solicitar liberação.', 'error', 'Solicitação negada');
      }
      return;
    }
    setIsSubmittingAccessRequest(true);
    try {
      const success = await requestModuleAccess(user.id, item.view, item.label, user);
      if (success) {
        setLocalRequestedKeys(prev => [...prev, item.view]);
        setRequestSuccessItem(item.view);
        if (addNotification) {
          addNotification(`Solicitação de liberação para "${item.label}" enviada aos administradores com sucesso.`, 'success', 'Solicitação Registrada');
        }
      } else {
        if (addNotification) {
          addNotification(`Não foi possível enviar a solicitação para "${item.label}".`, 'error', 'Erro');
        }
      }
    } catch (err: any) {
      console.error('Erro ao solicitar acesso:', err);
      if (addNotification) {
        addNotification(err?.message || 'Erro ao processar solicitação de acesso.', 'error', 'Erro');
      }
    } finally {
      setIsSubmittingAccessRequest(false);
    }
  };

  React.useEffect(() => {
    if (!showRestrictedTabs) {
      setAccessDeniedItem(null);
    }
  }, [showRestrictedTabs]);

  const [isManualSyncing, setIsManualSyncing] = useState(false);

  const handleManualSync = async () => {
    if (isManualSyncing) return;
    setIsManualSyncing(true);
    let pendenciasRestantes = 0;
    let teveFalhaParcial = false;

    const withTimeout = <T,>(promise: Promise<T>, ms = 4000): Promise<T | null> =>
      Promise.race([
        promise,
        new Promise<null>(resolve => setTimeout(() => resolve(null), ms))
      ]);

    try {
      // 0. Revalida permissões do usuário logado diretamente no Turso (/api/user-access, sem cache)
      if (user?.id || user?.username) {
        try {
          const freshTursoUser = await withTimeout(
            fetchUserFromTursoByIdentity(user?.id, user?.username),
            5000
          );
          if (freshTursoUser && typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('capri_permissions_updated', {
                detail: {
                  userId: user?.id || freshTursoUser.id,
                  allowedModules: Array.isArray(freshTursoUser.allowedModules) ? freshTursoUser.allowedModules : [],
                  specialCapabilities: Array.isArray(freshTursoUser.specialCapabilities)
                    ? freshTursoUser.specialCapabilities
                    : [],
                  permissions: freshTursoUser.permissions || {},
                  useCustomPermissions: true,
                  updates: freshTursoUser
                }
              })
            );
          }
        } catch (_) {
          teveFalhaParcial = true;
        }
      }

      // 1. Verifica revisão global entre dispositivos e descarrega filas offline (outboxes)
      await withTimeout(systemSyncService.checkRemoteRevision(), 3500).catch(() => {
        teveFalhaParcial = true;
      });

      try {
        await withTimeout(flushPendingRegistrosOperacionais(), 3500);
        const rawOpOutbox = typeof localStorage !== 'undefined' ? localStorage.getItem(REGISTRO_OPERACIONAL_OUTBOX_KEY) : null;
        if (rawOpOutbox) {
          const parsedOp = JSON.parse(rawOpOutbox);
          if (parsedOp && typeof parsedOp === 'object') {
            pendenciasRestantes += Object.keys(parsedOp).length;
          }
        }
      } catch (_) {
        teveFalhaParcial = true;
      }

      try {
        await withTimeout(MercadoInternoService.flushOutbox(), 3500);
        const rawMiOutbox = typeof localStorage !== 'undefined' ? localStorage.getItem('capri_mercado_interno_outbox_v1') : null;
        if (rawMiOutbox) {
          const parsedMi = JSON.parse(rawMiOutbox);
          if (parsedMi && typeof parsedMi === 'object') {
            pendenciasRestantes += Object.keys(parsedMi).length;
          }
        }
      } catch (_) {
        teveFalhaParcial = true;
      }

      // 2. Dispara eventos globais para revalidação imediata dos módulos ativos (Pátio, Checklist, Fog, Compras)
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('online'));
        window.dispatchEvent(new CustomEvent('capri_manual_sync', { detail: { timestamp: Date.now() } }));
      }

      await withTimeout(fetchNcAc2CadastrosFromFirestore(), 3500).catch(() => {});
      notifyNcAc2CadastrosUpdated();

      const res = await withTimeout(fetchNcAc2FromFirestoreDetailed(), 3500).catch(() => null);
      if (res && res.success && res.data) {
        saveStoredNcAc2Records(res.data);
      }

      await withTimeout(updateCheckerService.checkForUpdates(), 3000).catch(() => {});

      if (addNotification) {
        if (pendenciasRestantes > 0 || teveFalhaParcial) {
          addNotification(
            pendenciasRestantes > 0
              ? `Sincronização parcial: ${pendenciasRestantes} item(ns) ainda aguardando envio na fila offline.`
              : 'Sincronização concluída com avisos de rede em alguns módulos.',
            'warning',
            'Sincronização'
          );
        } else {
          addNotification('Sincronização global concluída com sucesso! Dados, cadastros e filas atualizados.', 'success', 'Sincronização');
        }
      }
    } catch (err: any) {
      console.warn('[Sidebar] Falha na sincronização manual:', err);
      if (addNotification) {
        addNotification('Sincronização concluída com avisos.', 'info', 'Sincronização');
      }
    } finally {
      setIsManualSyncing(false);
    }
  };


  // Validação exclusiva para os administradores de revisão (Wilianjcr e Pedro Silvério)
  const isWilian = isUserAuthorizedForRevisao(user || userEmail || username);

  const canAccessOsModule = hasPermission(user || userRole, 'ordens_servico');
  const osPendency = useOsPendencySummary(canAccessOsModule);
  const osAlertBadge = canAccessOsModule && osPendency.total > 0 ? (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0 animate-pulse ${
        osPendency.worstColor === 'red'
          ? 'border-red-500/70 bg-red-500/20 text-red-700 dark:text-red-200'
          : osPendency.worstColor === 'orange'
          ? 'border-orange-500/60 bg-orange-500/20 text-orange-700 dark:text-orange-200'
          : osPendency.worstColor === 'amber'
          ? 'border-amber-400/60 bg-amber-500/20 text-amber-800 dark:text-amber-200'
          : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
      }`}
      title={`${osPendency.total} O.S. pendente(s) (${osPendency.vencidas} vencida(s), ${osPendency.proximas} próxima(s))`}
    >
      <OsStatusGiroflex status="ABERTA" forceColor={osPendency.worstColor || 'emerald'} compact />
      <span>{osPendency.total}</span>
    </span>
  ) : null;

  const canAccessNcModule = hasPermission(user || userRole, 'nc_ac2');
  const ncPendency = useNcPendencySummary(canAccessNcModule);
  const ncAlertBadge = canAccessNcModule && ncPendency.total > 0 ? (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0 animate-pulse ${
        ncPendency.worstColor === 'red'
          ? 'border-red-500/70 bg-red-500/20 text-red-700 dark:text-red-200'
          : ncPendency.worstColor === 'orange'
          ? 'border-orange-500/60 bg-orange-500/20 text-orange-700 dark:text-orange-200'
          : ncPendency.worstColor === 'amber'
          ? 'border-amber-400/60 bg-amber-500/20 text-amber-800 dark:text-amber-200'
          : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
      }`}
      title={`${ncPendency.total} ocorrência(s) em aberto (${ncPendency.vencidas} atrasada(s), ${ncPendency.proximas} próxima(s))`}
    >
      <NcStatusGiroflex forceColor={ncPendency.worstColor || 'emerald'} compact />
      <span>{ncPendency.total}</span>
    </span>
  ) : null;

  // Chave de persistência de favoritos por usuário
  const currentUserIdentifier = (user?.username || user?.email || userEmail || user?.id || 'default').toLowerCase().trim();
  const storageKey = `talos_favorites_${currentUserIdentifier}`;

  // Itens em revisão
  const [itensEmRevisao, setItensEmRevisao] = useState<ItemEmRevisao[]>(() => {
    return isWilian ? getStoredItensEmRevisao() : [];
  });
  const [revisaoModalTarget, setRevisaoModalTarget] = useState<{ item: MenuItemConfig; groupName: string } | null>(null);
  const [selectedRevisor, setSelectedRevisor] = useState<string>('Wilian JCR');

  // Lista dinâmica de revisores autorizados
  const revisoresList = React.useMemo(() => {
    const list = ['Wilian JCR', 'Pedro Silvério'];
    try {
      const rawUsers = localStorage.getItem('talos_users_cache');
      if (rawUsers) {
        const parsed = JSON.parse(rawUsers);
        if (Array.isArray(parsed)) {
          parsed.forEach((u: any) => {
            if (u.status !== 'Inativo' && (u.role === 'admin' || (u.permissions && u.permissions['em_revisao']))) {
              const name = u.username || u.displayName || u.email;
              if (name && !list.includes(name)) {
                list.push(name);
              }
            }
          });
        }
      }
    } catch { }
    return list;
  }, []);

  React.useEffect(() => {
    if (!isWilian) return;

    setItensEmRevisao(getStoredItensEmRevisao());

    const handleRevisaoUpdate = (e: any) => {
      if (e && e.detail && Array.isArray(e.detail)) {
        setItensEmRevisao(e.detail);
      } else {
        setItensEmRevisao(getStoredItensEmRevisao());
      }
    };

    window.addEventListener('talos_revisao_updated', handleRevisaoUpdate);
    window.addEventListener('storage', handleRevisaoUpdate);

    syncItensEmRevisao(currentUserIdentifier).then(data => {
      if (data && Array.isArray(data)) {
        setItensEmRevisao(data);
      }
    }).catch(() => { });

    return () => {
      window.removeEventListener('talos_revisao_updated', handleRevisaoUpdate);
      window.removeEventListener('storage', handleRevisaoUpdate);
    };
  }, [isWilian, currentUserIdentifier]);

  // Estado dos favoritos carregado do localStorage (render imediato 0ms)
  const [favorites, setFavorites] = useState<View[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Sincroniza se o usuário mudar e carrega da nuvem Turso (acesso de qualquer lugar)
  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        setFavorites(JSON.parse(saved));
      } else {
        setFavorites([]);
      }
    } catch {
      setFavorites([]);
    }

    // Sincronização em nuvem Turso
    if (currentUserIdentifier && currentUserIdentifier !== 'default') {
      let isMounted = true;
      fetchUserFavoritesFromTurso(currentUserIdentifier)
        .then(cloudFavs => {
          if (isMounted && cloudFavs && Array.isArray(cloudFavs)) {
            setFavorites(cloudFavs as View[]);
            try {
              localStorage.setItem(storageKey, JSON.stringify(cloudFavs));
            } catch {
              // ignore
            }
          }
        })
        .catch(err => {
          console.warn('[Sidebar] Erro ao sincronizar favoritos do Turso:', err);
        });

      return () => {
        isMounted = false;
      };
    }
  }, [storageKey, currentUserIdentifier]);

  // Identifica qual categoria contém a visualização/aba ativa no momento
  const activeGroup = React.useMemo(() => {
    if (view === 'em_revisao' || itensEmRevisao.some(r => r.viewKey === view)) {
      return 'revisao';
    }
    const item = MENU_ITEMS_CONFIG.find(i => i.view === view);
    return item?.group || null;
  }, [view, itensEmRevisao]);

  const isAdminUser = isAdminOrMaster(userOrRole);

  const isPortariaUser = !isAdminUser && (
    userRole === 'portaria' ||
    userOrRole === 'portaria' ||
    (typeof userOrRole === 'object' && (
      userOrRole?.role === 'portaria' ||
      Boolean(userOrRole?.username?.toLowerCase().includes('portaria')) ||
      Boolean(userOrRole?.email?.toLowerCase().includes('portaria')) ||
      Boolean(userOrRole?.cargo?.toLowerCase().includes('portaria')) ||
      Boolean(userOrRole?.displayName?.toLowerCase().includes('portaria')) ||
      Boolean(userOrRole?.name?.toLowerCase().includes('portaria'))
    )) ||
    (typeof username === 'string' && username.toLowerCase().includes('portaria')) ||
    (typeof userEmail === 'string' && userEmail.toLowerCase().includes('portaria')) ||
    hasPermission(userOrRole, 'patio_checklist_portaria')
  );

  const hasAnyChecklistAccess = !isAdminUser && (
    hasPermission(userOrRole, 'patio_checklist_portaria') ||
    hasPermission(userOrRole, 'patio_checklist_logistica') ||
    hasPermission(userOrRole, 'patio_checklist_qualidade') ||
    hasPermission(userOrRole, 'patio_checklist_armazem') ||
    hasPermission(userOrRole, 'patio_checklist_balanca')
  );

  // Estado controlado das categorias: na tela inicial ('welcome'), todas iniciam fechadas; apenas a categoria ativa permanece aberta
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    if (isPortariaUser || hasAnyChecklistAccess) return { operacoes_balanca: true };
    if (view === 'welcome') return {};
    if (view === 'em_revisao' || itensEmRevisao.some(r => r.viewKey === view)) {
      return { revisao: true };
    }
    const item = MENU_ITEMS_CONFIG.find(i => i.view === view);
    return item?.group ? { [item.group]: true } : {};
  });

  // Modo Acordeão Exclusivo: Garante que apenas a categoria do módulo logado/ativo permaneça aberta.
  // Todas as outras categorias se fecham automaticamente.
  // Ao ir para a Área de Trabalho (welcome), todas as categorias se fecham.
  React.useEffect(() => {
    if (view === 'welcome') {
      if (isPortariaUser || hasAnyChecklistAccess) {
        setOpenGroups({ operacoes_balanca: true });
      } else {
        setOpenGroups({});
      }
      return;
    }
    if (activeGroup) {
      setOpenGroups({ [activeGroup]: true });
    }
  }, [activeGroup, view, isPortariaUser, hasAnyChecklistAccess]);

  // Fechar categorias abertas ao clicar fora da barra lateral quando estiver na tela inicial / dashboard ('welcome')
  React.useEffect(() => {
    if (view !== 'welcome') return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpenGroups({});
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [view]);

  const [moduleSearchQuery, setModuleSearchQuery] = useState('');
  const normalizedModuleSearch = React.useMemo(
    () =>
      moduleSearchQuery
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim(),
    [moduleSearchQuery]
  );

  // Ao alternar manualmente uma categoria: fecha todas as outras e abre apenas a clicada
  const toggleGroup = (groupId: string) => {
    setOpenGroups(prev => (prev[groupId] ? {} : { [groupId]: true }));
  };

  const isGroupOpen = (groupId: string) => {
    if (normalizedModuleSearch.length > 0) return true;
    return !!openGroups[groupId];
  };

  // Mapeamento rápido de itens
  const itemMap = React.useMemo(() => {
    const map = new Map<View, MenuItemConfig>();
    MENU_ITEMS_CONFIG.forEach(item => map.set(item.view, item));
    return map;
  }, []);

  // Função para alternar favorito: apenas adiciona/remove sem forçar abertura automática da gaveta de favoritos
  const toggleFavorite = (targetView: View, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!hasPermission(userOrRole, targetView)) {
      return;
    }
    setFavorites(prev => {
      const exists = prev.includes(targetView);
      const next = exists
        ? prev.filter(v => v !== targetView)
        : [...prev, targetView];
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch (err) {
        console.error('Erro ao salvar favoritos:', err);
      }
      // Salva na nuvem Turso para sincronizar em qualquer dispositivo
      if (currentUserIdentifier && currentUserIdentifier !== 'default') {
        saveUserFavoritesToTurso(currentUserIdentifier, next).catch(err => {
          console.warn('[Sidebar] Erro ao sincronizar favoritos na nuvem Turso:', err);
        });
      }
      return next;
    });
  };

  // Reordenar itens favoritados (subir na lista)
  const moveFavoriteUp = (targetView: View, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setFavorites(prev => {
      const index = prev.indexOf(targetView);
      if (index <= 0) return prev;
      const next = [...prev];
      const temp = next[index - 1];
      next[index - 1] = next[index];
      next[index] = temp;
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch (err) {
        console.error('Erro ao salvar ordem dos favoritos:', err);
      }
      // Salva na nuvem Turso
      if (currentUserIdentifier && currentUserIdentifier !== 'default') {
        saveUserFavoritesToTurso(currentUserIdentifier, next).catch(err => {
          console.warn('[Sidebar] Erro ao sincronizar favoritos na nuvem Turso:', err);
        });
      }
      return next;
    });
  };

  // Reordenar itens favoritados (descer na lista)
  const moveFavoriteDown = (targetView: View, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setFavorites(prev => {
      const index = prev.indexOf(targetView);
      if (index === -1 || index >= prev.length - 1) return prev;
      const next = [...prev];
      const temp = next[index + 1];
      next[index + 1] = next[index];
      next[index] = temp;
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch (err) {
        console.error('Erro ao salvar ordem dos favoritos:', err);
      }
      // Salva na nuvem Turso
      if (currentUserIdentifier && currentUserIdentifier !== 'default') {
        saveUserFavoritesToTurso(currentUserIdentifier, next).catch(err => {
          console.warn('[Sidebar] Erro ao sincronizar favoritos na nuvem Turso:', err);
        });
      }
      return next;
    });
  };

  // Lista de itens favoritados permitidos para o usuário atual (na ordem em que foram favoritados)
  // Se estiver em revisão, não aparece em favoritos
  const favoriteItems = React.useMemo(() => {
    return favorites
      .map(v => itemMap.get(v))
      .filter((item): item is MenuItemConfig => {
        if (!item) return false;
        if (!hasPermission(userOrRole, item.view)) return false;
        if (itensEmRevisao.some(rev => rev.viewKey === item.view)) return false;
        return true;
      });
  }, [favorites, itemMap, userOrRole, itensEmRevisao]);

  // Ação para usuário autorizado direcionar um item para revisão
  const handleMoveToReview = (item: MenuItemConfig, groupName: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isWilian) return;
    setSelectedRevisor(user?.username || 'Wilian JCR');
    setRevisaoModalTarget({ item, groupName });
  };

  const handleConfirmMoveToReview = async () => {
    if (!revisaoModalTarget) return;
    try {
      const updated = await moverParaRevisao(
        revisaoModalTarget.item.view,
        revisaoModalTarget.item.label,
        revisaoModalTarget.groupName,
        currentUserIdentifier,
        selectedRevisor
      );
      setItensEmRevisao(updated);
      setRevisaoModalTarget(null);
    } catch (err: any) {
      alert(err?.message || 'Erro ao mover item para revisão.');
    }
  };

  const isRestrictedMenuItem = React.useCallback(
    (item: MenuItemConfig) => {
      if (isAdminUser) return false;
      return !hasPermission(userOrRole, item.view);
    },
    [userOrRole, isAdminUser]
  );

  const shouldDisplayMenuItem = React.useCallback(
    (item: MenuItemConfig) => {
      if (normalizedModuleSearch.length > 0) {
        const normLabel = item.label
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
        if (!normLabel.includes(normalizedModuleSearch)) return false;
      }
      if (itensEmRevisao.some(rev => rev.viewKey === item.view)) return false;
      if (isAdminUser) return true;
      if (item.view === 'patio_checklist_portaria') {
        return isPortariaUser || hasPermission(userOrRole, 'patio_checklist_portaria');
      }
      if (
        item.view === 'patio_checklist_logistica' ||
        item.view === 'patio_checklist_qualidade' ||
        item.view === 'patio_checklist_armazem' ||
        item.view === 'patio_checklist_balanca'
      ) {
        return hasPermission(userOrRole, item.view);
      }
      if (item.view === 'patio_logistica') {
        const hasOtherChecklists =
          hasPermission(userOrRole, 'patio_checklist_logistica') ||
          hasPermission(userOrRole, 'patio_checklist_qualidade') ||
          hasPermission(userOrRole, 'patio_checklist_armazem') ||
          hasPermission(userOrRole, 'patio_checklist_balanca');
        const hasExplicitPatioLogistica =
          typeof userOrRole === 'object' &&
          Array.isArray((userOrRole as any)?.allowedModules) &&
          (userOrRole as any).allowedModules.includes('patio_logistica');
        if (
          isPortariaUser &&
          !hasOtherChecklists &&
          !hasExplicitPatioLogistica &&
          !hasPermission(userOrRole, 'controle_lotes') &&
          !hasPermission(userOrRole, 'calculadora_paletizacao')
        ) {
          return false;
        }
      }
      return showRestrictedItems || !isRestrictedMenuItem(item);
    },
    [showRestrictedItems, isRestrictedMenuItem, itensEmRevisao, isPortariaUser, userOrRole, isAdminUser, normalizedModuleSearch]
  );

  const handleRestrictedNavigation = React.useCallback((item: MenuItemConfig) => {
    // Exibe banner interativo central para solicitação direta de liberação sem duplicar notificação toast
    setAccessDeniedItem(item);
  }, []);

  const handleMenuNavigation = React.useCallback((item: MenuItemConfig, e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (isRestrictedMenuItem(item)) {
      handleRestrictedNavigation(item);
      return;
    }
    if (item.view.startsWith('patio_checklist_')) {
      try {
        sessionStorage.setItem('capri_target_checklist_acesso', item.view.replace('patio_checklist_', ''));
      } catch (_) { }
    }
    setView(item.view);
  }, [handleRestrictedNavigation, isRestrictedMenuItem, setView]);



  React.useEffect(() => {
    if (!accessDeniedItem) return;
    const timeoutId = window.setTimeout(() => setAccessDeniedItem(null), 8000);
    return () => window.clearTimeout(timeoutId);
  }, [accessDeniedItem]);

  // Lista ordenada dos itens atualmente visíveis na barra lateral.
  // Em modo F6 inclui itens restritos apenas para descoberta visual.
  const sidebarKeyboardItems = React.useMemo(() => {
    return MENU_ITEMS_CONFIG.filter(shouldDisplayMenuItem);
  }, [shouldDisplayMenuItem]);

  // Índice do item com foco visual via teclado (inicia null para não circular nenhum item inadvertidamente)
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);

  // Limpa destaque de teclado sempre que a view mudar
  React.useEffect(() => {
    setHighlightedIndex(null);
  }, [view]);

  // Limpa destaque de teclado quando o usuário clica com o mouse
  React.useEffect(() => {
    const handleMouseDown = () => {
      setHighlightedIndex(null);
    };
    window.addEventListener('mousedown', handleMouseDown);
    return () => window.removeEventListener('mousedown', handleMouseDown);
  }, []);

  // Listener de keydown para setas (ativo quando a barra lateral possui foco ou via Alt+Setas)
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Apenas intercepta se o foco estiver na sidebar ou se Alt+Setas for utilizado
      const isSidebarFocused = containerRef.current && (
        containerRef.current.contains(document.activeElement) ||
        document.activeElement === containerRef.current
      );
      const isAltNav = e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp');

      if (!isSidebarFocused && !isAltNav) {
        return;
      }

      // Ignora caso o foco esteja em campo editável ou input de formulário
      const target = e.target as HTMLElement | null;
      if (target) {
        const tagName = target.tagName?.toUpperCase();
        if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT' || target.isContentEditable) {
          return;
        }
      }

      // Ignora caso haja modal ou diálogo aberto
      if (
        document.querySelector('[role="dialog"]') ||
        document.querySelector('.z-\\[99999\\]') ||
        document.querySelector('.z-\\[9999\\]') ||
        document.querySelector('.z-50')
      ) {
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex(prev => {
          if (prev === null) {
            const curIdx = sidebarKeyboardItems.findIndex(item => item.view === view);
            return curIdx >= 0 ? (curIdx + 1) % sidebarKeyboardItems.length : 0;
          }
          return (prev + 1) % sidebarKeyboardItems.length;
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex(prev => {
          if (prev === null) {
            const curIdx = sidebarKeyboardItems.findIndex(item => item.view === view);
            return curIdx >= 0 ? (curIdx - 1 + sidebarKeyboardItems.length) % sidebarKeyboardItems.length : sidebarKeyboardItems.length - 1;
          }
          return (prev - 1 + sidebarKeyboardItems.length) % sidebarKeyboardItems.length;
        });
      } else if (e.key === 'Enter' && highlightedIndex !== null) {
        const selected = sidebarKeyboardItems[highlightedIndex];
        if (selected) {
          e.preventDefault();
          if (isRestrictedMenuItem(selected)) {
            handleRestrictedNavigation(selected);
          } else {
            setView(selected.view);
          }
          setHighlightedIndex(null);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sidebarKeyboardItems, highlightedIndex, setView, view, isRestrictedMenuItem, handleRestrictedNavigation]);

  // Garante que o item com destaque visual permaneça visível no scroll da sidebar
  React.useEffect(() => {
    if (highlightedIndex !== null && sidebarKeyboardItems[highlightedIndex]) {
      const activeViewKey = sidebarKeyboardItems[highlightedIndex].view;
      const el = document.querySelector(`[data-sidebar-view="${activeViewKey}"]`);
      if (el) {
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }, [highlightedIndex, sidebarKeyboardItems]);

  const isViewHighlighted = (targetView: View) => {
    if (highlightedIndex === null) return false;
    return sidebarKeyboardItems[highlightedIndex]?.view === targetView;
  };

  return (
    <div ref={containerRef} className="flex flex-col h-full bg-white dark:bg-slate-900 min-h-0 overflow-hidden">
      <div className="px-2.5 pt-2.5 pb-1.5 border-b border-slate-200/70 dark:border-slate-800/80 shrink-0">
        <div className="relative flex items-center">
          <Search size={14} className="absolute left-2.5 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={moduleSearchQuery}
            onChange={(e) => setModuleSearchQuery(e.target.value)}
            placeholder="Filtrar módulo..."
            aria-label="Filtrar módulo no menu lateral"
            className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500/60 transition"
          />
          {moduleSearchQuery && (
            <button
              type="button"
              onClick={() => setModuleSearchQuery('')}
              aria-label="Limpar busca de módulos"
              className="absolute right-1.5 p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition cursor-pointer"
            >
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      <nav
        className="flex-1 min-h-0 p-2 space-y-1 sidebar-scroll overflow-y-auto overscroll-contain"
        style={{ overscrollBehavior: 'contain' }}
      >
        {normalizedModuleSearch.length > 0 &&
          !MENU_ITEMS_CONFIG.some(item => shouldDisplayMenuItem(item)) && (
            <div className="p-4 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 space-y-2">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Nenhum módulo encontrado para "{moduleSearchQuery}".
              </p>
              <button
                type="button"
                onClick={() => setModuleSearchQuery('')}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 transition cursor-pointer"
              >
                Limpar busca
              </button>
            </div>
          )}
        {/* SEÇÃO FAVORITOS (Fixada no topo - atalho permanente) */}
        <AccordionGroup
          title="Favoritos"
          accentColor="amber"
          icon={<Bookmark size={15} className="fill-amber-400 text-amber-500" />}
          isOpen={isGroupOpen('favoritos')}
          onToggle={() => toggleGroup('favoritos')}
          hasActiveChild={favoriteItems.some(item => item.view === view)}
          badge={
            favoriteItems.length > 0 ? (
              <span className="inline-flex items-center gap-1 text-[9px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-200/60 dark:bg-amber-900/50 px-2 py-0.5 rounded-full border border-amber-400/40 dark:border-amber-600/40">
                <Bookmark size={10} className="fill-amber-500 text-amber-500" />
                {favoriteItems.length}
              </span>
            ) : null
          }
        >
          {favoriteItems.length > 0 ? (
            favoriteItems.map((item, index) => (
              <NavItem
                key={`fav-${item.view}`}
                icon={item.icon}
                label={item.label}
                isActive={view === item.view}
                isHighlighted={isViewHighlighted(item.view)}
                viewKey={item.view}
                alertBadge={item.view === 'ordens_servico' ? osAlertBadge : item.view === 'nc_ac2' ? ncAlertBadge : undefined}
                isFavorite={true}
                onToggleFavorite={(e) => toggleFavorite(item.view, e)}
                onMoveUp={(e) => moveFavoriteUp(item.view, e)}
                onMoveDown={(e) => moveFavoriteDown(item.view, e)}
                canMoveUp={index > 0}
                canMoveDown={index < favoriteItems.length - 1}
                canReview={isWilian}
                onMoveToReview={(e) => handleMoveToReview(item, 'Favoritos', e)}
                onClick={(e) => {
                  e.preventDefault();
                  setView(item.view);
                }}
              />
            ))
          ) : (
            <div className="py-2.5 px-3 text-[11px] text-slate-400 dark:text-slate-500 italic text-center rounded-lg bg-slate-100/50 dark:bg-slate-800/40">
              Nenhum favorito selecionado.
            </div>
          )}
        </AccordionGroup>

        {/* SEÇÃO EXCLUSIVA: REVISÃO (Disponível unicamente para Wilianjcr) */}
        {isWilian && (
          <AccordionGroup
            title="Revisão"
            accentColor="orange"
            icon={<Wrench size={15} className="text-amber-500 dark:text-amber-400" />}
            isOpen={isGroupOpen('revisao') || view === 'em_revisao'}
            onToggle={() => toggleGroup('revisao')}
            hasActiveChild={view === 'em_revisao' || itensEmRevisao.some(item => item.viewKey === view)}
            badge={
              <span className={`inline-flex items-center gap-1 text-[9px] font-semibold px-2 py-0.5 rounded-full border ${itensEmRevisao.length > 0
                ? 'text-amber-800 dark:text-amber-200 bg-amber-200/70 dark:bg-amber-900/60 border-amber-400/50 animate-pulse'
                : 'text-slate-500 dark:text-slate-400 bg-slate-200/60 dark:bg-slate-800/60 border-slate-300 dark:border-slate-700'
                }`}>
                <Wrench size={10} />
                {itensEmRevisao.length}
              </span>
            }
          >
            {/* Botão de Acesso Direto à Central de Revisão */}
            <div className="mb-1.5 pb-1.5 border-b border-slate-200 dark:border-slate-800/80">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setView('em_revisao');
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[11px] font-bold tracking-wider uppercase transition-all shadow-xs ${view === 'em_revisao'
                  ? 'bg-amber-500 text-slate-950 font-bold shadow-amber-500/25 ring-2 ring-amber-400/40'
                  : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                  }`}
              >
                <span className="flex items-center gap-2">
                  <Wrench size={14} className={view === 'em_revisao' ? 'text-slate-950' : 'text-amber-600 dark:text-amber-400'} />
                  Painel Em Revisão
                </span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${view === 'em_revisao' ? 'bg-slate-950 text-amber-400' : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                  }`}>
                  {itensEmRevisao.length}
                </span>
              </button>
            </div>

            {itensEmRevisao.length > 0 ? (
              itensEmRevisao.map((revItem) => {
                const itemCfg = itemMap.get(revItem.viewKey);
                const icon = itemCfg?.icon || <Layers size={18} />;
                const theme = getRevisorVisualTheme(revItem.responsavel || revItem.enviadoPor);
                return (
                  <NavItem
                    key={`rev-${revItem.id}`}
                    icon={icon}
                    reviewWatermark={
                      <span
                        title={`Em revisão por ${theme.nome}`}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-black border shadow-xs tracking-tight select-none ${theme.badgeBg} ${theme.badgeText} ${theme.badgeBorder}`}
                      >
                        {theme.iniciais}
                      </span>
                    }
                    label={revItem.label}
                    isActive={view === revItem.viewKey}
                    isHighlighted={isViewHighlighted(revItem.viewKey)}
                    viewKey={revItem.viewKey}
                    onClick={(e) => {
                      e.preventDefault();
                      setView(revItem.viewKey);
                    }}
                    onRestoreFromReview={async (e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (window.confirm(`Deseja concluir a revisão e devolver o item "${revItem.label}" para a sua área original (${revItem.origem})?`)) {
                        const updated = await restaurarDaRevisao(revItem.id, userEmail || username || 'Pedro Silvério');
                        setItensEmRevisao(updated);
                      }
                    }}
                  />
                );
              })
            ) : (
              <div className="py-2.5 px-3 text-[11px] text-slate-400 dark:text-slate-500 italic text-center rounded-lg bg-slate-100/50 dark:bg-slate-800/40">
                Nenhum item em revisão no momento.
              </div>
            )}
          </AccordionGroup>
        )}

        <AccordionGroup
          title="Gestão"
          accentColor="indigo"
          icon={<Briefcase size={15} />}
          isOpen={isGroupOpen('gestao')}
          onToggle={() => toggleGroup('gestao')}
          hasActiveChild={MENU_ITEMS_CONFIG.some(i => i.group === 'gestao' && i.view === view)}
        >
          {MENU_ITEMS_CONFIG.filter(i => i.group === 'gestao' && shouldDisplayMenuItem(i)).map(item => (
            <NavItem
              key={item.view}
              icon={item.icon}
              label={item.label}
              isActive={view === item.view}
              isHighlighted={isViewHighlighted(item.view)}
              viewKey={item.view}
              isRestricted={isRestrictedMenuItem(item)}
              isRequested={requestedModuleKeys.includes(item.view)}
              isFavorite={!isRestrictedMenuItem(item) && favorites.includes(item.view)}
              onToggleFavorite={isRestrictedMenuItem(item) ? undefined : (e) => toggleFavorite(item.view, e)}
              canReview={!isRestrictedMenuItem(item) && isWilian}
              onMoveToReview={isRestrictedMenuItem(item) ? undefined : (e) => handleMoveToReview(item, 'Gestão', e)}
              onClick={(e) => handleMenuNavigation(item, e)}
            />
          ))}
        </AccordionGroup>

        <AccordionGroup
          title="Operações Armazém"
          accentColor="emerald"
          icon={<Warehouse size={15} />}
          isOpen={isGroupOpen('operacoes_armazem')}
          onToggle={() => toggleGroup('operacoes_armazem')}
          hasActiveChild={MENU_ITEMS_CONFIG.some(i => i.group === 'operacoes_armazem' && i.view === view)}
        >
          {MENU_ITEMS_CONFIG.filter(i => i.group === 'operacoes_armazem' && shouldDisplayMenuItem(i)).map(item => (
            <NavItem
              key={item.view}
              icon={item.icon}
              label={item.label}
              isActive={view === item.view}
              isHighlighted={isViewHighlighted(item.view)}
              viewKey={item.view}
              isRestricted={isRestrictedMenuItem(item)}
              isRequested={requestedModuleKeys.includes(item.view)}
              isFavorite={!isRestrictedMenuItem(item) && favorites.includes(item.view)}
              onToggleFavorite={isRestrictedMenuItem(item) ? undefined : (e) => toggleFavorite(item.view, e)}
              canReview={!isRestrictedMenuItem(item) && isWilian}
              onMoveToReview={isRestrictedMenuItem(item) ? undefined : (e) => handleMoveToReview(item, 'Operações Armazém', e)}
              onClick={(e) => handleMenuNavigation(item, e)}
            />
          ))}
        </AccordionGroup>

        <AccordionGroup
          title="Operações Classificação"
          accentColor="orange"
          icon={<SlidersHorizontal size={15} />}
          isOpen={isGroupOpen('operacoes_classificacao')}
          onToggle={() => toggleGroup('operacoes_classificacao')}
          hasActiveChild={MENU_ITEMS_CONFIG.some(i => i.group === 'operacoes_classificacao' && i.view === view)}
        >
          {MENU_ITEMS_CONFIG.filter(i => i.group === 'operacoes_classificacao' && shouldDisplayMenuItem(i)).map(item => (
            <NavItem
              key={item.view}
              icon={item.icon}
              label={item.label}
              isActive={view === item.view}
              isHighlighted={isViewHighlighted(item.view)}
              viewKey={item.view}
              isRestricted={isRestrictedMenuItem(item)}
              isRequested={requestedModuleKeys.includes(item.view)}
              isFavorite={!isRestrictedMenuItem(item) && favorites.includes(item.view)}
              onToggleFavorite={isRestrictedMenuItem(item) ? undefined : (e) => toggleFavorite(item.view, e)}
              canReview={!isRestrictedMenuItem(item) && isWilian}
              onMoveToReview={isRestrictedMenuItem(item) ? undefined : (e) => handleMoveToReview(item, 'Operações Classificação', e)}
              onClick={(e) => handleMenuNavigation(item, e)}
            />
          ))}
        </AccordionGroup>

        <AccordionGroup
          title="Operações Balança"
          accentColor="sky"
          icon={<Scale size={15} />}
          isOpen={isGroupOpen('operacoes_balanca')}
          onToggle={() => toggleGroup('operacoes_balanca')}
          hasActiveChild={MENU_ITEMS_CONFIG.some(i => i.group === 'operacoes_balanca' && i.view === view)}
        >
          {MENU_ITEMS_CONFIG.filter(i => i.group === 'operacoes_balanca' && shouldDisplayMenuItem(i)).map(item => (
            <NavItem
              key={item.view}
              icon={item.icon}
              label={item.label}
              isActive={view === item.view}
              isHighlighted={isViewHighlighted(item.view)}
              viewKey={item.view}
              isRestricted={isRestrictedMenuItem(item)}
              isRequested={requestedModuleKeys.includes(item.view)}
              isFavorite={!isRestrictedMenuItem(item) && favorites.includes(item.view)}
              onToggleFavorite={isRestrictedMenuItem(item) ? undefined : (e) => toggleFavorite(item.view, e)}
              canReview={!isRestrictedMenuItem(item) && isWilian}
              onMoveToReview={isRestrictedMenuItem(item) ? undefined : (e) => handleMoveToReview(item, 'Operações Balança', e)}
              onClick={(e) => handleMenuNavigation(item, e)}
            />
          ))}
        </AccordionGroup>

        <AccordionGroup
          title="Operações Manutenção"
          accentColor="teal"
          icon={<Wrench size={15} />}
          isOpen={isGroupOpen('manutencao')}
          onToggle={() => toggleGroup('manutencao')}
          hasActiveChild={MENU_ITEMS_CONFIG.some(i => i.group === 'manutencao' && i.view === view)}
        >
          {MENU_ITEMS_CONFIG.filter(i => i.group === 'manutencao' && shouldDisplayMenuItem(i)).map(item => (
            <NavItem
              key={item.view}
              icon={item.icon}
              label={item.label}
              isActive={view === item.view}
              isHighlighted={isViewHighlighted(item.view)}
              viewKey={item.view}
              alertBadge={item.view === 'ordens_servico' ? osAlertBadge : item.view === 'nc_ac2' ? ncAlertBadge : undefined}
              isRestricted={isRestrictedMenuItem(item)}
              isRequested={requestedModuleKeys.includes(item.view)}
              isFavorite={!isRestrictedMenuItem(item) && favorites.includes(item.view)}
              onToggleFavorite={isRestrictedMenuItem(item) ? undefined : (e) => toggleFavorite(item.view, e)}
              canReview={!isRestrictedMenuItem(item) && isWilian}
              onMoveToReview={isRestrictedMenuItem(item) ? undefined : (e) => handleMoveToReview(item, 'Operações Manutenção', e)}
              onClick={(e) => handleMenuNavigation(item, e)}
            />
          ))}
        </AccordionGroup>

        <AccordionGroup
          title="Administração"
          accentColor="rose"
          icon={<Shield size={15} />}
          isOpen={isGroupOpen('admin')}
          onToggle={() => toggleGroup('admin')}
          hasActiveChild={MENU_ITEMS_CONFIG.some(i => i.group === 'admin' && i.view === view)}
        >
          {MENU_ITEMS_CONFIG.filter(i => i.group === 'admin' && shouldDisplayMenuItem(i)).map(item => (
            <NavItem
              key={item.view}
              icon={item.icon}
              label={item.label}
              isActive={view === item.view}
              isHighlighted={isViewHighlighted(item.view)}
              viewKey={item.view}
              isRestricted={isRestrictedMenuItem(item)}
              isRequested={requestedModuleKeys.includes(item.view)}
              isFavorite={!isRestrictedMenuItem(item) && favorites.includes(item.view)}
              onToggleFavorite={isRestrictedMenuItem(item) ? undefined : (e) => toggleFavorite(item.view, e)}
              canReview={!isRestrictedMenuItem(item) && isWilian}
              onMoveToReview={isRestrictedMenuItem(item) ? undefined : (e) => handleMoveToReview(item, 'Administração', e)}
              onClick={(e) => handleMenuNavigation(item, e)}
            />
          ))}
        </AccordionGroup>
      </nav>

      {showRestrictedItems && (
        <div className="mx-2 mb-1 px-2.5 py-2 rounded-lg border border-amber-300/80 dark:border-amber-800/70 bg-amber-50/90 dark:bg-amber-950/25 text-amber-800 dark:text-amber-300 flex items-start gap-2">
          <Lock size={14} className="shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-wide">Abas restritas visíveis</p>
            <p className="text-[9px] leading-4 opacity-90">F6 para ocultar. A visualização não concede acesso.</p>
          </div>
        </div>
      )}

      {/* Rodapé da Sidebar: Controles de Fixação da Barra Lateral */}
      <div className="p-2 border-t border-slate-200/80 dark:border-slate-800 shrink-0 bg-slate-50/70 dark:bg-slate-900/70 flex flex-col gap-2">
        {/* Botão Manual de Sincronização Mobile/Desktop */}
        <button
          type="button"
          onClick={handleManualSync}
          disabled={isManualSyncing}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all bg-emerald-50 hover:bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-800/60 cursor-pointer disabled:opacity-50 min-h-[40px]"
          title="Sincronizar cadastros, registros e permissões agora"
        >
          <RotateCw size={13} className={isManualSyncing ? 'animate-spin text-emerald-600 dark:text-emerald-400' : 'text-emerald-600 dark:text-emerald-400'} />
          <span>{isManualSyncing ? 'Sincronizando...' : 'Sincronizar'}</span>
        </button>
        {/* Linha Principal: Identificador + Botão Fixar */}
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider pl-1">
            Barra Lateral
          </span>
          {onTogglePin && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onTogglePin();
              }}
              title={isPinned ? "Desafixar barra lateral" : "Fixar barra lateral no sistema"}
              aria-label={isPinned ? "Desafixar barra lateral" : "Fixar barra lateral no sistema"}
              className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer border ${isPinned
                ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-500 shadow-2xs'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-300 border-slate-200 dark:border-slate-700/80'
                }`}
            >
              <Pin
                size={12}
                className={`transition-transform duration-200 ${isPinned ? 'rotate-45 fill-white text-white' : 'text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400'
                  }`}
              />
              <span className="text-[10px] font-bold tracking-tight">
                {isPinned ? 'Fixada' : 'Fixar'}
              </span>
            </button>
          )}
        </div>
      </div>

      {accessDeniedItem && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed left-1/2 top-5 -translate-x-1/2 z-[10000] w-[min(92vw,480px)] pointer-events-auto"
          role="status"
          aria-live="polite"
        >
          <div className="rounded-2xl border border-amber-300 dark:border-amber-700/80 bg-white/98 dark:bg-slate-950/98 shadow-2xl backdrop-blur-md p-4 text-slate-800 dark:text-slate-100 flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                <ShieldAlert size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                    Acesso não permitido
                  </p>
                  <button
                    type="button"
                    onClick={() => setAccessDeniedItem(null)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                    title="Fechar aviso"
                  >
                    <X size={14} />
                  </button>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Você não tem acesso à aba <strong>{accessDeniedItem.label}</strong>. Solicite a liberação ao administrador diretamente por aqui.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800/80">
              <button
                type="button"
                onClick={() => setAccessDeniedItem(null)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Fechar
              </button>
              {requestedModuleKeys.includes(accessDeniedItem.view) || requestSuccessItem === accessDeniedItem.view ? (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                  <Check size={14} />
                  <span>Solicitação Enviada</span>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isSubmittingAccessRequest}
                  onClick={() => handleRequestAccessForDeniedItem(accessDeniedItem)}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 shadow-md shadow-amber-500/20 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <UserPlus size={14} />
                  <span>Solicitar Liberação</span>
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal para Escolha de Revisor ao Enviar para Revisão */}
      {revisaoModalTarget && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4 text-slate-800 dark:text-slate-100">
            <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-500 border border-amber-500/30">
                <Wrench size={22} />
              </div>
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                  Direcionar para Revisão
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Item: <strong className="text-slate-900 dark:text-white">{revisaoModalTarget.item.label}</strong>
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Origem do Módulo
                </label>
                <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-medium">
                  {revisaoModalTarget.groupName}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Selecione o Colaborador Responsável:
                </label>
                <select
                  value={selectedRevisor}
                  onChange={(e) => setSelectedRevisor(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer text-slate-800 dark:text-slate-200"
                >
                  {revisoresList.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-400 mt-1">
                  O item receberá a identidade visual e etiqueta personalizada deste colaborador.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setRevisaoModalTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white bg-slate-800 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmMoveToReview}
                className="px-5 py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20 transition cursor-pointer"
              >
                Confirmar Envio
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default Sidebar;

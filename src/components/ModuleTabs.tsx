import React from 'react';

export interface TabItem {
  id: string;
  label: string;
  icon?: React.ComponentType<{ size?: number; className?: string }> | React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
  highlightPulse?: boolean;
  pulseTone?: 'amber' | 'emerald' | 'teal';
  href?: string;
}

export interface ModuleTabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (tabId: string) => void;
  themeColor?: 'amber' | 'emerald' | 'blue' | 'indigo' | 'violet' | 'teal' | 'rose' | 'orange' | 'cyan' | 'slate';
  extraActions?: React.ReactNode;
  className?: string;
  paramName?: string;
  size?: 'md' | 'lg';
}

const themeActiveClasses: Record<string, string> = {
  amber: 'bg-amber-500 text-slate-950 font-bold shadow-sm ring-1 ring-amber-400/50',
  emerald: 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950 font-bold shadow-sm ring-1 ring-emerald-400/50',
  blue: 'bg-blue-600 text-white shadow-sm shadow-blue-950/40 font-medium',
  indigo: 'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-slate-950 font-bold shadow-sm ring-1 ring-indigo-400/50',
  violet: 'bg-violet-600 text-white dark:bg-violet-500 dark:text-slate-950 font-bold shadow-sm ring-1 ring-violet-400/50',
  teal: 'bg-teal-500 text-slate-950 font-bold shadow-md shadow-teal-950/40 ring-1 ring-teal-400/50',
  rose: 'bg-rose-600 text-white dark:bg-rose-500 dark:text-slate-950 font-bold shadow-sm ring-1 ring-rose-400/50',
  orange: 'bg-orange-600 text-white dark:bg-orange-500 dark:text-slate-950 font-bold shadow-sm ring-1 ring-orange-400/50',
  cyan: 'bg-cyan-600 text-white dark:bg-cyan-500 dark:text-slate-950 font-bold shadow-sm ring-1 ring-cyan-400/50',
  slate: 'bg-slate-900 text-white dark:bg-slate-800 dark:text-amber-400 dark:border dark:border-amber-500/40 font-bold shadow-sm ring-1 ring-slate-400/50 dark:ring-amber-500/30',
};

const themeBadgeActiveClasses: Record<string, string> = {
  amber: 'bg-black/20 text-slate-950',
  emerald: 'bg-white/20 dark:bg-black/20 text-white dark:text-slate-950',
  blue: 'bg-white/20 text-white',
  indigo: 'bg-white/20 dark:bg-black/20 text-white dark:text-slate-950',
  violet: 'bg-white/20 dark:bg-black/20 text-white dark:text-slate-950',
  teal: 'bg-white/20 dark:bg-black/20 text-white dark:text-slate-950',
  rose: 'bg-white/20 dark:bg-black/20 text-white dark:text-slate-950',
  orange: 'bg-white/20 dark:bg-black/20 text-white dark:text-slate-950',
  cyan: 'bg-white/20 dark:bg-black/20 text-white dark:text-slate-950',
  slate: 'bg-white/20 text-white dark:bg-amber-500/20 dark:text-amber-400',
};

/**
 * Utilitário global para resetar a rolagem da tela para o topo
 * ao trocar de abas ou navegar em módulos.
 */
export const resetModuleScroll = () => {
  try {
    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.scrollTop = 0;
      if (typeof mainEl.scrollTo === 'function') {
        mainEl.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      }
    }
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    window.dispatchEvent(new CustomEvent('talos_reset_scroll'));
  } catch (_) {}
};

/**
 * Constrói uma URL/hash estável para a subaba, permitindo deep link e abertura nativa em nova aba.
 * Exemplo: '#/nc_ac2?tab=cadastros'
 */
export function buildTabHref(tabId: string, customHref?: string, paramName: string = 'tab'): string {
  if (customHref) return customHref;
  if (typeof window === 'undefined') return `#?${paramName}=${encodeURIComponent(tabId)}`;

  const rawHash = window.location.hash || '#/';
  const [pathPart, queryPart = ''] = rawHash.split('?');
  const params = new URLSearchParams(queryPart);
  params.set(paramName, tabId);
  // Remove referências a registros individuais ao alternar abas de módulo para evitar retenção de deep link
  params.delete('ncId');
  params.delete('id');
  params.delete('registroId');
  const qs = params.toString();
  return qs ? `${pathPart}?${qs}` : pathPart;
}

/**
 * Recupera a aba inicial a partir da URL (searchParams/hash), com fallback seguro.
 */
export function getInitialTabFromUrl<T extends string>(fallback: T, paramName: string = 'tab', allowedTabs?: readonly T[]): T {
  try {
    if (typeof window === 'undefined') return fallback;
    const rawHash = window.location.hash || '';
    const searchPart = rawHash.includes('?') ? rawHash.split('?')[1] : window.location.search;
    const params = new URLSearchParams(searchPart);
    const fromUrl = params.get(paramName);
    if (fromUrl) {
      if (!allowedTabs || (allowedTabs as readonly string[]).includes(fromUrl)) {
        return fromUrl as T;
      }
    }
  } catch (_) {}
  return fallback;
}

export const ModuleTabs: React.FC<ModuleTabsProps> = ({
  tabs,
  activeTab,
  onChange,
  themeColor = 'indigo',
  extraActions,
  className = '',
  paramName = 'tab',
  size = 'md'
}) => {
  const activeClass = themeActiveClasses[themeColor] || themeActiveClasses.indigo;
  const activeBadgeClass = themeBadgeActiveClasses[themeColor] || themeBadgeActiveClasses.indigo;

  // Suporte a Clique, Segurar e Arrastar com Mouse (Drag-to-scroll)
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const [startX, setStartX] = React.useState(0);
  const [scrollLeft, setScrollLeft] = React.useState(0);
  const hasDraggedRef = React.useRef(false);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!scrollRef.current) return;
    setIsDragging(true);
    hasDraggedRef.current = false;
    setStartX(e.pageX - scrollRef.current.offsetLeft);
    setScrollLeft(scrollRef.current.scrollLeft);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !scrollRef.current) return;
    e.preventDefault();
    const x = e.pageX - scrollRef.current.offsetLeft;
    const walk = (x - startX) * 1.5;
    if (Math.abs(x - startX) > 4) {
      hasDraggedRef.current = true;
    }
    scrollRef.current.scrollLeft = scrollLeft - walk;
  };

  const handleMouseUpOrLeave = () => {
    setIsDragging(false);
  };

  const handleTabClick = (e: React.MouseEvent<HTMLAnchorElement>, tab: TabItem) => {
    // Permite que o navegador execute nativamente:
    // - Clique com botão do meio (e.button === 1)
    // - Ctrl+Clique ou Cmd+Clique
    // - Shift+Clique ou Alt+Clique
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button === 1) {
      return;
    }

    if (tab.disabled || hasDraggedRef.current) {
      e.preventDefault();
      hasDraggedRef.current = false;
      return;
    }

    // Clique esquerdo normal (e.button === 0): navegação client-side SPA rápida sem reload
    e.preventDefault();
    e.currentTarget.blur();
    onChange(tab.id);
    resetModuleScroll();

    // Sincroniza a URL do navegador preservando o hash e permitindo deep link
    try {
      const targetHref = tab.href || buildTabHref(tab.id, undefined, paramName);
      if (targetHref && window.location.hash !== targetHref.replace(/^#/, '')) {
        window.history.replaceState(null, '', targetHref.startsWith('#') ? targetHref : `#${targetHref}`);
      }
    } catch (_) {}

    window.dispatchEvent(new CustomEvent('talos_navigation_change', { detail: { type: 'module_tab', tabId: tab.id } }));
  };

  const renderIcon = (icon: TabItem['icon']) => {
    if (!icon) return null;
    if (React.isValidElement(icon)) {
      return icon;
    }
    const IconComponent = icon as React.ComponentType<{ size?: number; className?: string }>;
    return <IconComponent size={size === 'lg' ? 18 : 15} />;
  };

  return (
    <div className={`bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 ${size === 'lg' ? 'p-2' : 'p-2 sm:p-2.5'} shadow-sm print:hidden w-full ${className}`}>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
        {/* Scrollable Tab List with Mouse Drag-to-Scroll and Horizontal Keyboard Navigation */}
        <div 
          ref={scrollRef}
          role="tablist"
          aria-label="Navegação de abas"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUpOrLeave}
          onMouseLeave={handleMouseUpOrLeave}
          className={`flex items-center ${size === 'lg' ? 'gap-2.5' : 'gap-1.5 sm:gap-2'} overflow-x-auto tabs-scroll pb-1 pt-0.5 px-0.5 max-w-full outline-none focus:outline-none rounded-xl`}
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            const isSugestoes = tab.id === 'sugestoes' || tab.label.trim().toLowerCase() === 'sugestões' || tab.label.trim().toLowerCase() === 'sugestoes';
            const isEmeraldPulse = tab.pulseTone === 'emerald' && Boolean(tab.highlightPulse);
            const isEmeraldActive = tab.pulseTone === 'emerald' && isActive;
            const isTealPulse = tab.pulseTone === 'teal' && Boolean(tab.highlightPulse);
            const isTealActive = tab.pulseTone === 'teal' && isActive;
            const isAuditQueuePending = !isEmeraldPulse && !isTealPulse && (Boolean(tab.highlightPulse) || (
              (tab.id === 'approvals' || tab.label.trim().toLowerCase() === 'fila de auditoria') &&
              typeof tab.badge === 'number' &&
              tab.badge > 0
            ));
            const pulseClass = isSugestoes
              ? (isActive ? 'btn-sugestoes-pulse-active' : 'btn-sugestoes-pulse')
              : isAuditQueuePending
              ? (isActive ? 'btn-audit-queue-pulse-active' : 'btn-audit-queue-pulse')
              : '';

            const tabHref = tab.disabled ? undefined : (tab.href || buildTabHref(tab.id, undefined, paramName));

            const sizeClasses = size === 'lg'
              ? 'h-11 px-5 rounded-xl text-sm font-semibold gap-2.5'
              : 'h-8 sm:h-8.5 px-2.5 sm:px-3 lg:px-3.5 rounded-xl text-xs sm:text-xs xl:text-sm font-medium gap-1.5 sm:gap-2';

            const inactiveDefaultClasses = size === 'lg'
              ? 'bg-slate-100 dark:bg-slate-900/80 border-slate-300/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white shadow-xs'
              : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200/90 dark:border-slate-700/80 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/90 hover:text-slate-900 dark:hover:text-slate-100 shadow-xs';

            return (
              <a
                key={tab.id}
                href={tabHref}
                role="tab"
                tabIndex={tab.disabled ? -1 : 0}
                aria-selected={isActive}
                aria-disabled={tab.disabled}
                onClick={(e) => handleTabClick(e, tab)}
                className={`${sizeClasses} transition-all duration-200 flex items-center whitespace-nowrap shrink-0 select-none border outline-none focus:outline-none no-underline ${
                  isEmeraldActive
                    ? 'bg-emerald-600 text-white border-emerald-400/50 shadow-md shadow-emerald-950/50 font-bold'
                    : isEmeraldPulse
                    ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200 hover:bg-emerald-500/15 hover:text-emerald-800 dark:hover:text-emerald-100 shadow-[0_0_12px_rgba(16,185,129,0.22)] animate-pulse [animation-duration:3s]'
                    : isTealActive
                    ? 'bg-teal-500 text-slate-950 font-bold shadow-md shadow-teal-950/40 border-transparent'
                    : isTealPulse
                    ? 'border-teal-400/60 bg-teal-500/10 text-teal-700 dark:text-teal-200 shadow-[0_0_14px_rgba(20,184,166,0.28)] animate-pulse hover:animate-none hover:bg-teal-500/20 hover:text-teal-900 dark:hover:text-white'
                    : isActive
                    ? `${activeClass} border-transparent`
                    : inactiveDefaultClasses
                } ${pulseClass} ${tab.disabled ? 'opacity-40 cursor-not-allowed pointer-events-none' : 'cursor-pointer'}`}
              >
                {tab.icon && (
                  <span className={`shrink-0 flex items-center justify-center ${
                    isAuditQueuePending && !isActive
                      ? 'text-amber-500 dark:text-amber-400'
                      : isEmeraldPulse && !isActive
                      ? 'text-emerald-600 dark:text-emerald-300'
                      : isTealPulse && !isActive
                      ? 'text-teal-600 dark:text-teal-300'
                      : ''
                  }`}>
                    {renderIcon(tab.icon)}
                  </span>
                )}
                {(isEmeraldPulse || isTealPulse) && !isActive && (
                  <span className={`relative flex shrink-0 ${isTealPulse ? 'h-2 w-2' : 'h-1.5 w-1.5'}`} aria-hidden="true">
                    <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isTealPulse ? 'bg-teal-400' : 'bg-emerald-400'}`} />
                    <span className={`relative inline-flex rounded-full ${isTealPulse ? 'h-2 w-2 bg-teal-400' : 'h-1.5 w-1.5 bg-emerald-400'}`} />
                  </span>
                )}
                <span>{tab.label}</span>
                {typeof tab.badge !== 'undefined' && tab.badge !== null && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black transition-colors ${
                      isAuditQueuePending && !isActive
                        ? 'badge-audit-queue-pulse'
                        : isEmeraldActive
                        ? 'bg-white/20 text-white'
                        : isEmeraldPulse && !isActive
                        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-400/40'
                        : isActive
                        ? activeBadgeClass
                        : 'bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </a>
            );
          })}
        </div>

        {/* Optional Action Controls Area with clear separator */}
        {extraActions && (
          <div className="flex items-center gap-2 shrink-0 pt-2 lg:pt-0 lg:pl-3 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800">
            {extraActions}
          </div>
        )}
      </div>
    </div>
  );
};

// Aliases for full backward compatibility
export const ModuleTabNav = ModuleTabs;
export default ModuleTabs;

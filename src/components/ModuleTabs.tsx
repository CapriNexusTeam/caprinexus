import React from 'react';

export interface TabItem {
  id: string;
  label: string;
  icon?: React.ComponentType<{ size?: number; className?: string }> | React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
}

export interface ModuleTabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (tabId: string) => void;
  themeColor?: 'amber' | 'emerald' | 'blue' | 'indigo' | 'violet' | 'teal' | 'rose' | 'orange' | 'cyan' | 'slate';
  extraActions?: React.ReactNode;
  className?: string;
}

const themeActiveClasses: Record<string, string> = {
  amber: 'bg-amber-500 text-slate-950 font-black shadow-sm ring-1 ring-amber-400/50',
  emerald: 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950 font-black shadow-sm ring-1 ring-emerald-400/50',
  blue: 'bg-blue-600 text-white dark:bg-blue-500 dark:text-slate-950 font-black shadow-sm ring-1 ring-blue-400/50',
  indigo: 'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-slate-950 font-black shadow-sm ring-1 ring-indigo-400/50',
  violet: 'bg-violet-600 text-white dark:bg-violet-500 dark:text-slate-950 font-black shadow-sm ring-1 ring-violet-400/50',
  teal: 'bg-teal-600 text-white dark:bg-teal-500 dark:text-slate-950 font-black shadow-sm ring-1 ring-teal-400/50',
  rose: 'bg-rose-600 text-white dark:bg-rose-500 dark:text-slate-950 font-black shadow-sm ring-1 ring-rose-400/50',
  orange: 'bg-orange-600 text-white dark:bg-orange-500 dark:text-slate-950 font-black shadow-sm ring-1 ring-orange-400/50',
  cyan: 'bg-cyan-600 text-white dark:bg-cyan-500 dark:text-slate-950 font-black shadow-sm ring-1 ring-cyan-400/50',
  slate: 'bg-slate-900 text-white dark:bg-slate-800 dark:text-amber-400 dark:border dark:border-amber-500/40 font-black shadow-sm ring-1 ring-slate-400/50 dark:ring-amber-500/30',
};

const themeBadgeActiveClasses: Record<string, string> = {
  amber: 'bg-black/20 text-slate-950',
  emerald: 'bg-white/20 dark:bg-black/20 text-white dark:text-slate-950',
  blue: 'bg-white/20 dark:bg-black/20 text-white dark:text-slate-950',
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

export const ModuleTabs: React.FC<ModuleTabsProps> = ({
  tabs,
  activeTab,
  onChange,
  themeColor = 'indigo',
  extraActions,
  className = '',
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

  const handleTabClick = (tabId: string, disabled?: boolean) => {
    if (disabled || hasDraggedRef.current) {
      hasDraggedRef.current = false;
      return;
    }
    onChange(tabId);
    resetModuleScroll();
    window.dispatchEvent(new CustomEvent('talos_navigation_change', { detail: { type: 'module_tab', tabId } }));
  };

  const renderIcon = (icon: TabItem['icon']) => {
    if (!icon) return null;
    if (React.isValidElement(icon)) {
      return icon;
    }
    const IconComponent = icon as React.ComponentType<{ size?: number; className?: string }>;
    return <IconComponent size={15} />;
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const enabledTabs = tabs.filter(t => !t.disabled);
      const currentIdx = enabledTabs.findIndex(t => t.id === activeTab);
      const nextIdx = currentIdx < enabledTabs.length - 1 ? currentIdx + 1 : 0;
      if (enabledTabs[nextIdx]) {
        onChange(enabledTabs[nextIdx].id);
        resetModuleScroll();
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const enabledTabs = tabs.filter(t => !t.disabled);
      const currentIdx = enabledTabs.findIndex(t => t.id === activeTab);
      const prevIdx = currentIdx > 0 ? currentIdx - 1 : enabledTabs.length - 1;
      if (enabledTabs[prevIdx]) {
        onChange(enabledTabs[prevIdx].id);
        resetModuleScroll();
      }
    }
  };

  return (
    <div className={`bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-2 sm:p-2.5 shadow-sm print:hidden w-full ${className}`}>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
        {/* Scrollable Tab List with Mouse Drag-to-Scroll and Horizontal Keyboard Navigation */}
        <div 
          ref={scrollRef}
          role="tablist"
          aria-label="Navegação de abas"
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUpOrLeave}
          onMouseLeave={handleMouseUpOrLeave}
          className={`flex items-center gap-2 sm:gap-2.5 overflow-x-auto tabs-scroll pb-1.5 pt-0.5 px-0.5 max-w-full focus:outline-none focus:ring-1 focus:ring-indigo-500/40 rounded-xl ${isDragging ? 'cursor-grabbing select-none' : 'cursor-grab'}`}
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                disabled={tab.disabled}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleTabClick(tab.id, tab.disabled);
                }}
                onKeyDown={handleKeyDown}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer select-none border outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 ${
                  isActive
                    ? `${activeClass} border-transparent`
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200/90 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/90 hover:text-slate-900 dark:hover:text-white shadow-xs'
                } ${tab.disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
              >
                {tab.icon && (
                  <span className="shrink-0 flex items-center justify-center">
                    {renderIcon(tab.icon)}
                  </span>
                )}
                <span>{tab.label}</span>
                {typeof tab.badge !== 'undefined' && tab.badge !== null && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black transition-colors ${
                      isActive
                        ? activeBadgeClass
                        : 'bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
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

import React from 'react';
import { buildTabHref, resetModuleScroll } from './ModuleTabs';

export interface SubTabLinkProps {
  id: string;
  label: string;
  isActive: boolean;
  onClick: (id: string) => void;
  icon?: React.ReactNode;
  badge?: string | number;
  badgeColorClass?: string;
  activeClass?: string;
  inactiveClass?: string;
  href?: string;
  className?: string;
  title?: string;
  disabled?: boolean;
  paramName?: string;
}

export const SubTabLink: React.FC<SubTabLinkProps> = ({
  id,
  label,
  isActive,
  onClick,
  icon,
  badge,
  badgeColorClass,
  activeClass = 'bg-amber-600 text-white shadow-md shadow-amber-600/30',
  inactiveClass = 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800',
  href,
  className = '',
  title,
  disabled,
  paramName = 'tab'
}) => {
  const targetHref = disabled ? undefined : (href || buildTabHref(id, undefined, paramName));

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    // Permite que o navegador execute nativamente:
    // - Clique com botão do meio (e.button === 1)
    // - Ctrl+Clique ou Cmd+Clique
    // - Shift+Clique ou Alt+Clique
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button === 1) {
      return;
    }

    if (disabled) {
      e.preventDefault();
      return;
    }

    // Clique esquerdo normal: navegação client-side SPA suave
    e.preventDefault();
    e.currentTarget.blur();
    onClick(id);
    resetModuleScroll();

    try {
      if (targetHref && window.location.hash !== targetHref.replace(/^#/, '')) {
        window.history.replaceState(null, '', targetHref.startsWith('#') ? targetHref : `#${targetHref}`);
      }
    } catch (_) {}
  };

  return (
    <a
      href={targetHref}
      role="tab"
      aria-selected={isActive}
      tabIndex={disabled ? -1 : 0}
      onClick={handleClick}
      title={title}
      className={`px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 select-none no-underline ${
        isActive ? activeClass : inactiveClass
      } ${disabled ? 'opacity-40 cursor-not-allowed pointer-events-none' : 'cursor-pointer'} ${className}`}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      <span className="truncate">{label}</span>
      {typeof badge !== 'undefined' && badge !== null && (
        <span
          className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold shrink-0 ${
            isActive ? 'bg-white/25 text-white' : (badgeColorClass || 'bg-amber-500/20 text-amber-600 dark:text-amber-400')
          }`}
        >
          {badge}
        </span>
      )}
    </a>
  );
};

export default SubTabLink;

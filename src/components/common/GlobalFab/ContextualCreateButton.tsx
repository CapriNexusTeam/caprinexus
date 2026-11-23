import React, { useState, useRef, useEffect } from 'react';
import { Plus, ChevronDown } from 'lucide-react';

export interface CreateOption {
  id: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  onClick: () => void;
  permission?: boolean;
}

export interface ContextualCreateButtonProps {
  label?: string;
  tooltip?: string;
  onClick?: () => void;
  options?: CreateOption[];
  canCreate?: boolean;
  className?: string;
  buttonClassName?: string;
  variant?: 'primary' | 'secondary';
  themeColor?: 'amber' | 'emerald' | 'blue' | 'rose' | 'indigo' | 'teal' | 'cyan';
}

export const ContextualCreateButton: React.FC<ContextualCreateButtonProps> = ({
  label = 'Novo Registro',
  tooltip,
  onClick,
  options,
  canCreate = true,
  className = '',
  buttonClassName = '',
  variant = 'primary',
  themeColor = 'amber'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Fecha dropdown ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  if (!canCreate) return null;

  // Filtra opções com permissão
  const allowedOptions = (options || []).filter((opt) => opt.permission !== false);

  const hasMultipleOptions = allowedOptions.length > 1;

  const colorStyles: Record<string, string> = {
    amber: 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-600/20',
    emerald: 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20',
    blue: 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-600/20',
    rose: 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-600/20',
    indigo: 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/20',
    teal: 'bg-teal-600 hover:bg-teal-500 text-white shadow-teal-600/20',
    cyan: 'bg-cyan-600 hover:bg-cyan-500 text-white shadow-cyan-600/20'
  };

  const selectedThemeStyle = colorStyles[themeColor] || colorStyles.amber;

  const handleMainClick = () => {
    if (hasMultipleOptions) {
      setIsOpen(!isOpen);
    } else if (allowedOptions.length === 1) {
      allowedOptions[0].onClick();
    } else if (onClick) {
      onClick();
    }
  };

  return (
    <div className={`relative inline-block ${className}`} ref={menuRef}>
      <button
        type="button"
        onClick={handleMainClick}
        title={tooltip || label}
        className={buttonClassName || `inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl shadow-sm transition-all duration-150 cursor-pointer select-none active:scale-95 ${selectedThemeStyle}`}
      >
        <Plus size={16} className="shrink-0" />
        <span>{label}</span>
        {hasMultipleOptions && (
          <ChevronDown
            size={14}
            className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          />
        )}
      </button>

      {/* Menu compacto quando houver múltiplas opções */}
      {hasMultipleOptions && isOpen && (
        <div className="absolute right-0 mt-1.5 w-56 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl py-1 z-50 animate-fade-in">
          <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800 text-[11px] font-semibold text-slate-400">
            Selecione o tipo de cadastro:
          </div>
          {allowedOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setIsOpen(false);
                opt.onClick();
              }}
              className="w-full px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-start gap-2.5 transition-colors cursor-pointer group"
            >
              {opt.icon && (
                <div className="mt-0.5 text-slate-500 group-hover:text-amber-600 dark:group-hover:text-amber-400">
                  {opt.icon}
                </div>
              )}
              <div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 group-hover:text-amber-600 dark:group-hover:text-amber-400">
                  {opt.label}
                </p>
                {opt.description && (
                  <p className="text-[10px] text-slate-400">{opt.description}</p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { 
  X, 
  FileText, 
  Clock, 
  Paperclip, 
  Shield, 
  Edit3, 
  Trash2, 
  ChevronRight,
  ExternalLink
} from 'lucide-react';

export interface DetailTabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  content: React.ReactNode;
}

export interface StandardDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  icon?: React.ReactNode;
  tabs?: DetailTabItem[];
  defaultTab?: string;
  children?: React.ReactNode; // Se não usar abas
  onEdit?: () => void;
  onDelete?: () => void;
  editLabel?: string;
  deleteLabel?: string;
  canEdit?: boolean;
  canDelete?: boolean;
  customActions?: React.ReactNode;
}

export const StandardDetailModal: React.FC<StandardDetailModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  badge,
  icon,
  tabs,
  defaultTab,
  children,
  onEdit,
  onDelete,
  editLabel = 'Editar Registro',
  deleteLabel = 'Excluir',
  canEdit = true,
  canDelete = true,
  customActions
}) => {
  const [activeTab, setActiveTab] = useState<string>(() => {
    if (defaultTab) return defaultTab;
    if (tabs && tabs.length > 0) return tabs[0].id;
    return 'geral';
  });

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-3xl sm:rounded-2xl border-0 sm:border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho do Modal */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {icon && (
              <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                  {title}
                </h2>
                {badge}
              </div>
              {subtitle && (
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Fechar detalhes"
          >
            <X size={20} />
          </button>
        </div>

        {/* Abas de Navegação Interna (se fornecidas) */}
        {tabs && tabs.length > 1 && (
          <div className="px-5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2 overflow-x-auto shrink-0">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2.5 px-3 border-b-2 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'border-amber-600 text-amber-600 dark:border-amber-400 dark:text-amber-400'
                      : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Corpo do Conteúdo com Scroll Interno */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
          {tabs && tabs.length > 0 ? (
            tabs.find((t) => t.id === activeTab)?.content
          ) : (
            children
          )}
        </div>

        {/* Rodapé com Ações Protegidas */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="w-full sm:w-auto flex items-center gap-2">
            {customActions}
          </div>

          <div className="w-full sm:w-auto flex items-center justify-end gap-2">
            {onDelete && canDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="w-full sm:w-auto px-3.5 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Trash2 size={14} />
                <span>{deleteLabel}</span>
              </button>
            )}

            {onEdit && canEdit && (
              <button
                type="button"
                onClick={onEdit}
                className="w-full sm:w-auto px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-500 rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                <Edit3 size={14} />
                <span>{editLabel}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

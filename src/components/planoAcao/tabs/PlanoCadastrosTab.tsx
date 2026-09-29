import React, { useState } from 'react';
import {
  Users,
  Building2,
  Tag,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  Lock,
  Unlock
} from 'lucide-react';
import { PlanoCadastrosConfig } from '../types';

interface Props {
  cadastrosConfig: PlanoCadastrosConfig;
  onAddOption: (type: keyof PlanoCadastrosConfig, value: string) => void;
  onEditOption: (type: keyof PlanoCadastrosConfig, index: number, newValue: string) => void;
  onDeleteOption: (type: keyof PlanoCadastrosConfig, index: number) => void;
  onResetDefaults?: (type?: keyof PlanoCadastrosConfig) => void;
}

interface ColumnConfig {
  key: keyof PlanoCadastrosConfig;
  title: string;
  singular: string;
  icon: React.ElementType;
  badgeBg: string;
}

const COLUMNS: ColumnConfig[] = [
  {
    key: 'setores',
    title: 'SETORES',
    singular: 'Setor',
    icon: Building2,
    badgeBg: 'bg-blue-600'
  },
  {
    key: 'colaboradores',
    title: 'COLABORADORES',
    singular: 'Colaborador',
    icon: Users,
    badgeBg: 'bg-indigo-600'
  },
  {
    key: 'categorias',
    title: 'CATEGORIAS',
    singular: 'Categoria',
    icon: Tag,
    badgeBg: 'bg-amber-600'
  }
];

export const PlanoCadastrosTab: React.FC<Props> = ({
  cadastrosConfig,
  onAddOption,
  onEditOption,
  onDeleteOption
}) => {
  // Estado para itens desbloqueados (cadeado aberto individual)
  const [unlockedItems, setUnlockedItems] = useState<Set<string>>(new Set());

  const toggleLock = (itemKey: string) => {
    setUnlockedItems(prev => {
      const next = new Set(prev);
      if (next.has(itemKey)) {
        next.delete(itemKey);
      } else {
        next.add(itemKey);
      }
      return next;
    });
  };

  // Estado para edição inline
  const [editingItem, setEditingItem] = useState<{
    key: keyof PlanoCadastrosConfig;
    index: number;
    value: string;
  } | null>(null);

  // Estado para inclusão rápida por coluna
  const [newValues, setNewValues] = useState<Record<keyof PlanoCadastrosConfig, string>>({
    setores: '',
    colaboradores: '',
    categorias: '',
    prioridades: '',
    status: ''
  });

  const handleStartEdit = (key: keyof PlanoCadastrosConfig, index: number, currentValue: string) => {
    setEditingItem({ key, index, value: currentValue });
  };

  const handleSaveEdit = () => {
    if (!editingItem) return;
    const trimmed = editingItem.value.trim();
    if (trimmed) {
      onEditOption(editingItem.key, editingItem.index, trimmed);
    }
    setEditingItem(null);
  };

  const handleCancelEdit = () => {
    setEditingItem(null);
  };

  const handleAddSubmit = (key: keyof PlanoCadastrosConfig, e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const val = (newValues[key] || '').trim();
    if (!val) return;
    onAddOption(key, val);
    setNewValues(prev => ({ ...prev, [key]: '' }));
  };

  return (
    <div className="space-y-6">
      {/* Grid de 3 Colunas: SETORES, COLABORADORES, CATEGORIAS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {COLUMNS.map(col => {
          const list = cadastrosConfig[col.key] || [];
          const IconComponent = col.icon;

          return (
            <div
              key={col.key}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col min-h-[560px]"
            >
              {/* Cabeçalho da Coluna (Azul Royal no padrão de layout homologado) */}
              <div className="bg-[#1b5e91] dark:bg-[#124268] text-white px-4 py-3.5 flex items-center justify-between border-b border-blue-900/30">
                <div className="flex items-center gap-2">
                  <IconComponent className="w-4 h-4 text-blue-200" />
                  <span className="font-extrabold text-sm tracking-wide text-white uppercase">
                    {col.title}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold bg-white/20 px-2.5 py-0.5 rounded-full text-white">
                    {list.length}
                  </span>
                </div>
              </div>

              {/* Input de Adicionar Novo Item (+ Maiszinho) */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800">
                <form
                  onSubmit={(e) => handleAddSubmit(col.key, e)}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    placeholder={`+ Adicionar ${col.singular.toLowerCase()}...`}
                    value={newValues[col.key]}
                    onChange={(e) =>
                      setNewValues(prev => ({ ...prev, [col.key]: e.target.value }))
                    }
                    className="flex-1 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-1.5 focus:ring-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={!newValues[col.key]?.trim()}
                    className="p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold transition-colors cursor-pointer shrink-0"
                    title={`Adicionar ${col.singular}`}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </form>
              </div>

              {/* Lista dos Itens Cadastrados (Item a Item) */}
              <div className="flex-1 overflow-y-auto max-h-[560px] divide-y divide-slate-100 dark:divide-slate-800/60 p-1">
                {list.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400 dark:text-slate-500">
                    Nenhum item cadastrado
                  </div>
                ) : (
                  list.map((item, originalIdx) => {
                    const itemKey = `${col.key}-${item}`;
                    const isUnlocked = unlockedItems.has(itemKey);
                    const isEditing =
                      editingItem?.key === col.key && editingItem?.index === originalIdx;

                    return (
                      <div
                        key={`${col.key}-${originalIdx}`}
                        className={`group flex items-center justify-between px-3 py-2 text-xs transition-colors rounded-lg ${
                          isEditing
                            ? 'bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {isEditing ? (
                          <div className="flex items-center gap-1.5 w-full">
                            <input
                              type="text"
                              autoFocus
                              value={editingItem.value}
                              onChange={(e) =>
                                setEditingItem(prev =>
                                  prev ? { ...prev, value: e.target.value } : null
                                )
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveEdit();
                                if (e.key === 'Escape') handleCancelEdit();
                              }}
                              className="flex-1 text-xs bg-white dark:bg-slate-900 border border-indigo-400 dark:border-indigo-600 rounded px-2 py-1 text-slate-900 dark:text-white font-medium focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={handleSaveEdit}
                              className="p-1 text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded transition-colors cursor-pointer"
                              title="Salvar alteração"
                            >
                              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelEdit}
                              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded transition-colors cursor-pointer"
                              title="Cancelar"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2 overflow-hidden pr-2">
                              {/* Cadeado de Proteção (Travado por padrão para evitar alterações/exclusões acidentais) */}
                              <button
                                type="button"
                                onClick={() => toggleLock(itemKey)}
                                className={`p-1 rounded-md transition-all cursor-pointer shrink-0 ${
                                  isUnlocked
                                    ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-100/70 dark:bg-emerald-950/50 hover:bg-emerald-200'
                                    : 'text-amber-500 hover:text-amber-600 dark:text-amber-400 hover:bg-amber-100/60 dark:hover:bg-amber-950/40'
                                }`}
                                title={
                                  isUnlocked
                                    ? 'Item desbloqueado para alteração/exclusão. Clique para travar novamente.'
                                    : 'Item bloqueado contra alterações ou exclusões acidentais. Clique para destravar.'
                                }
                              >
                                {isUnlocked ? (
                                  <Unlock className="w-3.5 h-3.5 stroke-[2.2]" />
                                ) : (
                                  <Lock className="w-3.5 h-3.5 stroke-[2.2]" />
                                )}
                              </button>

                              <span className="text-[10px] font-mono text-slate-400 select-none w-4 text-right shrink-0">
                                {originalIdx + 1}.
                              </span>
                              <span
                                onDoubleClick={() => {
                                  if (isUnlocked) {
                                    handleStartEdit(col.key, originalIdx, item);
                                  }
                                }}
                                className={`truncate transition-colors ${
                                  isUnlocked
                                    ? 'cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-400 font-medium'
                                    : 'cursor-default text-slate-700 dark:text-slate-300'
                                }`}
                                title={
                                  isUnlocked
                                    ? 'Dê duplo clique para editar'
                                    : 'Item bloqueado. Clique no cadeado para liberar edição ou exclusão.'
                                }
                              >
                                {item}
                              </span>
                            </div>

                            {/* Ações: Editar e Excluir protegidas pelo cadeado */}
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={!isUnlocked}
                                onClick={() => handleStartEdit(col.key, originalIdx, item)}
                                className="p-1 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 disabled:opacity-20 disabled:hover:text-slate-400 disabled:hover:bg-transparent disabled:cursor-not-allowed rounded transition-colors cursor-pointer"
                                title={isUnlocked ? 'Editar item' : 'Desbloqueie o cadeado para editar'}
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={!isUnlocked}
                                onClick={() => {
                                  if (!isUnlocked) return;
                                  if (
                                    window.confirm(
                                      `Excluir o item "${item}" da lista de ${col.title.toLowerCase()}?`
                                    )
                                  ) {
                                    onDeleteOption(col.key, originalIdx);
                                  }
                                }}
                                className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-20 disabled:hover:text-slate-400 disabled:hover:bg-transparent disabled:cursor-not-allowed rounded transition-colors cursor-pointer"
                                title={isUnlocked ? 'Excluir item' : 'Desbloqueie o cadeado para excluir'}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Rodapé da Coluna */}
              <div className="p-2.5 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 text-[10px] text-slate-400 text-center font-mono">
                Total: {list.length} {list.length === 1 ? 'item' : 'itens'}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};


import React, { useState } from 'react';
import {
  Users,
  Building2,
  Tag,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  RotateCcw,
  Search,
  Layers,
  Sparkles,
  Info
} from 'lucide-react';
import { PlanoCadastrosConfig } from '../types';

interface Props {
  cadastrosConfig: PlanoCadastrosConfig;
  onAddOption: (type: keyof PlanoCadastrosConfig, value: string) => void;
  onEditOption: (type: keyof PlanoCadastrosConfig, index: number, newValue: string) => void;
  onDeleteOption: (type: keyof PlanoCadastrosConfig, index: number) => void;
  onResetDefaults: (type?: keyof PlanoCadastrosConfig) => void;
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
  },
  {
    key: 'prioridades',
    title: 'PRIORIDADES',
    singular: 'Prioridade',
    icon: AlertTriangle,
    badgeBg: 'bg-rose-600'
  },
  {
    key: 'status',
    title: 'STATUS',
    singular: 'Status',
    icon: CheckCircle2,
    badgeBg: 'bg-emerald-600'
  }
];

export const PlanoCadastrosTab: React.FC<Props> = ({
  cadastrosConfig,
  onAddOption,
  onEditOption,
  onDeleteOption,
  onResetDefaults
}) => {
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

  // Filtro de busca individual por coluna
  const [searchTerms, setSearchTerms] = useState<Record<keyof PlanoCadastrosConfig, string>>({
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

  const totalCadastros =
    cadastrosConfig.setores.length +
    cadastrosConfig.colaboradores.length +
    cadastrosConfig.categorias.length +
    cadastrosConfig.prioridades.length +
    cadastrosConfig.status.length;

  return (
    <div className="space-y-6">
      {/* Header Informativo */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Cadastros Gerais — Plano de Ação
                <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                  {totalCadastros} Itens Ativos
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Altere ou cadastre itens livremente. As opções salvas aqui alimentam automaticamente a criação de ações (<strong>+ Nova Ação</strong>), matriz 5W2H e filtros do sistema.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Deseja restaurar todas as listas de opções para o padrão oficial original?')) {
                onResetDefaults();
              }
            }}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
            title="Restaura todos os setores, colaboradores, categorias, prioridades e status padrão"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
            <span>Restaurar Padrões Globais</span>
          </button>
        </div>
      </div>

      {/* Grid de 5 Colunas (Estilo Planilha Oficial da Imagem) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4.5">
        {COLUMNS.map(col => {
          const list = cadastrosConfig[col.key] || [];
          const query = (searchTerms[col.key] || '').toLowerCase().trim();
          const filteredIndices = list
            .map((item, idx) => ({ item, originalIdx: idx }))
            .filter(({ item }) => !query || item.toLowerCase().includes(query));

          const IconComponent = col.icon;

          return (
            <div
              key={col.key}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col min-h-[580px]"
            >
              {/* Cabeçalho da Coluna (Azul Royal no estilo da imagem de referência) */}
              <div className="bg-[#1b5e91] dark:bg-[#124268] text-white px-4 py-3 flex items-center justify-between border-b border-blue-900/30">
                <div className="flex items-center gap-2">
                  <IconComponent className="w-4 h-4 text-blue-200" />
                  <span className="font-extrabold text-sm tracking-wide text-white uppercase">
                    {col.title}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold bg-white/20 px-2 py-0.5 rounded-full text-white">
                    {list.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Deseja restaurar a coluna "${col.title}" para a lista padrão original?`)) {
                        onResetDefaults(col.key);
                      }
                    }}
                    title={`Restaurar padrão de ${col.title}`}
                    className="p-1 rounded hover:bg-white/20 text-blue-200 hover:text-white transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Input de Adicionar Novo Item */}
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

                {/* Filtro de Busca na coluna se tiver mais de 8 itens */}
                {list.length > 8 && (
                  <div className="relative mt-2">
                    <Search className="w-3 h-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Filtrar nesta lista..."
                      value={searchTerms[col.key]}
                      onChange={(e) =>
                        setSearchTerms(prev => ({ ...prev, [col.key]: e.target.value }))
                      }
                      className="w-full text-[11px] bg-white/70 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-md pl-7 pr-2 py-1 text-slate-700 dark:text-slate-300 placeholder-slate-400 focus:outline-none"
                    />
                    {searchTerms[col.key] && (
                      <button
                        type="button"
                        onClick={() => setSearchTerms(prev => ({ ...prev, [col.key]: '' }))}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Lista dos Itens Cadastrados (Item a Item) */}
              <div className="flex-1 overflow-y-auto max-h-[560px] divide-y divide-slate-100 dark:divide-slate-800/60 p-1">
                {filteredIndices.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400 dark:text-slate-500">
                    {searchTerms[col.key] ? 'Nenhum resultado' : 'Nenhum item cadastrado'}
                  </div>
                ) : (
                  filteredIndices.map(({ item, originalIdx }) => {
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
                              className="p-1 text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded transition-colors"
                              title="Salvar alteração"
                            >
                              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelEdit}
                              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded transition-colors"
                              title="Cancelar"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2 overflow-hidden pr-2">
                              <span className="text-[10px] font-mono text-slate-400 select-none w-5 text-right shrink-0">
                                {originalIdx + 1}.
                              </span>
                              <span
                                onDoubleClick={() =>
                                  handleStartEdit(col.key, originalIdx, item)
                                }
                                className="font-medium truncate cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                                title="Dê duplo clique para editar"
                              >
                                {item}
                              </span>
                            </div>

                            {/* Ações: Editar e Excluir */}
                            <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  handleStartEdit(col.key, originalIdx, item)
                                }
                                className="p-1 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 rounded transition-colors"
                                title="Editar item"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `Excluir o item "${item}" da lista de ${col.title.toLowerCase()}?`
                                    )
                                  ) {
                                    onDeleteOption(col.key, originalIdx);
                                  }
                                }}
                                className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors"
                                title="Excluir item"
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
              <div className="p-2 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 text-[10px] text-slate-400 text-center font-mono">
                Total: {list.length} itens
              </div>
            </div>
          );
        })}
      </div>

      {/* Dica de Uso */}
      <div className="bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/50 rounded-xl p-4 flex items-start gap-3 text-xs text-indigo-900 dark:text-indigo-200">
        <Info className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">Sincronização Automática com Ações e Filtros</p>
          <p className="text-[11px] text-indigo-700 dark:text-indigo-300 mt-0.5 leading-relaxed">
            Todas as inclusões, edições de nome e exclusões feitas nesta aba são salvas automaticamente e refletidas de imediato nas opções dos formulários de <strong>+ Nova Ação</strong>, <strong>Painel 5W2H</strong> e nos filtros de pesquisa da planilha mestre.
          </p>
        </div>
      </div>
    </div>
  );
};

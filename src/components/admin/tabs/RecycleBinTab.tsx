import React, { useState, useMemo } from 'react';
import { 
  Trash2, 
  RotateCcw, 
  Search, 
  Filter, 
  AlertTriangle, 
  CheckSquare, 
  Square, 
  Clock, 
  ShieldAlert, 
  Package, 
  FileText, 
  Boxes, 
  Users, 
  CheckCircle2, 
  Database
} from 'lucide-react';
import { Card, Spinner, Badge } from '../../ui';
import { RecycledItem } from '../../../types';
import { saveCollectionDocToTurso, deleteCollectionDocFromTurso } from '../../../services/tursoService';
import { PermanentDeleteModal } from '../components/PermanentDeleteModal';

export interface RecycleBinTabProps {
  items: RecycledItem[];
  isLoading: boolean;
  logAction?: (action: string, details?: Record<string, any>) => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

export const RecycleBinTab: React.FC<RecycleBinTabProps> = ({
  items,
  isLoading,
  logAction,
  addNotification,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState<string>('ALL');

  // Estado para exclusão definitiva
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemsToPermanentDelete, setItemsToPermanentDelete] = useState<RecycledItem[]>([]);
  const [isProcessingDelete, setIsProcessingDelete] = useState(false);

  // Formatação de data
  const formatTimestamp = (timestamp: any) => {
    if (!timestamp) return '...';
    try {
      const date =
        typeof timestamp?.toDate === 'function'
          ? timestamp.toDate()
          : timestamp instanceof Date
          ? timestamp
          : new Date(timestamp);
      if (!date || isNaN(date.getTime())) return 'Data inválida';
      return date.toLocaleString('pt-BR');
    } catch {
      return 'Data inválida';
    }
  };

  // Estatísticas do topo
  const stats = useMemo(() => {
    const total = items.length;
    const tickets = items.filter((i) => i.itemType === 'tickets' || i.itemType === 'ticket').length;
    const assets = items.filter((i) => i.itemType === 'assets' || i.itemType === 'asset').length;
    const usersCount = items.filter((i) => i.itemType === 'users' || i.itemType === 'user').length;
    return { total, tickets, assets, usersCount };
  }, [items]);

  // Tipos únicos presentes na lixeira
  const availableTypes = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => {
      if (i.itemType) set.add(i.itemType);
    });
    return Array.from(set).sort();
  }, [items]);

  // Filtragem dos itens
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (moduleFilter !== 'ALL' && item.itemType !== moduleFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = (item.displayTitle || '').toLowerCase().includes(q);
        const matchDeletedBy = (item.deletedBy || '').toLowerCase().includes(q);
        const matchType = (item.itemType || '').toLowerCase().includes(q);
        if (!matchTitle && !matchDeletedBy && !matchType) return false;
      }
      return true;
    });
  }, [items, moduleFilter, searchQuery]);

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === filteredItems.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredItems.map((i) => i.id));
    }
  };

  // Restauração de item individual ou em lote
  const handleRestore = async (itemsToRestore: RecycledItem[]) => {
    if (itemsToRestore.length === 0) return;
    try {
      for (const item of itemsToRestore) {
        const targetCol = item.itemType === 'ticket' ? 'tickets' : item.itemType === 'asset' ? 'capricornio_assets' : item.itemType === 'inventory' ? 'inventory' : `${item.itemType}s`;
        await saveCollectionDocToTurso(targetCol, item.originalId, { ...(item.data || {}), id: item.originalId });
        await deleteCollectionDocFromTurso('recycleBin', item.id);
        logAction?.('restore_item', { itemType: item.itemType, itemId: item.originalId });
      }
      addNotification?.(
        `${itemsToRestore.length} ${itemsToRestore.length === 1 ? 'item restaurado' : 'itens restaurados'} com sucesso!`,
        'success'
      );
      setSelectedIds((prev) =>
        prev.filter((id) => !itemsToRestore.some((r) => r.id === id))
      );
    } catch (err: any) {
      console.error(err);
      addNotification?.(`Erro ao restaurar: ${err.message || 'Falha'}`, 'error');
    }
  };

  // Abrir modal de expurgo definitivo
  const handleOpenPermanentDelete = (targets: RecycledItem[]) => {
    setItemsToPermanentDelete(targets);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmPermanentDelete = async () => {
    if (itemsToPermanentDelete.length === 0) return;
    setIsProcessingDelete(true);
    try {
      const ids = itemsToPermanentDelete.map((i) => i.id);
      await Promise.all(ids.map((id) => deleteCollectionDocFromTurso('recycleBin', id)));
      logAction?.('permanent_delete_batch', { count: ids.length });
      addNotification?.(
        `${ids.length} ${ids.length === 1 ? 'item excluído' : 'itens excluídos'} definitivamente do Turso.`,
        'info'
      );
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
      setIsDeleteModalOpen(false);
      setItemsToPermanentDelete([]);
    } catch (err: any) {
      console.error(err);
      addNotification?.(`Erro no expurgo: ${err.message || 'Falha'}`, 'error');
    } finally {
      setIsProcessingDelete(false);
    }
  };

  const getItemTypeBadge = (type: string) => {
    switch (type.toLowerCase()) {
      case 'tickets':
      case 'ticket':
        return <Badge color="blue">Ordem de Serviço</Badge>;
      case 'assets':
      case 'asset':
        return <Badge color="indigo">Ativo Patrimonial</Badge>;
      case 'users':
      case 'user':
        return <Badge color="red">Usuário</Badge>;
      case 'boletins':
      case 'boletim':
        return <Badge color="green">Boletim Armazém</Badge>;
      default:
        return <Badge color="gray">{type.toUpperCase()}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* 4 Cards de Indicadores do Topo */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Itens em Quarentena</span>
            <div className="p-2 rounded-xl bg-rose-500/10 text-rose-500">
              <Trash2 size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400 font-mono mt-1">
            {stats.total}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Disponíveis para restauração</p>
        </div>

        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">O.S Excluídas</span>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
              <FileText size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-blue-600 dark:text-blue-400 font-mono mt-1">
            {stats.tickets}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Ordens de serviço</p>
        </div>

        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Ativos Excluídos</span>
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-500">
              <Boxes size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-indigo-600 dark:text-indigo-400 font-mono mt-1">
            {stats.assets}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Cadastros de máquinas</p>
        </div>

        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Usuários / Contas</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
              <Users size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 font-mono mt-1">
            {stats.usersCount}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Desativados na lixeira</p>
        </div>
      </div>

      {/* Barra de Filtros, Busca & Ações em Massa */}
      <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {/* Busca */}
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por título, autor ou módulo..."
              className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          {/* Filtro por Módulo */}
          <div className="flex items-center gap-2 shrink-0">
            <Filter size={15} className="text-slate-400 hidden sm:block" />
            <select
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              className="px-3 py-2 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
            >
              <option value="ALL">Todos os Módulos</option>
              {availableTypes.map((t) => (
                <option key={t} value={t}>
                  {t.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Botões de Ações em Massa */}
        <div className="flex items-center gap-2 shrink-0">
          {selectedIds.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => {
                  const toRestore = items.filter((i) => selectedIds.includes(i.id));
                  handleRestore(toRestore);
                }}
                className="px-3.5 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <RotateCcw size={14} /> Restaurar ({selectedIds.length})
              </button>

              <button
                type="button"
                onClick={() => {
                  const toDelete = items.filter((i) => selectedIds.includes(i.id));
                  handleOpenPermanentDelete(toDelete);
                }}
                className="px-3.5 py-2 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-500 text-white transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Trash2 size={14} /> Excluir de Vez ({selectedIds.length})
              </button>
            </>
          )}

          {items.length > 0 && selectedIds.length === 0 && (
            <button
              type="button"
              onClick={() => handleOpenPermanentDelete(items)}
              className="px-3.5 py-2 text-xs font-semibold text-rose-400 hover:text-rose-200 bg-rose-950/30 hover:bg-rose-950/60 border border-rose-800/50 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
              title="Excluir permanentemente todos os itens da lixeira"
            >
              <ShieldAlert size={14} /> Esvaziar Lixeira
            </button>
          )}
        </div>
      </div>

      {/* Tabela de Quarentena */}
      <Card className="p-0 overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-md">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-xs sm:text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950/80 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="w-10 px-4 py-3.5 text-center">
                  <input
                    type="checkbox"
                    checked={filteredItems.length > 0 && selectedIds.length === filteredItems.length}
                    onChange={handleSelectAll}
                    className="w-4 h-4 rounded border-slate-300 text-rose-500 focus:ring-rose-400 cursor-pointer"
                  />
                </th>
                <th className="px-4 py-3.5 text-left">Item Excluído / Título</th>
                <th className="px-4 py-3.5 text-left">Origem</th>
                <th className="px-4 py-3.5 text-left">Excluído Por</th>
                <th className="px-4 py-3.5 text-left">Data da Exclusão</th>
                <th className="px-4 py-3.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {isLoading && items.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <Spinner className="mx-auto" />
                    <p className="text-xs text-slate-400 mt-2">Carregando itens em quarentena...</p>
                  </td>
                </tr>
              )}

              {!isLoading && filteredItems.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Trash2 size={28} className="mx-auto mb-2 opacity-40 text-emerald-400" />
                    <p className="font-bold text-sm text-slate-300">A lixeira está vazia</p>
                    <p className="text-xs text-slate-500 mt-0.5">Nenhum registro em quarentena no momento.</p>
                  </td>
                </tr>
              )}

              {filteredItems.map((item) => {
                const isSelected = selectedIds.includes(item.id);

                return (
                  <tr
                    key={item.id}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                      isSelected ? 'bg-rose-50/50 dark:bg-rose-950/20' : ''
                    }`}
                  >
                    <td className="px-4 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleSelect(item.id)}
                        className="w-4 h-4 rounded border-slate-300 text-rose-500 focus:ring-rose-400 cursor-pointer"
                      />
                    </td>

                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900 dark:text-slate-100 truncate max-w-md">
                        {item.displayTitle || `Registro #${item.originalId}`}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 truncate">
                        ID Original: {item.originalId}
                      </div>
                    </td>

                    <td className="px-4 py-3">{getItemTypeBadge(item.itemType)}</td>

                    <td className="px-4 py-3">
                      <span className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                        {item.deletedBy || 'Sistema'}
                      </span>
                    </td>

                    <td className="px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatTimestamp(item.deletedAt)}
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleRestore([item])}
                          className="px-2.5 py-1 text-xs font-bold text-emerald-600 hover:text-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded-lg transition-colors flex items-center gap-1 cursor-pointer border border-emerald-300/40 dark:border-emerald-800/40"
                          title="Restaurar este item"
                        >
                          <RotateCcw size={13} /> Restaurar
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenPermanentDelete([item])}
                          className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          title="Excluir definitivamente"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal de Expurgo Permanente */}
      <PermanentDeleteModal
        isOpen={isDeleteModalOpen}
        itemsToDelete={itemsToPermanentDelete}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmPermanentDelete}
        isProcessing={isProcessingDelete}
      />
    </div>
  );
};

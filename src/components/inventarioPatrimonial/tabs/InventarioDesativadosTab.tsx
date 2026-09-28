import React, { useState } from 'react';
import {
  Archive,
  AlertOctagon,
  HelpCircle,
  RotateCcw,
  Plus,
  Trash2,
  CheckCircle2,
  FileText,
  Tag,
  Boxes,
  Layers
} from 'lucide-react';
import { AssetRecord } from '../types';
import { getMacroAreaLabel } from '../utils';

interface InventarioDesativadosTabProps {
  assets: AssetRecord[];
  onReactivateAsset: (id: string) => void;
  onBatchReactivateAssets?: (ids: string[]) => void;
  onOpenNewDeactivatedModal: () => void;
  onDeleteAssetPermanently: (id: string) => void;
  onBatchDeleteAssetPermanently?: (ids: string[]) => void;
}

export const InventarioDesativadosTab: React.FC<InventarioDesativadosTabProps> = ({
  assets,
  onReactivateAsset,
  onBatchReactivateAssets,
  onOpenNewDeactivatedModal,
  onDeleteAssetPermanently,
  onBatchDeleteAssetPermanently
}) => {
  const [activeBlock, setActiveBlock] = useState<'all' | 'tagged' | 'undefined'>('all');

  // Selection state for batch actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBatchDeleteModalOpen, setIsBatchDeleteModalOpen] = useState(false);

  // Deactivated items
  const deactivatedAssets = assets.filter(
    a => a.status === 'DESATIVADO' || a.status === 'BAIXADO'
  );

  // Block 1: Known TAG
  const taggedBlock = deactivatedAssets.filter(a => !a.isUndefinedTag && !a.tag.startsWith('A DEFINIR'));

  // Block 2: Undefined TAG / Scrap / Spares without TAG
  const undefinedBlock = deactivatedAssets.filter(a => a.isUndefinedTag || a.tag.startsWith('A DEFINIR'));

  const getDestinationBadge = (dest?: string) => {
    switch (dest) {
      case 'SUCATA_PEÇAS':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
            Canibalização de Peças
          </span>
        );
      case 'ARMAZEM_INSERVIVEIS':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300">
            Armazém de Inservíveis
          </span>
        );
      case 'VENDA':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
            Disponível para Venda
          </span>
        );
      case 'DESCARTE':
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300">
            Descarte / Ecoponto
          </span>
        );
    }
  };

  // Selection Handlers
  const handleToggleSelectRow = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const currentVisibleAssets = activeBlock === 'all' 
    ? deactivatedAssets 
    : activeBlock === 'tagged' 
    ? taggedBlock 
    : undefinedBlock;

  const handleToggleSelectAll = () => {
    if (selectedIds.length === currentVisibleAssets.length && currentVisibleAssets.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(currentVisibleAssets.map(a => a.id));
    }
  };

  const isAllSelected = currentVisibleAssets.length > 0 && selectedIds.length === currentVisibleAssets.length;
  const isSomeSelected = selectedIds.length > 0 && selectedIds.length < currentVisibleAssets.length;

  const singleSelectedAsset = selectedIds.length === 1 ? assets.find(a => a.id === selectedIds[0]) : null;

  const handleConfirmBatchDelete = () => {
    if (onBatchDeleteAssetPermanently) {
      onBatchDeleteAssetPermanently(selectedIds);
    } else {
      selectedIds.forEach(id => onDeleteAssetPermanently(id));
    }
    setSelectedIds([]);
    setIsBatchDeleteModalOpen(false);
  };

  const handleBatchReactivate = () => {
    if (onBatchReactivateAssets) {
      onBatchReactivateAssets(selectedIds);
    } else {
      selectedIds.forEach(id => onReactivateAsset(id));
    }
    setSelectedIds([]);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium">
            Registro separado para equipamentos baixados, obsoletos ou destinados à destinação de sucatas.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewDeactivatedModal}
          className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-amber-500 dark:hover:bg-amber-600 dark:text-slate-950 transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
        >
          <Plus size={15} />
          Registrar Nova Baixa
        </button>
      </div>

      {/* KPI Cards & Selector (Padrão Sólido Central de Ativos) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setActiveBlock('all')}
          className={`p-4 rounded-2xl border text-left transition cursor-pointer relative overflow-hidden shadow-xs ${
            activeBlock === 'all'
              ? 'bg-slate-100/90 dark:bg-slate-800/80 border-slate-500 dark:border-amber-500 ring-2 ring-slate-400/50 dark:ring-amber-500/50 shadow-sm'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Total Desativados
            </span>
            <Archive size={16} className={activeBlock === 'all' ? 'text-amber-500 dark:text-amber-400' : 'text-slate-400'} />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono">
            {deactivatedAssets.length}
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate">
            Todos os itens fora de operação
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveBlock('tagged')}
          className={`p-4 rounded-2xl border text-left transition cursor-pointer relative overflow-hidden shadow-xs ${
            activeBlock === 'tagged'
              ? 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-500 dark:border-amber-500 ring-2 ring-amber-500/50 shadow-sm'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-800'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Bloco 1: Com TAG Conhecida
            </span>
            <Tag size={16} className={activeBlock === 'tagged' ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'} />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 font-mono">
            {taggedBlock.length}
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate">
            Baixas de máquinas do inventário oficial
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveBlock('undefined')}
          className={`p-4 rounded-2xl border text-left transition cursor-pointer relative overflow-hidden shadow-xs ${
            activeBlock === 'undefined'
              ? 'bg-indigo-50/90 dark:bg-indigo-950/40 border-indigo-500 dark:border-indigo-500 ring-2 ring-indigo-500/50 shadow-sm'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-800'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
              Bloco 2: A Definir / Sem TAG
            </span>
            <Boxes size={16} className={activeBlock === 'undefined' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'} />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-indigo-600 dark:text-indigo-400 font-mono">
            {undefinedBlock.length}
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate">
            Sucata e peças sobressalentes sem código
          </div>
        </button>
      </div>

      {/* BLOCK 1: TAGGED ASSETS DEACTIVATED */}
      {(activeBlock === 'all' || activeBlock === 'tagged') && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="p-4 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
            <div>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                <Tag size={14} className="text-amber-500" />
                Bloco 1 • Ativos com TAG Oficial Desativados ({taggedBlock.length})
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Máquinas e motores que possuíam plaqueta cadastrada e foram baixados por substituição ou desuso.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300 border-collapse">
              <thead className="bg-slate-100/70 dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700 font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-3 w-12 text-center">
                    <input 
                      type="checkbox"
                      checked={isAllSelected}
                      ref={el => { if (el) el.indeterminate = isSomeSelected; }}
                      onChange={handleToggleSelectAll}
                      disabled={taggedBlock.length === 0}
                      className="w-4 h-4 rounded border-slate-400 text-amber-500 focus:ring-amber-400 cursor-pointer"
                      title="Selecionar Todos"
                    />
                  </th>
                  <th className="py-3 px-3">TAG</th>
                  <th className="py-3 px-3">Descrição do Equipamento</th>
                  <th className="py-3 px-3">Origem (Sala / Macro)</th>
                  <th className="py-3 px-3">Data da Baixa</th>
                  <th className="py-3 px-3">Motivo da Baixa</th>
                  <th className="py-3 px-3">Destino Físico</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {taggedBlock.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      Nenhum ativo com TAG baixado no momento.
                    </td>
                  </tr>
                ) : (
                  taggedBlock.map(item => {
                    const isSelected = selectedIds.includes(item.id);

                    return (
                      <tr 
                        key={item.id} 
                        onClick={() => handleToggleSelectRow(item.id)}
                        className={`cursor-pointer transition-colors select-none ${
                          isSelected ? 'bg-amber-500/10 dark:bg-amber-950/30' : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-3 px-3 text-center" onClick={e => e.stopPropagation()}>
                          <input 
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelectRow(item.id)}
                            className="w-4 h-4 rounded border-slate-400 text-amber-500 focus:ring-amber-400 cursor-pointer"
                          />
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                          {item.tag}
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-900 dark:text-white">
                          <div>{item.description}</div>
                          <div className="text-[10px] text-slate-400">{item.manufacturer} {item.model}</div>
                        </td>
                        <td className="py-3 px-3 text-[11px] whitespace-nowrap">
                          {item.room} ({getMacroAreaLabel(item.macroArea)})
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-[11px]">
                          {item.deactivationDate || '—'}
                        </td>
                        <td className="py-3 px-3 max-w-xs text-[11px] text-slate-600 dark:text-slate-300">
                          {item.deactivationReason || 'Substituição / Fim de vida útil'}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {getDestinationBadge(item.destination)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BLOCK 2: UNDEFINED / WITHOUT TAG */}
      {(activeBlock === 'all' || activeBlock === 'undefined') && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="p-4 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
            <div>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                <HelpCircle size={14} className="text-indigo-500" />
                Bloco 2 • Itens &quot;A Definir&quot; (Sem TAG Inicial / Sucata Sobressalente)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Itens não tagueados, motores queimados ou componentes retirados da fábrica aguardando regularização.
              </p>
            </div>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
              {undefinedBlock.length} itens
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300 border-collapse">
              <thead className="bg-slate-100/70 dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700 font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-3 w-12 text-center">
                    <input 
                      type="checkbox"
                      checked={isAllSelected}
                      ref={el => { if (el) el.indeterminate = isSomeSelected; }}
                      onChange={handleToggleSelectAll}
                      disabled={undefinedBlock.length === 0}
                      className="w-4 h-4 rounded border-slate-400 text-indigo-500 focus:ring-indigo-400 cursor-pointer"
                      title="Selecionar Todos"
                    />
                  </th>
                  <th className="py-3 px-3">Código Provisório</th>
                  <th className="py-3 px-3">Descrição do Item / Sucata</th>
                  <th className="py-3 px-3">Fabricante / Detalhe</th>
                  <th className="py-3 px-3">Data Triagem</th>
                  <th className="py-3 px-3">Motivo / Situação</th>
                  <th className="py-3 px-3">Destino Previsto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {undefinedBlock.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      Nenhum item pendente de definição neste bloco.
                    </td>
                  </tr>
                ) : (
                  undefinedBlock.map(item => {
                    const isSelected = selectedIds.includes(item.id);

                    return (
                      <tr 
                        key={item.id} 
                        onClick={() => handleToggleSelectRow(item.id)}
                        className={`cursor-pointer transition-colors select-none ${
                          isSelected ? 'bg-indigo-500/10 dark:bg-indigo-950/30' : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-3 px-3 text-center" onClick={e => e.stopPropagation()}>
                          <input 
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelectRow(item.id)}
                            className="w-4 h-4 rounded border-slate-400 text-indigo-500 focus:ring-indigo-400 cursor-pointer"
                          />
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                          {item.tag}
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-900 dark:text-white">
                          <div>{item.description}</div>
                          {item.notes && <div className="text-[11px] text-slate-400">{item.notes}</div>}
                        </td>
                        <td className="py-3 px-3 text-[11px]">
                          {item.manufacturer || 'Desconhecido'} {item.model || ''}
                        </td>
                        <td className="py-3 px-3 text-[11px] whitespace-nowrap">
                          {item.deactivationDate || '—'}
                        </td>
                        <td className="py-3 px-3 text-[11px] max-w-xs text-slate-600 dark:text-slate-300">
                          {item.deactivationReason || 'Aguardando laudo técnico / triagem'}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {getDestinationBadge(item.destination)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Floating Batch Action Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-slate-700 flex flex-wrap items-center justify-between gap-4 max-w-2xl w-[92%] animate-in slide-in-from-bottom-5 duration-200">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center font-mono font-bold text-xs">
              {selectedIds.length}
            </span>
            <div>
              <div className="text-xs font-black uppercase tracking-wide">
                {selectedIds.length} {selectedIds.length === 1 ? 'Item Selecionado' : 'Itens Selecionados'}
              </div>
              {singleSelectedAsset && (
                <div className="text-[11px] text-slate-400 font-mono">
                  {singleSelectedAsset.tag} • {singleSelectedAsset.description}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleBatchReactivate}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md"
              title="Reativar itens selecionados"
            >
              <RotateCcw size={13} />
              <span>Reativar</span>
            </button>

            <button
              type="button"
              onClick={() => setIsBatchDeleteModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-rose-600/20"
              title="Excluir definitivamente"
            >
              <Trash2 size={13} />
              <span>Excluir</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer ml-1"
              title="Desmarcar todas"
            >
              <span className="text-xs font-bold">✕</span>
            </button>
          </div>
        </div>
      )}

      {/* Modal de Confirmação de Exclusão Definitiva em Lote */}
      {isBatchDeleteModalOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in"
          onClick={() => setIsBatchDeleteModalOpen(false)}
        >
          <div 
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 max-w-md w-full shadow-2xl space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-rose-100 dark:bg-rose-950/50 text-rose-600">
                <Trash2 size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Confirmar Exclusão Permanente ({selectedIds.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Os itens selecionados serão removidos permanentemente do banco de dados de desativados.
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              Tem certeza que deseja remover definitivamente os <strong>{selectedIds.length}</strong> itens selecionados?
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsBatchDeleteModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmBatchDelete}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Trash2 size={14} /> Excluir Permanentemente
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

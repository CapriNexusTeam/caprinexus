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
  Layers,
  ShieldAlert,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { AssetRecord } from '../types';
import { getMacroAreaLabel, getAssetVinculos } from '../utils';
import { ConfirmDeleteModal } from '../../common';

interface InventarioDesativadosTabProps {
  assets: AssetRecord[];
  allOs?: any[];
  allPlanos?: any[];
  onReactivateAsset: (id: string) => void;
  onBatchReactivateAssets?: (ids: string[]) => void;
  onOpenNewDeactivatedModal: () => void;
  onDeleteAssetPermanently: (id: string) => void;
  onBatchDeleteAssetPermanently?: (ids: string[]) => void;
}

export const InventarioDesativadosTab: React.FC<InventarioDesativadosTabProps> = ({
  assets,
  allOs = [],
  allPlanos = [],
  onReactivateAsset,
  onBatchReactivateAssets,
  onOpenNewDeactivatedModal,
  onDeleteAssetPermanently,
  onBatchDeleteAssetPermanently
}) => {
  const [activeBlock, setActiveBlock] = useState<'all' | 'tagged' | 'undefined'>('all');


  // Deactivated items
  const deactivatedAssets = assets.filter(
    a => a.status === 'DESATIVADO' || a.status === 'BAIXADO'
  );

  // Block 1: Known TAG
  const taggedBlock = deactivatedAssets.filter(a => !a.isUndefinedTag && !a.tag.startsWith('A DEFINIR'));

  // Block 2: Undefined TAG / Scrap / Spares without TAG
  const undefinedBlock = deactivatedAssets.filter(a => a.isUndefinedTag || a.tag.startsWith('A DEFINIR'));

  // Paginação Oficial (Até 12 registros por página)
  const pageSize = 12;
  const [currentPageTagged, setCurrentPageTagged] = useState(1);
  const [currentPageUndefined, setCurrentPageUndefined] = useState(1);

  const totalPagesTagged = Math.max(1, Math.ceil(taggedBlock.length / pageSize));
  const paginatedTaggedBlock = taggedBlock.slice((currentPageTagged - 1) * pageSize, currentPageTagged * pageSize);

  const totalPagesUndefined = Math.max(1, Math.ceil(undefinedBlock.length / pageSize));
  const paginatedUndefinedBlock = undefinedBlock.slice((currentPageUndefined - 1) * pageSize, currentPageUndefined * pageSize);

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

  // Item selecionado para confirmação de exclusão permanente individual
  const [assetParaExcluir, setAssetParaExcluir] = useState<AssetRecord | null>(null);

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
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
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

          <div className="capri-table-container capri-table-scroll overflow-x-auto max-h-[520px]">
            <table className="w-full text-center text-xs text-slate-600 dark:text-slate-300 border-collapse">
              <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-300 dark:border-slate-700 uppercase tracking-wider text-[10px] select-none shadow-xs">
                <tr className="divide-x divide-slate-200 dark:divide-slate-700/60">
                  <th className="py-3.5 px-3 text-center">TAG</th>
                  <th className="py-3.5 px-3 text-center">Descrição do Equipamento</th>
                  <th className="py-3.5 px-3 text-center">Origem (Sala / Macro)</th>
                  <th className="py-3.5 px-3 text-center">Data da Baixa</th>
                  <th className="py-3.5 px-3 text-center">Motivo da Baixa</th>
                  <th className="py-3.5 px-3 text-center">Destino Físico</th>
                  <th className="py-3.5 px-3 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 font-medium">
                {taggedBlock.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Nenhum ativo com TAG baixado no momento.
                    </td>
                  </tr>
                ) : (
                  paginatedTaggedBlock.map(item => (
                    <tr 
                      key={item.id} 
                      className="divide-x divide-slate-200 dark:divide-slate-800/60 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors select-none"
                    >
                      <td className="py-3 px-3 text-center font-mono font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60">
                          {item.tag}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-medium text-slate-900 dark:text-white">
                        <div>{item.description}</div>
                        {(item.manufacturer || item.model) && (
                          <div className="text-[10px] text-slate-400 mt-0.5">{item.manufacturer} {item.model}</div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center text-[11px] whitespace-nowrap">
                        {item.room} ({getMacroAreaLabel(item.macroArea)})
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap text-[11px]">
                        {item.deactivationDate || '—'}
                      </td>
                      <td className="py-3 px-3 text-center max-w-xs text-[11px] text-slate-600 dark:text-slate-300">
                        {item.deactivationReason || 'Substituição / Fim de vida útil'}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        {getDestinationBadge(item.destination)}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        {(() => {
                          const vinculosItem = getAssetVinculos(item, allOs, allPlanos);
                          return (
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onReactivateAsset(item.id)}
                                className="px-2.5 py-1 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 font-bold text-[11px] flex items-center gap-1 transition cursor-pointer border border-emerald-500/30"
                                title="Reativar ativo e retornar para a Central de Ativos"
                              >
                                <RotateCcw size={12} />
                                <span>Reativar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setAssetParaExcluir(item)}
                                className={`p-1 rounded-lg transition cursor-pointer ${
                                  vinculosItem.hasVinculos
                                    ? 'text-amber-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                    : 'text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                                }`}
                                title={
                                  vinculosItem.hasVinculos
                                    ? `Exclusão Bloqueada: Ativo possui ${vinculosItem.detalhes.join(' e ')}. Clique para detalhes.`
                                    : "Excluir Definitivamente"
                                }
                              >
                                {vinculosItem.hasVinculos ? <ShieldAlert size={14} /> : <Trash2 size={14} />}
                              </button>
                            </div>
                          );
                        })()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Rodapé Oficial de Paginação Bloco 1 */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            <div>
              Mostrando {taggedBlock.length === 0 ? 0 : (currentPageTagged - 1) * pageSize + 1}–{Math.min(currentPageTagged * pageSize, taggedBlock.length)} de {taggedBlock.length} registros
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPageTagged(p => Math.max(1, p - 1))}
                disabled={currentPageTagged === 1}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-1 font-medium"
              >
                <ChevronLeft size={14} />
                <span>Anterior</span>
              </button>
              <span className="font-semibold px-2">
                Página {currentPageTagged} de {totalPagesTagged}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPageTagged(p => Math.min(totalPagesTagged, p + 1))}
                disabled={currentPageTagged === totalPagesTagged || totalPagesTagged === 0}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-1 font-medium"
              >
                <span>Próxima</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BLOCK 2: UNDEFINED / WITHOUT TAG */}
      {(activeBlock === 'all' || activeBlock === 'undefined') && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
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

          <div className="capri-table-container capri-table-scroll overflow-x-auto max-h-[520px]">
            <table className="w-full text-center text-xs text-slate-600 dark:text-slate-300 border-collapse">
              <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-300 dark:border-slate-700 uppercase tracking-wider text-[10px] select-none shadow-xs">
                <tr className="divide-x divide-slate-200 dark:divide-slate-700/60">
                  <th className="py-3.5 px-3 text-center">Código Provisório</th>
                  <th className="py-3.5 px-3 text-center">Descrição do Item / Sucata</th>
                  <th className="py-3.5 px-3 text-center">Fabricante / Detalhe</th>
                  <th className="py-3.5 px-3 text-center">Data Triagem</th>
                  <th className="py-3.5 px-3 text-center">Motivo / Situação</th>
                  <th className="py-3.5 px-3 text-center">Destino Previsto</th>
                  <th className="py-3.5 px-3 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 font-medium">
                {undefinedBlock.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Nenhum item pendente de definição neste bloco.
                    </td>
                  </tr>
                ) : (
                  paginatedUndefinedBlock.map(item => (
                    <tr 
                      key={item.id} 
                      className="divide-x divide-slate-200 dark:divide-slate-800/60 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors select-none"
                    >
                      <td className="py-3 px-3 text-center font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        <span className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60">
                          {item.tag}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-medium text-slate-900 dark:text-white">
                        <div>{item.description}</div>
                        {item.notes && <div className="text-[11px] text-slate-400 mt-0.5">{item.notes}</div>}
                      </td>
                      <td className="py-3 px-3 text-center text-[11px]">
                        {item.manufacturer || 'Desconhecido'} {item.model || ''}
                      </td>
                      <td className="py-3 px-3 text-center text-[11px] whitespace-nowrap">
                        {item.deactivationDate || '—'}
                      </td>
                      <td className="py-3 px-3 text-center text-[11px] max-w-xs text-slate-600 dark:text-slate-300">
                        {item.deactivationReason || 'Aguardando laudo técnico / triagem'}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        {getDestinationBadge(item.destination)}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        {(() => {
                          const vinculosItem = getAssetVinculos(item, allOs, allPlanos);
                          return (
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onReactivateAsset(item.id)}
                                className="px-2.5 py-1 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 font-bold text-[11px] flex items-center gap-1 transition cursor-pointer border border-emerald-500/30"
                                title="Reativar e regularizar equipamento"
                              >
                                <RotateCcw size={12} />
                                <span>Reativar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setAssetParaExcluir(item)}
                                className={`p-1 rounded-lg transition cursor-pointer ${
                                  vinculosItem.hasVinculos
                                    ? 'text-amber-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                    : 'text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                                }`}
                                title={
                                  vinculosItem.hasVinculos
                                    ? `Exclusão Bloqueada: Ativo possui ${vinculosItem.detalhes.join(' e ')}. Clique para detalhes.`
                                    : "Excluir Definitivamente"
                                }
                              >
                                {vinculosItem.hasVinculos ? <ShieldAlert size={14} /> : <Trash2 size={14} />}
                              </button>
                            </div>
                          );
                        })()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Rodapé Oficial de Paginação Bloco 2 */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            <div>
              Mostrando {undefinedBlock.length === 0 ? 0 : (currentPageUndefined - 1) * pageSize + 1}–{Math.min(currentPageUndefined * pageSize, undefinedBlock.length)} de {undefinedBlock.length} registros
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPageUndefined(p => Math.max(1, p - 1))}
                disabled={currentPageUndefined === 1}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-1 font-medium"
              >
                <ChevronLeft size={14} />
                <span>Anterior</span>
              </button>
              <span className="font-semibold px-2">
                Página {currentPageUndefined} de {totalPagesUndefined}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPageUndefined(p => Math.min(totalPagesUndefined, p + 1))}
                disabled={currentPageUndefined === totalPagesUndefined || totalPagesUndefined === 0}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-1 font-medium"
              >
                <span>Próxima</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação Homologado do Sistema ou Bloqueio por Integridade Histórica */}
      {assetParaExcluir && (() => {
        const vinculosModal = getAssetVinculos(assetParaExcluir, allOs, allPlanos);

        if (vinculosModal.hasVinculos) {
          return (
            <div 
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
              onClick={() => setAssetParaExcluir(null)}
            >
              <div 
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-md w-full shadow-2xl space-y-4"
                onClick={e => e.stopPropagation()}
              >
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
                    <ShieldAlert size={22} />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Exclusão Bloqueada por Integridade Histórica
                    </h3>
                    <p className="text-xs text-slate-500">
                      Rastreabilidade Técnica e Auditoria Patrimonial
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">TAG / Código:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{assetParaExcluir.tag}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Descrição:</span>
                    <span className="font-bold text-slate-900 dark:text-white truncate max-w-[240px]">{assetParaExcluir.description}</span>
                  </div>
                </div>

                {/* Vínculos impeditivos encontrados */}
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-2 text-xs">
                  <div className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <AlertOctagon size={14} className="shrink-0" />
                    <span>Vínculos operacionais impeditivos identificados:</span>
                  </div>
                  <ul className="list-disc pl-5 space-y-1 text-slate-700 dark:text-slate-300 text-[11px]">
                    {vinculosModal.osCount > 0 && (
                      <li>
                        <strong>{vinculosModal.osCount}</strong> Ordem(ns) de Serviço vinculada(s) ao ativo.
                      </li>
                    )}
                    {vinculosModal.planosCount > 0 && (
                      <li>
                        <strong>{vinculosModal.planosCount}</strong> Plano(s) de Manutenção Preventiva associado(s).
                      </li>
                    )}
                  </ul>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Para preservar a rastreabilidade técnica, custos acumulados de manutenção, peças aplicadas e conformidade de auditoria, registros com histórico <strong>não podem ser excluídos definitivamente</strong> do banco de dados.
                </p>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Orientação: Mantenha o equipamento inativado na aba <strong>Descomissionamento e Baixas</strong>.
                </p>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setAssetParaExcluir(null)}
                    className="px-4 py-2 text-xs font-bold text-white bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 rounded-xl shadow-sm cursor-pointer transition-colors"
                  >
                    Entendido, Manter Desativado
                  </button>
                </div>
              </div>
            </div>
          );
        }

        // Ativo sem vínculos impeditivos: Confirmação protegida de exclusão definitiva (Exige digitação de EXCLUIR)
        return (
          <ConfirmDeleteModal
            isOpen={!!assetParaExcluir}
            onClose={() => setAssetParaExcluir(null)}
            onConfirm={() => {
              onDeleteAssetPermanently(assetParaExcluir.id);
              setAssetParaExcluir(null);
            }}
            title="Confirmar Exclusão Permanente do Ativo"
            itemDescription={`${assetParaExcluir.tag} — ${assetParaExcluir.description}`}
            impactWarning="Este ativo não possui ordens de serviço nem planos preventivos vinculados. A exclusão permanente removerá definitivamente o ativo da base de dados e esta ação não poderá ser desfeita."
          />
        );
      })()}
    </div>
  );
};

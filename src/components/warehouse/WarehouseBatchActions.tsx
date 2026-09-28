import React, { useState } from 'react';
import { ProductionEntry } from '../../types';
import { exportProductionEntriesCSV, getGuideTraceability, GuideTraceabilitySummary } from '../../services/warehouseEntryHelpers';
import { exportProductionEntriesPDF } from '../../services/pdfExportService';
import { 
  Trash2, 
  Calendar, 
  Download, 
  FileSpreadsheet, 
  X, 
  Check, 
  Layers, 
  AlertTriangle,
  Clock,
  ArrowRight,
  TrendingUp,
  Edit3,
  Zap,
  ShieldAlert
} from 'lucide-react';

interface BatchActionsBarProps {
  selectedIds?: string[];
  selectedCount?: number;
  totalEntries?: ProductionEntry[];
  onClearSelection: () => void;
  onEditSingle?: (entry: ProductionEntry) => void;
  onQuickNC?: (entry: ProductionEntry) => void;
  onOEE?: (entry: ProductionEntry) => void;
  onOpenBatchDeleteModal?: () => void;
  onBatchDelete?: () => void;
  onOpenBatchDateModal?: () => void;
  onBatchDateChange?: () => void;
  onBatchExportCSV?: () => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

export const WarehouseBatchActionsBar: React.FC<BatchActionsBarProps> = ({
  selectedIds = [],
  selectedCount,
  totalEntries = [],
  onClearSelection,
  onEditSingle,
  onQuickNC,
  onOEE,
  onOpenBatchDeleteModal,
  onBatchDelete,
  onOpenBatchDateModal,
  onBatchDateChange,
  onBatchExportCSV,
  addNotification,
}) => {
  const count = selectedCount ?? selectedIds.length;
  if (count === 0) return null;

  const selectedEntries = totalEntries.filter(e => selectedIds.includes(e.id));
  const totalSacas = selectedEntries.reduce((acc, curr) => acc + (curr.qtddSacas || 0), 0);
  const singleEntry = selectedEntries.length === 1 ? selectedEntries[0] : null;

  const handleExportSelectedPDF = () => {
    if (selectedEntries.length === 0) return;
    exportProductionEntriesPDF(
      selectedEntries,
      `Relatório de Produção — Seleção em Lote (${selectedEntries.length} itens)`,
      `Exportação personalizada de ${selectedEntries.length} apontamentos selecionados`
    );
    addNotification?.(`${selectedEntries.length} apontamentos selecionados exportados para PDF!`, 'success');
  };

  const handleExportSelectedCSV = () => {
    if (onBatchExportCSV) {
      onBatchExportCSV();
      return;
    }
    if (selectedEntries.length === 0) return;
    exportProductionEntriesCSV(selectedEntries, 'apontamentos_selecionados');
    addNotification?.(`${selectedEntries.length} apontamentos selecionados exportados para Excel/CSV!`, 'success');
  };

  const handleDeleteTrigger = onBatchDelete || onOpenBatchDeleteModal || (() => {});
  const handleDateTrigger = onBatchDateChange || onOpenBatchDateModal || (() => {});

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-2xl border border-slate-700 flex flex-wrap items-center justify-between gap-4 max-w-4xl w-[94%] animate-in slide-in-from-bottom-5 duration-200">
      <div className="flex items-center gap-3">
        <span className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-mono font-bold text-xs">
          {count}
        </span>
        <div>
          <div className="text-xs font-black uppercase tracking-wide">
            {count} {count === 1 ? 'Apontamento Selecionado' : 'Apontamentos Selecionados'}
          </div>
          {totalEntries.length > 0 && (
            <div className="text-[11px] text-slate-400 font-mono">
              {singleEntry ? (
                <span>{singleEntry.atividade} • <strong className="text-emerald-400">{singleEntry.qtddSacas}</strong> sc</span>
              ) : (
                <span>Volume acumulado: <strong className="text-emerald-400">{totalSacas.toLocaleString('pt-BR')}</strong> sacas</span>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {/* Ações Específicas para quando 1 item estiver selecionado */}
        {singleEntry && (
          <>
            {onEditSingle && (
              <button
                type="button"
                onClick={() => onEditSingle(singleEntry)}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-700"
                title="Editar este apontamento em pop-up"
              >
                <Edit3 size={13} className="text-emerald-400" />
                <span>Editar</span>
              </button>
            )}

            {onQuickNC && (
              <button
                type="button"
                onClick={() => onQuickNC(singleEntry)}
                className="px-3 py-1.5 rounded-xl bg-amber-950/60 hover:bg-amber-900/80 text-amber-300 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border border-amber-600/40"
                title="Abrir Não Conformidade / Ação Corretiva para este lote"
              >
                <AlertTriangle size={13} className="text-amber-400" />
                <span>Abrir NC</span>
              </button>
            )}

            {onOEE && (
              <button
                type="button"
                onClick={() => onOEE(singleEntry)}
                className="px-3 py-1.5 rounded-xl bg-indigo-950/60 hover:bg-indigo-900/80 text-indigo-300 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border border-indigo-600/40"
                title="Rastreabilidade, Ocorrências e Eficiência OEE"
              >
                <Zap size={13} className="text-indigo-400" />
                <span>OEE e Paradas</span>
              </button>
            )}
          </>
        )}

        {/* Mudar Data (Lote ou Individual) */}
        <button
          type="button"
          onClick={handleDateTrigger}
          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-700"
          title="Mudar data dos apontamentos selecionados"
        >
          <Calendar size={13} />
          <span>Mudar Data</span>
        </button>

        {/* Exportar Seleção para PDF */}
        {totalEntries.length > 0 && (
          <button
            type="button"
            onClick={handleExportSelectedPDF}
            className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Exportar registros selecionados para PDF"
          >
            <Download size={13} />
            <span>PDF</span>
          </button>
        )}

        {/* Exportar Seleção para CSV */}
        <button
          type="button"
          onClick={handleExportSelectedCSV}
          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          title="Exportar registros selecionados para CSV"
        >
          <FileSpreadsheet size={13} />
          <span>CSV</span>
        </button>

        {/* Excluir Definitivamente */}
        <button
          type="button"
          onClick={handleDeleteTrigger}
          className="px-3 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          title="Excluir registros selecionados definitivamente"
        >
          <Trash2 size={13} />
          <span>Excluir</span>
        </button>

        {/* Limpar Seleção */}
        <button
          type="button"
          onClick={onClearSelection}
          className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer ml-1"
          title="Limpar seleção"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
};

// Batch Date Change Modal
interface BatchDateModalProps {
  isOpen?: boolean;
  selectedIds?: string[];
  selectedCount?: number;
  currentDate?: string;
  onClose: () => void;
  onConfirmDateChange?: (newDate: string) => void;
  onConfirm?: (newDate: string) => void;
}

export const BatchDateModal: React.FC<BatchDateModalProps> = ({
  isOpen = true,
  selectedIds = [],
  selectedCount,
  currentDate = new Date().toISOString().split('T')[0],
  onClose,
  onConfirmDateChange,
  onConfirm,
}) => {
  if (!isOpen) return null;
  const count = selectedCount ?? selectedIds.length;
  const [targetDate, setTargetDate] = useState(currentDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetDate) return;
    if (onConfirm) {
      onConfirm(targetDate);
    } else if (onConfirmDateChange) {
      onConfirmDateChange(targetDate);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-500/20 text-blue-500 border border-blue-500/30">
              <Calendar size={20} />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                Alterar Data em Lote
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mover {count} {count === 1 ? 'apontamento' : 'apontamentos'} para uma nova data.
              </p>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
              Nova Data de Destino
            </label>
            <input
              type="date"
              required
              value={targetDate}
              onChange={e => setTargetDate(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-sm font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Confirmar Alteração
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Batch Delete Modal
interface BatchDeleteModalProps {
  isOpen?: boolean;
  selectedCount: number;
  onClose: () => void;
  onConfirm: () => void;
}

export const BatchDeleteModal: React.FC<BatchDeleteModalProps> = ({
  isOpen = true,
  selectedCount,
  onClose,
  onConfirm,
}) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-rose-500/20 text-rose-500 border border-rose-500/30 flex items-center justify-center mx-auto">
            <Trash2 size={24} />
          </div>

          <div>
            <h3 className="text-lg font-black text-slate-900 dark:text-slate-100">
              Confirmar Exclusão em Lote
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Tem certeza que deseja excluir permanentemente os <strong className="text-rose-500">{selectedCount}</strong> apontamentos selecionados?
            </p>
          </div>

          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors w-1/2"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-rose-600/30 transition-all flex items-center justify-center gap-1.5 cursor-pointer w-1/2"
            >
              <Trash2 size={15} />
              Excluir Todos
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Guide Traceability Banner Card
interface GuideTraceabilityCardProps {
  summary?: GuideTraceabilitySummary | null;
  result?: GuideTraceabilitySummary | null;
  onClear?: () => void;
}

export const WarehouseGuideTraceabilityCard: React.FC<GuideTraceabilityCardProps> = ({
  summary,
  result,
  onClear,
}) => {
  const data = summary || result;
  if (!data || data.entryCount === 0) return null;

  return (
    <div className="p-4 bg-gradient-to-r from-slate-900 to-slate-800 text-white rounded-2xl border border-slate-700 shadow-md animate-in fade-in duration-150 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            <TrendingUp size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Rastreabilidade de Lote / Guia:
              </span>
              <span className="text-sm font-black font-mono text-emerald-400">
                {data.guideNumber}
              </span>
            </div>
            <p className="text-xs text-slate-300">
              Histórico consolidado em todas as etapas e setores operacionais do armazém.
            </p>
          </div>
        </div>

        {onClear && (
          <button
            type="button"
            onClick={onClear}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition-colors cursor-pointer"
            title="Limpar filtro de guia"
          >
            <X size={16} />
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 border-t border-slate-700/80 text-xs">
        <div className="bg-slate-800/80 p-2.5 rounded-xl border border-slate-700">
          <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Movimentado</span>
          <span className="text-base font-black font-mono text-white mt-0.5 block">
            {data.totalSacas.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-400">sc</span>
          </span>
        </div>

        <div className="bg-slate-800/80 p-2.5 rounded-xl border border-slate-700">
          <span className="text-[10px] uppercase font-bold text-slate-400 block">Apontamentos</span>
          <span className="text-base font-black font-mono text-blue-400 mt-0.5 block">
            {data.entryCount} {data.entryCount === 1 ? 'registro' : 'registros'}
          </span>
        </div>

        <div className="bg-slate-800/80 p-2.5 rounded-xl border border-slate-700">
          <span className="text-[10px] uppercase font-bold text-slate-400 block">Horas Trabalhadas</span>
          <span className="text-base font-black font-mono text-emerald-400 mt-0.5 block">
            {data.totalHorasProd}
          </span>
        </div>

        <div className="bg-slate-800/80 p-2.5 rounded-xl border border-slate-700">
          <span className="text-[10px] uppercase font-bold text-slate-400 block">Setores Atravessados</span>
          <div className="flex items-center gap-1 mt-1 flex-wrap">
            {data.sectors.map(sec => (
              <span key={sec} className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-700 text-slate-200 uppercase">
                {sec}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

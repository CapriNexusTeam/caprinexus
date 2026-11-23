import React, { useState } from 'react';
import { Trash2, AlertTriangle, X, CheckSquare, Square } from 'lucide-react';

export interface ConfirmDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (motivo?: string) => void | Promise<void>;
  title?: string;
  itemDescription?: string;
  impactWarning?: string;
  confirmationWord?: string;
  isLoading?: boolean;
  customAlert?: React.ReactNode;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirmar Exclusão Definitiva',
  itemDescription,
  impactWarning = 'Esta ação é irreversível e removerá os dados selecionados do sistema.',
  confirmationWord = 'CONFIRMAR',
  isLoading = false,
  customAlert
}) => {
  const [hasAcknowledged, setHasAcknowledged] = useState(false);
  const [typedConfirmation, setTypedConfirmation] = useState('');
  const [motivo, setMotivo] = useState('');

  if (!isOpen) return null;

  const targetWord = (confirmationWord || 'CONFIRMAR').toUpperCase();
  const enteredWord = typedConfirmation.trim().toUpperCase();
  const isConfirmed = hasAcknowledged && (enteredWord === targetWord || enteredWord === 'CONFIRMAR' || enteredWord === 'EXCLUIR');

  const handleConfirm = async () => {
    if (!isConfirmed || isLoading) return;
    await onConfirm(motivo);
    setHasAcknowledged(false);
    setTypedConfirmation('');
    setMotivo('');
  };

  const handleClose = () => {
    if (isLoading) return;
    setHasAcknowledged(false);
    setTypedConfirmation('');
    setMotivo('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
      onClick={handleClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 max-w-md w-full shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
              <Trash2 size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{title}</h3>
              <p className="text-xs text-slate-500">Ação Destrutiva com Rastreabilidade</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {itemDescription && (
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300">
            <span className="font-semibold text-slate-500 dark:text-slate-400 block mb-0.5">Item a ser excluído:</span>
            <span className="font-mono font-medium">{itemDescription}</span>
          </div>
        )}

        {customAlert}

        {/* Alerta de Impacto */}
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 space-y-1.5 text-xs text-rose-800 dark:text-rose-300">
          <div className="flex items-center gap-1.5 font-bold">
            <AlertTriangle size={15} className="shrink-0 text-rose-600" />
            <span>Impacto Operacional da Exclusão:</span>
          </div>
          <p className="text-[11px] leading-relaxed pl-5 text-slate-700 dark:text-slate-300">
            {impactWarning}
          </p>
        </div>

        {/* Motivo obrigatório ou recomendado */}
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Motivo da exclusão (para auditoria):
          </label>
          <input
            type="text"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ex: Registro duplicado, erro de lançamento..."
            className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
          />
        </div>

        {/* Passo 1: Checkbox de ciência */}
        <div
          onClick={() => setHasAcknowledged(!hasAcknowledged)}
          className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850 cursor-pointer select-none"
        >
          <div className="mt-0.5 text-rose-600 dark:text-rose-400">
            {hasAcknowledged ? <CheckSquare size={16} /> : <Square size={16} />}
          </div>
          <span className="text-xs text-slate-700 dark:text-slate-300 leading-tight">
            Estou ciente do impacto operacional e de que esta exclusão é irreversível.
          </span>
        </div>

        {/* Passo 2: Digitação do termo de confirmação */}
        <div className="space-y-1.5">
          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
            Digite exatamente <strong className="font-mono bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 px-1 py-0.5 rounded border border-rose-200 dark:border-rose-800">{targetWord}</strong> para liberar o botão:
          </label>
          <input
            type="text"
            disabled={!hasAcknowledged}
            value={typedConfirmation}
            onChange={(e) => setTypedConfirmation(e.target.value)}
            placeholder={`Digite ${targetWord}`}
            className="w-full px-3 py-1.5 text-xs font-mono font-bold tracking-wider rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 uppercase focus:outline-none focus:ring-2 focus:ring-rose-500 disabled:opacity-40 disabled:cursor-not-allowed"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={handleClose}
            disabled={isLoading}
            className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!isConfirmed || isLoading}
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl shadow-sm transition-colors cursor-pointer"
          >
            {isLoading ? (
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Trash2 size={14} />
            )}
            <span>Excluir Definitivamente</span>
          </button>
        </div>
      </div>
    </div>
  );
};

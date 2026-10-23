import React, { useState } from 'react';
import { Edit3, AlertCircle, X, Check } from 'lucide-react';

export interface ConfirmEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (motivo?: string) => void | Promise<void>;
  title?: string;
  itemDescription?: string;
  changesSummary?: Array<{ campo: string; anterior: string; novo: string }> | string;
  isLoading?: boolean;
}

export const ConfirmEditModal: React.FC<ConfirmEditModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirmar Edição de Registro',
  itemDescription,
  changesSummary,
  isLoading = false
}) => {
  const [typedConfirmation, setTypedConfirmation] = useState('');
  const [motivo, setMotivo] = useState('');

  if (!isOpen) return null;

  const isConfirmed = typedConfirmation.trim() === 'EDITAR';

  const handleConfirm = async () => {
    if (!isConfirmed || isLoading) return;
    await onConfirm(motivo);
    setTypedConfirmation('');
    setMotivo('');
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 max-w-md w-full shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400">
              <Edit3 size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{title}</h3>
              <p className="text-xs text-slate-500">Governança e Rastreabilidade Operacional</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {itemDescription && (
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300">
            <span className="font-semibold text-slate-500 dark:text-slate-400 block mb-0.5">Registro selecionado:</span>
            <span className="font-mono font-medium">{itemDescription}</span>
          </div>
        )}

        {/* Resumo das alterações */}
        {changesSummary && (
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 block">
              Resumo das modificações:
            </span>
            {typeof changesSummary === 'string' ? (
              <p className="text-xs text-slate-600 dark:text-slate-300 bg-amber-500/10 p-2.5 rounded-lg border border-amber-500/20">
                {changesSummary}
              </p>
            ) : (
              <div className="max-h-36 overflow-y-auto space-y-1 text-xs border border-slate-200 dark:border-slate-700 rounded-lg p-2 bg-slate-50 dark:bg-slate-800/40 custom-scrollbar">
                {changesSummary.map((c, i) => (
                  <div key={i} className="flex flex-col text-[11px] pb-1 border-b border-slate-200 dark:border-slate-700/60 last:border-0 last:pb-0">
                    <span className="font-bold text-slate-700 dark:text-slate-300">{c.campo}:</span>
                    <div className="flex items-center gap-2 pl-2">
                      <span className="text-rose-500 line-through truncate max-w-[140px]">{c.anterior || '(vazio)'}</span>
                      <span className="text-slate-400">→</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold truncate max-w-[140px]">{c.novo}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Motivo opcional da edição */}
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Motivo / Justificativa da alteração:
          </label>
          <input
            type="text"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ex: Correção de digitação, reavaliação de campo..."
            className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
          />
        </div>

        {/* Exigência de digitação do termo EDITAR */}
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
            <AlertCircle size={15} className="shrink-0" />
            <span>Confirmação textual de segurança</span>
          </div>
          <p className="text-[11px] text-amber-900/80 dark:text-amber-300/80">
            Para autorizar a gravação, digite exatamente <strong className="font-mono bg-white/80 dark:bg-slate-900/80 px-1.5 py-0.5 rounded border border-amber-300 dark:border-amber-700">EDITAR</strong> abaixo:
          </p>
          <input
            type="text"
            value={typedConfirmation}
            onChange={(e) => setTypedConfirmation(e.target.value)}
            placeholder="Digite EDITAR para confirmar"
            className="w-full px-3 py-1.5 text-xs font-mono font-bold tracking-wider rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 uppercase focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!isConfirmed || isLoading}
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl shadow-sm transition-colors cursor-pointer"
          >
            {isLoading ? (
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Check size={14} />
            )}
            <span>Confirmar Edição</span>
          </button>
        </div>
      </div>
    </div>
  );
};

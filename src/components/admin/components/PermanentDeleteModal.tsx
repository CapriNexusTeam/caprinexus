import React, { useState } from 'react';
import { ShieldAlert, Trash2 } from 'lucide-react';
import { Spinner } from '../../ui';
import { RecycledItem } from '../../../types';

export interface PermanentDeleteModalProps {
  isOpen: boolean;
  itemsToDelete: RecycledItem[];
  onClose: () => void;
  onConfirm: () => Promise<void>;
  isProcessing: boolean;
}

export const PermanentDeleteModal: React.FC<PermanentDeleteModalProps> = ({
  isOpen,
  itemsToDelete,
  onClose,
  onConfirm,
  isProcessing,
}) => {
  const [hasAcknowledged, setHasAcknowledged] = useState<boolean>(false);
  const [confirmKeyword, setConfirmKeyword] = useState<string>('');

  if (!isOpen) return null;

  const count = itemsToDelete.length;
  const isMultiple = count > 1;
  const isKeywordValid = !isMultiple || confirmKeyword.trim().toUpperCase() === 'EXCLUIR';

  const handleClose = () => {
    setHasAcknowledged(false);
    setConfirmKeyword('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-rose-500/40 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200 text-slate-100">
        {/* Header de Alerta Crítico */}
        <div className="bg-rose-950/70 border-b border-rose-500/30 p-5 flex items-start gap-4">
          <div className="p-2.5 rounded-xl bg-rose-600/30 text-rose-400 border border-rose-500/40 shrink-0">
            <ShieldAlert size={26} />
          </div>
          <div>
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <span>Expurgo Definitivo do Banco de Dados</span>
            </h3>
            <p className="text-xs text-rose-300/90 mt-1">
              Esta ação é <strong>100% irreversível</strong>. Os dados serão destruídos do Firestore e da memória sem possibilidade de restauração.
            </p>
          </div>
        </div>

        {/* Corpo do Modal com resumo dos itens */}
        <div className="p-6 space-y-4">
          <div className="p-3.5 rounded-xl bg-slate-800/80 border border-slate-700 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 font-bold uppercase tracking-wider">Itens a serem destruídos:</span>
              <span className="font-mono font-black text-rose-400 bg-rose-950/60 px-2 py-0.5 rounded border border-rose-500/30">
                {count} {count === 1 ? 'registro' : 'registros'}
              </span>
            </div>
            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1 text-xs font-mono">
              {itemsToDelete.map((item, idx) => (
                <div key={item.id || idx} className="p-1.5 rounded bg-slate-900/60 text-slate-300 truncate border border-slate-800">
                  • <strong className="text-slate-200">[{item.itemType}]</strong> {item.displayTitle}
                </div>
              ))}
            </div>
          </div>

          {/* Dupla Confirmação: Passo 1 - Acknowledgment */}
          <label className="flex items-start gap-3 p-3 rounded-xl bg-rose-950/20 border border-rose-500/20 cursor-pointer hover:bg-rose-950/30 transition-colors">
            <input 
              type="checkbox"
              checked={hasAcknowledged}
              onChange={(e) => setHasAcknowledged(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-rose-500 text-rose-600 focus:ring-rose-500 cursor-pointer"
            />
            <span className="text-xs text-rose-200">
              Estou ciente de que {count === 1 ? 'este item será apagado' : `estes ${count} itens serão apagados`} permanentemente do <strong>Banco de Dados Oficial (Firestore)</strong> e não poderão ser recuperados.
            </span>
          </label>

          {/* Dupla Confirmação: Passo 2 - Digitar palavra caso seja lote */}
          {isMultiple && (
            <div className="space-y-1.5">
              <label className="text-xs text-slate-300 font-bold block">
                Para confirmar a exclusão em lote, digite <span className="text-rose-400 font-mono underline">EXCLUIR</span> abaixo:
              </label>
              <input
                type="text"
                value={confirmKeyword}
                onChange={(e) => setConfirmKeyword(e.target.value)}
                placeholder="Digite EXCLUIR"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 font-mono text-sm focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 uppercase"
              />
            </div>
          )}
        </div>

        {/* Footer do Modal */}
        <div className="p-4 bg-slate-950/80 border-t border-slate-800 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleClose}
            disabled={isProcessing}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={!hasAcknowledged || !isKeywordValid || isProcessing}
            className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-2 shadow-lg shadow-rose-600/30 cursor-pointer"
          >
            {isProcessing ? (
              <>
                <Spinner className="w-3.5 h-3.5 text-white" />
                <span>Expurgando do Banco...</span>
              </>
            ) : (
              <>
                <Trash2 size={14} />
                <span>Excluir Definitivamente ({count})</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

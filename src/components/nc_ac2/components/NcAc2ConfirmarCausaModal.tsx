// src/components/nc_ac2/components/NcAc2ConfirmarCausaModal.tsx
// Modal React homologado para confirmação de causas do 6M com evidência comprobatória
// Substitui integralmente qualquer uso de window.prompt ou alerts nativos

import React, { useState, useEffect } from 'react';
import { Target, X, CheckCircle2, AlertTriangle, Loader2, ShieldCheck } from 'lucide-react';

interface NcAc2ConfirmarCausaModalProps {
  isOpen: boolean;
  onClose: () => void;
  causaTexto: string;
  categoria: string;
  numRegistro?: string;
  onConfirm: (evidencia: string) => Promise<void> | void;
}

export const NcAc2ConfirmarCausaModal: React.FC<NcAc2ConfirmarCausaModalProps> = ({
  isOpen,
  onClose,
  causaTexto,
  categoria,
  numRegistro,
  onConfirm
}) => {
  const [evidencia, setEvidencia] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setEvidencia('');
      setErro(null);
      setIsSubmitting(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    const textoLimpo = evidencia.trim();
    if (!textoLimpo || textoLimpo.length < 5) {
      setErro('Informe uma evidência comprobatória ou justificativa técnica com no mínimo 5 caracteres.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onConfirm(textoLimpo);
      onClose();
    } catch (err: any) {
      setErro(err?.message || 'Falha ao salvar a confirmação da causa.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-xs animate-fadeIn">
      <div 
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col animate-scaleUp"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirmar-causa-title"
      >
        {/* Cabeçalho */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-teal-600 text-white shadow-sm">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 id="confirmar-causa-title" className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Confirmar Causa com Evidência</span>
                {numRegistro && (
                  <span className="font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded text-xs border border-emerald-500/20">
                    {numRegistro}
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-slate-500">Transição de hipótese para causa confirmada (SGQ)</p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Fechar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Causa Selecionada */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                Categoria 6M: {categoria}
              </span>
              <span className="text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold px-2 py-0.5 rounded">
                Hipótese Atual
              </span>
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              "{causaTexto}"
            </p>
          </div>

          {/* Campo de Evidência */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
              Evidência Comprobatória ou Justificativa Técnica *
            </label>
            <textarea
              rows={4}
              required
              autoFocus
              value={evidencia}
              onChange={(e) => {
                setEvidencia(e.target.value);
                if (erro) setErro(null);
              }}
              placeholder="Descreva o teste, ensaio, inspeção ou registro que confirma esta hipótese como causa real comprovada do desvio..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-teal-500 outline-none text-xs text-slate-900 dark:text-white placeholder:text-slate-400 resize-y"
            />
            <p className="text-[11px] text-slate-500">
              Esta evidência será anexada permanentemente ao histórico do registro para fins de auditoria.
            </p>
          </div>

          {/* Alerta de Erro */}
          {erro && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-center gap-2 animate-fadeIn">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{erro}</span>
            </div>
          )}

          {/* Rodapé de Ações */}
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || evidencia.trim().length < 5}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed text-white shadow-sm flex items-center gap-1.5 transition-colors"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Salvando...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirmar Causa</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// src/components/SessionRestorePrompt.tsx
// Pop-up modal de recuperação de informações NÃO SALVAS em formulários

import React, { useState, useEffect } from 'react';
import { RotateCcw, X, ArrowRight, FileEdit, Trash2 } from 'lucide-react';
import { sessionRestoreService, UnsavedFormDraft } from '../services/sessionRestoreService';
import { useNavigate } from 'react-router-dom';

export const SessionRestorePrompt: React.FC = () => {
  const [draft, setDraft] = useState<UnsavedFormDraft | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    // Verifica apenas dados NÃO SALVOS
    const checkDraft = () => {
      const unsaved = sessionRestoreService.getUnsavedDraft();
      setDraft(unsaved);
    };

    checkDraft();

    const handleClear = () => setDraft(null);
    window.addEventListener('talos_unsaved_draft_cleared', handleClear);

    return () => {
      window.removeEventListener('talos_unsaved_draft_cleared', handleClear);
    };
  }, []);

  // Se NÃO houver nada preenchendo ou se tudo já foi salvo, O POP-UP NÃO APARECE!
  if (!draft || !draft.fields || Object.keys(draft.fields).length === 0) {
    return null;
  }

  const handleRestore = () => {
    const targetPath = draft.path || `/${draft.view}`;
    const draftFields = { ...draft.fields };

    // Limpa imediatamente o rascunho para o pop-up SUMIR na hora
    sessionRestoreService.clearUnsavedDraft();
    setDraft(null);

    // Navega para a tela onde os dados estavam sendo digitados
    navigate(targetPath);

    // Dispara evento para preencher os campos automaticamente caso o formulário esteja na tela
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('talos_apply_restored_fields', { detail: draftFields }));
      
      // Tenta reidratar inputs correspondentes no DOM
      Object.entries(draftFields).forEach(([key, val]) => {
        const input = document.querySelector(`[name="${key}"], #${key}, [placeholder="${key}"]`) as HTMLInputElement | HTMLTextAreaElement;
        if (input) {
          input.value = val;
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
    }, 400);
  };

  const handleDiscard = () => {
    sessionRestoreService.clearUnsavedDraft();
    setDraft(null);
  };

  const fieldCount = Object.keys(draft.fields).length;

  return (
    <div 
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="restore-draft-title"
    >
      <div className="relative w-full max-w-md rounded-3xl bg-slate-900 text-white p-6 sm:p-7 border border-amber-500/40 shadow-2xl shadow-black/80 ring-1 ring-amber-400/20 overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Glow de fundo sutil */}
        <div className="absolute -top-12 -right-12 w-36 h-36 bg-amber-500/15 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-12 -left-12 w-36 h-36 bg-orange-500/15 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 flex items-center justify-center shrink-0 shadow-lg shadow-amber-500/30">
              <FileEdit size={24} className="stroke-[2.5]" />
            </div>

            <button
              type="button"
              onClick={handleDiscard}
              aria-label="Fechar e descartar"
              className="text-slate-400 hover:text-white p-1.5 rounded-xl hover:bg-white/10 transition cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          <div className="mb-2">
            <span className="inline-block px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30 mb-2">
              Dados Não Salvos Detectados
            </span>
            <h3 id="restore-draft-title" className="text-lg font-black text-white tracking-tight">
              Restaurar Informações Não Salvas?
            </h3>
          </div>

          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Identificamos que você estava preenchendo um formulário em <strong className="text-amber-300">{draft.moduleTitle}</strong> ({fieldCount} {fieldCount === 1 ? 'campo com dados' : 'campos com dados'}) e a página foi fechada antes de salvar.
          </p>

          <p className="text-[11px] text-slate-400 mt-2">
            Deseja restaurar essas informações para continuar de onde parou?
          </p>

          <div className="mt-6 flex flex-col sm:flex-row items-center gap-2.5">
            <button
              type="button"
              onClick={handleRestore}
              className="w-full sm:flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/25 transition cursor-pointer active:scale-95"
            >
              <RotateCcw size={15} />
              <span>Restaurar Informações</span>
            </button>

            <button
              type="button"
              onClick={handleDiscard}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700/80 text-slate-300 hover:text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer border border-slate-700/60"
            >
              <Trash2 size={13} />
              <span>Descartar</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

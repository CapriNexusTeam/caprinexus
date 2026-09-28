// src/components/ordensServico/components/OsAberturaGlobalModal.tsx - Pop-up / Modal Global Flutuante de Abertura de O.S
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { manutencaoService } from '../../../services/manutencaoService';
import { OsAberturaTab } from '../tabs/OsAberturaTab';

export const OsAberturaGlobalModal: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [ativoTag, setAtivoTag] = useState<string | undefined>(undefined);

  // Escuta chamadas globais de abertura de O.S de qualquer parte do TALOS
  useEffect(() => {
    const unsub = manutencaoService.subscribeNovaOsModal((state) => {
      setIsOpen(state.isOpen);
      setAtivoTag(state.ativoTag);
    });
    return unsub;
  }, []);

  // Tecla Escape para fechamento rápido
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        manutencaoService.closeNovaOsModal();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  if (!isOpen) return null;

  return createPortal(
    <div 
      className="fixed inset-0 z-[99999] flex items-center justify-center p-2 sm:p-4 md:p-6 bg-slate-950/80 backdrop-blur-md overflow-y-auto animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          manutencaoService.closeNovaOsModal();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="global-os-modal-title"
    >
      <div 
        className="relative w-full max-w-4xl lg:max-w-5xl max-h-[94vh] flex flex-col bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Botão Flutuante Superior de Fechamento */}
        <button
          type="button"
          onClick={() => manutencaoService.closeNovaOsModal()}
          className="absolute top-4 right-4 z-50 p-2 rounded-full bg-slate-200/80 dark:bg-slate-800/80 hover:bg-red-500 hover:text-white text-slate-600 dark:text-slate-300 transition-colors shadow-sm cursor-pointer"
          title="Fechar Modal de Abertura de O.S (Esc)"
        >
          <X size={20} />
        </button>

        {/* Conteúdo Dinâmico do Formulário */}
        <div className="overflow-y-auto p-3 sm:p-5 md:p-6 custom-scrollbar">
          <OsAberturaTab
            isModal={true}
            initialAtivoTag={ativoTag}
            onClose={() => manutencaoService.closeNovaOsModal()}
            onSuccessNavigate={(numeroOs) => {
              manutencaoService.closeNovaOsModal();
            }}
          />
        </div>
      </div>
    </div>,
    document.body
  );
};

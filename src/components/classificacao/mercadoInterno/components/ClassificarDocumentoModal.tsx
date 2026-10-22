import React, { useState } from 'react';
import { MercadoInternoDocType } from '../types';
import { formatFileSize } from '../imageOptimizer';
import { FileText, Image as ImageIcon, Files, X, Check, ArrowRight } from 'lucide-react';

interface ClassificarDocumentoModalProps {
  isOpen: boolean;
  onClose: () => void;
  file: File | null;
  onConfirm: (category: MercadoInternoDocType) => void;
}

export const ClassificarDocumentoModal: React.FC<ClassificarDocumentoModalProps> = ({
  isOpen,
  onClose,
  file,
  onConfirm
}) => {
  if (!isOpen || !file) return null;

  // Sugestão inteligente baseada no tipo de arquivo
  const getInitialSuggestion = (): MercadoInternoDocType => {
    if (file.type.startsWith('image/')) return 'ARTE';
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      if (file.name.toLowerCase().includes('guia') || file.name.toLowerCase().includes('gr')) {
        return 'GUIA';
      }
      return 'GUIA';
    }
    return 'OUTROS';
  };

  const [selectedCategory, setSelectedCategory] = useState<MercadoInternoDocType>(getInitialSuggestion);

  const handleConfirm = () => {
    onConfirm(selectedCategory);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-labelledby="classificar-doc-title"
      >
        {/* Cabeçalho */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 id="classificar-doc-title" className="text-base font-black text-slate-900 dark:text-slate-100">
              Classificar Documento
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Que tipo de documento é este?
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
            aria-label="Fechar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Resumo do Arquivo Selecionado */}
        <div className="p-5 bg-slate-50/60 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-500/10 dark:bg-teal-500/20 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            {file.type.startsWith('image/') ? <ImageIcon size={20} /> : <FileText size={20} />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate" title={file.name}>
              {file.name}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {formatFileSize(file.size)} • {file.type || 'Arquivo'}
            </p>
          </div>
        </div>

        {/* 3 Opções de Categoria Consolidadas (Requisito 20) */}
        <div className="p-5 space-y-2.5">
          {/* Opção 1: GUIA */}
          <button
            type="button"
            onClick={() => setSelectedCategory('GUIA')}
            className={`w-full p-3.5 rounded-2xl border-2 text-left flex items-center justify-between transition-all cursor-pointer ${
              selectedCategory === 'GUIA'
                ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/30 text-indigo-950 dark:text-indigo-200 shadow-sm'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                selectedCategory === 'GUIA' ? 'bg-indigo-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
              }`}>
                <FileText size={18} />
              </div>
              <div>
                <p className="text-xs font-bold">1. Guia</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Guia de serviço ou documento de autorização (PDF)</p>
              </div>
            </div>
            {selectedCategory === 'GUIA' && <Check size={18} className="text-indigo-600 dark:text-indigo-400 shrink-0" />}
          </button>

          {/* Opção 2: ARTE */}
          <button
            type="button"
            onClick={() => setSelectedCategory('ARTE')}
            className={`w-full p-3.5 rounded-2xl border-2 text-left flex items-center justify-between transition-all cursor-pointer ${
              selectedCategory === 'ARTE'
                ? 'border-purple-500 bg-purple-50/60 dark:bg-purple-950/30 text-purple-950 dark:text-purple-200 shadow-sm'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                selectedCategory === 'ARTE' ? 'bg-purple-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
              }`}>
                <ImageIcon size={18} />
              </div>
              <div>
                <p className="text-xs font-bold">2. Arte</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Marcação de sacaria, arte gráfica ou rótulo do cliente (PNG/JPG)</p>
              </div>
            </div>
            {selectedCategory === 'ARTE' && <Check size={18} className="text-purple-600 dark:text-purple-400 shrink-0" />}
          </button>

          {/* Opção 3: OUTROS DOCUMENTOS */}
          <button
            type="button"
            onClick={() => setSelectedCategory('OUTROS')}
            className={`w-full p-3.5 rounded-2xl border-2 text-left flex items-center justify-between transition-all cursor-pointer ${
              selectedCategory === 'OUTROS'
                ? 'border-teal-500 bg-teal-50/60 dark:bg-teal-950/30 text-teal-950 dark:text-teal-200 shadow-sm'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                selectedCategory === 'OUTROS' ? 'bg-teal-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
              }`}>
                <Files size={18} />
              </div>
              <div>
                <p className="text-xs font-bold">3. Outros Documentos</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Contratos, comprovantes, pedidos, descidas ou anexos gerais</p>
              </div>
            </div>
            {selectedCategory === 'OUTROS' && <Check size={18} className="text-teal-600 dark:text-teal-400 shrink-0" />}
          </button>
        </div>

        {/* Rodapé com Ações */}
        <div className="p-4 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-500 text-white shadow-md shadow-teal-600/20 flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
          >
            <span>Confirmar e Anexar</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};

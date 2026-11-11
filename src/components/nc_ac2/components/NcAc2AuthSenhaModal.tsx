// src/components/nc_ac2/components/NcAc2AuthSenhaModal.tsx
// Modal de Autenticação Restrita por Senha ("N3xus") para Governança SGQ
// Protege ações sensíveis como Configurar SLA, Emitir Aditivo e Reabrir ocorrências

import React, { useState, useEffect, useRef } from 'react';
import { Lock, Eye, EyeOff, AlertTriangle, ShieldCheck, X } from 'lucide-react';

export interface NcAc2AuthSenhaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onCancel?: () => void;
  titulo?: string;
  subtitulo?: string;
  acaoNome?: string;
}

export const SENHA_RESTRITA_GOVERNANCA = 'N3xus';

export const NcAc2AuthSenhaModal: React.FC<NcAc2AuthSenhaModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  onCancel,
  titulo = 'Acesso Restrito — Governança SGQ',
  subtitulo,
  acaoNome
}) => {
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSenha('');
      setMostrarSenha(false);
      setErro(null);
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'Escape') {
        handleCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (senha === SENHA_RESTRITA_GOVERNANCA) {
      setErro(null);
      onSuccess();
      onClose();
    } else {
      setErro('Senha incorreta. Acesso restrito.');
    }
  };

  const handleCancel = () => {
    if (onCancel) onCancel();
    onClose();
  };

  return (
    <div 
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn"
      onClick={handleCancel}
    >
      <div 
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-scaleUp"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Lock size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">{titulo}</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {subtitulo || (acaoNome ? `Autorização requerida para: ${acaoNome}` : 'Autenticação de governança obrigatória')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            title="Cancelar e fechar"
          >
            <X size={16} />
          </button>
        </div>

        {/* Formulário com Senha */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between">
              <span>Senha de Acesso Restrito *</span>
              <span className="text-[10px] font-normal text-slate-400">Diferencia maiúsculas e minúsculas</span>
            </label>
            <div className="relative">
              <input
                ref={inputRef}
                type={mostrarSenha ? 'text' : 'password'}
                value={senha}
                onChange={(e) => {
                  setSenha(e.target.value);
                  if (erro) setErro(null);
                }}
                placeholder="Digite a senha..."
                autoComplete="current-password"
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:ring-2 focus:ring-amber-500 outline-none transition"
              />
              <button
                type="button"
                onClick={() => setMostrarSenha(prev => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                title={mostrarSenha ? 'Ocultar senha' : 'Ver senha'}
              >
                {mostrarSenha ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            {erro && (
              <div className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400 font-semibold animate-fadeIn pt-1">
                <AlertTriangle size={13} className="shrink-0" />
                <span>{erro}</span>
              </div>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleCancel}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm transition cursor-pointer flex items-center gap-1.5"
            >
              <ShieldCheck size={14} />
              <span>Confirmar Acesso</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

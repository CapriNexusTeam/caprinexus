// src/components/common/moduleExtras/ModuloSenhaModal.tsx
// Modal de Confirmação por Senha de Segurança Homologada para Módulos Operacionais

import React, { useState } from 'react';
import { Lock, X, Eye, EyeOff } from 'lucide-react';

export const MODULO_SECURITY_PASSWORD = '3Amcfrenadacg';

interface ModuloSenhaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void | Promise<void>;
  acaoNome: string;
  descricao?: string;
  areaName?: string;
}

export const ModuloSenhaModal: React.FC<ModuloSenhaModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  acaoNome,
  descricao,
  areaName = 'Módulo'
}) => {
  const [senhaInput, setSenhaInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (!senhaInput.trim()) {
      setErro('Por favor, informe a senha de autorização.');
      return;
    }

    setIsVerifying(true);

    if (senhaInput === MODULO_SECURITY_PASSWORD) {
      setSenhaInput('');
      setErro(null);
      setIsVerifying(false);
      onClose();
      await onSuccess();
    } else {
      setErro('Senha incorreta! Ação não autorizada.');
      setIsVerifying(false);
    }
  };

  const handleClose = () => {
    setSenhaInput('');
    setErro(null);
    onClose();
  };

  return (
    <div 
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div 
        className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden my-auto animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 dark:from-slate-950 dark:to-slate-900 p-5 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
              <Lock size={20} />
            </div>
            <div>
              <h3 className="text-base font-black text-white tracking-tight">
                Autorização de Segurança
              </h3>
              <p className="text-[11px] text-amber-400 font-mono font-bold truncate max-w-[220px]">
                {acaoNome}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Corpo */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {descricao || `Esta ação exige a confirmação da senha de autorização de ${areaName}.`}
          </p>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Senha de Autorização
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={senhaInput}
                onChange={(e) => {
                  setSenhaInput(e.target.value);
                  setErro(null);
                }}
                autoFocus
                placeholder="Informe a senha de liberação..."
                className="w-full px-4 py-2.5 pr-11 bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {erro && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0"></span>
              <span>{erro}</span>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              disabled={isVerifying}
              className="px-4 py-2 text-xs font-bold rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isVerifying || !senhaInput.trim()}
              className="px-5 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 transition shadow-md shadow-amber-500/20 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1.5"
            >
              {isVerifying ? 'Validando...' : 'Confirmar e Liberar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

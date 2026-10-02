// src/components/controleGoteiras/components/GoteirasSenhaModal.tsx
// Modal de Confirmação por Senha de Segurança para Módulo de Pluviometria e Goteiras

import React, { useState } from 'react';
import { ShieldCheck, Lock, X, Eye, EyeOff, AlertCircle } from 'lucide-react';

interface GoteirasSenhaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void | Promise<void>;
  acaoNome: string;
  descricao?: string;
  onLogTentativa?: (sucesso: boolean, acaoNome: string) => void;
}

export const SENHA_MESTRE_GOTEIRAS = '3Amcfrenadacg';

export const GoteirasSenhaModal: React.FC<GoteirasSenhaModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  acaoNome,
  descricao = 'Esta ação exige confirmação da senha de autorização do módulo.',
  onLogTentativa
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

    if (senhaInput === SENHA_MESTRE_GOTEIRAS) {
      if (onLogTentativa) {
        onLogTentativa(true, acaoNome);
      }
      setSenhaInput('');
      setErro(null);
      setIsVerifying(false);
      onClose();
      await onSuccess();
    } else {
      if (onLogTentativa) {
        onLogTentativa(false, acaoNome);
      }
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
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 flex items-center justify-center shrink-0">
              <Lock size={20} />
            </div>
            <div>
              <h3 className="text-base font-black text-white tracking-tight">
                Autorização de Segurança
              </h3>
              <p className="text-[11px] text-cyan-400 font-mono font-bold truncate max-w-[220px]">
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

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {descricao}
          </p>

          <div className="space-y-1.5">
            <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Digite a Senha *
            </label>
            <div className="relative flex items-center">
              <input
                type={showPassword ? 'text' : 'password'}
                autoFocus
                value={senhaInput}
                onChange={(e) => {
                  setSenhaInput(e.target.value);
                  if (erro) setErro(null);
                }}
                placeholder="Informe a senha de segurança"
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-mono text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-cyan-500 focus:outline-none pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(prev => !prev)}
                className="absolute right-3 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
                title={showPassword ? 'Ocultar senha' : 'Exibir senha'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {erro && (
              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-500 mt-1 animate-shake">
                <AlertCircle size={14} className="shrink-0" />
                <span>{erro}</span>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isVerifying}
              className="px-5 py-2 text-xs font-black rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white shadow-md shadow-cyan-600/20 active:scale-95 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck size={16} />
              <span>Confirmar</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

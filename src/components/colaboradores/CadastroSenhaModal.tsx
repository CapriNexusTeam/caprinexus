import React, { useState } from 'react';
import { ShieldCheck, Lock, X, Eye, EyeOff, AlertCircle } from 'lucide-react';

interface CadastroSenhaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void | Promise<void>;
  acaoNome: string;
  descricao?: string;
}

export const SENHA_MESTRE_CADASTRO = '3Amcfrenadacg';

export const CadastroSenhaModal: React.FC<CadastroSenhaModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  acaoNome,
  descricao = 'Esta ação exige confirmação da senha de autorização do sistema.',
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

    if (senhaInput.trim() === SENHA_MESTRE_CADASTRO) {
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
      className="fixed inset-0 z-[160] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div 
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-scale-up"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                Autorização de Segurança
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                {acaoNome}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            title="Fechar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {descricao}
          </p>

          <div className="space-y-1.5">
            <label 
              htmlFor="senha-cadastro-input" 
              className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider"
            >
              Digite a Senha de Autorização *
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Lock size={16} />
              </div>
              <input
                id="senha-cadastro-input"
                type={showPassword ? 'text' : 'password'}
                value={senhaInput}
                onChange={(e) => {
                  setSenhaInput(e.target.value);
                  if (erro) setErro(null);
                }}
                placeholder="Informe a senha de segurança"
                autoFocus
                className="w-full pl-9 pr-10 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition font-medium"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                title={showPassword ? 'Ocultar senha' : 'Exibir senha'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {erro && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs font-semibold animate-shake">
              <AlertCircle size={15} className="shrink-0" />
              <span>{erro}</span>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              disabled={isVerifying}
              className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isVerifying}
              className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-xl shadow-md shadow-indigo-600/20 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isVerifying ? (
                <span>Validando...</span>
              ) : (
                <>
                  <ShieldCheck size={14} />
                  <span>Autorizar Ação</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

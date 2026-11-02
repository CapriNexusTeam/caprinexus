// src/components/LoginView.tsx - Tela de Login Unificada Oficial Caprinexus
import React, { useState } from 'react';
import { 
  Lock, 
  User, 
  Eye, 
  EyeOff, 
  ArrowRight, 
  ShieldCheck, 
  AlertCircle, 
  HelpCircle,
  X
} from 'lucide-react';
import { TalosBrainLogo } from './TalosBrainLogo';

interface LoginViewProps {
  onLogin: (identifier: string, pass: string) => Promise<void>;
  onRequestAccess?: (username: string, pass: string, fullName?: string) => Promise<void>;
  loginError: string | null;
  clearError: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onLogin,
  loginError,
  clearError
}) => {
  const [showForgotModal, setShowForgotModal] = useState(false);
  
  // Campos de Login
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  
  // Estados Visuais
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();

    const cleanUser = identifier.trim();
    if (!cleanUser) {
      setLocalError('Por favor, informe seu usuário.');
      return;
    }
    if (!password) {
      setLocalError('Por favor, informe sua senha.');
      return;
    }

    setIsLoading(true);
    try {
      await onLogin(cleanUser, password);
    } catch (err: any) {
      const msg = err?.message || 'Erro ao efetuar login.';
      setLocalError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const errorMessage = localError || loginError;

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-slate-950 font-sans relative overflow-hidden select-none">
      
      {/* Background temático com overlay escuro homologado */}
      <div className="absolute inset-0 z-0 pointer-events-none" aria-hidden="true">
        <img 
          src="/roasted_coffee_beans.jpg" 
          alt="" 
          className="w-full h-full object-cover object-center opacity-30 scale-105 filter blur-[1px]"
        />
        <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/10 via-transparent to-slate-950/90"></div>
      </div>

      <div className="relative z-10 w-full max-w-md animate-in fade-in duration-300">
        
        {/* Card Principal de Autenticação */}
        <div className="bg-slate-900/90 backdrop-blur-md border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
          
          {/* Cabeçalho do Card */}
          <div className="text-center space-y-3">
            {/* Logo Central */}
            <div className="mx-auto w-20 h-20 rounded-2xl bg-slate-950/80 border border-slate-800 shadow-xl p-3 flex items-center justify-center relative group">
              <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-amber-500/20 to-blue-500/20 blur-sm group-hover:opacity-100 transition duration-500"></div>
              <TalosBrainLogo className="w-14 h-14 object-contain relative z-10" />
            </div>

            {/* Título Oficial */}
            <div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                CAPRI <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">NEXUS</span>
              </h1>
              <p className="text-xs text-slate-400 font-medium mt-1">
                Sistema Integrado de Gestão Operacional
              </p>
            </div>
          </div>

          {/* Mensagem de Erro com Ação Rápida */}
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-start gap-2.5 text-rose-300 text-xs animate-in fade-in duration-200">
              <AlertCircle size={18} className="text-rose-400 shrink-0 mt-0.5" />
              <div className="flex-1 space-y-1">
                <span className="font-semibold leading-relaxed block">{errorMessage}</span>
              </div>
            </div>
          )}

          {/* FORMULÁRIO EXCLUSIVO DE LOGIN */}
          <form onSubmit={handleSubmitLogin} className="space-y-4">
            
            {/* Campo Usuário */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                USUÁRIO *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <User size={16} />
                </div>
                <input
                  type="text"
                  value={identifier}
                  onChange={e => setIdentifier(e.target.value)}
                  placeholder="Ex: seu.usuario"
                  autoComplete="username"
                  className="w-full text-xs pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                  required
                />
              </div>
            </div>

            {/* Campo Senha */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                  SENHA *
                </label>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(true)}
                  className="text-[11px] text-amber-400/90 hover:text-amber-300 transition-colors font-medium cursor-pointer"
                >
                  Esqueceu a senha?
                </button>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <Lock size={16} />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="w-full text-xs pl-10 pr-10 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-white cursor-pointer"
                  tabIndex={-1}
                  aria-label={showPassword ? 'Ocultar senha' : 'Exibir senha'}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {/* Botão Entrar */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-blue-600/30 transition flex items-center justify-center gap-2 cursor-pointer active:scale-98 disabled:opacity-50 mt-2"
            >
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <>
                  <span className="uppercase tracking-wider">ENTRAR NO SISTEMA</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>

          </form>

          {/* Rodapé Padronizado da Marca Caprinexus */}
          <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5 text-slate-400">
              <ShieldCheck size={14} className="text-emerald-500" />
              <span className="text-[11px] font-semibold">Acesso Seguro</span>
            </span>
            <span className="font-sans font-black tracking-widest uppercase text-slate-300 text-xs">
              CAPRINEXUS
            </span>
          </div>

        </div>

      </div>

      {/* Modal / Dialog de Ajuda: Esqueci Minha Senha */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4 text-slate-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-amber-400">
                <HelpCircle size={18} />
                <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                  Redefinição de Senha
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition cursor-pointer"
                aria-label="Fechar"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 text-xs leading-relaxed text-slate-300">
              <p>
                Para sua segurança operacional, a redefinição de senhas do sistema Caprinexus é realizada com auxílio do administrador da plataforma.
              </p>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                <span className="font-bold text-white block">Como proceder:</span>
                <p className="text-slate-400">
                  1. Solicite o reset temporário diretamente ao administrador da sua unidade.
                </p>
                <p className="text-slate-400">
                  2. O administrador redefinirá sua senha para a senha padrão temporária (<strong className="text-amber-400 font-mono">0000</strong>).
                </p>
                <p className="text-slate-400">
                  3. Acesse com seu usuário e a senha <strong className="text-amber-400 font-mono">0000</strong> para cadastrar sua nova senha definitiva no primeiro acesso.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowForgotModal(false)}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs uppercase tracking-wider transition cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}

    </div>
  );
};

export default LoginView;

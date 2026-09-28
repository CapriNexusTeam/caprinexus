// src/components/LoginView.tsx - Tela de Login e Solicitação de Acesso Oficial CAPRI NEXUS
import React, { useState } from 'react';
import { 
  Building2, 
  Lock, 
  User, 
  Eye, 
  EyeOff, 
  ArrowRight, 
  ShieldCheck, 
  AlertCircle, 
  CheckCircle2, 
  UserPlus,
  KeyRound,
  LogIn
} from 'lucide-react';
import { TalosBrainLogo } from './TalosBrainLogo';

interface LoginViewProps {
  onLogin: (identifier: string, pass: string) => Promise<void>;
  onRequestAccess: (username: string, pass: string, fullName?: string) => Promise<void>;
  loginError: string | null;
  clearError: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onLogin,
  onRequestAccess,
  loginError,
  clearError
}) => {
  const [mode, setMode] = useState<'login' | 'request'>('login');
  
  // Campos de Login
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  
  // Campos de Solicitação de Acesso
  const [newUsername, setNewUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  // Estados Visuais
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSwitchMode = (newMode: 'login' | 'request') => {
    setMode(newMode);
    setLocalError(null);
    clearError();
  };

  const handleSubmitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();

    if (!identifier.trim()) {
      setLocalError('Por favor, informe seu usuário ou e-mail.');
      return;
    }
    if (!password) {
      setLocalError('Por favor, informe sua senha.');
      return;
    }

    setIsLoading(true);
    try {
      await onLogin(identifier.trim(), password);
    } catch (err: any) {
      setLocalError(err?.message || 'Erro ao efetuar login.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmitRequestAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();

    const cleanUser = newUsername.trim().toLowerCase().replace(/\s+/g, '.');
    if (!cleanUser || cleanUser.length < 3) {
      setLocalError('O nome de usuário deve ter pelo menos 3 caracteres.');
      return;
    }
    if (!newPassword || newPassword.length < 3) {
      setLocalError('A senha deve ter pelo menos 3 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setLocalError('As senhas digitadas não coincidem.');
      return;
    }

    setIsLoading(true);
    try {
      await onRequestAccess(cleanUser, newPassword, fullName.trim() || undefined);
    } catch (err: any) {
      setLocalError(err?.message || 'Erro ao solicitar acesso.');
    } finally {
      setIsLoading(false);
    }
  };

  const errorMessage = localError || loginError;

  return (
    <div className="min-h-screen w-full relative flex flex-col items-center justify-start p-4 py-6 sm:py-10 select-none overflow-y-auto bg-slate-950 font-sans custom-scroll">
      
      {/* Background Cinematográfico Fixo de Grãos de Café */}
      <div className="fixed inset-0 z-0 pointer-events-none welcome-background-art">
        <img 
          src="/roasted_coffee_beans.jpg" 
          alt="Café Especial Capricornio" 
          className="w-full h-full object-cover object-center opacity-35 scale-105"
        />
        <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-xs"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/10 via-slate-950/60 to-slate-950/95"></div>
      </div>

      {/* Card Central Glassmorphism - Inicia no topo e expande para baixo */}
      <div className="relative z-10 w-full max-w-md bg-slate-900/90 backdrop-blur-xl border border-slate-800/90 rounded-3xl shadow-2xl p-6 sm:p-8 space-y-6 my-2 sm:my-4 animate-in fade-in zoom-in-95 duration-300">
        
        {/* Cabeçalho da Marca */}
        <div className="text-center space-y-3">
          
          {/* Logo Central */}
          <div className="mx-auto w-20 h-20 rounded-2xl bg-slate-950/80 border border-slate-800 shadow-xl p-3 flex items-center justify-center relative group">
            <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-amber-500/20 to-blue-500/20 blur-sm group-hover:opacity-100 transition duration-500"></div>
            <TalosBrainLogo className="w-14 h-14 object-contain relative z-10" />
          </div>

          <div>
            {/* Matriz Pré-definida Oficial */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] font-bold uppercase tracking-wider mb-1.5">
              <Building2 size={13} className="text-amber-400" />
              <span>Capricornio de Ourinhos • Matriz</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              CAPRI <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">NEXUS</span>
            </h1>
            <p className="text-xs text-slate-400 font-medium mt-0.5">
              Gestão Inteligente de Dados e Operações Industriais
            </p>
          </div>

        </div>

        {/* Abas Alternáveis: Entrar vs Solicitar Acesso (Completamente Claras e Intuitivas) */}
        <div className="space-y-2">
          <div className="grid grid-cols-2 p-1.5 bg-slate-950/90 rounded-2xl border border-slate-800/90 gap-1.5 shadow-inner">
            <button
              type="button"
              onClick={() => handleSwitchMode('login')}
              className={`py-2.5 px-3 rounded-xl transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer text-center ${
                mode === 'login'
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30 font-black ring-1 ring-blue-400/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900/60'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <LogIn size={15} />
                <span className="text-xs font-black tracking-wide">ENTRAR</span>
              </div>
              <span className={`text-[10px] ${mode === 'login' ? 'text-blue-100 font-medium' : 'text-slate-500'}`}>Já possuo acesso</span>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchMode('request')}
              className={`py-2.5 px-3 rounded-xl transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer text-center ${
                mode === 'request'
                  ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-lg shadow-amber-500/20 font-black ring-1 ring-amber-300/40'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900/60'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <UserPlus size={15} />
                <span className="text-xs font-black tracking-wide">SOLICITAR ACESSO</span>
              </div>
              <span className={`text-[10px] ${mode === 'request' ? 'text-amber-950 font-bold' : 'text-slate-500'}`}>Primeira vez aqui</span>
            </button>
          </div>

          {/* Dica de destaque para quem acessa pela 1ª vez */}
          {mode === 'login' && (
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between text-xs animate-in fade-in duration-200">
              <span className="text-[11px] text-amber-200/90 font-medium flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0"></span>
                Novo colaborador no sistema?
              </span>
              <button
                type="button"
                onClick={() => handleSwitchMode('request')}
                className="text-amber-400 hover:text-amber-300 font-bold text-xs underline cursor-pointer shrink-0 ml-2"
              >
                Solicitar Acesso aqui →
              </button>
            </div>
          )}
        </div>

        {/* Mensagem de Erro (Ex: "Usuário não cadastrado") */}
        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-start gap-2.5 text-rose-300 text-xs animate-in fade-in duration-200">
            <AlertCircle size={16} className="text-rose-400 shrink-0 mt-0.5" />
            <span className="font-semibold leading-relaxed">{errorMessage}</span>
          </div>
        )}

        {/* FORMULÁRIO 1: ENTRAR */}
        {mode === 'login' ? (
          <form onSubmit={handleSubmitLogin} className="space-y-4">
            
            {/* Usuário */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-300">
                Usuário ou E-mail *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <User size={16} />
                </div>
                <input
                  type="text"
                  value={identifier}
                  onChange={e => setIdentifier(e.target.value)}
                  placeholder="Ex: wilian ou seu.usuario"
                  autoComplete="username"
                  className="w-full text-xs pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                  required
                />
              </div>
            </div>

            {/* Senha */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-300">
                Senha *
              </label>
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
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {/* Botão Entrar */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-blue-600/30 transition flex items-center justify-center gap-2 cursor-pointer active:scale-98 disabled:opacity-50"
            >
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <>
                  <span>Entrar no Sistema</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>

            {/* Atalho para Solicitar Acesso */}
            <div className="pt-2 text-center">
              <p className="text-xs text-slate-400">
                Primeiro acesso?{' '}
                <button
                  type="button"
                  onClick={() => handleSwitchMode('request')}
                  className="text-amber-400 hover:text-amber-300 font-bold underline cursor-pointer"
                >
                  Solicitar Acesso aqui
                </button>
              </p>
            </div>

          </form>
        ) : (
          /* FORMULÁRIO 2: SOLICITAR ACESSO */
          <form onSubmit={handleSubmitRequestAccess} className="space-y-3.5">
            
            <div className="p-2.5 rounded-xl bg-blue-950/40 border border-blue-800/40 text-[11px] text-blue-300 leading-relaxed">
              💡 <strong>Acesso Inicial Controlado:</strong> Ao criar seu usuário, você entrará diretamente na Dashboard Inicial. A liberação dos módulos operacionais (como O.S, Almoxarifado, etc.) será autorizada pelo Administrador.
            </div>

            {/* Usuário Desejado */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-300">
                  Nome de Usuário *
                </label>
                <span className="text-[10px] text-amber-400 font-mono font-bold bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                  formato: primeiro.sobrenome
                </span>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <User size={15} />
                </div>
                <input
                  type="text"
                  value={newUsername}
                  onChange={e => {
                    const clean = e.target.value.toLowerCase().replace(/\s+/g, '.');
                    setNewUsername(clean);
                  }}
                  placeholder="Ex: marcos.silva ou joao.souza"
                  className="w-full text-xs pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 transition font-mono"
                  required
                />
              </div>
              <p className="text-[11px] text-slate-400 leading-tight">
                💡 O seu login deve conter nome e sobrenome separados por ponto (ex: <span className="text-amber-300 font-mono font-bold">carlos.silva</span>).
              </p>
            </div>

            {/* Nome Completo (Opcional) */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-300">
                Nome Completo (Opcional)
              </label>
              <input
                type="text"
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder="Ex: Marcos da Silva Santos"
                className="w-full text-xs px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 transition"
              />
            </div>

            {/* Senha */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-300">
                Senha *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <KeyRound size={15} />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  placeholder="Defina sua senha segura"
                  className="w-full text-xs pl-10 pr-10 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 transition"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-white cursor-pointer"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {/* Confirmar Senha */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-300">
                Confirmar Senha *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <KeyRound size={15} />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="Repita sua senha"
                  className="w-full text-xs pl-10 pr-10 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 transition"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-white cursor-pointer"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {/* Botão Solicitar */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/25 transition flex items-center justify-center gap-2 cursor-pointer active:scale-98 disabled:opacity-50 mt-3"
            >
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-slate-950/30 border-t-slate-950 rounded-full animate-spin"></div>
              ) : (
                <>
                  <UserPlus size={16} />
                  <span>Enviar Solicitação de Acesso</span>
                </>
              )}
            </button>

            {/* Voltar ao Login */}
            <div className="pt-1 text-center">
              <button
                type="button"
                onClick={() => handleSwitchMode('login')}
                className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
              >
                Já possui acesso? Clique para entrar
              </button>
            </div>

          </form>
        )}

        {/* Rodapé Seguro */}
        <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-500 font-mono">
          <span className="flex items-center gap-1">
            <ShieldCheck size={13} className="text-emerald-500" />
            <span>Acesso Seguro</span>
          </span>
          <span>Capricornio COFFEES</span>
        </div>

      </div>

    </div>
  );
};

export default LoginView;

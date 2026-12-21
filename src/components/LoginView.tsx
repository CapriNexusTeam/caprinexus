// src/components/LoginView.tsx - Tela de Login Unificada Oficial Caprinexus
// Permite login de usuários e solicitação de novo cadastro com pendência de liberação pelo administrador
import React, { useState } from 'react';
import { 
  Lock, 
  User, 
  Eye, 
  EyeOff, 
  ArrowRight, 
  ShieldCheck, 
  AlertCircle, 
  UserPlus,
  KeyRound,
  HelpCircle,
  X,
  CheckCircle2,
  BadgeCheck,
  QrCode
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
  onRequestAccess,
  loginError,
  clearError
}) => {
  // Modo de visualização: login direto ou cadastro de novo usuário
  const [viewMode, setViewMode] = useState<'login' | 'register'>('login');
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [registerSuccess, setRegisterSuccess] = useState(false);
  
  // Campos de Login
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  
  // Campos de Cadastro
  const [fullName, setFullName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  // Estados Visuais
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSlowConnection, setIsSlowConnection] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSwitchToRegister = () => {
    setViewMode('register');
    setLocalError(null);
    clearError();
    setRegisterSuccess(false);
    // Pré-preenche o usuário se já digitou algo no login
    if (identifier.trim() && !newUsername) {
      setNewUsername(identifier.trim().toLowerCase().replace(/\s+/g, '.'));
    }
  };

  const handleSwitchToLogin = () => {
    setViewMode('login');
    setLocalError(null);
    clearError();
    setRegisterSuccess(false);
  };

  const handleSubmitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();
    setIsSlowConnection(false);

    const cleanUser = identifier.trim().toLowerCase();
    if (!cleanUser) {
      setLocalError('Por favor, informe seu usuário.');
      return;
    }
    if (!password) {
      setLocalError('Por favor, informe sua senha.');
      return;
    }

    if (identifier !== cleanUser) {
      setIdentifier(cleanUser);
    }

    setIsLoading(true);
    let slowTimer: ReturnType<typeof setTimeout> | null = null;
    let timeoutTimer: ReturnType<typeof setTimeout> | null = null;

    try {
      // Feedback visual se a requisição passar de 4 segundos
      slowTimer = setTimeout(() => {
        setIsSlowConnection(true);
      }, 4000);

      // Controle de timeout explícito de 12 segundos
      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutTimer = setTimeout(() => {
          reject(new Error('TIMEOUT_EXCEEDED'));
        }, 12000);
      });

      await Promise.race([
        onLogin(cleanUser, password),
        timeoutPromise
      ]);
    } catch (err: any) {
      const msg = err?.message || '';
      if (
        msg === 'TIMEOUT_EXCEEDED' ||
        msg.includes('FIRESTORE_TIMEOUT') ||
        msg.includes('AUTH_TIMEOUT') ||
        msg.includes('demorou para responder') ||
        msg.includes('network') ||
        msg.includes('offline') ||
        msg.includes('timeout') ||
        msg.includes('unavailable') ||
        err?.code === 'auth/network-request-failed' ||
        err?.code === 'auth/timeout'
      ) {
        setLocalError('O servidor demorou para responder. Verifique sua conexão e tente novamente.');
      } else if (
        msg.includes('inativo') ||
        msg.includes('pendente') ||
        msg.includes('aguardando liberação') ||
        msg.includes('bloqueado')
      ) {
        setLocalError('Seu cadastro está inativo ou pendente de liberação pelo administrador.');
      } else {
        setLocalError(msg || 'Erro ao efetuar login.');
      }
    } finally {
      if (slowTimer) clearTimeout(slowTimer);
      if (timeoutTimer) clearTimeout(timeoutTimer);
      setIsSlowConnection(false);
      setIsLoading(false);
    }
  };

  const handleSubmitRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();

    if (!onRequestAccess) {
      setLocalError('A criação de conta não está habilitada no momento.');
      return;
    }

    const cleanUser = newUsername.trim().toLowerCase().replace(/^@+/, '').replace(/\s+/g, '.');
    if (!cleanUser || cleanUser.length < 3) {
      setLocalError('O nome de usuário deve ter pelo menos 3 caracteres.');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setLocalError('A senha deve ter no mínimo 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setLocalError('As senhas digitadas não coincidem.');
      return;
    }

    setIsLoading(true);
    try {
      await onRequestAccess(cleanUser, newPassword, fullName.trim() || undefined);
      setRegisterSuccess(true);
      setIdentifier(cleanUser);
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFullName('');
      // Volta para a tela de login após confirmação
      setTimeout(() => {
        setViewMode('login');
        setRegisterSuccess(false);
      }, 3500);
    } catch (err: any) {
      setLocalError(err?.message || 'Erro ao solicitar cadastro de usuário.');
    } finally {
      setIsLoading(false);
    }
  };

  const errorMessage = localError || loginError;

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-slate-100 dark:bg-slate-950 font-sans relative overflow-hidden transition-colors">
      {/* Fundo limpo do design system sem fotografia */}
      <div className="absolute inset-0 z-0 pointer-events-none" aria-hidden="true">
        <div className="absolute inset-0 bg-gradient-to-br from-slate-100 via-slate-100 to-slate-200 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/5 via-transparent to-transparent"></div>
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
                {viewMode === 'login' ? 'Sistema Integrado de Gestão Operacional' : 'Solicitação de Cadastro de Usuário'}
              </p>
            </div>
          </div>

          {/* Banner de Acesso via QR Code Patrimonial */}
          {typeof window !== 'undefined' && Boolean(sessionStorage.getItem('redirect_after_login') || localStorage.getItem('redirect_after_login')) && (
            <div className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-start gap-2.5 text-amber-200 text-xs animate-in fade-in">
              <QrCode size={18} className="text-amber-400 shrink-0 mt-0.5" />
              <div className="flex-1 space-y-0.5">
                <span className="font-bold text-amber-300 block">Acesso via QR Code Patrimonial</span>
                <span className="text-[11px] text-slate-300 leading-relaxed block">
                  Identifique-se com seu login para abrir a Ficha Técnica e Histórico deste ativo no seu dispositivo.
                </span>
              </div>
            </div>
          )}

          {/* Mensagem de Erro com Ação Rápida */}
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-start gap-2.5 text-rose-300 text-xs animate-in fade-in duration-200">
              <AlertCircle size={18} className="text-rose-400 shrink-0 mt-0.5" />
              <div className="flex-1 space-y-1">
                <span className="font-semibold leading-relaxed block">{errorMessage}</span>
                {viewMode === 'login' && errorMessage.toLowerCase().includes('não cadastrado') && (
                  <button
                    type="button"
                    onClick={handleSwitchToRegister}
                    className="text-amber-400 hover:text-amber-300 font-bold underline cursor-pointer text-[11px] block mt-1"
                  >
                    Deseja solicitar a criação do seu usuário agora?
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Mensagem de Sucesso no Cadastro */}
          {registerSuccess && (
            <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-start gap-2.5 text-emerald-300 text-xs animate-in fade-in duration-200">
              <CheckCircle2 size={18} className="text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <span className="font-bold block">Solicitação enviada com sucesso!</span>
                <span className="leading-relaxed block">
                  Seu cadastro foi registrado e está <strong className="text-amber-300">aguardando liberação pelos administradores</strong> na Gestão de Usuários e Acessos.
                </span>
                <button
                  type="button"
                  onClick={handleSwitchToLogin}
                  className="text-xs text-emerald-400 hover:text-emerald-300 underline font-semibold mt-1 inline-block cursor-pointer"
                >
                  Ir para tela de login
                </button>
              </div>
            </div>
          )}

          {/* FORMULÁRIO DE LOGIN */}
          {viewMode === 'login' ? (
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
                    onChange={e => setIdentifier(e.target.value.toLowerCase())}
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

              {/* Feedback discreto após 4 segundos de requisição */}
              {isLoading && isSlowConnection && (
                <p className="text-[11px] text-amber-400/90 text-center animate-pulse font-medium mt-1">
                  Conectando ao servidor, aguarde...
                </p>
              )}

              {/* Opção Direta: Criar seu usuário na tela de login */}
              {onRequestAccess && (
                <div className="pt-2 text-center">
                  <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 flex items-center justify-between gap-3 text-left">
                    <div className="min-w-0">
                      <span className="block text-xs font-bold text-slate-200">
                        Não possui usuário?
                      </span>
                      <span className="block text-[11px] text-slate-400 mt-0.5 truncate">
                        Crie sua conta para aprovação
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleSwitchToRegister}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 hover:text-amber-300 font-bold text-xs transition-all border border-amber-500/30 cursor-pointer shrink-0 active:scale-95 flex items-center gap-1.5"
                    >
                      <UserPlus size={14} />
                      <span>Cadastrar</span>
                    </button>
                  </div>
                </div>
              )}

            </form>
          ) : (
            /* FORMULÁRIO DE CADASTRO / SOLICITAÇÃO DE ACESSO */
            <form onSubmit={handleSubmitRegister} className="space-y-4 animate-in fade-in duration-200">

              <div className="p-3 rounded-xl bg-blue-950/40 border border-blue-800/60 text-blue-200 text-xs flex items-start gap-2">
                <BadgeCheck size={16} className="text-blue-400 shrink-0 mt-0.5" />
                <span>
                  Após o cadastro, sua conta ficará <strong>pendente de liberação</strong> pelo administrador na Gestão de Usuários.
                </span>
              </div>

              {/* Nome Completo */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                  NOME COMPLETO
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <User size={15} />
                  </div>
                  <input
                    type="text"
                    value={fullName}
                    onChange={e => {
                      setFullName(e.target.value);
                      if (!newUsername) {
                        const autoLogin = e.target.value.trim().toLowerCase().replace(/\s+/g, '.');
                        setNewUsername(autoLogin);
                      }
                    }}
                    placeholder="Ex: Gabriel Silva"
                    className="w-full text-xs pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 transition"
                  />
                </div>
              </div>

              {/* Nome de Usuário (Login) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                  LOGIN DO USUÁRIO *
                </label>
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
                    placeholder="Ex: gabriel.silva"
                    className="w-full text-xs pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 transition font-mono"
                    required
                  />
                </div>
                <p className="text-[10px] text-slate-500">
                  Identificador de acesso (em minúsculas, sem espaços).
                </p>
              </div>

              {/* Senha */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                  SENHA *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <KeyRound size={15} />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full text-xs pl-10 pr-10 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 transition"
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

              {/* Confirmar Senha */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                  CONFIRMAR SENHA *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <KeyRound size={15} />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="Repita a senha de acesso"
                    className="w-full text-xs pl-10 pr-10 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 transition"
                    required
                  />
                </div>
              </div>

              {/* Botão Cadastrar */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg shadow-amber-500/25 transition flex items-center justify-center gap-2 cursor-pointer active:scale-98 disabled:opacity-50 mt-2"
              >
                {isLoading ? (
                  <div className="w-5 h-5 border-2 border-slate-950/30 border-t-slate-950 rounded-full animate-spin"></div>
                ) : (
                  <>
                    <UserPlus size={16} />
                    <span>FINALIZAR CADASTRO</span>
                  </>
                )}
              </button>

              {/* Voltar ao Login */}
              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={handleSwitchToLogin}
                  className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
                >
                  Já possui acesso? Voltar para o login
                </button>
              </div>

            </form>
          )}

          {/* Rodapé Padronizado da Marca Caprinexus */}
          <div className="pt-3 border-t border-slate-800/80 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="flex items-center gap-1.5 text-slate-400">
                <ShieldCheck size={14} className="text-emerald-500" />
                <span className="text-[11px] font-semibold">Acesso Seguro</span>
              </span>
              <span className="font-sans font-black tracking-widest uppercase text-slate-300 text-xs">
                CAPRINEXUS
              </span>
            </div>
            <p className="text-[11px] text-slate-500 text-center">
              Acesso Oficial: <span className="text-slate-300 font-medium">capri-nexus.vercel.app</span>
            </p>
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

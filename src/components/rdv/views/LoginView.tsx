import React, { useState } from 'react';
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  ShieldCheck,
  User,
  ArrowRight,
  Plane,
  Building,
  CheckCircle2,
  UserPlus,
  Shield,
  AlertCircle
} from 'lucide-react';
import { ActiveUser, StorageService } from '../services/storage';

interface LoginViewProps {
  onLoginSuccess: (user: ActiveUser) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess }) => {
  const registeredUsers = StorageService.getUsers();

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  // Login states
  const [email, setEmail] = useState<string>('pedro.alcantara@empresa.com.br');
  const [password, setPassword] = useState<string>('••••••••');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Registration states (Always registers as Colaborador / Viajante)
  const [regName, setRegName] = useState<string>('');
  const [regEmail, setRegEmail] = useState<string>('');
  const [regDepartment, setRegDepartment] = useState<string>('Comercial & Vendas');
  const [regPassword, setRegPassword] = useState<string>('');
  const [regConfirmPassword, setRegConfirmPassword] = useState<string>('');

  // Sample profiles for quick testing
  const sampleProfiles: ActiveUser[] = registeredUsers.slice(0, 4);

  const handleQuickLogin = (profile: ActiveUser) => {
    setIsLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setTimeout(() => {
      const result = StorageService.createSession(profile.email, rememberMe);
      setIsLoading(false);
      if (result) {
        onLoginSuccess(result.user);
      } else {
        setErrorMessage('Esta conta está inativa ou bloqueada. Contate o administrador.');
      }
    }, 200);
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email.trim()) {
      setErrorMessage('Por favor, informe seu e-mail corporativo.');
      return;
    }

    if (!password.trim()) {
      setErrorMessage('Por favor, informe sua senha de acesso.');
      return;
    }

    setIsLoading(true);

    setTimeout(() => {
      const result = StorageService.createSession(email.trim(), rememberMe);
      setIsLoading(false);

      if (result) {
        onLoginSuccess(result.user);
      } else {
        const u = StorageService.getUserByEmail(email.trim());
        if (u && u.status === 'Inativo') {
          setErrorMessage('Sua conta foi desativada pelo Administrador. Acesso bloqueado.');
        } else {
          setErrorMessage('Credenciais inválidas ou erro ao autenticar no Capri Go.');
        }
      }
    }, 300);
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const cleanEmail = regEmail.trim().toLowerCase();
    const cleanName = regName.trim();

    if (!cleanName || !cleanEmail) {
      setErrorMessage('Nome completo e e-mail são obrigatórios.');
      return;
    }

    if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setErrorMessage('Informe um e-mail corporativo válido.');
      return;
    }

    if (regPassword.length < 6) {
      setErrorMessage('A senha deve possuir no mínimo 6 caracteres.');
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setErrorMessage('As senhas digitadas não coincidem.');
      return;
    }

    // Check if user already exists
    const existing = StorageService.getUserByEmail(cleanEmail);
    if (existing) {
      setErrorMessage(`Já existe uma conta cadastrada para o e-mail "${cleanEmail}". Faça login.`);
      return;
    }

    setIsLoading(true);

    setTimeout(() => {
      // Security rule: public registration ALWAYS creates a Colaborador (Viajante), never privileged roles
      const newUser = StorageService.registerUser({
        name: cleanName,
        email: cleanEmail,
        role: 'Colaborador',
        department: regDepartment.trim() || 'Geral',
        status: 'Ativo'
      });

      const sessionResult = StorageService.createSession(newUser.email, true);
      setIsLoading(false);

      if (sessionResult) {
        onLoginSuccess(sessionResult.user);
      } else {
        setSuccessMessage('Cadastro realizado! Faça login com seu e-mail.');
        setAuthMode('login');
        setEmail(cleanEmail);
      }
    }, 400);
  };

  return (
    <div className="min-h-screen bg-[#14080e] flex flex-col justify-center items-center p-4 sm:p-6 text-slate-100 relative overflow-hidden">
      {/* Background Ambient Glows */}
      <div className="absolute top-1/4 -left-32 w-96 h-96 bg-[#821a36]/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-[#a32247]/15 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10 space-y-5">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center p-2 rounded-2xl bg-[#200a16] border border-[#381123] shadow-lg mb-1 overflow-hidden">
            <img
              src="/assets/caprigo_logo.jpg"
              alt="CapriGo"
              className="h-12 sm:h-14 w-auto object-contain rounded-xl"
            />
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            {authMode === 'login' ? 'Acesso ao Capri Go' : 'Cadastro de Novo Viajante'}
          </h1>
          <p className="text-xs text-slate-400 max-w-xs mx-auto">
            {authMode === 'login'
              ? 'Gestão de despesas de viagens corporativas com leitura inteligente de notas fiscais'
              : 'Crie sua conta para lançar despesas de viagem e solicitar reembolsos'}
          </p>
        </div>

        {/* Tab Switcher: Login vs Cadastro */}
        <div className="flex items-center p-1 bg-[#1a0914] rounded-2xl border border-[#381123] text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setAuthMode('login');
              setErrorMessage(null);
            }}
            className={`flex-1 py-2.5 rounded-xl transition-all cursor-pointer ${
              authMode === 'login' ? 'bg-[#821a36] text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            Entrar na Conta
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('register');
              setErrorMessage(null);
            }}
            className={`flex-1 py-2.5 rounded-xl transition-all cursor-pointer ${
              authMode === 'register' ? 'bg-[#821a36] text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            Novo Cadastro
          </button>
        </div>

        {/* Card Principal */}
        <div className="bg-[#1c0914] rounded-2xl border border-[#381123] p-6 sm:p-7 shadow-xl space-y-4">
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-200 text-xs flex items-center gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3.5 rounded-xl bg-emerald-950/80 border border-emerald-800 text-emerald-200 text-xs flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>{successMessage}</span>
            </div>
          )}

          {authMode === 'login' ? (
            /* Formulário de Login */
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  E-mail Corporativo
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="seu.nome@empresa.com.br"
                    className="w-full text-xs sm:text-sm pl-10 pr-3 py-2.5 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#f4728f] transition-all"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-300">
                    Senha
                  </label>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Digite sua senha"
                    className="w-full text-xs sm:text-sm pl-10 pr-10 py-2.5 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#f4728f] transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-white p-0.5 rounded cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={e => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-[#381123] bg-[#280c1d] text-[#821a36] cursor-pointer"
                  />
                  <span>Lembrar meu acesso</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#821a36] to-[#a32247] hover:from-[#961e3f] hover:to-[#ba2752] text-white font-bold text-xs sm:text-sm shadow-md shadow-[#821a36]/40 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isLoading ? (
                  <span>Autenticando...</span>
                ) : (
                  <>
                    <span>Entrar no Sistema</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            /* Formulário de Cadastro de Novo Viajante */
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div className="p-2.5 rounded-xl bg-[#280c1d] border border-[#44152e] text-[11px] text-slate-300 flex items-start gap-2">
                <Shield className="w-4 h-4 text-[#f4728f] shrink-0 mt-0.5" />
                <p>
                  Cadastros públicos são criados com perfil de <strong>Viajante</strong> para prestação de contas. Perfis financeiros e administrativos são gerenciados internamente pelo ADM.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nome Completo *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={e => setRegName(e.target.value)}
                    placeholder="Ex: João Silveira"
                    className="w-full text-xs pl-10 pr-3 py-2.5 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#f4728f]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  E-mail Corporativo *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={e => setRegEmail(e.target.value)}
                    placeholder="seu.nome@empresa.com.br"
                    className="w-full text-xs pl-10 pr-3 py-2.5 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#f4728f]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Departamento / Setor
                </label>
                <div className="relative">
                  <Building className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={regDepartment}
                    onChange={e => setRegDepartment(e.target.value)}
                    placeholder="Ex: Comercial, Marketing, Operações..."
                    className="w-full text-xs pl-10 pr-3 py-2.5 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#f4728f]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Criar Senha *
                  </label>
                  <input
                    type="password"
                    required
                    value={regPassword}
                    onChange={e => setRegPassword(e.target.value)}
                    placeholder="Mínimo 6 dígitos"
                    className="w-full text-xs px-3 py-2.5 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#f4728f]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Confirmar Senha *
                  </label>
                  <input
                    type="password"
                    required
                    value={regConfirmPassword}
                    onChange={e => setRegConfirmPassword(e.target.value)}
                    placeholder="Repita a senha"
                    className="w-full text-xs px-3 py-2.5 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#f4728f]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full mt-2 py-3 rounded-xl bg-gradient-to-r from-[#821a36] to-[#a32247] hover:from-[#961e3f] text-white font-bold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isLoading ? (
                  <span>Criando conta...</span>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>Concluir Cadastro e Acessar</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Quick Demo Access Switcher */}
          <div className="pt-4 border-t border-[#381123] space-y-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block text-center">
              Acesso Rápido para Demonstração dos 3 Perfis
            </span>

            <div className="grid grid-cols-1 gap-2">
              {sampleProfiles.map(p => (
                <button
                  key={p.email}
                  type="button"
                  onClick={() => handleQuickLogin(p)}
                  className="w-full p-2.5 rounded-xl border border-[#381123] bg-[#240d1c] hover:bg-[#2e1024] hover:border-[#a32247] transition-all text-left flex items-center justify-between cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5">
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                      p.role === 'Administrador'
                        ? 'bg-purple-950 border border-purple-800 text-purple-300'
                        : p.role === 'Auditor Financeiro' || p.role === 'Gestor Aprovador'
                        ? 'bg-blue-950 border border-blue-800 text-blue-300'
                        : 'bg-[#3d1222] border border-[#631c38] text-[#f4728f]'
                    }`}>
                      {p.role === 'Administrador' ? (
                        <Shield className="w-3.5 h-3.5" />
                      ) : p.role === 'Auditor Financeiro' || p.role === 'Gestor Aprovador' ? (
                        <ShieldCheck className="w-3.5 h-3.5" />
                      ) : (
                        <Plane className="w-3.5 h-3.5" />
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-white group-hover:text-[#f4728f] transition-colors">
                        {p.name}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {p.role} · {p.department}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] text-[#f4728f] font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                    Entrar &rarr;
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

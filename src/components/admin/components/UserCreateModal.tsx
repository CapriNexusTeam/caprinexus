// src/components/admin/components/UserCreateModal.tsx
// Criação simplificada de novo usuário contendo apenas NOME COMPLETO e LOGIN
import React, { useState, useRef } from 'react';
import { X, UserPlus, User, KeyRound, AlertCircle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { createNewUserAccount } from '../../../rbac';
import { AppUser } from '../../../types';

interface UserCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (newUser: AppUser) => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error', title?: string, eventId?: string) => void;
}

export const UserCreateModal: React.FC<UserCreateModalProps> = ({
  isOpen,
  onClose,
  onCreated,
  addNotification
}) => {
  if (!isOpen) return null;

  const [nome, setNome] = useState('');
  const [login, setLogin] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isSavingRef.current || isSaving) return;

    const cleanNome = nome.trim();
    const cleanLogin = login.trim().toLowerCase().replace(/\s+/g, '.');

    if (!cleanNome || cleanNome.length < 2) {
      setError('Por favor, informe o nome completo do colaborador.');
      return;
    }
    if (!cleanLogin || cleanLogin.length < 3) {
      setError('O login deve conter no mínimo 3 caracteres (ex: nome.sobrenome).');
      return;
    }

    isSavingRef.current = true;
    setIsSaving(true);
    try {
      const result = await createNewUserAccount(cleanNome, cleanLogin);
      addNotification?.(
        `Usuário ${cleanLogin} criado com sucesso.`,
        'success',
        undefined,
        `user-create:${cleanLogin}`
      );
      onCreated(result.user);
      onClose();
    } catch (err: any) {
      const msg = err?.message || 'Falha ao cadastrar usuário.';
      setError(msg);
      addNotification?.(msg, 'error');
    } finally {
      setIsSaving(false);
      isSavingRef.current = false;
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-md overflow-hidden text-slate-800 dark:text-slate-100"
        onClick={e => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/40">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
              <UserPlus size={20} />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                Novo Usuário
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cadastro simplificado no sistema Caprinexus
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            aria-label="Fechar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-start gap-2 text-rose-300 text-xs">
              <AlertCircle size={16} className="text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Nome Completo */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              NOME COMPLETO *
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <User size={15} />
              </div>
              <input
                type="text"
                value={nome}
                onChange={e => {
                  setNome(e.target.value);
                  // Auto-sugere login a partir do nome se login estiver vazio
                  if (!login) {
                    const parts = e.target.value.trim().split(/\s+/);
                    if (parts.length >= 2) {
                      setLogin(`${parts[0]}.${parts[parts.length - 1]}`);
                    }
                  }
                }}
                placeholder="Ex: João da Silva"
                className="w-full text-xs pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                required
                autoFocus
              />
            </div>
          </div>

          {/* Login de Acesso */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              LOGIN (USUÁRIO) *
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <KeyRound size={15} />
              </div>
              <input
                type="text"
                value={login}
                onChange={e => setLogin(e.target.value.replace(/\s+/g, '.'))}
                placeholder="Ex: joao.silva"
                className="w-full text-xs pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                required
              />
            </div>
            <p className="text-[10px] text-slate-400">
              Utilizado para acessar o sistema (sem espaços).
            </p>
          </div>

          {/* Aviso de Regras Oficiais de Inicialização */}
          <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
              <ShieldAlert size={14} className="text-amber-500" />
              <span>Configurações Padrão de Inicialização:</span>
            </div>
            <ul className="list-disc list-inside space-y-0.5 text-[10px] text-slate-500 dark:text-slate-400 pt-0.5">
              <li>Status inicial: <strong className="text-amber-600 dark:text-amber-400">Pendente</strong> (requer liberação na aba Pendentes de Aprovação).</li>
              <li>Senha temporária padrão: <strong className="text-amber-600 dark:text-amber-400 font-mono">000000</strong>.</li>
              <li>O usuário será obrigado a cadastrar uma nova senha no primeiro acesso.</li>
            </ul>
          </div>

          {/* Botões de Ação */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider transition shadow-md shadow-amber-500/20 flex items-center gap-2 cursor-pointer disabled:opacity-50 active:scale-95"
            >
              {isSaving ? (
                <div className="w-4 h-4 border-2 border-slate-950/30 border-t-slate-950 rounded-full animate-spin" />
              ) : (
                <UserPlus size={15} />
              )}
              <span>{isSaving ? 'Cadastrando...' : 'Criar Usuário'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UserCreateModal;

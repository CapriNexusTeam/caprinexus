// src/components/admin/components/UserEditDataModal.tsx
// Edição simplificada dos dados cadastrais do usuário (Nome e Login)
import React, { useState, useEffect, useRef } from 'react';
import { X, Edit3, User, KeyRound, AlertCircle, Save } from 'lucide-react';
import { saveUserAccess, extractAllowedModulesFromUser, isMasterAdmin } from '../../../rbac';
import { AppUser } from '../../../types';

interface UserEditDataModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AppUser | null;
  onUpdated: (updatedUser: AppUser) => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error', title?: string, eventId?: string) => void;
}

export const UserEditDataModal: React.FC<UserEditDataModalProps> = ({
  isOpen,
  onClose,
  user,
  onUpdated,
  addNotification
}) => {
  const isMaster = user ? isMasterAdmin(user) : false;
  const [nome, setNome] = useState(user?.name || user?.username || '');
  const [login, setLogin] = useState(user?.username || '');
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setNome(user.name || user.username || '');
      setLogin(user.username || '');
      setError(null);
      isSavingRef.current = false;
    }
  }, [user]);

  if (!isOpen || !user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isSavingRef.current || isSaving) return;

    const cleanNome = nome.trim();
    const cleanLogin = login.trim().replace(/\s+/g, '.');

    if (!cleanNome || cleanNome.length < 2) {
      setError('Por favor, informe o nome completo do usuário.');
      return;
    }
    if (!cleanLogin || cleanLogin.length < 3) {
      setError('O login deve ter pelo menos 3 caracteres.');
      return;
    }

    isSavingRef.current = true;
    setIsSaving(true);
    try {
      const { allowedModules, specialCapabilities } = extractAllowedModulesFromUser(user);
      const result = await saveUserAccess(
        user.id,
        allowedModules,
        specialCapabilities,
        {
          name: cleanNome,
          username: cleanLogin
        }
      );

      addNotification?.(
        `Dados de ${cleanLogin} atualizados com sucesso.`,
        'success',
        undefined,
        `user-edit:${user.id}`
      );
      onUpdated(result.user);
      onClose();
    } catch (err: any) {
      const msg = err?.message || 'Falha ao salvar dados do usuário.';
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
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-500 border border-blue-500/20">
              <Edit3 size={20} />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                Editar Dados
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Informações cadastrais do colaborador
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
                onChange={e => setNome(e.target.value)}
                placeholder="Nome completo do usuário"
                className="w-full text-xs pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                required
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
                disabled={isMaster}
                placeholder="Ex: nome.sobrenome"
                className="w-full text-xs pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono disabled:opacity-60"
                required
              />
            </div>
            {isMaster ? (
              <p className="text-[10px] text-amber-500 font-semibold">
                O login do Administrador Master não pode ser alterado.
              </p>
            ) : (
              <p className="text-[10px] text-slate-400">
                Identificador de autenticação (sem espaços).
              </p>
            )}
          </div>

          {/* Botões */}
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
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs uppercase tracking-wider transition shadow-md shadow-blue-600/20 flex items-center gap-2 cursor-pointer disabled:opacity-50 active:scale-95"
            >
              {isSaving ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Save size={15} />
              )}
              <span>{isSaving ? 'Salvando...' : 'Salvar Dados'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UserEditDataModal;

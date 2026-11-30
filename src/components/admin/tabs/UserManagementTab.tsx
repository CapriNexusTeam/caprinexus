// src/components/admin/tabs/UserManagementTab.tsx
// Refatoração Estrutural Homologada de Gestão de Usuários e Permissões
// Mobile e Desktop 100% idênticos, fonte única da verdade e Read-After-Write

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { 
  Users, 
  UserPlus, 
  UserCheck, 
  Search, 
  Trash2, 
  Edit3, 
  ShieldCheck, 
  CheckCircle2, 
  XCircle, 
  Filter, 
  Lock, 
  KeyRound, 
  Mail, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  Power, 
  Eye, 
  AlertCircle, 
  Clock, 
  Sparkles,
  ChevronRight,
  MoreVertical
} from 'lucide-react';
import { Card, Spinner, Badge, Button } from '../../ui';
import { AppUser, UserRole } from '../../../types';
import { 
  ROLE_DISPLAY_NAMES,
  NAVIGATION_GROUPS,
  NAVIGATION_CONFIG,
  extractAllowedModulesFromUser,
  saveUserAccess,
  permanentlyDeleteUserAccount,
  resetUserPasswordToDefault,
  toggleUserStatus,
  approvePendingUser,
  approveModuleAccessRequest,
  rejectModuleAccessRequest,
  isMasterAdmin,
  effectiveAccess,
  getOperationalModules,
  getModuleLabel,
  ModuleAccessRequestItem
} from '../../../rbac';
import { useAuth } from '../../../context/AuthContext';
import { useData } from '../../../context/DataContext';
import { db } from '../../../services/firebaseConfig';
import { fetchUsersFromTurso } from '../../../services/tursoService';
import { 
  getUserSignature, 
  saveUserSignature, 
  removeUserSignature, 
  getEmailTemplate, 
  saveEmailTemplate, 
  copySignatureToClipboard 
} from '../../patioLogistica/signatureService';

import { UserAccessModal } from '../components/UserAccessModal';
import { UserCreateModal } from '../components/UserCreateModal';
import { UserEditDataModal } from '../components/UserEditDataModal';

export interface UserManagementTabProps {
  users: AppUser[];
  isLoading: boolean;
  logAction?: (action: string, details?: Record<string, any>) => void;
  addNotification?: (message: string, type?: 'success' | 'info' | 'error' | 'warning', title?: string, eventId?: string) => void;
  loadMore?: () => void;
  hasMore?: boolean;
}

export const UserManagementTab: React.FC<UserManagementTabProps> = ({
  users,
  isLoading,
  logAction,
  addNotification,
}) => {
  const { user: currentUser } = useAuth();
  const { usersLoadError } = useData();

  // Sub-abas oficiais: 1. Usuários Ativos | 2. Pendentes de Aprovação | 3. Assinaturas Digitais
  const [activeSubTab, setActiveSubTab] = useState<'cadastrados' | 'solicitacoes' | 'assinaturas'>('cadastrados');

  // Estados de Modais
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditDataModalOpen, setIsEditDataModalOpen] = useState(false);
  const [isAccessModalOpen, setIsAccessModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AppUser | null>(null);

  // Popover de ações aberto por ID do usuário
  const [activeActionMenuUserId, setActiveActionMenuUserId] = useState<string | null>(null);

  // Modal de Confirmação Seguro
  const [modalConfirm, setModalConfirm] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmText?: string;
    confirmColor?: 'amber' | 'rose';
    onConfirm: () => Promise<void>;
  }>({
    isOpen: false,
    title: '',
    description: '',
    confirmText: 'Confirmar',
    confirmColor: 'amber',
    onConfirm: async () => {}
  });

  // Filtros e Busca
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Ativo' | 'Inativo'>('ALL');
  const [sortOrder, setSortOrder] = useState<'ALPHA' | 'ALPHA_DESC' | 'NEWEST' | 'OLDEST'>('ALPHA');

  // Assinaturas Digitais e CapriFlow
  const [sigUserIdentifier, setSigUserIdentifier] = useState('default');
  const [currentSignature, setCurrentSignature] = useState(() => getUserSignature('default'));
  const [sigCopied, setSigCopied] = useState(false);
  const [emailTemplate, setEmailTemplate] = useState(() => getEmailTemplate());
  const [templateSaved, setTemplateSaved] = useState(false);

  // Fecha popover ao clicar fora
  useEffect(() => {
    const handleDocumentClick = () => {
      setActiveActionMenuUserId(null);
    };
    if (activeActionMenuUserId) {
      document.addEventListener('click', handleDocumentClick);
    }
    return () => {
      document.removeEventListener('click', handleDocumentClick);
    };
  }, [activeActionMenuUserId]);

  // Formata data e horário no padrão brasileiro (Rule 21)
  const formatBrazilianDateTime = (isoString?: string): string => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return '';
      const pad = (n: number) => n.toString().padStart(2, '0');
      const day = pad(d.getDate());
      const month = pad(d.getMonth() + 1);
      const year = d.getFullYear();
      const hours = pad(d.getHours());
      const mins = pad(d.getMinutes());
      return `${day}/${month}/${year} às ${hours}:${mins}`;
    } catch (_) {
      return '';
    }
  };

  // Identificação de Usuários Pendentes de Primeiro Acesso
  const isPendingUser = useCallback((u: AppUser): boolean => {
    return u.status === 'pending' || 
           u.status === 'AGUARDANDO_LIBERACAO' || 
           u.status === 'Pendente';
  }, []);

  // Cache local sincronizado do Turso para refletir permissões salvas imediatamente e após reload
  const [tursoUsersOverride, setTursoUsersOverride] = useState<Record<string, AppUser>>({});

  useEffect(() => {
    let active = true;
    fetchUsersFromTurso().then(tursoList => {
      if (!active || !Array.isArray(tursoList) || tursoList.length === 0) return;
      const nextMap: Record<string, AppUser> = {};
      tursoList.forEach((tu: any) => {
        if (tu?.id) nextMap[String(tu.id)] = tu as AppUser;
        if (tu?.username) nextMap[`uname:${String(tu.username).toLowerCase().trim()}`] = tu as AppUser;
      });
      setTursoUsersOverride(nextMap);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const mergedUsers = useMemo(() => {
    const byId = new Map<string, AppUser>();
    users.forEach(u => {
      const unameKey = u.username ? `uname:${u.username.toLowerCase().trim()}` : '';
      const tursoMatch = tursoUsersOverride[u.id] || (unameKey ? tursoUsersOverride[unameKey] : undefined);
      if (tursoMatch) {
        byId.set(u.id, {
          ...u,
          ...tursoMatch,
          id: u.id
        });
      } else {
        byId.set(u.id, u);
      }
    });
    Object.entries(tursoUsersOverride).forEach(([key, tu]) => {
      if (!key.startsWith('uname:') && tu?.id && !byId.has(tu.id)) {
        const existsByUsername = Array.from(byId.values()).some(
          existing => existing.username && tu.username && existing.username.toLowerCase().trim() === tu.username.toLowerCase().trim()
        );
        if (!existsByUsername) {
          byId.set(tu.id, tu);
        }
      }
    });
    return Array.from(byId.values());
  }, [users, tursoUsersOverride]);

  // Separação de Cadastrados (Ativos/Inativos)
  const registeredUsers = useMemo(() => {
    return mergedUsers.filter(u => !isPendingUser(u));
  }, [mergedUsers, isPendingUser]);

  // Novos usuários cadastrados aguardando liberação de primeiro acesso
  const pendingNewUsers = useMemo(() => {
    return mergedUsers.filter(u => isPendingUser(u));
  }, [mergedUsers, isPendingUser]);

  // Solicitações individuais de módulos feitas por usuários (via F6 ou atalho)
  const pendingModuleRequests = useMemo(() => {
    const list: { user: AppUser; request: ModuleAccessRequestItem }[] = [];
    mergedUsers.forEach(u => {
      if (Array.isArray(u.requestedModules)) {
        u.requestedModules
          .filter(r => r.status === 'PENDENTE')
          .forEach(r => {
            list.push({ user: u, request: r });
          });
      }
    });
    return list;
  }, [mergedUsers]);

  // Total de pendências consolidado (novos cadastros + solicitações de módulos)
  const totalPendingCount = pendingNewUsers.length + pendingModuleRequests.length;

  const pendingRequests = useMemo(() => {
    const seen = new Set<string>();
    const result: AppUser[] = [];

    mergedUsers.forEach(u => {
      const isPending = isPendingUser(u);
      const hasModuleRequest = Array.isArray(u.requestedModules) && u.requestedModules.some(r => r.status === 'PENDENTE');
      if (!isPending && !hasModuleRequest) return;
      const key = u.id || (u.username || '').toLowerCase().trim() || (u.email || '').toLowerCase().trim();
      if (!key || seen.has(key)) return;
      seen.add(key);
      result.push(u);
    });

    return result;
  }, [mergedUsers, isPendingUser]);

  // Lista Filtrada e Ordenada
  const filteredUsers = useMemo(() => {
    const baseList = activeSubTab === 'solicitacoes' ? pendingRequests : registeredUsers;
    const query = searchQuery.trim().toLowerCase();

    let list = baseList.filter(u => {
      // Busca por Nome ou Login
      const name = (u.name || '').toLowerCase();
      const login = (u.username || '').toLowerCase();
      const email = (u.email || '').toLowerCase();

      const matchesSearch = !query || name.includes(query) || login.includes(query) || email.includes(query);
      if (!matchesSearch) return false;

      // Filtro de status (apenas para cadastrados)
      if (activeSubTab === 'cadastrados' && statusFilter !== 'ALL') {
        if (u.status !== statusFilter) return false;
      }

      return true;
    });

    // Ordenação
    list.sort((a, b) => {
      if (sortOrder === 'ALPHA') {
        const nameA = (a.name || a.username || '').toLowerCase();
        const nameB = (b.name || b.username || '').toLowerCase();
        return nameA.localeCompare(nameB, 'pt-BR');
      }
      if (sortOrder === 'ALPHA_DESC') {
        const nameA = (a.name || a.username || '').toLowerCase();
        const nameB = (b.name || b.username || '').toLowerCase();
        return nameB.localeCompare(nameA, 'pt-BR');
      }
      return 0;
    });

    return list;
  }, [activeSubTab, pendingRequests, registeredUsers, searchQuery, statusFilter, sortOrder]);

  // Estatísticas Rápidas
  const stats = useMemo(() => {
    let admins = 0;
    let ativos = 0;
    let inativos = 0;

    registeredUsers.forEach(u => {
      if (u.role === 'admin' || isMasterAdmin(u)) admins++;
      if (u.status === 'Inativo') inativos++;
      else ativos++;
    });

    return {
      total: registeredUsers.length,
      admins,
      ativos,
      inativos,
      pendentes: totalPendingCount
    };
  }, [registeredUsers, totalPendingCount]);

  // Manipuladores de Ações
  const handleOpenEditData = (u: AppUser) => {
    setSelectedUser(u);
    setIsEditDataModalOpen(true);
  };

  const handleOpenAccess = (u: AppUser) => {
    setSelectedUser(u);
    setIsAccessModalOpen(true);
  };

  const handleResetPassword = (u: AppUser) => {
    setModalConfirm({
      isOpen: true,
      title: 'Redefinir Senha do Usuário',
      description: `Deseja redefinir a senha do usuário ${u.name || u.username} (@${u.username}) para a senha provisória padrão 000000?\n\nO usuário será obrigado a cadastrar uma nova senha definitiva no primeiro acesso.`,
      confirmText: 'Redefinir para 000000',
      confirmColor: 'amber',
      onConfirm: async () => {
        try {
          const result = await resetUserPasswordToDefault(u.id, currentUser?.name || 'Administrador', u);
          setTursoUsersOverride(prev => ({
            ...prev,
            [u.id]: { ...u, forcePasswordChange: true },
            ...(u.username ? { [`uname:${u.username.toLowerCase().replace(/^@+/, '').trim()}`]: { ...u, forcePasswordChange: true } } : {})
          }));
          addNotification?.(result.message, 'success', undefined, `user-pwd-reset:${u.id}`);
          logAction?.('USER_PASSWORD_RESET', { targetUserId: u.id, username: u.username });
        } catch (err: any) {
          addNotification?.(err?.message || 'Falha ao redefinir senha.', 'error');
        } finally {
          setModalConfirm(prev => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  const handleToggleStatus = (u: AppUser) => {
    const nextStatus = u.status === 'Ativo' ? 'Inativo' : 'Ativo';
    const actionLabel = nextStatus === 'Inativo' ? 'Inativar' : 'Ativar';

    setModalConfirm({
      isOpen: true,
      title: `${actionLabel} Usuário`,
      description: `Deseja alterar a situação de ${u.name || u.username} para "${nextStatus}"?`,
      confirmText: actionLabel,
      confirmColor: nextStatus === 'Inativo' ? 'rose' : 'amber',
      onConfirm: async () => {
        try {
          await toggleUserStatus(u.id, u.status, u);
          setTursoUsersOverride(prev => ({
            ...prev,
            [u.id]: { ...u, status: nextStatus },
            ...(u.username ? { [`uname:${u.username.toLowerCase().replace(/^@+/, '').trim()}`]: { ...u, status: nextStatus } } : {})
          }));
          addNotification?.(`Usuário ${u.username} agora está ${nextStatus}.`, 'success', undefined, `user-status:${u.id}`);
          logAction?.('USER_STATUS_TOGGLED', { targetUserId: u.id, newStatus: nextStatus });
        } catch (err: any) {
          addNotification?.(err?.message || 'Falha ao alterar status.', 'error');
        } finally {
          setModalConfirm(prev => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  const handleDeleteUser = (u: AppUser) => {
    setModalConfirm({
      isOpen: true,
      title: 'Excluir Usuário Definitivamente',
      description: `ATENÇÃO: Deseja excluir definitivamente o usuário ${u.name || u.username} (@${u.username})?\n\nEsta operação removerá a conta de todos os bancos, espelhos de autenticação e dispositivos em tempo real. Esta ação não pode ser desfeita.`,
      confirmText: 'Excluir Permanentemente',
      confirmColor: 'rose',
      onConfirm: async () => {
        try {
          const result = await permanentlyDeleteUserAccount(u.id, currentUser);
          addNotification?.(result.message, 'success', undefined, `user-delete:${u.id}`);
          logAction?.('USER_DELETED_PERMANENTLY', { targetUserId: u.id, username: u.username });
        } catch (err: any) {
          addNotification?.(err?.message || 'Falha ao excluir usuário.', 'error');
        } finally {
          setModalConfirm(prev => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  // 1. Aprovação individual de solicitação de módulo (via F6 ou tentativa de acesso)
  const handleApproveSingleModuleRequest = async (u: AppUser, moduleKey: string, moduleLabel?: string) => {
    try {
      await approveModuleAccessRequest(u.id, moduleKey);
      const label = moduleLabel || getModuleLabel(moduleKey);
      addNotification?.(`Acesso ao módulo "${label}" liberado com sucesso para ${u.username}!`, 'success', undefined, `user-module-approve:${u.id}:${moduleKey}`);
      logAction?.('USER_MODULE_ACCESS_APPROVED', { targetUserId: u.id, username: u.username, module: moduleKey });
    } catch (err: any) {
      addNotification?.(err?.message || 'Falha ao aprovar módulo.', 'error');
    }
  };

  // 2. Recusa individual de solicitação de módulo (remove a pendência e permite nova solicitação)
  const handleRejectSingleModuleRequest = (u: AppUser, moduleKey: string, moduleLabel?: string) => {
    const label = moduleLabel || getModuleLabel(moduleKey);
    setModalConfirm({
      isOpen: true,
      title: 'Recusar Solicitação de Acesso',
      description: `Deseja recusar a solicitação de acesso de ${u.name || u.username} (@${u.username}) para o módulo "${label}"?\n\nA solicitação será removida e o usuário poderá solicitá-la novamente se necessário.`,
      confirmText: 'Recusar Solicitação',
      confirmColor: 'rose',
      onConfirm: async () => {
        try {
          await rejectModuleAccessRequest(u.id, moduleKey);
          addNotification?.(`Solicitação para o módulo "${label}" de @${u.username} foi recusada.`, 'success', undefined, `user-module-reject:${u.id}:${moduleKey}`);
          logAction?.('USER_MODULE_ACCESS_REJECTED', { targetUserId: u.id, username: u.username, module: moduleKey });
        } catch (err: any) {
          addNotification?.(err?.message || 'Falha ao recusar solicitação.', 'error');
        } finally {
          setModalConfirm(prev => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  // 3. Aprovação de novo cadastro de usuário
  const handleApprovePending = async (u: AppUser) => {
    try {
      const pendingModules = (u.requestedModules || []).filter(r => r.status === 'PENDENTE');
      const moduleKeysToGrant = pendingModules.map(m => m.moduleKey);
      await approvePendingUser(u.id, moduleKeysToGrant);
      addNotification?.(`Usuário ${u.username} aprovado com sucesso!`, 'success', undefined, `user-approve:${u.id}`);
      logAction?.('USER_PENDING_APPROVED', { targetUserId: u.id, username: u.username });
      // Abre imediatamente o modal de acessos para o admin configurar
      setSelectedUser({ ...u, status: 'Ativo' });
      setIsAccessModalOpen(true);
    } catch (err: any) {
      addNotification?.(err?.message || 'Falha ao aprovar usuário.', 'error');
    }
  };

  // 4. Rejeição/exclusão de novo cadastro pendente
  const handleRejectPendingUser = (u: AppUser) => {
    handleDeleteUser(u);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      
      {/* NAVEGAÇÃO DE SUB-ABAS HOMOLOGADA (Sem a sub-aba redundante de Perfis) */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setActiveSubTab('cadastrados')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeSubTab === 'cadastrados'
              ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
              : 'bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-800'
          }`}
        >
          <Users size={16} />
          <span>1. Usuários Ativos</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
            activeSubTab === 'cadastrados' ? 'bg-slate-950 text-amber-400' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}>
            {registeredUsers.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('solicitacoes')}
          className={`relative flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeSubTab === 'solicitacoes'
              ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
              : 'bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-800'
          }`}
        >
          <Clock size={16} />
          <span>2. Pendentes de Aprovação</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
            activeSubTab === 'solicitacoes' ? 'bg-slate-950 text-amber-400' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}>
            {totalPendingCount}
          </span>
          {totalPendingCount > 0 && activeSubTab !== 'solicitacoes' && (
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse absolute -top-1 -right-1" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('assinaturas')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeSubTab === 'assinaturas'
              ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
              : 'bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-800'
          }`}
        >
          <Mail size={16} />
          <span>3. Assinaturas e Outlook</span>
        </button>
      </div>

      {/* ALERTA DE ERRO DE CARREGAMENTO / PERMISSÃO FIRESTORE */}
      {usersLoadError && mergedUsers.length <= 1 && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 flex items-start gap-3 text-xs sm:text-sm">
          <AlertCircle size={18} className="text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-rose-300">
              Não foi possível carregar os demais usuários do Firestore ({usersLoadError})
            </p>
            <p className="text-rose-200/80">
              As regras de leitura do Firestore em produção recusaram a consulta para esta sessão e a tabela do Turso ainda não foi populada. Faça login novamente (ou acesse uma vez com a conta William para sincronizar automaticamente todos os usuários para o Turso).
            </p>
          </div>
        </div>
      )}

      {/* CARDS INDICADORES */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Ativos</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
              <Users size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-800 dark:text-slate-100 font-mono mt-1">
            {stats.ativos}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Usuários operando no sistema</p>
        </div>

        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Administradores</span>
            <div className="p-2 rounded-xl bg-rose-500/10 text-rose-500">
              <ShieldCheck size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400 font-mono mt-1">
            {stats.admins}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Gestão irrestrita</p>
        </div>

        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Inativos</span>
            <div className="p-2 rounded-xl bg-slate-500/10 text-slate-500">
              <Power size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-600 dark:text-slate-400 font-mono mt-1">
            {stats.inativos}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Acesso bloqueado</p>
        </div>

        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Pendentes</span>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
              <Clock size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-blue-600 dark:text-blue-400 font-mono mt-1">
            {stats.pendentes}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Aguardando liberação</p>
        </div>
      </div>

      {/* SUB-ABA 1: USUÁRIOS ATIVOS (VISÃO PRINCIPAL) */}
      {activeSubTab === 'cadastrados' && (
        <div className="space-y-4">
          {/* BARRA DE BUSCA E BOTÃO + NOVO USUÁRIO */}
          <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex-1 flex items-center gap-2.5">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3.5 top-3 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Buscar por Nome ou Login..."
                  className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {/* Filtro Status */}
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value as any)}
                className="px-3 py-2 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer shrink-0"
              >
                <option value="ALL">Todos os Status</option>
                <option value="Ativo">Somente Ativos</option>
                <option value="Inativo">Somente Inativos</option>
              </select>

              {/* Ordenação */}
              <button
                type="button"
                onClick={() => setSortOrder(prev => prev === 'ALPHA' ? 'ALPHA_DESC' : 'ALPHA')}
                className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-amber-500 transition cursor-pointer shrink-0"
                title={sortOrder === 'ALPHA' ? 'Ordem A-Z (clique para Z-A)' : 'Ordem Z-A (clique para A-Z)'}
              >
                {sortOrder === 'ALPHA' ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider shadow-md shadow-amber-500/20 flex items-center justify-center gap-2 cursor-pointer shrink-0 active:scale-95 transition"
            >
              <UserPlus size={16} />
              <span>+ Novo Usuário</span>
            </button>
          </div>

          {/* TABELA DE USUÁRIOS ATIVOS COM CABEÇALHO FIXO E LINHAS DE GRADE COMPLETAS */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm bg-white dark:bg-slate-900">
            <div className="overflow-x-auto max-h-[580px] overflow-y-auto overscroll-contain">
              <table className="w-full min-w-[700px] text-xs sm:text-sm border-collapse border border-slate-200 dark:border-slate-800">
                {/* CABEÇALHO FIXO */}
                <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-950 backdrop-blur-xs text-[11px] font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider shadow-xs">
                  <tr>
                    <th className="border border-slate-200 dark:border-slate-800 px-4 py-3 text-left">
                      NOME
                    </th>
                    <th className="border border-slate-200 dark:border-slate-800 px-4 py-3 text-left">
                      LOGIN
                    </th>
                    <th className="border border-slate-200 dark:border-slate-800 px-4 py-3 text-center w-28">
                      STATUS
                    </th>
                    <th className="border border-slate-200 dark:border-slate-800 px-4 py-3 text-left">
                      MÓDULOS LIBERADOS
                    </th>
                    <th className="border border-slate-200 dark:border-slate-800 px-4 py-3 text-center w-20">
                      AÇÕES
                    </th>
                  </tr>
                </thead>

                {/* CORPO DA TABELA COM LINHAS DE GRADE COMPLETAS */}
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {isLoading && users.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center border border-slate-200 dark:border-slate-800">
                        <Spinner className="mx-auto" />
                        <p className="text-xs text-slate-400 mt-2">Carregando usuários do sistema...</p>
                      </td>
                    </tr>
                  ) : filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center border border-slate-200 dark:border-slate-800 text-slate-400 text-xs">
                        Nenhum usuário encontrado com os filtros selecionados.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map(u => {
                      const isMaster = isMasterAdmin(u);
                      const isAdmin = u.role === 'admin' || isMaster;
                      const access = effectiveAccess(u);
                      const operationalModules = getOperationalModules(access.allowedModules);
                      const isActionMenuOpen = activeActionMenuUserId === u.id;

                      return (
                        <tr 
                          key={u.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          {/* 1. NOME */}
                          <td className="border border-slate-200 dark:border-slate-800 px-4 py-3 font-bold text-slate-900 dark:text-white">
                            <div className="flex items-center gap-2">
                              {isAdmin ? (
                                <ShieldCheck size={16} className="text-rose-500 shrink-0" />
                              ) : (
                                <Users size={16} className="text-amber-500 shrink-0" />
                              )}
                              <span className="truncate max-w-[220px]">
                                {u.name || u.username}
                              </span>
                            </div>
                          </td>

                          {/* 2. LOGIN */}
                          <td className="border border-slate-200 dark:border-slate-800 px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                            @{u.username}
                          </td>

                          {/* 3. STATUS */}
                          <td className="border border-slate-200 dark:border-slate-800 px-4 py-3 text-center">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                              u.status === 'Inativo'
                                ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                                : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${u.status === 'Inativo' ? 'bg-slate-400' : 'bg-emerald-500'}`} />
                              {u.status === 'Inativo' ? 'Inativo' : 'Ativo'}
                            </span>
                          </td>

                          {/* 4. MÓDULOS LIBERADOS */}
                          <td className="border border-slate-200 dark:border-slate-800 px-4 py-3">
                            {isAdmin ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-black uppercase tracking-wider bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                                <Sparkles size={13} />
                                TODOS OS MÓDULOS (Administrador)
                              </span>
                            ) : (
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={`font-mono text-xs font-black px-2 py-0.5 rounded-md border ${
                                  operationalModules.length === 0
                                    ? 'text-slate-400 bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700'
                                    : 'text-amber-500 bg-amber-500/10 border-amber-500/20'
                                }`}>
                                  {operationalModules.length} {operationalModules.length === 1 ? 'módulo' : 'módulos'}
                                </span>
                                {access.specialCapabilities.length > 0 && (
                                  <span className="text-[10px] font-bold text-indigo-500 bg-indigo-500/10 px-1.5 py-0.5 rounded border border-indigo-500/20">
                                    +{access.specialCapabilities.length} aprovações
                                  </span>
                                )}
                              </div>
                            )}
                          </td>

                          {/* 5. AÇÕES (BOTÃO COM POPOVER LIMPO) */}
                          <td className="border border-slate-200 dark:border-slate-800 px-4 py-3 text-center relative">
                            <div className="relative inline-block text-left">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveActionMenuUserId(isActionMenuOpen ? null : u.id);
                                }}
                                className={`p-1.5 rounded-xl border transition cursor-pointer flex items-center justify-center font-bold text-xs ${
                                  isActionMenuOpen
                                    ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-md'
                                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                                }`}
                                title="Abrir Ações do Usuário"
                                aria-label="Ações do Usuário"
                              >
                                <span className="w-5 h-5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 font-black text-xs flex items-center justify-center border border-amber-500/30">
                                  !
                                </span>
                              </button>

                              {/* POPOVER DROPDOWN DAS 5 AÇÕES */}
                              {isActionMenuOpen && (
                                <div 
                                  className="absolute right-0 top-full mt-1.5 w-48 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl z-40 py-1.5 animate-in fade-in zoom-in-95 duration-150 text-left"
                                  onClick={e => e.stopPropagation()}
                                >
                                  {/* 1. Editar Dados */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuUserId(null);
                                      handleOpenEditData(u);
                                    }}
                                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                                  >
                                    <Edit3 size={14} className="text-blue-500" />
                                    <span>Editar Dados</span>
                                  </button>

                                  {/* 2. Editar Acessos */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuUserId(null);
                                      handleOpenAccess(u);
                                    }}
                                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                                  >
                                    <ShieldCheck size={14} className="text-amber-500" />
                                    <span>Editar Acessos</span>
                                  </button>

                                  {/* 3. Redefinir Senha */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuUserId(null);
                                      handleResetPassword(u);
                                    }}
                                    disabled={isMaster}
                                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer disabled:opacity-40"
                                  >
                                    <KeyRound size={14} className="text-indigo-500" />
                                    <span>Redefinir Senha (0000)</span>
                                  </button>

                                  {/* 4. Ativar / Inativar */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuUserId(null);
                                      handleToggleStatus(u);
                                    }}
                                    disabled={isMaster}
                                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer disabled:opacity-40"
                                  >
                                    <Power size={14} className={u.status === 'Ativo' ? 'text-amber-500' : 'text-emerald-500'} />
                                    <span>{u.status === 'Ativo' ? 'Inativar Usuário' : 'Ativar Usuário'}</span>
                                  </button>

                                  <div className="border-t border-slate-100 dark:border-slate-800 my-1" />

                                  {/* 5. Excluir Usuário */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuUserId(null);
                                      handleDeleteUser(u);
                                    }}
                                    disabled={isMaster}
                                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2.5 cursor-pointer disabled:opacity-40"
                                  >
                                    <Trash2 size={14} />
                                    <span>Excluir Usuário</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {/* Rodapé Informativo */}
            <div className="px-4 py-2.5 bg-slate-50/70 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>Exibindo {filteredUsers.length} usuários</span>
              <span>total de {registeredUsers.length} cadastrados</span>
            </div>
          </div>
        </div>
      )}

      {/* SUB-ABA 2: PENDENTES DE APROVAÇÃO */}
      {activeSubTab === 'solicitacoes' && (
        <div className="space-y-6">
          <div className="p-4 rounded-2xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-900/60 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Clock size={18} className="text-blue-500" />
              <div>
                <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-blue-900 dark:text-blue-200">
                  Solicitações Pendentes de Liberação
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Novos cadastros de colaboradores e solicitações de acesso a módulos via atalho F6 ou interface
                </p>
              </div>
            </div>
            <div className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30">
              {totalPendingCount} {totalPendingCount === 1 ? 'pendência' : 'pendências'}
            </div>
          </div>

          {totalPendingCount === 0 ? (
            <div className="p-12 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-400 text-xs sm:text-sm shadow-sm space-y-2">
              <CheckCircle2 size={32} className="mx-auto text-emerald-500/70 mb-2" />
              <p className="font-bold text-slate-700 dark:text-slate-300">Nenhuma solicitação pendente no momento.</p>
              <p className="text-[11px] text-slate-400">Todos os usuários e módulos solicitados estão devidamente processados.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* 1. SEÇÃO DE SOLICITAÇÕES DE MÓDULOS (F6 / ATALHO) */}
              {pendingModuleRequests.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 px-1">
                    <KeyRound size={16} className="text-amber-500" />
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      Solicitações de Acesso a Módulos ({pendingModuleRequests.length})
                    </h4>
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm bg-white dark:bg-slate-900">
                    <div className="overflow-x-auto max-h-[500px] overflow-y-auto overscroll-contain">
                      <table className="w-full min-w-[700px] text-xs sm:text-sm border-collapse border border-slate-200 dark:border-slate-800">
                        <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-950 text-[11px] font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                          <tr>
                            <th className="border border-slate-200 dark:border-slate-800 px-4 py-3 text-left">COLABORADOR</th>
                            <th className="border border-slate-200 dark:border-slate-800 px-4 py-3 text-left">LOGIN</th>
                            <th className="border border-slate-200 dark:border-slate-800 px-4 py-3 text-left">MÓDULO SOLICITADO</th>
                            <th className="border border-slate-200 dark:border-slate-800 px-4 py-3 text-center w-56">AÇÕES</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                          {pendingModuleRequests.map(({ user: u, request: req }) => {
                            const label = req.moduleLabel || getModuleLabel(req.moduleKey);
                            const formattedDate = formatBrazilianDateTime(req.requestedAt);

                            return (
                              <tr key={`${u.id}_${req.moduleKey}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                <td className="border border-slate-200 dark:border-slate-800 px-4 py-3 font-bold text-slate-900 dark:text-white">
                                  {u.name || u.username}
                                </td>
                                <td className="border border-slate-200 dark:border-slate-800 px-4 py-3 font-mono text-slate-600 dark:text-slate-300">
                                  @{u.username}
                                </td>
                                <td className="border border-slate-200 dark:border-slate-800 px-4 py-3">
                                  <div className="flex flex-col gap-0.5">
                                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-black text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/70 w-fit">
                                      <KeyRound size={13} className="text-indigo-500" />
                                      <span>{label}</span>
                                    </div>
                                    {formattedDate && (
                                      <span className="text-[10px] text-slate-400 pl-1">
                                        Pedido em: {formattedDate}
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="border border-slate-200 dark:border-slate-800 px-4 py-3 text-center">
                                  <div className="flex items-center justify-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleApproveSingleModuleRequest(u, req.moduleKey, label)}
                                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm cursor-pointer transition active:scale-95"
                                      title={`Aprovar acesso ao módulo "${label}"`}
                                    >
                                      <CheckCircle2 size={13} />
                                      <span>Aprovar Módulo</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleRejectSingleModuleRequest(u, req.moduleKey, label)}
                                      className="px-2.5 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-xs font-bold transition cursor-pointer flex items-center gap-1"
                                      title={`Recusar solicitação para "${label}"`}
                                    >
                                      <XCircle size={13} />
                                      <span>Recusar</span>
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 2. SEÇÃO DE NOVOS CADASTROS PENDENTES */}
              {pendingNewUsers.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 px-1">
                    <UserPlus size={16} className="text-amber-500" />
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      Novos Cadastros Aguardando Liberação ({pendingNewUsers.length})
                    </h4>
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm bg-white dark:bg-slate-900">
                    <div className="overflow-x-auto max-h-[500px] overflow-y-auto overscroll-contain">
                      <table className="w-full min-w-[700px] text-xs sm:text-sm border-collapse border border-slate-200 dark:border-slate-800">
                        <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-950 text-[11px] font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                          <tr>
                            <th className="border border-slate-200 dark:border-slate-800 px-4 py-3 text-left">NOME</th>
                            <th className="border border-slate-200 dark:border-slate-800 px-4 py-3 text-left">LOGIN</th>
                            <th className="border border-slate-200 dark:border-slate-800 px-4 py-3 text-center">SITUAÇÃO</th>
                            <th className="border border-slate-200 dark:border-slate-800 px-4 py-3 text-center w-56">AÇÕES DE APROVAÇÃO</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                          {pendingNewUsers.map(u => (
                            <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                              <td className="border border-slate-200 dark:border-slate-800 px-4 py-3 font-bold text-slate-900 dark:text-white">
                                {u.name || u.username}
                              </td>
                              <td className="border border-slate-200 dark:border-slate-800 px-4 py-3 font-mono text-slate-600 dark:text-slate-300">
                                @{u.username}
                              </td>
                              <td className="border border-slate-200 dark:border-slate-800 px-4 py-3 text-center">
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                  Aguardando Liberação Inicial
                                </span>
                              </td>
                              <td className="border border-slate-200 dark:border-slate-800 px-4 py-3 text-center">
                                <div className="flex items-center justify-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleApprovePending(u)}
                                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm cursor-pointer transition active:scale-95"
                                    title="Aprovar usuário e configurar acessos"
                                  >
                                    <CheckCircle2 size={13} />
                                    <span>Aprovar e Liberar</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRejectPendingUser(u)}
                                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                                    title="Rejeitar Cadastro"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              <div className="p-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>solicitações pendentes</span>
                <span>total de {pendingRequests.length} solicitações pendentes</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-ABA 3: ASSINATURAS DIGITAIS E OUTLOOK */}
      {activeSubTab === 'assinaturas' && (
        <Card className="p-5 sm:p-6 bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm rounded-2xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-rose-500/20 to-amber-500/20 text-rose-500 dark:text-rose-400 border border-rose-500/30">
                <Mail size={22} />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                  Assinaturas Digitais e Integração Outlook
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Gerenciamento da assinatura oficial dos colaboradores para preenchimento automático
                </p>
              </div>
            </div>
          </div>

          <div className="pt-5 space-y-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block uppercase">
                Selecione o Colaborador
              </span>
              <select
                value={sigUserIdentifier}
                onChange={e => {
                  setSigUserIdentifier(e.target.value);
                  setCurrentSignature(getUserSignature(e.target.value));
                }}
                className="w-full sm:w-80 px-3 py-2 text-xs font-bold rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                <option value="default">Padrão do Sistema (Luis Henrique)</option>
                {registeredUsers.map(u => (
                  <option key={u.id} value={u.email || u.username}>
                    {u.name || u.username} (@{u.username})
                  </option>
                ))}
              </select>

              {currentSignature?.signatureUrl ? (
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 max-w-md">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-2">Prévia da Assinatura:</span>
                  <img src={currentSignature.signatureUrl} alt="Assinatura" className="max-h-24 object-contain" />
                </div>
              ) : (
                <p className="text-xs text-slate-400">Nenhuma assinatura personalizada cadastrada para este usuário.</p>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* MODAL 1: EDITAR ACESSOS */}
      <UserAccessModal
        isOpen={isAccessModalOpen}
        onClose={() => setIsAccessModalOpen(false)}
        user={selectedUser}
        currentUser={currentUser}
        allUsers={registeredUsers}
        onSaved={updated => {
          setSelectedUser(updated);
          if (updated?.id) {
            setTursoUsersOverride(prev => {
              const next = { ...prev, [updated.id]: updated };
              if (updated.username) {
                next[`uname:${updated.username.toLowerCase().trim()}`] = updated;
              }
              return next;
            });
          }
        }}
        addNotification={addNotification}
      />

      {/* MODAL 2: CRIAR NOVO USUÁRIO */}
      <UserCreateModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={newUser => {
          setActiveSubTab('solicitacoes');
        }}
        addNotification={addNotification}
      />

      {/* MODAL 3: EDITAR DADOS */}
      <UserEditDataModal
        isOpen={isEditDataModalOpen}
        onClose={() => setIsEditDataModalOpen(false)}
        user={selectedUser}
        onUpdated={updated => {
          setSelectedUser(updated);
        }}
        addNotification={addNotification}
      />

      {/* MODAL DE CONFIRMAÇÃO SEGURO */}
      {modalConfirm.isOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setModalConfirm(prev => ({ ...prev, isOpen: false }))}
        >
          <div 
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl border ${
                modalConfirm.confirmColor === 'amber'
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-500'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-500'
              }`}>
                <ShieldCheck size={22} />
              </div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                {modalConfirm.title}
              </h3>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {modalConfirm.description}
            </p>

            <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setModalConfirm(prev => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={modalConfirm.onConfirm}
                className={`px-4 py-2 text-xs font-black uppercase tracking-wider text-white rounded-xl shadow-md transition cursor-pointer ${
                  modalConfirm.confirmColor === 'amber'
                    ? 'bg-amber-600 hover:bg-amber-500 text-slate-950'
                    : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {modalConfirm.confirmText || 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default UserManagementTab;

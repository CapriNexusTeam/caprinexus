import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { 
  Users, 
  UserPlus, 
  UserCheck,
  UserX,
  Search, 
  Trash2, 
  Edit3, 
  Shield, 
  ShieldCheck, 
  CheckCircle2, 
  XCircle, 
  Filter, 
  Briefcase, 
  Lock,
  Crown,
  KeyRound,
  Mail,
  FileCheck,
  Upload,
  RotateCcw,
  Copy,
  Check,
  Sparkles,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Power,
  Eye,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Clock
} from 'lucide-react';
import { Card, Spinner, Badge, Button } from '../../ui';
import { AppUser, UserRole } from '../../../types';
import { ROLE_DISPLAY_NAMES, getVisibleModules, SYSTEM_MODULES } from '../../../rbac';
import * as firebaseService from '../../../services/firebaseService';
import { auth, db } from '../../../services/firebaseConfig';
import { systemSyncService } from '../../../services/systemSyncService';
import { UserEditModal } from '../components/UserEditModal';
import { formatBrDate, formatBrDateTime } from '../../../utils/permissionNormalizer';
import { StandardDetailModal } from '../../common';
import { 
  getUserSignature, 
  saveUserSignature, 
  removeUserSignature, 
  getEmailTemplate, 
  saveEmailTemplate, 
  copySignatureToClipboard,
  DEFAULT_OFFICIAL_SIGNATURE
} from '../../patioLogistica/signatureService';
import { useAuth } from '../../../context/AuthContext';
import { StorageService } from '../../despesasViagem/services/storage';

export interface UserManagementTabProps {
  users: AppUser[];
  isLoading: boolean;
  logAction?: (action: string, details?: Record<string, any>) => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
  loadMore?: () => void;
  hasMore?: boolean;
}

export const UserManagementTab: React.FC<UserManagementTabProps> = ({
  users,
  isLoading,
  logAction,
  addNotification,
  loadMore,
  hasMore,
}) => {
  const { user: currentUser } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AppUser | null>(null);
  const [modalInitialSection, setModalInitialSection] = useState<'dados' | 'permissoes' | 'completa'>('completa');
  const [defaultRoleForNewUser, setDefaultRoleForNewUser] = useState<UserRole | undefined>(undefined);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Ativo' | 'Inativo'>('ALL');
  const [sortOrder, setSortOrder] = useState<'ALPHA' | 'ALPHA_DESC' | 'NEWEST' | 'OLDEST'>('ALPHA');
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  // Gestão de Assinaturas Digitais e Modelo Outlook (CapriFlow)
  const [sigUserIdentifier, setSigUserIdentifier] = useState('default');
  const [currentSignature, setCurrentSignature] = useState(() => getUserSignature('default'));
  const [sigCopied, setSigCopied] = useState(false);
  const [emailTemplate, setEmailTemplate] = useState(() => getEmailTemplate());
  const [templateSaved, setTemplateSaved] = useState(false);

  const handleSelectSigUser = (identifier: string) => {
    setSigUserIdentifier(identifier);
    setCurrentSignature(getUserSignature(identifier));
  };

  const handleUploadSignature = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      addNotification?.('Selecione uma imagem válida (PNG ou JPEG).', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        const foundUser = users.find(u => u.email === sigUserIdentifier || u.username === sigUserIdentifier);
        const name = foundUser?.username || foundUser?.email || sigUserIdentifier;
        saveUserSignature(sigUserIdentifier, dataUrl, name, foundUser?.cargo || foundUser?.specialty);
        setCurrentSignature(getUserSignature(sigUserIdentifier));
        addNotification?.(`Assinatura digital salva para ${name}!`, 'success');
        logAction?.('UPDATE_SIGNATURE', { user: sigUserIdentifier });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRestoreOfficialSig = () => {
    removeUserSignature(sigUserIdentifier);
    setCurrentSignature(getUserSignature(sigUserIdentifier));
    addNotification?.('Assinatura oficial de Luis Henrique restaurada!', 'info');
  };

  const handleCopySigToClipboard = async () => {
    if (!currentSignature?.signatureUrl) {
      addNotification?.('Nenhuma assinatura cadastrada para copiar.', 'info');
      return;
    }
    const success = await copySignatureToClipboard(currentSignature.signatureUrl);
    if (success) {
      setSigCopied(true);
      setTimeout(() => setSigCopied(false), 2500);
      addNotification?.('Assinatura copiada! Você pode colar (Ctrl+V) diretamente no Outlook.', 'success');
    } else {
      addNotification?.('Não foi possível copiar para a área de transferência.', 'error');
    }
  };

  const handleSaveTemplate = () => {
    saveEmailTemplate(emailTemplate);
    setTemplateSaved(true);
    setTimeout(() => setTemplateSaved(false), 2500);
    addNotification?.('Modelo de e-mail do Outlook salvo com sucesso!', 'success');
  };

  // Estatísticas globais do banco (evita 0 administradores por paginação)
  const [globalStats, setGlobalStats] = useState<{
    total: number | null;
    admins: number | null;
    manutencao: number | null;
    activeCount: number | null;
  }>({
    total: null,
    admins: null,
    manutencao: null,
    activeCount: null
  });

  React.useEffect(() => {
    let isMounted = true;
    const fetchGlobalCounts = async () => {
      try {
        const usersSnap = await db.collection('users').get();
        if (!isMounted) return;
        const seenKeys = new Set<string>();
        let admins = 0;
        let manutencao = 0;
        let activeCount = 0;
        let total = 0;

        usersSnap.forEach(doc => {
          const u = doc.data() as any;
          const key = (u.email || u.username || doc.id).toLowerCase().trim();
          if (u.sourceDocId && seenKeys.has(key)) return;
          if (seenKeys.has(key)) return;
          seenKeys.add(key);

          total++;
          if (u.role === 'admin') admins++;
          if (u.role === 'manutencao') manutencao++;
          if (u.status !== 'Inativo') activeCount++;
        });

        // Se a conta master wilianjcr não estiver explícita no snapshot mas existir nos users carregados ou logados
        if (admins === 0 && users.some(u => u.role === 'admin')) {
          admins = users.filter(u => u.role === 'admin').length;
        }

        setGlobalStats({ total, admins, manutencao, activeCount });
      } catch (err) {
        console.warn('[UserManagementTab] Aviso ao carregar contagens globais de usuários:', err);
      }
    };

    fetchGlobalCounts();
    return () => { isMounted = false; };
  }, [users.length]);

  // Segmentação de Sub-Aba: Usuários Cadastrados, Solicitações de Acesso, Perfis de Acesso e Assinaturas
  const [activeSubTab, setActiveSubTab] = useState<'cadastrados' | 'solicitacoes' | 'perfis' | 'assinaturas'>('cadastrados');

  const isPendingUser = useCallback((u: AppUser): boolean => {
    return u.status === 'pending' || 
           u.status === 'AGUARDANDO_LIBERACAO' || 
           u.status === 'Pendente';
  }, []);

  const registeredUsers = useMemo(() => {
    return users.filter(u => !isPendingUser(u));
  }, [users, isPendingUser]);

  const pendingRequests = useMemo(() => {
    // 1. Identificadores únicos dos usuários já cadastrados (para impedir duplicidade)
    const registeredKeys = new Set<string>();
    registeredUsers.forEach(u => {
      if (u.id) registeredKeys.add(u.id);
      if (u.username) registeredKeys.add(u.username.toLowerCase().trim());
      if (u.email) registeredKeys.add(u.email.toLowerCase().trim());
    });

    // 2. Filtra solicitações pendentes e deduplica por id/username/email
    const seenKeys = new Set<string>();
    const result: AppUser[] = [];

    users.forEach(u => {
      if (!isPendingUser(u)) return;

      const uid = u.id;
      const uname = (u.username || '').toLowerCase().trim();
      const uemail = (u.email || '').toLowerCase().trim();

      // Cruzamento: se já existe como usuário cadastrado, não deve entrar como pendente
      if (uid && registeredKeys.has(uid)) return;
      if (uname && registeredKeys.has(uname)) return;
      if (uemail && registeredKeys.has(uemail)) return;

      // Deduplicação interna da lista de pendentes
      const key = uid || uname || uemail;
      if (!key || seenKeys.has(key)) return;
      if (uname && seenKeys.has(uname)) return;
      if (uemail && seenKeys.has(uemail)) return;

      if (uid) seenKeys.add(uid);
      if (uname) seenKeys.add(uname);
      if (uemail) seenKeys.add(uemail);
      seenKeys.add(key);

      result.push(u);
    });

    return result;
  }, [users, isPendingUser, registeredUsers]);

  // Estatísticas combinadas do topo
  const stats = useMemo(() => {
    const loadedTotal = registeredUsers.length;
    const loadedAdmins = registeredUsers.filter((u) => u.role === 'admin').length;
    const loadedManutencao = registeredUsers.filter((u) => u.role === 'manutencao').length;
    const loadedActive = registeredUsers.filter((u) => u.status === 'Ativo').length;

    return {
      total: loadedTotal,
      admins: loadedAdmins > 0 ? loadedAdmins : (registeredUsers.length > 0 ? 1 : 0),
      manutencao: loadedManutencao,
      activeCount: loadedActive,
      isPaginated: hasMore || (globalStats.total !== null && loadedTotal < globalStats.total),
      loadedCount: loadedTotal,
      pendingCount: pendingRequests.length
    };
  }, [registeredUsers, pendingRequests, globalStats, hasMore]);

  // Filtragem e ordenação de usuários
  const filteredUsers = useMemo(() => {
    const baseList = activeSubTab === 'solicitacoes' ? pendingRequests : registeredUsers;

    const userIndexMap = new Map<string, number>();
    baseList.forEach((u, i) => userIndexMap.set(u.id, i));

    const getUserTimestamp = (u: AppUser, originalIndex: number): number => {
      const anyU = u as any;
      if (anyU.createdAt) {
        if (typeof anyU.createdAt === 'string') {
          const ms = new Date(anyU.createdAt).getTime();
          if (!isNaN(ms)) return ms;
        }
        if (typeof anyU.createdAt?.toMillis === 'function') return anyU.createdAt.toMillis();
        if (anyU.createdAt?.seconds) return anyU.createdAt.seconds * 1000;
        if (anyU.createdAt instanceof Date) return anyU.createdAt.getTime();
      }
      if (anyU.criadoEm) {
        const ms = new Date(anyU.criadoEm).getTime();
        if (!isNaN(ms)) return ms;
      }
      if (u.dataAdmissao) {
        const ms = new Date(u.dataAdmissao).getTime();
        if (!isNaN(ms)) return ms;
      }
      if (u.id && !isNaN(Number(u.id)) && Number(u.id) > 1000000) {
        return Number(u.id);
      }
      return originalIndex;
    };

    const list = baseList.filter((u) => {
      if (activeSubTab !== 'solicitacoes') {
        if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
        if (statusFilter !== 'ALL') {
          const isUserInactive = u.status === 'Inativo';
          if (statusFilter === 'Ativo' && isUserInactive) return false;
          if (statusFilter === 'Inativo' && !isUserInactive) return false;
        }
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchUsername = (u.username || '').toLowerCase().includes(q);
        const matchFullName = ((u as any).name || (u as any).displayName || '').toLowerCase().includes(q);
        const matchEmail = (u.email || '').toLowerCase().includes(q);
        const matchCargo = (u.cargo || u.specialty || '').toLowerCase().includes(q);
        const matchDept = (u.department || '').toLowerCase().includes(q);
        const matchRole = (ROLE_DISPLAY_NAMES[u.role] || u.role || '').toLowerCase().includes(q);
        if (!matchUsername && !matchFullName && !matchEmail && !matchCargo && !matchDept && !matchRole) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortOrder === 'ALPHA') {
        const nameA = (a.username || (a as any).name || a.email || '').toLowerCase();
        const nameB = (b.username || (b as any).name || b.email || '').toLowerCase();
        return nameA.localeCompare(nameB, 'pt-BR', { sensitivity: 'base' });
      }
      if (sortOrder === 'ALPHA_DESC') {
        const nameA = (a.username || (a as any).name || a.email || '').toLowerCase();
        const nameB = (b.username || (b as any).name || b.email || '').toLowerCase();
        return nameB.localeCompare(nameA, 'pt-BR', { sensitivity: 'base' });
      }
      const idxA = userIndexMap.get(a.id) ?? 0;
      const idxB = userIndexMap.get(b.id) ?? 0;
      const timeA = getUserTimestamp(a, idxA);
      const timeB = getUserTimestamp(b, idxB);

      if (sortOrder === 'NEWEST') {
        return timeB - timeA;
      }
      // 'OLDEST'
      return timeA - timeB;
    });
  }, [activeSubTab, registeredUsers, pendingRequests, roleFilter, statusFilter, searchQuery, sortOrder]);

  // Paginação Padronizada (12 registros por página)
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 12;

  useEffect(() => {
    setCurrentPage(1);
  }, [activeSubTab, roleFilter, statusFilter, searchQuery, sortOrder]);

  const totalPages = Math.ceil(filteredUsers.length / pageSize) || 1;
  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedUsers = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredUsers.slice(start, start + pageSize);
  }, [filteredUsers, safePage, pageSize]);

  const startIndex = filteredUsers.length > 0 ? (safePage - 1) * pageSize + 1 : 0;
  const endIndex = Math.min(safePage * pageSize, filteredUsers.length);

  // Estado para Modal de Detalhes do Usuário
  const [userParaDetalhes, setUserParaDetalhes] = useState<AppUser | null>(null);

  // Estado para Modal de Confirmação Homologado
  const [modalConfirm, setModalConfirm] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmText?: string;
    confirmColor?: 'rose' | 'amber' | 'emerald';
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    description: '',
    onConfirm: () => {}
  });

  const handleOpenCreate = (presetRole?: UserRole) => {
    setSelectedUser(null);
    setDefaultRoleForNewUser(presetRole);
    setModalInitialSection('completa');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (user: AppUser, section: 'dados' | 'permissoes' | 'completa' = 'completa') => {
    setSelectedUser(user);
    setDefaultRoleForNewUser(undefined);
    setModalInitialSection(section);
    setIsModalOpen(true);
  };

  const executarResetPassword = async (targetUser: AppUser) => {
    try {
      await firebaseService.updateUser(targetUser.id, {
        password: '000',
        senha: '000',
        forcePasswordChange: true
      } as any);

      // Atualiza catálogo local de contas para validação imediata
      try {
        const raw = localStorage.getItem('talos_registered_accounts_v2');
        if (raw) {
          const accounts = JSON.parse(raw);
          const idx = accounts.findIndex((a: any) => 
            a.user?.id === targetUser.id || 
            a.user?.username?.toLowerCase() === (targetUser.username || '').toLowerCase()
          );
          if (idx !== -1) {
            accounts[idx].passwordHash = '000';
            accounts[idx].user.forcePasswordChange = true;
            localStorage.setItem('talos_registered_accounts_v2', JSON.stringify(accounts));
          }
        }
      } catch (_) {}

      logAction?.('reset_password', {
        targetUserId: targetUser.id,
        targetUsername: targetUser.username,
        forcedDefault: true
      });

      addNotification?.(`Senha de ${targetUser.username || targetUser.email} redefinida para "000". O colaborador deverá alterá-la no primeiro acesso.`, 'success');
    } catch (err: any) {
      console.error(err);
      addNotification?.(`Erro ao redefinir senha: ${err.message || 'Falha na operação'}`, 'error');
    } finally {
      setModalConfirm(prev => ({ ...prev, isOpen: false }));
    }
  };

  const handleResetPasswordTo000 = (targetUser: AppUser) => {
    const name = targetUser.username || targetUser.email;
    setModalConfirm({
      isOpen: true,
      title: 'Redefinir Senha de Acesso',
      description: `Deseja realmente redefinir a senha do colaborador "${name}" para o padrão inicial "000"? No primeiro acesso, o sistema exigirá obrigatoriamente a definição de uma nova senha pessoal.`,
      confirmText: 'Redefinir para 000',
      confirmColor: 'amber',
      onConfirm: () => executarResetPassword(targetUser)
    });
  };

  const handleRejectRequest = (requestUser: AppUser) => {
    const name = (requestUser as any).name || requestUser.username || requestUser.email;
    setModalConfirm({
      isOpen: true,
      title: 'Recusar Solicitação de Acesso',
      description: `Deseja realmente recusar e remover a solicitação de acesso de "${name}"? O registro será excluído e o solicitante não terá acesso ao sistema.`,
      confirmText: 'Recusar e Excluir',
      confirmColor: 'rose',
      onConfirm: async () => {
        try {
          await firebaseService.deleteUser(requestUser.id);
          // Limpa do cache local
          try {
            const raw = localStorage.getItem('talos_registered_accounts_v2');
            if (raw) {
              const accounts = JSON.parse(raw).filter((a: any) => a.user?.id !== requestUser.id && a.user?.username !== requestUser.username);
              localStorage.setItem('talos_registered_accounts_v2', JSON.stringify(accounts));
            }
          } catch (_) {}
          addNotification?.(`Solicitação de "${name}" recusada com sucesso.`, 'info');
        } catch (err: any) {
          addNotification?.(`Erro ao recusar solicitação: ${err?.message || 'Falha na operação'}`, 'error');
        } finally {
          setModalConfirm(prev => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  const handleSaveUser = async (data: any) => {
    try {
      if (selectedUser) {
        // Atualização de usuário
        const updates: Partial<AppUser> = {};
        if (data.username !== selectedUser.username) updates.username = data.username;        if (data.name !== undefined) (updates as any).name = data.name;        if (data.collaboratorId !== undefined) (updates as any).collaboratorId = data.collaboratorId;        if (data.cargo !== undefined) (updates as any).cargo = data.cargo;        if (data.department !== undefined) (updates as any).department = data.department;        if (data.role !== selectedUser.role) updates.role = data.role;
        if (data.status !== selectedUser.status) updates.status = data.status;
        if (data.permissions) {
          updates.permissions = data.permissions;
          updates.useCustomPermissions = true;
        }
        if (data.password) {
          (updates as any).password = data.password;
        }
        if (data.forcePasswordChange !== undefined) {
          (updates as any).forcePasswordChange = data.forcePasswordChange;
        }
        if (data.rdvAccess !== undefined) {
          updates.rdvAccess = data.rdvAccess;
        }

        await firebaseService.updateUser(selectedUser.id, updates);

        // Sincronização com o registro de usuários do RDV
        try {
          if (data.rdvAccess) {
            StorageService.updateUserRdvAccess(selectedUser.email || selectedUser.username, data.rdvAccess);
          }
        } catch (_) {}

        // Sincronização direta em talos_registered_accounts_v2
        try {
          const raw = localStorage.getItem('talos_registered_accounts_v2');
          if (raw) {
            const accounts = JSON.parse(raw);
            const idx = accounts.findIndex((a: any) => 
              a.user?.id === selectedUser.id || 
              a.user?.username?.toLowerCase() === (selectedUser.username || '').toLowerCase()
            );
            if (idx !== -1) {
              accounts[idx].user = {
                ...accounts[idx].user,
                ...updates,
                useCustomPermissions: true,
                permissions: updates.permissions || accounts[idx].user.permissions
              };
              if (data.password) {
                accounts[idx].passwordHash = data.password;
              }
              if (data.forcePasswordChange !== undefined) {
                accounts[idx].user.forcePasswordChange = data.forcePasswordChange;
              }
              localStorage.setItem('talos_registered_accounts_v2', JSON.stringify(accounts));
            } else if (data.password) {
              accounts.push({
                user: {
                  ...selectedUser,
                  ...updates,
                  useCustomPermissions: true,
                  permissions: updates.permissions || selectedUser.permissions || {}
                },
                passwordHash: data.password
              });
              localStorage.setItem('talos_registered_accounts_v2', JSON.stringify(accounts));
            }
          }
        } catch (_) {}

        // Sincronização de sessão ativa se for o mesmo usuário
        try {
          const rawCurr = localStorage.getItem('talos_auth_user_v2');
          if (rawCurr) {
            const curr = JSON.parse(rawCurr);
            if (curr.id === selectedUser.id || curr.username?.toLowerCase() === (selectedUser.username || '').toLowerCase()) {
              const updatedCurr = {
                ...curr,
                ...updates,
                useCustomPermissions: true,
                permissions: updates.permissions || curr.permissions
              };
              localStorage.setItem('talos_auth_user_v2', JSON.stringify(updatedCurr));
            }
          }
        } catch (_) {}

        // Notificação reativa imediata via canal do sistema e evento local
        systemSyncService.publishSystemUpdate('PERMISSIONS', 'users', { userId: selectedUser.id, updates }).catch(() => {});
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('capri_permissions_updated', {
            detail: { userId: selectedUser.id, updates }
          }));
        }

        logAction?.('update_user', { username: selectedUser.username || selectedUser.email, role: data.role });
        addNotification?.('Atualização aplicada com sucesso.', 'success');
      } else {
        // Criação de novo usuário com validação de duplicidade
        const cleanUsername = (data.username || '').trim();
        const cleanEmail = (data.email || '').trim().toLowerCase();

        const alreadyExists = users.some(u => 
          (u.username && u.username.toLowerCase().trim() === cleanUsername.toLowerCase()) ||
          (u.email && u.email.toLowerCase().trim() === cleanEmail)
        );

        if (alreadyExists) {
          addNotification?.(`Já existe um colaborador cadastrado com o usuário "${cleanUsername}" ou e-mail "${cleanEmail}".`, 'error');
          return;
        }

        const newUserData: any = {          name: data.name || cleanUsername,          collaboratorId: data.collaboratorId,          department: data.department,          cargo: data.cargo,          username: cleanUsername,
          email: cleanEmail,
          role: data.role,
          status: data.status || 'Ativo',
          permissions: data.permissions || {},
          useCustomPermissions: true,
          password: data.password || '000',
          forcePasswordChange: data.forcePasswordChange !== undefined ? data.forcePasswordChange : true,
          rdvAccess: data.rdvAccess || { viajante: true, financeiro: false },
          createdAt: data.createdAt || new Date().toISOString()
        };

        const createdUser = await firebaseService.addUser(newUserData);

        // Sincronização com o registro de usuários do RDV
        try {
          if (data.rdvAccess) {
            StorageService.updateUserRdvAccess(data.email || data.username, data.rdvAccess);
          }
        } catch (_) {}

        // Adiciona ao catálogo local de contas
        try {
          const raw = localStorage.getItem('talos_registered_accounts_v2');
          const accounts = raw ? JSON.parse(raw) : [];
          accounts.push({
            user: {
              id: createdUser.id,
              username: data.username,
              email: data.email,
              role: data.role,
              status: data.status || 'Ativo',
              permissions: data.permissions || {},
              useCustomPermissions: true,
              forcePasswordChange: newUserData.forcePasswordChange
            },
            passwordHash: data.password || '000'
          });
          localStorage.setItem('talos_registered_accounts_v2', JSON.stringify(accounts));
        } catch (_) {}

        // Notifica revisão global
        systemSyncService.publishSystemUpdate('PERMISSIONS', 'users', { userId: createdUser.id }).catch(() => {});

        logAction?.('add_user', { username: data.username, role: data.role });
        addNotification?.('Atualização aplicada com sucesso.', 'success');
      }
    } catch (err: any) {
      console.error(err);
      addNotification?.('Não foi possível aplicar a atualização.', 'error');
      throw err;
    }
  };

  const executarExclusaoUsuario = async (user: AppUser) => {
    try {
      await firebaseService.deleteUser(user.id);

      // Limpeza de cache local de contas
      try {
        const raw = localStorage.getItem('talos_registered_accounts_v2');
        if (raw) {
          const accounts = JSON.parse(raw);
          const updated = accounts.filter((a: any) => a.user?.id !== user.id && a.user?.email !== user.email);
          localStorage.setItem('talos_registered_accounts_v2', JSON.stringify(updated));
        }
      } catch (_) {}

      logAction?.('delete_user', {
        email: user.email,
        username: user.username,
        userId: user.id,
        motivo: 'Exclusão definitiva permanente do banco de dados'
      });
      addNotification?.(`Colaborador ${user.username || user.email} excluído definitivamente do banco de dados.`, 'info');
    } catch (err: any) {
      console.error(err);
      addNotification?.(`Erro ao excluir: ${err.message || 'Falha na operação'}`, 'error');
    } finally {
      setModalConfirm(prev => ({ ...prev, isOpen: false }));
    }
  };

  const handleDeleteUser = (user: AppUser) => {
    const isSelf = Boolean(
      currentUser && (
        user.id === currentUser.id ||
        (user.email && currentUser.email && user.email.toLowerCase() === currentUser.email.toLowerCase()) ||
        (user.username && currentUser.username && user.username.toLowerCase() === currentUser.username.toLowerCase())
      )
    );
    if (isSelf) {
      addNotification?.('Você não pode excluir seu próprio usuário logado.', 'error');
      return;
    }
    const name = user.username || user.email;
    setModalConfirm({
      isOpen: true,
      title: 'Excluir Colaborador Definitivamente',
      description: `Tem certeza que deseja excluir permanentemente o cadastro do colaborador "${name}" do banco de dados? Esta ação é irreversível e removerá todas as permissões associadas.`,
      confirmText: 'Excluir Definitivamente',
      confirmColor: 'rose',
      onConfirm: () => executarExclusaoUsuario(user)
    });
  };

  const handleToggleStatus = async (user: AppUser) => {
    const isMaster = 
      user.username?.toLowerCase() === 'wilianjcr' || 
      user.username?.toLowerCase() === 'wilian' || 
      user.email.toLowerCase() === 'wilian@capricorniocoffees.com.br';

    if (isMaster) {
      addNotification?.('Não é permitido inativar a conta Administrador Master.', 'error');
      return;
    }

    const isSelf = Boolean(
      currentUser && (
        user.id === currentUser.id ||
        (user.email && currentUser.email && user.email.toLowerCase() === currentUser.email.toLowerCase()) ||
        (user.username && currentUser.username && user.username.toLowerCase() === currentUser.username.toLowerCase())
      )
    );
    if (isSelf) {
      addNotification?.('Não é permitido inativar seu próprio usuário administrador logado.', 'error');
      return;
    }

    const newStatus = user.status === 'Inativo' ? 'Ativo' : 'Inativo';
    const name = user.username || user.email;
    setUpdatingStatusId(user.id);

    try {
      await firebaseService.updateUser(user.id, { status: newStatus });

      // Atualiza catálogo local de contas
      try {
        const raw = localStorage.getItem('talos_registered_accounts_v2');
        if (raw) {
          const accounts = JSON.parse(raw);
          const idx = accounts.findIndex((a: any) => 
            a.user?.id === user.id || 
            a.user?.username?.toLowerCase() === (user.username || '').toLowerCase()
          );
          if (idx !== -1) {
            accounts[idx].user.status = newStatus;
            localStorage.setItem('talos_registered_accounts_v2', JSON.stringify(accounts));
          }
        }
      } catch (_) {}

      logAction?.('toggle_user_status', { userId: user.id, username: name, newStatus });
      addNotification?.(`Status de ${name} alterado para "${newStatus}".`, 'success');
    } catch (err: any) {
      console.error(err);
      addNotification?.(`Erro ao alterar status: ${err?.message || 'Falha'}`, 'error');
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const getRoleBadge = (u: AppUser) => {
    const isMasterUser = 
      u.username?.toLowerCase() === 'wilianjcr' || 
      u.username?.toLowerCase() === 'wilian' || 
      u.email.toLowerCase() === 'wilian@capricorniocoffees.com.br';

    if (isMasterUser) {
      return <Badge color="red">Master Admin</Badge>;
    }
    if (u.role === 'admin') {
      return <Badge color="red">Administrador</Badge>;
    }
    if (u.role === 'portaria') {
      return <Badge color="teal">Portaria</Badge>;
    }
    if (u.role === 'balanca') {
      return <Badge color="blue">Balança</Badge>;
    }
    if (u.role === 'armazem') {
      return <Badge color="orange">Armazém</Badge>;
    }
    if (u.role === 'qualidade') {
      return <Badge color="green">Qualidade</Badge>;
    }
    if (u.role === 'logistica') {
      return <Badge color="purple">Logística</Badge>;
    }
        if (u.role === 'control') {
      return <Badge color="purple">Controladoria</Badge>;
    }
    if (u.role === 'requester') {
      return <Badge color="gray">Solicitante</Badge>;
    }
    return <Badge color="gray">{ROLE_DISPLAY_NAMES[u.role] || 'Colaborador'}</Badge>;
  };

  return (
    <div className="space-y-6">
      {/* Seletor de Sub-Abas Homologado: Usuários, Solicitações, Perfis de Acesso e Assinaturas */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-3">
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
          <span>Usuários Cadastrados</span>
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
          <UserPlus size={16} />
          <span>Solicitações de Acesso</span>
          {pendingRequests.length > 0 && (
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-black ${
              activeSubTab === 'solicitacoes' ? 'bg-slate-950 text-amber-400' : 'bg-amber-500 text-slate-950 animate-pulse'
            }`}>
              {pendingRequests.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('perfis')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeSubTab === 'perfis'
              ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
              : 'bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-800'
          }`}
        >
          <Shield size={16} />
          <span>Perfis de Acesso</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
            activeSubTab === 'perfis' ? 'bg-slate-950 text-amber-400' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}>
            {Object.keys(ROLE_DISPLAY_NAMES).length}
          </span>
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
          <span>Assinaturas e Outlook</span>
        </button>
      </div>

      {/* 4 Cards de Indicadores do Topo (Clicáveis para Filtro Rápido) */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div
          onClick={() => {
            setActiveSubTab('cadastrados');
            setRoleFilter('ALL');
            setStatusFilter('ALL');
          }}
          title="Clique para exibir todos os colaboradores cadastrados"
          className={`p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border shadow-sm backdrop-blur-xs cursor-pointer transition-all hover:border-amber-500/50 ${
            activeSubTab === 'cadastrados' && roleFilter === 'ALL' && statusFilter === 'ALL'
              ? 'border-amber-500/50 ring-1 ring-amber-500/20'
              : 'border-slate-200/80 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Usuários</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
              <Users size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-800 dark:text-slate-100 font-mono mt-1">
            {stats.total}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {stats.isPaginated ? `${stats.loadedCount} de ${stats.total} carregados na tabela` : 'Cadastrados no sistema'}
          </p>
        </div>

        <div
          onClick={() => {
            setActiveSubTab('cadastrados');
            setRoleFilter(prev => prev === 'admin' ? 'ALL' : 'admin');
          }}
          title="Clique para filtrar somente Administradores"
          className={`p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border shadow-sm backdrop-blur-xs cursor-pointer transition-all hover:border-rose-500/50 ${
            activeSubTab === 'cadastrados' && roleFilter === 'admin'
              ? 'border-rose-500/60 ring-1 ring-rose-500/30'
              : 'border-slate-200/80 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Administradores</span>
            <div className="p-2 rounded-xl bg-rose-500/10 text-rose-500">
              <ShieldCheck size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400 font-mono mt-1">
            {stats.admins}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Acesso total e gestão</p>
        </div>

        <div
          onClick={() => {
            setActiveSubTab('cadastrados');
            setRoleFilter(prev => prev === 'manutencao' ? 'ALL' : 'manutencao');
          }}
          title="Clique para filtrar equipe de Manutenção e Operação"
          className={`p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border shadow-sm backdrop-blur-xs cursor-pointer transition-all hover:border-blue-500/50 ${
            activeSubTab === 'cadastrados' && roleFilter === 'manutencao'
              ? 'border-blue-500/60 ring-1 ring-blue-500/30'
              : 'border-slate-200/80 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Manutenção e Operação</span>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
              <Briefcase size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-blue-600 dark:text-blue-400 font-mono mt-1">
            {stats.manutencao}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Técnicos e operadores</p>
        </div>

        <div
          onClick={() => {
            setActiveSubTab('cadastrados');
            setStatusFilter(prev => prev === 'Ativo' ? 'ALL' : 'Ativo');
          }}
          title="Clique para filtrar somente Colaboradores Ativos"
          className={`p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border shadow-sm backdrop-blur-xs cursor-pointer transition-all hover:border-emerald-500/50 ${
            activeSubTab === 'cadastrados' && statusFilter === 'Ativo'
              ? 'border-emerald-500/60 ring-1 ring-emerald-500/30'
              : 'border-slate-200/80 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Colaboradores Ativos</span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500">
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-1">
            {stats.activeCount}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Com acesso ao sistema</p>
        </div>
      </div>

      {/* VISÃO 1 E 2: USUÁRIOS CADASTRADOS E SOLICITAÇÕES DE ACESSO */}
      {(activeSubTab === 'cadastrados' || activeSubTab === 'solicitacoes') && (
        <>
          {/* Barra de Filtros, Busca e Ação de Cadastro */}
          <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex-1 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
              {/* Campo de Busca */}
              <div className="relative flex-1 min-w-[220px]">
                <Search size={16} className="absolute left-3.5 top-3 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={activeSubTab === 'cadastrados' ? "Buscar por nome, login, cargo, setor ou perfil..." : "Buscar solicitação por nome ou login..."}
                  className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {/* Filtro de Papel e Status (apenas na aba de cadastrados) */}
              {activeSubTab === 'cadastrados' && (
                <>
                  <div className="flex items-center gap-2 shrink-0">
                    <Filter size={15} className="text-slate-400 hidden sm:block" />
                    <select
                      value={roleFilter}
                      onChange={(e) => setRoleFilter(e.target.value as any)}
                      className="px-3 py-2 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
                    >
                      <option value="ALL">Todos os Papéis</option>
                      {Object.entries(ROLE_DISPLAY_NAMES).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as any)}
                      className="px-3 py-2 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
                      title="Filtrar por situação cadastral"
                    >
                      <option value="ALL">Todos os Status</option>
                      <option value="Ativo">Somente Ativos</option>
                      <option value="Inativo">Somente Inativos</option>
                    </select>
                  </div>
                </>
              )}

              {/* Ordenação da Lista */}
              <div className="flex items-center gap-2 shrink-0">
                <ArrowUpDown size={15} className="text-slate-400 hidden sm:block" />
                <select
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as any)}
                  className="px-3 py-2 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
                  title="Critério de ordenação da visualização"
                >
                  <option value="ALPHA">Ordem alfabética (A → Z)</option>
                  <option value="ALPHA_DESC">Ordem alfabética (Z → A)</option>
                  <option value="NEWEST">Mais novo → mais antigo</option>
                  <option value="OLDEST">Mais antigo → mais novo</option>
                </select>
              </div>

              {(searchQuery.trim() !== '' || roleFilter !== 'ALL' || statusFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setRoleFilter('ALL');
                    setStatusFilter('ALL');
                  }}
                  className="px-2.5 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-xl transition-colors cursor-pointer shrink-0"
                  title="Limpar todos os filtros ativos"
                >
                  Limpar filtros
                </button>
              )}
            </div>

            {/* Botões de Ação */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleOpenCreate()}
                className="px-4 py-2 text-xs font-black uppercase tracking-wider text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-all shadow-md shadow-amber-500/20 flex items-center gap-2 cursor-pointer active:scale-95"
              >
                <UserPlus size={15} /> Novo Colaborador
              </button>
            </div>
          </div>

          {/* Tabela com Scroll Interno e Cabeçalho Alinhado */}
          <Card className="p-0 overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-md">
            <div className="overflow-x-auto max-h-[480px] overflow-y-auto overscroll-contain">
              <table className="w-full min-w-[700px] text-xs sm:text-sm border-collapse">
                <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-950/95 backdrop-blur-xs text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800 shadow-xs">
                  <tr className="divide-x divide-slate-200 dark:divide-slate-800/80">
                    <th className="px-4 py-3 text-left">
                      <button
                        type="button"
                        onClick={() => setSortOrder(prev => prev === 'ALPHA' ? 'ALPHA_DESC' : 'ALPHA')}
                        className="flex items-center gap-1.5 hover:text-amber-500 dark:hover:text-amber-400 transition-colors uppercase tracking-wider cursor-pointer group"
                        title="Clique para alternar ordenação alfabética (A-Z / Z-A)"
                      >
                        <span>{activeSubTab === 'cadastrados' ? 'Colaborador / Nome' : 'Solicitante / Nome'}</span>
                        <span className="p-1 rounded bg-slate-200 dark:bg-slate-800 group-hover:bg-amber-500/20 transition-colors">
                          {sortOrder === 'ALPHA' && <ArrowUp size={12} className="text-amber-500" />}
                          {sortOrder === 'ALPHA_DESC' && <ArrowDown size={12} className="text-amber-500" />}
                          {sortOrder !== 'ALPHA' && sortOrder !== 'ALPHA_DESC' && <ArrowUpDown size={12} className="text-slate-400" />}
                        </span>
                      </button>
                    </th>
                    <th className="px-4 py-3 text-center">{activeSubTab === 'cadastrados' ? 'Status' : 'Data da Solicitação'}</th>
                    <th className="px-4 py-3 text-center">{activeSubTab === 'cadastrados' ? 'Nível de Acesso' : 'Situação'}</th>
                    <th className="px-4 py-3 text-center">{activeSubTab === 'cadastrados' ? 'Ações Rápidas' : 'Ações de Aprovação'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {isLoading && users.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-12 text-center">
                        <Spinner className="mx-auto" />
                        <p className="text-xs text-slate-400 mt-2">Carregando usuários do sistema...</p>
                      </td>
                    </tr>
                  )}

                  {!isLoading && filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-12 text-center text-slate-400">
                        <Users size={28} className="mx-auto mb-2 opacity-40" />
                        <p className="font-bold text-sm text-slate-300">
                          {activeSubTab === 'cadastrados' ? 'Nenhum colaborador encontrado' : 'Nenhuma solicitação pendente'}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {activeSubTab === 'cadastrados' ? 'Tente ajustar os filtros ou cadastre um novo usuário.' : 'Todos os cadastros foram homologados pelos administradores.'}
                        </p>
                      </td>
                    </tr>
                  )}

                  {paginatedUsers.map((user) => {
                    const isMaster = 
                      user.username?.toLowerCase() === 'wilianjcr' || 
                      user.username?.toLowerCase() === 'wilian' || 
                      user.email.toLowerCase() === 'wilian@capricorniocoffees.com.br';
                    const isSelf = Boolean(
                      currentUser && (
                        user.id === currentUser.id ||
                        (user.email && currentUser.email && user.email.toLowerCase() === currentUser.email.toLowerCase()) ||
                        (user.username && currentUser.username && user.username.toLowerCase() === currentUser.username.toLowerCase())
                      )
                    );

                    if (activeSubTab === 'solicitacoes') {
                      return (
                        <tr
                          key={user.id}
                          onClick={() => handleOpenEdit(user, 'completa')}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-amber-500/20 text-amber-500 flex items-center justify-center font-bold text-xs uppercase shrink-0 border border-amber-500/40">
                                {user.username ? user.username.charAt(0) : '?'}
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 dark:text-slate-100 truncate">
                                  {(user as any).name || (user as any).displayName || user.username}
                                </div>
                                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                  Login: @{user.username}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3 text-center font-mono text-xs text-slate-600 dark:text-slate-300">
                            {formatBrDateTime((user as any).solicitadoEm || user.createdAt || (user as any).criadoEm)}
                          </td>

                          <td className="px-4 py-3 text-center">
                            <Badge color="yellow">Aguardando Liberação</Badge>
                          </td>

                          <td className="px-4 py-3 text-center border-l border-slate-100 dark:border-slate-800/80" onClick={e => e.stopPropagation()}>
                            <div className="flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(user, 'completa')}
                                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-all shadow-xs cursor-pointer active:scale-95"
                                title="Aprovar e conceder permissões para este colaborador"
                              >
                                <UserCheck size={14} />
                                <span>Aprovar e Configurar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRejectRequest(user)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 rounded-lg transition-colors cursor-pointer"
                                title="Recusar e excluir solicitação de acesso"
                              >
                                <UserX size={14} />
                                <span>Recusar</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    }

                    const displayName = (user as any).name || (user as any).displayName || user.username || (user.email && typeof user.email === 'string' ? user.email.split('@')[0] : 'Usuário');
                    const subtitleParts: string[] = [];
                    if (user.username) subtitleParts.push(`@${user.username}`);
                    if (user.cargo || user.specialty) subtitleParts.push(user.cargo || user.specialty || '');
                    else if (user.department) subtitleParts.push(user.department);

                    const visibleUserModules = getVisibleModules(user);

                    return (
                      <tr
                        key={user.id}
                        onClick={() => setUserParaDetalhes(user)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center font-bold text-xs uppercase text-slate-700 dark:text-slate-300 shrink-0 border border-slate-300 dark:border-slate-700">
                              {user.username ? user.username.charAt(0) : (user.email ? user.email.charAt(0) : '?')}
                            </div>
                            <div className="min-w-0">
                              <div className="font-black text-slate-900 dark:text-slate-100 flex items-center gap-1.5 truncate">
                                <span>{displayName}</span>
                                {isMaster && (
                                  <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-400 text-[9px] font-black uppercase border border-amber-500/40">
                                    Master
                                  </span>
                                )}
                                {isSelf && !isMaster && (
                                  <span className="px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-400 text-[9px] font-black uppercase border border-blue-500/40">
                                    Você
                                  </span>
                                )}
                              </div>
                              {subtitleParts.length > 0 && (
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                  {subtitleParts.join(' • ')}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Status Informativo Padronizado (Não Clicável na Linha) */}
                        <td className="px-4 py-3 text-center">
                          {(() => {
                            const isAtivo = user.status === 'Ativo';
                            const isInativo = user.status === 'Inativo';
                            return (
                              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold ${
                                isAtivo
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40'
                                  : isInativo
                                    ? 'bg-rose-500/15 text-rose-500 dark:text-rose-400 border border-rose-500/40'
                                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/40'
                              }`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${isAtivo ? 'bg-emerald-500' : isInativo ? 'bg-rose-500' : 'bg-amber-500'}`} />
                                <span>{isAtivo ? 'Ativo' : isInativo ? 'Inativo' : 'Não informado'}</span>
                              </span>
                            );
                          })()}
                        </td>

                        <td className="px-4 py-3 text-center border-l border-slate-100 dark:border-slate-800/80">
                          <div className="flex flex-col items-center gap-1">
                            {getRoleBadge(user)}
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                              {user.role === 'admin' || isMaster
                                ? 'Acesso Total'
                                : `${visibleUserModules.length} módulo(s) ativo(s)`}
                            </span>
                          </div>
                        </td>

                        {/* Ações Rápidas: Permissões Diretas, Editar Cadastro e Ver Detalhes */}
                        <td className="px-4 py-3 text-center border-l border-slate-100 dark:border-slate-800/80" onClick={e => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(user, 'permissoes')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors cursor-pointer shadow-xs"
                              title="Gerenciar permissões, módulos e subabas deste colaborador"
                            >
                              <Shield size={13} />
                              <span>Permissões</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(user, 'dados')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
                              title="Editar dados cadastrais, perfil e senha"
                            >
                              <Edit3 size={13} />
                              <span>Editar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setUserParaDetalhes(user)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900/80 border border-amber-200 dark:border-amber-800 rounded-lg transition-colors cursor-pointer"
                              title="Ver detalhes e permissões do colaborador"
                            >
                              <Eye size={13} className="text-amber-600 dark:text-amber-400" />
                              <span>Ver detalhes</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Rodapé Oficial da Tabela: Paginação Padronizada de 12 Registros por Página */}
            <div className="p-3.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
              <div>
                {activeSubTab === 'cadastrados' ? (
                  <>
                    Mostrando <strong>{filteredUsers.length === 0 ? 0 : startIndex}–{endIndex}</strong> de <strong>{filteredUsers.length}</strong> colaboradores
                    {filteredUsers.length !== registeredUsers.length && registeredUsers.length > 0 && (
                      <span className="text-slate-400 dark:text-slate-500 ml-1">
                        (filtrados de um total de {registeredUsers.length} cadastrados)
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    Mostrando <strong>{filteredUsers.length === 0 ? 0 : startIndex}–{endIndex}</strong> de <strong>{filteredUsers.length}</strong> solicitações
                    {filteredUsers.length !== pendingRequests.length && pendingRequests.length > 0 && (
                      <span className="text-slate-400 dark:text-slate-500 ml-1">
                        (filtradas de um total de {pendingRequests.length} solicitações pendentes)
                      </span>
                    )}
                  </>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={14} /> Anterior
                </button>
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  Página {safePage} de {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                >
                  Próxima <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </Card>
        </>
      )}

      {/* VISÃO 3: PERFIS DE ACESSO DO SISTEMA */}
      {activeSubTab === 'perfis' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Shield size={18} className="text-amber-500" />
                Perfis de Acesso e Módulos Padrão
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Consulte os perfis oficiais do Caprinexus, veja quantos colaboradores estão em cada perfil e filtre ou cadastre usuários rapidamente.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleOpenCreate()}
              className="px-4 py-2 text-xs font-black uppercase tracking-wider text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-all shadow-md shadow-amber-500/20 flex items-center gap-2 cursor-pointer self-start sm:self-auto"
            >
              <UserPlus size={15} /> Novo Colaborador
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(Object.entries(ROLE_DISPLAY_NAMES) as [UserRole, string][]).map(([roleKey, roleLabel]) => {
              const roleUsersCount = registeredUsers.filter(u => u.role === roleKey).length;
              const defaultModules = roleKey === 'admin' ? SYSTEM_MODULES : getVisibleModules(roleKey);

              return (
                <Card
                  key={roleKey}
                  className="p-4 flex flex-col justify-between bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm hover:border-amber-500/40 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
                          Perfil: {roleKey}
                        </span>
                        <h4 className="text-sm font-black text-slate-800 dark:text-slate-100 mt-0.5">
                          {roleLabel}
                        </h4>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 shrink-0">
                        {roleUsersCount} {roleUsersCount === 1 ? 'usuário' : 'usuários'}
                      </span>
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                        Módulos Padrão ({roleKey === 'admin' ? 'Todos liberados' : defaultModules.length}):
                      </span>
                      <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto pr-1">
                        {defaultModules.slice(0, 8).map(mod => (
                          <span
                            key={mod.id}
                            className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                          >
                            {mod.label}
                          </span>
                        ))}
                        {defaultModules.length > 8 && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                            +{defaultModules.length - 8} mais
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 mt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRoleFilter(roleKey);
                        setStatusFilter('ALL');
                        setActiveSubTab('cadastrados');
                      }}
                      className="flex-1 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer text-center"
                    >
                      Ver Usuários ({roleUsersCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenCreate(roleKey)}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 transition-colors cursor-pointer flex items-center gap-1"
                      title={`Cadastrar novo colaborador com o perfil ${roleLabel}`}
                    >
                      <UserPlus size={13} />
                      <span>Novo neste Perfil</span>
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* VISÃO 4: Card Oficial: Assinaturas Digitais e Integração Outlook (CapriFlow) */}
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
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                  Padrão CapriFlow
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cadastre e vincule a assinatura gráfica oficial dos colaboradores para anexação instantânea e preenchimento automático no Outlook.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Usuário Selecionado:</span>
            <select
              value={sigUserIdentifier}
              onChange={(e) => handleSelectSigUser(e.target.value)}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-rose-500"
            >
              <option value="default">Assinatura Padrão do Sistema (Default)</option>
              {users.map(u => (
                <option key={u.id} value={u.email || u.username}>
                  {u.username} ({u.email || u.cargo || 'Colaborador'})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-5">
          {/* Coluna Esquerda: Preview da Assinatura & Ações */}
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <FileCheck size={14} className="text-rose-500" />
                Banner de Assinatura Cadastrado
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                {currentSignature?.fullName || sigUserIdentifier}
              </span>
            </div>

            {/* Container da Imagem com Checkerboard de Fundo */}
            <div className="relative group p-4 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50 flex flex-col items-center justify-center min-h-[160px] overflow-hidden">
              {currentSignature?.signatureUrl ? (
                <div className="w-full max-w-md bg-white rounded-lg p-2 shadow-xs border border-slate-200 dark:border-slate-800">
                  <img
                    src={currentSignature.signatureUrl}
                    alt="Assinatura Digital"
                    className="w-full h-auto object-contain max-h-[140px] mx-auto rounded"
                  />
                </div>
              ) : (
                <div className="text-center py-6 text-slate-400 text-xs">
                  Nenhuma imagem de assinatura cadastrada para este usuário.
                </div>
              )}

              <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <Sparkles size={13} className="text-amber-500" />
                <span>Formato suportado: <strong>PNG transparente ou JPEG</strong> (largura recomendada 600px)</span>
              </div>
            </div>

            {/* Ações de Upload, Restauração e Cópia */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer transition-all active:scale-95">
                <Upload size={14} />
                <span>Enviar Nova Assinatura</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadSignature}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={handleCopySigToClipboard}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all active:scale-95 cursor-pointer ${
                  sigCopied
                    ? 'bg-emerald-500 text-white border-emerald-500'
                    : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
                title="Copia a imagem da assinatura para o Clipboard do sistema operacional para colar com Ctrl+V"
              >
                {sigCopied ? <Check size={14} /> : <Copy size={14} />}
                <span>{sigCopied ? 'Assinatura Copiada!' : 'Copiar p/ Clipboard (Ctrl+V)'}</span>
              </button>

              <button
                type="button"
                onClick={handleRestoreOfficialSig}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Restaura a assinatura oficial de Luis Henrique"
              >
                <RotateCcw size={13} />
                <span>Restaurar Oficial</span>
              </button>
            </div>
          </div>

          {/* Coluna Direita: Modelo Padrão de E-mail (Outlook) */}
          <div className="lg:col-span-6 space-y-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Mail size={14} className="text-rose-500" />
                Modelo de E-mail para Outlook
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-mono">
                Variáveis Automáticas
              </span>
            </div>

            <div className="space-y-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Assunto do E-mail
                </label>
                <input
                  type="text"
                  value={emailTemplate.subject}
                  onChange={(e) => setEmailTemplate({ ...emailTemplate, subject: e.target.value })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-rose-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Corpo da Mensagem
                </label>
                <textarea
                  rows={5}
                  value={emailTemplate.body}
                  onChange={(e) => setEmailTemplate({ ...emailTemplate, body: e.target.value })}
                  className="w-full text-xs font-mono px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-rose-500 leading-relaxed resize-y"
                />
              </div>

              <div className="flex flex-wrap gap-1 text-[10px] text-slate-500">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Variáveis:</span>
                <code className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-rose-600 dark:text-rose-400 font-mono">[referencia]</code>
                <code className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-rose-600 dark:text-rose-400 font-mono">[reserva]</code>
                <code className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-rose-600 dark:text-rose-400 font-mono">[conteiner]</code>
                <code className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-rose-600 dark:text-rose-400 font-mono">[destino]</code>
                <code className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-rose-600 dark:text-rose-400 font-mono">[navio]</code>
                <code className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-rose-600 dark:text-rose-400 font-mono">[motorista]</code>
              </div>

              <div className="pt-2 flex justify-end">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleSaveTemplate}
                  className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
                >
                  {templateSaved ? '✓ Modelo Salvo!' : 'Salvar Modelo de E-mail'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </Card>
      )}

      {/* Modal de Detalhes Padronizado do Colaborador */}
      {userParaDetalhes && (() => {
        const isMaster = 
          userParaDetalhes.username?.toLowerCase() === 'wilianjcr' || 
          userParaDetalhes.username?.toLowerCase() === 'wilian' || 
          userParaDetalhes.email.toLowerCase() === 'wilian@capricorniocoffees.com.br';
        const isSelf = Boolean(
          currentUser && (
            userParaDetalhes.id === currentUser.id ||
            (userParaDetalhes.email && currentUser.email && userParaDetalhes.email.toLowerCase() === currentUser.email.toLowerCase()) ||
            (userParaDetalhes.username && currentUser.username && userParaDetalhes.username.toLowerCase() === currentUser.username.toLowerCase())
          )
        );
        const isUserActive = userParaDetalhes.status !== 'Inativo';
        const detailModules = getVisibleModules(userParaDetalhes);

        return (
          <StandardDetailModal
            isOpen={true}
            onClose={() => setUserParaDetalhes(null)}
            title="Detalhes do Colaborador"
            subtitle={userParaDetalhes.username || userParaDetalhes.email}
            badge={
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold ${
                isUserActive
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40'
                  : 'bg-rose-500/15 text-rose-500 dark:text-rose-400 border border-rose-500/40'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${isUserActive ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                <span>{isUserActive ? 'Ativo' : 'Inativo'}</span>
              </span>
            }
            icon={<Users className="text-amber-500" size={20} />}
            onEdit={() => {
              const u = userParaDetalhes;
              setUserParaDetalhes(null);
              handleOpenEdit(u, 'completa');
            }}
            editLabel="Editar Cadastro e Permissões"
            canEdit={true}
            onDelete={!isMaster && !isSelf ? () => {
              const u = userParaDetalhes;
              setUserParaDetalhes(null);
              handleDeleteUser(u);
            } : undefined}
            deleteLabel="Excluir Colaborador"
            canDelete={!isMaster && !isSelf}
            customActions={
              <div className="flex items-center gap-2">
                {!isMaster && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      const u = userParaDetalhes;
                      setUserParaDetalhes(null);
                      handleResetPasswordTo000(u);
                    }}
                    className="text-amber-600 dark:text-amber-400 border border-amber-300 dark:border-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/40 flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
                    title="Redefinir senha para 000"
                  >
                    <KeyRound size={14} />
                    <span>Redefinir Senha</span>
                  </Button>
                )}
                {!isMaster && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={async () => {
                      const u = userParaDetalhes;
                      await handleToggleStatus(u);
                      setUserParaDetalhes(prev => prev ? { ...prev, status: prev.status === 'Inativo' ? 'Ativo' : 'Inativo' } : null);
                    }}
                    className={`flex items-center gap-1.5 text-xs font-semibold cursor-pointer border ${
                      isUserActive
                        ? 'text-rose-600 dark:text-rose-400 border-rose-300 dark:border-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                        : 'text-emerald-600 dark:text-emerald-400 border-emerald-300 dark:border-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                    }`}
                  >
                    <Power size={14} />
                    <span>{isUserActive ? 'Inativar Acesso' : 'Ativar Acesso'}</span>
                  </Button>
                )}
              </div>
            }
          >
            {/* Conteúdo dos detalhes */}
            <div className="space-y-6">
              {/* Header com Avatar e Cargo */}
              <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
                <div className="w-14 h-14 rounded-full bg-amber-500/10 border-2 border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400 font-bold text-xl uppercase">
                  {userParaDetalhes.username ? userParaDetalhes.username.charAt(0) : (userParaDetalhes.email ? userParaDetalhes.email.charAt(0) : '?')}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h4 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                      {(userParaDetalhes as any).name || userParaDetalhes.username || userParaDetalhes.email}
                    </h4>
                    {isMaster && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-500 text-[10px] font-black uppercase border border-amber-500/30">
                        Master
                      </span>
                    )}
                    {isSelf && (
                      <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 text-[10px] font-black uppercase border border-blue-500/30">
                        Você (Logado)
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                    Login: @{userParaDetalhes.username}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {getRoleBadge(userParaDetalhes)}
                  </div>
                </div>
              </div>

              {/* Grid de Informações Cadastrais */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700/50 space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Identificador / Username</span>
                  <p className="text-sm font-mono font-medium text-slate-800 dark:text-slate-200">
                    {userParaDetalhes.username || 'Não informado'}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700/50 space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Área / Setor</span>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    {userParaDetalhes.department || 'Geral / Não informado'}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700/50 space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Cargo ou Especialidade</span>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    {userParaDetalhes.cargo || userParaDetalhes.specialty || 'Não informado'}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700/50 space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Telefone ou Ramal</span>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    {(userParaDetalhes as any).phone || 'Não informado'}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700/50 space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Troca de Senha Obrigatória</span>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    {userParaDetalhes.forcePasswordChange ? 'Sim (Exige nova senha no próximo login)' : 'Não'}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700/50 space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Data de Admissão / Cadastro</span>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    {formatBrDate(userParaDetalhes.dataAdmissao || (userParaDetalhes as any).createdAt)}
                  </p>
                </div>
              </div>

              {/* Seção de Permissões */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h5 className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                    <Shield size={14} className="text-amber-500" />
                    Regime de Permissões ({detailModules.length} módulos ativos)
                  </h5>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                      {userParaDetalhes.useCustomPermissions ? 'Permissões Personalizadas' : 'Padrão do Perfil'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const u = userParaDetalhes;
                        setUserParaDetalhes(null);
                        handleOpenEdit(u, 'permissoes');
                      }}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors cursor-pointer flex items-center gap-1"
                    >
                      <Shield size={12} />
                      <span>Abrir Permissões</span>
                    </button>
                  </div>
                </div>

                {detailModules.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {detailModules.map(mod => (
                      <span
                        key={mod.id}
                        className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                      >
                        {mod.label}
                      </span>
                    ))}
                  </div>
                )}

                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {isMaster 
                    ? 'Esta conta possui privilégio Master irrestrito e imutável de governança geral do sistema.' 
                    : 'Para alterar os módulos autorizados, permissões de edição, visualização ou regras especiais, utilize o botão "Abrir Permissões" ou "Editar Cadastro e Permissões".'}
                </p>
              </div>
            </div>
          </StandardDetailModal>
        );
      })()}

      {/* Modal de Criação / Edição */}
      <UserEditModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        user={selectedUser}
        allUsers={users}
        initialSection={modalInitialSection}
        defaultRoleForNewUser={defaultRoleForNewUser}
        onSave={handleSaveUser}
      />

      {/* Modal de Confirmação Homologado com Backdrop Blur */}
      {modalConfirm.isOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl border ${
                modalConfirm.confirmColor === 'amber'
                  ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900/50 text-amber-600 dark:text-amber-400'
                  : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400'
              }`}>
                <ShieldCheck size={24} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {modalConfirm.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Gerenciamento de Acessos e Credenciais
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {modalConfirm.description}
            </p>

            <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setModalConfirm(prev => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={modalConfirm.onConfirm}
                className={`px-4 py-2 text-xs font-bold text-white rounded-xl shadow-sm transition-all cursor-pointer ${
                  modalConfirm.confirmColor === 'amber'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-rose-600 hover:bg-rose-700'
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

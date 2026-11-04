import React, { useState, useMemo } from 'react';
import {
  Users,
  ShieldCheck,
  UserPlus,
  UserCheck,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Edit3,
  Shield,
  Plane,
  Receipt,
  FileText,
  Clock,
  Building,
  Mail,
  AlertTriangle,
  RotateCw
} from 'lucide-react';
import { StorageService, ActiveUser, UserRole, UserStatus, AdminAuditLog } from '../services/storage';
import { RDVReport, Expense } from '../types/rdv';
import { useToast } from '../components/Toast';
import { ConfirmModal } from '../components/ConfirmModal';
import { useData } from '../../../context/DataContext';

interface AdminViewProps {
  activeUser: ActiveUser;
  rdvs: RDVReport[];
  expenses: Expense[];
  onRefreshData?: () => void;
}

export const AdminView: React.FC<AdminViewProps> = ({
  activeUser,
  rdvs,
  expenses,
  onRefreshData
}) => {
  const { toast } = useToast();
  const { users: systemUsers = [] } = useData();

  const [users, setUsers] = useState<ActiveUser[]>(() => StorageService.getUsers());
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>(() => StorageService.getAdminAuditLogs());
  const [activeTab, setActiveTab] = useState<'users' | 'audit'>('users');

  // Filters
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<string>('todos');
  const [statusFilter, setStatusFilter] = useState<string>('todos');

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [createMode, setCreateMode] = useState<'existing' | 'manual'>('existing');
  const [selectedSystemUserEmail, setSelectedSystemUserEmail] = useState<string>('');
  const [editingUser, setEditingUser] = useState<ActiveUser | null>(null);
  const [toggleTargetUser, setToggleTargetUser] = useState<ActiveUser | null>(null);

  // Form states for Create / Edit
  const [formName, setFormName] = useState<string>('');
  const [formEmail, setFormEmail] = useState<string>('');
  const [formRole, setFormRole] = useState<UserRole>('Viajante');
  const [formDepartment, setFormDepartment] = useState<string>('');
  const [formStatus, setFormStatus] = useState<UserStatus>('Ativo');
  const [formError, setFormError] = useState<string | null>(null);

  const reloadData = () => {
    setUsers(StorageService.getUsers());
    setAuditLogs(StorageService.getAdminAuditLogs());
    if (onRefreshData) onRefreshData();
  };

  // Filtra e mescla os usuários do sistema com os cadastrados no RDV
  const allMergedUsers = useMemo(() => {
    const map = new Map<string, ActiveUser>();

    users.forEach(u => {
      const emailKey = (u.email || '').toLowerCase().trim();
      if (emailKey) map.set(emailKey, u);
    });

    systemUsers.forEach(su => {
      const emailKey = (su.email || '').toLowerCase().trim();
      if (!emailKey) return;

      const existing = map.get(emailKey);
      if (existing) {
        if (!existing.id && su.id) existing.id = su.id;
        if (su.username && (!existing.name || existing.name === existing.email)) {
          existing.name = su.username;
        }
        if (su.departamento && !existing.department) existing.department = su.departamento;
      } else {
        const roleStr = (su.role || '').toLowerCase();
        const isAdmin = roleStr === 'admin' || roleStr === 'administrador';
        const hasRdvAccess = su.rdvAccess;
        const isFin = hasRdvAccess?.financeiro !== undefined
          ? Boolean(hasRdvAccess.financeiro)
          : (isAdmin || roleStr === 'control' || roleStr === 'qualidade');
        const isTrav = hasRdvAccess?.viajante !== undefined
          ? Boolean(hasRdvAccess.viajante)
          : (isAdmin || !isFin);

        const initialRole: UserRole = isAdmin ? 'Administrador' : isFin && !isTrav ? 'Financeiro' : 'Viajante';

        map.set(emailKey, {
          id: su.id || `usr-${Date.now()}`,
          name: su.username || su.email.split('@')[0],
          email: su.email,
          role: initialRole,
          department: su.departamento || 'Operações Gerais',
          status: 'Ativo',
          rdvAccess: {
            viajante: isTrav,
            financeiro: isFin
          }
        });
      }
    });

    return Array.from(map.values());
  }, [systemUsers, users]);

  // KPIs com perfis oficiais
  const totalUsers = allMergedUsers.length;
  const activeCount = allMergedUsers.filter(u => u.status !== 'Inativo').length;
  const travelersCount = allMergedUsers.filter(u => StorageService.isTraveler(u)).length;
  const financeCount = allMergedUsers.filter(u => StorageService.isFinanceUser(u)).length;
  const adminCount = allMergedUsers.filter(u => StorageService.isAdminUser(u)).length;

  const totalSpentAll = expenses.reduce((s, e) => s + e.totalAmount, 0);

  // Filtered Users
  const filteredUsers = useMemo(() => {
    return allMergedUsers.filter(u => {
      if (roleFilter !== 'todos') {
        if (roleFilter === 'Viajante' && !StorageService.isTraveler(u)) return false;
        if (roleFilter === 'Financeiro' && !StorageService.isFinanceUser(u)) return false;
        if (roleFilter === 'Administrador' && !StorageService.isAdminUser(u)) return false;
      }
      const st = u.status || 'Ativo';
      if (statusFilter !== 'todos' && st !== statusFilter) return false;

      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchesName = u.name.toLowerCase().includes(term);
        const matchesEmail = u.email.toLowerCase().includes(term);
        const matchesDept = u.department.toLowerCase().includes(term);
        if (!matchesName && !matchesEmail && !matchesDept) return false;
      }
      return true;
    });
  }, [allMergedUsers, roleFilter, statusFilter, searchTerm]);

  const handleOpenCreateModal = () => {
    setEditingUser(null);
    setCreateMode(systemUsers.length > 0 ? 'existing' : 'manual');
    setSelectedSystemUserEmail('');
    setFormName('');
    setFormEmail('');
    setFormRole('Viajante');
    setFormDepartment('Operações Gerais');
    setFormStatus('Ativo');
    setFormError(null);
    setIsCreateModalOpen(true);
  };

  const handleSelectSystemUser = (email: string) => {
    setSelectedSystemUserEmail(email);
    if (!email) {
      setFormName('');
      setFormEmail('');
      setFormDepartment('Operações Gerais');
      setFormRole('Viajante');
      return;
    }
    const foundSystem = systemUsers.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (foundSystem) {
      setFormName(foundSystem.username || foundSystem.email);
      setFormEmail(foundSystem.email);
      setFormDepartment(foundSystem.departamento || 'Operações Gerais');

      // Se esse usuário já existir no RDV, carregamos o perfil atual dele para permitir alteração rápida sem duplicar
      const existingInRdv = users.find(u => u.email.toLowerCase() === foundSystem.email.toLowerCase());
      if (existingInRdv) {
        setFormRole(StorageService.isFinanceUser(existingInRdv) ? 'Financeiro' : StorageService.isAdminUser(existingInRdv) ? 'Administrador' : 'Viajante');
        setFormStatus(existingInRdv.status || 'Ativo');
      } else {
        setFormRole('Viajante');
        setFormStatus('Ativo');
      }
    }
  };

  const handleOpenEditModal = (u: ActiveUser) => {
    setEditingUser(u);
    setSelectedSystemUserEmail('');
    setFormName(u.name);
    setFormEmail(u.email);
    setFormRole(StorageService.isFinanceUser(u) ? 'Financeiro' : StorageService.isAdminUser(u) ? 'Administrador' : 'Viajante');
    setFormDepartment(u.department);
    setFormStatus(u.status || 'Ativo');
    setFormError(null);
    setIsCreateModalOpen(true);
  };

  const handleQuickChangeRole = async (targetUser: ActiveUser, newRole: UserRole) => {
    const cleanEmail = targetUser.email.toLowerCase().trim();
    if (activeUser.email.toLowerCase() === cleanEmail && newRole !== 'Administrador') {
      toast({
        type: 'error',
        title: 'Ação não permitida',
        description: 'Você não pode alterar seu próprio perfil de Administrador.'
      });
      return;
    }

    try {
      const isAdm = newRole === 'Administrador';
      const isFin = newRole === 'Financeiro';
      const isTrav = newRole === 'Viajante';
      const rdvAccess = {
        viajante: isTrav || isAdm,
        financeiro: isFin || isAdm
      };

      const userPayload: ActiveUser = {
        ...targetUser,
        role: newRole,
        rdvAccess
      };

      StorageService.updateUser(userPayload, activeUser);
      const syncResult = await StorageService.syncUserToBackend(userPayload);
      if (!syncResult.success) {
        console.warn('Aviso de sincronização em nuvem:', syncResult.error);
      }

      toast({
        type: 'success',
        title: 'Perfil atualizado!',
        description: `${targetUser.name} agora possui o perfil ${newRole}. Salvo no banco de dados.`
      });

      reloadData();
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Erro ao salvar perfil',
        description: err?.message || 'Falha ao atualizar perfil no banco de dados.'
      });
    }
  };

  const handleSaveUserForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanEmail = formEmail.trim().toLowerCase();
    const cleanName = formName.trim();

    if (!cleanName || !cleanEmail) {
      setFormError('Nome e E-mail são obrigatórios.');
      return;
    }

    if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setFormError('Informe um e-mail corporativo válido.');
      return;
    }

    // Regra de segurança: Usuário logado não pode despromover a si mesmo
    const isCurrentUser = activeUser.email.toLowerCase() === cleanEmail;
    if (isCurrentUser && formRole !== 'Administrador') {
      setFormError('Você não pode alterar seu próprio perfil de Administrador.');
      return;
    }

    const existingInRdv = allMergedUsers.find(u => 
      (editingUser && u.id && u.id === editingUser.id) ||
      (editingUser && u.email.toLowerCase() === editingUser.email.toLowerCase()) ||
      u.email.toLowerCase() === cleanEmail ||
      u.name.toLowerCase().trim() === cleanName.toLowerCase()
    );

    try {
      const isAdm = formRole === 'Administrador';
      const isFin = formRole === 'Financeiro';
      const isTrav = formRole === 'Viajante';
      const rdvAccess = {
        viajante: isTrav || isAdm,
        financeiro: isFin || isAdm
      };

      if (editingUser || existingInRdv) {
        // Atualização de usuário existente
        const targetUser = editingUser || existingInRdv!;
        const userPayload: ActiveUser = {
          ...targetUser,
          name: cleanName,
          email: cleanEmail,
          role: formRole,
          department: formDepartment.trim() || 'Operações Gerais',
          status: formStatus,
          rdvAccess
        };

        StorageService.updateUser(userPayload, activeUser);
        const syncRes = await StorageService.syncUserToBackend(userPayload);
        if (!syncRes.success) {
          console.warn('Aviso de persistência no backend:', syncRes.error);
        }

        toast({
          type: 'success',
          title: 'Perfil atualizado com sucesso!',
          description: `${cleanName} — Perfil: ${formRole} (${formStatus}). Salvo no banco de dados central.`
        });
      } else {
        // Cadastro de novo usuário
        const newUser: ActiveUser = {
          id: `usr-${Date.now()}`,
          name: cleanName,
          email: cleanEmail,
          role: formRole,
          department: formDepartment.trim() || 'Operações Gerais',
          status: formStatus,
          createdAt: new Date().toISOString(),
          rdvAccess
        };

        StorageService.addUser(newUser, activeUser);
        const syncRes = await StorageService.syncUserToBackend(newUser);
        if (!syncRes.success) {
          console.warn('Aviso de persistência no backend:', syncRes.error);
        }

        toast({
          type: 'success',
          title: 'Novo usuário adicionado ao RDV!',
          description: `${cleanName} cadastrado com perfil ${formRole}. Salvo no banco de dados central.`
        });
      }

      setIsCreateModalOpen(false);
      reloadData();
    } catch (err: any) {
      const msg = err?.message || 'Falha ao salvar usuário no banco de dados.';
      setFormError(msg);
      toast({
        type: 'error',
        title: 'Erro ao salvar perfil',
        description: msg
      });
    }
  };

  const handleConfirmToggleStatus = () => {
    if (!toggleTargetUser) return;
    const isCurrentlyInactive = toggleTargetUser.status === 'Inativo';
    const newStatus: UserStatus = isCurrentlyInactive ? 'Ativo' : 'Inativo';

    StorageService.setUserStatus(toggleTargetUser.id || toggleTargetUser.email, newStatus, activeUser);

    toast({
      type: isCurrentlyInactive ? 'success' : 'warning',
      title: isCurrentlyInactive ? 'Conta reativada!' : 'Conta desativada!',
      description: `O acesso de ${toggleTargetUser.name} foi ${isCurrentlyInactive ? 'liberado' : 'bloqueado'}.`
    });

    setToggleTargetUser(null);
    reloadData();
  };

  return (
    <div className="space-y-6 animate-in fade-in pb-16">
      {/* 1. Header do Administrador */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 block">
              Painel do Administrador (ADM)
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
              Acesso Restrito
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-1">
            Gestão de Usuários e Governança
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-xl">
            Cadastre novos colaboradores, altere perfis de acesso, ative ou desative contas e consulte a trilha de auditoria do sistema.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={handleOpenCreateModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold uppercase tracking-wider shadow-xs transition-colors cursor-pointer active:scale-95"
          >
            <UserPlus className="w-4 h-4" />
            Cadastrar Novo Usuário
          </button>
        </div>
      </div>

      {/* 2. KPIs Administrativos */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block truncate">
            Total de Usuários
          </span>
          <p className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 mt-1">
            {totalUsers}
          </p>
          <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold block mt-0.5">
            {activeCount} contas ativas
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block truncate">
            Perfil Viajante
          </span>
          <p className="text-xl sm:text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
            {travelersCount}
          </p>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5">
            Lançamento de despesas
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block truncate">
            Perfil Financeiro
          </span>
          <p className="text-xl sm:text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">
            {financeCount}
          </p>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5">
            Auditoria e aprovações
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block truncate">
            Administradores
          </span>
          <p className="text-xl sm:text-2xl font-black text-purple-600 dark:text-purple-400 mt-1">
            {adminCount}
          </p>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5">
            Gestão do sistema
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs col-span-2 lg:col-span-1">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block truncate">
            RDVs e Despesas
          </span>
          <p className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
            {rdvs.length}
          </p>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5">
            R$ {totalSpentAll.toFixed(2)} lançados
          </span>
        </div>
      </div>

      {/* 3. Abas Principais (Usuários e Auditoria) */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('users')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'users'
              ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 shadow-2xs'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Usuários Cadastrados ({users.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('audit')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'audit'
              ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 shadow-2xs'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Auditoria Administrativa ({auditLogs.length})</span>
        </button>
      </div>

      {/* 4. Conteúdo da Aba: Usuários */}
      {activeTab === 'users' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden space-y-4">
          {/* Barra de Filtros */}
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Buscar por nome, e-mail ou departamento..."
                className="w-full text-xs sm:text-sm pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <span>Perfil:</span>
                <select
                  value={roleFilter}
                  onChange={e => setRoleFilter(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs rounded-xl px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                >
                  <option value="todos">Todos os Perfis</option>
                  <option value="Viajante">Perfil Viajante</option>
                  <option value="Financeiro">Perfil Financeiro</option>
                  <option value="Administrador">Perfil Administrador</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                <span>Situação:</span>
                <select
                  value={statusFilter}
                  onChange={e => setStatusFilter(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs rounded-xl px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                >
                  <option value="todos">Todas</option>
                  <option value="Ativo">Ativas</option>
                  <option value="Inativo">Inativas</option>
                </select>
              </div>
            </div>
          </div>

          {/* Tabela de Usuários */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[700px]">
              <thead className="bg-slate-50/80 dark:bg-slate-850/60 text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="p-3 pl-5">Usuário</th>
                  <th className="p-3">E-mail Corporativo</th>
                  <th className="p-3">Perfil de Acesso</th>
                  <th className="p-3">Departamento</th>
                  <th className="p-3 text-center">Situação</th>
                  <th className="p-3 text-right pr-5">Ações Administrativas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {filteredUsers.map(u => {
                  const isInactive = u.status === 'Inativo';
                  const isCurrentUser = activeUser.email.toLowerCase() === u.email.toLowerCase();
                  const isUserAdmin = StorageService.isAdminUser(u);
                  const isUserFinance = StorageService.isFinanceUser(u);
                  const roleLabel = isUserAdmin ? 'Administrador' : isUserFinance ? 'Financeiro' : 'Viajante';

                  return (
                    <tr key={u.id || u.email} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="p-3 pl-5">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                            isUserAdmin
                              ? 'bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
                              : isUserFinance
                              ? 'bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                              : 'bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                          }`}>
                            {u.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-bold text-slate-900 dark:text-slate-100 block">
                              {u.name}
                              {isCurrentUser && (
                                <span className="ml-1.5 text-[10px] text-rose-500 font-semibold">
                                  (Você)
                                </span>
                              )}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="p-3 font-mono text-slate-600 dark:text-slate-400">
                        {u.email}
                      </td>

                      <td className="p-3">
                        <div className="inline-flex items-center gap-1.5">
                          <select
                            value={roleLabel}
                            disabled={isCurrentUser}
                            onChange={e => handleQuickChangeRole(u, e.target.value as UserRole)}
                            aria-label={`Perfil de ${u.name}`}
                            className={`text-[11px] font-bold rounded-xl px-2.5 py-1 border transition cursor-pointer outline-none ${
                              isUserAdmin
                                ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                                : isUserFinance
                                ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                                : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                            } ${isCurrentUser ? 'opacity-80 cursor-not-allowed' : 'hover:border-slate-400'}`}
                            title={isCurrentUser ? 'Você não pode alterar seu próprio perfil de Administrador' : 'Alterar perfil diretamente'}
                          >
                            <option value="Viajante">Viajante</option>
                            <option value="Financeiro">Financeiro</option>
                            <option value="Administrador">Administrador</option>
                          </select>
                        </div>
                      </td>

                      <td className="p-3 text-slate-600 dark:text-slate-400">
                        {u.department}
                      </td>

                      <td className="p-3 text-center">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          isInactive
                            ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                            : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                        }`}>
                          {isInactive ? <XCircle className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                          <span>{isInactive ? 'Inativa' : 'Ativa'}</span>
                        </span>
                      </td>

                      <td className="p-3 text-right pr-5">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => handleOpenEditModal(u)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Editar Perfil ou Dados"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          {!isCurrentUser && (
                            <button
                              onClick={() => setToggleTargetUser(u)}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                isInactive
                                  ? 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                                  : 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                              }`}
                              title={isInactive ? 'Reativar Conta' : 'Desativar Conta'}
                            >
                              <RotateCw className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. Conteúdo da Aba: Trilha de Auditoria */}
      {activeTab === 'audit' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Histórico de Alterações Administrativas
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Registro cronológico de cadastro de usuários, atribuição de perfis e bloqueios de acesso
            </p>
          </div>

          {auditLogs.length === 0 ? (
            <div className="p-8 text-center text-slate-400 dark:text-slate-500">
              <Clock className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
              <p className="text-xs">Nenhum evento administrativo registrado recentemente.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {auditLogs.map(log => (
                <div
                  key={log.id}
                  className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-850/60 border border-slate-200/80 dark:border-slate-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-slate-100">{log.action}</span>
                      <span className="text-[10px] text-slate-400">
                        {new Date(log.timestamp).toLocaleString('pt-BR')}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{log.details}</p>
                    <p className="text-[11px] text-slate-400">
                      Executado por <strong className="text-slate-700 dark:text-slate-200">{log.adminName}</strong> ({log.adminEmail})
                    </p>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-850 shrink-0 self-start sm:self-auto">
                    {log.targetUserEmail}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 6. Modal de Cadastro / Edição de Usuário */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-lg border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in zoom-in-95">
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-850/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-500">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {editingUser ? `Editar Usuário: ${editingUser.name}` : 'Cadastrar ou Vincular Usuário ao RDV'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Defina o perfil de acesso oficial: Administrador, Financeiro ou Viajante
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            {/* Alternador de Modo: Colaborador Existente vs Cadastro Manual */}
            {!editingUser && systemUsers.length > 0 && (
              <div className="px-6 pt-4 pb-1 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-850/30 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCreateMode('existing');
                    setFormError(null);
                  }}
                  className={`flex-1 py-2 px-3 text-xs font-bold rounded-xl border transition-all cursor-pointer text-center ${
                    createMode === 'existing'
                      ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 border-rose-500/30 shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400 border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5 inline mr-1.5" />
                  Vincular do CapriNexus ({systemUsers.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreateMode('manual');
                    setSelectedSystemUserEmail('');
                    setFormError(null);
                  }}
                  className={`flex-1 py-2 px-3 text-xs font-bold rounded-xl border transition-all cursor-pointer text-center ${
                    createMode === 'manual'
                      ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 border-rose-500/30 shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400 border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5 inline mr-1.5" />
                  Digitar Novo Manualmente
                </button>
              </div>
            )}

            <form onSubmit={handleSaveUserForm} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Seletor de Colaborador Existente */}
              {!editingUser && createMode === 'existing' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Selecionar Colaborador Existente do CapriNexus *
                  </label>
                  <select
                    value={selectedSystemUserEmail}
                    onChange={e => handleSelectSystemUser(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 cursor-pointer"
                  >
                    <option value="">-- Escolha um colaborador da lista do sistema --</option>
                    {systemUsers.map(su => {
                      const alreadyInRdv = users.find(u => u.email.toLowerCase() === su.email.toLowerCase());
                      return (
                        <option key={su.id || su.email} value={su.email}>
                          {su.username || su.email} ({su.email}) {alreadyInRdv ? `— Já no RDV: ${alreadyInRdv.role}` : '— Novo no RDV'}
                        </option>
                      );
                    })}
                  </select>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Evita cadastros duplicados trazendo automaticamente nome e e-mail corporativo.
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  placeholder="Ex: Carlos Eduardo Silveira"
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  E-mail Corporativo *
                </label>
                <input
                  type="email"
                  required
                  value={formEmail}
                  onChange={e => setFormEmail(e.target.value)}
                  placeholder="usuario@caprinexus.com.br"
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Perfil de Acesso no RDV *
                  </label>
                  <select
                    value={formRole}
                    onChange={e => setFormRole(e.target.value as UserRole)}
                    className="w-full text-xs px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  >
                    <option value="Viajante">Viajante (Lança e Gerencia Despesas)</option>
                    <option value="Financeiro">Financeiro (Consulta e Auditoria)</option>
                    <option value="Administrador">Administrador (Gestão Total)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Situação da Conta *
                  </label>
                  <select
                    value={formStatus}
                    onChange={e => setFormStatus(e.target.value as UserStatus)}
                    className="w-full text-xs px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  >
                    <option value="Ativo">Ativo (Acesso Liberado)</option>
                    <option value="Inativo">Inativo (Acesso Bloqueado)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Departamento ou Área
                </label>
                <input
                  type="text"
                  value={formDepartment}
                  onChange={e => setFormDepartment(e.target.value)}
                  placeholder="Ex: Comercial e Vendas, Controladoria, Operações..."
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 shadow-2xs transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold uppercase tracking-wider shadow-xs transition-colors cursor-pointer active:scale-95"
                >
                  {editingUser ? 'Salvar Alterações' : 'Salvar Perfil de Acesso'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. Modal de Confirmação para Ativar/Desativar */}
      <ConfirmModal
        isOpen={Boolean(toggleTargetUser)}
        title={toggleTargetUser?.status === 'Inativo' ? 'Reativar Conta?' : 'Desativar Conta de Acesso?'}
        message={
          toggleTargetUser?.status === 'Inativo'
            ? `Deseja reativar o acesso de ${toggleTargetUser?.name}? O usuário poderá entrar novamente no sistema.`
            : `Deseja bloquear temporariamente o acesso de ${toggleTargetUser?.name}? O usuário não conseguirá fazer login até a reativação.`
        }
        confirmLabel={toggleTargetUser?.status === 'Inativo' ? 'Sim, Reativar' : 'Sim, Desativar'}
        isDestructive={toggleTargetUser?.status !== 'Inativo'}
        onConfirm={handleConfirmToggleStatus}
        onCancel={() => setToggleTargetUser(null)}
      />
    </div>
  );
};

import React, { useState, useMemo } from 'react';
import { 
  Users, 
  UserPlus, 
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
  KeyRound
} from 'lucide-react';
import { Card, Spinner, Badge, Button } from '../../ui';
import { AppUser, UserRole } from '../../../types';
import { ROLE_DISPLAY_NAMES } from '../../../rbac';
import * as firebaseService from '../../../services/firebaseService';
import { auth } from '../../../services/firebaseConfig';
import { UserEditModal } from '../components/UserEditModal';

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
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AppUser | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isDeleting, setIsDeleting] = useState(false);

  // Estatísticas do topo
  const stats = useMemo(() => {
    const total = users.length;
    const admins = users.filter((u) => u.role === 'admin').length;
    const manutencao = users.filter((u) => u.role === 'manutencao').length;
    const activeCount = users.filter((u) => u.status !== 'Inativo').length;
    return { total, admins, manutencao, activeCount };
  }, [users]);

  // Filtragem de usuários
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = (u.username || '').toLowerCase().includes(q);
        const matchEmail = (u.email || '').toLowerCase().includes(q);
        if (!matchName && !matchEmail) return false;
      }
      return true;
    });
  }, [users, roleFilter, searchQuery]);

  const handleOpenCreate = () => {
    setSelectedUser(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (user: AppUser) => {
    setSelectedUser(user);
    setIsModalOpen(true);
  };

  const handleResetPasswordTo0000 = async (targetUser: AppUser) => {
    const name = targetUser.username || targetUser.email;
    if (!window.confirm(`Deseja redefinir a senha de "${name}" para "0000"?\n\nNo próximo login, o sistema exigirá obrigatoriamente que o colaborador cadastre uma nova senha.`)) {
      return;
    }

    try {
      await firebaseService.updateUser(targetUser.id, {
        password: '0000',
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
            accounts[idx].passwordHash = '0000';
            accounts[idx].user.forcePasswordChange = true;
            localStorage.setItem('talos_registered_accounts_v2', JSON.stringify(accounts));
          }
        }
      } catch (_) {}

      logAction?.('reset_password_to_0000', { userId: targetUser.id, username: name });
      addNotification?.(`Senha de ${name} redefinida para "0000". Troca obrigatória no próximo login.`, 'success');
    } catch (err: any) {
      console.error(err);
      addNotification?.(`Erro ao redefinir senha: ${err?.message || 'Falha'}`, 'error');
    }
  };

  const handleSaveUser = async (data: any) => {
    try {
      if (selectedUser) {
        // Atualização de usuário
        const updates: Partial<AppUser> = {};
        if (data.username !== selectedUser.username) updates.username = data.username;
        if (data.role !== selectedUser.role) updates.role = data.role;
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

        await firebaseService.updateUser(selectedUser.id, updates);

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

        logAction?.('update_user', { username: selectedUser.username, role: data.role });
        addNotification?.(`Colaborador ${selectedUser.username || selectedUser.email} atualizado com sucesso!`, 'success');
      } else {
        // Criação de novo usuário
        const newUserData: any = {
          username: data.username,
          email: data.email,
          role: data.role,
          status: data.status || 'Ativo',
          permissions: data.permissions || {},
          useCustomPermissions: true,
          password: data.password || '0000',
          forcePasswordChange: data.forcePasswordChange !== undefined ? data.forcePasswordChange : true
        };

        const createdUser = await firebaseService.addUser(newUserData);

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
            passwordHash: data.password || '0000'
          });
          localStorage.setItem('talos_registered_accounts_v2', JSON.stringify(accounts));
        } catch (_) {}

        logAction?.('add_user', { username: data.username, role: data.role });
        addNotification?.(`Colaborador ${data.username} cadastrado com sucesso!`, 'success');
      }
    } catch (err: any) {
      console.error(err);
      addNotification?.(`Erro ao salvar: ${err.message || 'Falha na operação'}`, 'error');
      throw err;
    }
  };

  const handleDeleteUser = async (user: AppUser) => {
    if (!window.confirm(`Tem certeza que deseja mover o usuário "${user.username || user.email}" para a Lixeira?`)) {
      return;
    }

    try {
      await firebaseService.deleteUser(user.id);
      logAction?.('delete_user', { email: user.email, userId: user.id });
      addNotification?.(`Usuário ${user.email} movido para a Lixeira.`, 'info');
      setSelectedIds((prev) => {
        const copy = new Set(prev);
        copy.delete(user.id);
        return copy;
      });
    } catch (err: any) {
      console.error(err);
      addNotification?.(`Erro ao excluir usuário: ${err.message || 'Erro'}`, 'error');
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const copy = new Set(prev);
      if (copy.has(id)) copy.delete(id);
      else copy.add(id);
      return copy;
    });
  };

  const handleSelectAll = () => {
    if (selectedIds.size === filteredUsers.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredUsers.map((u) => u.id)));
    }
  };

  const handleBatchDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Deseja mover os ${selectedIds.size} usuários selecionados para a Lixeira?`)) {
      return;
    }

    setIsDeleting(true);
    try {
      const ids = Array.from(selectedIds);
      for (const id of ids) {
        const target = users.find((u) => u.id === id);
        if (target && target.email.toLowerCase() !== 'wilian@capricorniocoffees.com.br') {
          await firebaseService.deleteUser(id);
        }
      }
      addNotification?.(`${selectedIds.size} usuários movidos para a Lixeira.`, 'info');
      setSelectedIds(new Set());
    } catch (e: any) {
      console.error(e);
      addNotification?.('Erro na exclusão em lote de usuários.', 'error');
    } finally {
      setIsDeleting(false);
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
    const moduleCount = Object.keys(u.permissions || {}).filter(k => (u.permissions?.[k] || []).length > 0).length;
    if (moduleCount >= 18) {
      return <Badge color="yellow">Avançado ({moduleCount} mód.)</Badge>;
    }
    if (moduleCount >= 8) {
      return <Badge color="blue">Pleno ({moduleCount} mód.)</Badge>;
    }
    if (moduleCount >= 2) {
      return <Badge color="indigo">Operacional ({moduleCount} mód.)</Badge>;
    }
    if (moduleCount === 1) {
      return <Badge color="gray">Restrito (1 mód.)</Badge>;
    }
    return <Badge color="gray">Colaborador</Badge>;
  };

  return (
    <div className="space-y-6">
      {/* 4 Cards de Indicadores do Topo */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Usuários</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
              <Users size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-800 dark:text-slate-100 font-mono mt-1">
            {stats.total}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Cadastrados no sistema</p>
        </div>

        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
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

        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Manutenção & Operação</span>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
              <Briefcase size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-blue-600 dark:text-blue-400 font-mono mt-1">
            {stats.manutencao}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Técnicos e operadores</p>
        </div>

        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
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

      {/* Barra de Filtros, Busca & Ação de Cadastro */}
      <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {/* Campo de Busca */}
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por nome ou papel..."
              className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* Filtro de Papel */}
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
        </div>

        {/* Botões de Ação */}
        <div className="flex items-center gap-2 shrink-0">
          {selectedIds.size > 0 && (
            <button
              type="button"
              onClick={handleBatchDelete}
              disabled={isDeleting}
              className="px-3.5 py-2 text-xs font-bold text-rose-300 bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/60 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Trash2 size={14} /> Excluir ({selectedIds.size})
            </button>
          )}

          <button
            type="button"
            onClick={handleOpenCreate}
            className="px-4 py-2 text-xs font-black uppercase tracking-wider text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-all shadow-md shadow-amber-500/20 flex items-center gap-2 cursor-pointer active:scale-95"
          >
            <UserPlus size={15} /> Novo Colaborador
          </button>
        </div>
      </div>

      {/* Tabela de Usuários */}
      <Card className="p-0 overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-md">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-xs sm:text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950/80 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="w-10 px-4 py-3.5 text-center">
                  <input
                    type="checkbox"
                    checked={filteredUsers.length > 0 && selectedIds.size === filteredUsers.length}
                    onChange={handleSelectAll}
                    className="w-4 h-4 rounded border-slate-300 text-amber-500 focus:ring-amber-400 cursor-pointer"
                  />
                </th>
                <th className="px-4 py-3.5 text-left">Colaborador / Nome</th>
                <th className="px-4 py-3.5 text-center">Status</th>
                <th className="px-4 py-3.5 text-left">Nível de Acesso</th>
                <th className="px-4 py-3.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {isLoading && users.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center">
                    <Spinner className="mx-auto" />
                    <p className="text-xs text-slate-400 mt-2">Carregando usuários do sistema...</p>
                  </td>
                </tr>
              )}

              {!isLoading && filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <Users size={28} className="mx-auto mb-2 opacity-40" />
                    <p className="font-bold text-sm text-slate-300">Nenhum colaborador encontrado</p>
                    <p className="text-xs text-slate-500 mt-0.5">Tente ajustar os filtros ou cadastre um novo usuário.</p>
                  </td>
                </tr>
              )}

              {filteredUsers.map((user) => {
                const isSelected = selectedIds.has(user.id);
                const isMaster = 
                  user.username?.toLowerCase() === 'wilianjcr' || 
                  user.username?.toLowerCase() === 'wilian' || 
                  user.email.toLowerCase() === 'wilian@capricorniocoffees.com.br';
                const isUserActive = user.status !== 'Inativo';

                return (
                  <tr
                    key={user.id}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                      isSelected ? 'bg-amber-50/50 dark:bg-amber-950/20' : ''
                    }`}
                  >
                    <td className="px-4 py-3 text-center">
                      <input
                        type="checkbox"
                        disabled={isMaster}
                        checked={isSelected}
                        onChange={() => handleToggleSelect(user.id)}
                        className="w-4 h-4 rounded border-slate-300 text-amber-500 focus:ring-amber-400 cursor-pointer disabled:opacity-30"
                      />
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center font-bold text-xs uppercase text-slate-700 dark:text-slate-300 shrink-0 border border-slate-300 dark:border-slate-700">
                          {user.username ? user.username.charAt(0) : (user.email ? user.email.charAt(0) : '?')}
                        </div>
                        <div className="min-w-0">
                          <div className="font-black text-slate-900 dark:text-slate-100 flex items-center gap-1.5 truncate">
                            <span>{user.username || (user.email && typeof user.email === 'string' ? user.email.split('@')[0] : 'Usuário')}</span>
                            {isMaster && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-400 text-[9px] font-black uppercase border border-amber-500/40">
                                Master
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        isUserActive
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                          : 'bg-slate-500/10 text-slate-500 border border-slate-500/30'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${isUserActive ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>
                        {isUserActive ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>

                    <td className="px-4 py-3">{getRoleBadge(user)}</td>

                    <td className="px-4 py-3 text-right">
                      {isMaster ? (
                        <div className="flex items-center justify-end">
                          <span 
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-400 text-[11px] font-bold border border-amber-500/20"
                            title="Conta Administrador Master protegida"
                          >
                            <Lock size={12} /> Protegido
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleResetPasswordTo0000(user)}
                            className="p-1.5 text-slate-400 hover:text-amber-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Redefinir senha para 0000 (Exige troca no login)"
                          >
                            <KeyRound size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(user)}
                            className="p-1.5 text-slate-500 hover:text-amber-500 dark:hover:text-amber-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Editar colaborador e permissões"
                          >
                            <Edit3 size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(user)}
                            className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Mover para a lixeira"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {hasMore && !isLoading && loadMore && (
          <div className="text-center p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
            <Button variant="secondary" onClick={loadMore}>
              Carregar Mais Usuários
            </Button>
          </div>
        )}
      </Card>

      {/* Modal de Criação / Edição */}
      <UserEditModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        user={selectedUser}
        onSave={handleSaveUser}
      />
    </div>
  );
};

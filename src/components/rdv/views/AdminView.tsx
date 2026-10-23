import React, { useState, useMemo } from 'react';
import {
  Users,
  ShieldCheck,
  UserPlus,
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

  const [users, setUsers] = useState<ActiveUser[]>(() => StorageService.getUsers());
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>(() => StorageService.getAdminAuditLogs());
  const [activeTab, setActiveTab] = useState<'users' | 'audit' | 'overview'>('users');

  // Filters
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<string>('todos');
  const [statusFilter, setStatusFilter] = useState<string>('todos');

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [editingUser, setEditingUser] = useState<ActiveUser | null>(null);
  const [toggleTargetUser, setToggleTargetUser] = useState<ActiveUser | null>(null);

  // Form states for Create / Edit
  const [formName, setFormName] = useState<string>('');
  const [formEmail, setFormEmail] = useState<string>('');
  const [formRole, setFormRole] = useState<UserRole>('Colaborador');
  const [formDepartment, setFormDepartment] = useState<string>('');
  const [formStatus, setFormStatus] = useState<UserStatus>('Ativo');
  const [formError, setFormError] = useState<string | null>(null);

  const reloadData = () => {
    setUsers(StorageService.getUsers());
    setAuditLogs(StorageService.getAdminAuditLogs());
    if (onRefreshData) onRefreshData();
  };

  // KPIs
  const totalUsers = users.length;
  const activeCount = users.filter(u => u.status !== 'Inativo').length;
  const travelersCount = users.filter(u => u.role === 'Colaborador').length;
  const financeCount = users.filter(u => u.role === 'Auditor Financeiro' || u.role === 'Gestor Aprovador').length;
  const adminCount = users.filter(u => u.role === 'Administrador').length;

  const totalSpentAll = expenses.reduce((s, e) => s + e.totalAmount, 0);

  // Filtered Users
  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      if (roleFilter !== 'todos' && u.role !== roleFilter) return false;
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
  }, [users, roleFilter, statusFilter, searchTerm]);

  const handleOpenCreateModal = () => {
    setEditingUser(null);
    setFormName('');
    setFormEmail('');
    setFormRole('Colaborador');
    setFormDepartment('Comercial & Vendas');
    setFormStatus('Ativo');
    setFormError(null);
    setIsCreateModalOpen(true);
  };

  const handleOpenEditModal = (u: ActiveUser) => {
    setEditingUser(u);
    setFormName(u.name);
    setFormEmail(u.email);
    setFormRole(u.role);
    setFormDepartment(u.department);
    setFormStatus(u.status || 'Ativo');
    setFormError(null);
    setIsCreateModalOpen(true);
  };

  const handleSaveUserForm = (e: React.FormEvent) => {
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

    if (editingUser) {
      // Editing existing user
      StorageService.updateUser(
        {
          ...editingUser,
          name: cleanName,
          email: cleanEmail,
          role: formRole,
          department: formDepartment.trim() || 'Geral',
          status: formStatus
        },
        activeUser
      );
      toast({
        type: 'success',
        title: 'Usuário atualizado com sucesso!',
        description: `${cleanName} — Perfil: ${formRole}`
      });
    } else {
      // Creating new user: check duplicate
      const existing = StorageService.getUserByEmail(cleanEmail);
      if (existing) {
        setFormError(`Já existe um usuário cadastrado com o e-mail "${cleanEmail}".`);
        return;
      }

      StorageService.registerUser(
        {
          name: cleanName,
          email: cleanEmail,
          role: formRole,
          department: formDepartment.trim() || 'Geral',
          status: formStatus
        },
        activeUser
      );
      toast({
        type: 'success',
        title: 'Novo usuário cadastrado!',
        description: `${cleanName} foi adicionado como ${formRole}.`
      });
    }

    setIsCreateModalOpen(false);
    reloadData();
  };

  const handleConfirmToggleStatus = () => {
    if (!toggleTargetUser || !toggleTargetUser.id) return;
    StorageService.toggleUserStatus(toggleTargetUser.id, activeUser);
    const newSt = toggleTargetUser.status === 'Inativo' ? 'ativada' : 'desativada';
    toast({
      type: 'info',
      title: 'Situação da conta alterada',
      description: `Conta de ${toggleTargetUser.name} foi ${newSt}.`
    });
    setToggleTargetUser(null);
    reloadData();
  };

  return (
    <div className="space-y-6 animate-in fade-in pb-16">
      {/* 1. Header do Administrador */}
      <div className="bg-[#1c0a15] rounded-3xl p-5 sm:p-7 border border-[#3b1227] shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-widest text-[#f4728f] block">
              Painel do Administrador (ADM)
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-950/80 text-purple-300 border border-purple-800">
              Acesso Restrito
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-1">
            Gestão de Usuários & Governança
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
            Cadastre novos colaboradores, altere perfis de acesso, ative ou desative contas e consulte a trilha de auditoria do sistema.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={handleOpenCreateModal}
            className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#821a36] to-[#a32247] hover:from-[#961e3f] hover:to-[#ba2752] text-white text-xs sm:text-sm font-bold shadow-lg shadow-[#821a36]/40 transition-all cursor-pointer"
          >
            <UserPlus className="w-4 h-4 text-[#fca5a5]" />
            Cadastrar Novo Usuário
          </button>
        </div>
      </div>

      {/* 2. KPIs Administrativos */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-[#1c0a15] rounded-2xl p-4 sm:p-5 border border-[#381123] shadow-xs">
          <span className="text-[11px] font-semibold text-slate-400 block truncate">
            Total de Usuários
          </span>
          <p className="text-xl sm:text-2xl font-black text-white mt-1">
            {totalUsers}
          </p>
          <span className="text-[10px] text-emerald-400 block mt-0.5">
            {activeCount} contas ativas
          </span>
        </div>

        <div className="bg-[#1c0a15] rounded-2xl p-4 sm:p-5 border border-[#381123] shadow-xs">
          <span className="text-[11px] font-semibold text-slate-400 block truncate">
            Perfil Viajante
          </span>
          <p className="text-xl sm:text-2xl font-black text-[#f4728f] mt-1">
            {travelersCount}
          </p>
          <span className="text-[10px] text-slate-400 block mt-0.5">
            Lançamento de despesas
          </span>
        </div>

        <div className="bg-[#1c0a15] rounded-2xl p-4 sm:p-5 border border-[#381123] shadow-xs">
          <span className="text-[11px] font-semibold text-slate-400 block truncate">
            Perfil Financeiro
          </span>
          <p className="text-xl sm:text-2xl font-black text-blue-400 mt-1">
            {financeCount}
          </p>
          <span className="text-[10px] text-slate-400 block mt-0.5">
            Auditoria & aprovações
          </span>
        </div>

        <div className="bg-[#1c0a15] rounded-2xl p-4 sm:p-5 border border-[#381123] shadow-xs">
          <span className="text-[11px] font-semibold text-slate-400 block truncate">
            Administradores
          </span>
          <p className="text-xl sm:text-2xl font-black text-purple-400 mt-1">
            {adminCount}
          </p>
          <span className="text-[10px] text-slate-400 block mt-0.5">
            Gestão do sistema
          </span>
        </div>

        <div className="bg-[#1c0a15] rounded-2xl p-4 sm:p-5 border border-[#381123] shadow-xs col-span-2 lg:col-span-1">
          <span className="text-[11px] font-semibold text-slate-400 block truncate">
            RDVs & Despesas
          </span>
          <p className="text-xl sm:text-2xl font-black text-amber-300 mt-1">
            {rdvs.length}
          </p>
          <span className="text-[10px] text-slate-400 block mt-0.5">
            R$ {totalSpentAll.toFixed(2)} lançados
          </span>
        </div>
      </div>

      {/* 3. Abas Principais (Usuários, Auditoria, Visão Geral) */}
      <div className="flex items-center gap-2 border-b border-[#361023] pb-2">
        <button
          onClick={() => setActiveTab('users')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'users'
              ? 'bg-[#821a36] text-white shadow-sm'
              : 'text-slate-400 hover:text-white hover:bg-[#250d1b]'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Usuários Cadastrados ({users.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('audit')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'audit'
              ? 'bg-[#821a36] text-white shadow-sm'
              : 'text-slate-400 hover:text-white hover:bg-[#250d1b]'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Auditoria Administrativa ({auditLogs.length})</span>
        </button>
      </div>

      {/* 4. Conteúdo da Aba: Usuários */}
      {activeTab === 'users' && (
        <div className="bg-[#1c0a15] rounded-2xl border border-[#381123] shadow-xs overflow-hidden space-y-4">
          {/* Barra de Filtros */}
          <div className="p-4 sm:p-5 border-b border-[#361023] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Buscar por nome, e-mail ou departamento..."
                className="w-full text-xs sm:text-sm pl-9 pr-3 py-2 rounded-xl bg-[#280c1d] border border-[#44152e] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#f4728f]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-300">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <span>Perfil:</span>
                <select
                  value={roleFilter}
                  onChange={e => setRoleFilter(e.target.value)}
                  className="bg-[#280c1d] border border-[#44152e] text-slate-200 text-xs rounded-xl px-2.5 py-1.5 focus:outline-none"
                >
                  <option value="todos">Todos os Perfis</option>
                  <option value="Colaborador">Viajante (Colaborador)</option>
                  <option value="Auditor Financeiro">Auditor Financeiro</option>
                  <option value="Gestor Aprovador">Gestor Aprovador</option>
                  <option value="Administrador">Administrador (ADM)</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-slate-300">
                <span>Situação:</span>
                <select
                  value={statusFilter}
                  onChange={e => setStatusFilter(e.target.value)}
                  className="bg-[#280c1d] border border-[#44152e] text-slate-200 text-xs rounded-xl px-2.5 py-1.5 focus:outline-none"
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
              <thead className="bg-[#14080e] text-slate-400 font-semibold border-b border-[#361023]">
                <tr>
                  <th className="p-3 pl-5">Usuário</th>
                  <th className="p-3">E-mail Corporativo</th>
                  <th className="p-3">Perfil de Acesso</th>
                  <th className="p-3">Departamento</th>
                  <th className="p-3 text-center">Situação</th>
                  <th className="p-3 text-right pr-5">Ações Administrativas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#361023]">
                {filteredUsers.map(u => {
                  const isInactive = u.status === 'Inativo';
                  const isCurrentUser = activeUser.email.toLowerCase() === u.email.toLowerCase();

                  return (
                    <tr key={u.id || u.email} className="hover:bg-[#250d1b] transition-colors">
                      <td className="p-3 pl-5">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs text-white shrink-0 ${
                            u.role === 'Administrador'
                              ? 'bg-purple-900 border border-purple-600'
                              : u.role === 'Auditor Financeiro' || u.role === 'Gestor Aprovador'
                              ? 'bg-blue-900 border border-blue-600'
                              : 'bg-[#821a36] border border-[#a32247]'
                          }`}>
                            {u.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-bold text-white block">
                              {u.name}
                              {isCurrentUser && (
                                <span className="ml-1.5 text-[10px] text-[#f4728f] font-normal">
                                  (Você)
                                </span>
                              )}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="p-3 font-mono text-slate-300">
                        {u.email}
                      </td>

                      <td className="p-3">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          u.role === 'Administrador'
                            ? 'bg-purple-950/80 text-purple-300 border-purple-800'
                            : u.role === 'Auditor Financeiro'
                            ? 'bg-blue-950/80 text-blue-300 border-blue-800'
                            : u.role === 'Gestor Aprovador'
                            ? 'bg-cyan-950/80 text-cyan-300 border-cyan-800'
                            : 'bg-[#2b0f1e] text-[#f4728f] border-[#48152e]'
                        }`}>
                          <Shield className="w-3 h-3 shrink-0" />
                          <span>{u.role}</span>
                        </span>
                      </td>

                      <td className="p-3 text-slate-300">
                        {u.department}
                      </td>

                      <td className="p-3 text-center">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          isInactive
                            ? 'bg-rose-950/80 text-rose-300 border-rose-800'
                            : 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                        }`}>
                          {isInactive ? <XCircle className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                          <span>{isInactive ? 'Inativa' : 'Ativa'}</span>
                        </span>
                      </td>

                      <td className="p-3 text-right pr-5">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => handleOpenEditModal(u)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#341126] transition-colors cursor-pointer"
                            title="Editar Perfil ou Dados"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          {!isCurrentUser && (
                            <button
                              onClick={() => setToggleTargetUser(u)}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                isInactive
                                  ? 'text-emerald-400 hover:bg-emerald-950/60'
                                  : 'text-rose-400 hover:bg-rose-950/60'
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
        <div className="bg-[#1c0a15] rounded-2xl border border-[#381123] shadow-xs p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-white">
              Histórico de Alterações Administrativas
            </h3>
            <p className="text-xs text-slate-400">
              Registro cronológico de cadastro de usuários, mudanças de perfis e bloqueios de acesso
            </p>
          </div>

          {auditLogs.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              <Clock className="w-8 h-8 mx-auto text-slate-600 mb-2" />
              <p className="text-xs">Nenhum evento administrativo registrado recentemente.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {auditLogs.map(log => (
                <div
                  key={log.id}
                  className="p-3.5 rounded-xl bg-[#230c1a] border border-[#3d1329] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">{log.action}</span>
                      <span className="text-[10px] text-slate-400">
                        {new Date(log.timestamp).toLocaleString('pt-BR')}
                      </span>
                    </div>
                    <p className="text-slate-300">{log.details}</p>
                    <p className="text-[11px] text-slate-400">
                      Executado por <strong>{log.adminName}</strong> ({log.adminEmail})
                    </p>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#180812] text-slate-300 border border-[#44152e] shrink-0 self-start sm:self-auto">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/80 backdrop-blur-xs">
          <div className="bg-[#1c0a15] rounded-2xl w-full max-w-lg border border-[#3b1227] shadow-2xl overflow-hidden animate-in zoom-in-95">
            <div className="px-6 py-4 bg-[#160811] border-b border-[#361023] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#821a36]/30 border border-[#a32247]/40 flex items-center justify-center text-[#f4728f]">
                  <UserPlus className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-white">
                  {editingUser ? `Editar Usuário: ${editingUser.name}` : 'Cadastrar Novo Usuário'}
                </h3>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveUserForm} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  placeholder="Ex: Carlos Eduardo Silveira"
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl bg-[#280c1d] border border-[#44152e] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#f4728f]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  E-mail Corporativo *
                </label>
                <input
                  type="email"
                  required
                  value={formEmail}
                  onChange={e => setFormEmail(e.target.value)}
                  placeholder="usuario@empresa.com.br"
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl bg-[#280c1d] border border-[#44152e] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#f4728f]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Perfil de Acesso *
                  </label>
                  <select
                    value={formRole}
                    onChange={e => setFormRole(e.target.value as UserRole)}
                    className="w-full text-xs px-3 py-2.5 rounded-xl bg-[#280c1d] border border-[#44152e] text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#f4728f]"
                  >
                    <option value="Colaborador">Viajante (Colaborador)</option>
                    <option value="Auditor Financeiro">Auditor Financeiro</option>
                    <option value="Gestor Aprovador">Gestor Aprovador</option>
                    <option value="Administrador">Administrador (ADM)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Situação da Conta *
                  </label>
                  <select
                    value={formStatus}
                    onChange={e => setFormStatus(e.target.value as UserStatus)}
                    className="w-full text-xs px-3 py-2.5 rounded-xl bg-[#280c1d] border border-[#44152e] text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#f4728f]"
                  >
                    <option value="Ativo">Ativo (Acesso Liberado)</option>
                    <option value="Inativo">Inativo (Acesso Bloqueado)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Departamento / Área
                </label>
                <input
                  type="text"
                  value={formDepartment}
                  onChange={e => setFormDepartment(e.target.value)}
                  placeholder="Ex: Comercial, Marketing, Engenharia..."
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl bg-[#280c1d] border border-[#44152e] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#f4728f]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#361023]">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-[#280c1d] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#821a36] to-[#a32247] hover:from-[#961e3f] text-white text-xs font-bold shadow-md cursor-pointer"
                >
                  {editingUser ? 'Salvar Alterações' : 'Cadastrar Usuário'}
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

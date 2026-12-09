import React, { useState, useMemo, useEffect } from 'react';
import { 
  Shield, 
  Search, 
  Filter, 
  Download, 
  LogIn, 
  LogOut, 
  FileText, 
  UserCheck, 
  AlertCircle, 
  Clock, 
  Calendar,
  Layers,
  CheckCircle2, 
  Database,
  Trash2,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  X,
  AlertTriangle,
  RotateCcw,
  Eye
} from 'lucide-react';
import { Card, Spinner, Badge, Button } from '../../ui';
import { AuditLog, UserRole } from '../../../types';
import { ROLE_DISPLAY_NAMES } from '../../../rbac';
import { deleteAuditLog, batchDeleteAuditLogs, getAuditLogsTotalCount } from '../../../services/firebaseService';
import { fetchSystemAuditLogsFromTurso, fetchSystemAuditLogsCountFromTurso } from '../../../services/systemLogService';
import { StandardDetailModal } from '../../common';

export interface AuditingTabProps {
  logs: AuditLog[];
  isLoading: boolean;
  userRole?: UserRole;
  loadMore?: () => void;
  hasMore?: boolean;
}

export const AuditingTab: React.FC<AuditingTabProps> = ({
  logs,
  isLoading,
  loadMore,
  hasMore,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [actionCategory, setActionCategory] = useState<string>('ALL');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');

  // Estados de Paginação Padronizada (12 registros por página)
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 12;

  // Estado para Modal de Detalhes do Log (Auditoria)
  const [logParaDetalhes, setLogParaDetalhes] = useState<AuditLog | null>(null);

  // Estados de Limpeza por Período (Governança de Retenção)
  const [isPeriodCleanModalOpen, setIsPeriodCleanModalOpen] = useState<boolean>(false);
  const [cleanMode, setCleanMode] = useState<'days' | 'range'>('days');
  const [cleanDays, setCleanDays] = useState<number>(30);
  const [cleanStartDate, setCleanStartDate] = useState<string>('');
  const [cleanEndDate, setCleanEndDate] = useState<string>('');
  const [isCleaningPeriod, setIsCleaningPeriod] = useState<boolean>(false);
  const [cleanSuccessMsg, setCleanSuccessMsg] = useState<string | null>(null);

  // Contagem global total de eventos no banco de dados
  const [totalBancoCount, setTotalBancoCount] = useState<number>(0);
  const [isRefreshingTurso, setIsRefreshingTurso] = useState<boolean>(false);

  const handleRefreshFromTurso = async () => {
    setIsRefreshingTurso(true);
    try {
      const [, total] = await Promise.all([
        fetchSystemAuditLogsFromTurso(1000),
        fetchSystemAuditLogsCountFromTurso()
      ]);
      setTotalBancoCount(total);
    } catch (_) {
      // Silencioso
    } finally {
      setIsRefreshingTurso(false);
    }
  };

  useEffect(() => {
    fetchSystemAuditLogsFromTurso(1000).catch(() => {});
  }, []);

  useEffect(() => {
    let isMounted = true;
    getAuditLogsTotalCount().then((count) => {
      if (isMounted && count > 0) {
        setTotalBancoCount(count);
      }
    });
    return () => { isMounted = false; };
  }, [logs.length]);

  // Resetar página quando filtros mudarem
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, actionCategory, roleFilter]);

  // Formatação segura de timestamps (Timestamp Firestore, Date ou ISO string)
  const formatTimestamp = (timestamp: any) => {
    if (!timestamp) return '...';
    try {
      const date =
        typeof timestamp?.toDate === 'function'
          ? timestamp.toDate()
          : timestamp instanceof Date
          ? timestamp
          : new Date(timestamp);
      if (!date || isNaN(date.getTime())) {
        return 'Data inválida';
      }
      return date.toLocaleString('pt-BR');
    } catch {
      return 'Data inválida';
    }
  };

  const getActionCategory = (action: string) => {
    if (action.includes('login') || action.includes('logout')) return 'AUTH';
    if (action.includes('ticket')) return 'TICKET';
    if (action.includes('asset') || action.includes('item')) return 'ASSET';
    if (action.includes('user')) return 'USER';
    return 'OTHER';
  };

  const getTargetUserLabel = (details?: Record<string, any>): string => {
    if (!details) return '';
    const candidate = details.username || details.targetUsername || details.name || details.nome || details.email || details.user;
    if (candidate && typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
    if (details.userId || details.targetUserId) {
      const id = String(details.userId || details.targetUserId).trim();
      if (id) return `ID ${id}`;
    }
    return '';
  };

  const getRoleLabel = (details?: Record<string, any>): string => {
    if (!details) return '';
    const r = details.role || details.newRole || details.perfil;
    if (r && typeof r === 'string' && r.trim()) {
      return ROLE_DISPLAY_NAMES[r as UserRole] || r.trim();
    }
    return '';
  };

  const formatActionDescription = (log: AuditLog) => {
    const rawAction = (log.action || '').trim();
    const actionKey = rawAction.toLowerCase();
    const targetUser = getTargetUserLabel(log.details);
    const roleLabel = getRoleLabel(log.details);

    switch (actionKey) {
      case 'login':
        return 'Acessou o sistema.';
      case 'logout':
        return 'Encerrou a sessão no sistema.';
      case 'view_change':
        return `Navegou para o módulo "${log.details?.to || 'desconhecido'}".`;
      case 'create_ticket':
        return `Criou a Ordem de Serviço para o equipamento ${log.details?.equipment || '-'}.`;
      case 'update_ticket':
        return `Atualizou os dados da OS-${String(log.details?.ticketNumber || '').padStart(4, '0')}.`;
      case 'start_ticket_work':
        return `Iniciou o atendimento da OS-${String(log.details?.ticketNumber || '').padStart(4, '0')}.`;
      case 'finish_ticket_work':
        return `Finalizou com êxito a OS-${String(log.details?.ticketNumber || '').padStart(4, '0')}.`;
      case 'validate_ticket':
        return `Validou a conclusão da OS-${String(log.details?.ticketNumber || '').padStart(4, '0')}.`;
      case 'create_asset':
        return `Cadastrou o ativo ${log.details?.assetName || '-'}.`;
      case 'add_user':
      case 'add user':
      case 'create_user':
      case 'create user':
        if (targetUser && roleLabel) {
          return `Adicionou o usuário ${targetUser} com perfil ${roleLabel}.`;
        }
        if (targetUser) {
          return `Adicionou o usuário ${targetUser}.`;
        }
        if (roleLabel) {
          return `Adicionou novo usuário com perfil ${roleLabel}.`;
        }
        return 'Adicionou novo usuário no sistema.';
      case 'update_user':
      case 'update user':
      case 'edit_user':
      case 'edit user':
        if (targetUser && roleLabel) {
          return `Atualizou o cadastro do usuário ${targetUser} (Perfil: ${roleLabel}).`;
        }
        if (targetUser) {
          return `Atualizou o cadastro do usuário ${targetUser}.`;
        }
        if (roleLabel) {
          return `Atualizou o cadastro de usuário (Perfil: ${roleLabel}).`;
        }
        return 'Atualizou o cadastro de usuário.';
      case 'update_user_role':
      case 'update user role':
        if (targetUser && roleLabel) {
          return `Alterou a permissão do usuário ${targetUser} para ${roleLabel}.`;
        }
        if (targetUser) {
          return `Alterou a permissão do usuário ${targetUser}.`;
        }
        if (roleLabel) {
          return `Alterou a permissão de usuário para ${roleLabel}.`;
        }
        return 'Alterou permissões de usuário.';
      case 'delete_user':
      case 'delete user':
        if (targetUser) {
          return `Excluiu o usuário ${targetUser}.`;
        }
        return 'Excluiu usuário do sistema.';
      case 'delete_ticket':
        return `Excluiu a OS-${String(log.details?.ticketNumber || '').padStart(4, '0')}.`;
      case 'reset_password':
      case 'reset password':
        if (targetUser) {
          return `Redefiniu a senha de acesso do usuário ${targetUser} para o padrão inicial.`;
        }
        return 'Redefiniu a senha de acesso de usuário para o padrão inicial.';
      case 'toggle_user_status':
      case 'toggle user status': {
        const newStatus = log.details?.newStatus || log.details?.status;
        if (targetUser && newStatus) {
          return `Alterou o status do usuário ${targetUser} para "${newStatus}".`;
        }
        if (targetUser) {
          return `Alterou o status do usuário ${targetUser}.`;
        }
        return 'Alterou o status de usuário.';
      }
      case 'restore_backup':
        return 'Executou processo de restauração do sistema a partir de arquivo de backup.';
      case 'create_backup':
        return 'Gerou snapshot de backup dos registros do sistema.';
      case 'update_signature':
      case 'update signature':
      case 'UPDATE_SIGNATURE':
        if (targetUser) {
          return `Atualizou a assinatura digital oficial do usuário ${targetUser}.`;
        }
        return 'Atualizou a assinatura digital oficial de usuário.';
      case 'restore_item':
        return `Restaurou o item da lixeira (${log.details?.itemType || 'registro'} #${log.details?.itemId || '-'}).`;
      case 'permanent_delete_batch':
        return `Excluiu permanentemente ${log.details?.count || 'múltiplos'} itens da lixeira.`;
      default:
        return rawAction.replace(/_/g, ' ');
    }
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'admin':
        return 'red' as const;
      case 'manutencao':
        return 'blue' as const;
      case 'control':
        return 'purple' as const;
      case 'qualidade':
        return 'indigo' as const;
      default:
        return 'gray' as const;
    }
  };

  // Estatísticas do Topo com métricas precisas
  const stats = useMemo(() => {
    const loadedCount = logs.length;
    const loginsCount = logs.filter((l) => l.action === 'login').length;
    const logoutsCount = logs.filter((l) => l.action === 'logout').length;
    const securityCount = logs.filter((l) => l.action.includes('user') || l.action.includes('role') || l.action.includes('password')).length;
    const uniqueUsers = new Set(logs.map((l) => l.userEmail)).size;
    return { loadedCount, loginsCount, logoutsCount, securityCount, uniqueUsers };
  }, [logs]);

  // Filtragem dos Logs
  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (roleFilter !== 'ALL' && log.userRole !== roleFilter) return false;
      if (actionCategory !== 'ALL' && getActionCategory(log.action) !== actionCategory) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchUser = (log.userEmail || '').toLowerCase().includes(q);
        const matchAction = (log.action || '').toLowerCase().includes(q);
        const matchDesc = formatActionDescription(log).toLowerCase().includes(q);
        const matchDetails = JSON.stringify(log.details || {}).toLowerCase().includes(q);
        if (!matchUser && !matchAction && !matchDesc && !matchDetails) return false;
      }
      return true;
    });
  }, [logs, roleFilter, actionCategory, searchQuery]);

  // Paginação Calculada (12 registros por página)
  const totalPages = Math.ceil(filteredLogs.length / pageSize) || 1;
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const paginatedLogs = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [filteredLogs, safePage, pageSize]);

  const startIndex = filteredLogs.length > 0 ? (safePage - 1) * pageSize + 1 : 0;
  const endIndex = Math.min(safePage * pageSize, filteredLogs.length);
  const totalGlobalRegistrado = Math.max(totalBancoCount, logs.length);

  // Logs correspondentes para a Limpeza por Período
  const logsToDelete = useMemo(() => {
    if (!isPeriodCleanModalOpen) return [];
    const now = new Date();
    if (cleanMode === 'days') {
      const cutoff = new Date(now.getTime() - cleanDays * 24 * 60 * 60 * 1000);
      return logs.filter(l => {
        const raw = l.createdAt as any;
        const d = raw?.toDate ? raw.toDate() : new Date(raw);
        return d < cutoff;
      });
    } else {
      const start = cleanStartDate ? new Date(`${cleanStartDate}T00:00:00`) : new Date(0);
      const end = cleanEndDate ? new Date(`${cleanEndDate}T23:59:59`) : new Date();
      return logs.filter(l => {
        const raw = l.createdAt as any;
        const d = raw?.toDate ? raw.toDate() : new Date(raw);
        return d >= start && d <= end;
      });
    }
  }, [logs, isPeriodCleanModalOpen, cleanMode, cleanDays, cleanStartDate, cleanEndDate]);



  // 2. Executar Limpeza em Lote por Período
  const handleConfirmBatchClean = async () => {
    if (logsToDelete.length === 0) return;
    setIsCleaningPeriod(true);
    try {
      const ids = logsToDelete.map(l => l.id);
      await batchDeleteAuditLogs(ids);
      setCleanSuccessMsg(`${ids.length} registros de log foram excluídos com sucesso.`);
      setTimeout(() => {
        setIsPeriodCleanModalOpen(false);
        setCleanSuccessMsg(null);
      }, 1500);
    } catch (err: any) {
      alert('Erro ao limpar logs: ' + err.message);
    } finally {
      setIsCleaningPeriod(false);
    }
  };

  // Exportação CSV
  const handleExportCSV = () => {
    if (filteredLogs.length === 0) return;

    const headers = ['Data/Hora', 'Usuario', 'Permissao', 'Acao', 'Detalhes'];
    const rows = filteredLogs.map((l) => [
      formatTimestamp(l.createdAt),
      l.userEmail,
      l.userRole,
      l.action,
      JSON.stringify(l.details || {}).replace(/"/g, '""'),
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(';'), ...rows.map((e) => e.map((val) => `"${val}"`).join(';'))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `trilha_auditoria_capri_nexus_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* 4 Cards de Indicadores do Topo */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total de Eventos</span>
            <div className="p-2 rounded-xl bg-slate-500/10 text-slate-500">
              <Database size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-800 dark:text-slate-100 font-mono mt-1">
            {totalGlobalRegistrado}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {filteredLogs.length !== totalGlobalRegistrado 
              ? `${filteredLogs.length} filtrados (${stats.loadedCount} na memória)` 
              : `${stats.loadedCount} eventos sincronizados na sessão`}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Logins e Entradas</span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500">
              <LogIn size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-1">
            {stats.loginsCount}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">{stats.logoutsCount} logouts registrados</p>
        </div>

        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Segurança e Contas</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
              <Shield size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 font-mono mt-1">
            {stats.securityCount}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Gestão de acessos e perfis</p>
        </div>

        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Usuários Ativos</span>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
              <UserCheck size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-blue-600 dark:text-blue-400 font-mono mt-1">
            {stats.uniqueUsers}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Identificados no histórico</p>
        </div>
      </div>

      {/* Barra de Filtros, Busca, Limpeza de Período & Exportação */}
      <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {/* Campo de Busca */}
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar em logs (usuário, ação, OS, detalhes)..."
              className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* Filtro por Categoria */}
          <div className="flex items-center gap-2 shrink-0">
            <select
              value={actionCategory}
              onChange={(e) => setActionCategory(e.target.value)}
              className="px-3 py-2 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
            >
              <option value="ALL">Todas as Categorias</option>
              <option value="AUTH">Logins e Sessões</option>
              <option value="TICKET">Ordens de Serviço</option>
              <option value="ASSET">Ativos e Cadastros</option>
              <option value="USER">Segurança e Usuários</option>
              <option value="OTHER">Outras Ações</option>
            </select>
          </div>

          {/* Filtro por Role */}
          <div className="flex items-center gap-2 shrink-0">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as any)}
              className="px-3 py-2 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
            >
              <option value="ALL">Todos os Níveis</option>
              {Object.entries(ROLE_DISPLAY_NAMES).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Botões de Ação: Atualizar, Limpeza por Período e Exportar CSV */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={handleRefreshFromTurso}
            disabled={isRefreshingTurso}
            className="px-3.5 py-2 text-xs font-bold rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Atualizar logs diretamente do Turso"
          >
            <RotateCcw size={14} className={isRefreshingTurso ? 'animate-spin' : ''} /> Atualizar
          </button>

          <button
            type="button"
            onClick={() => setIsPeriodCleanModalOpen(true)}
            className="px-3.5 py-2 text-xs font-bold rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Programar limpeza de logs por período"
          >
            <Trash2 size={14} /> Limpeza por Período
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filteredLogs.length === 0}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-40"
          >
            <Download size={14} /> Exportar CSV ({filteredLogs.length})
          </button>
        </div>
      </div>

      {/* Tabela de Logs com Paginação e Exclusão Individual */}
      <Card className="p-0 overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-md">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-xs sm:text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950/80 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-5 py-3.5 text-left">Data e Horário</th>
                <th className="px-5 py-3.5 text-left">Colaborador / Login</th>
                <th className="px-5 py-3.5 text-left">Nível</th>
                <th className="px-5 py-3.5 text-left">Ação Transacional</th>
                <th className="px-4 py-3.5 text-center w-28">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {isLoading && logs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center">
                    <Spinner className="mx-auto" />
                    <p className="text-xs text-slate-400 mt-2">Carregando trilha de auditoria...</p>
                  </td>
                </tr>
              )}

              {!isLoading && filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <Shield size={28} className="mx-auto mb-2 opacity-40" />
                    <p className="font-bold text-sm text-slate-300">Nenhum evento registrado</p>
                    <p className="text-xs text-slate-500 mt-0.5">Tente limpar os filtros de busca.</p>
                  </td>
                </tr>
              )}

              {paginatedLogs.map((log) => {
                const isLogin = log.action === 'login';
                const isLogout = log.action === 'logout';
                const isSecurity = log.action.includes('user') || log.action.includes('role');

                return (
                  <tr 
                    key={log.id} 
                    onClick={() => setLogParaDetalhes(log)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors group cursor-pointer"
                  >
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatTimestamp(log.createdAt)}
                    </td>

                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 truncate max-w-xs">
                        {log.userEmail}
                      </div>
                    </td>

                    <td className="px-5 py-3.5">
                      <Badge color={getRoleBadgeColor(log.userRole)}>
                        {ROLE_DISPLAY_NAMES[log.userRole] || log.userRole}
                      </Badge>
                    </td>

                    <td className="px-5 py-3.5 text-slate-700 dark:text-slate-300">
                      <div className="flex items-center gap-2">
                        {isLogin ? (
                          <LogIn size={14} className="text-emerald-500 shrink-0" />
                        ) : isLogout ? (
                          <LogOut size={14} className="text-slate-400 shrink-0" />
                        ) : isSecurity ? (
                          <Shield size={14} className="text-amber-500 shrink-0" />
                        ) : (
                          <FileText size={14} className="text-blue-500 shrink-0" />
                        )}
                        <span className="font-medium text-xs sm:text-sm">{formatActionDescription(log)}</span>
                      </div>
                    </td>

                    {/* Ações Padronizadas: Ação Principal é Ver detalhes */}
                    <td className="px-4 py-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setLogParaDetalhes(log)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900/80 border border-amber-200 dark:border-amber-800 rounded-lg transition-colors cursor-pointer"
                        title="Ver detalhes completos do evento de auditoria"
                      >
                        <Eye size={13} className="text-amber-600 dark:text-amber-400" />
                        <span>Ver detalhes</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Rodapé Oficial da Tabela: Paginação Padronizada de 12 Registros por Página */}
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950/80 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div>
            Mostrando <strong>{startIndex}–{endIndex}</strong> de{' '}
            <strong>{filteredLogs.length}</strong> eventos
            {filteredLogs.length !== totalGlobalRegistrado && totalGlobalRegistrado > 0 && (
              <span className="text-slate-400 dark:text-slate-500 ml-1">
                (filtrados de um total de {totalGlobalRegistrado} no sistema)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft size={14} /> Anterior
            </button>
            <span className="font-bold text-slate-700 dark:text-slate-300 px-1">
              Página {safePage} de {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages && !hasMore}
              onClick={() => {
                if (safePage < totalPages) {
                  setCurrentPage(p => p + 1);
                } else if (hasMore && loadMore) {
                  loadMore();
                  setCurrentPage(p => p + 1);
                }
              }}
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
            >
              Próxima <ChevronRight size={14} />
            </button>

            {hasMore && (
              <button
                type="button"
                onClick={() => loadMore && loadMore()}
                className="ml-2 px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/50 font-bold transition-colors cursor-pointer text-[11px]"
                title="Carregar mais eventos históricos da nuvem"
              >
                + Mais da Nuvem
              </button>
            )}
          </div>
        </div>

        {/* Sentinela de Scroll Infinito Automático */}
        {hasMore && (
          <div 
            ref={(node) => {
              if (!node || !loadMore || isLoading) return;
              const observer = new IntersectionObserver(
                (entries) => {
                  if (entries[0].isIntersecting && !isLoading) {
                    loadMore();
                  }
                },
                { threshold: 0.1, rootMargin: '120px' }
              );
              observer.observe(node);
              return () => observer.disconnect();
            }}
            className="text-center p-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <div className="flex items-center gap-2 text-xs text-amber-500 font-semibold">
                <Spinner className="w-3.5 h-3.5" />
                <span>Carregando registros anteriores da nuvem...</span>
              </div>
            ) : (
              <span className="text-[11px] text-slate-400 font-medium">
                Role para baixo para sincronizar mais eventos da nuvem
              </span>
            )}
          </div>
        )}
      </Card>

      {/* Modal de Detalhes Padronizado do Log (Auditoria) */}
      {logParaDetalhes && (
        <StandardDetailModal
          isOpen={true}
          onClose={() => setLogParaDetalhes(null)}
          title="Detalhes do Registro de Log"
          subtitle={formatActionDescription(logParaDetalhes)}
          badge={
            <Badge color={getRoleBadgeColor(logParaDetalhes.userRole)}>
              {ROLE_DISPLAY_NAMES[logParaDetalhes.userRole] || logParaDetalhes.userRole}
            </Badge>
          }
          icon={<Shield className="text-amber-500" size={20} />}
          canEdit={false}
          canDelete={false}
        >
          <div className="space-y-5">
            {/* Grid de Informações do Evento */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Data e Horário</span>
                <p className="text-xs font-mono font-medium text-slate-800 dark:text-slate-200">
                  {formatTimestamp(logParaDetalhes.createdAt)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Colaborador / E-mail</span>
                <p className="text-xs font-mono font-medium text-slate-800 dark:text-slate-200 truncate">
                  {logParaDetalhes.userEmail}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Ação Transacional</span>
                <p className="text-xs font-mono font-semibold text-amber-600 dark:text-amber-400">
                  {logParaDetalhes.action}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Categoria do Evento</span>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {getActionCategory(logParaDetalhes.action)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 space-y-1 sm:col-span-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Identificador Único do Log (ID)</span>
                <p className="text-xs font-mono text-slate-600 dark:text-slate-400 select-all">
                  {logParaDetalhes.id}
                </p>
              </div>
            </div>

            {/* Carga de Dados (Payload JSON) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Carga Útil do Evento (Payload JSON)
                </span>
                <span className="text-[10px] text-slate-400 font-mono">
                  {Object.keys(logParaDetalhes.details || {}).length} propriedades registradas
                </span>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-950">
                <pre className="p-4 text-[11px] font-mono text-slate-200 overflow-x-auto max-h-[300px] leading-relaxed select-all">
                  {JSON.stringify(logParaDetalhes.details || {}, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </StandardDetailModal>
      )}

      {/* Modal de Limpeza de Logs por Período */}
      {isPeriodCleanModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="p-5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/30">
                  <CalendarRange size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider">
                    Limpeza Programada de Logs
                  </h3>
                  <p className="text-xs text-slate-400">
                    Excluir registros antigos para otimizar o banco de dados
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPeriodCleanModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4 text-xs">
              {cleanSuccessMsg ? (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/40 text-emerald-800 dark:text-emerald-200 text-center space-y-1">
                  <CheckCircle2 size={24} className="mx-auto text-emerald-500" />
                  <p className="font-bold text-sm">{cleanSuccessMsg}</p>
                </div>
              ) : (
                <>
                  {/* Seletor de Modo: Dias vs Intervalo */}
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setCleanMode('days')}
                      className={`py-2 rounded-lg font-bold text-xs transition cursor-pointer ${
                        cleanMode === 'days'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                      }`}
                    >
                      Por Idade (Mais antigos que...)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCleanMode('range')}
                      className={`py-2 rounded-lg font-bold text-xs transition cursor-pointer ${
                        cleanMode === 'range'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                      }`}
                    >
                      Intervalo Personalizado (De / Até)
                    </button>
                  </div>

                  {cleanMode === 'days' ? (
                    <div className="space-y-2">
                      <label className="font-bold text-slate-700 dark:text-slate-300 block">
                        Selecione a idade dos registros para exclusão:
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {[
                          { days: 30, label: '30 Dias' },
                          { days: 60, label: '60 Dias' },
                          { days: 90, label: '90 Dias' },
                          { days: 365, label: '1 Ano' }
                        ].map(opt => (
                          <button
                            key={opt.days}
                            type="button"
                            onClick={() => setCleanDays(opt.days)}
                            className={`p-2.5 rounded-xl border font-bold text-xs text-center transition cursor-pointer ${
                              cleanDays === opt.days
                                ? 'bg-rose-500/10 border-rose-500 text-rose-600 dark:text-rose-400 font-black'
                                : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            &gt; {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                          Data Inicial (De):
                        </label>
                        <input
                          type="date"
                          value={cleanStartDate}
                          onChange={(e) => setCleanStartDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-mono text-xs focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                          Data Final (Até):
                        </label>
                        <input
                          type="date"
                          value={cleanEndDate}
                          onChange={(e) => setCleanEndDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-mono text-xs focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* Resumo dos registros afetados */}
                  <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-500/30 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
                      <AlertTriangle size={16} />
                      <span className="font-bold">Registros encontrados para limpeza:</span>
                    </div>
                    <span className="font-mono font-black text-amber-700 dark:text-amber-300 text-sm">
                      {logsToDelete.length} logs
                    </span>
                  </div>

                  {/* Botões do Rodapé */}
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsPeriodCleanModalOpen(false)}
                      disabled={isCleaningPeriod}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmBatchClean}
                      disabled={isCleaningPeriod || logsToDelete.length === 0}
                      className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {isCleaningPeriod ? (
                        <>
                          <RotateCcw size={14} className="animate-spin" />
                          <span>Excluindo logs...</span>
                        </>
                      ) : (
                        <>
                          <Trash2 size={14} />
                          <span>Excluir {logsToDelete.length} Logs</span>
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

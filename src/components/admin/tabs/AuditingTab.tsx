import React, { useState, useMemo } from 'react';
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
  Database
} from 'lucide-react';
import { Card, Spinner, Badge, Button } from '../../ui';
import { AuditLog, UserRole } from '../../../types';
import { ROLE_DISPLAY_NAMES } from '../../../rbac';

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

  const formatActionDescription = (log: AuditLog) => {
    switch (log.action) {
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
      case 'create_asset':
        return `Cadastrou o ativo ${log.details?.assetName || '-'}.`;
      case 'add_user':
        return `Adicionou o usuário ${log.details?.email || '-'} com perfil ${log.details?.role || '-'}.`;
      case 'update_user_role':
        return `Alterou a permissão de ${log.details?.email || '-'} para ${log.details?.role || '-'}.`;
      case 'delete_user':
        return `Moveu o usuário ${log.details?.email || '-'} para a Lixeira.`;
      case 'delete_ticket':
        return `Excluiu a OS-${String(log.details?.ticketNumber || '').padStart(4, '0')}.`;
      default:
        return log.action.replace(/_/g, ' ');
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

  // Estatísticas do Topo
  const stats = useMemo(() => {
    const total = logs.length;
    const logins = logs.filter((l) => l.action === 'login').length;
    const security = logs.filter((l) => l.action.includes('user') || l.action.includes('role')).length;
    const uniqueUsers = new Set(logs.map((l) => l.userEmail)).size;
    return { total, logins, security, uniqueUsers };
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
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Eventos de Log</span>
            <div className="p-2 rounded-xl bg-slate-500/10 text-slate-500">
              <Database size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-800 dark:text-slate-100 font-mono mt-1">
            {stats.total}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Trilha ativa no banco</p>
        </div>

        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Acessos & Logins</span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500">
              <LogIn size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-1">
            {stats.logins}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Autenticações registradas</p>
        </div>

        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Ações de Segurança</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
              <Shield size={18} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 font-mono mt-1">
            {stats.security}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Gestão de contas e perfis</p>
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
          <p className="text-[11px] text-slate-400 mt-0.5">Detectados na auditoria</p>
        </div>
      </div>

      {/* Barra de Filtros, Busca & Exportação */}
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
              <option value="AUTH">Logins & Sessões</option>
              <option value="TICKET">Ordens de Serviço</option>
              <option value="ASSET">Ativos & Cadastros</option>
              <option value="USER">Segurança & Usuários</option>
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

        {/* Botão Exportar CSV */}
        <div className="shrink-0">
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

      {/* Tabela de Logs */}
      <Card className="p-0 overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-md">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-xs sm:text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950/80 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-5 py-3.5 text-left">Data & Horário</th>
                <th className="px-5 py-3.5 text-left">Colaborador / E-mail</th>
                <th className="px-5 py-3.5 text-left">Nível</th>
                <th className="px-5 py-3.5 text-left">Ação Transacional</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {isLoading && logs.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-12 text-center">
                    <Spinner className="mx-auto" />
                    <p className="text-xs text-slate-400 mt-2">Carregando trilha de auditoria...</p>
                  </td>
                </tr>
              )}

              {!isLoading && filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-slate-400">
                    <Shield size={28} className="mx-auto mb-2 opacity-40" />
                    <p className="font-bold text-sm text-slate-300">Nenhum evento registrado</p>
                    <p className="text-xs text-slate-500 mt-0.5">Tente limpar os filtros de busca.</p>
                  </td>
                </tr>
              )}

              {filteredLogs.map((log) => {
                const isLogin = log.action === 'login';
                const isLogout = log.action === 'logout';
                const isSecurity = log.action.includes('user') || log.action.includes('role');

                return (
                  <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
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
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {hasMore && !isLoading && loadMore && (
          <div className="text-center p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
            <Button variant="secondary" onClick={loadMore}>
              Carregar Mais Registros de Log
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
};

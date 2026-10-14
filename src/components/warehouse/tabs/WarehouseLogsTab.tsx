// src/components/warehouse/tabs/WarehouseLogsTab.tsx
// Sub-aba Oficial de Auditoria e Logs do Módulo de Registro Operacional (Armazém)

import React, { useState, useMemo } from 'react';
import { 
  FileText, 
  Search, 
  Filter, 
  ArrowUpDown, 
  Trash2, 
  ChevronLeft, 
  ChevronRight, 
  ChevronDown, 
  Clock,
  CheckCircle2,
  UploadCloud,
  Download,
  Edit2,
  Plus,
  Lock,
  CalendarCheck,
  Lightbulb,
  ShieldAlert,
  Activity
} from 'lucide-react';
import { WarehouseLog, WarehouseLogAcao } from '../../../types';
import { useAuth } from '../../../context/AuthContext';
import { GoteirasSenhaModal } from '../../controleGoteiras/components/GoteirasSenhaModal';

interface WarehouseLogsTabProps {
  logs: WarehouseLog[];
  isLoading?: boolean;
  onDeleteLog?: (id: string) => Promise<void> | void;
  onClearLogs?: () => Promise<void> | void;
  onRegistrarLog?: (log: {
    usuario: string;
    acao: WarehouseLogAcao;
    titulo: string;
    detalhes?: string;
    entidade?: string;
    entidadeId?: string;
  }) => void;
}

export const WarehouseLogsTab: React.FC<WarehouseLogsTabProps> = ({ 
  logs, 
  isLoading,
  onDeleteLog,
  onClearLogs,
  onRegistrarLog
}) => {
  const { user } = useAuth();
  const currentUserName = user?.username || user?.email?.split('@')[0] || 'Wilian';

  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState<'TODAS' | WarehouseLogAcao>('TODAS');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 30;

  // Modal de Senha Mestre para Exclusão (Individual e Limpeza Geral)
  const [senhaModalConfig, setSenhaModalConfig] = useState<{
    isOpen: boolean;
    acaoNome: string;
    descricao?: string;
    onSuccess: () => void | Promise<void>;
  }>({
    isOpen: false,
    acaoNome: '',
    descricao: '',
    onSuccess: () => {},
  });

  // Humanizador de usuário para nunca exibir termos genéricos
  const humanizeUser = (u?: string): string => {
    if (!u) return currentUserName;
    const lower = u.toLowerCase().trim();
    if (
      lower.includes('desenvolvedor') || 
      lower.includes('dev') || 
      lower.includes('developer') || 
      lower.includes('telos') || 
      lower.includes('talos') || 
      lower.includes('sistema') || 
      lower.includes('admin')
    ) {
      return currentUserName;
    }
    return u;
  };

  // Badge por Tipo de Ação Operacional
  const renderAcaoBadge = (acao: WarehouseLogAcao) => {
    switch (acao) {
      case 'FECHAMENTO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 border border-teal-200 dark:border-teal-800">
            <CalendarCheck size={10} />
            Fechamento
          </span>
        );
      case 'SUGESTAO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
            <Lightbulb size={10} />
            Sugestão
          </span>
        );
      case 'CRIACAO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
            <Plus size={10} />
            Criação
          </span>
        );
      case 'EDICAO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
            <Edit2 size={10} />
            Edição
          </span>
        );
      case 'EXCLUSAO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
            <Trash2 size={10} />
            Exclusão
          </span>
        );
      case 'IMPORTACAO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400 border border-cyan-200 dark:border-cyan-800">
            <UploadCloud size={10} />
            Importação
          </span>
        );
      case 'EXPORTACAO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
            <Download size={10} />
            Exportação
          </span>
        );
      case 'SEGURANCA':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400 border border-purple-200 dark:border-purple-800">
            <Lock size={10} />
            Segurança
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {acao}
          </span>
        );
    }
  };

  // Formatação de data/hora oficial: DD/MM/AAAA — HH:mm:ss
  const formatDateTime = (isoString?: string) => {
    if (!isoString) return '-';
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return isoString;
      const pad = (n: number) => String(n).padStart(2, '0');
      const dia = pad(d.getDate());
      const mes = pad(d.getMonth() + 1);
      const ano = d.getFullYear();
      const horas = pad(d.getHours());
      const min = pad(d.getMinutes());
      const sec = pad(d.getSeconds());
      return `${dia}/${mes}/${ano} ${horas}:${min}:${sec}`;
    } catch {
      return isoString;
    }
  };

  // Filtragem e ordenação
  const filteredLogs = useMemo(() => {
    return logs
      .filter((log) => {
        if (actionFilter !== 'TODAS' && log.acao !== actionFilter) return false;
        if (searchTerm.trim()) {
          const term = searchTerm.toLowerCase();
          const matchTitle = (log.titulo || '').toLowerCase().includes(term);
          const matchDetails = (log.detalhes || '').toLowerCase().includes(term);
          const matchUser = (log.usuario || '').toLowerCase().includes(term);
          const matchAction = (log.acao || '').toLowerCase().includes(term);
          if (!matchTitle && !matchDetails && !matchUser && !matchAction) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const timeA = new Date(a.dataHora || a.timestamp || 0).getTime() || 0;
        const timeB = new Date(b.dataHora || b.timestamp || 0).getTime() || 0;
        return sortOrder === 'desc' ? timeB - timeA : timeA - timeB;
      });
  }, [logs, actionFilter, searchTerm, sortOrder]);

  // Paginação
  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [filteredLogs, currentPage, pageSize]);

  // KPIs de Auditoria
  const stats = useMemo(() => {
    const total = logs.length;
    const fechamentos = logs.filter((l) => l.acao === 'FECHAMENTO').length;
    const alteracoes = logs.filter((l) => l.acao === 'CRIACAO' || l.acao === 'EDICAO' || l.acao === 'EXCLUSAO').length;
    const sugestoes = logs.filter((l) => l.acao === 'SUGESTAO').length;
    return { total, fechamentos, alteracoes, sugestoes };
  }, [logs]);

  return (
    <div className="space-y-4">
      {/* 4 KPIs de Auditoria Operacional */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-none shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total de Eventos</span>
            <Activity size={16} className="text-blue-500" />
          </div>
          <div className="text-2xl font-black text-slate-800 dark:text-slate-100 font-mono">
            {stats.total}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Registros de rastreabilidade</div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-none shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Fechamentos</span>
            <CalendarCheck size={16} className="text-teal-500" />
          </div>
          <div className="text-2xl font-black text-teal-600 dark:text-teal-400 font-mono">
            {stats.fechamentos}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Boletins diários gerados</div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-none shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Mutações de Dados</span>
            <Edit2 size={16} className="text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">
            {stats.alteracoes}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Criação, edição e exclusão</div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-none shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Sugestões</span>
            <Lightbulb size={16} className="text-orange-500" />
          </div>
          <div className="text-2xl font-black text-orange-600 dark:text-orange-400 font-mono">
            {stats.sugestoes}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Ideias e interações</div>
        </div>
      </div>

      {/* Barra de Filtros e Ferramentas */}
      <div className="bg-white dark:bg-slate-900 p-3 rounded-none border border-slate-300 dark:border-slate-700 shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        {/* Campo de Busca */}
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Buscar por evento, detalhes, usuário ou ação..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-none text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:border-blue-500"
          />
        </div>

        {/* Filtros e Ações */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Filtro de Ação */}
          <div className="flex items-center gap-1.5">
            <Filter size={13} className="text-slate-400 shrink-0" />
            <div className="relative">
              <select
                value={actionFilter}
                onChange={(e) => {
                  setActionFilter(e.target.value as any);
                  setCurrentPage(1);
                }}
                className="appearance-none text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-none pl-2.5 pr-7 py-1.5 text-slate-800 dark:text-slate-100 font-medium focus:outline-hidden cursor-pointer"
              >
                <option value="TODAS">Todas as Ações</option>
                <option value="FECHAMENTO">Fechamento</option>
                <option value="SUGESTAO">Sugestão</option>
                <option value="CRIACAO">Criação</option>
                <option value="EDICAO">Edição</option>
                <option value="EXCLUSAO">Exclusão</option>
                <option value="IMPORTACAO">Importação</option>
                <option value="EXPORTACAO">Exportação</option>
                <option value="SEGURANCA">Segurança</option>
              </select>
              <ChevronDown size={13} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
          </div>

          {/* Ordenação */}
          <div className="flex items-center gap-1.5">
            <ArrowUpDown size={13} className="text-slate-400 shrink-0" />
            <div className="relative">
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as 'desc' | 'asc')}
                className="appearance-none text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-none pl-2.5 pr-7 py-1.5 text-slate-800 dark:text-slate-100 font-medium focus:outline-hidden cursor-pointer"
              >
                <option value="desc">Mais recentes</option>
                <option value="asc">Mais antigos</option>
              </select>
              <ChevronDown size={13} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
          </div>

          {/* Botão de Limpar Logs (Requer Senha Mestre) */}
          {onClearLogs && (
            <button
              type="button"
              onClick={() => {
                setSenhaModalConfig({
                  isOpen: true,
                  acaoNome: 'Limpeza Completa dos Logs de Armazém',
                  descricao: 'Esta ação limpará permanentemente todo o histórico de auditoria operacional do armazém. Digite a senha mestre para autorizar.',
                  onSuccess: async () => {
                    await onClearLogs();
                    if (onRegistrarLog) {
                      onRegistrarLog({
                        usuario: humanizeUser(),
                        acao: 'EXCLUSAO',
                        titulo: 'Histórico de auditoria limpo',
                        detalhes: 'Todos os registros de logs de armazém foram apagados com autorização por senha mestre.'
                      });
                    }
                  }
                });
              }}
              className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 rounded-none text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-xs shrink-0"
              title="Limpar histórico de auditoria (requer senha de autorização)"
            >
              <Trash2 size={13} className="text-rose-600 dark:text-rose-400" />
              <span>Limpar Log</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabela de Logs com Cabeçalho Fixo e Scroll Interno */}
      <div className="bg-white dark:bg-slate-900 rounded-none border border-slate-300 dark:border-slate-700 shadow-xs overflow-hidden">
        <div 
          className="overflow-x-auto max-h-[500px] overflow-y-auto [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.5)_transparent] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:bg-slate-100 dark:[&::-webkit-scrollbar-track]:bg-slate-800/80 [&::-webkit-scrollbar-thumb]:bg-slate-400/50 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400/80 [&::-webkit-scrollbar-thumb]:rounded-none"
          style={{ overscrollBehavior: 'contain' }}
        >
          <table className="min-w-[920px] w-full border-separate border-spacing-0 text-left text-xs bg-white dark:bg-slate-900">
            <thead className="sticky top-0 z-30 select-none text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
              <tr className="bg-slate-200 dark:bg-slate-800">
                <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 py-2.5 px-3 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[155px]">Data & Hora</th>
                <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 py-2.5 px-3 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[120px]">Ação</th>
                <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 py-2.5 px-3 text-left border-b-2 border-r border-slate-300 dark:border-slate-600 w-[220px]">Evento</th>
                <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 py-2.5 px-3 text-left border-b-2 border-r border-slate-300 dark:border-slate-600">Detalhes</th>
                <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 py-2.5 px-3 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[140px]">Usuário</th>
                <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 py-2.5 px-2 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[70px]">Excluir</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400 text-xs">
                    <div className="w-6 h-6 rounded-full border-2 border-teal-500 border-t-transparent animate-spin mx-auto mb-2" />
                    Carregando histórico de auditoria...
                  </td>
                </tr>
              ) : paginatedLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400 text-xs">
                    <FileText size={32} className="mx-auto text-slate-300 dark:text-slate-700 mb-2" />
                    Nenhum registro de log encontrado com os filtros atuais.
                  </td>
                </tr>
              ) : (
                paginatedLogs.map((log) => (
                  <tr 
                    key={log.id} 
                    className="text-xs odd:bg-white even:bg-slate-50/70 dark:odd:bg-slate-900 dark:even:bg-slate-850/50 hover:bg-teal-50/40 dark:hover:bg-teal-950/20 transition-colors"
                  >
                    {/* Data / Hora */}
                    <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <Clock size={11} className="text-slate-400 shrink-0" />
                        <span>{formatDateTime(log.dataHora || log.timestamp)}</span>
                      </div>
                    </td>

                    {/* Ação */}
                    <td className="py-2.5 px-3 whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700 text-center">
                      <div className="flex justify-center">
                        {renderAcaoBadge(log.acao)}
                      </div>
                    </td>

                    {/* Evento */}
                    <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-200 border-b border-r border-slate-300 dark:border-slate-700">
                      {log.titulo}
                    </td>

                    {/* Detalhes */}
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 text-xs leading-relaxed border-b border-r border-slate-300 dark:border-slate-700">
                      {log.detalhes || '-'}
                    </td>

                    {/* Usuário */}
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-700 dark:text-slate-300 text-center border-b border-r border-slate-300 dark:border-slate-700">
                      <span className="font-bold text-xs truncate max-w-[130px] block mx-auto" title={humanizeUser(log.usuario)}>
                        {humanizeUser(log.usuario)}
                      </span>
                    </td>

                    {/* Ação Excluir (Requer Senha Mestre) */}
                    <td className="py-2.5 px-2 text-center border-b border-r border-slate-300 dark:border-slate-700">
                      {onDeleteLog ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSenhaModalConfig({
                              isOpen: true,
                              acaoNome: 'Exclusão de Log Individual',
                              descricao: `Excluir o evento "${log.titulo}" do histórico de auditoria. Digite a senha mestre para autorizar.`,
                              onSuccess: async () => {
                                await onDeleteLog(log.id);
                              }
                            });
                          }}
                          className="p-1 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 rounded transition cursor-pointer"
                          title="Excluir este log (requer senha)"
                        >
                          <Trash2 size={13} />
                        </button>
                      ) : (
                        <span className="text-slate-300 dark:text-slate-600">-</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé e Paginação */}
        <div className="bg-slate-100 dark:bg-slate-800 px-3 py-2 border-t border-slate-300 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
          <div>
            Mostrando <span className="font-bold">{filteredLogs.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}</span> a{' '}
            <span className="font-bold">{Math.min(currentPage * pageSize, filteredLogs.length)}</span> de{' '}
            <span className="font-bold">{filteredLogs.length}</span> eventos
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-none border border-slate-300 dark:border-slate-600 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
              title="Página anterior"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="px-2 text-xs font-bold font-mono">
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-none border border-slate-300 dark:border-slate-600 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
              title="Próxima página"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Modal de Senha Mestre de Autorização */}
      <GoteirasSenhaModal
        isOpen={senhaModalConfig.isOpen}
        onClose={() => setSenhaModalConfig((prev) => ({ ...prev, isOpen: false }))}
        onSuccess={senhaModalConfig.onSuccess}
        acaoNome={senhaModalConfig.acaoNome}
        descricao={senhaModalConfig.descricao}
      />
    </div>
  );
};

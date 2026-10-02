// src/components/controleGoteiras/tabs/GoteirasLogsTab.tsx
// Aba Oficial de Auditoria e Logs do Módulo de Pluviometria e Goteiras

import React, { useState, useMemo } from 'react';
import { 
  FileText, 
  Search, 
  Filter, 
  ArrowUpDown, 
  Trash2, 
  User, 
  ChevronLeft, 
  ChevronRight, 
  ChevronDown, 
  Lock, 
  AlertCircle, 
  X,
  Clock,
  CheckCircle2,
  Droplets,
  UploadCloud,
  Download,
  Edit2,
  Plus
} from 'lucide-react';
import { GoteiraLog, GoteiraLogAcao, GoteiraRecord } from '../types';
import { useAuth } from '../../../context/AuthContext';

const LOGS_SECURITY_PASSWORD = '3Amcfrenadacg';

interface GoteirasLogsTabProps {
  logs: GoteiraLog[];
  records?: GoteiraRecord[];
  isLoading?: boolean;
  onDeleteLog?: (id: string) => Promise<void> | void;
  onClearLogs?: () => Promise<void> | void;
}

export const GoteirasLogsTab: React.FC<GoteirasLogsTabProps> = ({ 
  logs, 
  records,
  isLoading,
  onDeleteLog,
  onClearLogs 
}) => {
  const { user } = useAuth();
  const currentUserName = user?.username || user?.email || 'Operador';

  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState<'TODAS' | GoteiraLogAcao>('TODAS');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState(false);

  // Lista efetiva de logs: usa os logs reais do Firestore ou sintetiza a partir da base existente
  const effectiveLogs = useMemo<GoteiraLog[]>(() => {
    const sanitizeUser = (u?: string) => {
      if (!u || u.toLowerCase().includes('telos') || u.toLowerCase().includes('talos') || u.toLowerCase().includes('sistema')) {
        return currentUserName;
      }
      return u;
    };

    if (logs && logs.length > 0) {
      return logs.map(l => ({
        ...l,
        usuario: sanitizeUser(l.usuario)
      }));
    }
    if (!records || records.length === 0) return [];

    return records.map((r, idx) => ({
      id: `LOG-INIT-${r.id || idx}`,
      dataHora: r.dataVerificacao ? `${r.dataVerificacao}T08:00:00.000Z` : '2026-09-20T08:00:00.000Z',
      usuario: sanitizeUser(r.criadoPor),
      acao: (r.status === 'Concluído' ? 'STATUS' : 'CRIACAO') as GoteiraLogAcao,
      titulo: `Registro da goteira #${r.id} no local ${r.localRua || 'Industrial'}`,
      detalhes: `Status: ${r.status} | Terça: ${r.numeroTerca || '-'} | Prioridade: ${r.prioridade || 'Média'}`
    }));
  }, [logs, records, currentUserName]);

  const pageSize = 10;

  // Renderizador de Badge por Tipo de Ação
  const renderAcaoBadge = (acao: GoteiraLogAcao) => {
    switch (acao) {
      case 'CRIACAO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
            <Plus size={11} />
            Criação
          </span>
        );
      case 'EDICAO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
            <Edit2 size={11} />
            Edição
          </span>
        );
      case 'STATUS':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
            <CheckCircle2 size={11} />
            Status
          </span>
        );
      case 'EXCLUSAO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
            <Trash2 size={11} />
            Exclusão
          </span>
        );
      case 'IMPORTACAO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400 border border-cyan-200 dark:border-cyan-800">
            <UploadCloud size={11} />
            Importação
          </span>
        );
      case 'EXPORTACAO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 border border-teal-200 dark:border-teal-800">
            <Download size={11} />
            Exportação
          </span>
        );
      case 'PLUVIOMETRO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
            <Droplets size={11} />
            Pluviômetro
          </span>
        );
      case 'SEGURANCA':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400 border border-purple-200 dark:border-purple-800">
            <Lock size={11} />
            Segurança
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {acao}
          </span>
        );
    }
  };

  // Formatação de data/hora
  const formatDateTime = (isoString?: string) => {
    if (!isoString) return '-';
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return isoString;
      return d.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch {
      return isoString;
    }
  };

  // Ação de Limpeza com Senha
  const handleConfirmClearLogs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput === LOGS_SECURITY_PASSWORD) {
      if (onClearLogs) {
        await onClearLogs();
      }
      setIsPasswordModalOpen(false);
      setPasswordInput('');
      setPasswordError(false);
    } else {
      setPasswordError(true);
    }
  };

  // Filtragem e ordenação dos logs
  const filteredLogs = useMemo(() => {
    return effectiveLogs.filter(log => {
      const matchSearch =
        (log.titulo || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (log.detalhes && log.detalhes.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (log.usuario || '').toLowerCase().includes(searchTerm.toLowerCase());

      const matchAcao = actionFilter === 'TODAS' ? true : log.acao === actionFilter;

      return matchSearch && matchAcao;
    }).sort((a, b) => {
      const cmp = (b.dataHora || '').localeCompare(a.dataHora || '');
      return sortOrder === 'desc' ? cmp : -cmp;
    });
  }, [effectiveLogs, searchTerm, actionFilter, sortOrder]);

  // Paginação
  const totalPages = Math.ceil(filteredLogs.length / pageSize) || 1;
  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [filteredLogs, currentPage]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Barra de Filtro e Busca de Logs */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-4">
        {/* Busca */}
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            placeholder="Buscar por evento, detalhes ou usuário..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-cyan-500 outline-none"
          />
        </div>

        {/* Filtros em Dropdown + Botão Limpar Logs */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto justify-end">
          {/* Dropdown de Tipo de Transação */}
          <div className="relative w-full sm:w-56 shrink-0">
            <div className="relative flex items-center">
              <Filter size={15} className="absolute left-3 text-slate-400 pointer-events-none" />
              <select
                value={actionFilter}
                onChange={e => { setActionFilter(e.target.value as any); setCurrentPage(1); }}
                className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-cyan-500 outline-none cursor-pointer appearance-none transition-all shadow-xs"
                title="Filtrar por Transação"
              >
                <option value="TODAS">Ação: Todas as Ações</option>
                <option value="CRIACAO">Ação: Criação / Entrada</option>
                <option value="EDICAO">Ação: Edição de Dados</option>
                <option value="STATUS">Ação: Mudança de Status</option>
                <option value="EXCLUSAO">Ação: Exclusão de Registro</option>
                <option value="IMPORTACAO">Ação: Importação Excel</option>
                <option value="EXPORTACAO">Ação: Exportação Excel</option>
                <option value="PLUVIOMETRO">Ação: Pluviômetro</option>
                <option value="SEGURANCA">Ação: Segurança / Senha</option>
              </select>
              <ChevronDown size={14} className="absolute right-3 text-slate-400 pointer-events-none" />
            </div>
          </div>

          {/* Dropdown de Ordenação Cronológica */}
          <div className="relative w-full sm:w-48 shrink-0">
            <div className="relative flex items-center">
              <ArrowUpDown size={14} className="absolute left-3 text-slate-400 pointer-events-none" />
              <select
                value={sortOrder}
                onChange={e => { setSortOrder(e.target.value as any); setCurrentPage(1); }}
                className="w-full pl-8 pr-8 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-cyan-500 outline-none cursor-pointer appearance-none transition-all shadow-xs"
                title="Ordenar por Data/Hora"
              >
                <option value="desc">Ordem: Mais recentes</option>
                <option value="asc">Ordem: Mais antigos</option>
              </select>
              <ChevronDown size={14} className="absolute right-3 text-slate-400 pointer-events-none" />
            </div>
          </div>

          {/* Botão de Limpeza com Senha de Segurança */}
          {onClearLogs && (
            <button
              type="button"
              onClick={() => {
                setPasswordInput('');
                setPasswordError(false);
                setIsPasswordModalOpen(true);
              }}
              className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs shrink-0"
              title="Limpar histórico de auditoria (requer senha de segurança)"
            >
              <Trash2 size={13} className="text-rose-600 dark:text-rose-400" />
              <span>Limpar Logs</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabela de Logs (Linhas Estilo Excel) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-300 dark:border-slate-700 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs border border-slate-300 dark:border-slate-700">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider text-center">
                <th className="py-2.5 px-4 w-44 text-center border-r border-slate-300 dark:border-slate-700">Data / Hora</th>
                <th className="py-2.5 px-4 w-32 text-center border-r border-slate-300 dark:border-slate-700">Ação</th>
                <th className="py-2.5 px-4 w-72 text-center border-r border-slate-300 dark:border-slate-700">Evento / Título</th>
                <th className="py-2.5 px-4 text-center border-r border-slate-300 dark:border-slate-700">Detalhes</th>
                <th className="py-2.5 px-4 w-44 text-center">Usuário</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {paginatedLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400 text-xs">
                    <FileText size={32} className="mx-auto text-slate-300 dark:text-slate-700 mb-2" />
                    Nenhum registro de log encontrado com os filtros atuais.
                  </td>
                </tr>
              ) : (
                paginatedLogs.map((log) => (
                  <tr 
                    key={log.id} 
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap border-r border-slate-200 dark:border-slate-800 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <Clock size={12} className="text-slate-400" />
                        <span>{formatDateTime(log.dataHora)}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap border-r border-slate-200 dark:border-slate-800 text-center">
                      <div className="flex justify-center">
                        {renderAcaoBadge(log.acao)}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800">
                      {log.titulo}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 font-mono text-[11px] leading-relaxed border-r border-slate-200 dark:border-slate-800">
                      {log.detalhes || '-'}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-slate-600 dark:text-slate-400 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <User size={13} className="text-slate-400" />
                        <span className="font-medium text-xs">{log.usuario || 'Sistema'}</span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé e Paginação */}
        <div className="p-4 bg-slate-50/80 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="font-medium">
            Exibindo <span className="font-bold text-slate-800 dark:text-slate-200">{filteredLogs.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}</span> a <span className="font-bold text-slate-800 dark:text-slate-200">{Math.min(currentPage * pageSize, filteredLogs.length)}</span> de <span className="font-bold text-slate-800 dark:text-slate-200">{filteredLogs.length}</span> eventos
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-all"
              title="Página anterior"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-xs font-mono px-2">
              Página {currentPage} de {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-all"
              title="Próxima página"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Modal de Senha para Limpar Logs */}
      {isPasswordModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-sm">
                <Lock size={16} />
                <span>Autorização Administrativa</span>
              </div>
              <button
                type="button"
                onClick={() => setIsPasswordModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Esta ação limpará todo o histórico de auditoria de goteiras e medições pluviométricas. Digite a senha administrativa para confirmar:
            </p>

            <form onSubmit={handleConfirmClearLogs} className="space-y-3">
              <input
                type="password"
                value={passwordInput}
                onChange={e => {
                  setPasswordInput(e.target.value);
                  setPasswordError(false);
                }}
                placeholder="Senha de segurança..."
                autoFocus
                className={`w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border ${
                  passwordError ? 'border-rose-500 focus:ring-rose-500' : 'border-slate-200 dark:border-slate-700 focus:ring-cyan-500'
                } rounded-xl text-xs outline-none focus:ring-2`}
              />

              {passwordError && (
                <div className="flex items-center gap-1.5 text-xs text-rose-500 font-medium">
                  <AlertCircle size={13} />
                  <span>Senha incorreta. Tente novamente.</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(false)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  Confirmar Limpeza
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState, useMemo } from 'react';
import { FilaLog, FilaLogAcao } from '../types';
import { 
  FileText, 
  Search, 
  Filter, 
  PlusCircle, 
  Edit3, 
  CheckCircle, 
  ArrowUpDown, 
  Trash2, 
  TrendingUp, 
  FileSpreadsheet,
  Clock,
  User,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

interface LogsFilaTabProps {
  logs: FilaLog[];
  onClearLogs?: () => void;
}

export const LogsFilaTab: React.FC<LogsFilaTabProps> = ({ logs, onClearLogs }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState<'TODAS' | FilaLogAcao>('TODAS');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  // Formatação de data/hora amigável
  const formatarDataHora = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return isoStr;
      return d.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch {
      return isoStr;
    }
  };

  // Badge e Ícone por Tipo de Ação
  const getActionBadge = (acao: FilaLogAcao) => {
    switch (acao) {
      case 'CRIACAO':
        return {
          icon: <PlusCircle size={13} />,
          label: 'Criação',
          color: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
        };
      case 'EDICAO':
        return {
          icon: <Edit3 size={13} />,
          label: 'Edição',
          color: 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-700'
        };
      case 'STATUS':
        return {
          icon: <CheckCircle size={13} />,
          label: 'Status',
          color: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700'
        };
      case 'ORDEM':
        return {
          icon: <ArrowUpDown size={13} />,
          label: 'Ordem na Fila',
          color: 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border-purple-300 dark:border-purple-700'
        };
      case 'EXCLUSAO':
        return {
          icon: <Trash2 size={13} />,
          label: 'Exclusão',
          color: 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-700'
        };
      case 'PRODUCAO':
        return {
          icon: <TrendingUp size={13} />,
          label: 'Produtividade',
          color: 'bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border-teal-300 dark:border-teal-700'
        };
      case 'IMPORTACAO':
        return {
          icon: <FileSpreadsheet size={13} />,
          label: 'Importação Excel',
          color: 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700'
        };
      default:
        return {
          icon: <Clock size={13} />,
          label: acao,
          color: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
        };
    }
  };

  // Filtragem dos Logs
  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      const matchSearch =
        log.titulo.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (log.detalhes && log.detalhes.toLowerCase().includes(searchTerm.toLowerCase())) ||
        log.usuario.toLowerCase().includes(searchTerm.toLowerCase());

      const matchAcao = actionFilter === 'TODAS' ? true : log.acao === actionFilter;

      return matchSearch && matchAcao;
    }).sort((a, b) => (b.dataHora || '').localeCompare(a.dataHora || ''));
  }, [logs, searchTerm, actionFilter]);

  // Paginação dos logs (30 itens por página)
  const totalPages = Math.ceil(filteredLogs.length / pageSize) || 1;
  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [filteredLogs, currentPage]);

  return (
    <div className="space-y-6">
      {/* Barra de Filtro e Busca de Logs */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-4">
        {/* Busca */}
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            placeholder="Buscar por guia, ação, detalhes ou usuário..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none"
          />
        </div>

        {/* Filtro por Tipo de Ação */}
        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
          <Filter size={15} className="text-slate-400 shrink-0" />
          <div className="flex items-center gap-1">
            {(['TODAS', 'ORDEM', 'STATUS', 'CRIACAO', 'EDICAO', 'EXCLUSAO', 'PRODUCAO', 'IMPORTACAO'] as const).map(acao => (
              <button
                key={acao}
                type="button"
                onClick={() => { setActionFilter(acao); setCurrentPage(1); }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  actionFilter === acao
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {acao === 'TODAS' ? 'Todas as Ações' : acao.charAt(0) + acao.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tabela / Lista de Logs */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[850px]">
            <thead className="bg-slate-900 dark:bg-slate-950 text-white font-bold uppercase text-[10px] tracking-wider select-none">
              <tr>
                <th className="py-3 px-4 border-r border-slate-800 w-44">Data e Hora</th>
                <th className="py-3 px-4 text-center border-r border-slate-800 w-36">Tipo de Ação</th>
                <th className="py-3 px-4 border-r border-slate-800 w-40">Usuário</th>
                <th className="py-3 px-4 border-r border-slate-800">Descrição da Atividade</th>
                <th className="py-3 px-4">Detalhes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <FileText size={36} className="mx-auto mb-2 text-slate-400 dark:text-slate-600" />
                    <p className="font-semibold text-xs text-slate-600 dark:text-slate-400">
                      Nenhum registro de auditoria encontrado.
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                      Todas as alterações, reordenações, exclusões e lançamentos na fila serão registrados aqui.
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedLogs.map(log => {
                  const badge = getActionBadge(log.acao);
                  return (
                    <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      {/* Data e Hora */}
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap border-r border-slate-100 dark:border-slate-800/60">
                        {formatarDataHora(log.dataHora)}
                      </td>

                      {/* Tipo de Ação com Badge */}
                      <td className="py-3 px-4 text-center whitespace-nowrap border-r border-slate-100 dark:border-slate-800/60">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${badge.color}`}>
                          {badge.icon}
                          <span>{badge.label}</span>
                        </span>
                      </td>

                      {/* Usuário Responsável */}
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap border-r border-slate-100 dark:border-slate-800/60">
                        <div className="flex items-center gap-1.5">
                          <User size={13} className="text-slate-400" />
                          <span>{log.usuario}</span>
                        </div>
                      </td>

                      {/* Descrição */}
                      <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800/60">
                        {log.titulo}
                      </td>

                      {/* Detalhes */}
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400 max-w-[320px] truncate" title={log.detalhes}>
                        {log.detalhes || '-'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé e Paginação da Tabela de Logs */}
        <div className="bg-slate-50 dark:bg-slate-800/60 px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-3">
          <span>
            Exibindo <strong>{paginatedLogs.length}</strong> de <strong>{filteredLogs.length}</strong> eventos registrados
          </span>

          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:cursor-not-allowed flex items-center gap-1"
              >
                <ChevronLeft size={13} />
                <span>Anterior</span>
              </button>
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Página {currentPage} de {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:cursor-not-allowed flex items-center gap-1"
              >
                <span>Próxima</span>
                <ChevronRight size={13} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useState, useMemo } from 'react';
import { 
  FileText, 
  Search, 
  Filter, 
  Clock, 
  User, 
  ShieldCheck, 
  ChevronLeft, 
  ChevronRight,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  PlusCircle,
  Edit3,
  Trash2,
  Lightbulb
} from 'lucide-react';
import { RdvLogItem } from '../types/rdv';

interface RdvLogTabProps {
  logs: RdvLogItem[];
}

export const RdvLogTab: React.FC<RdvLogTabProps> = ({ logs }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAction, setSelectedAction] = useState<string>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);

  // Filtragem dos logs
  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      const term = searchTerm.toLowerCase();
      const matchesSearch = 
        (log.user || '').toLowerCase().includes(term) ||
        (log.description || '').toLowerCase().includes(term) ||
        (log.numRdv || '').toLowerCase().includes(term) ||
        (log.action || '').toLowerCase().includes(term);

      const matchesAction = 
        selectedAction === 'ALL' || 
        log.action.toLowerCase() === selectedAction.toLowerCase();

      return matchesSearch && matchesAction;
    });
  }, [logs, searchTerm, selectedAction]);

  // Paginação
  const totalPages = Math.ceil(filteredLogs.length / itemsPerPage) || 1;
  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredLogs.slice(start, start + itemsPerPage);
  }, [filteredLogs, currentPage, itemsPerPage]);

  const formatLogDateTime = (isoDate: string) => {
    try {
      const d = new Date(isoDate);
      if (isNaN(d.getTime())) return isoDate;
      return d.toLocaleString('pt-BR');
    } catch (_) {
      return isoDate;
    }
  };

  const getActionBadge = (action: string) => {
    const act = (action || '').toLowerCase();
    if (act.includes('pagamento') || act.includes('pago')) {
      return {
        style: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700',
        icon: <CheckCircle2 size={12} />
      };
    }
    if (act.includes('estorno') || act.includes('pendente')) {
      return {
        style: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-300 dark:border-amber-700',
        icon: <AlertTriangle size={12} />
      };
    }
    if (act.includes('criação') || act.includes('criacao')) {
      return {
        style: 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300 border-teal-300 dark:border-teal-700',
        icon: <PlusCircle size={12} />
      };
    }
    if (act.includes('edição') || act.includes('edicao')) {
      return {
        style: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border-blue-300 dark:border-blue-700',
        icon: <Edit3 size={12} />
      };
    }
    if (act.includes('exclusão') || act.includes('exclusao')) {
      return {
        style: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 border-rose-300 dark:border-rose-700',
        icon: <Trash2 size={12} />
      };
    }
    if (act.includes('sugestão') || act.includes('sugestao')) {
      return {
        style: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300 border-purple-300 dark:border-purple-700',
        icon: <Lightbulb size={12} />
      };
    }
    return {
      style: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700',
      icon: <Clock size={12} />
    };
  };

  return (
    <div className="space-y-4">
      
      {/* Barra de Filtros e Busca de Logs */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Buscar por usuário, ação, código do RDV..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="min-w-[180px]">
            <select
              value={selectedAction}
              onChange={(e) => {
                setSelectedAction(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="ALL">Todas as Ações</option>
              <option value="Criação">Criação</option>
              <option value="Edição">Edição</option>
              <option value="Pagamento">Pagamento</option>
              <option value="Estorno">Estorno / Retorno Pendente</option>
              <option value="Exclusão">Exclusão</option>
              <option value="Sugestão">Sugestão</option>
            </select>
          </div>

        </div>

        <button
          type="button"
          onClick={() => {
            setSearchTerm('');
            setSelectedAction('ALL');
            setCurrentPage(1);
          }}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <RotateCcw size={13} />
          <span>Limpar</span>
        </button>
      </div>

      {/* Tabela de Trilha de Auditoria */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {paginatedLogs.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="inline-flex p-3 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400">
              <ShieldCheck size={32} />
            </div>
            <h4 className="font-bold text-slate-800 dark:text-slate-200">
              Nenhum evento registrado no log
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              As ações de criação, edição, alteração financeira e exclusão serão rastreadas automaticamente aqui.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300 font-semibold select-none">
                  <th className="p-3.5 pl-4 whitespace-nowrap">Data e Hora</th>
                  <th className="p-3.5 whitespace-nowrap">Ação Realizada</th>
                  <th className="p-3.5 whitespace-nowrap">Registro Afetado</th>
                  <th className="p-3.5 whitespace-nowrap">Usuário Responsável</th>
                  <th className="p-3.5 pr-4">Detalhes da Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                {paginatedLogs.map(log => {
                  const badge = getActionBadge(log.action);
                  return (
                    <tr 
                      key={log.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      {/* Data e Hora */}
                      <td className="p-3.5 pl-4 whitespace-nowrap text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                        {formatLogDateTime(log.timestamp)}
                      </td>

                      {/* Ação Realizada */}
                      <td className="p-3.5 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${badge.style}`}>
                          {badge.icon}
                          {log.action}
                        </span>
                      </td>

                      {/* Registro Afetado */}
                      <td className="p-3.5 whitespace-nowrap font-mono font-medium text-slate-800 dark:text-slate-200">
                        {log.numRdv ? (
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                            {log.numRdv}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">-</span>
                        )}
                      </td>

                      {/* Usuário Responsável */}
                      <td className="p-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-slate-800 dark:text-slate-200 font-medium">
                          <User size={13} className="text-teal-500" />
                          <span>{log.user}</span>
                        </div>
                      </td>

                      {/* Detalhes */}
                      <td className="p-3.5 pr-4 text-slate-600 dark:text-slate-300">
                        {log.description}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Rodapé de Paginação */}
        {filteredLogs.length > 0 && (
          <div className="p-3.5 px-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <div>
              Exibindo <strong className="text-slate-700 dark:text-slate-200">{paginatedLogs.length}</strong> de <strong className="text-slate-700 dark:text-slate-200">{filteredLogs.length}</strong> logs
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                aria-label="Página anterior"
              >
                <ChevronLeft size={15} />
              </button>
              
              <span className="px-2 font-medium">
                {currentPage} / {totalPages}
              </span>

              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                aria-label="Próxima página"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>

    </div>
  );
};


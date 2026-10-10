// src/components/common/moduleExtras/ModuloLogsTab.tsx
// Aba Oficial de Logs e Auditoria Padronizada (Padrão Fila de Maquinação)

import React, { useState, useMemo } from 'react';
import { ModuloLog, ModuloLogAcao } from './types';
import { ModuloSenhaModal } from './ModuloSenhaModal';
import { 
  FileText, 
  Search, 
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
  ChevronRight,
  Sparkles,
  ClipboardCheck,
  Calculator
} from 'lucide-react';
import { useNotify } from '../../../context/NotificationContext';

interface ModuloLogsTabProps {
  logs: ModuloLog[];
  onClearLogs?: () => void | Promise<void>;
  areaName: string;
  themeColor?: string;
}

export const ModuloLogsTab: React.FC<ModuloLogsTabProps> = ({
  logs,
  onClearLogs,
  areaName,
  themeColor = 'indigo'
}) => {
  const { notify } = useNotify();
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState<'TODAS' | ModuloLogAcao>('TODAS');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [isSenhaModalOpen, setIsSenhaModalOpen] = useState(false);
  const pageSize = 10;

  // Formatação amigável de data e hora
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
  const getActionBadge = (acao: ModuloLogAcao) => {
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
      case 'EXCLUSAO':
        return {
          icon: <Trash2 size={13} />,
          label: 'Exclusão',
          color: 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-700'
        };
      case 'SUGESTAO':
        return {
          icon: <Sparkles size={13} />,
          label: 'Sugestão',
          color: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700'
        };
      case 'CALCULO':
        return {
          icon: <Calculator size={13} />,
          label: 'Cálculo',
          color: 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700'
        };
      case 'CHECKLIST':
        return {
          icon: <ClipboardCheck size={13} />,
          label: 'Checklist',
          color: 'bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border-teal-300 dark:border-teal-700'
        };
      case 'EXPORTACAO':
        return {
          icon: <FileSpreadsheet size={13} />,
          label: 'Exportação',
          color: 'bg-cyan-100 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300 border-cyan-300 dark:border-cyan-700'
        };
      case 'LIMPEZA':
        return {
          icon: <Trash2 size={13} />,
          label: 'Limpeza',
          color: 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300 border-red-300 dark:border-red-700'
        };
      default:
        return {
          icon: <FileText size={13} />,
          label: 'Operacional',
          color: 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700'
        };
    }
  };

  // Filtragem e ordenação
  const filteredLogs = useMemo(() => {
    return logs
      .filter((l) => {
        const matchesAction = actionFilter === 'TODAS' || l.acao === actionFilter;
        const matchesSearch =
          searchTerm === '' ||
          (l.titulo && l.titulo.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (l.usuario && l.usuario.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (l.detalhes && l.detalhes.toLowerCase().includes(searchTerm.toLowerCase()));
        return matchesAction && matchesSearch;
      })
      .sort((a, b) => {
        const timeA = new Date(a.dataHora).getTime() || 0;
        const timeB = new Date(b.dataHora).getTime() || 0;
        return sortOrder === 'desc' ? timeB - timeA : timeA - timeB;
      });
  }, [logs, actionFilter, searchTerm, sortOrder]);

  // Paginação
  const totalPages = Math.ceil(filteredLogs.length / pageSize) || 1;
  const currentLogs = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [filteredLogs, currentPage, pageSize]);

  // Ação de limpeza confirmada por senha
  const handleClearConfirmed = async () => {
    try {
      if (onClearLogs) {
        await onClearLogs();
      }
      notify.success({
        title: 'Histórico Limpo',
        message: `O histórico de auditoria de ${areaName} foi resetado com sucesso.`
      });
    } catch (err: any) {
      notify.error(`Erro ao limpar logs: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Banner Informativo */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 dark:from-slate-950 dark:to-slate-900 border border-slate-800 rounded-3xl p-6 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-500/20 border border-slate-400/30 text-slate-300 text-xs font-bold uppercase tracking-wider">
              <FileText size={14} className="text-slate-400" />
              Auditoria & Rastreabilidade · {areaName}
            </div>
            <h2 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
              Histórico de Ações e Logs
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Registro cronológico de operações, edições, criações e eventos realizados no módulo de {areaName}.
            </p>
          </div>

          {/* Stats Rápidos */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-center shrink-0 min-w-[100px]">
              <span className="block text-xl font-black text-white">{logs.length}</span>
              <span className="text-[11px] text-slate-400 font-medium">Total de Logs</span>
            </div>
            <div className="px-4 py-3 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-center shrink-0 min-w-[120px]">
              <span className="block text-xs font-black text-blue-400 font-mono truncate max-w-[110px]">
                {logs[0] ? formatarDataHora(logs[0].dataHora).split(' ')[1] : '-'}
              </span>
              <span className="text-[11px] text-blue-300 font-medium">Última Ação</span>
            </div>
          </div>
        </div>
      </div>

      {/* Controles de Filtro e Busca */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Buscar por título, usuário ou detalhes..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-slate-500/30"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value as any);
                setCurrentPage(1);
              }}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-hidden"
            >
              <option value="TODAS">Todas as Ações</option>
              <option value="CRIACAO">Criação</option>
              <option value="EDICAO">Edição</option>
              <option value="STATUS">Status</option>
              <option value="EXCLUSAO">Exclusão</option>
              <option value="SUGESTAO">Sugestões</option>
              <option value="CALCULO">Cálculo</option>
              <option value="CHECKLIST">Checklist</option>
              <option value="EXPORTACAO">Exportação</option>
            </select>

            <button
              type="button"
              onClick={() => setSortOrder(prev => (prev === 'desc' ? 'asc' : 'desc'))}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              <ArrowUpDown size={13} />
              <span>{sortOrder === 'desc' ? 'Recentes' : 'Antigos'}</span>
            </button>
          </div>
        </div>

        {/* Botão de Limpeza com Senha Master */}
        {logs.length > 0 && onClearLogs && (
          <button
            type="button"
            onClick={() => setIsSenhaModalOpen(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 transition flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Trash2 size={13} />
            <span>Limpar Histórico</span>
          </button>
        )}
      </div>

      {/* Tabela de Logs */}
      {filteredLogs.length === 0 ? (
        <div className="p-12 text-center rounded-3xl border border-dashed border-slate-300 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-slate-500/10 text-slate-500 flex items-center justify-center">
            <FileText size={26} />
          </div>
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
            Nenhum registro de log encontrado
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            As ações operacionais realizadas no módulo de {areaName} aparecerão registradas aqui.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {currentLogs.map((log) => {
              const badge = getActionBadge(log.acao);

              return (
                <div
                  key={log.id}
                  className="p-4 hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase border shrink-0 mt-0.5 ${badge.color}`}
                    >
                      {badge.icon}
                      <span>{badge.label}</span>
                    </span>

                    <div className="min-w-0">
                      <h4 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 truncate">
                        {log.titulo}
                      </h4>
                      {log.detalhes && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                          {log.detalhes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 text-[11px] text-slate-400 dark:text-slate-500 sm:text-right">
                    <div className="flex items-center gap-1 text-slate-600 dark:text-slate-400">
                      <User size={13} />
                      <span className="font-semibold font-mono">{log.usuario || 'Sistema'}</span>
                    </div>
                    <span>•</span>
                    <div className="flex items-center gap-1">
                      <Clock size={13} />
                      <span className="font-mono">{formatarDataHora(log.dataHora)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Paginação */}
          {totalPages > 1 && (
            <div className="p-3 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>
                Página {currentPage} de {totalPages} ({filteredLogs.length} logs)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal de Senha para Limpar Histórico */}
      <ModuloSenhaModal
        isOpen={isSenhaModalOpen}
        onClose={() => setIsSenhaModalOpen(false)}
        onSuccess={handleClearConfirmed}
        acaoNome={`Limpar Histórico de Logs (${areaName})`}
        descricao={`Informe a senha de autorização para limpar e expurgar todos os registros de auditoria de ${areaName}.`}
        areaName={areaName}
      />
    </div>
  );
};

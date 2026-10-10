// src/components/common/moduleExtras/ModuloLogsTab.tsx
// Aba Oficial de Logs e Auditoria Padronizada (MOLDE IDÊNTICO À FILA DE MAQUINAÇÃO)

import React, { useState, useMemo } from 'react';
import { ModuloLog, ModuloLogAcao } from './types';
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
  ChevronRight,
  ChevronDown,
  Lock,
  AlertCircle,
  X,
  Sparkles,
  Calculator,
  ClipboardCheck
} from 'lucide-react';

const SECURITY_PASSWORD = '3Amcfrenadacg';

interface ModuloLogsTabProps {
  logs: ModuloLog[];
  onClearLogs?: () => void | Promise<void>;
  areaName: string;
  themeColor?: string;
}

export const ModuloLogsTab: React.FC<ModuloLogsTabProps> = ({ 
  logs, 
  onClearLogs,
  areaName 
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState<'TODAS' | ModuloLogAcao>('TODAS');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState(false);
  const pageSize = 10;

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
        (log.titulo && log.titulo.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (log.detalhes && log.detalhes.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (log.usuario && log.usuario.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchAcao = actionFilter === 'TODAS' ? true : log.acao === actionFilter;

      return matchSearch && matchAcao;
    }).sort((a, b) => {
      const cmp = (b.dataHora || '').localeCompare(a.dataHora || '');
      return sortOrder === 'desc' ? cmp : -cmp;
    });
  }, [logs, searchTerm, actionFilter, sortOrder]);

  // Paginação dos logs (10 itens por página)
  const totalPages = Math.ceil(filteredLogs.length / pageSize) || 1;
  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [filteredLogs, currentPage, pageSize]);

  return (
    <div className="space-y-6">
      {/* Barra de Filtro e Busca de Logs (Idêntica à Fila de Maquinação) */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-4">
        {/* Busca */}
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            placeholder={`Buscar por ação, detalhes ou usuário em ${areaName}...`}
            className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none"
          />
        </div>

        {/* Filtros em Dropdown (Transações e Ordem) + Botão Limpar Logs */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto justify-end">
          {/* Dropdown de Tipo de Transação */}
          <div className="relative w-full sm:w-56 shrink-0">
            <div className="relative flex items-center">
              <Filter size={15} className="absolute left-3 text-slate-400 pointer-events-none" />
              <select
                value={actionFilter}
                onChange={e => { setActionFilter(e.target.value as any); setCurrentPage(1); }}
                className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none cursor-pointer appearance-none transition-all shadow-xs"
                title="Filtrar por Transação"
              >
                <option value="TODAS">Ação: Todas as Transações</option>
                <option value="CRIACAO">Ação: Entrada / Criação</option>
                <option value="EDICAO">Ação: Edição de Dados</option>
                <option value="STATUS">Ação: Mudança de Status</option>
                <option value="EXCLUSAO">Ação: Exclusão de Registro</option>
                <option value="SUGESTAO">Ação: Sugestão</option>
                <option value="CALCULO">Ação: Cálculo</option>
                <option value="CHECKLIST">Ação: Checklist</option>
                <option value="EXPORTACAO">Ação: Exportação</option>
                <option value="LIMPEZA">Ação: Limpeza</option>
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
                className="w-full pl-8 pr-8 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none cursor-pointer appearance-none transition-all shadow-xs"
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
              title={`Limpar histórico de auditoria de ${areaName} (requer senha de segurança)`}
            >
              <Trash2 size={13} className="text-rose-600 dark:text-rose-400" />
              <span>Limpar Logs</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabela de Logs (MOLDE OFICIAL EXATO DA FILA DE MAQUINAÇÃO) */}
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
                      Nenhum registro de auditoria encontrado em {areaName}.
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                      Todas as alterações, cadastros e ações operacionais desta área serão registrados aqui.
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

      {/* Modal de Confirmação com Senha para Limpar Logs */}
      {isPasswordModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col animate-in zoom-in-95 duration-150">
            {/* Header do Modal */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-rose-50/50 dark:bg-rose-950/30">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-400">
                  <Lock size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Limpeza Geral de Auditoria
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {areaName} • Requer senha de segurança
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPasswordModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Conteúdo do Modal */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (passwordInput === SECURITY_PASSWORD) {
                  setIsPasswordModalOpen(false);
                  setPasswordInput('');
                  setPasswordError(false);
                  if (onClearLogs) await onClearLogs();
                } else {
                  setPasswordError(true);
                }
              }}
              className="p-5 space-y-4"
            >
              <div className="p-3 bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/40 rounded-xl text-xs text-rose-800 dark:text-rose-300 leading-relaxed">
                <strong>Atenção:</strong> Esta operação excluirá permanentemente todos os registros de auditoria de {areaName} no sistema e no banco de dados.
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Digite a Senha de Autorização:
                </label>
                <input
                  type="password"
                  autoFocus
                  required
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (passwordError) setPasswordError(false);
                  }}
                  placeholder="Digite a senha..."
                  className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-xs text-slate-900 dark:text-slate-100 outline-none transition-all ${
                    passwordError
                      ? 'border-rose-500 ring-2 ring-rose-500/20'
                      : 'border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-rose-500'
                  }`}
                />
                {passwordError && (
                  <p className="mt-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                    <AlertCircle size={12} />
                    Senha incorreta. Ação não autorizada.
                  </p>
                )}
              </div>

              {/* Botões de Ação */}
              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white text-xs font-bold rounded-xl shadow-md shadow-rose-600/25 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Trash2 size={14} />
                  <span>Confirmar e Limpar Logs</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

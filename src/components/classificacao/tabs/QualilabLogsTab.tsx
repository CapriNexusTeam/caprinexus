// src/components/classificacao/tabs/QualilabLogsTab.tsx
// Aba Oficial de Logs e Auditoria de Atividades do Registro Operacional (QUALILAB)

import React, { useState, useMemo } from 'react';
import { QualilabLog, QualilabLogAcao } from '../qualilabTypes';
import { 
  FileText, 
  Search, 
  Filter, 
  PlusCircle, 
  Edit3, 
  CheckCircle, 
  Trash2, 
  Upload, 
  Lightbulb, 
  Clock, 
  User, 
  ChevronLeft, 
  ChevronRight, 
  Lock, 
  AlertCircle, 
  X,
  Settings2
} from 'lucide-react';

const QUALILAB_SECURITY_PASSWORD = '3Amcfrenadacg';

interface QualilabLogsTabProps {
  logs: QualilabLog[];
  onClearLogs?: () => void;
}

export const QualilabLogsTab: React.FC<QualilabLogsTabProps> = ({ logs, onClearLogs }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState<'TODAS' | QualilabLogAcao>('TODAS');
  const [currentPage, setCurrentPage] = useState(1);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState(false);
  const pageSize = 12;

  // Formatação de data/hora amigável no padrão brasileiro
  const formatarDataHora = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return { data: isoStr, hora: '' };
      const data = d.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
      const hora = d.toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
      return { data, hora };
    } catch {
      return { data: isoStr, hora: '' };
    }
  };

  // Badge e Ícone por Tipo de Ação
  const getActionBadge = (acao: QualilabLogAcao) => {
    switch (acao) {
      case 'CRIACAO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <PlusCircle size={11} />
            <span>Criação</span>
          </span>
        );
      case 'EDICAO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            <Edit3 size={11} />
            <span>Edição</span>
          </span>
        );
      case 'STATUS':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            <CheckCircle size={11} />
            <span>Status</span>
          </span>
        );
      case 'EXCLUSAO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300 border border-red-200 dark:border-red-800">
            <Trash2 size={11} />
            <span>Exclusão</span>
          </span>
        );
      case 'IMPORTACAO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
            <Upload size={11} />
            <span>Importação</span>
          </span>
        );
      case 'SUGESTAO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
            <Lightbulb size={11} />
            <span>Sugestão</span>
          </span>
        );
      case 'CADASTRO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
            <Settings2 size={11} />
            <span>Cadastro</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300">
            <span>{acao}</span>
          </span>
        );
    }
  };

  // Filtragem dos Logs
  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      if (actionFilter !== 'TODAS' && log.acao !== actionFilter) {
        return false;
      }
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchTitulo = log.titulo.toLowerCase().includes(term);
        const matchDetalhes = (log.detalhes || '').toLowerCase().includes(term);
        const matchUsuario = log.usuario.toLowerCase().includes(term);
        const matchAcao = log.acao.toLowerCase().includes(term);
        return matchTitulo || matchDetalhes || matchUsuario || matchAcao;
      }
      return true;
    });
  }, [logs, actionFilter, searchTerm]);

  // Paginação
  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [filteredLogs, currentPage, pageSize]);

  // Limpeza de logs com senha
  const handleConfirmClear = () => {
    if (passwordInput === QUALILAB_SECURITY_PASSWORD) {
      if (onClearLogs) onClearLogs();
      setIsPasswordModalOpen(false);
      setPasswordInput('');
      setPasswordError(false);
    } else {
      setPasswordError(true);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <FileText size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Log de Atividades do Registro Operacional
              </h3>
              <span className="text-[11px] px-2 py-0.5 rounded-full font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {logs.length} Registro{logs.length !== 1 ? 's' : ''}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Rastreamento cronológico de inserções, alterações, sugestões e exclusões
            </p>
          </div>
        </div>

        {/* Botão de Limpar Logs (Protegido por senha) */}
        {logs.length > 0 && onClearLogs && (
          <button
            type="button"
            onClick={() => {
              setPasswordInput('');
              setPasswordError(false);
              setIsPasswordModalOpen(true);
            }}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-900/50 transition flex items-center gap-1.5 cursor-pointer self-end md:self-auto"
          >
            <Trash2 size={13} />
            <span>Limpar Histórico</span>
          </button>
        )}
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md p-2.5 rounded-2xl border border-slate-200/80 dark:border-slate-800">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Buscar nos eventos, ações, detalhes ou usuários..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-8 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 transition"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Filter size={14} className="text-slate-400" />
          <select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value as any);
              setCurrentPage(1);
            }}
            className="px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-amber-500 font-medium"
          >
            <option value="TODAS">Todas as Ações</option>
            <option value="CRIACAO">Criação</option>
            <option value="EDICAO">Edição</option>
            <option value="STATUS">Alteração de Status</option>
            <option value="SUGESTAO">Sugestões</option>
            <option value="IMPORTACAO">Importação</option>
            <option value="CADASTRO">Cadastros</option>
            <option value="EXCLUSAO">Exclusão</option>
          </select>
        </div>
      </div>

      {/* Tabela de Logs */}
      <div className="bg-white/90 dark:bg-slate-900/90 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/80 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800 select-none">
              <tr className="text-slate-500 dark:text-slate-400 font-bold uppercase text-[11px]">
                <th className="py-3 px-3 w-28 whitespace-nowrap">Data</th>
                <th className="py-3 px-3 w-24 whitespace-nowrap">Hora</th>
                <th className="py-3 px-3 w-28">Ação</th>
                <th className="py-3 px-4">Evento</th>
                <th className="py-3 px-4">Detalhes</th>
                <th className="py-3 px-3 w-36">Usuário</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
              {paginatedLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400 dark:text-slate-500">
                    Nenhum log registrado para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                paginatedLogs.map((log) => {
                  const { data, hora } = formatarDataHora(log.dataHora);

                  return (
                    <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                      {/* Data */}
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono text-slate-600 dark:text-slate-400">
                        {data}
                      </td>

                      {/* Hora */}
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono text-slate-500 dark:text-slate-400">
                        {hora}
                      </td>

                      {/* Ação */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {getActionBadge(log.acao)}
                      </td>

                      {/* Evento */}
                      <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-white">
                        {log.titulo}
                      </td>

                      {/* Detalhes */}
                      <td className="py-2.5 px-4 max-w-md text-slate-600 dark:text-slate-300 leading-relaxed">
                        {log.detalhes || '-'}
                      </td>

                      {/* Usuário */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                          <User size={12} className="text-slate-400" />
                          <span>{log.usuario}</span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé com Paginação */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between p-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 text-xs text-slate-500">
            <span>
              Mostrando {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredLogs.length)} de {filteredLogs.length} registros
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft size={14} />
              </button>

              <span className="px-2 font-bold text-slate-700 dark:text-slate-300">
                {currentPage} / {totalPages}
              </span>

              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal de Confirmação com Senha para Limpar Histórico */}
      {isPasswordModalOpen && (
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs select-none"
          onClick={() => setIsPasswordModalOpen(false)}
        >
          <div 
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-6 text-slate-800 dark:text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 text-red-600 dark:text-red-400 mb-3 font-bold text-sm">
              <Lock size={18} />
              <span>Autorização Requerida</span>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 mb-4">
              A limpeza de logs do Registro Operacional é uma ação crítica. Insira a senha autorizada para confirmar a exclusão de todo o histórico.
            </p>

            <input
              type="password"
              placeholder="Digite a senha..."
              value={passwordInput}
              onChange={(e) => {
                setPasswordInput(e.target.value);
                setPasswordError(false);
              }}
              className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white mb-2 focus:outline-none focus:border-red-500"
              autoFocus
            />

            {passwordError && (
              <p className="text-[11px] text-red-500 flex items-center gap-1 mb-3">
                <AlertCircle size={12} />
                <span>Senha incorreta. Acesso negado.</span>
              </p>
            )}

            <div className="flex items-center justify-end gap-2 mt-4">
              <button
                type="button"
                onClick={() => setIsPasswordModalOpen(false)}
                className="px-3 py-1.5 text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={handleConfirmClear}
                className="px-4 py-1.5 text-xs font-bold bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-md transition"
              >
                Confirmar Limpeza
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

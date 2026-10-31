// src/components/nc_ac2/tabs/NcAc2LogTab.tsx
// Aba Oficial de Log de Auditoria da NCAC 2 Integrada (Padrão Homologado da Fila de Maquinação com Limpar Log)

import React, { useState, useMemo } from 'react';
import { 
  FileText, 
  Search, 
  Filter, 
  Clock, 
  User, 
  ChevronLeft, 
  ChevronRight, 
  ChevronDown,
  Download, 
  Trash2,
  Lock,
  AlertCircle,
  X,
  CheckCircle2,
  PlusCircle,
  Edit3,
  Flame,
  GitFork,
  Target,
  ShieldCheck,
  Building2,
  Lightbulb
} from 'lucide-react';
import { NcAc2Log } from '../../../types/ncAc2Types';
import * as XLSX from 'xlsx';

const NCAC2_SECURITY_PASSWORD = '3Amcfrenadacg';

interface NcAc2LogTabProps {
  logs: NcAc2Log[];
  onClearLogs?: () => void;
}

export const NcAc2LogTab: React.FC<NcAc2LogTabProps> = ({ logs, onClearLogs }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [acaoFilter, setAcaoFilter] = useState<string>('TODAS');
  const [currentPage, setCurrentPage] = useState(1);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState(false);
  const pageSize = 12;

  // Ações distintas presentes nos logs
  const acoesDisponiveis = useMemo(() => {
    const set = new Set<string>();
    logs.forEach(l => {
      if (l.acao) set.add(l.acao);
    });
    return Array.from(set).sort();
  }, [logs]);

  // Logs filtrados
  const filteredLogs = useMemo(() => {
    return logs.filter(l => {
      const matchAcao = acaoFilter === 'TODAS' || l.acao === acaoFilter;
      const term = searchTerm.toLowerCase();
      const matchSearch = !term ||
        l.acao.toLowerCase().includes(term) ||
        l.evento.toLowerCase().includes(term) ||
        l.detalhes.toLowerCase().includes(term) ||
        l.usuario.toLowerCase().includes(term) ||
        (l.dataHora || '').toLowerCase().includes(term);

      return matchAcao && matchSearch;
    });
  }, [logs, acaoFilter, searchTerm]);

  // Paginação
  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const displayedLogs = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [filteredLogs, currentPage, pageSize]);

  // Badge e Ícone por Tipo de Ação
  const getActionBadge = (acao: string) => {
    const a = acao.toLowerCase();
    if (a.includes('abertura') || a.includes('criação')) {
      return {
        icon: <PlusCircle size={13} />,
        color: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
      };
    }
    if (a.includes('edição') || a.includes('alteração') || a.includes('atualiza')) {
      return {
        icon: <Edit3 size={13} />,
        color: 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-700'
      };
    }
    if (a.includes('fmea')) {
      return {
        icon: <Flame size={13} />,
        color: 'bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 border-orange-300 dark:border-orange-700'
      };
    }
    if (a.includes('6m') || a.includes('ishikawa') || a.includes('análise')) {
      return {
        icon: <GitFork size={13} />,
        color: 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700'
      };
    }
    if (a.includes('plano') || a.includes('5w2h')) {
      return {
        icon: <Target size={13} />,
        color: 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border-purple-300 dark:border-purple-700'
      };
    }
    if (a.includes('eficácia') || a.includes('encerramento')) {
      return {
        icon: <ShieldCheck size={13} />,
        color: 'bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border-teal-300 dark:border-teal-700'
      };
    }
    if (a.includes('exclusão') || a.includes('remo')) {
      return {
        icon: <Trash2 size={13} />,
        color: 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-700'
      };
    }
    if (a.includes('cadastro') || a.includes('setor')) {
      return {
        icon: <Building2 size={13} />,
        color: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700'
      };
    }
    if (a.includes('sugestão')) {
      return {
        icon: <Lightbulb size={13} />,
        color: 'bg-yellow-100 dark:bg-yellow-950/60 text-yellow-800 dark:text-yellow-300 border-yellow-300 dark:border-yellow-700'
      };
    }
    return {
      icon: <FileText size={13} />,
      color: 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700'
    };
  };

  // Exportar logs para Excel
  const handleExportExcel = () => {
    const data = filteredLogs.map(l => ({
      'Data/Hora': l.dataHora,
      'Ação': l.acao,
      'Evento': l.evento,
      'Detalhes': l.detalhes,
      'Usuário': l.usuario,
      'ID Registro': l.registroId || '-'
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Logs Auditoria NCAC');
    XLSX.writeFile(wb, `NCAC2_Logs_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <div className="space-y-6">
      
      {/* BARRA SUPERIOR: PESQUISA, FILTROS, EXPORTAÇÃO E LIMPAR LOG */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        
        {/* Pesquisa */}
        <div className="relative flex-1 w-full md:w-auto">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Buscar por ação, evento, detalhes ou usuário..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-emerald-500 text-xs text-slate-800 dark:text-slate-200"
          />
        </div>

        {/* Filtros e Ações Rápidas */}
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto justify-between md:justify-end">
          
          {/* Dropdown de Ações */}
          <div className="relative">
            <select
              value={acaoFilter}
              onChange={(e) => {
                setAcaoFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="appearance-none pl-3 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-300 outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="TODAS">Todas as Ações ({logs.length})</option>
              {acoesDisponiveis.map(ac => (
                <option key={ac} value={ac}>{ac}</option>
              ))}
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-3 text-slate-400 pointer-events-none" />
          </div>

          {/* Exportar Excel */}
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center space-x-1.5 transition cursor-pointer shadow-xs"
            title="Exportar logs para planilha Excel"
          >
            <Download size={13} />
            <span className="hidden sm:inline">Exportar</span>
          </button>

          {/* Botão Limpar Log com Senha de Segurança (Padrão Fila de Maquinação) */}
          {onClearLogs && (
            <button
              type="button"
              onClick={() => {
                setPasswordInput('');
                setPasswordError(false);
                setIsPasswordModalOpen(true);
              }}
              className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs"
              title="Limpar histórico de auditoria (requer senha de segurança)"
            >
              <Trash2 size={13} className="text-rose-600 dark:text-rose-400" />
              <span>Limpar Log</span>
            </button>
          )}
        </div>
      </div>

      {/* TABELA DE AUDITORIA COM SCROLL INTERNO E ESTILIZAÇÃO HOMOLOGADA (Item 20) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto max-h-[600px] overflow-y-auto overscroll-contain">
          <table className="w-full text-left text-xs border-collapse min-w-[850px]">
            <thead className="bg-slate-950 text-white font-bold uppercase text-[10px] tracking-wider select-none sticky top-0 z-10 shadow-xs">
              <tr className="border-b border-slate-800 divide-x divide-slate-800">
                <th className="py-3 px-4 w-40">Data e Hora</th>
                <th className="py-3 px-4 text-center w-44">Tipo de Ação</th>
                <th className="py-3 px-4 w-36">Usuário</th>
                <th className="py-3 px-4">Evento / Ocorrência</th>
                <th className="py-3 px-4">Detalhes Técnicos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {displayedLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <FileText size={36} className="mx-auto mb-2 text-slate-400 dark:text-slate-600" />
                    <p className="font-semibold text-xs text-slate-600 dark:text-slate-400">
                      Nenhum registro de auditoria encontrado.
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                      Todas as aberturas, análises 6M, matriz FMEA, planos 5W2H e encerramentos serão registrados aqui.
                    </p>
                  </td>
                </tr>
              ) : (
                displayedLogs.map(log => {
                  const badge = getActionBadge(log.acao);

                  return (
                    <tr 
                      key={log.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors divide-x divide-slate-200 dark:divide-slate-800"
                    >
                      {/* Data e Hora */}
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Clock size={12} className="text-slate-400" />
                          <span>{log.dataHora}</span>
                        </div>
                      </td>

                      {/* Tipo de Ação */}
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${badge.color}`}>
                          {badge.icon}
                          <span className="truncate max-w-[120px]">{log.acao}</span>
                        </span>
                      </td>

                      {/* Usuário */}
                      <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">
                        <div className="flex items-center gap-1.5">
                          <User size={12} className="text-slate-400" />
                          <span className="truncate">{log.usuario}</span>
                        </div>
                      </td>

                      {/* Evento */}
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                        {log.evento}
                      </td>

                      {/* Detalhes */}
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400 text-[11px] max-w-md">
                        {log.detalhes}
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
          <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/40 text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              Página <strong>{currentPage}</strong> de <strong>{totalPages}</strong> ({filteredLogs.length} logs)
            </span>
            <div className="flex items-center space-x-1">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal de Confirmação com Senha para Limpar Logs */}
      {isPasswordModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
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
                    Ação restrita • Requer senha de segurança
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
              onSubmit={(e) => {
                e.preventDefault();
                if (passwordInput === NCAC2_SECURITY_PASSWORD) {
                  setIsPasswordModalOpen(false);
                  setPasswordInput('');
                  setPasswordError(false);
                  if (onClearLogs) onClearLogs();
                } else {
                  setPasswordError(true);
                }
              }}
              className="p-5 space-y-4"
            >
              <div className="p-3 bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/40 rounded-xl text-xs text-rose-800 dark:text-rose-300 leading-relaxed">
                <strong>Atenção:</strong> Esta operação excluirá permanentemente todos os registros de auditoria da NC/AC 2 Integrada no sistema.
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

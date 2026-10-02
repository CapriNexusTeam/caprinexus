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
  const currentUserName = user?.username || user?.email?.split('@')[0] || 'Wilian';

  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState<'TODAS' | GoteiraLogAcao>('TODAS');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  
  // Modal de Limpeza Global com Senha
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState(false);

  // Modal de Exclusão Individual (Item 14)
  const [deleteItemConfirm, setDeleteItemConfirm] = useState<GoteiraLog | null>(null);

  // Sanitizador de usuário real (Item 13: nunca mostrar termos genéricos como "desenvolvedor" ou "sistema")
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

  // Padronização e humanização de títulos (Item 13: "Sugestão criada", "Goteira registrada", "Sugestão marcada como aplicada", "Registro excluído", etc.)
  const humanizeLogTitle = (log: GoteiraLog): string => {
    const raw = (log.titulo || '').toLowerCase();

    if (log.acao === 'CRIACAO') {
      if (raw.includes('sugest') || raw.includes('sug-')) return 'Sugestão criada';
      if (raw.includes('chuva') || raw.includes('pluv')) return 'Apontamento de chuva registrado';
      return 'Goteira registrada';
    }

    if (log.acao === 'EDICAO') {
      if (raw.includes('sugest') || raw.includes('sug-')) return 'Sugestão editada';
      if (raw.includes('chuva') || raw.includes('pluv')) return 'Apontamento de chuva editado';
      return 'Goteira editada';
    }

    if (log.acao === 'STATUS') {
      if (raw.includes('aplicad')) return 'Sugestão marcada como aplicada';
      if (raw.includes('pendent')) return 'Sugestão marcada como pendente';
      if (raw.includes('conclu')) return 'Goteira marcada como concluída';
      return 'Status alterado';
    }

    if (log.acao === 'EXCLUSAO') {
      if (raw.includes('sugest')) return 'Sugestão excluída';
      if (raw.includes('chuva') || raw.includes('pluv')) return 'Apontamento de chuva excluído';
      return 'Registro excluído';
    }

    if (log.acao === 'IMPORTACAO') {
      return 'Planilha importada';
    }

    if (log.acao === 'EXPORTACAO') {
      return 'Relatório exportado';
    }

    if (log.acao === 'PLUVIOMETRO') {
      return 'Apontamento de chuva registrado';
    }

    if (log.acao === 'SEGURANCA') {
      return 'Acesso autorizado por senha';
    }

    // Caso já seja um título humanizado simples
    return log.titulo;
  };

  // Humanizador de detalhes para evitar JSON ou códigos internos (Item 13)
  const humanizeLogDetails = (detalhes?: any): string => {
    if (!detalhes) return '-';
    if (typeof detalhes === 'string') {
      // Se for JSON codificado
      if (detalhes.startsWith('{') && detalhes.endsWith('}')) {
        try {
          const parsed = JSON.parse(detalhes);
          if (parsed.sugestao) {
            return `"${parsed.sugestao}"${parsed.ondeSeAplica ? ` (${parsed.ondeSeAplica})` : ''}`;
          }
          if (parsed.localRua) {
            return `Local: ${parsed.localRua}${parsed.numeroTerca ? ` | Terça: ${parsed.numeroTerca}` : ''}`;
          }
          if (parsed.texto) {
            return `"${parsed.texto}"`;
          }
        } catch {
          // segue para retorno padrão
        }
      }
      return detalhes.replace(/["{}]/g, '').replace(/,/g, ' | ');
    }
    if (typeof detalhes === 'object') {
      if (detalhes.sugestao) return `"${detalhes.sugestao}"`;
      if (detalhes.localRua) return `Local: ${detalhes.localRua}`;
      return JSON.stringify(detalhes);
    }
    return String(detalhes);
  };

  // Lista efetiva de logs
  const effectiveLogs = useMemo<GoteiraLog[]>(() => {
    if (logs && logs.length > 0) {
      return logs.map(l => ({
        ...l,
        usuario: humanizeUser(l.usuario),
        titulo: humanizeLogTitle(l),
        detalhes: humanizeLogDetails(l.detalhes)
      }));
    }
    if (!records || records.length === 0) return [];

    return records.map((r, idx) => ({
      id: `LOG-INIT-${r.id || idx}`,
      dataHora: r.dataVerificacao ? `${r.dataVerificacao}T08:00:00.000Z` : '2026-09-20T08:00:00.000Z',
      usuario: humanizeUser(r.criadoPor),
      acao: (r.status === 'Concluído' ? 'STATUS' : 'CRIACAO') as GoteiraLogAcao,
      titulo: r.status === 'Concluído' ? 'Goteira marcada como concluída' : 'Goteira registrada',
      detalhes: `Local: ${r.localRua || 'Galpão'} | Terça: ${r.numeroTerca || '-'} | Prioridade: ${r.prioridade || 'Média'}`
    }));
  }, [logs, records, currentUserName]);

  // Paginação do histórico de auditoria (Item 6: 30 registros por página)
  const pageSize = 30;

  // Renderizador de Badge por Tipo de Ação
  const renderAcaoBadge = (acao: GoteiraLogAcao) => {
    switch (acao) {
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
      case 'STATUS':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
            <CheckCircle2 size={10} />
            Status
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
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 border border-teal-200 dark:border-teal-800">
            <Download size={10} />
            Exportação
          </span>
        );
      case 'PLUVIOMETRO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
            <Droplets size={10} />
            Chuva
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

  // Formatação de data/hora oficial brasileira: DD/MM/AAAA — HH:mm (Item 21)
  const formatDateTime = (isoString?: string) => {
    if (!isoString) return '-';
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) {
        return isoString;
      }
      const dia = String(d.getDate()).padStart(2, '0');
      const mes = String(d.getMonth() + 1).padStart(2, '0');
      const ano = d.getFullYear();
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return `${dia}/${mes}/${ano} — ${hh}:${mm}`;
    } catch {
      return isoString;
    }
  };

  // Ação de Limpeza Global com Senha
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

  // Ação de Exclusão Individual (Item 14)
  const handleConfirmDeleteIndividual = async () => {
    if (!deleteItemConfirm) return;
    if (onDeleteLog) {
      await onDeleteLog(deleteItemConfirm.id);
    }
    setDeleteItemConfirm(null);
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
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Barra de Filtro e Busca de Logs */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-2.5 sm:p-3 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
        {/* Busca */}
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            placeholder="Buscar evento, detalhes ou usuário..."
            className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-cyan-500 outline-none"
          />
        </div>

        {/* Filtros em Dropdown + Botão Limpar Logs */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
          {/* Dropdown de Tipo de Ação */}
          <div className="relative w-auto shrink-0">
            <div className="relative flex items-center">
              <Filter size={13} className="absolute left-2.5 text-slate-400 pointer-events-none" />
              <select
                value={actionFilter}
                onChange={e => { setActionFilter(e.target.value as any); setCurrentPage(1); }}
                className="pl-8 pr-7 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-cyan-500 outline-none cursor-pointer appearance-none shadow-xs"
                title="Filtrar por Ação"
              >
                <option value="TODAS">Todas as Ações</option>
                <option value="CRIACAO">Criação</option>
                <option value="EDICAO">Edição</option>
                <option value="STATUS">Mudança de Status</option>
                <option value="EXCLUSAO">Exclusão</option>
                <option value="IMPORTACAO">Importação Excel</option>
                <option value="EXPORTACAO">Exportação</option>
                <option value="PLUVIOMETRO">Pluviômetro</option>
                <option value="SEGURANCA">Segurança</option>
              </select>
              <ChevronDown size={13} className="absolute right-2 text-slate-400 pointer-events-none" />
            </div>
          </div>

          {/* Dropdown de Ordenação */}
          <div className="relative w-auto shrink-0">
            <div className="relative flex items-center">
              <ArrowUpDown size={13} className="absolute left-2.5 text-slate-400 pointer-events-none" />
              <select
                value={sortOrder}
                onChange={e => { setSortOrder(e.target.value as any); setCurrentPage(1); }}
                className="pl-8 pr-7 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-cyan-500 outline-none cursor-pointer appearance-none shadow-xs"
                title="Ordenar por Data/Hora"
              >
                <option value="desc">Mais recentes</option>
                <option value="asc">Mais antigos</option>
              </select>
              <ChevronDown size={13} className="absolute right-2 text-slate-400 pointer-events-none" />
            </div>
          </div>

          {/* Botão de Limpeza com Senha (Item 14: Mantido) */}
          {onClearLogs && (
            <button
              type="button"
              onClick={() => {
                setPasswordInput('');
                setPasswordError(false);
                setIsPasswordModalOpen(true);
              }}
              className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-xs shrink-0"
              title="Limpar histórico de auditoria (requer senha)"
            >
              <Trash2 size={13} className="text-rose-600 dark:text-rose-400" />
              <span>Limpar Log</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabela de Logs com Scroll Interno Isolado, Cabeçalho Fixo e 30 por página (Item 10) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-300 dark:border-slate-700 shadow-xs overflow-hidden">
        <div 
          className="overflow-x-auto max-h-[460px] overflow-y-auto [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.4)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-400/40 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400/70 [&::-webkit-scrollbar-thumb]:rounded-full"
          style={{ overscrollBehavior: 'contain' }}
        >
          <table className="min-w-[910px] w-full border-separate border-spacing-0 text-left text-xs">
            <thead className="sticky top-0 z-10 select-none text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              <tr>
                <th className="sticky top-0 z-10 bg-slate-200 dark:bg-slate-800 py-2.5 px-3 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[140px]">Data</th>
                <th className="sticky top-0 z-10 bg-slate-200 dark:bg-slate-800 py-2.5 px-3 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[110px]">Ação</th>
                <th className="sticky top-0 z-10 bg-slate-200 dark:bg-slate-800 py-2.5 px-3 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[220px]">Evento</th>
                <th className="sticky top-0 z-10 bg-slate-200 dark:bg-slate-800 py-2.5 px-3 text-center border-b-2 border-r border-slate-300 dark:border-slate-600">Detalhes</th>
                <th className="sticky top-0 z-10 bg-slate-200 dark:bg-slate-800 py-2.5 px-3 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[130px]">Usuário</th>
                <th className="sticky top-0 z-10 bg-slate-200 dark:bg-slate-800 py-2.5 px-2 text-center border-b-2 border-slate-300 dark:border-slate-600 w-[70px]">Excluir</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">
                    <div className="w-6 h-6 rounded-full border-2 border-cyan-500 border-t-transparent animate-spin mx-auto mb-2" />
                    Carregando histórico de auditoria...
                  </td>
                </tr>
              ) : paginatedLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400 text-xs">
                    <FileText size={28} className="mx-auto text-slate-300 dark:text-slate-700 mb-2" />
                    Nenhum registro de log encontrado com os filtros atuais.
                  </td>
                </tr>
              ) : (
                paginatedLogs.map((log) => (
                  <tr 
                    key={log.id} 
                    className="text-xs odd:bg-white even:bg-slate-50/70 dark:odd:bg-slate-900 dark:even:bg-slate-850/50 hover:bg-cyan-50/50 dark:hover:bg-cyan-950/30 transition-colors"
                  >
                    {/* Data / Hora */}
                    <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700/80 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Clock size={11} className="text-slate-400" />
                        <span>{formatDateTime(log.dataHora)}</span>
                      </div>
                    </td>

                    {/* Ação */}
                    <td className="py-2 px-3 whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700/80 text-center">
                      <div className="flex justify-center">
                        {renderAcaoBadge(log.acao)}
                      </div>
                    </td>

                    {/* Evento (Humanizado) */}
                    <td className="py-2 px-3 font-bold text-slate-800 dark:text-slate-200 border-b border-r border-slate-300 dark:border-slate-700/80">
                      {log.titulo}
                    </td>

                    {/* Detalhes (Claros e Limpos) */}
                    <td className="py-2 px-3 text-slate-600 dark:text-slate-300 text-xs leading-relaxed border-b border-r border-slate-300 dark:border-slate-700/80">
                      {log.detalhes || '-'}
                    </td>

                    {/* Usuário */}
                    <td className="py-2 px-3 whitespace-nowrap text-slate-700 dark:text-slate-300 text-center border-b border-r border-slate-300 dark:border-slate-700/80">
                      <span className="font-bold text-xs truncate max-w-[120px] block mx-auto" title={log.usuario}>
                        {log.usuario}
                      </span>
                    </td>

                    {/* Ação de Exclusão Individual */}
                    <td className="py-2 px-2 text-center whitespace-nowrap border-b border-slate-300 dark:border-slate-700/80">
                      {onDeleteLog && (
                        <button
                          type="button"
                          onClick={() => setDeleteItemConfirm(log)}
                          title="Excluir este registro específico"
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé e Paginação (Item 6: 30 registros por página - Ex: Página 1: 1–30, Página 2: 31–60...) */}
        <div className="p-3 bg-slate-50/80 dark:bg-slate-800/60 border-t border-slate-300 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="font-medium text-[11px]">
            Página <span className="font-bold text-slate-800 dark:text-slate-200">{currentPage}</span>: registros <span className="font-bold text-slate-800 dark:text-slate-200">{filteredLogs.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredLogs.length)}</span> de <span className="font-bold text-slate-800 dark:text-slate-200">{filteredLogs.length}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-all"
              title="Página anterior"
            >
              <ChevronLeft size={15} />
            </button>
            <span className="text-[11px] font-mono px-2 font-bold text-slate-800 dark:text-slate-200">
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-all"
              title="Próxima página"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Modal de Confirmação para Exclusão Individual (Item 14) */}
      {deleteItemConfirm && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-2xl text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-500 mx-auto flex items-center justify-center">
              <AlertCircle size={24} />
            </div>
            <h3 className="text-base font-black text-slate-900 dark:text-white">
              Excluir este Registro de Log?
            </h3>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 text-left text-xs space-y-1">
              <div><strong className="text-slate-500">Evento:</strong> {deleteItemConfirm.titulo}</div>
              <div><strong className="text-slate-500">Usuário:</strong> {deleteItemConfirm.usuario}</div>
              <div><strong className="text-slate-500">Data:</strong> {formatDateTime(deleteItemConfirm.dataHora)}</div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Esta ação removerá somente esta linha do histórico, mantendo os demais registros intactos.
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteItemConfirm(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteIndividual}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-md cursor-pointer"
              >
                Sim, Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Senha para Limpar Todos os Logs */}
      {isPasswordModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-sm w-full p-5 shadow-2xl space-y-4">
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

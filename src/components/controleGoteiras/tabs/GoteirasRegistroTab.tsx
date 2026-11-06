// src/components/controleGoteiras/tabs/GoteirasRegistroTab.tsx
// Aba Oficial de Registro de Goteiras (tblGoteiras) com Tabela Dinâmica, Ações Rápidas e Exportação

import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Filter,
  Trash2,
  Edit2,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  MapPin,
  Calendar,
  CloudRain,
  User,
  SlidersHorizontal,
  RefreshCw,
  ArrowDown,
  ArrowUp,
  FileSpreadsheet,
  UploadCloud,
  Download,
  FileText,
  Eye
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { GoteiraRecord, GoteiraStatus, GoteiraPrioridade, GoteiraLogAcao } from '../types';
import { GoteirasSenhaModal } from '../components/GoteirasSenhaModal';
import { GoteirasRelatorioModal } from '../components/GoteirasRelatorioModal';
import { useNotify } from '../../../context/NotificationContext';
import { ConfirmEditModal, ConfirmDeleteModal, StandardDetailModal } from '../../common';
import { GoteirasFechamentoEmMassaModal } from '../components/GoteirasFechamentoEmMassaModal';

interface GoteirasRegistroTabProps {
  records: GoteiraRecord[];
  onOpenNovoModal: () => void;
  onOpenEditarModal: (record: GoteiraRecord) => void;
  onOpenImportarModal?: () => void;
  onDeleteRecord: (id: string) => Promise<void>;
  onBatchDelete: (ids: string[]) => Promise<void>;
  onToggleStatus: (record: GoteiraRecord, newStatus: GoteiraStatus) => Promise<void>;
  onBatchSetStatus: (ids: string[], newStatus: GoteiraStatus) => Promise<void>;
  onBatchCloseLeaks?: (
    ids: string[],
    dados: {
      dataConclusao: string;
      tecnicos: string[];
      observacoes: string;
    }
  ) => Promise<void>;
  tecnicosSugeridos?: string[];
  isLoading?: boolean;
  initialLocalFilter?: string;
  initialStatusFilter?: string;
  onRegistrarLog?: (acao: GoteiraLogAcao, titulo: string, goteiraId?: string, detalhes?: any) => Promise<void>;
}

export const GoteirasRegistroTab: React.FC<GoteirasRegistroTabProps> = ({
  records,
  onOpenNovoModal,
  onOpenEditarModal,
  onOpenImportarModal,
  onDeleteRecord,
  onBatchDelete,
  onToggleStatus,
  onBatchSetStatus,
  onBatchCloseLeaks,
  tecnicosSugeridos = [],
  isLoading = false,
  initialLocalFilter,
  initialStatusFilter,
  onRegistrarLog
}) => {
  const { notify } = useNotify();

  // Estados de Filtro e Busca
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | GoteiraStatus>(
    (initialStatusFilter as GoteiraStatus) || 'TODOS'
  );
  const [localFilter, setLocalFilter] = useState<string>(initialLocalFilter || 'TODOS');
  const [prioridadeFilter, setPrioridadeFilter] = useState<'TODAS' | GoteiraPrioridade>('TODAS');
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const [isPlanilhaMenuOpen, setIsPlanilhaMenuOpen] = useState(false);
  const [isRelatorioModalOpen, setIsRelatorioModalOpen] = useState(false);

  // Verificação e limpeza de filtros ativos (Item 11)
  const hasActiveFilters = statusFilter !== 'TODOS' || localFilter !== 'TODOS' || prioridadeFilter !== 'TODAS' || Boolean(searchTerm.trim());
  const activeFiltersCount = (statusFilter !== 'TODOS' ? 1 : 0) + (localFilter !== 'TODOS' ? 1 : 0) + (prioridadeFilter !== 'TODAS' ? 1 : 0) + (searchTerm.trim() ? 1 : 0);

  const handleClearAllFilters = () => {
    setStatusFilter('TODOS');
    setLocalFilter('TODOS');
    setPrioridadeFilter('TODAS');
    setSearchTerm('');
    setCurrentPage(1);
  };

  const activeFilterSummary = useMemo(() => {
    const parts: string[] = [];
    if (statusFilter !== 'TODOS') parts.push(`Status: ${statusFilter}`);
    if (localFilter !== 'TODOS') parts.push(`Local: ${localFilter}`);
    if (prioridadeFilter !== 'TODAS') parts.push(`Prioridade: ${prioridadeFilter}`);
    if (searchTerm.trim()) parts.push(`Busca: "${searchTerm.trim()}"`);
    return parts.length > 0 ? parts.join(' | ') : 'Todos os Registros';
  }, [statusFilter, localFilter, prioridadeFilter, searchTerm]);

  // Modal de Senha Mestre de Autorização
  const [senhaModalConfig, setSenhaModalConfig] = useState<{
    isOpen: boolean;
    acaoNome: string;
    descricao?: string;
    onSuccess: () => void | Promise<void>;
  }>({
    isOpen: false,
    acaoNome: '',
    onSuccess: () => { }
  });

  // Helper para formatação de data no padrão brasileiro (DD/MM/YYYY)
  const formatarDataBR = (dateStr?: string): string => {
    if (!dateStr || dateStr === '-') return '-';
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(dateStr)) return dateStr;
    const parts = dateStr.split('T')[0].split('-');
    if (parts.length === 3 && parts[0].length === 4) {
      const [y, m, d] = parts;
      return `${d}/${m}/${y}`;
    }
    return dateStr;
  };

  // Exportação oficial para Excel (.xlsx) da base de dados de goteiras
  const handleExportExcel = () => {
    try {
      if (records.length === 0) {
        notify.warning('Nenhum registro de goteira disponível para exportação.');
        return;
      }

      const formatId = (id: string) => {
        const num = id.replace(/\D/g, '');
        return num ? `GOT-${num.padStart(3, '0')}` : id;
      };

      const dataToExport = records.map(r => ({
        'ID': formatId(r.id),
        'Local / Rua': r.localRua || '-',
        'Nº Terça': r.numeroTerca || '-',
        'Quadrado / Posição': r.quadradoPosicao || '-',
        'Status': r.status,
        'Prioridade': r.prioridade,
        'Data Verificação': r.dataVerificacao || '',
        'Data Solicitação': r.dataSolicitacao || '',
        'Data Manutenção': r.dataManutencao || '',
        'Técnicos Responsáveis': (r.tecnicos || []).join(', '),
        'Observações': r.observacoes || '',
        'Criado Por': r.criadoPor || 'Sistema'
      }));

      const ws = XLSX.utils.json_to_sheet(dataToExport);
      ws['!cols'] = [
        { wch: 10 }, // ID
        { wch: 22 }, // Local / Rua
        { wch: 12 }, // Terça
        { wch: 18 }, // Posição
        { wch: 14 }, // Status
        { wch: 12 }, // Prioridade
        { wch: 16 }, // Verificação
        { wch: 16 }, // Solicitação
        { wch: 16 }, // Manutenção
        { wch: 28 }, // Técnicos
        { wch: 35 }, // Observações
        { wch: 18 }  // Criado Por
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Goteiras');
      const filename = `Controle_Goteiras_BaseDados_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(wb, filename);
      notify.success(`Exportação concluída: ${records.length} registros exportados com sucesso!`);
    } catch (err: any) {
      console.error('Erro na exportação da base de dados:', err);
      notify.error(`Falha ao exportar planilha: ${err.message || 'Erro desconhecido'}`);
    }
  };

  // Ordenação por ID (Padrão: Decrescente)
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Helper para extrair o valor numérico do ID
  const parseNumericId = (id: string | undefined): number => {
    if (!id) return 0;
    const match = id.replace(/\D/g, '');
    return match ? parseInt(match, 10) : 0;
  };

  // Helper para formatar o ID de forma sequencial limpa (ex: "GOT-001" -> "1", "1" -> "1")
  const formatGoteiraId = (id: string | undefined): string => {
    if (!id) return '';
    const num = parseNumericId(id);
    return num > 0 ? String(num) : id;
  };

  // Seleção em Lote
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Paginação: até 12 registros por página conforme padrão oficial
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  // Estados de governança e visualização de detalhes (Padrão Oficial)
  const [detailRecord, setDetailRecord] = useState<GoteiraRecord | null>(null);
  const [recordToDelete, setRecordToDelete] = useState<GoteiraRecord | null>(null);

  // Lista única de locais para o dropdown de filtros (garante Peixinho como último item - Item 1)
  const locaisUnicos = useMemo(() => {
    const set = new Set<string>();
    records.forEach(r => {
      if (r.localRua && r.localRua.trim()) set.add(r.localRua.trim());
    });
    const list = Array.from(set);
    const peixinhos = list.filter(l => l.toLowerCase().includes('peixinho')).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const normais = list.filter(l => !l.toLowerCase().includes('peixinho')).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    return [...normais, ...peixinhos];
  }, [records]);

  // Registros Filtrados e Ordenados por ID (Padrão: Decrescente)
  const filteredRecords = useMemo(() => {
    const list = records.filter(r => {
      // Filtro por Status
      if (statusFilter !== 'TODOS' && r.status !== statusFilter) return false;

      // Filtro por Local
      if (localFilter !== 'TODOS' && r.localRua !== localFilter) return false;

      // Filtro por Prioridade
      if (prioridadeFilter !== 'TODAS' && r.prioridade !== prioridadeFilter) return false;

      // Busca por Texto Livre
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchId = (r.id || '').toLowerCase().includes(q);
        const matchLocal = (r.localRua || '').toLowerCase().includes(q);
        const matchTerca = (r.numeroTerca || '').toLowerCase().includes(q);
        const matchPosicao = (r.quadradoPosicao || '').toLowerCase().includes(q);
        const matchObs = (r.observacoes || '').toLowerCase().includes(q);
        const matchTec = (r.tecnicos || []).some(t => t.toLowerCase().includes(q));
        if (!matchId && !matchLocal && !matchTerca && !matchPosicao && !matchObs && !matchTec) {
          return false;
        }
      }

      return true;
    });

    // Ordenação Numérica Decrescente por ID
    return list.sort((a, b) => {
      const numA = parseNumericId(a.id);
      const numB = parseNumericId(b.id);
      if (numA !== numB) {
        return sortOrder === 'desc' ? numB - numA : numA - numB;
      }
      return sortOrder === 'desc'
        ? b.id.localeCompare(a.id, undefined, { numeric: true })
        : a.id.localeCompare(b.id, undefined, { numeric: true });
    });
  }, [records, statusFilter, localFilter, prioridadeFilter, searchTerm, sortOrder]);

  // Contadores para chips rápidos
  const statusCounts = useMemo(() => {
    return {
      todos: records.length,
      pendente: records.filter(r => r.status === 'Pendente').length,
      emAndamento: records.filter(r => r.status === 'Em Andamento').length,
      concluido: records.filter(r => r.status === 'Concluído').length,
    };
  }, [records]);

  // Paginação aplicada
  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / itemsPerPage));
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredRecords.slice(start, start + itemsPerPage);
  }, [filteredRecords, currentPage, itemsPerPage]);

  // Handlers de Seleção em Lote
  const handleToggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllCurrentPage = () => {
    const pageIds = paginatedRecords.map(r => r.id);
    const allSelected = pageIds.every(id => selectedIds.has(id));
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (allSelected) {
        pageIds.forEach(id => next.delete(id));
      } else {
        pageIds.forEach(id => next.add(id));
      }
      return next;
    });
  };

  // Estado do Modal de Fechamento em Massa (Item D)
  const [isFechamentoMassaModalOpen, setIsFechamentoMassaModalOpen] = useState(false);

  // Quantidade de registros pendentes selecionados
  const selectedPendingCount = useMemo(() => {
    return records.filter(r => selectedIds.has(r.id) && r.status === 'Pendente').length;
  }, [selectedIds, records]);

  const handleSelectAllFiltered = () => {
    setSelectedIds(new Set(filteredRecords.map(r => r.id)));
  };

  const handleConfirmBatchClose = async (payload: {
    dataConclusao: string;
    tecnicos: string[];
    observacoes: string;
  }) => {
    const ids = Array.from(selectedIds);
    if (onBatchCloseLeaks) {
      await onBatchCloseLeaks(ids, payload);
    } else {
      await onBatchSetStatus(ids, 'Concluído');
    }
    setSelectedIds(new Set());
    setIsFechamentoMassaModalOpen(false);
  };

  const selectedRecordsForBatch = useMemo(() => {
    return records.filter(r => selectedIds.has(r.id));
  }, [records, selectedIds]);

  const handleBatchConcluir = async () => {
    if (selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);
    await onBatchSetStatus(ids, 'Concluído');
    setSelectedIds(new Set());
  };

  const handleBatchReabrir = async () => {
    if (selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);
    await onBatchSetStatus(ids, 'Pendente');
    setSelectedIds(new Set());
  };

  const handleBatchDeleteAction = async () => {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Deseja realmente excluir as ${selectedIds.size} goteiras selecionadas?`)) return;
    const ids = Array.from(selectedIds);
    await onBatchDelete(ids);
    setSelectedIds(new Set());
  };

  // Registro único para edição direta na barra de rodapé
  const selectedSingleRecord = useMemo(() => {
    if (selectedIds.size !== 1) return null;
    const singleId = Array.from(selectedIds)[0];
    return records.find(r => r.id === singleId) || null;
  }, [selectedIds, records]);

  return (
    <div className="space-y-4 animate-fade-in">

      {/* BARRA UNIFICADA DE FILTROS, BUSCA E AÇÕES */}
      <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 rounded-2xl p-2.5 sm:p-3 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 relative z-40">

        {/* Bloco Esquerdo: Botão Único de Filtro por Status + Campo de Busca colado ao lado */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Botão Único de Filtro por Status com Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsStatusDropdownOpen(prev => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 border shadow-xs cursor-pointer select-none ${statusFilter === 'TODOS'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-slate-900 dark:border-white'
                  : statusFilter === 'Pendente'
                    ? 'bg-amber-500 text-white border-amber-600 font-black'
                    : statusFilter === 'Em Andamento'
                      ? 'bg-blue-600 text-white border-blue-700 font-black'
                      : 'bg-emerald-600 text-white border-emerald-700 font-black'
                }`}
              title="Filtrar por Status (Todas, Pendentes, Em Andamento, Concluídas)"
            >
              <span className="flex items-center gap-1.5">
                {statusFilter === 'TODOS' && <span className="w-2 h-2 rounded-full bg-slate-400 dark:bg-slate-600 shrink-0"></span>}
                {statusFilter === 'Pendente' && <span className="w-2 h-2 rounded-full bg-amber-200 shrink-0"></span>}
                {statusFilter === 'Em Andamento' && <span className="w-2 h-2 rounded-full bg-blue-200 shrink-0"></span>}
                {statusFilter === 'Concluído' && <span className="w-2 h-2 rounded-full bg-emerald-200 shrink-0"></span>}

                <span>
                  {statusFilter === 'TODOS' && `Todas (${statusCounts.todos})`}
                  {statusFilter === 'Pendente' && `Pendentes (${statusCounts.pendente})`}
                  {statusFilter === 'Em Andamento' && `Em Andamento (${statusCounts.emAndamento})`}
                  {statusFilter === 'Concluído' && `Concluídas (${statusCounts.concluido})`}
                </span>
              </span>
              <ChevronDown size={14} className={`opacity-80 transition-transform ${isStatusDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {isStatusDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setIsStatusDropdownOpen(false)}
                />
                <div className="absolute left-0 mt-1.5 w-52 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl z-40 py-1.5 animate-scale-in">
                  <div className="px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-700/60 mb-1">
                    Filtrar por Status
                  </div>

                  <button
                    type="button"
                    onClick={() => { setStatusFilter('TODOS'); setCurrentPage(1); setIsStatusDropdownOpen(false); }}
                    className={`w-full px-3 py-2 text-left text-xs font-bold flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-700/60 transition cursor-pointer ${statusFilter === 'TODOS' ? 'text-cyan-600 dark:text-cyan-400 bg-cyan-50/50 dark:bg-cyan-950/30' : 'text-slate-700 dark:text-slate-200'
                      }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-slate-500"></span>
                      <span>Todas as Goteiras</span>
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-black">
                      {statusCounts.todos}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setStatusFilter('Pendente'); setCurrentPage(1); setIsStatusDropdownOpen(false); }}
                    className={`w-full px-3 py-2 text-left text-xs font-bold flex items-center justify-between hover:bg-amber-50 dark:hover:bg-amber-950/30 transition cursor-pointer ${statusFilter === 'Pendente' ? 'text-amber-600 dark:text-amber-400 bg-amber-50/70 dark:bg-amber-950/40' : 'text-slate-700 dark:text-slate-200'
                      }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                      <span>Pendentes</span>
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 font-black">
                      {statusCounts.pendente}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setStatusFilter('Em Andamento'); setCurrentPage(1); setIsStatusDropdownOpen(false); }}
                    className={`w-full px-3 py-2 text-left text-xs font-bold flex items-center justify-between hover:bg-blue-50 dark:hover:bg-blue-950/30 transition cursor-pointer ${statusFilter === 'Em Andamento' ? 'text-blue-600 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/40' : 'text-slate-700 dark:text-slate-200'
                      }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                      <span>Em Andamento</span>
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-black">
                      {statusCounts.emAndamento}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setStatusFilter('Concluído'); setCurrentPage(1); setIsStatusDropdownOpen(false); }}
                    className={`w-full px-3 py-2 text-left text-xs font-bold flex items-center justify-between hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition cursor-pointer ${statusFilter === 'Concluído' ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/40' : 'text-slate-700 dark:text-slate-200'
                      }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                      <span>Concluídas</span>
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-black">
                      {statusCounts.concluido}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Campo de Busca Rápida (do lado do botão de Status) */}
          <div className="relative w-56 sm:w-64 md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Buscar Rua, Terça, Técnico, ID..."
              className="w-full pl-8 pr-7 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded-full"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Bloco Direito: Dropdowns compactos + Ações na ordem solicitada (Importar -> Exportar -> Imprimir -> Nova Goteira) */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Filtro por Local/Rua */}
          <select
            value={localFilter}
            onChange={(e) => { setLocalFilter(e.target.value); setCurrentPage(1); }}
            className="px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500 max-w-[155px] truncate cursor-pointer"
            title="Filtrar por Local / Rua"
          >
            <option value="TODOS">Todos os Locais ({locaisUnicos.length})</option>
            {locaisUnicos.map(loc => (
              <option key={loc} value={loc}>{loc}</option>
            ))}
          </select>

          {/* Filtro por Prioridade - Desktop: Abas/Pills lado a lado (Item 6) */}
          <div className="hidden md:flex items-center bg-slate-100 dark:bg-slate-800/90 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700">
            {(['TODAS', 'Urgente', 'Alta', 'Média', 'Baixa'] as const).map((prio) => {
              const isActive = prioridadeFilter === prio;
              return (
                <button
                  key={prio}
                  type="button"
                  onClick={() => { setPrioridadeFilter(prio); setCurrentPage(1); }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${isActive
                      ? prio === 'Urgente'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : prio === 'Alta'
                          ? 'bg-amber-600 text-white shadow-xs'
                          : prio === 'Média'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : prio === 'Baixa'
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                >
                  {prio === 'TODAS' ? 'Todas' : prio}
                </button>
              );
            })}
          </div>

          {/* Filtro por Prioridade - Mobile: Select compacto */}
          <select
            value={prioridadeFilter}
            onChange={(e) => { setPrioridadeFilter(e.target.value as any); setCurrentPage(1); }}
            className="md:hidden px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500 w-auto cursor-pointer"
            title="Filtrar por Prioridade"
          >
            <option value="TODAS">Todas</option>
            <option value="Urgente">Urgente</option>
            <option value="Alta">Alta</option>
            <option value="Média">Média</option>
            <option value="Baixa">Baixa</option>
          </select>

          <div className="hidden sm:block h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" />

          {/* Indicador de Filtros e Limpar Filtros (Item 11) */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearAllFilters}
              className="px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/50 hover:bg-rose-100 dark:hover:bg-rose-900/70 text-xs font-bold transition flex items-center gap-1 cursor-pointer select-none active:scale-95"
              title="Limpar todos os filtros ativos"
            >
              <X size={13} />
              <span>Limpar ({activeFiltersCount})</span>
            </button>
          )}

          {/* Botão GERAR RELATÓRIO EXECUTIVO (Item 5 e 9) */}
          <button
            type="button"
            onClick={() => setIsRelatorioModalOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-cyan-700 hover:bg-cyan-800 active:scale-95 text-white text-xs font-black transition flex items-center gap-1.5 shadow-xs cursor-pointer select-none whitespace-nowrap"
            title="Gerar Relatório Executivo dos Registros Filtrados (PDF / Excel)"
          >
            <FileText size={15} />
            <span>Gerar Relatório</span>
          </button>

          {/* Menu Dropdown de Ações de Planilha Integradas (Item 7: z-50 para não sobrepor nem ficar atrás do cabeçalho) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsPlanilhaMenuOpen(prev => !prev)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 active:scale-95 text-xs font-bold text-slate-700 dark:text-slate-200 transition flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 shadow-xs cursor-pointer select-none whitespace-nowrap"
              title="Ações de Planilha e Base de Dados"
            >
              <FileSpreadsheet size={15} className="text-emerald-600 dark:text-emerald-400" />
              <span>Planilha</span>
              <ChevronDown size={13} className={`opacity-70 transition-transform ${isPlanilhaMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {isPlanilhaMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsPlanilhaMenuOpen(false)}
                />
                <div className="absolute right-0 mt-1.5 w-52 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl z-50 py-1.5 animate-scale-in">
                  <div className="px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-700/60 mb-1">
                    Ações de Planilha
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsPlanilhaMenuOpen(false);
                      setSenhaModalConfig({
                        isOpen: true,
                        acaoNome: 'Importar Planilha Excel',
                        descricao: 'Informe a senha de autorização do módulo para importar dados de planilha.',
                        onSuccess: () => {
                          if (onOpenImportarModal) onOpenImportarModal();
                        }
                      });
                    }}
                    className="w-full px-3 py-2 text-left text-xs font-bold flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 transition cursor-pointer"
                  >
                    <UploadCloud size={15} className="text-cyan-600 dark:text-cyan-400" />
                    <span>Importar Planilha</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsPlanilhaMenuOpen(false);
                      setSenhaModalConfig({
                        isOpen: true,
                        acaoNome: 'Exportar Base de Dados',
                        descricao: 'Informe a senha de autorização do módulo para exportar a base de dados de goteiras para Excel.',
                        onSuccess: () => {
                          handleExportExcel();
                        }
                      });
                    }}
                    className="w-full px-3 py-2 text-left text-xs font-bold flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 transition cursor-pointer"
                  >
                    <Download size={15} className="text-emerald-600 dark:text-emerald-400" />
                    <span>Exportar Base de Dados</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 4. TABELA PRINCIPAL TBLGOTEIRAS - Cabeçalho Fixo e Scroll Interno Isolado na Área de Registros */}
      <div className="bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-none overflow-hidden shadow-xs">
        {/* Visualização Desktop: Tabela Nativamente Estruturada em Modo Tabela (Excel Grid) */}
        <div className="hidden md:block">
          <div className="overflow-x-auto">
            {/* Cabeçalho Fixo Superior (Isolado do Scroll Vertical) */}
            <table className="min-w-[1500px] w-full border-separate border-spacing-0 text-left text-xs bg-slate-200 dark:bg-slate-800 table-fixed">
              <thead className="select-none text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
                <tr>
                  <th className="p-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[44px]">
                    <input
                      type="checkbox"
                      checked={paginatedRecords.length > 0 && paginatedRecords.every(r => selectedIds.has(r.id))}
                      onChange={handleSelectAllCurrentPage}
                      className="w-4 h-4 rounded text-cyan-600 focus:ring-cyan-500 border-slate-300 dark:border-slate-700 cursor-pointer"
                      title="Selecionar todos os registros da página"
                      aria-label="Selecionar todos da página"
                    />
                  </th>
                  <th
                    onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
                    className="p-2.5 text-center cursor-pointer hover:text-cyan-600 transition select-none group border-b-2 border-r border-slate-300 dark:border-slate-600 w-[76px]"
                    title="Clique para alternar ordenação por ID"
                  >
                    <span className="inline-flex items-center justify-center gap-1 font-bold">
                      <span>ID</span>
                      {sortOrder === 'desc' ? (
                        <ArrowDown size={13} className="text-cyan-600 dark:text-cyan-400 group-hover:translate-y-0.5 transition-transform" />
                      ) : (
                        <ArrowUp size={13} className="text-cyan-600 dark:text-cyan-400 group-hover:-translate-y-0.5 transition-transform" />
                      )}
                    </span>
                  </th>
                  <th className="p-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[180px] leading-tight">Local / Rua</th>
                  <th className="p-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[100px] leading-tight">Nº da Terça</th>
                  <th className="p-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[150px] leading-tight">Posição</th>
                  <th className="p-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[120px] leading-tight">Status</th>
                  <th className="p-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[100px] leading-tight">Prioridade</th>
                  <th className="p-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[140px] leading-tight">Verificação Técnica</th>
                  <th className="p-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[120px] leading-tight">Manutenção</th>
                  <th className="p-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[130px] leading-tight">Registrado por</th>
                  <th className="p-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[140px] leading-tight">Técnicos</th>
                  <th className="p-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 leading-tight">Observações</th>
                  <th className="p-2.5 text-center border-b-2 border-slate-300 dark:border-slate-600 w-[110px] leading-tight">Ações</th>
                </tr>
              </thead>
            </table>

            {/* Área de Dados com Rolagem Vertical Estritamente Confinada ao Corpo (Sem Ultrapassar o Cabeçalho) */}
            <div
              className="max-h-[480px] overflow-y-auto [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.4)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-track]:bg-slate-100/50 dark:[&::-webkit-scrollbar-track]:bg-slate-900/50 [&::-webkit-scrollbar-thumb]:bg-slate-400/50 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400/80 [&::-webkit-scrollbar-thumb]:rounded-full"
              style={{ overscrollBehavior: 'contain' }}
            >
              <table className="min-w-[1500px] w-full border-separate border-spacing-0 text-left text-xs bg-white dark:bg-slate-900 table-fixed">
                <tbody>
                  {isLoading ? (
                    <tr>
                      <td colSpan={13} className="p-10 text-center text-slate-400">
                        <div className="w-8 h-8 rounded-full border-2 border-cyan-500 border-t-transparent animate-spin mx-auto mb-2" />
                        <span>Carregando base de goteiras...</span>
                      </td>
                    </tr>
                  ) : paginatedRecords.length === 0 ? (
                    <tr>
                      <td colSpan={13} className="p-12 text-center text-slate-400">
                        <CloudRain size={36} className="mx-auto mb-2 text-slate-300 dark:text-slate-700" />
                        <p className="font-bold text-sm text-slate-600 dark:text-slate-300">Nenhuma goteira encontrada</p>
                        <p className="text-xs text-slate-400 mt-1">
                          {records.length === 0
                            ? 'Você pode importar sua planilha existente ou cadastrar um novo registro.'
                            : 'Nenhum registro coincide com os filtros aplicados.'}
                        </p>
                        {records.length === 0 && (
                          <div className="mt-4 flex items-center justify-center gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                setSenhaModalConfig({
                                  isOpen: true,
                                  acaoNome: 'Importar Planilha Excel',
                                  descricao: 'Informe a senha de autorização do módulo para importar dados da planilha.',
                                  onSuccess: () => {
                                    if (onOpenImportarModal) onOpenImportarModal();
                                  }
                                });
                              }}
                              className="px-4 py-2 bg-cyan-600 text-white rounded-xl font-bold text-xs hover:bg-cyan-700 transition cursor-pointer"
                            >
                              Importar Planilha (.xlsx)
                            </button>
                            <button
                              type="button"
                              onClick={onOpenNovoModal}
                              className="px-4 py-2 bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-xl font-bold text-xs hover:bg-slate-300 transition cursor-pointer"
                            >
                              + Cadastrar Manualmente
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ) : (
                    paginatedRecords.map((r) => {
                      return (
                        <tr
                          key={r.id}
                          onClick={() => setDetailRecord(r)}
                          className="text-xs border-b border-slate-300 dark:border-slate-700 odd:bg-white even:bg-slate-50/70 dark:odd:bg-slate-900 dark:even:bg-slate-850/50 hover:bg-cyan-50/50 dark:hover:bg-cyan-950/30 transition-colors select-none cursor-pointer"
                        >
                          {/* Checkbox de Seleção */}
                          <td
                            className="p-2 text-center border-b border-r border-slate-300 dark:border-slate-700 w-[44px]"
                            onClick={e => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={selectedIds.has(r.id)}
                              onChange={() => handleToggleSelect(r.id)}
                              className="w-4 h-4 rounded text-cyan-600 focus:ring-cyan-500 border-slate-300 dark:border-slate-700 cursor-pointer"
                              title={`Selecionar goteira #${formatGoteiraId(r.id)}`}
                              aria-label={`Selecionar goteira #${formatGoteiraId(r.id)}`}
                            />
                          </td>

                          {/* ID */}
                          <td className="p-2 text-center font-mono font-black text-cyan-700 dark:text-cyan-400 whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700 w-[76px]">
                            {formatGoteiraId(r.id)}
                          </td>

                          {/* Local / Rua */}
                          <td className="p-2 font-bold text-slate-900 dark:text-white break-words border-b border-r border-slate-300 dark:border-slate-700 w-[180px]">
                            <div className="flex items-start gap-1">
                              <MapPin size={12} className="text-cyan-500 shrink-0 mt-0.5" />
                              <span className="leading-snug">{r.localRua}</span>
                            </div>
                          </td>

                          {/* Nº Terça */}
                          <td className="p-2 font-semibold text-slate-700 dark:text-slate-300 text-center whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700 w-[100px]">
                            {r.numeroTerca || '-'}
                          </td>

                          {/* Quadrado / Posição */}
                          <td className="p-2 text-slate-600 dark:text-slate-400 break-words leading-snug border-b border-r border-slate-300 dark:border-slate-700 w-[150px]">
                            {r.quadradoPosicao || '-'}
                          </td>

                          {/* Status Informativo (Não Clicável na Linha) */}
                          <td className="p-2 text-center whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700 w-[120px]">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold ${r.status === 'Concluído'
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                                  : r.status === 'Em Andamento'
                                    ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-300 dark:border-blue-800'
                                    : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                                }`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${r.status === 'Concluído' ? 'bg-emerald-500' : r.status === 'Em Andamento' ? 'bg-blue-500' : 'bg-amber-500'
                                }`}></span>
                              <span>{r.status}</span>
                            </span>
                          </td>

                          {/* Prioridade */}
                          <td className="p-2 text-center whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700 w-[100px]">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${r.prioridade === 'Urgente'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                : r.prioridade === 'Alta'
                                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                                  : r.prioridade === 'Média'
                                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                              }`}>
                              {r.prioridade}
                            </span>
                          </td>

                          {/* Data Verificação */}
                          <td className="p-2 text-center font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700 w-[140px]">
                            {formatarDataBR(r.dataVerificacao)}
                          </td>

                          {/* Data Manutenção */}
                          <td className="p-2 text-center font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700 w-[120px]">
                            {r.dataManutencao ? (
                              <span className="text-emerald-600 dark:text-emerald-400 font-bold">{formatarDataBR(r.dataManutencao)}</span>
                            ) : (
                              <span className="text-slate-400 italic">Pendente</span>
                            )}
                          </td>

                          {/* Registrado Por */}
                          <td className="p-2 text-center whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700 w-[130px]">
                            <div className="flex items-center justify-center gap-1.5 text-slate-700 dark:text-slate-300 font-medium text-[11px]">
                              <User size={12} className="text-cyan-500 shrink-0" />
                              <span className="truncate max-w-[110px]" title={r.criadoPor || 'Sistema'}>
                                {r.criadoPor || 'Sistema'}
                              </span>
                            </div>
                          </td>

                          {/* Técnicos */}
                          <td className="p-2 text-slate-700 dark:text-slate-300 break-words leading-snug border-b border-r border-slate-300 dark:border-slate-700 text-center w-[140px]">
                            {(r.tecnicos && r.tecnicos.length > 0) ? r.tecnicos.join(', ') : <span className="text-slate-400 italic">Não informado</span>}
                          </td>

                          {/* Observações */}
                          <td className="p-2 text-slate-600 dark:text-slate-400 text-[11px] break-words text-center border-b border-r border-slate-300 dark:border-slate-700">
                            {r.observacoes || <span className="text-slate-400 italic">-</span>}
                          </td>

                          {/* Coluna Oficial de Ações Padronizada (Ação Principal: Ver detalhes) */}
                          <td className="p-2 text-center whitespace-nowrap border-b border-slate-300 dark:border-slate-700 w-[125px]" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => setDetailRecord(r)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-cyan-800 dark:text-cyan-300 bg-cyan-50 hover:bg-cyan-100 dark:bg-cyan-950/60 dark:hover:bg-cyan-900/80 border border-cyan-200 dark:border-cyan-800 rounded-lg transition-colors cursor-pointer"
                              title="Ver detalhes completos do registro"
                            >
                              <Eye size={13} className="text-cyan-600 dark:text-cyan-400" />
                              <span>Ver detalhes</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Visualização Mobile: Cards Compactos de Leitura Segura com Scroll Interno */}
        <div
          className="block md:hidden divide-y divide-slate-200 dark:divide-slate-800 max-h-[520px] overflow-y-auto [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.3)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-400/30 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400/60 [&::-webkit-scrollbar-thumb]:rounded-full"
          style={{ overscrollBehavior: 'contain' }}
        >
          {paginatedRecords.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              <CloudRain size={32} className="mx-auto mb-2 text-slate-300 dark:text-slate-700" />
              <p className="text-xs font-semibold">Nenhuma goteira encontrada nos filtros.</p>
            </div>
          ) : (
            paginatedRecords.map((r) => (
              <div key={r.id} className="p-3.5 space-y-2 bg-white dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(r.id)}
                      onChange={() => handleToggleSelect(r.id)}
                      className="w-4 h-4 rounded text-cyan-600 focus:ring-cyan-500 border-slate-300 dark:border-slate-700 cursor-pointer"
                      aria-label={`Selecionar goteira ${formatGoteiraId(r.id)}`}
                    />
                    <span className="font-mono font-black text-xs text-cyan-600 dark:text-cyan-400">
                      {formatGoteiraId(r.id)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.status === 'Concluído'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : r.status === 'Em Andamento'
                            ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                            : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                    >
                      {r.status}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${r.prioridade === 'Urgente'
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        : r.prioridade === 'Alta'
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}>
                      {r.prioridade}
                    </span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-1 font-bold text-slate-900 dark:text-white text-xs">
                    <MapPin size={13} className="text-cyan-500" />
                    <span>{r.localRua}</span>
                    {r.numeroTerca && <span className="text-slate-400">· Terça {r.numeroTerca}</span>}
                  </div>
                  {r.quadradoPosicao && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Posição: {r.quadradoPosicao}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 dark:bg-slate-850 p-2 rounded-xl">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Verificação:</span>
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                      {formatarDataBR(r.dataVerificacao)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Manutenção:</span>
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                      {r.dataManutencao ? formatarDataBR(r.dataManutencao) : 'Pendente'}
                    </span>
                  </div>
                </div>

                {r.observacoes && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 italic bg-slate-50 dark:bg-slate-850/50 p-2 rounded-xl">
                    "{r.observacoes}"
                  </p>
                )}

                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                  <span className="flex items-center gap-1">
                    <User size={12} className="text-cyan-500" />
                    <span>Registrado por: <strong className="text-slate-600 dark:text-slate-300">{r.criadoPor || 'Sistema'}</strong></span>
                  </span>
                  {r.tecnicos && r.tecnicos.length > 0 && (
                    <span className="truncate max-w-[120px]">Técnicos: {r.tecnicos.join(', ')}</span>
                  )}
                </div>

                {/* Ações Mobile Padronizadas (Ação Principal: Ver detalhes) */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setDetailRecord(r)}
                    className="w-full py-2 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 hover:bg-cyan-100 text-cyan-800 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Eye size={13} className="text-cyan-600 dark:text-cyan-400" />
                    <span>Ver detalhes</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Rodapé com Paginação Padrão Obrigatória */}
        <div className="p-3.5 sm:p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-slate-500 dark:text-slate-400">
          <div>
            {filteredRecords.length > 0 ? (
              <span>
                Mostrando <strong className="text-slate-700 dark:text-slate-200">{((currentPage - 1) * itemsPerPage) + 1}–{Math.min(currentPage * itemsPerPage, filteredRecords.length)}</strong> de{' '}
                <strong className="text-slate-700 dark:text-slate-200">{filteredRecords.length}</strong> registros
              </span>
            ) : (
              <span>Nenhum registro encontrado</span>
            )}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] mr-1">
                Página <strong className="text-slate-700 dark:text-slate-200">{currentPage}</strong> de{' '}
                <strong className="text-slate-700 dark:text-slate-200">{totalPages}</strong>
              </span>
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
                aria-label="Página anterior"
              >
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
                aria-label="Próxima página"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 5. BARRA DE AÇÕES NO RODAPÉ (BARRA FLUTUANTE ACIONADA PELOS CHECKBOXES - DESKTOP E MOBILE) */}
      {selectedIds.size > 0 && (
        <div className="flex fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[96%] max-w-4xl bg-slate-900/95 dark:bg-slate-950/95 text-white backdrop-blur-xl border border-cyan-500/40 rounded-2xl p-3 sm:p-4 shadow-2xl shadow-cyan-950/50 flex-wrap items-center justify-between gap-3 animate-in slide-in-from-bottom-5 duration-300">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-black text-xs border border-cyan-500/30 shrink-0">
              {selectedIds.size}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs sm:text-sm font-bold text-white block">
                  {selectedIds.size === 1
                    ? `1 goteira selecionada (${Array.from(selectedIds)[0]})`
                    : `${selectedIds.size} goteiras selecionadas`}
                </span>
                {selectedIds.size < filteredRecords.length && (
                  <button
                    type="button"
                    onClick={handleSelectAllFiltered}
                    className="text-[11px] font-bold text-cyan-300 hover:text-cyan-200 underline cursor-pointer"
                  >
                    (Selecionar todas as {filteredRecords.length})
                  </button>
                )}
              </div>
              <span className="text-[10px] text-cyan-300/80">
                Ações em lote para os registros selecionados
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Fechamento em Massa Oficial com Data, Técnicos e Observações (Item D) */}
            <button
              type="button"
              onClick={() => setIsFechamentoMassaModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-600 hover:to-emerald-700 text-white font-black text-xs flex items-center gap-1.5 transition shadow-lg shadow-emerald-950/40 cursor-pointer active:scale-95 border border-emerald-400/40"
              title="Fechar goteiras selecionadas em massa informando data, técnicos e observações"
            >
              <CheckCircle2 size={15} />
              <span>Fechar Selecionadas ({selectedIds.size})</span>
            </button>
            {/* Botão Editar: ativo apenas quando 1 registro está selecionado */}
            {selectedIds.size === 1 && selectedSingleRecord && (
              <button
                type="button"
                onClick={() => {
                  setSenhaModalConfig({
                    isOpen: true,
                    acaoNome: `Editar Goteira #${selectedSingleRecord.id}`,
                    descricao: 'Informe a senha de autorização do módulo para editar os dados da goteira.',
                    onSuccess: () => {
                      onOpenEditarModal(selectedSingleRecord);
                    }
                  });
                }}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-sm cursor-pointer active:scale-95"
                title="Editar os dados da goteira selecionada (Requer Senha)"
              >
                <Edit2 size={14} />
                <span>Editar</span>
              </button>
            )}

            {/* Marcar como Concluída(s) */}
            <button
              type="button"
              onClick={() => {
                setSenhaModalConfig({
                  isOpen: true,
                  acaoNome: `Concluir ${selectedIds.size} goteira(s)`,
                  descricao: `Informe a senha de autorização do módulo para marcar ${selectedIds.size} goteira(s) como Concluída(s).`,
                  onSuccess: async () => {
                    await handleBatchConcluir();
                    notify.success(`${selectedIds.size} goteira(s) marcada(s) como Concluída(s)!`);
                  }
                });
              }}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-sm cursor-pointer active:scale-95"
              title="Marcar goteira(s) como Concluído (Requer Senha)"
            >
              <CheckCircle2 size={14} />
              <span>Concluir</span>
            </button>

            {/* Reabrir como Pendente(s) */}
            <button
              type="button"
              onClick={() => {
                setSenhaModalConfig({
                  isOpen: true,
                  acaoNome: `Reabrir ${selectedIds.size} goteira(s)`,
                  descricao: `Informe a senha de autorização do módulo para reabrir ${selectedIds.size} goteira(s) como Pendente(s).`,
                  onSuccess: async () => {
                    await handleBatchReabrir();
                    notify.success(`${selectedIds.size} goteira(s) reaberta(s) como Pendente(s)!`);
                  }
                });
              }}
              className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-sm cursor-pointer active:scale-95"
              title="Reabrir goteira(s) como Pendente (Requer Senha)"
            >
              <Clock size={14} />
              <span>Reabrir Pendente</span>
            </button>

            {/* Excluir */}
            <button
              type="button"
              onClick={() => {
                setSenhaModalConfig({
                  isOpen: true,
                  acaoNome: `Excluir ${selectedIds.size} goteira(s)`,
                  descricao: `Informe a senha de autorização do módulo para excluir definitivamente ${selectedIds.size} goteira(s).`,
                  onSuccess: async () => {
                    await handleBatchDeleteAction();
                  }
                });
              }}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-sm cursor-pointer active:scale-95"
              title="Excluir goteira(s) selecionada(s) (Requer Senha)"
            >
              <Trash2 size={14} />
              <span>Excluir</span>
            </button>

            {/* Desmarcar / Fechar */}
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
              title="Desmarcar seleção"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL DE AUTORIZAÇÃO POR SENHA MESTRE */}
      {/* ========================================================================= */}
      <GoteirasSenhaModal
        isOpen={senhaModalConfig.isOpen}
        onClose={() => setSenhaModalConfig(prev => ({ ...prev, isOpen: false }))}
        onSuccess={senhaModalConfig.onSuccess}
        acaoNome={senhaModalConfig.acaoNome}
        descricao={senhaModalConfig.descricao}
        onLogTentativa={(sucesso, acaoNome) => {
          if (onRegistrarLog) {
            onRegistrarLog(
              'SEGURANCA',
              `${sucesso ? 'Acesso autorizado com senha mestre' : 'Tentativa de senha INCORRETA'}: ${acaoNome}`,
              undefined,
              { sucesso, modulo: 'Registro de Goteiras' }
            );
          }
        }}
      />

      {/* ========================================================================= */}
      {/* MODAL DE RELATÓRIO EXECUTIVO (PDF / EXCEL - Item 5 e 9) */}
      {/* ========================================================================= */}
      <GoteirasRelatorioModal
        isOpen={isRelatorioModalOpen}
        onClose={() => setIsRelatorioModalOpen(false)}
        records={filteredRecords}
        activeFilterSummary={activeFilterSummary}
      />

      {/* ========================================================================= */}
      {/* MODAL PADRÃO DE DETALHES DO REGISTRO (Item 4) */}
      {/* ========================================================================= */}
      {detailRecord && (
        <StandardDetailModal
          isOpen={Boolean(detailRecord)}
          onClose={() => setDetailRecord(null)}
          title={`Goteira #${formatGoteiraId(detailRecord.id)}`}
          subtitle={`${detailRecord.localRua || 'Local não informado'} · Terça ${detailRecord.numeroTerca || '—'}`}
          badge={
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${detailRecord.status === 'Concluído'
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : detailRecord.status === 'Em Andamento'
                    ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                }`}
            >
              {detailRecord.status}
            </span>
          }
          onEdit={() => {
            const rec = detailRecord;
            setSenhaModalConfig({
              isOpen: true,
              acaoNome: `Editar Goteira #${rec.id}`,
              descricao: `Informe a senha de autorização do módulo para editar os dados da goteira #${rec.id}.`,
              onSuccess: () => {
                setDetailRecord(null);
                onOpenEditarModal(rec);
              }
            });
          }}
          onDelete={() => {
            const rec = detailRecord;
            setDetailRecord(null);
            setRecordToDelete(rec);
          }}
          editLabel="Editar Dados"
          deleteLabel="Excluir Registro"
          customActions={
            <button
              type="button"
              onClick={() => {
                const rec = detailRecord;
                const proximoStatus: GoteiraStatus = rec.status === 'Concluído' ? 'Pendente' : 'Concluído';
                setSenhaModalConfig({
                  isOpen: true,
                  acaoNome: `Alterar Status para "${proximoStatus}" (Goteira #${rec.id})`,
                  descricao: `Informe a senha de autorização do módulo para alterar o status da goteira #${rec.id} para "${proximoStatus}".`,
                  onSuccess: async () => {
                    await onToggleStatus(rec, proximoStatus);
                    setDetailRecord(prev => prev ? { ...prev, status: proximoStatus } : null);
                  }
                });
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition cursor-pointer"
            >
              Alternar Status ({detailRecord.status === 'Concluído' ? 'Reabrir' : 'Concluir'})
            </button>
          }
        >
          <div className="space-y-4 text-xs">
            {/* Informações Principais */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div>
                <span className="text-slate-400 block text-[11px]">Local / Rua:</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">{detailRecord.localRua || '—'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Nº Terça:</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">{detailRecord.numeroTerca || '—'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Quadrado / Posição:</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">{detailRecord.quadradoPosicao || '—'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Prioridade:</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">{detailRecord.prioridade}</span>
              </div>
            </div>

            {/* Datas e Auditoria */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div>
                <span className="text-slate-400 block text-[11px]">Data de Verificação:</span>
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                  {formatarDataBR(detailRecord.dataVerificacao)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Data de Manutenção:</span>
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                  {detailRecord.dataManutencao ? formatarDataBR(detailRecord.dataManutencao) : 'Pendente'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Registrado por:</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {detailRecord.criadoPor || 'Sistema'}
                </span>
              </div>
            </div>

            {/* Técnicos e Observações */}
            {detailRecord.tecnicos && detailRecord.tecnicos.length > 0 && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <span className="text-slate-400 block text-[11px] mb-1">Técnicos Responsáveis:</span>
                <div className="flex flex-wrap gap-1.5">
                  {detailRecord.tecnicos.map((tec, idx) => (
                    <span key={idx} className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-300">
                      {tec}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {detailRecord.observacoes && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <span className="text-slate-400 block text-[11px] mb-0.5">Observações Operacionais:</span>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed italic">
                  "{detailRecord.observacoes}"
                </p>
              </div>
            )}
          </div>
        </StandardDetailModal>
      )}

      {/* ========================================================================= */}
      {/* MODAL DE SEGURANÇA PARA EXCLUSÃO (Item 4) */}
      {/* ========================================================================= */}
      {recordToDelete && (
        <ConfirmDeleteModal
          isOpen={Boolean(recordToDelete)}
          onClose={() => setRecordToDelete(null)}
          title={`Confirmar Exclusão da Goteira #${formatGoteiraId(recordToDelete.id)}`}
          itemDescription={`Goteira #${formatGoteiraId(recordToDelete.id)} — Local: ${recordToDelete.localRua || '—'}, Terça: ${recordToDelete.numeroTerca || '—'}`}
          impactWarning="Ao excluir esta goteira, os registros de ocorrência, histórico de inspeção e apontamentos associados serão removidos permanentemente."
          onConfirm={async (motivo) => {
            const id = recordToDelete.id;
            setRecordToDelete(null);
            await onDeleteRecord(id);
            if (onRegistrarLog) {
              await onRegistrarLog(
                'EXCLUSAO',
                `Goteira #${formatGoteiraId(id)} excluída definitivamente com confirmação textual`,
                id,
                { motivo: motivo || 'Sem motivo declarado', modulo: 'Controle de Goteiras' }
              );
            }
          }}
        />
      )}

      {/* ========================================================================= */}
      {/* MODAL DE FECHAMENTO EM MASSA (Item D) */}
      {/* ========================================================================= */}
      <GoteirasFechamentoEmMassaModal
        isOpen={isFechamentoMassaModalOpen}
        onClose={() => setIsFechamentoMassaModalOpen(false)}
        selectedRecords={selectedRecordsForBatch}
        tecnicosSugeridos={tecnicosSugeridos}
        onConfirm={handleConfirmBatchClose}
      />

    </div>
  );
};

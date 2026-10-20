import React, { useState, useMemo, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { OvertimeRecord, Collaborator, DOCUMENT_CODE, isRhUser } from '../types';
import { calculateMinutes, formatMinutesToHHMM, sanitizeOvertimeRecord } from '../mockData';
import { HeBatchActionsBar } from '../components/HeBatchActionsBar';
import { HeLancamentoModal } from '../components/HeLancamentoModal';
import { useNotify } from '../../../context/NotificationContext';
import { useAuth } from '../../../context/AuthContext';
import { hasPermission } from '../../../rbac';
import { 
  Plus, 
  Search, 
  Trash2, 
  Edit3, 
  Download, 
  FileSpreadsheet,
  CheckCheck, 
  Calendar, 
  Clock, 
  AlertTriangle,
  AlertCircle,
  Lock,
  ShieldCheck,
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle
} from 'lucide-react';

interface HeRegistroTabProps {
  records: OvertimeRecord[];
  collaborators: Collaborator[];
  onAddRecord: (record: Omit<OvertimeRecord, 'id'>) => void;
  onBatchAddRecords?: (records: Omit<OvertimeRecord, 'id'>[]) => Promise<void> | void;
  onUpdateRecord: (record: OvertimeRecord) => void;
  onDeleteRecord: (id: string) => void;
  onToggleValidate: (id: string) => void;
  onBatchValidate: (ids: string[], validate: boolean) => void;
  onBatchDelete?: (ids: string[]) => void;
  onBatchDateChange?: (ids: string[], newDate: string) => void;
  onOpenCreateModal?: () => void;
  showToast?: (message: string) => void;
}

export const HeRegistroTab: React.FC<HeRegistroTabProps> = ({
  records,
  collaborators,
  onAddRecord,
  onBatchAddRecords,
  onUpdateRecord,
  onDeleteRecord,
  onToggleValidate,
  onBatchValidate,
  onBatchDelete,
  onBatchDateChange,
  onOpenCreateModal,
  showToast,
}) => {
  const { user } = useAuth();
  // Permissões Granulares RBAC
  const canCreate = hasPermission(user, 'horas_extras', 'create');
  const canEdit = hasPermission(user, 'horas_extras', 'edit');
  const canDelete = hasPermission(user, 'horas_extras', 'delete');
  const canValidateRh = hasPermission(user, 'horas_extras', 'validate') || isRhUser(user);
  const { notify } = useNotify();

  const safeShowToast = (msg: string, type: 'success' | 'info' | 'warning' | 'error' = 'success') => {
    if (showToast) {
      showToast(msg);
    } else {
      notify[type]({ title: 'Horas Extras', message: msg });
    }
  };

  const [searchTerm, setSearchTerm] = useState('');
  
  // Status Filter: Padrão 'pending' com prioridade visual nas pendências
  const [statusFilter, setStatusFilter] = useState<'pending' | 'validated' | 'all'>('pending');
  const [selectedColabFilter, setSelectedColabFilter] = useState<string>('all');
  
  // Ordenação por Data: Padrão 'asc' (Mais antigo -> Mais recente) para pendentes (CA-06 e Item 12)
  const [dateSortOrder, setDateSortOrder] = useState<'desc' | 'asc'>('asc');

  // Paginação com 20 registros por página
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 20;

  // Modal de Edição de Registro
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<OvertimeRecord | null>(null);

  // Modais de Lote
  const [isBatchDateModalOpen, setIsBatchDateModalOpen] = useState(false);
  const [batchNewDate, setBatchNewDate] = useState(new Date().toISOString().split('T')[0]);
  const [isBatchDeleteModalOpen, setIsBatchDeleteModalOpen] = useState(false);

  // Multi-seleção para ações em lote
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Menu de Ações aberto por ID de registro
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);

  // Abrir Modal de Edição
  const openEditModal = (rec: OvertimeRecord) => {
    if (!canEdit) {
      safeShowToast('Seu perfil possui permissão apenas de visualização. Edição não autorizada.', 'warning');
      return;
    }
    setEditingRecord(rec);
    setIsModalOpen(true);
  };

  // Sanitiza records recebidos garantindo formato HH:mm e cálculo exato de Total HE baseado em horaInicio e horaFim
  const safeRecords = useMemo(() => {
    return records.map(sanitizeOvertimeRecord);
  }, [records]);

  // Contagens para os badges de status
  const pendingCount = useMemo(() => safeRecords.filter(r => !r.validadoRh).length, [safeRecords]);
  const validatedCount = useMemo(() => safeRecords.filter(r => r.validadoRh).length, [safeRecords]);

  // Filtragem e ordenação dos registros (CA-06 / Itens 11 e 12)
  const filteredRecords = useMemo(() => {
    const list = safeRecords.filter(r => {
      const matchSearch = 
        r.colaborador.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.justificativa.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.data.includes(searchTerm);

      const matchStatus = 
        statusFilter === 'all' ? true :
        statusFilter === 'pending' ? !r.validadoRh :
        r.validadoRh;

      const matchColab = 
        selectedColabFilter === 'all' ? true :
        r.colaborador === selectedColabFilter;

      return matchSearch && matchStatus && matchColab;
    });

    return list.sort((a, b) => {
      // Se statusFilter for 'all' (Todos), pendentes vêm OBRIGATORIAMENTE no topo
      if (statusFilter === 'all') {
        const aPending = !a.validadoRh ? 1 : 0;
        const bPending = !b.validadoRh ? 1 : 0;
        if (aPending !== bPending) {
          return bPending - aPending; // pendente (1) antes de validado (0)
        }
      }

      // Ordenação por Data (Mais antigo primeiro por padrão nos pendentes, ou conforme alternado)
      const dateA = a.data;
      const dateB = b.data;
      if (dateA !== dateB) {
        return dateSortOrder === 'desc' 
          ? dateB.localeCompare(dateA) 
          : dateA.localeCompare(dateB);
      }
      return 0;
    });
  }, [safeRecords, searchTerm, statusFilter, selectedColabFilter, dateSortOrder]);

  // Paginação: 20 registros por página
  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredRecords.slice(start, start + PAGE_SIZE);
  }, [filteredRecords, currentPage]);

  // Resetar para primeira página ao alterar filtros
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, selectedColabFilter, dateSortOrder]);

  // Alternar ordenação por data
  const toggleDateSort = () => {
    setDateSortOrder(prev => prev === 'desc' ? 'asc' : 'desc');
  };

  // Total de horas extras calculadas estritamente com base em horaInicio e horaFim
  const totalFilteredMinutes = useMemo(() => {
    return filteredRecords.reduce((acc, r) => {
      const m = (typeof r.totalHeMinutos === 'number' && r.totalHeMinutos > 0)
        ? r.totalHeMinutos 
        : calculateMinutes(r.horaInicio, r.horaFim);
      return acc + m;
    }, 0);
  }, [filteredRecords]);

  const totalFilteredFormatted = useMemo(() => {
    return formatMinutesToHHMM(totalFilteredMinutes);
  }, [totalFilteredMinutes]);

  // Toggle Seleção Unitária
  const toggleSelectOne = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  // Toggle Selecionar Todos Visíveis na Página Atual (Apenas pendentes/não validados)
  const toggleSelectAll = () => {
    const selectablePageIds = paginatedRecords.filter(r => !r.validadoRh).map(r => r.id);
    if (selectablePageIds.length === 0) return;
    const allSelected = selectablePageIds.every(id => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds(prev => prev.filter(id => !selectablePageIds.includes(id)));
    } else {
      setSelectedIds(prev => Array.from(new Set([...prev, ...selectablePageIds])));
    }
  };

  // Selecionar Todos os Filtrados
  const handleSelectAllFiltered = () => {
    const allFilteredIds = filteredRecords.map(r => r.id);
    setSelectedIds(allFilteredIds);
    safeShowToast(`${allFilteredIds.length} registros selecionados!`);
  };

  // Limpar Seleção
  const handleClearSelection = () => {
    setSelectedIds([]);
  };

  // Confirmar Mudança de Data em Lote
  const handleConfirmBatchDateChange = async () => {
    if (onBatchDateChange && selectedIds.length > 0) {
      await onBatchDateChange(selectedIds, batchNewDate);
      setIsBatchDateModalOpen(false);
      setSelectedIds([]);
    }
  };

  // Confirmar Exclusão em Lote
  const handleConfirmBatchDelete = async () => {
    if (onBatchDelete && selectedIds.length > 0) {
      await onBatchDelete(selectedIds);
      setIsBatchDeleteModalOpen(false);
      setSelectedIds([]);
    }
  };

  // Exportação Excel (.XLSX)
  const handleExportExcel = (recordsToExport?: OvertimeRecord[]) => {
    try {
      const list = recordsToExport || filteredRecords;
      if (list.length === 0) {
        safeShowToast('Nenhum registro para exportar com os filtros atuais.', 'warning');
        return;
      }

      const rows = list.map(r => ({
        'Data': r.data.includes('-') ? r.data.split('-').reverse().join('/') : r.data,
        'Colaborador': r.colaborador,
        'Hora Início': r.horaInicio,
        'Hora Fim': r.horaFim,
        'Duração (Horas)': r.totalHeFormatado,
        'Minutos': r.totalHeMinutos,
        'Justificativa / Motivo': r.justificativa,
        'Assinatura': r.assinatura || r.colaborador,
        'Status Validação RH': r.validadoRh ? 'VALIDADO' : 'PENDENTE',
        'Data Validação': r.dataValidacao ? r.dataValidacao.split('-').reverse().join('/') : '',
        'Validado Por': r.validadoPor || '',
        'ID Registro': r.id
      }));

      const ws = XLSX.utils.json_to_sheet(rows);
      ws['!cols'] = [
        { wch: 14 },
        { wch: 28 },
        { wch: 14 },
        { wch: 14 },
        { wch: 16 },
        { wch: 12 },
        { wch: 40 },
        { wch: 26 },
        { wch: 20 },
        { wch: 16 },
        { wch: 24 }
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Horas Extras');
      const filename = `horas_extras_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(wb, filename);

      notify.success({
        title: 'Exportação Concluída',
        message: `${list.length} registro(s) exportado(s) para Excel (.xlsx)!`
      });
    } catch (err: any) {
      console.error('Erro ao exportar XLSX:', err);
      notify.error({
        title: 'Erro na Exportação',
        message: 'Falha ao gerar o arquivo Excel.'
      });
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Barra de Busca e Filtros */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col lg:flex-row items-center justify-between gap-4">
        
        {/* Left Side: Search & Filters */}
        <div className="flex items-center gap-3 w-full lg:w-auto flex-wrap">
          {/* Caixa de Busca */}
          <div className="relative w-full sm:w-60">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar colaborador, motivo, data..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-indigo-600"
            />
          </div>

          {/* Filtro de Validação (1 clique: Pendentes | Validados | Todos) */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setStatusFilter('pending');
                setDateSortOrder('asc'); // Mais antigo -> Mais recente
              }}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                statusFilter === 'pending'
                  ? 'bg-amber-500 text-white shadow-xs font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <span>Pendentes</span>
              {pendingCount > 0 && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  statusFilter === 'pending' ? 'bg-white/25 text-white' : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400'
                }`}>
                  {pendingCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('validated');
                setDateSortOrder('desc'); // Mais recente primeiro
              }}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                statusFilter === 'validated'
                  ? 'bg-emerald-600 text-white shadow-xs font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <span>Validados</span>
              {validatedCount > 0 && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  statusFilter === 'validated' ? 'bg-white/25 text-white' : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                }`}>
                  {validatedCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
              }}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <span>Todos</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                statusFilter === 'all' ? 'bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
              }`}>
                {safeRecords.length}
              </span>
            </button>
          </div>

          {/* Filtro de Colaboradores: Somente Nome (Item 10) */}
          <select
            value={selectedColabFilter}
            onChange={(e) => setSelectedColabFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-indigo-600 cursor-pointer font-medium max-w-[200px] truncate"
          >
            <option value="all">Colaborador: Todos</option>
            {collaborators.map(c => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>
        </div>

        {/* Right Side: Ações em Lote */}
        <div className="flex items-center gap-2 w-full lg:w-auto justify-end flex-wrap">
          {/* Botão de Validação Rápida em Lote */}
          {selectedIds.length > 0 && (
            canValidateRh ? (
              <button
                type="button"
                onClick={() => onBatchValidate(selectedIds, true)}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Aprovar e validar lançamentos selecionados pelo RH"
              >
                <CheckCheck size={15} />
                <span>Validar Seleção ({selectedIds.length})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => safeShowToast('Apenas o setor de Recursos Humanos (RH) tem permissão para validar horas extras.')}
                className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 cursor-not-allowed opacity-75"
                title="Validação exclusiva do perfil RH"
              >
                <Lock size={14} />
                <span>Validar Seleção ({selectedIds.length})</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Main Table: Grade Completa com Divisórias, Cabeçalho Fixo Centralizado e Rolagem Interna */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto max-h-[490px] overflow-y-auto overscroll-contain scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700">
          <table className="w-full text-left text-xs border-collapse table-fixed min-w-[940px]">
            <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-950 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800 shadow-xs">
              <tr className="text-slate-700 dark:text-slate-300 font-black uppercase text-[10px] tracking-wider divide-x divide-slate-200 dark:divide-slate-800">
                <th className="py-3 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={
                      paginatedRecords.filter(r => !r.validadoRh).length > 0 &&
                      paginatedRecords.filter(r => !r.validadoRh).every(r => selectedIds.includes(r.id))
                    }
                    onChange={toggleSelectAll}
                    disabled={paginatedRecords.filter(r => !r.validadoRh).length === 0}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer border-slate-300 dark:border-slate-600 disabled:opacity-30 disabled:cursor-not-allowed"
                    title={
                      paginatedRecords.filter(r => !r.validadoRh).length === 0
                        ? 'Nenhum registro pendente para seleção nesta página'
                        : paginatedRecords.filter(r => !r.validadoRh).every(r => selectedIds.includes(r.id))
                          ? 'Desmarcar pendentes'
                          : 'Selecionar pendentes'
                    }
                  />
                </th>
                <th 
                  onClick={toggleDateSort}
                  className="py-3 px-3 w-28 text-center cursor-pointer select-none hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
                  title={`Clique para ordenar por data (${dateSortOrder === 'desc' ? 'Mais recentes primeiro' : 'Mais antigas primeiro'})`}
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span>Data</span>
                    {dateSortOrder === 'desc' ? (
                      <ArrowDown size={13} className="text-indigo-600 dark:text-indigo-400 stroke-[3]" />
                    ) : (
                      <ArrowUp size={13} className="text-indigo-600 dark:text-indigo-400 stroke-[3]" />
                    )}
                  </div>
                </th>
                <th className="py-3 px-3 w-[22%] text-center">Colaborador</th>
                <th className="py-3 px-3 w-24 text-center whitespace-nowrap">Hora Início</th>
                <th className="py-3 px-3 w-24 text-center whitespace-nowrap">Hora Fim</th>
                <th className="py-3 px-3 w-24 text-center whitespace-nowrap">Duração</th>
                <th className="py-3 px-3 w-[26%] text-center">Motivo / Justificativa</th>
                <th className="py-3 px-3 w-28 text-center">Status</th>
                <th className="py-3 px-3 w-20 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <FileSpreadsheet size={36} className="mx-auto mb-2 text-slate-400 dark:text-slate-600" />
                    <p className="font-semibold text-xs text-slate-600 dark:text-slate-400">
                      Nenhum registro de hora extra encontrado com os filtros atuais.
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 max-w-md mx-auto">
                      Utilize o botão flutuante (+) no canto inferior direito para adicionar um novo lançamento.
                    </p>
                    <div className="flex items-center justify-center gap-2.5 mt-4">
                      <button
                        type="button"
                        onClick={onOpenCreateModal}
                        className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Plus size={14} />
                        <span>Novo Lançamento</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedRecords.map((r) => {
                  const isSelected = selectedIds.includes(r.id);
                  const isDone = r.validadoRh;

                  return (
                    <tr 
                      key={r.id} 
                      onDoubleClick={() => openEditModal(r)}
                      className={`transition-colors cursor-pointer select-none divide-x divide-slate-200 dark:divide-slate-800 ${
                        isSelected 
                          ? 'bg-indigo-50/70 dark:bg-indigo-950/40' 
                          : isDone 
                            ? 'bg-slate-50/40 dark:bg-slate-900/30 text-slate-500 hover:bg-slate-100/70 dark:hover:bg-slate-800/40' 
                            : 'hover:bg-slate-50/90 dark:hover:bg-slate-800/50 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {/* Checkbox de Linha (Apenas para registros não validados) */}
                      <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                        {!isDone ? (
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectOne(r.id)}
                            className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer border-slate-300 dark:border-slate-600"
                          />
                        ) : (
                          <span className="text-slate-300 dark:text-slate-600 text-xs select-none">
                            —
                          </span>
                        )}
                      </td>

                      {/* 1. Data */}
                      <td 
                        onClick={() => toggleSelectOne(r.id)}
                        className="py-2.5 px-3 text-center font-mono font-medium whitespace-nowrap"
                      >
                        {r.data.includes('-') ? r.data.split('-').reverse().join('/') : r.data}
                      </td>

                      {/* 2. Colaborador */}
                      <td 
                        onClick={() => toggleSelectOne(r.id)}
                        className={`py-2.5 px-3 font-bold truncate ${isDone ? 'text-slate-500' : 'text-slate-900 dark:text-slate-100'}`}
                        title={r.colaborador}
                      >
                        {r.colaborador}
                      </td>

                      {/* 3. Hora Início */}
                      <td 
                        onClick={() => toggleSelectOne(r.id)}
                        className="py-2.5 px-3 text-center font-mono whitespace-nowrap"
                      >
                        {r.horaInicio}
                      </td>

                      {/* 4. Hora Fim */}
                      <td 
                        onClick={() => toggleSelectOne(r.id)}
                        className="py-2.5 px-3 text-center font-mono whitespace-nowrap"
                      >
                        {r.horaFim}
                      </td>

                      {/* 5. Duração (Total HE) */}
                      <td 
                        onClick={() => toggleSelectOne(r.id)}
                        className="py-2.5 px-3 text-center"
                      >
                        <span className={`px-2 py-0.5 rounded-md font-mono font-bold text-[11px] ${
                          isDone 
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-500' 
                            : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                        }`}>
                          {r.totalHeFormatado}
                        </span>
                      </td>

                      {/* 6. Obs / Justificativa */}
                      <td 
                        onClick={() => toggleSelectOne(r.id)}
                        className="py-2.5 px-3 text-slate-700 dark:text-slate-300 truncate"
                        title={r.justificativa}
                      >
                        {r.justificativa}
                      </td>

                      {/* 7. Status RH: Após validado pelo RH, exibe somente badge 'Validado' (não permite desmarcar por clique na tabela) */}
                      <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center">
                          {r.validadoRh ? (
                            <span
                              className="px-2.5 py-1 rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 bg-emerald-600 text-white shadow-xs"
                              title="Apontamento validado pelo RH. Para desvalidar, acesse o botão de Editar no menu de Ações."
                            >
                              <CheckCheck size={13} className="text-white" />
                              <span>Validado</span>
                            </span>
                          ) : canValidateRh ? (
                            <button
                              type="button"
                              onClick={() => onToggleValidate(r.id)}
                              className="px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer bg-amber-500 hover:bg-amber-600 text-white"
                              title="Clique para validar e aprovar hora extra pelo RH"
                            >
                              <ShieldCheck size={13} className="text-white" />
                              <span>Validar</span>
                            </button>
                          ) : (
                            <span
                              className="px-2.5 py-1 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
                              title="Pendente de validação pelo RH"
                            >
                              <AlertCircle size={12} />
                              <span>Pendente</span>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 8. Ações: Menu com ícone de alerta alaranjado/amarelado contendo Editar e Excluir com confirmação */}
                      <td className="py-2.5 px-3 text-center relative" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center">
                          <button
                            type="button"
                            onClick={() => setOpenActionMenuId(openActionMenuId === r.id ? null : r.id)}
                            className={`p-1.5 rounded-lg transition-all cursor-pointer flex items-center justify-center shadow-xs ${
                              openActionMenuId === r.id
                                ? 'bg-amber-500 text-white ring-2 ring-amber-400'
                                : 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800 hover:bg-amber-500 hover:text-white'
                            }`}
                            title="Ações do lançamento (Editar e Excluir)"
                          >
                            <AlertCircle size={15} className="stroke-[2.5]" />
                          </button>

                          {/* Dropdown Menu de Ações */}
                          {openActionMenuId === r.id && (
                            <>
                              <div 
                                className="fixed inset-0 z-30" 
                                onClick={() => setOpenActionMenuId(null)}
                              />
                              <div className="absolute right-3 top-10 z-40 w-44 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 py-1.5 text-left text-xs animate-in fade-in zoom-in-95 duration-150">
                                <div className="px-3 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800 mb-1">
                                  Opções do Registro
                                </div>

                                {canEdit ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenActionMenuId(null);
                                      openEditModal(r);
                                    }}
                                    className="w-full px-3 py-1.5 flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-600 dark:hover:text-indigo-400 font-medium transition-colors cursor-pointer"
                                  >
                                    <Edit3 size={13} className="text-indigo-600 dark:text-indigo-400" />
                                    <span>Editar Apontamento</span>
                                  </button>
                                ) : (
                                  <span className="w-full px-3 py-1.5 flex items-center gap-2 text-slate-400 dark:text-slate-600 cursor-not-allowed opacity-50 font-medium">
                                    <Edit3 size={13} />
                                    <span>Edição Não Permitida</span>
                                  </span>
                                )}

                                {canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenActionMenuId(null);
                                      if (window.confirm(`Deseja realmente excluir o lançamento de hora extra de ${r.colaborador} em ${r.data}?`)) {
                                        onDeleteRecord(r.id);
                                      }
                                    }}
                                    className="w-full px-3 py-1.5 flex items-center gap-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 font-medium transition-colors cursor-pointer"
                                  >
                                    <Trash2 size={13} />
                                    <span>Excluir Apontamento</span>
                                  </button>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé da Tabela: Totais e Paginação */}
        <div className="px-4 py-3 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 text-slate-600 dark:text-slate-400">
            <span>
              Exibindo <strong>{paginatedRecords.length}</strong> de <strong>{filteredRecords.length}</strong> registros
            </span>
            <span className="hidden sm:inline text-slate-300 dark:text-slate-700">•</span>
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              Total Horas Filtradas: <span className="font-mono text-indigo-600 dark:text-indigo-400">{totalFilteredFormatted}</span>
            </span>
          </div>

          {/* Paginação */}
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                title="Página Anterior"
              >
                <ChevronLeft size={14} />
              </button>

              <span className="px-2 font-semibold text-slate-700 dark:text-slate-300">
                {currentPage} / {totalPages}
              </span>

              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                title="Próxima Página"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Floating Bottom Action Bar: Ações em Lote */}
      <HeBatchActionsBar
        selectedIds={selectedIds}
        totalRecords={filteredRecords}
        onClearSelection={handleClearSelection}
        onEditSingle={(record) => openEditModal(record)}
        onBatchValidate={onBatchValidate}
        onOpenBatchDateModal={() => setIsBatchDateModalOpen(true)}
        onOpenBatchDeleteModal={() => setIsBatchDeleteModalOpen(true)}
        onBatchExportExcel={() => handleExportExcel(filteredRecords.filter(r => selectedIds.includes(r.id)))}
        showToast={safeShowToast}
      />

      {/* Modal Unificado de Edição de Registro */}
      {isModalOpen && (
        <HeLancamentoModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setEditingRecord(null);
          }}
          editingRecord={editingRecord}
          onSave={(data) => {
            if (Array.isArray(data)) {
              if (onBatchAddRecords) {
                onBatchAddRecords(data);
              } else {
                data.forEach(item => onAddRecord(item));
              }
            } else if (editingRecord) {
              onUpdateRecord({
                ...editingRecord,
                ...data,
              });
            } else {
              onAddRecord(data);
            }
            setIsModalOpen(false);
            setEditingRecord(null);
          }}
          collaborators={collaborators}
          existingRecords={records}
          onDeleteRecord={onDeleteRecord}
        />
      )}

      {/* Modal Mudar Data em Lote */}
      {isBatchDateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-6 animate-scale-up">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Calendar className="text-indigo-600 dark:text-indigo-400" size={18} />
                <span>Mudar Data em Lote</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsBatchDateModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <XCircle size={20} />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <p className="text-slate-600 dark:text-slate-300">
                Selecione a nova data para aplicar a todos os <strong>{selectedIds.length}</strong> registros selecionados:
              </p>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nova Data *
                </label>
                <input
                  type="date"
                  value={batchNewDate}
                  onChange={(e) => setBatchNewDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsBatchDateModalOpen(false)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg font-bold cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBatchDateChange}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-lg font-bold shadow-xs transition-colors cursor-pointer"
                >
                  Aplicar Nova Data
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Excluir em Lote */}
      {isBatchDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-6 animate-scale-up">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-rose-600 dark:text-rose-400 flex items-center gap-2">
                <AlertTriangle size={18} />
                <span>Confirmar Exclusão em Lote</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsBatchDeleteModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <XCircle size={20} />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <p className="text-slate-600 dark:text-slate-300">
                Tem certeza que deseja excluir <strong>{selectedIds.length}</strong> apontamentos de horas extras selecionados?
              </p>
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
                Esta ação removerá os {selectedIds.length} registros selecionados da tabela e recalculará os totais operacionais.
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsBatchDeleteModalOpen(false)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg font-bold cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBatchDelete}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white rounded-lg font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Trash2 size={14} />
                  <span>Excluir {selectedIds.length} Registros</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

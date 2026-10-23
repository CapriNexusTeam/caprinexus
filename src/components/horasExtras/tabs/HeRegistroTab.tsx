import React, { useState, useMemo, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { OvertimeRecord, Collaborator, DOCUMENT_CODE, isRhUser } from '../types';
import { calculateMinutes, formatMinutesToHHMM, sanitizeOvertimeRecord } from '../mockData';
import { HeLancamentoModal } from '../components/HeLancamentoModal';
import { HeDetalhesModal } from '../components/HeDetalhesModal';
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
  XCircle,
  Eye,
  SlidersHorizontal
} from 'lucide-react';

interface HeRegistroTabProps {
  records: OvertimeRecord[];
  collaborators: Collaborator[];
  onAddRecord: (record: Omit<OvertimeRecord, 'id'>) => void;
  onBatchAddRecords?: (records: Omit<OvertimeRecord, 'id'>[]) => Promise<void> | void;
  onUpdateRecord: (record: OvertimeRecord) => void;
  onDeleteRecord: (id: string) => void;
  onToggleValidate: (id: string) => void;
  onUnvalidateRecord?: (id: string) => void;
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
  onUnvalidateRecord,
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

  // Paginação com 12 registros por página (Padrão Oficial)
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 12;

  // Modal de Edição de Registro
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<OvertimeRecord | null>(null);

  // Modal Centralizado Completo de Detalhes da Hora Extra (Item 2, 3, 4 e 5)
  const [detailRecord, setDetailRecord] = useState<OvertimeRecord | null>(null);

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

  // Abrir Modal Completo de Detalhes
  const openDetailModal = (rec: OvertimeRecord) => {
    setDetailRecord(rec);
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
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col lg:flex-row items-center justify-between gap-4">
        
        {/* Left Side: Search & Filters */}
        <div className="flex items-center gap-3 w-full lg:w-auto flex-wrap">
          {/* Caixa de Busca */}
          <div className="relative w-full sm:w-60">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar colaborador, motivo, data..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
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
                setCurrentPage(1);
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
                setCurrentPage(1);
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
                setCurrentPage(1);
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
            onChange={(e) => {
              setSelectedColabFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-indigo-600 cursor-pointer font-medium max-w-[200px] truncate"
          >
            <option value="all">Colaborador: Todos</option>
            {collaborators.map(c => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Table: Grade Completa com Divisórias, Cabeçalho Fixo Centralizado e Rolagem Interna */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto max-h-[490px] overflow-y-auto overscroll-contain scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700">
          <table className="w-full text-left text-xs border-collapse table-fixed min-w-[920px]">
            <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-950 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800 shadow-xs">
              <tr className="text-slate-700 dark:text-slate-300 font-black uppercase text-[10px] tracking-wider divide-x divide-slate-200 dark:divide-slate-800">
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
                <th className="py-3 px-3 w-[24%] text-center">Colaborador</th>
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
                  <td colSpan={8} className="py-12 text-center text-slate-400">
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
                  const isDone = r.validadoRh;

                  return (
                    <tr 
                      key={r.id} 
                      onClick={() => openDetailModal(r)}
                      className={`transition-colors cursor-pointer select-none divide-x divide-slate-200 dark:divide-slate-800 ${
                        isDone 
                          ? 'bg-slate-50/40 dark:bg-slate-900/30 text-slate-500 hover:bg-slate-100/70 dark:hover:bg-slate-800/40' 
                          : 'hover:bg-slate-50/90 dark:hover:bg-slate-800/50 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {/* 1. Data */}
                      <td className="py-2.5 px-3 text-center font-mono font-medium whitespace-nowrap">
                        {r.data.includes('-') ? r.data.split('-').reverse().join('/') : r.data}
                      </td>

                      {/* 2. Colaborador */}
                      <td 
                        className={`py-2.5 px-3 font-bold truncate ${isDone ? 'text-slate-500' : 'text-slate-900 dark:text-slate-100'}`}
                        title={r.colaborador}
                      >
                        {r.colaborador}
                      </td>

                      {/* 3. Hora Início */}
                      <td className="py-2.5 px-3 text-center font-mono whitespace-nowrap">
                        {r.horaInicio}
                      </td>

                      {/* 4. Hora Fim */}
                      <td className="py-2.5 px-3 text-center font-mono whitespace-nowrap">
                        {r.horaFim}
                      </td>

                      {/* 5. Duração (Total HE) */}
                      <td className="py-2.5 px-3 text-center">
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
                        className="py-2.5 px-3 text-slate-700 dark:text-slate-300 truncate"
                        title={r.justificativa}
                      >
                        {r.justificativa}
                      </td>

                      {/* 7. Status RH */}
                      <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center">
                          {r.validadoRh ? (
                            <span
                              className="px-2.5 py-1 rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 bg-emerald-600 text-white shadow-xs"
                              title="Apontamento validado pelo RH. Clique em Detalhes para opções."
                            >
                              <CheckCheck size={13} className="text-white" />
                              <span>Validado</span>
                            </span>
                          ) : canValidateRh ? (
                            <button
                              type="button"
                              onClick={() => onToggleValidate(r.id)}
                              className="px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer bg-amber-500 hover:bg-amber-600 text-white"
                              title="Clique para validar hora extra pelo RH"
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

                      {/* 8. Botão de Ação: Abre Modal Completo de Gestão do Registro (Itens 2, 3, 4 e 5) */}
                      <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center">
                          <button
                            type="button"
                            onClick={() => openDetailModal(r)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white border border-indigo-200 dark:border-indigo-800 shadow-xs"
                            title="Abrir Central de Detalhes e Ações da Hora Extra"
                          >
                            <SlidersHorizontal size={13} />
                            <span>Detalhes</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé Oficial de Paginação */}
        <div className="px-4 py-3 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 text-slate-600 dark:text-slate-400">
            <span>
              Mostrando {filteredRecords.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filteredRecords.length)} de {filteredRecords.length} registros
            </span>
            <span className="hidden sm:inline text-slate-300 dark:text-slate-700">•</span>
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              Total Horas Filtradas: <span className="font-mono text-indigo-600 dark:text-indigo-400">{totalFilteredFormatted}</span>
            </span>
          </div>

          {/* Controles Oficiais de Paginação */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(1)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer text-xs font-semibold"
            >
              Primeira
            </button>
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer text-xs font-semibold"
            >
              Anterior
            </button>
            <span className="px-3 py-1 font-semibold text-slate-800 dark:text-slate-200 text-xs">
              Página {currentPage} de {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer text-xs font-semibold"
            >
              Próxima
            </button>
            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage(totalPages)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer text-xs font-semibold"
            >
              Última
            </button>
          </div>
        </div>
      </div>

      {/* Modal Centralizado e Completo de Detalhes da Hora Extra (Item 2, 3, 4 e 5) */}
      {detailRecord && (
        <HeDetalhesModal
          isOpen={!!detailRecord}
          onClose={() => setDetailRecord(null)}
          record={detailRecord}
          onEdit={(rec) => {
            setDetailRecord(null);
            openEditModal(rec);
          }}
          onValidate={(id) => {
            onToggleValidate(id);
            setDetailRecord(null);
          }}
          onUnvalidate={(id) => {
            if (onUnvalidateRecord) {
              onUnvalidateRecord(id);
            } else {
              onToggleValidate(id);
            }
            setDetailRecord(null);
          }}
          onDelete={(id) => {
            onDeleteRecord(id);
            setDetailRecord(null);
          }}
          canEdit={canEdit}
          canDelete={canDelete}
          canValidateRh={canValidateRh}
        />
      )}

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
    </div>
  );
};

import React, { useState, useMemo, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { OvertimeRecord, Collaborator, DOCUMENT_CODE, isRhUser } from '../types';
import { calculateMinutes, formatMinutesToHHMM, parseExcelTime, sanitizeOvertimeRecord } from '../mockData';
import { HeBatchActionsBar } from '../components/HeBatchActionsBar';
import { useNotify } from '../../../context/NotificationContext';
import { useAuth } from '../../../context/AuthContext';
import { hasPermission } from '../../../rbac';
import { 
  Plus, 
  Search, 
  Filter, 
  CheckCircle2, 
  XCircle, 
  Trash2, 
  Edit3, 
  Download, 
  FileSpreadsheet,
  CheckCheck, 
  Calendar, 
  Clock, 
  FileText, 
  AlertTriangle,
  RotateCcw,
  Lock,
  ShieldCheck,
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Sparkles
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
  showToast?: (message: string) => void;
}

const COMMON_JUSTIFICATIONS = [
  'Recebimento de Café',
  'Embarque',
  'Feriado X2',
  'Carga e Descarga de Carreta',
  'Pico de Rebenefício',
  'Inventário / Fechamento Mensal',
  'Manutenção Preventiva de Emergência',
  'Operação Especial de Café Especial / Micro-lote'
];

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
  
  // Ordenação por Data (Mais recente primeiro por padrão)
  const [dateSortOrder, setDateSortOrder] = useState<'desc' | 'asc'>('desc');

  // Paginação com 20 registros por página
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 20;

  // Modal de Adicionar / Editar
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<OvertimeRecord | null>(null);

  // Modais de Lote
  const [isBatchDateModalOpen, setIsBatchDateModalOpen] = useState(false);
  const [batchNewDate, setBatchNewDate] = useState(new Date().toISOString().split('T')[0]);
  const [isBatchDeleteModalOpen, setIsBatchDeleteModalOpen] = useState(false);

  // Form State: justificativa inicia em branco (vazia)
  const [formData, setFormData] = useState({
    data: new Date().toISOString().split('T')[0],
    colaborador: '',
    horaInicio: '17:00',
    horaFim: '19:30',
    justificativa: '',
    assinatura: '',
    validadoRh: false,
  });

  // Multi-seleção para ações em lote
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Atualizar assinatura automaticamente quando escolhe colaborador
  const handleColaboradorChange = (name: string) => {
    setFormData(prev => ({
      ...prev,
      colaborador: name,
      assinatura: name, // Regra da planilha: Assinatura = Colaborador
    }));
  };

  const openNewRecordModal = () => {
    if (!canCreate) {
      safeShowToast('Seu perfil possui permissão apenas de visualização. Criação não autorizada.', 'warning');
      return;
    }
    setEditingRecord(null);
    setFormData({
      data: new Date().toISOString().split('T')[0],
      colaborador: '',
      horaInicio: '17:00',
      horaFim: '19:30',
      justificativa: '', // Inicia em branco
      assinatura: '',
      validadoRh: false,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (rec: OvertimeRecord) => {
    if (!canEdit) {
      safeShowToast('Seu perfil possui permissão apenas de visualização. Edição não autorizada.', 'warning');
      return;
    }
    setEditingRecord(rec);
    setFormData({
      data: rec.data,
      colaborador: rec.colaborador,
      horaInicio: rec.horaInicio,
      horaFim: rec.horaFim,
      justificativa: rec.justificativa,
      assinatura: rec.assinatura || rec.colaborador,
      validadoRh: rec.validadoRh,
    });
    setIsModalOpen(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.colaborador || !formData.colaborador.trim()) {
      alert('Selecione um colaborador da lista oficial de Cadastro.');
      return;
    }

    const min = calculateMinutes(formData.horaInicio, formData.horaFim);
    const formatado = formatMinutesToHHMM(min);

    if (editingRecord) {
      onUpdateRecord({
        ...editingRecord,
        data: formData.data,
        colaborador: formData.colaborador,
        horaInicio: formData.horaInicio,
        horaFim: formData.horaFim,
        totalHeMinutos: min,
        totalHeFormatado: formatado,
        assinatura: formData.colaborador,
        justificativa: formData.justificativa,
        validadoRh: editingRecord.validadoRh,
      });
    } else {
      onAddRecord({
        data: formData.data,
        colaborador: formData.colaborador,
        horaInicio: formData.horaInicio,
        horaFim: formData.horaFim,
        totalHeMinutos: min,
        totalHeFormatado: formatado,
        assinatura: formData.colaborador,
        justificativa: formData.justificativa,
        validadoRh: false,
      });
    }

    setIsModalOpen(false);
  };

  // Sanitiza records recebidos garantindo formato HH:mm e cálculo exato de Total HE baseado em horaInicio e horaFim
  const safeRecords = useMemo(() => {
    return records.map(sanitizeOvertimeRecord);
  }, [records]);

  // Contagens para os badges de status
  const pendingCount = useMemo(() => safeRecords.filter(r => !r.validadoRh).length, [safeRecords]);
  const validatedCount = useMemo(() => safeRecords.filter(r => r.validadoRh).length, [safeRecords]);

  // Sugestões dinâmicas de motivos (Padrão + Histórico já utilizado nos registros existentes)
  const dynamicSuggestions = useMemo(() => {
    const set = new Set<string>(COMMON_JUSTIFICATIONS);
    records.forEach(r => {
      if (r.justificativa && r.justificativa.trim()) {
        set.add(r.justificativa.trim());
      }
    });
    return Array.from(set);
  }, [records]);

  // Colaboradores disponíveis para seleção no modal (apenas ativos para novos registros)
  const modalCollaborators = useMemo(() => {
    const activeList = collaborators.filter(c => (c.status || 'Ativo') === 'Ativo');
    if (editingRecord) {
      const current = collaborators.find(c => c.name === editingRecord.colaborador);
      if (current && !activeList.some(c => c.name === current.name)) {
        return [current, ...activeList];
      }
    }
    return activeList;
  }, [collaborators, editingRecord]);

  // Filtragem e ordenação dos registros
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

      // Ordenação por Data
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

  // Toggle Selecionar Todos Visíveis na Página Atual
  const toggleSelectAll = () => {
    const pageIds = paginatedRecords.map(r => r.id);
    const allPageSelected = pageIds.length > 0 && pageIds.every(id => selectedIds.includes(id));
    if (allPageSelected) {
      setSelectedIds(prev => prev.filter(id => !pageIds.includes(id)));
    } else {
      setSelectedIds(prev => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  // Executar Mudança de Data em Lote
  const handleConfirmBatchDateChange = () => {
    if (onBatchDateChange && selectedIds.length > 0) {
      onBatchDateChange(selectedIds, batchNewDate);
      setIsBatchDateModalOpen(false);
      setSelectedIds([]);
    }
  };

  // Executar Exclusão em Lote
  const handleConfirmBatchDelete = () => {
    if (onBatchDelete && selectedIds.length > 0) {
      onBatchDelete(selectedIds);
      setIsBatchDeleteModalOpen(false);
      setSelectedIds([]);
    }
  };

  // Exportar dados selecionados para planilha Excel (.xlsx) na barra de ações em lote
  const handleExportExcel = (recordsToExport?: OvertimeRecord[]) => {
    const list = recordsToExport && recordsToExport.length > 0 ? recordsToExport : filteredRecords;
    if (list.length === 0) {
      notify.warning({
        title: 'Sem Registros',
        message: 'Nenhum registro para exportar com os filtros atuais.'
      });
      return;
    }

    try {
      const exportData = list.map(r => ({
        'Data': r.data,
        'Colaborador': r.colaborador,
        'Hora Início': r.horaInicio,
        'Hora Fim': r.horaFim,
        'Total HE': r.totalHeFormatado,
        'Obs / Justificativa': r.justificativa,
        'Validado RH': r.validadoRh ? 'SIM' : 'NÃO',
        'Data Validação': r.dataValidacao || '',
        'Validado Por': r.validadoPor || ''
      }));

      const ws = XLSX.utils.json_to_sheet(exportData);
      ws['!cols'] = [
        { wch: 14 }, // Data
        { wch: 28 }, // Colaborador
        { wch: 14 }, // Hora Início
        { wch: 14 }, // Hora Fim
        { wch: 14 }, // Total HE
        { wch: 32 }, // Obs / Justificativa
        { wch: 16 }, // Validado RH
        { wch: 16 }, // Data Validação
        { wch: 24 }  // Validado Por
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
    <div className="space-y-4 animate-reveal-down">
      {/* Search & Filters Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col lg:flex-row items-center justify-between gap-4">
        
        {/* Left Side: Search & Filters */}
        <div className="flex items-center gap-3 w-full lg:w-auto flex-wrap">
          {/* Search Box */}
          <div className="relative w-full sm:w-60">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar colaborador, motivo, data..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-indigo-700"
            />
          </div>

          {/* Status Filter (1 clique: Pendentes | Validados | Todos) */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setStatusFilter('pending')}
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
              onClick={() => setStatusFilter('validated')}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                statusFilter === 'validated'
                  ? 'bg-emerald-600 text-white shadow-xs font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <span>Validados</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                statusFilter === 'validated' ? 'bg-white/25 text-white' : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
              }`}>
                {validatedCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-indigo-600 text-white shadow-xs font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <span>Todos</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                statusFilter === 'all' ? 'bg-white/25 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
              }`}>
                {safeRecords.length}
              </span>
            </button>
          </div>

          {/* Colaborador Filter */}
          <select
            value={selectedColabFilter}
            onChange={(e) => setSelectedColabFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-indigo-700 cursor-pointer font-medium max-w-[200px] truncate"
          >
            <option value="all">Colaborador: Todos</option>
            {collaborators.map(c => (
              <option key={c.id} value={c.name}>{c.name} {c.role ? `(${c.role})` : ''}</option>
            ))}
          </select>
        </div>

        {/* Right Side: Batch Actions Only */}
        <div className="flex items-center gap-2 w-full lg:w-auto justify-end flex-wrap">
          {/* Botão de Validação Rápida em Lote (Quando houver seleção) */}
          {selectedIds.length > 0 && (
            canValidateRh ? (
              <button
                type="button"
                onClick={() => onBatchValidate(selectedIds, true)}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold rounded-lg shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Aprovar e validar lançamentos selecionados pelo RH"
              >
                <CheckCheck size={15} />
                <span>Validar Seleção ({selectedIds.length})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => safeShowToast('Apenas o setor de Recursos Humanos (RH) tem permissão para validar horas extras.')}
                className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 cursor-not-allowed opacity-75"
                title="Validação exclusiva do perfil RH"
              >
                <Lock size={14} />
                <span>Validar Seleção ({selectedIds.length})</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Main Table: Compacta, Rolagem Interna (~10 linhas visíveis), Cabeçalho Fixo e Ordenação por Data */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto max-h-[490px] overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[900px]">
            <thead className="sticky top-0 z-10 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-700 shadow-xs">
              <tr className="text-slate-600 dark:text-slate-300 font-bold uppercase text-[10px]">
                <th className="py-3 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={paginatedRecords.length > 0 && paginatedRecords.every(r => selectedIds.includes(r.id))}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer border-slate-300 dark:border-slate-600"
                    title={paginatedRecords.length > 0 && paginatedRecords.every(r => selectedIds.includes(r.id)) ? 'Desmarcar página' : 'Selecionar página'}
                  />
                </th>
                <th 
                  onClick={toggleDateSort}
                  className="py-3 px-3 w-28 cursor-pointer select-none hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                  title={`Clique para ordenar por data (${dateSortOrder === 'desc' ? 'Mais recentes primeiro' : 'Mais antigas primeiro'})`}
                >
                  <div className="flex items-center gap-1.5">
                    <span>Data</span>
                    {dateSortOrder === 'desc' ? (
                      <ArrowDown size={13} className="text-indigo-600 dark:text-indigo-400" />
                    ) : (
                      <ArrowUp size={13} className="text-indigo-600 dark:text-indigo-400" />
                    )}
                  </div>
                </th>
                <th className="py-3 px-3">Colaborador</th>
                <th className="py-3 px-3 min-w-[90px] whitespace-nowrap text-center">Hora Início</th>
                <th className="py-3 px-3 min-w-[90px] whitespace-nowrap text-center">Hora Fim</th>
                <th className="py-3 px-3 w-24 text-center">Total HE</th>
                <th className="py-3 px-3">Obs / Justificativa</th>
                <th className="py-3 px-3 w-32 text-center">Validado RH</th>
                <th className="py-3 px-3 w-20 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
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
                        onClick={openNewRecordModal}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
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
                      className={`transition-colors cursor-pointer select-none ${
                        isSelected 
                          ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-l-4 border-l-indigo-600' 
                          : isDone 
                            ? 'bg-slate-50/70 dark:bg-slate-900/40 text-slate-400 dark:text-slate-500 hover:bg-slate-100/80 dark:hover:bg-slate-800/40' 
                            : 'hover:bg-slate-50/90 dark:hover:bg-slate-800/50 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {/* Checkbox de Linha */}
                      <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(r.id)}
                          className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer border-slate-300 dark:border-slate-600"
                        />
                      </td>

                      {/* 1. Data */}
                      <td 
                        onClick={() => toggleSelectOne(r.id)}
                        className={`py-2.5 px-3 font-mono whitespace-nowrap ${isDone ? 'line-through' : ''}`}
                      >
                        {r.data.includes('-') ? r.data.split('-').reverse().join('/') : r.data}
                      </td>

                      {/* 2. Colaborador */}
                      <td 
                        onClick={() => toggleSelectOne(r.id)}
                        className={`py-2.5 px-3 font-semibold ${isDone ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}
                      >
                        {r.colaborador}
                      </td>

                      {/* 3. Hora Início */}
                      <td 
                        onClick={() => toggleSelectOne(r.id)}
                        className={`py-2.5 px-3 text-center font-mono whitespace-nowrap ${isDone ? 'line-through' : ''}`}
                      >
                        {r.horaInicio}
                      </td>

                      {/* 4. Hora Fim */}
                      <td 
                        onClick={() => toggleSelectOne(r.id)}
                        className={`py-2.5 px-3 text-center font-mono whitespace-nowrap ${isDone ? 'line-through' : ''}`}
                      >
                        {r.horaFim}
                      </td>

                      {/* 5. Total HE */}
                      <td 
                        onClick={() => toggleSelectOne(r.id)}
                        className="py-2.5 px-3 text-center"
                      >
                        <span className={`px-2 py-0.5 rounded-md font-mono font-bold text-[11px] ${
                          isDone 
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 line-through' 
                            : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                        }`}>
                          {r.totalHeFormatado}
                        </span>
                      </td>

                      {/* 6. Obs / Justificativa */}
                      <td 
                        onClick={() => toggleSelectOne(r.id)}
                        className={`py-2.5 px-3 ${isDone ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-300'}`}
                      >
                        {r.justificativa}
                      </td>

                      {/* 7. Botão Oficial de Validação RH (Apenas Colaborador com Permissão de RH) */}
                      <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center">
                          {canValidateRh ? (
                            <button
                              type="button"
                              onClick={() => onToggleValidate(r.id)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer ${
                                r.validadoRh
                                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-500/40 shadow-emerald-500/10'
                                  : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-300 border border-amber-500/40'
                              }`}
                              title={r.validadoRh ? 'Clique para desmarcar a validação do RH' : 'Clique para validar e aprovar hora extra pelo RH'}
                            >
                              {r.validadoRh ? (
                                <>
                                  <CheckCheck size={14} className="text-white" />
                                  <span>Validado</span>
                                </>
                              ) : (
                                <>
                                  <ShieldCheck size={14} className="text-amber-500 dark:text-amber-300" />
                                  <span>Validar</span>
                                </>
                              )}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => safeShowToast('Apenas colaboradoras e colaboradores com permissão de validação do RH podem validar horas extras.')}
                              className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 cursor-not-allowed opacity-75 transition-colors ${
                                r.validadoRh
                                  ? 'bg-emerald-950/30 text-emerald-400 border border-emerald-800/40'
                                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-400 border border-slate-200 dark:border-slate-700'
                              }`}
                              title="Validação exclusiva do setor de Recursos Humanos (RH)"
                            >
                              <Lock size={12} className="text-slate-400" />
                              <span>{r.validadoRh ? 'Validado' : 'Pendente'}</span>
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Ações: Editar e Excluir */}
                      <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1">
                          {canEdit ? (
                            <button
                              type="button"
                              onClick={() => openEditModal(r)}
                              className="p-1 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-md transition-colors cursor-pointer"
                              title="Editar lançamento"
                            >
                              <Edit3 size={14} />
                            </button>
                          ) : (
                            <span
                              className="p-1 text-slate-300 dark:text-slate-600 cursor-not-allowed opacity-35"
                              title="Apenas visualização (Sem permissão para editar)"
                            >
                              <Edit3 size={14} />
                            </span>
                          )}

                          {canDelete ? (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Excluir hora extra de ${r.colaborador} em ${r.data}?`)) {
                                  onDeleteRecord(r.id);
                                }
                              }}
                              className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-md transition-colors cursor-pointer"
                              title="Excluir lançamento"
                            >
                              <Trash2 size={14} />
                            </button>
                          ) : (
                            <span
                              className="p-1 text-slate-300 dark:text-slate-600 cursor-not-allowed opacity-35"
                              title="Apenas visualização (Sem permissão para excluir)"
                            >
                              <Trash2 size={14} />
                            </span>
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


        {/* Table Pagination & Footer Stats */}
        <div className="bg-slate-50 dark:bg-slate-800/60 px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <span>
              Exibindo <strong>{filteredRecords.length > 0 ? (currentPage - 1) * PAGE_SIZE + 1 : 0}</strong> - <strong>{Math.min(filteredRecords.length, currentPage * PAGE_SIZE)}</strong> de <strong>{filteredRecords.length}</strong> lançamentos
              {selectedIds.length > 0 && (
                <strong className="text-indigo-600 dark:text-indigo-400 ml-2">({selectedIds.length} selecionados)</strong>
              )}
            </span>
            <span className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>
            <span className="flex items-center gap-1.5">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Total HE Filtrado:</span>
              <span className="px-2 py-0.5 rounded-md font-mono font-bold text-xs bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                {totalFilteredFormatted}h ({Math.floor(totalFilteredMinutes / 60)}h {totalFilteredMinutes % 60}m)
              </span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-[11px]">
              <span>
                Pendentes: <strong className="text-amber-600 dark:text-amber-400">{pendingCount}</strong>
              </span>
              <span>•</span>
              <span>
                Validados: <strong className="text-emerald-600 dark:text-emerald-400">{validatedCount}</strong>
              </span>
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center gap-1 ml-2">
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  className="p-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                  title="Página Anterior"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="px-2 font-semibold text-slate-700 dark:text-slate-300 text-[11px]">
                  {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  className="p-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                  title="Próxima Página"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Floating Batch Actions Bar (Matching Registro de Produção) */}
      <HeBatchActionsBar
        selectedIds={selectedIds}
        totalRecords={filteredRecords}
        onClearSelection={() => setSelectedIds([])}
        onEditSingle={(record) => openEditModal(record)}
        onBatchValidate={onBatchValidate}
        onOpenBatchDateModal={() => setIsBatchDateModalOpen(true)}
        onOpenBatchDeleteModal={() => setIsBatchDeleteModalOpen(true)}
        onBatchExportExcel={() => handleExportExcel(filteredRecords.filter(r => selectedIds.includes(r.id)))}
        showToast={safeShowToast}
      />

      {/* Botão Flutuante de Cadastro (+) Fixo no Canto Inferior Direito */}
      <div className="fixed bottom-6 right-6 sm:bottom-8 sm:right-8 z-40">
        {canCreate ? (
          <button
            type="button"
            onClick={openNewRecordModal}
            className="group relative flex items-center justify-center w-14 h-14 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-full shadow-2xl hover:shadow-indigo-500/50 transition-all duration-300 hover:scale-110 active:scale-95 cursor-pointer ring-4 ring-white dark:ring-slate-900"
            title="Novo Lançamento de Hora Extra (+)"
            aria-label="Adicionar Novo Lançamento de Hora Extra"
          >
            <Plus size={28} className="transition-transform duration-300 group-hover:rotate-90" />
            {/* Tooltip flutuante no hover */}
            <span className="absolute right-16 top-1/2 -translate-y-1/2 whitespace-nowrap bg-slate-900/95 dark:bg-slate-800/95 text-white text-xs font-semibold px-3 py-1.5 rounded-lg shadow-xl opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-200 border border-slate-700/50">
              Novo Lançamento HE
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => safeShowToast('Seu perfil possui permissão apenas de visualização. Criação não autorizada.', 'warning')}
            className="w-14 h-14 bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 rounded-full shadow-lg flex items-center justify-center cursor-not-allowed opacity-60 ring-4 ring-white dark:ring-slate-900"
            title="Apenas Visualização (Sem permissão para criar lançamentos)"
          >
            <Lock size={20} />
          </button>
        )}
      </div>

      {/* Modal de Criação / Edição de Registro: Centralizado na Viewport */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs overflow-y-auto animate-fade-in">
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 my-auto max-h-[90vh] overflow-y-auto animate-scale-up">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Clock className="text-indigo-600 dark:text-indigo-400" size={18} />
                <span>{editingRecord ? 'Editar Apontamento de Horas Extras' : 'Novo Apontamento de Horas Extras'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <XCircle size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-4 mt-4 text-xs">
              {/* Data & Colaborador (Apenas colaboradores ativos para novos registros) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Data do Fato *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.data}
                    onChange={(e) => setFormData(prev => ({ ...prev, data: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-indigo-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Colaborador * (Ativos)
                  </label>
                  <select
                    required
                    value={formData.colaborador}
                    onChange={(e) => setFormData(prev => ({ ...prev, colaborador: e.target.value, assinatura: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-indigo-600 cursor-pointer"
                  >
                    <option value="" disabled>Selecione um colaborador...</option>
                    {modalCollaborators.map(c => (
                      <option key={c.id} value={c.name}>
                        {c.name} {c.role ? `(${c.role})` : ''} {c.status === 'Inativo' ? '— [Inativo]' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Horários Início e Fim */}
              <div className="grid grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Hora Início (HH:mm) *
                  </label>
                  <input
                    type="time"
                    required
                    value={formData.horaInicio}
                    onChange={(e) => setFormData(prev => ({ ...prev, horaInicio: e.target.value }))}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-indigo-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Hora Fim (HH:mm) *
                  </label>
                  <input
                    type="time"
                    required
                    value={formData.horaFim}
                    onChange={(e) => setFormData(prev => ({ ...prev, horaFim: e.target.value }))}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-indigo-600"
                  />
                </div>

                <div className="col-span-2 flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-700/60 text-slate-600 dark:text-slate-400">
                  <span>Duração calculada:</span>
                  <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 text-sm">
                    {formatMinutesToHHMM(calculateMinutes(formData.horaInicio, formData.horaFim))}
                  </span>
                </div>
              </div>

              {/* Justificativa / Motivo Operacional com Sugestões Dinâmicas */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-700 dark:text-slate-300">
                    Justificativa / Motivo Operacional *
                  </label>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 flex items-center gap-1 font-medium">
                    <Sparkles size={11} className="text-amber-500" />
                    Sugestões dinâmicas
                  </span>
                </div>
                <input
                  type="text"
                  required
                  placeholder="Digite o motivo ou clique em uma sugestão abaixo..."
                  value={formData.justificativa}
                  onChange={(e) => setFormData(prev => ({ ...prev, justificativa: e.target.value }))}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-indigo-600"
                />

                {/* Sugestões Dinâmicas (COMMON_JUSTIFICATIONS + Histórico dos Registros) */}
                {dynamicSuggestions.length > 0 && (
                  <div className="mt-2">
                    <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                      Sugestões rápidas (clique para preencher):
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-1.5 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
                      {dynamicSuggestions.map(sug => (
                        <button
                          key={sug}
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, justificativa: sug }))}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer border ${
                            formData.justificativa === sug
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs font-bold'
                              : 'bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {sug}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Botões */}
              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                {editingRecord && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Tem certeza que deseja excluir o lançamento de hora extra de ${editingRecord.colaborador} em ${editingRecord.data}?`)) {
                        onDeleteRecord(editingRecord.id);
                        setIsModalOpen(false);
                      }
                    }}
                    className="mr-auto px-3.5 py-2 text-rose-600 hover:text-white hover:bg-rose-600 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border border-rose-200 dark:border-rose-900/50"
                    title="Excluir este lançamento permanentemente"
                  >
                    <Trash2 size={14} />
                    <span>Excluir Lançamento</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg font-bold cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-lg font-bold shadow-xs transition-colors cursor-pointer"
                >
                  {editingRecord ? 'Salvar Alterações' : 'Registrar Hora Extra'}
                </button>
              </div>
            </form>
          </div>
        </div>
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
                Selecione a nova data para aplicar simultaneamente aos <strong>{selectedIds.length}</strong> apontamentos selecionados:
              </p>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nova Data de Apontamento *
                </label>
                <input
                  type="date"
                  required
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
                  Aplicar Nova Data ({selectedIds.length})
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

import React, { useState, useMemo } from 'react';
import { 
  NcAcRecord, 
  NcAcKanbanStage,
  NC_AC_DEPARTMENTS, 
  NC_AC_ORIGINS, 
  NC_AC_SEVERITIES 
} from '../../../types/ncAcTypes';
import { 
  Table, 
  Search, 
  RotateCcw, 
  Download, 
  Edit, 
  FileText, 
  Trash2, 
  PlusCircle, 
  Check, 
  X, 
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Clock
} from 'lucide-react';

interface NcAcMasterListTabProps {
  records: NcAcRecord[];
  onSelectRecordToEdit: (record: NcAcRecord) => void;
  onSelectRecordToReport: (record: NcAcRecord) => void;
  onDeleteRecord: (id: string) => void;
  onBatchDeleteRecords?: (ids: string[]) => void;
  onBatchUpdateRecords?: (records: NcAcRecord[]) => void;
  onNewRecord: () => void;
}

export const NcAcMasterListTab: React.FC<NcAcMasterListTabProps> = ({
  records,
  onSelectRecordToEdit,
  onSelectRecordToReport,
  onDeleteRecord,
  onBatchDeleteRecords,
  onBatchUpdateRecords,
  onNewRecord,
}) => {
  // Search & Filters
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [filterTipo, setFilterTipo] = useState<string>('all');
  const [filterDept, setFilterDept] = useState<string>('all');
  const [filterOrigem, setFilterOrigem] = useState<string>('all');
  const [filterGravidade, setFilterGravidade] = useState<string>('all');
  const [filterSituacao, setFilterSituacao] = useState<string>('all');

  // Selection state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Batch Stage Modal State
  const [isStageModalOpen, setIsStageModalOpen] = useState<boolean>(false);
  const [targetStage, setTargetStage] = useState<NcAcKanbanStage>('aberto_tratamento');

  // Estado para Modal de Confirmação Homologado
  const [modalConfirm, setModalConfirm] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmText?: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    description: '',
    onConfirm: () => {}
  });

  // Pagination
  const [currentPage, setCurrentPage] = useState<number>(1);
  const itemsPerPage = 15;

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      // Search text
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const matchesQuery = 
          (r.numRegistro || '').toLowerCase().includes(query) ||
          (r.emitente || '').toLowerCase().includes(query) ||
          (r.atividade || '').toLowerCase().includes(query) ||
          (r.descricaoDesvio || '').toLowerCase().includes(query) ||
          (r.responsavel || '').toLowerCase().includes(query) ||
          (r.causaRaiz || '').toLowerCase().includes(query);
        if (!matchesQuery) return false;
      }

      if (filterTipo !== 'all' && r.tipo !== filterTipo) return false;
      if (filterDept !== 'all' && r.departamento !== filterDept) return false;
      if (filterOrigem !== 'all' && r.origem !== filterOrigem) return false;
      if (filterGravidade !== 'all' && r.gravidade !== filterGravidade) return false;
      if (filterSituacao !== 'all' && r.situacaoPrazo !== filterSituacao) return false;

      return true;
    });
  }, [records, searchTerm, filterTipo, filterDept, filterOrigem, filterGravidade, filterSituacao]);

  const totalPages = Math.ceil(filteredRecords.length / itemsPerPage) || 1;
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredRecords.slice(start, start + itemsPerPage);
  }, [filteredRecords, currentPage]);

  const isAllSelected = paginatedRecords.length > 0 && paginatedRecords.every(r => selectedIds.includes(r.id));
  const isSomeSelected = paginatedRecords.some(r => selectedIds.includes(r.id)) && !isAllSelected;

  const handleToggleSelectRow = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      const pageIds = paginatedRecords.map(r => r.id);
      setSelectedIds(prev => prev.filter(id => !pageIds.includes(id)));
    } else {
      const pageIds = paginatedRecords.map(r => r.id);
      setSelectedIds(prev => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setFilterTipo('all');
    setFilterDept('all');
    setFilterOrigem('all');
    setFilterGravidade('all');
    setFilterSituacao('all');
    setCurrentPage(1);
  };

  const handleExportCSV = (recordsToExport: NcAcRecord[] = filteredRecords) => {
    if (recordsToExport.length === 0) return;

    const headers = [
      'Nº Registro',
      'Tipo',
      'Data Abertura',
      'Emitente',
      'Departamento',
      'Origem',
      'Atividade',
      'Descrição',
      'Onde',
      'Quando',
      'Lote Afetado',
      'Ação Imediata',
      'Determinação Causa',
      'Causa Raiz',
      'Ação Proposta',
      'Responsável',
      'Prazo Acordado',
      'Gravidade',
      'Eficácia 1 Status',
      'Eficácia 2 Status',
      'Situação Prazo',
      'Etapa Kanban'
    ];

    const rows = recordsToExport.map(r => [
      `"${r.numRegistro || ''}"`,
      `"${r.tipo || ''}"`,
      `"${r.dataAbertura || ''}"`,
      `"${r.emitente || ''}"`,
      `"${r.departamento || ''}"`,
      `"${r.origem || ''}"`,
      `"${r.atividade || ''}"`,
      `"${(r.descricaoDesvio || '').replace(/"/g, '""')}"`,
      `"${r.onde || ''}"`,
      `"${r.quando || ''}"`,
      `"${r.quantidadeLoteAfetado || ''}"`,
      `"${(r.acaoImediataContencao || '').replace(/"/g, '""')}"`,
      `"${r.determinacaoCausa || ''}"`,
      `"${(r.causaRaiz || '').replace(/"/g, '""')}"`,
      `"${(r.acaoProposta || '').replace(/"/g, '""')}"`,
      `"${r.responsavel || ''}"`,
      `"${r.prazoAcordado || ''}"`,
      `"${r.gravidade || ''}"`,
      `"${r.eficacia1Status || ''}"`,
      `"${r.eficacia2Status || ''}"`,
      `"${r.situacaoPrazo || ''}"`,
      `"${r.etapaStatus || 'aberto_tratamento'}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `lista_mestre_nc_ac_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportSelectedCSV = () => {
    const selectedRecords = records.filter(r => selectedIds.includes(r.id));
    handleExportCSV(selectedRecords);
  };

  // Direct individual row delete handler
  const handleSingleRowDelete = (e: React.MouseEvent, r: NcAcRecord) => {
    e.stopPropagation();
    setModalConfirm({
      isOpen: true,
      title: 'Excluir Ocorrência',
      description: `Deseja realmente excluir definitivamente a ocorrência ${r.numRegistro} (${r.descricaoDesvio || r.atividade}) do banco de dados?`,
      confirmText: 'Excluir Ocorrência',
      onConfirm: () => {
        onDeleteRecord(r.id);
        setSelectedIds(prev => prev.filter(id => id !== r.id));
        setModalConfirm(prev => ({ ...prev, isOpen: false }));
      }
    });
  };

  // Batch delete trigger
  const handleBatchDeleteTrigger = () => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    setModalConfirm({
      isOpen: true,
      title: 'Excluir Ocorrências Selecionadas',
      description: `Deseja realmente excluir definitivamente as ${count} ocorrências selecionadas do banco de dados? Esta ação é irreversível.`,
      confirmText: `Excluir ${count} Ocorrências`,
      onConfirm: () => {
        if (onBatchDeleteRecords) {
          onBatchDeleteRecords(selectedIds);
        } else {
          selectedIds.forEach(id => onDeleteRecord(id));
        }
        setSelectedIds([]);
        setModalConfirm(prev => ({ ...prev, isOpen: false }));
      }
    });
  };

  // Batch stage change trigger
  const handleApplyBatchStage = () => {
    if (selectedIds.length === 0) return;
    const selectedRecords = records.filter(r => selectedIds.includes(r.id));
    const updated = selectedRecords.map(r => ({
      ...r,
      etapaStatus: targetStage,
      updatedAt: new Date().toISOString(),
      dataEncerramento: (targetStage === 'encerradas' || targetStage === 'concluidas') 
        ? (r.dataEncerramento || new Date().toISOString().split('T')[0]) 
        : r.dataEncerramento,
    }));

    if (onBatchUpdateRecords) {
      onBatchUpdateRecords(updated);
    }
    setIsStageModalOpen(false);
    setSelectedIds([]);
  };

  const singleSelectedRecord = selectedIds.length === 1 
    ? records.find(r => r.id === selectedIds[0]) || null 
    : null;

  const getTipoBadge = (tipo: string) => {
    if (tipo === 'NC') {
      return 'bg-sky-900 text-white dark:bg-sky-950 dark:text-sky-200';
    }
    if (tipo === 'AC') {
      return 'bg-emerald-700 text-white dark:bg-emerald-950 dark:text-emerald-200';
    }
    return 'bg-indigo-700 text-white dark:bg-indigo-950 dark:text-indigo-200';
  };

  const getGravidadeBadge = (grav: string) => {
    switch (grav) {
      case 'Baixa':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300';
      case 'Média':
        return 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300';
      case 'Alta':
        return 'bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-950/60 dark:text-orange-300';
      case 'Crítica':
        return 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-300';
    }
  };

  const getEficaciaBadge = (status?: string) => {
    switch (status) {
      case 'Eficaz':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300';
      case 'Em Análise':
        return 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300';
      case 'Ineficaz':
        return 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300';
      case 'Pendente':
        return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300';
      default:
        return 'text-slate-400';
    }
  };

  const getSituacaoBadge = (sit: string) => {
    switch (sit) {
      case 'No Prazo':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300';
      case 'Em Atraso':
        return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300';
      case 'Concluído':
        return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-teal-800 text-white shadow-md shadow-teal-800/20">
            <Table size={24} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
              LISTA MESTRE – NÃO CONFORMIDADES E AÇÕES CORRETIVAS
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Visão consolidada de registros, ações e acompanhamento de eficácia
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => handleExportCSV()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer"
            title="Exportar dados para planilha CSV"
          >
            <Download size={14} />
            <span>Exportar Todos (CSV)</span>
          </button>

          <button
            type="button"
            onClick={onNewRecord}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-rose-600/20 transition-all cursor-pointer"
          >
            <PlusCircle size={15} />
            <span>Novo Registro</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-7 gap-3 items-end">
          {/* Buscar Nº Registro / Texto */}
          <div className="md:col-span-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Buscar Nº Registro
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={e => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-9 pr-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-rose-500 focus:outline-none"
                placeholder="Digite para buscar..."
              />
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          {/* Tipo */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Tipo
            </label>
            <select
              value={filterTipo}
              onChange={e => {
                setFilterTipo(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-rose-500 focus:outline-none"
            >
              <option value="all">Todos</option>
              <option value="NC">NC</option>
              <option value="AC">AC</option>
              <option value="OM">OM</option>
            </select>
          </div>

          {/* Departamento */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Departamento
            </label>
            <select
              value={filterDept}
              onChange={e => {
                setFilterDept(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-rose-500 focus:outline-none"
            >
              <option value="all">Todos</option>
              {NC_AC_DEPARTMENTS.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          {/* Origem */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Origem
            </label>
            <select
              value={filterOrigem}
              onChange={e => {
                setFilterOrigem(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-rose-500 focus:outline-none"
            >
              <option value="all">Todos</option>
              {NC_AC_ORIGINS.map(o => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
          </div>

          {/* Gravidade */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Gravidade
            </label>
            <select
              value={filterGravidade}
              onChange={e => {
                setFilterGravidade(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-rose-500 focus:outline-none"
            >
              <option value="all">Todos</option>
              {NC_AC_SEVERITIES.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Limpar */}
          <div>
            <button
              type="button"
              onClick={handleClearFilters}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 transition-all cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Limpar</span>
            </button>
          </div>
        </div>
      </div>

      {/* Master Data Table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-900 text-white font-bold text-[11px] uppercase tracking-wider select-none">
              <tr>
                {/* Select All Checkbox */}
                <th className="px-3 py-3 w-10 text-center border-r border-slate-800">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    ref={el => { if (el) el.indeterminate = isSomeSelected; }}
                    onChange={handleToggleSelectAll}
                    disabled={paginatedRecords.length === 0}
                    className="w-4 h-4 rounded border-slate-600 text-rose-600 focus:ring-rose-500 bg-slate-800 cursor-pointer"
                    title="Selecionar Todos da Página"
                  />
                </th>
                <th className="px-3 py-3 border-r border-slate-800">Nº Registro</th>
                <th className="px-3 py-3 border-r border-slate-800 text-center">Tipo</th>
                <th className="px-3 py-3 border-r border-slate-800">Data Abertura</th>
                <th className="px-3 py-3 border-r border-slate-800">Emitente</th>
                <th className="px-3 py-3 border-r border-slate-800">Departamento</th>
                <th className="px-3 py-3 border-r border-slate-800">Origem</th>
                <th className="px-3 py-3 border-r border-slate-800">Atividade</th>
                <th className="px-3 py-3 border-r border-slate-800 min-w-[220px]">Descrição (O quê)</th>
                <th className="px-3 py-3 border-r border-slate-800">Onde</th>
                <th className="px-3 py-3 border-r border-slate-800">Quando</th>
                <th className="px-3 py-3 border-r border-slate-800">Lote Afetado</th>
                <th className="px-3 py-3 border-r border-slate-800 min-w-[160px]">Ação Imediata</th>
                <th className="px-3 py-3 border-r border-slate-800">Determinação Causa</th>
                <th className="px-3 py-3 border-r border-slate-800 min-w-[160px]">Causa Raiz</th>
                <th className="px-3 py-3 border-r border-slate-800 min-w-[160px]">Ação Proposta</th>
                <th className="px-3 py-3 border-r border-slate-800">Responsável</th>
                <th className="px-3 py-3 border-r border-slate-800">Prazo</th>
                <th className="px-3 py-3 border-r border-slate-800 text-center">Gravidade</th>
                <th className="px-3 py-3 border-r border-slate-800 text-center">Status Eficácia</th>
                <th className="px-3 py-3 border-r border-slate-800 text-center">Situação Prazo</th>
                <th className="px-3 py-3 text-center sticky right-0 bg-slate-900 z-10">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
              {paginatedRecords.length === 0 ? (
                <tr>
                  <td colSpan={22} className="px-4 py-12 text-center text-slate-400 font-medium">
                    <ShieldAlert size={40} className="mx-auto mb-3 opacity-20" />
                    <p className="font-semibold text-slate-700 dark:text-slate-300">Nenhuma Não Conformidade encontrada.</p>
                    <p className="text-xs text-slate-500 mt-1">Ajuste os filtros ou crie um novo registro pelo botão acima.</p>
                  </td>
                </tr>
              ) : (
                paginatedRecords.map((r, idx) => {
                  const isSelected = selectedIds.includes(r.id);
                  return (
                    <tr 
                      key={r.id}
                      onClick={() => handleToggleSelectRow(r.id)}
                      className={`transition-colors cursor-pointer select-none ${
                        isSelected 
                          ? 'bg-rose-500/10 dark:bg-rose-950/25' 
                          : idx % 2 === 0 
                            ? 'bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750' 
                            : 'bg-slate-50/50 dark:bg-slate-850/40 hover:bg-slate-100/60 dark:hover:bg-slate-750'
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="px-3 py-2.5 text-center border-r border-slate-100 dark:border-slate-700/60" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectRow(r.id)}
                          className="w-4 h-4 rounded border-slate-400 dark:border-slate-600 text-rose-600 focus:ring-rose-500 cursor-pointer"
                        />
                      </td>

                      {/* Nº Registro */}
                      <td className="px-3 py-2.5 whitespace-nowrap border-r border-slate-100 dark:border-slate-700/60">
                        <span className="font-black text-rose-700 dark:text-rose-400 font-mono">
                          {r.numRegistro}
                        </span>
                      </td>

                      {/* Tipo */}
                      <td className="px-3 py-2.5 text-center whitespace-nowrap border-r border-slate-100 dark:border-slate-700/60">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${getTipoBadge(r.tipo)}`}>
                          {r.tipo}
                        </span>
                      </td>

                      {/* Data Abertura */}
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-700/60">
                        {r.dataAbertura ? new Date(r.dataAbertura + 'T00:00:00').toLocaleDateString('pt-BR') : '-'}
                      </td>

                      {/* Emitente */}
                      <td className="px-3 py-2.5 whitespace-nowrap font-medium text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-700/60">
                        {r.emitente}
                      </td>

                      {/* Departamento */}
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-700/60">
                        {r.departamento}
                      </td>

                      {/* Origem */}
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-700/60">
                        {r.origem}
                      </td>

                      {/* Atividade */}
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-700/60">
                        {r.atividade}
                      </td>

                      {/* Descrição */}
                      <td className="px-3 py-2.5 text-slate-800 dark:text-slate-200 font-medium border-r border-slate-100 dark:border-slate-700/60 max-w-[280px] truncate" title={r.descricaoDesvio}>
                        {r.descricaoDesvio}
                      </td>

                      {/* Onde */}
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-700/60">
                        {r.onde}
                      </td>

                      {/* Quando */}
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-700/60">
                        {r.quando}
                      </td>

                      {/* Quantidade Lote */}
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-700/60">
                        {r.quantidadeLoteAfetado}
                      </td>

                      {/* Ação Imediata */}
                      <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-700/60 max-w-[200px] truncate" title={r.acaoImediataContencao}>
                        {r.acaoImediataContencao}
                      </td>

                      {/* Determinação Causa */}
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-700/60">
                        {r.determinacaoCausa}
                      </td>

                      {/* Causa Raiz */}
                      <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-700/60 max-w-[200px] truncate" title={r.causaRaiz}>
                        {r.causaRaiz}
                      </td>

                      {/* Ação Proposta */}
                      <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-700/60 max-w-[200px] truncate" title={r.acaoProposta}>
                        {r.acaoProposta}
                      </td>

                      {/* Responsável */}
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-800 dark:text-slate-200 font-medium border-r border-slate-100 dark:border-slate-700/60">
                        {r.responsavel}
                      </td>

                      {/* Prazo */}
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-700/60">
                        {r.prazoAcordado ? new Date(r.prazoAcordado + 'T00:00:00').toLocaleDateString('pt-BR') : '-'}
                      </td>

                      {/* Gravidade */}
                      <td className="px-3 py-2.5 text-center whitespace-nowrap border-r border-slate-100 dark:border-slate-700/60">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getGravidadeBadge(r.gravidade)}`}>
                          {r.gravidade}
                        </span>
                      </td>

                      {/* Status Eficácia */}
                      <td className="px-3 py-2.5 text-center whitespace-nowrap border-r border-slate-100 dark:border-slate-700/60">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getEficaciaBadge(r.eficacia1Status)}`}>
                          {r.eficacia1Status || '—'}
                        </span>
                      </td>

                      {/* Situação Prazo */}
                      <td className="px-3 py-2.5 text-center whitespace-nowrap border-r border-slate-100 dark:border-slate-700/60">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getSituacaoBadge(r.situacaoPrazo)}`}>
                          {r.situacaoPrazo}
                        </span>
                      </td>

                      {/* Direct Row Actions */}
                      <td className="px-3 py-2.5 whitespace-nowrap text-center sticky right-0 bg-white/95 dark:bg-slate-800/95 backdrop-blur-xs z-10" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); onSelectRecordToReport(r); }}
                            className="p-1.5 rounded-lg text-teal-700 hover:bg-teal-50 dark:hover:bg-teal-950/60 transition-colors"
                            title="Ver Relatório de Impressão"
                          >
                            <FileText size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); onSelectRecordToEdit(r); }}
                            className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/60 transition-colors"
                            title="Editar Ocorrência"
                          >
                            <Edit size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleSingleRowDelete(e, r)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors"
                            title="Excluir Ocorrência"
                          >
                            <Trash2 size={14} />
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

        {/* Footer & Pagination */}
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
          <div>
            Total de registros: <span className="font-bold text-slate-900 dark:text-slate-100">{filteredRecords.length}</span> (de {records.length} no sistema)
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="font-semibold">
              Página {currentPage} de {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Floating Action Bar on Footer when items are checked */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900/95 backdrop-blur-md text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-rose-500/40 flex flex-wrap items-center justify-between gap-4 max-w-4xl w-[94%] animate-in slide-in-from-bottom-5 duration-200">
          {/* Left Info Badge */}
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-xl bg-rose-600/30 text-rose-400 border border-rose-500/40 flex items-center justify-center font-mono font-bold text-sm">
              {selectedIds.length}
            </span>
            <div>
              <div className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                <span>{selectedIds.length === 1 ? '1 Ocorrência Selecionada' : `${selectedIds.length} Ocorrências Selecionadas`}</span>
              </div>
              <div className="text-[11px] text-slate-400 truncate max-w-[280px]">
                {singleSelectedRecord ? `[${singleSelectedRecord.tipo}] ${singleSelectedRecord.numRegistro} • ${singleSelectedRecord.emitente}` : 'Ações em lote para qualidade e auditoria'}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* If Single Item Selected: Individual Actions */}
            {singleSelectedRecord && (
              <>
                <button
                  type="button"
                  onClick={() => onSelectRecordToEdit(singleSelectedRecord)}
                  className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-rose-600/20"
                  title="Editar Ocorrência no Formulário"
                >
                  <Edit size={13} />
                  <span>Editar</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectRecordToReport(singleSelectedRecord)}
                  className="px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-teal-700/20"
                  title="Visualizar Relatório de Impressão"
                >
                  <FileText size={13} />
                  <span>Relatório</span>
                </button>
              </>
            )}

            {/* Mudar Etapa / Status (Single & Multiple) */}
            <button
              type="button"
              onClick={() => setIsStageModalOpen(true)}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 border border-amber-500/30 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Alterar Etapa Kanban do(s) item(ns) selecionado(s)"
            >
              <SlidersHorizontal size={13} />
              <span>{selectedIds.length === 1 ? 'Mudar Etapa' : 'Mudar Etapa em Lote'}</span>
            </button>

            {/* Export Selected CSV (Multiple) */}
            {selectedIds.length > 1 && (
              <button
                type="button"
                onClick={handleExportSelectedCSV}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Exportar registros selecionados para CSV"
              >
                <Download size={13} />
                <span>Exportar CSV ({selectedIds.length})</span>
              </button>
            )}

            {/* Delete / Move to Trash */}
            <button
              type="button"
              onClick={handleBatchDeleteTrigger}
              className="px-3.5 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 active:bg-rose-800 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-rose-700/30"
              title="Excluir definitivamente do banco de dados"
            >
              <Trash2 size={13} />
              <span>{selectedIds.length === 1 ? 'Excluir' : `Excluir (${selectedIds.length})`}</span>
            </button>

            {/* Deselect (X) */}
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer ml-1"
              title="Desmarcar todos"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Modal for Batch / Single Stage Change */}
      {isStageModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-rose-500/40 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden text-slate-100 animate-in zoom-in-95 duration-200">
            <div className="bg-slate-950 p-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-rose-600/30 text-rose-400 border border-rose-500/40">
                  <SlidersHorizontal size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">Alterar Etapa do Fluxo</h3>
                  <p className="text-[11px] text-slate-400">
                    {selectedIds.length === 1 ? 'Atualizar etapa desta ocorrência' : `Atualizar etapa de ${selectedIds.length} ocorrências`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsStageModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Selecione a Nova Etapa
                </label>
                <div className="space-y-2">
                  {[
                    { id: 'aberto_tratamento', label: '1. Aberto para Tratamento', desc: 'Registro inicial / aguardando ação' },
                    { id: 'analise_causa', label: '2. Análise de Causa-Raiz', desc: 'Investigação 5 Porquês / Ishikawa' },
                    { id: 'verificacao_eficacia_1', label: '3. Verificação de Eficácia 1', desc: '1º ciclo de verificação' },
                    { id: 'verificacao_eficacia_2', label: '4. Verificação de Eficácia 2', desc: '2º ciclo de verificação' },
                    { id: 'concluidas', label: '5. Concluídas', desc: 'Ações implementadas com sucesso' },
                    { id: 'encerradas', label: '6. Encerradas', desc: 'Processo finalizado e arquivado' },
                  ].map(stage => (
                    <label
                      key={stage.id}
                      className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                        targetStage === stage.id
                          ? 'bg-rose-950/30 border-rose-500/60 text-white'
                          : 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <input
                        type="radio"
                        name="stage"
                        value={stage.id}
                        checked={targetStage === stage.id}
                        onChange={() => setTargetStage(stage.id as NcAcKanbanStage)}
                        className="mt-0.5 text-rose-600 focus:ring-rose-500"
                      />
                      <div>
                        <div className="text-xs font-bold">{stage.label}</div>
                        <div className="text-[10px] text-slate-400">{stage.desc}</div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsStageModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleApplyBatchStage}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 cursor-pointer flex items-center gap-1.5 shadow-md shadow-rose-600/30"
              >
                <Check size={14} />
                <span>Confirmar e Atualizar ({selectedIds.length})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação Homologado com Backdrop Blur */}
      {modalConfirm.isOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/50">
                <Trash2 size={24} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {modalConfirm.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Gestão da Qualidade e Ocorrências
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {modalConfirm.description}
            </p>

            <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setModalConfirm(prev => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={modalConfirm.onConfirm}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-sm transition-all cursor-pointer"
              >
                {modalConfirm.confirmText || 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

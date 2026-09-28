import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Filter,
  Download,
  Printer,
  Trash2,
  Edit2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Flame,
  Calendar,
  User,
  Building2,
  Tag,
  Info,
  X,
  Sparkles,
  Layers,
  ArrowUpDown,
  CheckCheck,
  LayoutGrid,
  List
} from 'lucide-react';
import {
  ActionItem,
  PlanoSector,
  PlanoCategory,
  PlanoPriority,
  PlanoStatus,
  PlanoFilterState,
  PlanoCadastrosConfig
} from '../types';
import { SECTORS, CATEGORIES, PRIORITIES, STATUSES } from '../mockData';
import { calculateActionStats } from '../utils';
import { useData } from '../../../context/DataContext';

interface Props {
  actions: ActionItem[];
  collaboratorsList?: string[];
  cadastrosConfig?: PlanoCadastrosConfig;
  onAddAction: (action: ActionItem) => void;
  onUpdateAction: (action: ActionItem) => void;
  onDeleteAction: (id: number) => void;
  onBatchDeleteActions?: (ids: number[]) => void;
  isNewModalOpen?: boolean;
  setIsNewModalOpen?: (open: boolean) => void;
}

const PRIORITY_BADGES: Record<string, { bg: string; text: string; border: string }> = {
  Crítica: { bg: 'bg-red-100 dark:bg-red-950/60', text: 'text-red-800 dark:text-red-300', border: 'border-red-300 dark:border-red-800' },
  Alta: { bg: 'bg-orange-100 dark:bg-orange-950/60', text: 'text-orange-800 dark:text-orange-300', border: 'border-orange-300 dark:border-orange-800' },
  Média: { bg: 'bg-amber-100 dark:bg-amber-950/60', text: 'text-amber-800 dark:text-amber-300', border: 'border-amber-300 dark:border-amber-800' },
  Baixa: { bg: 'bg-emerald-100 dark:bg-emerald-950/60', text: 'text-emerald-800 dark:text-emerald-300', border: 'border-emerald-300 dark:border-emerald-800' }
};

const getPriorityBadge = (p: string) => {
  return PRIORITY_BADGES[p] || {
    bg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-700 dark:text-slate-300',
    border: 'border-slate-300 dark:border-slate-700'
  };
};

export const PlanoApontamentoTab: React.FC<Props> = ({
  actions,
  collaboratorsList,
  cadastrosConfig,
  onAddAction,
  onUpdateAction,
  onDeleteAction,
  onBatchDeleteActions,
  isNewModalOpen: externalModalOpen,
  setIsNewModalOpen: externalSetModalOpen
}) => {
  const activeSectors = cadastrosConfig?.setores || SECTORS;
  const activeCategories = cadastrosConfig?.categorias || CATEGORIES;
  const activePriorities = cadastrosConfig?.prioridades || PRIORITIES;
  const activeStatuses = cadastrosConfig?.status || STATUSES;

  const { users } = useData();
  const availableCollaborators = useMemo(() => {
    const fromCadastros = cadastrosConfig?.colaboradores || [];
    const fromUsers = (users || []).map(u => u.username || u.email).filter(Boolean);
    const combined = [...fromCadastros, ...(collaboratorsList || []), ...fromUsers];
    return Array.from(new Set(combined.map(c => c.trim()).filter(Boolean)));
  }, [cadastrosConfig?.colaboradores, collaboratorsList, users]);

  // Modal State
  const [internalModalOpen, setInternalModalOpen] = useState(false);
  const isModalOpen = externalModalOpen !== undefined ? externalModalOpen : internalModalOpen;
  const setModalOpen = externalSetModalOpen || setInternalModalOpen;

  // Selection State for Batch Actions
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [isBatchDeleteModalOpen, setIsBatchDeleteModalOpen] = useState(false);

  // View Mode: 'table' ou 'cards'
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  // Edit Action State
  const [editingAction, setEditingAction] = useState<ActionItem | null>(null);

  // Filters State
  const [filters, setFilters] = useState<PlanoFilterState>({
    setor: 'TODOS',
    categoria: 'TODOS',
    prioridade: 'TODOS',
    status: 'TODOS',
    responsavel: 'TODOS',
    termoBusca: ''
  });

  // Sort State
  const [sortBy, setSortBy] = useState<'id' | 'prazo' | 'prioridade' | 'status'>('id');
  const [sortAsc, setSortAsc] = useState(true);

  // New Action Form State (5W2H)
  const [formData, setFormData] = useState<{
    dataInicio: string;
    setor: PlanoSector;
    categoria: PlanoCategory;
    pendencia: string;
    porQue: string;
    onde: string;
    descAcao: string;
    quantoCusta: number | '';
    prioridade: PlanoPriority;
    responsavel: string;
    prazo: string;
    status: PlanoStatus;
    observacao: string;
  }>({
    dataInicio: new Date().toISOString().split('T')[0],
    setor: 'Armazém',
    categoria: 'Processo',
    pendencia: '',
    porQue: '',
    onde: '',
    descAcao: '',
    quantoCusta: '',
    prioridade: 'Alta',
    responsavel: '',
    prazo: '',
    status: 'Em Andamento',
    observacao: ''
  });

  // Filtered & Sorted Actions
  const filteredActions = useMemo(() => {
    const list = actions.filter(item => {
      if (filters.setor !== 'TODOS' && item.setor !== filters.setor) return false;
      if (filters.categoria !== 'TODOS' && item.categoria !== filters.categoria) return false;
      if (filters.prioridade !== 'TODOS' && item.prioridade !== filters.prioridade) return false;
      if (filters.status !== 'TODOS' && item.status !== filters.status) return false;
      if (filters.responsavel !== 'TODOS' && item.responsavel !== filters.responsavel) return false;
      if (filters.termoBusca.trim()) {
        const query = filters.termoBusca.toLowerCase();
        const matchP = item.pendencia.toLowerCase().includes(query);
        const matchA = item.descAcao.toLowerCase().includes(query);
        const matchR = item.responsavel.toLowerCase().includes(query);
        const matchO = (item.observacao || '').toLowerCase().includes(query);
        const matchId = String(item.id).includes(query);
        if (!matchP && !matchA && !matchR && !matchO && !matchId) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'id') {
        return sortAsc ? a.id - b.id : b.id - a.id;
      }
      if (sortBy === 'prazo') {
        return sortAsc ? a.prazo.localeCompare(b.prazo) : b.prazo.localeCompare(a.prazo);
      }
      if (sortBy === 'prioridade') {
        const pOrder: Record<PlanoPriority, number> = { Crítica: 4, Alta: 3, Média: 2, Baixa: 1 };
        return sortAsc ? pOrder[a.prioridade] - pOrder[b.prioridade] : pOrder[b.prioridade] - pOrder[a.prioridade];
      }
      if (sortBy === 'status') {
        return sortAsc ? a.status.localeCompare(b.status) : b.status.localeCompare(a.status);
      }
      return 0;
    });
  }, [actions, filters, sortBy, sortAsc]);

  const isAllSelected = filteredActions.length > 0 && filteredActions.every(a => selectedIds.includes(a.id));
  const isSomeSelected = filteredActions.some(a => selectedIds.includes(a.id)) && !isAllSelected;

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredActions.map(a => a.id));
    }
  };

  const handleToggleSelectRow = (id: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const singleSelectedAction = useMemo(() => {
    if (selectedIds.length === 1) {
      return actions.find(a => a.id === selectedIds[0]);
    }
    return null;
  }, [selectedIds, actions]);

  const handleBatchToggleComplete = () => {
    selectedIds.forEach(id => {
      const act = actions.find(a => a.id === id);
      if (act) {
        onUpdateAction({
          ...act,
          status: act.status === 'Concluído' ? 'Em Andamento' : 'Concluído',
          dataConcluida: act.status === 'Concluído' ? undefined : new Date().toISOString().split('T')[0]
        });
      }
    });
    setSelectedIds([]);
  };

  const handleConfirmBatchDelete = () => {
    if (onBatchDeleteActions) {
      onBatchDeleteActions(selectedIds);
    } else {
      selectedIds.forEach(id => onDeleteAction(id));
    }
    setSelectedIds([]);
    setIsBatchDeleteModalOpen(false);
  };

  // Handle Save New
  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.pendencia.trim() || !formData.descAcao.trim() || !formData.prazo) {
      alert('Por favor preencha a Pendência, a Descrição da Ação e o Prazo.');
      return;
    }

    const nextId = actions.length > 0 ? Math.max(...actions.map(a => a.id)) + 1 : 1;

    const newAction: ActionItem = {
      id: nextId,
      dataInicio: formData.dataInicio,
      setor: formData.setor,
      categoria: formData.categoria,
      pendencia: formData.pendencia.trim(),
      porQue: formData.porQue.trim() || undefined,
      onde: formData.onde.trim() || undefined,
      descAcao: formData.descAcao.trim(),
      quantoCusta: formData.quantoCusta === '' ? undefined : Number(formData.quantoCusta),
      prioridade: formData.prioridade,
      responsavel: formData.responsavel,
      prazo: formData.prazo,
      status: formData.status,
      observacao: formData.observacao.trim()
    };

    onAddAction(newAction);
    setModalOpen(false);
    // Reset Form
    setFormData({
      dataInicio: new Date().toISOString().split('T')[0],
      setor: 'Armazém',
      categoria: 'Processo',
      pendencia: '',
      porQue: '',
      onde: '',
      descAcao: '',
      quantoCusta: '',
      prioridade: 'Alta',
      responsavel: '',
      prazo: '',
      status: 'Em Andamento',
      observacao: ''
    });
  };

  // Handle Edit Submit
  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAction) return;

    onUpdateAction(editingAction);
    setEditingAction(null);
  };

  // Quick Toggle Concluído
  const handleQuickComplete = (item: ActionItem) => {
    const isNowCompleted = item.status !== 'Concluído';
    const updated: ActionItem = {
      ...item,
      status: isNowCompleted ? 'Concluído' : 'Em Andamento',
      dataConcluida: isNowCompleted ? new Date().toISOString().split('T')[0] : undefined
    };
    onUpdateAction(updated);
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = [
      'ID',
      'Data Início',
      'Setor',
      'Categoria',
      'Pendência (Problema)',
      'Descrição da Ação (5W2H)',
      'Prioridade',
      'Responsável',
      'Prazo',
      'Data Conclusão',
      'Tempo de Conclusão',
      'Alerta de Prazo',
      'Status',
      'Observação'
    ];

    const rows = filteredActions.map(a => {
      const stats = calculateActionStats(a);
      return [
        a.id,
        a.dataInicio,
        `"${a.setor}"`,
        `"${a.categoria}"`,
        `"${a.pendencia.replace(/"/g, '""')}"`,
        `"${a.descAcao.replace(/"/g, '""')}"`,
        a.prioridade,
        `"${a.responsavel}"`,
        a.prazo,
        a.dataConcluida || '',
        `"${stats.tempoTexto}"`,
        `"${stats.alertaTexto}"`,
        a.status,
        `"${(a.observacao || '').replace(/"/g, '""')}"`
      ].join(';');
    });

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Plano_de_Acao_Melhoria_Continua_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Top Filter & Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col gap-4">
        {/* Row 1: Search, Sector, Category, Priority, Status */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Buscar por ID, pendência, ação, responsável..."
              value={filters.termoBusca}
              onChange={(e) => setFilters(prev => ({ ...prev, termoBusca: e.target.value }))}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Quick Action Buttons */}
          <div className="flex items-center gap-2">
            {/* View Mode Toggle */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Visualização em Lista / Tabela"
              >
                <List size={14} />
                <span>Lista / Tabela</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Visualização em Grade de Cards"
              >
                <LayoutGrid size={14} />
                <span>Grade (Cards)</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl flex items-center gap-1.5 transition-colors border border-slate-200 dark:border-slate-700 cursor-pointer"
              title="Exportar plano para CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Exportar</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl flex items-center gap-1.5 transition-colors border border-slate-200 dark:border-slate-700 cursor-pointer print:hidden"
              title="Imprimir relatório"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Imprimir</span>
            </button>

            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl flex items-center gap-1.5 shadow-sm shadow-indigo-600/30 transition-transform active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nova Ação</span>
            </button>
          </div>
        </div>

        {/* Row 2: Secondary Dropdowns (Setor, Categoria, Prioridade, Status, Responsável) */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/60 text-xs">
          {/* Setor */}
          <select
            value={filters.setor}
            onChange={(e) => setFilters(prev => ({ ...prev, setor: e.target.value as any }))}
            className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
          >
            <option value="TODOS">Setor: Todos ({activeSectors.length})</option>
            {activeSectors.map(s => <option key={s} value={s}>{s}</option>)}
          </select>

          {/* Categoria */}
          <select
            value={filters.categoria}
            onChange={(e) => setFilters(prev => ({ ...prev, categoria: e.target.value as any }))}
            className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
          >
            <option value="TODOS">Categoria: Todas ({activeCategories.length})</option>
            {activeCategories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>

          {/* Prioridade */}
          <select
            value={filters.prioridade}
            onChange={(e) => setFilters(prev => ({ ...prev, prioridade: e.target.value as any }))}
            className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
          >
            <option value="TODOS">Prioridade: Todas</option>
            {activePriorities.map(p => <option key={p} value={p}>{p}</option>)}
          </select>

          {/* Status */}
          <select
            value={filters.status}
            onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value as any }))}
            className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
          >
            <option value="TODOS">Status: Todos</option>
            {activeStatuses.map(st => <option key={st} value={st}>{st}</option>)}
          </select>

          {/* Responsável */}
          <select
            value={filters.responsavel}
            onChange={(e) => setFilters(prev => ({ ...prev, responsavel: e.target.value }))}
            className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
          >
            <option value="TODOS">Responsável: Todos</option>
            {availableCollaborators.map(colab => <option key={colab} value={colab}>{colab}</option>)}
          </select>

          {/* Logic to show clear button if needed */}
          {(filters.setor !== 'TODOS' || filters.categoria !== 'TODOS' || filters.prioridade !== 'TODOS' || filters.status !== 'TODOS' || filters.termoBusca !== '' || filters.responsavel !== 'TODOS') && (
            <button
              type="button"
              onClick={() => setFilters({ setor: 'TODOS', categoria: 'TODOS', prioridade: 'TODOS', status: 'TODOS', termoBusca: '', responsavel: 'TODOS' })}
              className="px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:text-rose-700 dark:text-rose-400 flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Limpar Filtros</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Action Plan Master Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Grade Mestra de Ações e Pendências (5W2H)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Total de <strong>{filteredActions.length}</strong> ações correspondentes aos critérios
            </p>
          </div>
        </div>

        {viewMode === 'table' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-3 w-12 text-center">
                    <input 
                      type="checkbox"
                      checked={isAllSelected}
                      ref={el => { if (el) el.indeterminate = isSomeSelected; }}
                      onChange={handleToggleSelectAll}
                      disabled={filteredActions.length === 0}
                      className="w-4 h-4 rounded border-slate-400 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      title="Selecionar Todos"
                    />
                  </th>
                  <th className="py-3 px-3 w-12 text-center">ID</th>
                  <th className="py-3 px-3">Início</th>
                  <th className="py-3 px-3">Setor</th>
                  <th className="py-3 px-3">Categoria</th>
                  <th className="py-3 px-4 min-w-[220px]">Pendência (Problema)</th>
                  <th className="py-3 px-4 min-w-[240px]">Descrição da Ação (5W2H)</th>
                  <th className="py-3 px-3">Prioridade</th>
                  <th className="py-3 px-3">Responsável</th>
                  <th className="py-3 px-3">Prazo</th>
                  <th className="py-3 px-3">Tempo / Resolução</th>
                  <th className="py-3 px-3">Alerta de Prazo</th>
                  <th className="py-3 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {filteredActions.map(item => {
                  const stats = calculateActionStats(item);
                  const isConcluido = item.status === 'Concluído';
                  const isSelected = selectedIds.includes(item.id);

                  return (
                    <tr
                      key={item.id}
                      onClick={() => handleToggleSelectRow(item.id)}
                      className={`cursor-pointer transition-colors select-none ${
                        isSelected 
                          ? 'bg-indigo-500/10 dark:bg-indigo-950/30' 
                          : stats.isAtrasado ? 'bg-rose-50/30 dark:bg-rose-950/20' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-3 px-3 text-center" onClick={e => e.stopPropagation()}>
                        <input 
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectRow(item.id)}
                          className="w-4 h-4 rounded border-slate-400 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                      </td>

                      {/* ID */}
                      <td className="py-3 px-3 font-mono font-bold text-center text-slate-900 dark:text-white">
                        #{item.id}
                      </td>

                      {/* Data Início */}
                      <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                        {item.dataInicio}
                      </td>

                      {/* Setor */}
                      <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {item.setor}
                      </td>

                      {/* Categoria */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded text-[10px] font-medium border border-slate-200 dark:border-slate-700">
                          {item.categoria}
                        </span>
                      </td>

                      {/* Pendência */}
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                        <div>{item.pendencia}</div>
                        {item.observacao && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 italic mt-0.5">
                            Obs: {item.observacao}
                          </div>
                        )}
                      </td>

                      {/* Desc. Ação */}
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                        {item.descAcao}
                      </td>

                      {/* Prioridade */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        {(() => {
                          const pBadge = getPriorityBadge(item.prioridade);
                          return (
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${pBadge.bg} ${pBadge.text} ${pBadge.border}`}>
                              {item.prioridade}
                            </span>
                          );
                        })()}
                      </td>

                      {/* Responsável */}
                      <td className="py-3 px-3 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {item.responsavel}
                      </td>

                      {/* Prazo */}
                      <td className="py-3 px-3 font-mono font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {item.prazo}
                        {item.dataConcluida && (
                          <span className="block text-[10px] text-emerald-600 dark:text-emerald-400">
                            Entregue: {item.dataConcluida}
                          </span>
                        )}
                      </td>

                      {/* Tempo de Conclusão */}
                      <td className="py-3 px-3 text-[11px] font-mono whitespace-nowrap">
                        <span className={stats.isAtrasado ? 'text-rose-600 font-bold' : isConcluido ? 'text-emerald-600 font-medium' : 'text-slate-600 dark:text-slate-400'}>
                          {stats.tempoTexto}
                        </span>
                      </td>

                      {/* Alerta de Prazo */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          stats.alertaPrazo === 'concluido'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : stats.alertaPrazo === 'atrasado'
                            ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 font-black animate-pulse'
                            : stats.alertaPrazo === 'vence_breve'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                        }`}>
                          {stats.alertaTexto}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-3 text-center whitespace-nowrap" onClick={e => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => handleQuickComplete(item)}
                          title="Clique para alternar Concluído"
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 transition-transform hover:scale-105 cursor-pointer ${
                            isConcluido
                              ? 'bg-emerald-600 text-white'
                              : item.status === 'Em Andamento'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-300 dark:border-blue-800'
                              : item.status === 'Atrasado'
                              ? 'bg-red-600 text-white'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {isConcluido && <CheckCircle2 className="w-3 h-3" />}
                          {item.status}
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {filteredActions.length === 0 && (
                  <tr>
                    <td colSpan={13} className="py-8 text-center text-slate-400 text-xs">
                      Nenhuma ação encontrada com os filtros aplicados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* MODO GRADE DE CARDS */
          <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredActions.map(item => {
              const stats = calculateActionStats(item);
              const isConcluido = item.status === 'Concluído';
              const isSelected = selectedIds.includes(item.id);

              return (
                <div
                  key={item.id}
                  onClick={() => handleToggleSelectRow(item.id)}
                  className={`rounded-2xl border transition-all p-4.5 flex flex-col justify-between cursor-pointer select-none ${
                    isSelected
                      ? 'bg-indigo-50/50 dark:bg-indigo-950/40 border-indigo-400 dark:border-indigo-600 shadow-md ring-2 ring-indigo-500/20'
                      : stats.isAtrasado
                      ? 'bg-rose-50/20 dark:bg-rose-950/20 border-rose-300 dark:border-rose-900/60'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-xs'
                  }`}
                >
                  <div>
                    {/* Header Card */}
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectRow(item.id)}
                          onClick={e => e.stopPropagation()}
                          className="w-4 h-4 rounded border-slate-400 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                        <span className="font-mono font-black text-xs px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded">
                          #{item.id}
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                          {item.categoria}
                        </span>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getPriorityBadge(item.prioridade).bg} ${getPriorityBadge(item.prioridade).text} ${getPriorityBadge(item.prioridade).border}`}>
                        {item.prioridade}
                      </span>
                    </div>

                    {/* Content */}
                    <div className="space-y-2">
                      <div>
                        <div className="text-[10px] font-bold uppercase text-slate-400">Pendência</div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                          {item.pendencia}
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] font-bold uppercase text-slate-400">Ação Operacional</div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 leading-snug line-clamp-3">
                          {item.descAcao}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Footer Info */}
                  <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <div className="flex items-center gap-1 font-medium">
                        <Building2 size={12} className="text-slate-400" />
                        <span className="truncate max-w-[120px]">{item.setor}</span>
                      </div>
                      <div className="flex items-center gap-1 font-medium">
                        <User size={12} className="text-slate-400" />
                        <span className="truncate max-w-[120px]">{item.responsavel}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div className="flex items-center gap-1 font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        <Calendar size={12} className="text-slate-400" />
                        <span>{item.prazo}</span>
                      </div>

                      <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setEditingAction(item)}
                          className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="Editar ação"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickComplete(item)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 transition-transform hover:scale-105 cursor-pointer ${
                            isConcluido
                              ? 'bg-emerald-600 text-white'
                              : item.status === 'Em Andamento'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-300 dark:border-blue-800'
                              : item.status === 'Atrasado'
                              ? 'bg-red-600 text-white'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {isConcluido && <CheckCircle2 className="w-3 h-3" />}
                          {item.status}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            {filteredActions.length === 0 && (
              <div className="col-span-full py-12 text-center text-slate-400 text-xs">
                Nenhuma ação encontrada com os filtros aplicados.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Batch Action Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-slate-700 flex flex-wrap items-center justify-between gap-4 max-w-2xl w-[92%] animate-in slide-in-from-bottom-5 duration-200">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-lg bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center font-mono font-bold text-xs">
              {selectedIds.length}
            </span>
            <div>
              <div className="text-xs font-black uppercase tracking-wide">
                {selectedIds.length} {selectedIds.length === 1 ? 'Ação Selecionada' : 'Ações Selecionadas'}
              </div>
              {singleSelectedAction && (
                <div className="text-[11px] text-slate-400 font-mono">
                  #{singleSelectedAction.id} • {singleSelectedAction.setor} ({singleSelectedAction.responsavel})
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Single Edit Button */}
            {singleSelectedAction && (
              <button
                type="button"
                onClick={() => setEditingAction(singleSelectedAction)}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md"
                title="Editar esta ação"
              >
                <Edit2 size={13} />
                <span>Editar Ação</span>
              </button>
            )}

            {/* Batch Toggle Complete */}
            <button
              type="button"
              onClick={handleBatchToggleComplete}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md"
              title="Alternar conclusão para todas as ações selecionadas"
            >
              <CheckCheck size={13} />
              <span>Concluir ({selectedIds.length})</span>
            </button>

            {/* Batch Delete Button */}
            <button
              type="button"
              onClick={() => setIsBatchDeleteModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-rose-600/20"
              title="Excluir ações selecionadas"
            >
              <Trash2 size={13} />
              <span>Excluir</span>
            </button>

            {/* Clear Selection */}
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer ml-1"
              title="Desmarcar todas"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Modal de Confirmação de Exclusão em Lote */}
      {isBatchDeleteModalOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in"
          onClick={() => setIsBatchDeleteModalOpen(false)}
        >
          <div 
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 max-w-md w-full shadow-2xl space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-rose-100 dark:bg-rose-950/50 text-rose-600">
                <Trash2 size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Confirmar Exclusão ({selectedIds.length})
                </h3>
                <p className="text-xs text-slate-500">
                  As ações selecionadas serão removidas do plano.
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              Tem certeza que deseja excluir as <strong>{selectedIds.length}</strong> ações selecionadas?
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsBatchDeleteModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmBatchDelete}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Trash2 size={14} /> Excluir Definitivamente
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Nova Ação (5W2H) */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto" onClick={() => setModalOpen(false)}>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5 my-8" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-indigo-500/10 text-indigo-600 rounded-lg">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Registrar Nova Ação — Melhoria Contínua (5W2H)
                  </h3>
                  <p className="text-xs text-slate-400">Atribuição de pendência, causa, dono e prazo</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Data Início */}
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Data de Início *
                  </label>
                  <input
                    type="date"
                    value={formData.dataInicio}
                    onChange={(e) => setFormData(prev => ({ ...prev, dataInicio: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-slate-100"
                    required
                  />
                </div>

                {/* Setor */}
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Setor ({activeSectors.length}) *
                  </label>
                  <select
                    value={formData.setor}
                    onChange={(e) => setFormData(prev => ({ ...prev, setor: e.target.value as PlanoSector }))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-slate-100"
                  >
                    {activeSectors.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                {/* Categoria */}
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Categoria ({activeCategories.length}) *
                  </label>
                  <select
                    value={formData.categoria}
                    onChange={(e) => setFormData(prev => ({ ...prev, categoria: e.target.value as PlanoCategory }))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-slate-100"
                  >
                    {activeCategories.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Pendência (O quê) */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Pendência / O quê (Problema Identificado) *
                </label>
                <textarea
                  rows={2}
                  placeholder="Descreva o desvio, não conformidade, gargalo ou oportunidade de melhoria..."
                  value={formData.pendencia}
                  onChange={(e) => setFormData(prev => ({ ...prev, pendencia: e.target.value }))}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-slate-100"
                  required
                />
              </div>

              {/* 5W2H: Por que & Onde */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Por quê (Causa Raiz / Justificativa)
                  </label>
                  <input
                    type="text"
                    placeholder="Motivo da ocorrência ou ganho esperado..."
                    value={formData.porQue}
                    onChange={(e) => setFormData(prev => ({ ...prev, porQue: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Onde (Localização / Linha / Máquina)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Silo 03, Moega de Recebimento, Linha 2..."
                    value={formData.onde}
                    onChange={(e) => setFormData(prev => ({ ...prev, onde: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {/* Desc. Ação (Como / O que será feito) */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Como (Descrição da Ação / Método) *
                </label>
                <textarea
                  rows={2}
                  placeholder="Detalhamento da ação corretiva, aquisição, procedimento ou treinamento..."
                  value={formData.descAcao}
                  onChange={(e) => setFormData(prev => ({ ...prev, descAcao: e.target.value }))}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-slate-100"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                {/* Prioridade */}
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Prioridade *
                  </label>
                  <select
                    value={formData.prioridade}
                    onChange={(e) => setFormData(prev => ({ ...prev, prioridade: e.target.value as PlanoPriority }))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-slate-100 font-semibold"
                  >
                    {activePriorities.map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>

                {/* Responsável (Quem) */}
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Quem (Dono) *
                  </label>
                  <select
                    value={formData.responsavel}
                    onChange={(e) => setFormData(prev => ({ ...prev, responsavel: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-slate-100"
                    required
                  >
                    <option value="">Selecione o responsável...</option>
                    {availableCollaborators.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                {/* Prazo (Quando) */}
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Quando (Prazo) *
                  </label>
                  <input
                    type="date"
                    value={formData.prazo}
                    onChange={(e) => setFormData(prev => ({ ...prev, prazo: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-slate-100 font-mono"
                    required
                  />
                </div>

                {/* Quanto Custa (How Much R$) */}
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Quanto (R$)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={formData.quantoCusta}
                    onChange={(e) => setFormData(prev => ({ ...prev, quantoCusta: e.target.value === '' ? '' : Number(e.target.value) }))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>

                {/* Status */}
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Status Inicial *
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as PlanoStatus }))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-slate-100 font-bold"
                  >
                    {activeStatuses.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Observação */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Observações / Histórico
                </label>
                <input
                  type="text"
                  placeholder="Informações adicionais, fornecedores, orçamento aprovado..."
                  value={formData.observacao}
                  onChange={(e) => setFormData(prev => ({ ...prev, observacao: e.target.value }))}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Salvar Ação
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Editar Ação */}
      {editingAction && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto" onClick={() => setEditingAction(null)}>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5 my-8" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-indigo-500/10 text-indigo-600 rounded-lg">
                  <Edit2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Editar Ação #{editingAction.id} — {editingAction.setor}
                  </h3>
                  <p className="text-xs text-slate-400">Atualizar status, datas e observações</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingAction(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Setor</label>
                  <select
                    value={editingAction.setor}
                    onChange={(e) => setEditingAction({ ...editingAction, setor: e.target.value as PlanoSector })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5"
                  >
                    {activeSectors.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Categoria</label>
                  <select
                    value={editingAction.categoria}
                    onChange={(e) => setEditingAction({ ...editingAction, categoria: e.target.value as PlanoCategory })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5"
                  >
                    {activeCategories.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Prioridade</label>
                  <select
                    value={editingAction.prioridade}
                    onChange={(e) => setEditingAction({ ...editingAction, prioridade: e.target.value as PlanoPriority })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 font-bold"
                  >
                    {activePriorities.map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Pendência (O quê)</label>
                <textarea
                  rows={2}
                  value={editingAction.pendencia}
                  onChange={(e) => setEditingAction({ ...editingAction, pendencia: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5"
                  required
                />
              </div>

              {/* 5W2H: Por que & Onde */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Por quê (Causa Raiz)
                  </label>
                  <input
                    type="text"
                    value={editingAction.porQue || ''}
                    onChange={(e) => setEditingAction({ ...editingAction, porQue: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Onde (Localização / Máquina)
                  </label>
                  <input
                    type="text"
                    value={editingAction.onde || ''}
                    onChange={(e) => setEditingAction({ ...editingAction, onde: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Como (Descrição da Ação)</label>
                <textarea
                  rows={2}
                  value={editingAction.descAcao}
                  onChange={(e) => setEditingAction({ ...editingAction, descAcao: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Responsável</label>
                  <select
                    value={editingAction.responsavel}
                    onChange={(e) => setEditingAction({ ...editingAction, responsavel: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5"
                  >
                    <option value="">Selecione o responsável...</option>
                    {availableCollaborators.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Prazo</label>
                  <input
                    type="date"
                    value={editingAction.prazo}
                    onChange={(e) => setEditingAction({ ...editingAction, prazo: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Custo (R$)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={editingAction.quantoCusta !== undefined ? editingAction.quantoCusta : ''}
                    onChange={(e) => setEditingAction({ ...editingAction, quantoCusta: e.target.value === '' ? undefined : Number(e.target.value) })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Status</label>
                  <select
                    value={editingAction.status}
                    onChange={(e) => {
                      const newSt = e.target.value as PlanoStatus;
                      setEditingAction({
                        ...editingAction,
                        status: newSt,
                        dataConcluida: newSt === 'Concluído' ? (editingAction.dataConcluida || new Date().toISOString().split('T')[0]) : undefined
                      });
                    }}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 font-bold"
                  >
                    {activeStatuses.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Conclusão</label>
                  <input
                    type="date"
                    value={editingAction.dataConcluida || ''}
                    onChange={(e) => setEditingAction({ ...editingAction, dataConcluida: e.target.value || undefined })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 font-mono"
                  />
                </div>
              </div>

              {/* PDCA Check: Validação de Eficácia da Ação */}
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 text-xs">
                    <CheckCircle2 size={15} className="text-emerald-500" />
                    Validação de Eficácia da Ação (Ciclo PDCA)
                  </span>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingAction.validacaoEficacia?.avaliada || false}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setEditingAction({
                          ...editingAction,
                          validacaoEficacia: {
                            avaliada: checked,
                            eficaz: checked ? (editingAction.validacaoEficacia?.eficaz ?? true) : false,
                            dataValidacao: checked ? (editingAction.validacaoEficacia?.dataValidacao || new Date().toISOString().split('T')[0]) : undefined,
                            avaliador: editingAction.validacaoEficacia?.avaliador || '',
                            parecer: editingAction.validacaoEficacia?.parecer || ''
                          }
                        });
                      }}
                      className="rounded text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">Auditoria Realizada</span>
                  </label>
                </div>

                {editingAction.validacaoEficacia?.avaliada && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-700 text-xs">
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-slate-500 mb-0.5">Resultado</label>
                      <select
                        value={editingAction.validacaoEficacia.eficaz ? 'SIM' : 'NAO'}
                        onChange={(e) => {
                          setEditingAction({
                            ...editingAction,
                            validacaoEficacia: {
                              ...editingAction.validacaoEficacia!,
                              eficaz: e.target.value === 'SIM'
                            }
                          });
                        }}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded p-1.5 font-bold"
                      >
                        <option value="SIM">✓ Ação Eficaz (Problema Eliminado)</option>
                        <option value="NAO">✗ Ineficaz (Reabrir ou Novo Plano)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-slate-500 mb-0.5">Avaliador Responsável</label>
                      <input
                        type="text"
                        value={editingAction.validacaoEficacia.avaliador || ''}
                        onChange={(e) => {
                          setEditingAction({
                            ...editingAction,
                            validacaoEficacia: {
                              ...editingAction.validacaoEficacia!,
                              avaliador: e.target.value
                            }
                          });
                        }}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded p-1.5"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-slate-500 mb-0.5">Data da Verificação</label>
                      <input
                        type="date"
                        value={editingAction.validacaoEficacia.dataValidacao || ''}
                        onChange={(e) => {
                          setEditingAction({
                            ...editingAction,
                            validacaoEficacia: {
                              ...editingAction.validacaoEficacia!,
                              dataValidacao: e.target.value
                            }
                          });
                        }}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded p-1.5 font-mono"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] uppercase font-bold text-slate-500 mb-0.5">Parecer da Auditoria / Evidências</label>
                      <input
                        type="text"
                        placeholder="Ex: Acompanhado por 15 dias sem novas reincidências de falha..."
                        value={editingAction.validacaoEficacia.parecer || ''}
                        onChange={(e) => {
                          setEditingAction({
                            ...editingAction,
                            validacaoEficacia: {
                              ...editingAction.validacaoEficacia!,
                              parecer: e.target.value
                            }
                          });
                        }}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded p-1.5"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Observações</label>
                <input
                  type="text"
                  value={editingAction.observacao || ''}
                  onChange={(e) => setEditingAction({ ...editingAction, observacao: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingAction(null)}
                  className="px-4 py-2.5 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
                >
                  <CheckCheck className="w-4 h-4" />
                  Salvar Alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

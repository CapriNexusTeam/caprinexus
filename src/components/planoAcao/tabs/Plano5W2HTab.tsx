import React, { useState, useMemo, useEffect } from 'react';
import { 
  ActionItem, 
  PlanoPriority, 
  PlanoStatus, 
  PlanoSector, 
  PlanoCategory,
  PlanoCadastrosConfig
} from '../types';
import { 
  SECTORS, 
  CATEGORIES 
} from '../mockData';
import { 
  Search, 
  Calendar, 
  DollarSign, 
  MapPin, 
  HelpCircle, 
  Wrench, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  FileCheck2, 
  Tag, 
  LayoutGrid, 
  List, 
  Trash2, 
  ArrowUpDown, 
  Edit2, 
  X,
  UserCheck,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

interface Plano5W2HTabProps {
  actions: ActionItem[];
  collaboratorsList: string[];
  cadastrosConfig?: PlanoCadastrosConfig;
  onAddAction: (action: ActionItem) => void;
  onUpdateAction: (action: ActionItem) => void;
  onDeleteAction: (id: number) => void;
}

export const Plano5W2HTab: React.FC<Plano5W2HTabProps> = ({
  actions,
  collaboratorsList,
  cadastrosConfig,
  onAddAction,
  onUpdateAction,
  onDeleteAction,
}) => {
  const activeSectors = cadastrosConfig?.setores || SECTORS;
  const activeCategories = cadastrosConfig?.categorias || CATEGORIES;
  const activePriorities = cadastrosConfig?.prioridades || ['Baixa', 'Média', 'Alta', 'Crítica'];
  const activeStatuses = cadastrosConfig?.status || ['Não Iniciado', 'Em Andamento', 'Concluído', 'Atrasado'];
  const activeCollaborators = cadastrosConfig?.colaboradores || collaboratorsList;

  // View Mode: 'table' (padrão) ou 'cards'
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('table');
  const [tableSortBy, setTableSortBy] = useState<'id' | 'prazo' | 'prioridade' | 'status'>('id');
  const [tableSortAsc, setTableSortAsc] = useState<boolean>(true);

  // Filters
  const [priorityFilter, setPriorityFilter] = useState<'TODAS' | PlanoPriority>('TODAS');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | PlanoStatus>('TODOS');
  const [sectorFilter, setSectorFilter] = useState<'TODOS' | PlanoSector>('TODOS');
  const [searchTerm, setSearchTerm] = useState('');

  // Action Selection State (1 clique na linha da tabela)
  const [selectedRowId, setSelectedRowId] = useState<number | null>(null);

  // Deletion Confirmation Modal State (exige digitar 'EXCLUIR')
  const [deleteConfirmAction, setDeleteConfirmAction] = useState<ActionItem | null>(null);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');

  // Pagination State (25 itens por página)
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 25;

  // Modal Pop-up State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingActionId, setEditingActionId] = useState<number | null>(null);

  // Form State 5W2H - Iniciam limpos sem pré-seleção forçada conforme solicitação
  const [formWhat, setFormWhat] = useState('');
  const [formWhy, setFormWhy] = useState('');
  const [formWhere, setFormWhere] = useState('');
  const [formWhenStart, setFormWhenStart] = useState(new Date().toISOString().split('T')[0]);
  const [formWhenDeadline, setFormWhenDeadline] = useState('');
  const [formWho, setFormWho] = useState('');
  const [formHow, setFormHow] = useState('');
  const [formHowMuch, setFormHowMuch] = useState<number | ''>('');
  const [formPriority, setFormPriority] = useState<PlanoPriority | ''>('');
  const [formCategory, setFormCategory] = useState<PlanoCategory | ''>('');
  const [formStatus, setFormStatus] = useState<PlanoStatus>('Não Iniciado');
  const [formNotes, setFormNotes] = useState('');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Currency input handler for 7. HOW MUCH (R$) - Digitação em tempo real
  const handleCostInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawDigits = e.target.value.replace(/\D/g, '');
    if (!rawDigits) {
      setFormHowMuch('');
      return;
    }
    const num = Number(rawDigits) / 100;
    setFormHowMuch(num);
  };

  const formattedCostValue = useMemo(() => {
    if (formHowMuch === '' || formHowMuch === undefined || isNaN(formHowMuch)) return '';
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(formHowMuch);
  }, [formHowMuch]);

  // Open Modal for New Action - Campos vazios para o usuário selecionar
  const handleOpenNew = () => {
    setEditingActionId(null);
    setFormWhat('');
    setFormWhy('');
    setFormWhere('');
    setFormWhenStart(new Date().toISOString().split('T')[0]);
    setFormWhenDeadline('');
    setFormWho('');
    setFormHow('');
    setFormHowMuch('');
    setFormPriority('' as any);
    setFormCategory('' as any);
    setFormStatus('Não Iniciado');
    setFormNotes('');
    setIsModalOpen(true);
  };

  // Open Modal for Editing existing Action
  const handleOpenEdit = (action: ActionItem) => {
    setEditingActionId(action.id);
    setFormWhat(action.pendencia || '');
    setFormWhy(action.porQue || '');
    setFormWhere(action.onde || action.setor || '');
    setFormWhenStart(action.dataInicio || new Date().toISOString().split('T')[0]);
    setFormWhenDeadline(action.prazo || '');
    setFormWho(action.responsavel || '');
    setFormHow(action.descAcao || '');
    setFormHowMuch(typeof action.quantoCusta === 'number' ? action.quantoCusta : '');
    setFormPriority(action.prioridade || ('' as any));
    setFormCategory(action.categoria || ('' as any));
    setFormStatus(action.status === 'Atrasado' ? 'Não Iniciado' : (action.status || 'Não Iniciado'));
    setFormNotes(action.observacao || '');
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingActionId(null);
  };

  // Deletion Modal Handlers
  const handleRequestDelete = (action: ActionItem) => {
    setDeleteConfirmAction(action);
    setDeleteConfirmInput('');
  };

  const handleConfirmDelete = () => {
    if (!deleteConfirmAction) return;
    if (deleteConfirmInput.trim().toUpperCase() !== 'EXCLUIR') return;
    const id = deleteConfirmAction.id;
    onDeleteAction(id);
    if (selectedRowId === id) setSelectedRowId(null);
    setDeleteConfirmAction(null);
    setDeleteConfirmInput('');
    setSuccessMsg(`Ação #${id} excluída permanentemente.`);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  // Submission (Create or Update)
  const handleSave5W2HAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formWhat.trim() || !formHow.trim() || !formWho.trim() || !formWhenDeadline || !formWhere.trim() || !formPriority || !formCategory) {
      alert('Por favor preencha todos os campos obrigatórios do 5W2H: O quê (What), Onde (Where), Quem (Who), Prazo (When), Como (How), Prioridade e Categoria.');
      return;
    }

    if (editingActionId !== null) {
      // Update
      const existing = actions.find(a => a.id === editingActionId);
      const isCompleted = formStatus === 'Concluído';
      const updatedAction: ActionItem = {
        id: editingActionId,
        pendencia: formWhat.trim(),
        porQue: formWhy.trim() || undefined,
        onde: formWhere.trim() || undefined,
        dataInicio: formWhenStart,
        prazo: formWhenDeadline,
        responsavel: formWho.trim(),
        descAcao: formHow.trim(),
        quantoCusta: typeof formHowMuch === 'number' ? formHowMuch : undefined,
        prioridade: formPriority,
        categoria: formCategory,
        setor: formWhere as PlanoSector,
        status: formStatus,
        dataConcluida: isCompleted ? (existing?.dataConcluida || new Date().toISOString().split('T')[0]) : undefined,
        observacao: formNotes.trim() || undefined,
        validacaoEficacia: existing?.validacaoEficacia,
      };

      onUpdateAction(updatedAction);
      setSuccessMsg(`Ação 5W2H #${editingActionId} atualizada com sucesso!`);
    } else {
      // Create
      const nextId = actions.length > 0 ? Math.max(...actions.map(a => a.id)) + 1 : 1;
      const isCompleted = formStatus === 'Concluído';

      const newAction: ActionItem = {
        id: nextId,
        pendencia: formWhat.trim(),
        porQue: formWhy.trim() || undefined,
        onde: formWhere.trim() || undefined,
        dataInicio: formWhenStart,
        prazo: formWhenDeadline,
        responsavel: formWho.trim(),
        descAcao: formHow.trim(),
        quantoCusta: typeof formHowMuch === 'number' ? formHowMuch : undefined,
        prioridade: formPriority,
        categoria: formCategory,
        setor: formWhere as PlanoSector,
        status: formStatus,
        dataConcluida: isCompleted ? new Date().toISOString().split('T')[0] : undefined,
        observacao: formNotes.trim() || undefined,
      };

      onAddAction(newAction);
      setSuccessMsg(`Ação 5W2H #${nextId} cadastrada com sucesso!`);
    }

    handleCloseModal();
    setTimeout(() => {
      setSuccessMsg(null);
    }, 4000);
  };

  // Filtered list of actions
  const filteredActions = useMemo(() => {
    return actions.filter(item => {
      if (priorityFilter !== 'TODAS' && item.prioridade !== priorityFilter) return false;
      if (statusFilter !== 'TODOS' && item.status !== statusFilter) return false;
      if (sectorFilter !== 'TODOS' && item.setor !== sectorFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchWhat = item.pendencia?.toLowerCase().includes(q);
        const matchWhy = item.porQue?.toLowerCase().includes(q);
        const matchHow = item.descAcao?.toLowerCase().includes(q);
        const matchWho = item.responsavel?.toLowerCase().includes(q);
        const matchWhere = item.onde?.toLowerCase().includes(q) || item.setor?.toLowerCase().includes(q);
        const matchId = String(item.id).includes(q);
        if (!matchWhat && !matchWhy && !matchHow && !matchWho && !matchWhere && !matchId) return false;
      }
      return true;
    });
  }, [actions, priorityFilter, statusFilter, sectorFilter, searchTerm]);

  // Sorted list for Table and Cards View (ordem cronológica/ascendente por padrão)
  const displayedActions = useMemo(() => {
    return [...filteredActions].sort((a, b) => {
      if (tableSortBy === 'id') {
        return tableSortAsc ? a.id - b.id : b.id - a.id;
      }
      if (tableSortBy === 'prazo') {
        return tableSortAsc ? a.prazo.localeCompare(b.prazo) : b.prazo.localeCompare(a.prazo);
      }
      if (tableSortBy === 'prioridade') {
        const pOrder: Record<string, number> = { 'Crítica': 4, 'Alta': 3, 'Média': 2, 'Baixa': 1 };
        const valA = pOrder[a.prioridade] || 0;
        const valB = pOrder[b.prioridade] || 0;
        return tableSortAsc ? valA - valB : valB - valA;
      }
      if (tableSortBy === 'status') {
        return tableSortAsc ? a.status.localeCompare(b.status) : b.status.localeCompare(a.status);
      }
      return 0;
    });
  }, [filteredActions, tableSortBy, tableSortAsc]);

  // Handle quick status toggle
  const handleQuickStatusChange = (action: ActionItem, newStatus: PlanoStatus) => {
    const isCompleted = newStatus === 'Concluído';
    onUpdateAction({
      ...action,
      status: newStatus,
      dataConcluida: isCompleted ? new Date().toISOString().split('T')[0] : undefined
    });
  };

  // Format Helpers
  const formatCurrency = (val?: number) => {
    if (val === undefined || val === null || val === 0) return '—';
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
  };

  const formatDateBR = (dateStr?: string) => {
    if (!dateStr) return '—';
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
      return dateStr;
    } catch {
      return dateStr;
    }
  };

  const checkIsOverdue = (prazo: string, status: PlanoStatus) => {
    if (status === 'Concluído') return false;
    if (!prazo) return false;
    const today = new Date().toISOString().split('T')[0];
    return prazo < today;
  };

  // Reset pagination on filter or search change
  useEffect(() => {
    setCurrentPage(1);
  }, [priorityFilter, statusFilter, sectorFilter, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(displayedActions.length / pageSize));

  // Clamping page if displayedActions shrinks
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  const paginatedActions = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return displayedActions.slice(start, start + pageSize);
  }, [displayedActions, currentPage, pageSize]);

  const selectedAction = useMemo(() => {
    if (selectedRowId === null) return null;
    return actions.find(a => a.id === selectedRowId) || null;
  }, [actions, selectedRowId]);

  const currentEditingAction = useMemo(() => {
    if (editingActionId === null) return null;
    return actions.find(a => a.id === editingActionId) || null;
  }, [actions, editingActionId]);

  const editingMetrics = useMemo(() => {
    if (!currentEditingAction) return null;
    const addedDate = currentEditingAction.dataInicio ? formatDateBR(currentEditingAction.dataInicio) : null;
    const isDone = currentEditingAction.status === 'Concluído';
    const finishedDate = isDone && currentEditingAction.dataConcluida ? formatDateBR(currentEditingAction.dataConcluida) : null;

    let durationText = '';
    if (currentEditingAction.dataInicio) {
      try {
        const dStart = new Date(currentEditingAction.dataInicio + 'T00:00:00');
        if (isDone && currentEditingAction.dataConcluida) {
          const dEnd = new Date(currentEditingAction.dataConcluida + 'T00:00:00');
          const diffDays = Math.max(0, Math.round((dEnd.getTime() - dStart.getTime()) / (1000 * 60 * 60 * 24)));
          durationText = diffDays === 0 ? 'Concluído no mesmo dia' : `Concluído em ${diffDays} ${diffDays === 1 ? 'dia' : 'dias'}`;
        } else {
          const today = new Date();
          const diffDays = Math.max(0, Math.round((today.getTime() - dStart.getTime()) / (1000 * 60 * 60 * 24)));
          durationText = diffDays === 0 ? 'Iniciado hoje' : `Em andamento há ${diffDays} ${diffDays === 1 ? 'dia' : 'dias'}`;
        }
      } catch {
        durationText = '';
      }
    }

    return { addedDate, finishedDate, durationText };
  }, [currentEditingAction]);

  return (
    <div className="space-y-4">
      {/* Top Unified 5W2H Banner + Nova Ação */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 shadow-sm">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* 7 Pilares 5W2H Unificados */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 flex-1 text-[11px]">
            <div className="bg-slate-50 dark:bg-slate-800/80 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
              <span className="font-black text-indigo-600 dark:text-indigo-400 block text-xs">1. WHAT</span>
              <span className="text-slate-600 dark:text-slate-400 font-medium">O que fazer?</span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/80 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
              <span className="font-black text-indigo-600 dark:text-indigo-400 block text-xs">2. WHY</span>
              <span className="text-slate-600 dark:text-slate-400 font-medium">Por que fazer?</span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/80 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
              <span className="font-black text-indigo-600 dark:text-indigo-400 block text-xs">3. WHERE</span>
              <span className="text-slate-600 dark:text-slate-400 font-medium">Onde será feito?</span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/80 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
              <span className="font-black text-indigo-600 dark:text-indigo-400 block text-xs">4. WHEN</span>
              <span className="text-slate-600 dark:text-slate-400 font-medium">Quando / Prazo?</span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/80 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
              <span className="font-black text-indigo-600 dark:text-indigo-400 block text-xs">5. WHO</span>
              <span className="text-slate-600 dark:text-slate-400 font-medium">Quem fará?</span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/80 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
              <span className="font-black text-indigo-600 dark:text-indigo-400 block text-xs">6. HOW</span>
              <span className="text-slate-600 dark:text-slate-400 font-medium">Como será feito?</span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/80 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
              <span className="font-black text-indigo-600 dark:text-indigo-400 block text-xs">7. HOW MUCH</span>
              <span className="text-slate-600 dark:text-slate-400 font-medium">Quanto custará?</span>
            </div>
          </div>

          {/* Botão Nova Ação */}
          <div className="shrink-0 flex items-center">
            <button
              type="button"
              onClick={handleOpenNew}
              className="w-full sm:w-auto px-5 py-3 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-xs font-bold rounded-xl shadow-md transition-all flex items-center justify-center cursor-pointer"
            >
              Nova Ação
            </button>
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 p-3.5 rounded-xl flex items-center gap-3 text-emerald-900 dark:text-emerald-200 text-xs font-bold shadow-xs">
          <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* POP-UP / MODAL DE CADASTRO OU EDIÇÃO 5W2H */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            {/* Header do Pop-up */}
            <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40">
              <div className="flex items-center gap-2.5 text-indigo-600 dark:text-indigo-400">
                <FileCheck2 size={22} />
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {editingActionId !== null ? `Editar Ação 5W2H #${editingActionId}` : 'Nova Ação 5W2H'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Preencha os campos da metodologia estruturada
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCloseModal}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                title="Fechar pop-up"
              >
                <X size={18} />
              </button>
            </div>

            {/* Corpo do Pop-up com Scroll */}
            <form onSubmit={handleSave5W2HAction} className="flex-1 overflow-y-auto p-6 space-y-4">
              {/* Bloco 1: WHAT & WHY */}
              <div className="bg-slate-50/70 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200/70 dark:border-slate-700/60 space-y-3">
                <div className="text-[11px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider">
                  Definição do Desvio ou Oportunidade
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      1. WHAT (O que fazer / Pendência / Desvio) *
                    </label>
                    <input
                      type="text"
                      value={formWhat}
                      onChange={e => setFormWhat(e.target.value)}
                      placeholder="Ex: Instalar proteção de acrílico no sensor do elevador de canecas"
                      className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      2. WHY (Por que fazer / Causa Raiz / Justificativa)
                    </label>
                    <input
                      type="text"
                      value={formWhy}
                      onChange={e => setFormWhy(e.target.value)}
                      placeholder="Ex: Poeira excessiva causa acionamento falso e parada da moega"
                      className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Bloco 2: WHERE, WHEN, WHO (Logística e Responsabilidade) */}
              <div className="bg-slate-50/70 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200/70 dark:border-slate-700/60 space-y-3">
                <div className="text-[11px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider">
                  Logística e Responsabilidade
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      3. WHERE (Onde / Setor) *
                    </label>
                    <select
                      value={formWhere}
                      onChange={e => setFormWhere(e.target.value)}
                      className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none cursor-pointer"
                      required
                    >
                      <option value="">Selecione o setor...</option>
                      {activeSectors.map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      4. WHEN (Prazo Limite) *
                    </label>
                    <input
                      type="date"
                      value={formWhenDeadline}
                      onChange={e => setFormWhenDeadline(e.target.value)}
                      className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none cursor-pointer"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      5. WHO (Quem / Responsável) *
                    </label>
                    <select
                      value={formWho}
                      onChange={e => setFormWho(e.target.value)}
                      className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none cursor-pointer"
                      required
                    >
                      <option value="">Selecione o responsável...</option>
                      {activeCollaborators.map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Bloco 3: HOW & HOW MUCH (Execução Operacional e Custos) */}
              <div className="bg-slate-50/70 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200/70 dark:border-slate-700/60 space-y-3">
                <div className="text-[11px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider">
                  Execução Operacional e Custos
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="md:col-span-3">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      6. HOW (Como será feito / Método detalhado e etapas de resolução) *
                    </label>
                    <textarea
                      rows={2}
                      value={formHow}
                      onChange={e => setFormHow(e.target.value)}
                      placeholder="Ex: Confeccionar suporte metálico na oficina, fixar chapa acrílica transparente e vedar com borracha..."
                      className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none"
                      required
                    />
                  </div>

                  <div className="md:col-span-1">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      7. HOW MUCH (Custo R$)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formattedCostValue}
                      onChange={handleCostInputChange}
                      placeholder="R$ 0,00"
                      className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Bloco 4: Prioridade, Categoria, Status inicial e Observações */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Grau de Prioridade *
                  </label>
                  <select
                    value={formPriority}
                    onChange={e => setFormPriority(e.target.value as PlanoPriority)}
                    className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 font-bold focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none cursor-pointer"
                    required
                  >
                    <option value="">Selecione a prioridade...</option>
                    <option value="Crítica">🔴 Crítica (Urgente / Risco Grave)</option>
                    <option value="Alta">🟠 Alta (Impacto Operacional)</option>
                    <option value="Média">🟡 Média (Rotina Normal)</option>
                    <option value="Baixa">🟢 Baixa (Melhoria Gradual)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Categoria da Ação *
                  </label>
                  <select
                    value={formCategory}
                    onChange={e => setFormCategory(e.target.value as PlanoCategory)}
                    className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none cursor-pointer font-medium"
                    required
                  >
                    <option value="">Selecione a categoria...</option>
                    {activeCategories.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Status da Ação
                  </label>
                  {editingActionId === null ? (
                    <div className="w-full text-xs bg-slate-100 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-600 dark:text-slate-300 font-semibold flex items-center justify-between select-none">
                      <span>Não Iniciado</span>
                      <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold uppercase">(Padrão Lançamento)</span>
                    </div>
                  ) : (
                    <select
                      value={formStatus}
                      onChange={e => setFormStatus(e.target.value as PlanoStatus)}
                      className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none cursor-pointer"
                    >
                      <option value="Não Iniciado">Não Iniciado</option>
                      <option value="Em Andamento">Em Andamento</option>
                      <option value="Concluído">Concluído</option>
                    </select>
                  )}
                </div>
              </div>

              {/* Botões do Rodapé do Pop-up + Métricas de Registro e Lead Time */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                {editingMetrics ? (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {editingMetrics.addedDate && (
                      <span>Adicionado em: <strong className="text-slate-700 dark:text-slate-200 font-semibold">{editingMetrics.addedDate}</strong></span>
                    )}
                    {editingMetrics.finishedDate && (
                      <>
                        <span>•</span>
                        <span>Finalizado em: <strong className="text-emerald-600 dark:text-emerald-400 font-semibold">{editingMetrics.finishedDate}</strong></span>
                      </>
                    )}
                    {editingMetrics.durationText && (
                      <>
                        <span>•</span>
                        <span className="font-semibold text-indigo-600 dark:text-indigo-400">{editingMetrics.durationText}</span>
                      </>
                    )}
                  </div>
                ) : <div />}

                <div className="flex items-center justify-end gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-md flex items-center gap-2 transition-all cursor-pointer"
                  >
                    <CheckCircle2 size={16} />
                    <span>{editingActionId !== null ? 'Salvar Alterações' : 'Salvar Ação 5W2H'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO COM DIGITAÇÃO OBRIGATÓRIA 'EXCLUIR' */}
      {deleteConfirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="p-2.5 bg-rose-100 dark:bg-rose-950/60 rounded-xl">
                <AlertTriangle size={24} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Confirmar Exclusão
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ação #{deleteConfirmAction.id}
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2 bg-rose-50/50 dark:bg-rose-950/20 p-3.5 rounded-xl border border-rose-200/60 dark:border-rose-900/40">
              <p>
                Tem certeza de que deseja excluir permanentemente a ação <strong>"{deleteConfirmAction.pendencia}"</strong>?
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Esta operação não pode ser desfeita. Para confirmar, digite <span className="font-mono font-black text-rose-600 dark:text-rose-400 select-all">EXCLUIR</span> no campo abaixo:
              </p>
            </div>

            <input
              type="text"
              value={deleteConfirmInput}
              onChange={e => setDeleteConfirmInput(e.target.value)}
              placeholder="Digite EXCLUIR para liberar"
              autoFocus
              className="w-full text-xs font-mono font-bold uppercase bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500 focus:outline-none placeholder:normal-case placeholder:font-normal"
            />

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteConfirmAction(null);
                  setDeleteConfirmInput('');
                }}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleteConfirmInput.trim().toUpperCase() !== 'EXCLUIR'}
                onClick={handleConfirmDelete}
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-2 transition-all cursor-pointer"
              >
                <Trash2 size={15} />
                <span>Confirmar Exclusão</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FILTROS UNIFICADOS: Linha única sutil sem contadores numéricos */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Inputs & Dropdowns */}
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            {/* Search Input */}
            <div className="relative min-w-[200px] flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Buscar por O quê, Como, Responsável, Setor..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Prioridade Dropdown (sem números) */}
            <div className="min-w-[150px]">
              <select
                value={priorityFilter}
                onChange={e => setPriorityFilter(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              >
                <option value="TODAS">Todas as Prioridades</option>
                <option value="Crítica">Crítica</option>
                <option value="Alta">Alta</option>
                <option value="Média">Média</option>
                <option value="Baixa">Baixa</option>
              </select>
            </div>

            {/* Status Dropdown */}
            <div className="min-w-[140px]">
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              >
                <option value="TODOS">Todos os Status</option>
                {activeStatuses.map(st => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            {/* Setor Dropdown (sem número) */}
            <div className="min-w-[150px]">
              <select
                value={sectorFilter}
                onChange={e => setSectorFilter(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              >
                <option value="TODOS">Todos os Setores</option>
                {activeSectors.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Right: Counter & View Mode Switcher */}
          <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {filteredActions.length} {filteredActions.length === 1 ? 'ação' : 'ações'}
            </span>

            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Visualização em Lista"
              >
                <List size={14} />
                <span>Lista</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Visualização em Grade de Cards 5W2H"
              >
                <LayoutGrid size={14} />
                <span>Grade</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* VISUALIZAÇÃO: TABELA OU GRADE DE CARDS */}
      {filteredActions.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center">
          <HelpCircle size={36} className="mx-auto text-slate-400 mb-3" />
          <h3 className="text-base font-bold text-slate-800 dark:text-white">Nenhuma ação 5W2H encontrada</h3>
          <p className="text-xs text-slate-500 mt-1">Tente ajustar os filtros ou cadastre uma nova ação acima.</p>
        </div>
      ) : viewMode === 'table' ? (
        /* MODO TABELA 5W2H CORRESPONDENTE */
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-center text-xs border-collapse">
              <thead className="bg-slate-900 dark:bg-slate-950 text-white font-bold text-[11px] uppercase tracking-wider select-none">
                <tr>
                  <th 
                    onClick={() => {
                      if (tableSortBy === 'id') setTableSortAsc(!tableSortAsc);
                      else { setTableSortBy('id'); setTableSortAsc(false); }
                    }}
                    className="py-3 px-2 text-center w-14 cursor-pointer hover:bg-slate-800 transition-colors select-none whitespace-nowrap border-r border-slate-800"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>#ID</span>
                      <ArrowUpDown size={11} className="opacity-70" />
                    </div>
                  </th>
                  <th className="py-3 px-3 text-center min-w-[170px] max-w-[220px] border-r border-slate-800">
                    <div className="flex flex-col items-center">
                      <span>1. O Quê</span>
                      <span className="text-[9px] font-normal text-slate-400">WHAT</span>
                    </div>
                  </th>
                  <th className="py-3 px-3 text-center min-w-[150px] max-w-[200px] border-r border-slate-800">
                    <div className="flex flex-col items-center">
                      <span>2. Por Quê</span>
                      <span className="text-[9px] font-normal text-slate-400">WHY</span>
                    </div>
                  </th>
                  <th className="py-3 px-2.5 text-center whitespace-nowrap w-24 border-r border-slate-800">
                    <div className="flex flex-col items-center">
                      <span>3. Onde</span>
                      <span className="text-[9px] font-normal text-slate-400">WHERE</span>
                    </div>
                  </th>
                  <th 
                    onClick={() => {
                      if (tableSortBy === 'prazo') setTableSortAsc(!tableSortAsc);
                      else { setTableSortBy('prazo'); setTableSortAsc(true); }
                    }}
                    className="py-3 px-2.5 text-center whitespace-nowrap w-28 cursor-pointer hover:bg-slate-800 transition-colors select-none border-r border-slate-800"
                  >
                    <div className="flex flex-col items-center">
                      <div className="flex items-center justify-center gap-1">
                        <span>4. Prazo</span>
                        <ArrowUpDown size={11} className="opacity-70" />
                      </div>
                      <span className="text-[9px] font-normal text-slate-400">WHEN</span>
                    </div>
                  </th>
                  <th className="py-3 px-2.5 text-center whitespace-nowrap w-28 border-r border-slate-800">
                    <div className="flex flex-col items-center">
                      <span>5. Quem</span>
                      <span className="text-[9px] font-normal text-slate-400">WHO</span>
                    </div>
                  </th>
                  <th className="py-3 px-3 text-center min-w-[170px] max-w-[220px] border-r border-slate-800">
                    <div className="flex flex-col items-center">
                      <span>6. Como</span>
                      <span className="text-[9px] font-normal text-slate-400">HOW</span>
                    </div>
                  </th>
                  <th className="py-3 px-2.5 text-center whitespace-nowrap w-24 border-r border-slate-800">
                    <div className="flex flex-col items-center">
                      <span>7. Custo</span>
                      <span className="text-[9px] font-normal text-slate-400">HOW MUCH</span>
                    </div>
                  </th>
                  <th className="py-3 px-2.5 text-center whitespace-nowrap w-24 border-r border-slate-800">
                    <span>Categoria</span>
                  </th>
                  <th 
                    onClick={() => {
                      if (tableSortBy === 'prioridade') setTableSortAsc(!tableSortAsc);
                      else { setTableSortBy('prioridade'); setTableSortAsc(false); }
                    }}
                    className="py-3 px-2 text-center whitespace-nowrap w-24 cursor-pointer hover:bg-slate-800 transition-colors select-none border-r border-slate-800"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Prioridade</span>
                      <ArrowUpDown size={11} className="opacity-70" />
                    </div>
                  </th>
                  <th 
                    onClick={() => {
                      if (tableSortBy === 'status') setTableSortAsc(!tableSortAsc);
                      else { setTableSortBy('status'); setTableSortAsc(true); }
                    }}
                    className="py-3 px-2.5 text-center whitespace-nowrap w-28 cursor-pointer hover:bg-slate-800 transition-colors select-none"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Status</span>
                      <ArrowUpDown size={11} className="opacity-70" />
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 text-slate-700 dark:text-slate-300 font-medium">
                {paginatedActions.map((item, index) => {
                  const isOverdue = checkIsOverdue(item.prazo, item.status);
                  const effectiveStatus: PlanoStatus = isOverdue ? 'Atrasado' : item.status;
                  const isCompleted = effectiveStatus === 'Concluído';
                  const isSelected = selectedRowId === item.id;

                  return (
                    <tr
                      key={item.id}
                      onClick={() => setSelectedRowId(selectedRowId === item.id ? null : item.id)}
                      onDoubleClick={(e) => {
                        e.preventDefault();
                        handleOpenEdit(item);
                      }}
                      className={`transition-colors cursor-pointer select-none ${
                        isSelected 
                          ? 'bg-indigo-50/80 dark:bg-indigo-950/60 ring-1 ring-inset ring-indigo-500/60' 
                          : index % 2 === 0 ? 'bg-white dark:bg-slate-850' : 'bg-slate-50/50 dark:bg-slate-800/40'
                      } hover:bg-indigo-50/40 dark:hover:bg-indigo-950/30 ${isCompleted ? 'opacity-80' : ''}`}
                    >
                      {/* #ID */}
                      <td className="py-3 px-2 text-center font-mono font-bold text-slate-800 dark:text-slate-200 text-xs whitespace-nowrap border-r border-slate-100 dark:border-slate-700/60">
                        #{String(item.id).padStart(2, '0')}
                      </td>

                      {/* 1. O Quê (What / Pendência) */}
                      <td className="py-3 px-3 text-center border-r border-slate-100 dark:border-slate-700/60">
                        <div className="font-normal text-slate-800 dark:text-slate-200 leading-snug line-clamp-2">
                          {item.pendencia}
                        </div>
                      </td>

                      {/* 2. Por Quê (Why / Causa Raiz) */}
                      <td className="py-3 px-3 text-center border-r border-slate-100 dark:border-slate-700/60">
                        {item.porQue ? (
                          <div className="text-xs text-slate-600 dark:text-slate-300 leading-snug line-clamp-2 font-normal">
                            {item.porQue}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic text-[11px]">—</span>
                        )}
                      </td>

                      {/* 3. Onde (Where / Setor) */}
                      <td className="py-3 px-2.5 text-center text-xs font-normal text-slate-700 dark:text-slate-300 whitespace-nowrap border-r border-slate-100 dark:border-slate-700/60">
                        {item.onde || item.setor}
                      </td>

                      {/* 4. Prazo (When) */}
                      <td className="py-3 px-2.5 text-center whitespace-nowrap border-r border-slate-100 dark:border-slate-700/60">
                        <div className="flex flex-col items-center">
                          <span className={`font-mono text-xs font-normal ${isOverdue ? 'text-orange-600 dark:text-orange-400 font-bold' : 'text-slate-700 dark:text-slate-300'}`}>
                            {formatDateBR(item.prazo)}
                          </span>
                          {isOverdue && (
                            <span className="text-[10px] font-bold text-orange-600 dark:text-orange-400 flex items-center gap-0.5 mt-0.5">
                              <AlertTriangle size={10} />
                              Atrasado
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 5. Quem (Who / Responsável) */}
                      <td className="py-3 px-2.5 text-center text-xs font-normal text-slate-700 dark:text-slate-300 whitespace-nowrap border-r border-slate-100 dark:border-slate-700/60">
                        {item.responsavel}
                      </td>

                      {/* 6. Como (How / Método Operacional) */}
                      <td className="py-3 px-3 text-center border-r border-slate-100 dark:border-slate-700/60">
                        <div className="text-slate-600 dark:text-slate-300 leading-relaxed text-xs line-clamp-2 font-normal" title={item.descAcao}>
                          {item.descAcao}
                        </div>
                      </td>

                      {/* 7. Custo (How Much) */}
                      <td className="py-3 px-2.5 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap text-xs border-r border-slate-100 dark:border-slate-700/60">
                        {formatCurrency(item.quantoCusta)}
                      </td>

                      {/* Categoria */}
                      <td className="py-3 px-2.5 text-center whitespace-nowrap text-[11px] font-medium text-slate-600 dark:text-slate-400 border-r border-slate-100 dark:border-slate-700/60">
                        {item.categoria}
                      </td>

                      {/* Prioridade */}
                      <td className="py-3 px-2 text-center whitespace-nowrap border-r border-slate-100 dark:border-slate-700/60">
                        <div className="inline-flex items-center justify-center gap-1.5 text-[11px] font-normal">
                          <span className={`w-2 h-2 rounded-full ${
                            item.prioridade === 'Crítica' ? 'bg-red-500' :
                            item.prioridade === 'Alta' ? 'bg-amber-500' :
                            item.prioridade === 'Média' ? 'bg-yellow-500' : 'bg-emerald-500'
                          }`} />
                          <span className={
                            item.prioridade === 'Crítica' ? 'text-red-600 dark:text-red-400' :
                            item.prioridade === 'Alta' ? 'text-amber-600 dark:text-amber-400' :
                            item.prioridade === 'Média' ? 'text-yellow-600 dark:text-yellow-400' : 'text-emerald-600 dark:text-emerald-400'
                          }>{item.prioridade}</span>
                        </div>
                      </td>

                      {/* Status (Destaque visual não-clicável) */}
                      <td className="py-3 px-2.5 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center justify-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-normal ${
                            isCompleted
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                              : effectiveStatus === 'Em Andamento'
                              ? 'bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800'
                              : effectiveStatus === 'Atrasado'
                              ? 'bg-orange-50 text-orange-700 border border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800'
                              : 'bg-slate-100/90 text-slate-600 border border-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700/80'
                          }`}
                        >
                          {isCompleted ? <CheckCircle2 size={11} /> : effectiveStatus === 'Atrasado' ? <AlertTriangle size={11} /> : <Clock size={11} />}
                          <span>{effectiveStatus}</span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Barra Flutuante de Ações no Rodapé (ao selecionar 1 linha) */}
          {selectedAction && (
            <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900/95 dark:bg-slate-950/95 text-white backdrop-blur-md px-4 py-2.5 rounded-2xl shadow-2xl border border-slate-700/80 flex flex-wrap items-center justify-center gap-3 animate-in fade-in slide-in-from-bottom-3 duration-150 max-w-[92vw]">
              <div className="flex items-center gap-2 pr-3 border-r border-slate-700/80">
                <span className="font-mono font-black text-indigo-400 text-xs">
                  #{String(selectedAction.id).padStart(2, '0')}
                </span>
                <span className="text-xs font-semibold max-w-[160px] sm:max-w-[240px] truncate text-slate-200" title={selectedAction.pendencia}>
                  {selectedAction.pendencia}
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleOpenEdit(selectedAction)}
                className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
              >
                <Edit2 size={13} />
                <span>Abrir / Editar</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const newStatus = selectedAction.status === 'Concluído' ? 'Em Andamento' : 'Concluído';
                  handleQuickStatusChange(selectedAction, newStatus);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs ${
                  selectedAction.status === 'Concluído'
                    ? 'bg-blue-600 hover:bg-blue-500 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                {selectedAction.status === 'Concluído' ? <Clock size={13} /> : <CheckCircle2 size={13} />}
                <span>{selectedAction.status === 'Concluído' ? 'Reabrir' : 'Concluir'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleRequestDelete(selectedAction)}
                className="px-3 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Trash2 size={13} />
                <span>Excluir</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedRowId(null)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                title="Desmarcar / Fechar barra"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {/* Rodapé da Tabela com Paginação (25 itens por página) */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span>
                Exibindo <strong>{displayedActions.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}</strong>–<strong>{Math.min(currentPage * pageSize, displayedActions.length)}</strong> de <strong>{displayedActions.length}</strong> ações
              </span>
              {displayedActions.length > pageSize && (
                <span className="text-[11px] text-slate-400 font-medium">
                  • Página {currentPage} de {totalPages}
                </span>
              )}
            </div>

            {/* Controles de Paginação (25 itens por página) */}
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5 self-center sm:self-auto">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  title="Página anterior"
                >
                  <ChevronLeft size={16} />
                </button>

                <span className="px-2.5 py-1 text-xs font-bold text-slate-800 dark:text-slate-200">
                  {currentPage} / {totalPages}
                </span>

                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  title="Próxima página"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}

            <div className="flex items-center gap-3 text-[11px]">
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                ✓ {displayedActions.filter(a => a.status === 'Concluído').length} Concluídas
              </span>
              <span>•</span>
              <span className="text-blue-600 dark:text-blue-400 font-bold">
                ⚡ {displayedActions.filter(a => a.status === 'Em Andamento').length} Em Andamento
              </span>
              <span>•</span>
              <span className="text-amber-600 dark:text-amber-400 font-bold">
                ⏳ {displayedActions.filter(a => a.status === 'Não Iniciado').length} Não Iniciadas
              </span>
            </div>
          </div>

          {/* Bottom Banner Informativo Temático */}
          <div className="p-3 bg-indigo-50/80 dark:bg-indigo-950/40 border-t border-indigo-100 dark:border-indigo-900/50 flex items-center gap-2 text-xs text-indigo-950 dark:text-indigo-200 font-bold">
            <CheckCircle2 size={16} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span>
              Dê 2 cliques em uma linha para editar os detalhes 5W2H ou 1 clique para ações rápidas de status.
            </span>
          </div>
        </div>
      ) : (
        /* MODO GRADE (CARDS 5W2H) EM ORDEM CRONOLÓGICA E ESPAÇAMENTO AREJADO */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {displayedActions.map(item => {
            const isOverdue = checkIsOverdue(item.prazo, item.status);
            const effectiveStatus: PlanoStatus = isOverdue ? 'Atrasado' : item.status;
            const isCompleted = effectiveStatus === 'Concluído';
            const isCritical = item.prioridade === 'Crítica';
            const isHigh = item.prioridade === 'Alta';

            return (
              <div
                key={item.id}
                onDoubleClick={() => handleOpenEdit(item)}
                title="Dê 2 cliques para abrir e editar todos os detalhes 5W2H"
                className={`bg-white dark:bg-slate-900 rounded-2xl border transition-all shadow-sm flex flex-col justify-between overflow-hidden hover:shadow-md cursor-pointer select-none ${
                  isCompleted
                    ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/5'
                    : isCritical
                    ? 'border-red-300 dark:border-red-900/60 ring-1 ring-red-400/20'
                    : isHigh
                    ? 'border-amber-300 dark:border-amber-900/60'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {/* Header Card: ID, Category, Priority Badge, Status */}
                <div className="p-4 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-normal text-xs px-2.5 py-0.5 bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-md">
                      #{String(item.id).padStart(2, '0')}
                    </span>
                    <span className="text-xs font-normal px-2.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                      {item.categoria}
                    </span>
                    <span className={`text-[10px] font-normal uppercase px-2.5 py-0.5 rounded-full border ${
                      item.prioridade === 'Crítica'
                        ? 'bg-red-100 text-red-800 border-red-300 dark:bg-red-950 dark:text-red-300 dark:border-red-800'
                        : item.prioridade === 'Alta'
                        ? 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800'
                        : item.prioridade === 'Média'
                        ? 'bg-yellow-100 text-yellow-800 border-yellow-300 dark:bg-yellow-950 dark:text-yellow-300 dark:border-yellow-800'
                        : 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800'
                    }`}>
                      {item.prioridade}
                    </span>
                  </div>

                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-normal uppercase flex items-center gap-1 border ${
                    isCompleted
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300'
                      : effectiveStatus === 'Em Andamento'
                      ? 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950 dark:text-blue-300'
                      : effectiveStatus === 'Atrasado'
                      ? 'bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-950 dark:text-orange-300'
                      : 'bg-slate-100/90 text-slate-700 border-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700/80'
                  }`}>
                    {isCompleted ? <CheckCircle2 size={12} /> : effectiveStatus === 'Atrasado' ? <AlertTriangle size={12} /> : <Clock size={12} />}
                    {effectiveStatus}
                  </span>
                </div>

                {/* Card Body: 5W2H Estruturado com Espaçamento Amplo */}
                <div className="p-5 space-y-4 flex-1">
                  {/* WHAT */}
                  <div>
                    <div className="text-[10px] font-normal uppercase text-indigo-600 dark:text-indigo-400 tracking-wider flex items-center gap-1 mb-1">
                      <Tag size={12} />
                      WHAT (O que fazer)
                    </div>
                    <div className="text-sm font-normal text-slate-800 dark:text-slate-200 leading-snug">
                      {item.pendencia}
                    </div>
                  </div>

                  {/* WHY */}
                  {item.porQue && (
                    <div className="p-3 bg-amber-500/5 dark:bg-amber-500/10 rounded-xl border border-amber-500/20">
                      <div className="text-[10px] font-normal text-amber-700 dark:text-amber-400 flex items-center gap-1 mb-1">
                        <HelpCircle size={12} />
                        WHY (Por que fazer / Causa Raiz):
                      </div>
                      <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-normal">
                        {item.porQue}
                      </div>
                    </div>
                  )}

                  {/* Meta Pills (Where, When, Who, How Much) com espaço confortável */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
                      <MapPin size={15} className="text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-normal text-slate-400 uppercase">WHERE (Onde)</div>
                        <div className="font-normal text-slate-800 dark:text-slate-200 truncate">
                          {item.onde || item.setor}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
                      <Calendar size={15} className="text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-normal text-slate-400 uppercase">WHEN (Prazo)</div>
                        <div className={`font-mono font-normal truncate ${isOverdue ? 'text-orange-600 dark:text-orange-400' : 'text-slate-800 dark:text-slate-200'}`}>
                          {formatDateBR(item.prazo)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
                      <UserCheck size={15} className="text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-normal text-slate-400 uppercase">WHO (Quem)</div>
                        <div className="font-normal text-slate-800 dark:text-slate-200 truncate">
                          {item.responsavel}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
                      <DollarSign size={15} className="text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-normal text-slate-400 uppercase">HOW MUCH</div>
                        <div className="font-mono font-normal text-emerald-600 dark:text-emerald-400 truncate">
                          {formatCurrency(item.quantoCusta)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* HOW */}
                  <div>
                    <div className="text-[10px] font-normal uppercase text-slate-500 dark:text-slate-400 tracking-wider flex items-center gap-1 mb-1">
                      <Wrench size={12} />
                      HOW (Como será feito)
                    </div>
                    <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-200/60 dark:border-slate-700/60 font-normal">
                      {item.descAcao}
                    </div>
                  </div>
                </div>

                {/* Footer Action Bar */}
                <div className="p-3.5 bg-slate-50/80 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(item)}
                      className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                      title="Editar esta ação"
                    >
                      <Edit2 size={13} />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRequestDelete(item)}
                      className="px-3 py-1.5 text-xs font-bold text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                      title="Excluir ação"
                    >
                      <Trash2 size={13} />
                      <span>Excluir</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const newStatus = isCompleted ? 'Em Andamento' : 'Concluído';
                      handleQuickStatusChange(item, newStatus);
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      isCompleted
                        ? 'bg-slate-200 hover:bg-slate-300 text-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-slate-200'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                    }`}
                  >
                    {isCompleted ? <Clock size={13} /> : <CheckCircle2 size={13} />}
                    <span>{isCompleted ? 'Reabrir' : 'Concluir'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

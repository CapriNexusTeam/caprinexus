import React, { useState, useMemo } from 'react';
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
  Plus, 
  Search, 
  Calendar, 
  User, 
  DollarSign, 
  MapPin, 
  HelpCircle, 
  Wrench, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  FileCheck2,
  ChevronUp,
  Tag,
  LayoutGrid,
  List,
  Trash2,
  ArrowUpDown,
  Edit2,
  X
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

  // View Mode: 'table' (padrão mais comum) ou 'cards'
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('table');
  const [tableSortBy, setTableSortBy] = useState<'id' | 'prazo' | 'prioridade' | 'status'>('id');
  const [tableSortAsc, setTableSortAsc] = useState<boolean>(false);

  // Filters
  const [priorityFilter, setPriorityFilter] = useState<'TODAS' | PlanoPriority>('TODAS');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | PlanoStatus>('TODOS');
  const [sectorFilter, setSectorFilter] = useState<'TODOS' | PlanoSector>('TODOS');
  const [searchTerm, setSearchTerm] = useState('');

  // Form toggle & edit state
  const [showForm, setShowForm] = useState(false);
  const [editingActionId, setEditingActionId] = useState<number | null>(null);

  // Form State 5W2H
  const [formWhat, setFormWhat] = useState('');
  const [formWhy, setFormWhy] = useState('');
  const [formWhere, setFormWhere] = useState(activeSectors[0] || 'Armazém');
  const [formWhenStart, setFormWhenStart] = useState(new Date().toISOString().split('T')[0]);
  const [formWhenDeadline, setFormWhenDeadline] = useState(
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  const [formWho, setFormWho] = useState(activeCollaborators[0] || '');
  const [formHow, setFormHow] = useState('');
  const [formHowMuch, setFormHowMuch] = useState<number | ''>('');
  const [formPriority, setFormPriority] = useState<PlanoPriority>('Média');
  const [formCategory, setFormCategory] = useState<PlanoCategory>('Manutenção');
  const [formStatus, setFormStatus] = useState<PlanoStatus>('Não Iniciado');
  const [formNotes, setFormNotes] = useState('');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Open Edit Form pre-populated
  const handleOpenEdit = (action: ActionItem) => {
    setEditingActionId(action.id);
    setFormWhat(action.pendencia || '');
    setFormWhy(action.porQue || '');
    setFormWhere(action.onde || action.setor || activeSectors[0] || 'Armazém');
    setFormWhenStart(action.dataInicio || new Date().toISOString().split('T')[0]);
    setFormWhenDeadline(action.prazo || '');
    setFormWho(action.responsavel || activeCollaborators[0] || '');
    setFormHow(action.descAcao || '');
    setFormHowMuch(typeof action.quantoCusta === 'number' ? action.quantoCusta : '');
    setFormPriority(action.prioridade || 'Média');
    setFormCategory(action.categoria || 'Manutenção');
    setFormStatus(action.status || 'Não Iniciado');
    setFormNotes(action.observacao || '');
    setShowForm(true);
    window.scrollTo({ top: 150, behavior: 'smooth' });
  };

  const resetFormFields = () => {
    setFormWhat('');
    setFormWhy('');
    setFormWhere(activeSectors[0] || 'Armazém');
    setFormWhenStart(new Date().toISOString().split('T')[0]);
    setFormWhenDeadline(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
    setFormWho(activeCollaborators[0] || '');
    setFormHow('');
    setFormHowMuch('');
    setFormPriority('Média');
    setFormCategory('Manutenção');
    setFormStatus('Não Iniciado');
    setFormNotes('');
    setEditingActionId(null);
    setShowForm(false);
  };

  // Submission (Create or Update)
  const handleSave5W2HAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formWhat.trim() || !formHow.trim() || !formWho.trim() || !formWhenDeadline) {
      alert('Por favor preencha os campos obrigatórios do 5W2H: O quê (What), Como (How), Quem (Who) e Prazo (When).');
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

    resetFormFields();
    setTimeout(() => {
      setSuccessMsg(null);
    }, 4000);
  };

  // Priority count stats
  const priorityCounts = useMemo(() => {
    return {
      critica: actions.filter(a => a.prioridade === 'Crítica').length,
      alta: actions.filter(a => a.prioridade === 'Alta').length,
      media: actions.filter(a => a.prioridade === 'Média').length,
      baixa: actions.filter(a => a.prioridade === 'Baixa').length,
      total: actions.length
    };
  }, [actions]);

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

  // Sorted list for Table View
  const displayedActions = useMemo(() => {
    if (viewMode !== 'table') return filteredActions;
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
  }, [filteredActions, viewMode, tableSortBy, tableSortAsc]);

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

  const getInitials = (name?: string) => {
    if (!name) return '??';
    const parts = name.trim().split(/[\s/]+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const checkIsOverdue = (prazo: string, status: PlanoStatus) => {
    if (status === 'Concluído') return false;
    if (!prazo) return false;
    const today = new Date().toISOString().split('T')[0];
    return prazo < today;
  };

  return (
    <div className="space-y-5">
      {/* Top Banner with 5W2H Overview & Toggle Form Button */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Painel Visual Metodologia de Plano de Ação
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              if (showForm) {
                resetFormFields();
              } else {
                setShowForm(true);
              }
            }}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-xs font-bold rounded-xl shadow-md transition-all flex items-center gap-2 self-start sm:self-auto cursor-pointer"
          >
            {showForm ? <ChevronUp size={16} /> : <Plus size={16} />}
            <span>{showForm ? 'Recolher Formulário' : 'Nova Ação 5W2H'}</span>
          </button>
        </div>

        {/* 5W2H Legend Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-[11px]">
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
      </div>

      {successMsg && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 p-3.5 rounded-xl flex items-center gap-3 text-emerald-900 dark:text-emerald-200 text-xs font-bold shadow-xs">
          <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* FORMULÁRIO OTIMIZADO DE CADASTRO / EDIÇÃO DE AÇÕES 5W2H */}
      {showForm && (
        <div className="bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800/80 rounded-2xl p-6 shadow-xl transition-all">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-5">
            <div className="flex items-center gap-2.5 text-indigo-600 dark:text-indigo-400">
              <FileCheck2 size={22} />
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {editingActionId !== null ? `Editar Ação 5W2H #${editingActionId}` : 'Cadastro Estruturado de Ação (5W2H)'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Preencha os pilares da metodologia para registrar ou atualizar o plano de ação
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 hidden sm:inline">Campos com * são obrigatórios</span>
              <button
                type="button"
                onClick={resetFormFields}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Fechar formulário"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <form onSubmit={handleSave5W2HAction} className="space-y-5">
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

            {/* Bloco 2: HOW (Como fazer) */}
            <div className="bg-slate-50/70 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200/70 dark:border-slate-700/60 space-y-3">
              <div className="text-[11px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider">
                Execução Operacional
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  6. HOW (Como será feito / Método detalhado e etapas de resolução) *
                </label>
                <textarea
                  rows={2}
                  value={formHow}
                  onChange={e => setFormHow(e.target.value)}
                  placeholder="Ex: Confeccionar suporte metálico na oficina, fixar chapa acrílica transparente e vedar com borracha esponjosa..."
                  className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            {/* Bloco 3: WHERE, WHEN, WHO, HOW MUCH */}
            <div className="bg-slate-50/70 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200/70 dark:border-slate-700/60 space-y-3">
              <div className="text-[11px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider">
                Logística, Responsabilidade e Custos
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    3. WHERE (Onde / Setor) *
                  </label>
                  <select
                    value={formWhere}
                    onChange={e => setFormWhere(e.target.value)}
                    className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none cursor-pointer"
                  >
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
                    className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none"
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
                  >
                    {activeCollaborators.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    7. HOW MUCH (Custo Estimado R$)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={formHowMuch}
                    onChange={e => setFormHowMuch(e.target.value === '' ? '' : Number(e.target.value))}
                    placeholder="0,00"
                    className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 font-mono focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none"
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
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 font-bold focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none cursor-pointer"
                >
                  <option value="Crítica">🔴 Crítica (Urgente / Risco Grave)</option>
                  <option value="Alta">🟠 Alta (Impacto Operacional)</option>
                  <option value="Média">🟡 Média (Rotina Normal)</option>
                  <option value="Baixa">🟢 Baixa (Melhoria Gradual)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Categoria da Ação
                </label>
                <select
                  value={formCategory}
                  onChange={e => setFormCategory(e.target.value as PlanoCategory)}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none cursor-pointer"
                >
                  {CATEGORIES.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Status da Ação
                </label>
                <select
                  value={formStatus}
                  onChange={e => setFormStatus(e.target.value as PlanoStatus)}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none cursor-pointer"
                >
                  <option value="Não Iniciado">Não Iniciado</option>
                  <option value="Em Andamento">Em Andamento</option>
                  <option value="Concluído">Concluído</option>
                  <option value="Atrasado">Atrasado</option>
                </select>
              </div>
            </div>

            {/* Buttons */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={resetFormFields}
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
          </form>
        </div>
      )}

      {/* FILTROS UNIFICADOS: Linha única com busca, prioridade, status, setor e alternador de visualização */}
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

            {/* Prioridade Dropdown */}
            <div className="min-w-[155px]">
              <select
                value={priorityFilter}
                onChange={e => setPriorityFilter(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              >
                <option value="TODAS">Prioridade: Todas ({priorityCounts.total})</option>
                <option value="Crítica">🔴 Crítica ({priorityCounts.critica})</option>
                <option value="Alta">🟠 Alta ({priorityCounts.alta})</option>
                <option value="Média">🟡 Média ({priorityCounts.media})</option>
                <option value="Baixa">🟢 Baixa ({priorityCounts.baixa})</option>
              </select>
            </div>

            {/* Status Dropdown */}
            <div className="min-w-[140px]">
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              >
                <option value="TODOS">Status: Todos</option>
                {activeStatuses.map(st => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            {/* Setor Dropdown */}
            <div className="min-w-[150px]">
              <select
                value={sectorFilter}
                onChange={e => setSectorFilter(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              >
                <option value="TODOS">Setor: Todos ({activeSectors.length})</option>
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
                title="Visualização em Tabela / Lista"
              >
                <List size={14} />
                <span>Tabela</span>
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
        /* MODO TABELA / LISTA REFATORADA */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold uppercase tracking-wider">
                  <th 
                    onClick={() => {
                      if (tableSortBy === 'id') setTableSortAsc(!tableSortAsc);
                      else { setTableSortBy('id'); setTableSortAsc(false); }
                    }}
                    className="py-3 px-3 cursor-pointer hover:bg-slate-200/60 dark:hover:bg-slate-700/60 select-none whitespace-nowrap"
                  >
                    <div className="flex items-center gap-1">
                      <span>#ID</span>
                      <ArrowUpDown size={12} className="opacity-70" />
                    </div>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">Setor / Onde</th>
                  <th className="py-3 px-3 whitespace-nowrap">Categoria</th>
                  <th className="py-3 px-4 min-w-[260px]">O Quê (Pendência) & Por Quê</th>
                  <th className="py-3 px-4 min-w-[240px]">Como (Método Operacional)</th>
                  <th className="py-3 px-3 whitespace-nowrap">Quem (Resp.)</th>
                  <th 
                    onClick={() => {
                      if (tableSortBy === 'prazo') setTableSortAsc(!tableSortAsc);
                      else { setTableSortBy('prazo'); setTableSortAsc(true); }
                    }}
                    className="py-3 px-3 cursor-pointer hover:bg-slate-200/60 dark:hover:bg-slate-700/60 select-none whitespace-nowrap"
                  >
                    <div className="flex items-center gap-1">
                      <span>Prazo</span>
                      <ArrowUpDown size={12} className="opacity-70" />
                    </div>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap text-right">Custo Estimado</th>
                  <th 
                    onClick={() => {
                      if (tableSortBy === 'prioridade') setTableSortAsc(!tableSortAsc);
                      else { setTableSortBy('prioridade'); setTableSortAsc(false); }
                    }}
                    className="py-3 px-3 cursor-pointer hover:bg-slate-200/60 dark:hover:bg-slate-700/60 select-none whitespace-nowrap text-center"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Prioridade</span>
                      <ArrowUpDown size={12} className="opacity-70" />
                    </div>
                  </th>
                  <th 
                    onClick={() => {
                      if (tableSortBy === 'status') setTableSortAsc(!tableSortAsc);
                      else { setTableSortBy('status'); setTableSortAsc(true); }
                    }}
                    className="py-3 px-3 cursor-pointer hover:bg-slate-200/60 dark:hover:bg-slate-700/60 select-none whitespace-nowrap text-center"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Status</span>
                      <ArrowUpDown size={12} className="opacity-70" />
                    </div>
                  </th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {displayedActions.map((item, index) => {
                  const isCompleted = item.status === 'Concluído';
                  const isOverdue = checkIsOverdue(item.prazo, item.status);

                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                        index % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/30 dark:bg-slate-900/60'
                      } ${isCompleted ? 'opacity-80' : ''}`}
                    >
                      {/* ID */}
                      <td className="py-3.5 px-3 font-mono font-bold whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] border border-slate-200 dark:border-slate-700">
                          #{String(item.id).padStart(2, '0')}
                        </span>
                      </td>

                      {/* Setor */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                          <MapPin size={12} className="text-slate-400 shrink-0" />
                          {item.onde || item.setor}
                        </span>
                      </td>

                      {/* Categoria */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/60">
                          {item.categoria}
                        </span>
                      </td>

                      {/* O Quê (Pendência) & Por Quê */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 dark:text-white leading-tight">
                          {item.pendencia}
                        </div>
                        {item.porQue && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-start gap-1">
                            <span className="font-semibold text-amber-600 dark:text-amber-400 shrink-0">Motivo:</span>
                            <span className="line-clamp-2">{item.porQue}</span>
                          </div>
                        )}
                      </td>

                      {/* Como / Método */}
                      <td className="py-3.5 px-4">
                        <div className="text-slate-700 dark:text-slate-300 leading-relaxed text-xs line-clamp-2" title={item.descAcao}>
                          {item.descAcao}
                        </div>
                      </td>

                      {/* Responsável */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-black flex items-center justify-center shrink-0 border border-indigo-200 dark:border-indigo-800">
                            {getInitials(item.responsavel)}
                          </div>
                          <span className="font-medium text-slate-800 dark:text-slate-200 text-xs">
                            {item.responsavel}
                          </span>
                        </div>
                      </td>

                      {/* Prazo */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="flex flex-col">
                          <div className="flex items-center gap-1 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300">
                            <Calendar size={12} className="text-slate-400 shrink-0" />
                            <span>{formatDateBR(item.prazo)}</span>
                          </div>
                          {isOverdue && (
                            <span className="text-[10px] font-black text-red-600 dark:text-red-400 flex items-center gap-0.5 mt-0.5">
                              <AlertTriangle size={10} />
                              Atrasado
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Custo */}
                      <td className="py-3.5 px-3 font-mono font-semibold text-emerald-600 dark:text-emerald-400 text-right whitespace-nowrap">
                        {formatCurrency(item.quantoCusta)}
                      </td>

                      {/* Prioridade */}
                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                          item.prioridade === 'Crítica'
                            ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800'
                            : item.prioridade === 'Alta'
                            ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
                            : item.prioridade === 'Média'
                            ? 'bg-yellow-50 text-yellow-700 border-yellow-200 dark:bg-yellow-950/60 dark:text-yellow-300 dark:border-yellow-800'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            item.prioridade === 'Crítica' ? 'bg-red-600' :
                            item.prioridade === 'Alta' ? 'bg-amber-500' :
                            item.prioridade === 'Média' ? 'bg-yellow-500' : 'bg-emerald-500'
                          }`} />
                          {item.prioridade}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            const newStatus = isCompleted ? 'Em Andamento' : 'Concluído';
                            handleQuickStatusChange(item, newStatus);
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase border cursor-pointer transition-all hover:scale-105 ${
                            isCompleted
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300'
                              : item.status === 'Em Andamento'
                              ? 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950 dark:text-blue-300'
                              : item.status === 'Atrasado'
                              ? 'bg-red-100 text-red-800 border-red-300 dark:bg-red-950 dark:text-red-300 animate-pulse'
                              : 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                          title="Clique para alternar status"
                        >
                          {isCompleted ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                          <span>{item.status}</span>
                        </button>
                      </td>

                      {/* Ações */}
                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          {/* Editar */}
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer"
                            title="Editar ação"
                          >
                            <Edit2 size={14} />
                          </button>

                          {/* Quick complete / reopen */}
                          {!isCompleted ? (
                            <button
                              type="button"
                              onClick={() => handleQuickStatusChange(item, 'Concluído')}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                              title="Marcar como Concluída"
                            >
                              <CheckCircle2 size={15} />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleQuickStatusChange(item, 'Em Andamento')}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              title="Reabrir ação"
                            >
                              <Clock size={15} />
                            </button>
                          )}

                          {/* Excluir */}
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Excluir permanentemente a ação #${item.id} - "${item.pendencia}"?`)) {
                                onDeleteAction(item.id);
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                            title="Excluir ação"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Rodapé da Tabela */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>Exibindo <strong>{displayedActions.length}</strong> de <strong>{actions.length}</strong> ações registradas</span>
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
        </div>
      ) : (
        /* MODO GRADE (CARDS 5W2H) REFATORADA */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4.5">
          {filteredActions.map(item => {
            const isCompleted = item.status === 'Concluído';
            const isCritical = item.prioridade === 'Crítica';
            const isHigh = item.prioridade === 'Alta';
            const isOverdue = checkIsOverdue(item.prazo, item.status);

            return (
              <div
                key={item.id}
                className={`bg-white dark:bg-slate-900 rounded-2xl border transition-all shadow-sm flex flex-col justify-between overflow-hidden ${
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
                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-xs px-2 py-0.5 bg-slate-200/80 dark:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-md">
                      #{String(item.id).padStart(2, '0')}
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                      {item.categoria}
                    </span>
                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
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

                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase flex items-center gap-1 border ${
                    isCompleted
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300'
                      : item.status === 'Em Andamento'
                      ? 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950 dark:text-blue-300'
                      : item.status === 'Atrasado'
                      ? 'bg-red-100 text-red-800 border-red-300 dark:bg-red-950 dark:text-red-300 animate-pulse'
                      : 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300'
                  }`}>
                    {isCompleted ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                    {item.status}
                  </span>
                </div>

                {/* Card Body: 5W2H Matrix */}
                <div className="p-4 space-y-3 flex-1">
                  {/* WHAT */}
                  <div>
                    <div className="text-[10px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider flex items-center gap-1 mb-1">
                      <Tag size={11} />
                      WHAT (O quê / Pendência)
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {item.pendencia}
                    </div>
                  </div>

                  {/* WHY */}
                  {item.porQue && (
                    <div className="p-2.5 bg-amber-50/50 dark:bg-amber-950/20 rounded-xl border border-amber-100 dark:border-amber-900/40">
                      <div className="text-[10px] font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1 mb-0.5">
                        <HelpCircle size={11} />
                        WHY (Causa Raiz / Motivo):
                      </div>
                      <div className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                        {item.porQue}
                      </div>
                    </div>
                  )}

                  {/* HOW */}
                  <div>
                    <div className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400 tracking-wider flex items-center gap-1 mb-1">
                      <Wrench size={11} />
                      HOW (Como será feito)
                    </div>
                    <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/40 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                      {item.descAcao}
                    </div>
                  </div>

                  {/* Meta Pills (Where, When, Who, How Much) */}
                  <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                    <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
                      <MapPin size={14} className="text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold text-slate-400 uppercase">WHERE</div>
                        <div className="font-semibold text-slate-800 dark:text-white truncate">
                          {item.onde || item.setor}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
                      <Calendar size={14} className="text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold text-slate-400 uppercase">WHEN</div>
                        <div className={`font-mono font-bold truncate ${isOverdue ? 'text-red-600 dark:text-red-400' : 'text-slate-800 dark:text-white'}`}>
                          {formatDateBR(item.prazo)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
                      <User size={14} className="text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold text-slate-400 uppercase">WHO</div>
                        <div className="font-semibold text-slate-800 dark:text-white truncate">
                          {item.responsavel}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
                      <DollarSign size={14} className="text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold text-slate-400 uppercase">HOW MUCH</div>
                        <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400 truncate">
                          {formatCurrency(item.quantoCusta)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Action Bar */}
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(item)}
                      className="px-2.5 py-1 text-xs font-bold text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                      title="Editar esta ação"
                    >
                      <Edit2 size={13} />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Excluir ação #${item.id} - "${item.pendencia}"?`)) {
                          onDeleteAction(item.id);
                        }
                      }}
                      className="px-2.5 py-1 text-xs font-bold text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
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
                    className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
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

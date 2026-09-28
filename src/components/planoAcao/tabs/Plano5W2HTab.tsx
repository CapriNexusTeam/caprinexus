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
  Filter, 
  Calendar, 
  User, 
  DollarSign, 
  MapPin, 
  HelpCircle, 
  Wrench, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  XCircle, 
  SlidersHorizontal,
  FileCheck2,
  Sparkles,
  ArrowRight,
  TrendingUp,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  Tag,
  LayoutGrid,
  List,
  Trash2,
  ArrowUpDown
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

  // View Mode: 'cards' ou 'table'
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [tableSortBy, setTableSortBy] = useState<'id' | 'prazo' | 'prioridade' | 'status'>('id');
  const [tableSortAsc, setTableSortAsc] = useState<boolean>(false);

  // Filters
  const [priorityFilter, setPriorityFilter] = useState<'TODAS' | PlanoPriority>('TODAS');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | PlanoStatus>('TODOS');
  const [sectorFilter, setSectorFilter] = useState<'TODOS' | PlanoSector>('TODOS');
  const [searchTerm, setSearchTerm] = useState('');

  // Form toggle
  const [showForm, setShowForm] = useState(false);

  // Form State 5W2H
  const [formWhat, setFormWhat] = useState('');
  const [formWhy, setFormWhy] = useState('');
  const [formWhere, setFormWhere] = useState('Armazém');
  const [formWhenStart, setFormWhenStart] = useState(new Date().toISOString().split('T')[0]);
  const [formWhenDeadline, setFormWhenDeadline] = useState(
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  const [formWho, setFormWho] = useState(collaboratorsList[0] || '');
  const [formHow, setFormHow] = useState('');
  const [formHowMuch, setFormHowMuch] = useState<number | ''>('');
  const [formPriority, setFormPriority] = useState<PlanoPriority>('Média');
  const [formCategory, setFormCategory] = useState<PlanoCategory>('Manutenção');
  const [formStatus, setFormStatus] = useState<PlanoStatus>('Não Iniciado');
  const [formNotes, setFormNotes] = useState('');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Quick submission
  const handleCreate5W2HAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formWhat.trim() || !formHow.trim() || !formWho.trim() || !formWhenDeadline) {
      alert('Por favor preencha os campos obrigatórios do 5W2H: O quê (What), Como (How), Quem (Who) e Prazo (When).');
      return;
    }

    const nextId = actions.length > 0 ? Math.max(...actions.map(a => a.id)) + 1 : 1;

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
      observacao: formNotes.trim() || undefined,
    };

    onAddAction(newAction);
    setSuccessMsg(`Ação 5W2H #${nextId} cadastrada com sucesso!`);

    // Reset Form
    setFormWhat('');
    setFormWhy('');
    setFormHow('');
    setFormHowMuch('');
    setFormNotes('');
    setShowForm(false);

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
        if (!matchWhat && !matchWhy && !matchHow && !matchWho && !matchWhere) return false;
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

  return (
    <div className="space-y-6">
      {/* Top Banner with 5W2H Overview & Toggle Form Button */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                Painel Visual 5W2H (Metodologia de Planos de Ação)
              </h2>
              <span className="bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 text-xs px-2.5 py-0.5 rounded-full font-semibold border border-indigo-200 dark:border-indigo-800">
                What • Why • Where • When • Who • How • How much
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Estrutura visual orientada a resultados para eliminação de desvios, melhoria contínua e planos de manutenção.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowForm(!showForm)}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-md transition-all flex items-center gap-2 self-start md:self-auto"
          >
            {showForm ? <ChevronUp size={16} /> : <Plus size={16} />}
            <span>{showForm ? 'Recolher Formulário' : 'Nova Ação 5W2H'}</span>
          </button>
        </div>

        {/* 5W2H Legend Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-[11px]">
          <div className="bg-slate-50 dark:bg-slate-800/80 p-2 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
            <span className="font-black text-indigo-600 dark:text-indigo-400 block">1. WHAT</span>
            <span className="text-slate-600 dark:text-slate-400">O que fazer?</span>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800/80 p-2 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
            <span className="font-black text-indigo-600 dark:text-indigo-400 block">2. WHY</span>
            <span className="text-slate-600 dark:text-slate-400">Por que fazer?</span>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800/80 p-2 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
            <span className="font-black text-indigo-600 dark:text-indigo-400 block">3. WHERE</span>
            <span className="text-slate-600 dark:text-slate-400">Onde será feito?</span>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800/80 p-2 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
            <span className="font-black text-indigo-600 dark:text-indigo-400 block">4. WHEN</span>
            <span className="text-slate-600 dark:text-slate-400">Quando / Prazo?</span>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800/80 p-2 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
            <span className="font-black text-indigo-600 dark:text-indigo-400 block">5. WHO</span>
            <span className="text-slate-600 dark:text-slate-400">Quem fará?</span>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800/80 p-2 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
            <span className="font-black text-indigo-600 dark:text-indigo-400 block">6. HOW</span>
            <span className="text-slate-600 dark:text-slate-400">Como será feito?</span>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800/80 p-2 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
            <span className="font-black text-indigo-600 dark:text-indigo-400 block">7. HOW MUCH</span>
            <span className="text-slate-600 dark:text-slate-400">Quanto custará?</span>
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 p-4 rounded-xl flex items-center gap-3 text-emerald-900 dark:text-emerald-200 text-xs font-bold">
          <CheckCircle2 size={18} className="text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* FORMULÁRIO DE CADASTRO DE AÇÕES 5W2H */}
      {showForm && (
        <div className="bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-800 rounded-2xl p-6 shadow-xl transition-all">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-5">
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
              <FileCheck2 size={20} />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Cadastro Estruturado de Ação (5W2H)
              </h3>
            </div>
            <span className="text-xs text-slate-500">Campos com * são essenciais</span>
          </div>

          <form onSubmit={handleCreate5W2HAction} className="space-y-4">
            {/* Linha 1: WHAT & WHY */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  1. WHAT (O que fazer / Descrição da Pendência / Desvio) *
                </label>
                <input
                  type="text"
                  value={formWhat}
                  onChange={e => setFormWhat(e.target.value)}
                  placeholder="Ex: Instalar proteção de acrílico no sensor do elevador de canecas"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  2. WHY (Por que / Causa Raiz / Justificativa / Impacto)
                </label>
                <input
                  type="text"
                  value={formWhy}
                  onChange={e => setFormWhy(e.target.value)}
                  placeholder="Ex: Poeira excessiva causa acionamento falso e parada da moega"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Linha 2: HOW (Como fazer) */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                6. HOW (Como fazer / Método e Plano Operacional detalhado) *
              </label>
              <textarea
                rows={2}
                value={formHow}
                onChange={e => setFormHow(e.target.value)}
                placeholder="Ex: Confeccionar suporte metálico na oficina, fixar chapa acrílica transparente e vedar com borracha esponjosa..."
                className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                required
              />
            </div>

            {/* Linha 3: WHERE, WHEN, WHO, HOW MUCH */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  3. WHERE (Onde / Setor) *
                </label>
                <select
                  value={formWhere}
                  onChange={e => setFormWhere(e.target.value)}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-none"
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
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-indigo-500 focus:outline-none"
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
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                >
                  {activeCollaborators.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  7. HOW MUCH (Quanto Custa R$)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={formHowMuch}
                  onChange={e => setFormHowMuch(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="0,00"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Linha 4: Prioridade, Categoria, Status inicial */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Grau de Prioridade *
                </label>
                <select
                  value={formPriority}
                  onChange={e => setFormPriority(e.target.value as PlanoPriority)}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 font-bold focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                >
                  <option value="Crítica">🔴 Crítica (Urgente / Risco Grave)</option>
                  <option value="Alta">🟠 Alta (Impacto Produtivo)</option>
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
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                >
                  {CATEGORIES.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Status Inicial
                </label>
                <select
                  value={formStatus}
                  onChange={e => setFormStatus(e.target.value as PlanoStatus)}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                >
                  <option value="Não Iniciado">Não Iniciado</option>
                  <option value="Em Andamento">Em Andamento</option>
                  <option value="Concluído">Concluído</option>
                </select>
              </div>
            </div>

            {/* Buttons */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-md flex items-center gap-2"
              >
                <CheckCircle2 size={16} />
                <span>Salvar Ação 5W2H</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FILTER BAR: Priority Filter Chips + Status Filter */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        {/* Priority Filter Bar */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <SlidersHorizontal size={14} className="text-indigo-600" />
              Filtro Rápido por Prioridade da Ação:
            </span>
            <span className="text-xs text-slate-400">
              {filteredActions.length} ações encontradas
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <button
              type="button"
              onClick={() => setPriorityFilter('TODAS')}
              className={`p-3 rounded-xl border text-left transition-all ${
                priorityFilter === 'TODAS'
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-300 dark:border-indigo-700 shadow-sm'
                  : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/60 hover:bg-slate-100'
              }`}
            >
              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Todas as Prioridades</div>
              <div className="text-lg font-black font-mono text-indigo-600 dark:text-indigo-400">
                {priorityCounts.total}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setPriorityFilter('Crítica')}
              className={`p-3 rounded-xl border text-left transition-all ${
                priorityFilter === 'Crítica'
                  ? 'bg-red-50 dark:bg-red-950/60 border-red-400 dark:border-red-700 shadow-sm ring-2 ring-red-400/40'
                  : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/60 hover:bg-red-50/50'
              }`}
            >
              <div className="text-[11px] font-bold text-red-700 dark:text-red-300 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-red-600"></span>
                Crítica
              </div>
              <div className="text-lg font-black font-mono text-red-600 dark:text-red-400">
                {priorityCounts.critica}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setPriorityFilter('Alta')}
              className={`p-3 rounded-xl border text-left transition-all ${
                priorityFilter === 'Alta'
                  ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-400 dark:border-amber-700 shadow-sm ring-2 ring-amber-400/40'
                  : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/60 hover:bg-amber-50/50'
              }`}
            >
              <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                Alta
              </div>
              <div className="text-lg font-black font-mono text-amber-600 dark:text-amber-400">
                {priorityCounts.alta}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setPriorityFilter('Média')}
              className={`p-3 rounded-xl border text-left transition-all ${
                priorityFilter === 'Média'
                  ? 'bg-yellow-50 dark:bg-yellow-950/60 border-yellow-400 dark:border-yellow-700 shadow-sm ring-2 ring-yellow-400/40'
                  : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/60 hover:bg-yellow-50/50'
              }`}
            >
              <div className="text-[11px] font-bold text-yellow-700 dark:text-yellow-300 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-yellow-500"></span>
                Média
              </div>
              <div className="text-lg font-black font-mono text-yellow-600 dark:text-yellow-400">
                {priorityCounts.media}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setPriorityFilter('Baixa')}
              className={`p-3 rounded-xl border text-left transition-all ${
                priorityFilter === 'Baixa'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 dark:border-emerald-700 shadow-sm ring-2 ring-emerald-400/40'
                  : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/60 hover:bg-emerald-50/50'
              }`}
            >
              <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                Baixa
              </div>
              <div className="text-lg font-black font-mono text-emerald-600 dark:text-emerald-400">
                {priorityCounts.baixa}
              </div>
            </button>
          </div>
        </div>

        {/* Secondary Filters: Search, Status, Sector, View Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Buscar por O quê, Como, Responsável, Setor..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
              />
            </div>

            <div>
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value as any)}
                className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
              >
                <option value="TODOS">Status: Todos</option>
                <option value="Não Iniciado">Não Iniciado</option>
                <option value="Em Andamento">Em Andamento</option>
                <option value="Concluído">Concluído</option>
                <option value="Atrasado">Atrasado</option>
              </select>
            </div>

            <div>
              <select
                value={sectorFilter}
                onChange={e => setSectorFilter(e.target.value as any)}
                className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
              >
                <option value="TODOS">Setor: Todos ({activeSectors.length})</option>
                {activeSectors.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Toggle: Grade (Cards 5W2H) vs Tabela / Lista */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 shrink-0 shadow-2xs">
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
              <span>Grade (Cards)</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Visualização em Tabela / Lista em Linhas"
            >
              <List size={14} />
              <span>Tabela / Lista</span>
            </button>
          </div>
        </div>
      </div>

      {/* VISUALIZAÇÃO: TABELA / LISTA OU GRADE DE CARDS */}
      {filteredActions.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center">
          <HelpCircle size={36} className="mx-auto text-slate-400 mb-3" />
          <h3 className="text-base font-bold text-slate-800 dark:text-white">Nenhuma ação 5W2H encontrada</h3>
          <p className="text-xs text-slate-500 mt-1">Tente ajustar os filtros ou cadastre uma nova ação acima.</p>
        </div>
      ) : viewMode === 'table' ? (
        /* MODO TABELA / LISTA EM LINHAS */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#1b5e91] dark:bg-[#124268] text-white border-b border-blue-900/30 text-[11px] font-extrabold uppercase tracking-wider">
                  <th 
                    onClick={() => {
                      if (tableSortBy === 'id') setTableSortAsc(!tableSortAsc);
                      else { setTableSortBy('id'); setTableSortAsc(false); }
                    }}
                    className="py-3 px-3 cursor-pointer hover:bg-blue-800/40 select-none whitespace-nowrap"
                  >
                    <div className="flex items-center gap-1">
                      <span>#ID</span>
                      <ArrowUpDown size={12} className="opacity-70" />
                    </div>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">Início</th>
                  <th className="py-3 px-3 whitespace-nowrap">Setor / Onde</th>
                  <th className="py-3 px-3 whitespace-nowrap">Categoria</th>
                  <th className="py-3 px-4 min-w-[220px]">O Quê (Pendência)</th>
                  <th className="py-3 px-4 min-w-[240px]">Como (Ação Operacional)</th>
                  <th className="py-3 px-3 whitespace-nowrap">Quem (Resp.)</th>
                  <th 
                    onClick={() => {
                      if (tableSortBy === 'prazo') setTableSortAsc(!tableSortAsc);
                      else { setTableSortBy('prazo'); setTableSortAsc(true); }
                    }}
                    className="py-3 px-3 cursor-pointer hover:bg-blue-800/40 select-none whitespace-nowrap"
                  >
                    <div className="flex items-center gap-1">
                      <span>Prazo</span>
                      <ArrowUpDown size={12} className="opacity-70" />
                    </div>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap text-right">Custo</th>
                  <th 
                    onClick={() => {
                      if (tableSortBy === 'prioridade') setTableSortAsc(!tableSortAsc);
                      else { setTableSortBy('prioridade'); setTableSortAsc(false); }
                    }}
                    className="py-3 px-3 cursor-pointer hover:bg-blue-800/40 select-none whitespace-nowrap text-center"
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
                    className="py-3 px-3 cursor-pointer hover:bg-blue-800/40 select-none whitespace-nowrap text-center"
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

                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                        index % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/40 dark:bg-slate-900/60'
                      } ${isCompleted ? 'opacity-75' : ''}`}
                    >
                      {/* ID */}
                      <td className="py-3 px-3 font-mono font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        #{item.id}
                      </td>

                      {/* Início */}
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {item.dataInicio || '—'}
                      </td>

                      {/* Setor */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {item.onde || item.setor}
                        </span>
                      </td>

                      {/* Categoria */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                          {item.categoria}
                        </span>
                      </td>

                      {/* Pendência */}
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-white leading-tight">
                          {item.pendencia}
                        </div>
                        {item.porQue && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                            <span className="font-semibold text-amber-600 dark:text-amber-400">Por quê:</span> {item.porQue}
                          </div>
                        )}
                      </td>

                      {/* Como / Ação */}
                      <td className="py-3 px-4">
                        <div className="text-slate-700 dark:text-slate-300 leading-snug line-clamp-2" title={item.descAcao}>
                          {item.descAcao}
                        </div>
                      </td>

                      {/* Responsável */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                          <User size={13} className="text-slate-400 shrink-0" />
                          <span>{item.responsavel}</span>
                        </div>
                      </td>

                      {/* Prazo */}
                      <td className="py-3 px-3 font-mono text-[11px] font-bold whitespace-nowrap">
                        <div className="flex items-center gap-1 text-slate-700 dark:text-slate-300">
                          <Calendar size={13} className="text-slate-400 shrink-0" />
                          <span>{item.prazo}</span>
                        </div>
                      </td>

                      {/* Custo */}
                      <td className="py-3 px-3 font-mono font-semibold text-emerald-600 dark:text-emerald-400 text-right whitespace-nowrap">
                        {item.quantoCusta ? `R$ ${item.quantoCusta.toFixed(2)}` : '—'}
                      </td>

                      {/* Prioridade */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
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
                      </td>

                      {/* Status */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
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
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          {!isCompleted ? (
                            <button
                              type="button"
                              onClick={() => handleQuickStatusChange(item, 'Concluído')}
                              className="p-1 rounded text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
                              title="Concluir ação"
                            >
                              <CheckCircle2 size={15} />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleQuickStatusChange(item, 'Em Andamento')}
                              className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              title="Reabrir ação"
                            >
                              <Clock size={15} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Excluir ação #${item.id} - "${item.pendencia}"?`)) {
                                onDeleteAction(item.id);
                              }
                            }}
                            className="p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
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
          <div className="p-3 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Exibindo <strong>{displayedActions.length}</strong> de <strong>{actions.length}</strong> ações</span>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                ✓ {displayedActions.filter(a => a.status === 'Concluído').length} Concluídas
              </span>
              <span>•</span>
              <span className="text-blue-600 dark:text-blue-400 font-bold">
                ⚡ {displayedActions.filter(a => a.status === 'Em Andamento').length} Em Andamento
              </span>
            </div>
          </div>
        </div>
      ) : (
        /* MODO GRADE (CARDS 5W2H) */
        <div className="grid grid-cols-1 gap-4">
          {filteredActions.map(item => {
            const isCompleted = item.status === 'Concluído';
            const isCritical = item.prioridade === 'Crítica';
            const isHigh = item.prioridade === 'Alta';

            return (
              <div
                key={item.id}
                className={`bg-white dark:bg-slate-900 rounded-2xl border transition-all shadow-sm overflow-hidden ${
                  isCompleted
                    ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/10'
                    : isCritical
                    ? 'border-red-300 dark:border-red-900/60 ring-1 ring-red-400/20'
                    : isHigh
                    ? 'border-amber-300 dark:border-amber-900/60'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {/* Header Card: ID, Category, Priority Badge, Status Badge & Quick Actions */}
                <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-xs px-2.5 py-1 bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-lg">
                      #5W2H-{item.id}
                    </span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                      {item.categoria}
                    </span>
                    <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                      item.prioridade === 'Crítica'
                        ? 'bg-red-100 text-red-800 border-red-300 dark:bg-red-950 dark:text-red-300 dark:border-red-800'
                        : item.prioridade === 'Alta'
                        ? 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800'
                        : item.prioridade === 'Média'
                        ? 'bg-yellow-100 text-yellow-800 border-yellow-300 dark:bg-yellow-950 dark:text-yellow-300 dark:border-yellow-800'
                        : 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800'
                    }`}>
                      Prioridade {item.prioridade}
                    </span>
                  </div>

                  {/* Status & Quick Toggle */}
                  <div className="flex items-center gap-2">
                    <span className={`px-3 py-1 rounded-full text-xs font-black uppercase flex items-center gap-1.5 border ${
                      isCompleted
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300'
                        : item.status === 'Em Andamento'
                        ? 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950 dark:text-blue-300'
                        : item.status === 'Atrasado'
                        ? 'bg-red-100 text-red-800 border-red-300 dark:bg-red-950 dark:text-red-300 animate-pulse'
                        : 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300'
                    }`}>
                      {isCompleted ? <CheckCircle2 size={13} /> : <Clock size={13} />}
                      {item.status}
                    </span>

                    {/* Quick status button */}
                    {!isCompleted ? (
                      <button
                        type="button"
                        onClick={() => handleQuickStatusChange(item, 'Concluído')}
                        className="px-2.5 py-1 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                        title="Marcar como Concluída"
                      >
                        <CheckCircle2 size={13} />
                        <span>Concluir</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleQuickStatusChange(item, 'Em Andamento')}
                        className="px-2.5 py-1 text-xs font-bold bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg transition-all cursor-pointer"
                        title="Reabrir Ação"
                      >
                        Reabrir
                      </button>
                    )}
                  </div>
                </div>

                {/* 5W2H Matrix Body */}
                <div className="p-5 space-y-4">
                  {/* WHAT & WHY */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-3 bg-indigo-50/50 dark:bg-indigo-950/20 rounded-xl border border-indigo-100 dark:border-indigo-900/50">
                      <div className="text-[10px] font-black uppercase text-indigo-700 dark:text-indigo-400 tracking-wider flex items-center gap-1 mb-1">
                        <Tag size={12} />
                        WHAT (O quê / Pendência)
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {item.pendencia}
                      </div>
                    </div>

                    <div className="p-3 bg-amber-50/50 dark:bg-amber-950/20 rounded-xl border border-amber-100 dark:border-amber-900/50">
                      <div className="text-[10px] font-black uppercase text-amber-700 dark:text-amber-400 tracking-wider flex items-center gap-1 mb-1">
                        <HelpCircle size={12} />
                        WHY (Por quê / Causa Raiz / Justificativa)
                      </div>
                      <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        {item.porQue || <span className="text-slate-400 italic">Causa raiz não especificada</span>}
                      </div>
                    </div>
                  </div>

                  {/* HOW (Como fazer) */}
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
                    <div className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400 tracking-wider flex items-center gap-1 mb-1">
                      <Wrench size={12} />
                      HOW (Como / Ação Operacional a ser Executada)
                    </div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 leading-relaxed">
                      {item.descAcao}
                    </div>
                  </div>

                  {/* 4 Pillars: WHERE, WHEN, WHO, HOW MUCH */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
                      <MapPin size={16} className="text-slate-400 flex-shrink-0" />
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase">WHERE (Onde)</div>
                        <div className="text-xs font-bold text-slate-800 dark:text-white truncate">
                          {item.onde || item.setor}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
                      <Calendar size={16} className="text-slate-400 flex-shrink-0" />
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase">WHEN (Prazo)</div>
                        <div className="text-xs font-mono font-bold text-slate-800 dark:text-white">
                          {item.prazo}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
                      <User size={16} className="text-slate-400 flex-shrink-0" />
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase">WHO (Quem)</div>
                        <div className="text-xs font-bold text-slate-800 dark:text-white truncate">
                          {item.responsavel}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
                      <DollarSign size={16} className="text-slate-400 flex-shrink-0" />
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase">HOW MUCH (Custo)</div>
                        <div className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {item.quantoCusta ? `R$ ${item.quantoCusta.toFixed(2)}` : 'R$ 0,00'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

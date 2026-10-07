import React, { useState, useMemo } from 'react';
import { 
  NcAc2Record, 
  NcAc2Plano5W2HItem, 
  Plano5W2HPriority, 
  Plano5W2HStatus,
  NcAc2EficaciaStatus 
} from '../../../types/ncAc2Types';
import { 
  Target, 
  Plus, 
  Trash2, 
  Edit2, 
  Calendar, 
  DollarSign, 
  MapPin, 
  HelpCircle, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Search, 
  LayoutGrid, 
  List, 
  ShieldAlert, 
  UserCheck, 
  ArrowRight,
  FileCheck2,
  Sparkles
} from 'lucide-react';

interface NcAc2Plano5W2HTabProps {
  records: NcAc2Record[];
  activeRecordId: string | null;
  onSelectRecord: (id: string) => void;
  onSaveRecord: (record: NcAc2Record) => void;
  onNavigateTab: (tab: any) => void;
  currentUserName: string;
}

export const NcAc2Plano5W2HTab: React.FC<NcAc2Plano5W2HTabProps> = ({
  records,
  activeRecordId,
  onSelectRecord,
  onSaveRecord,
  onNavigateTab,
  currentUserName
}) => {
  const activeRecord = records.find(r => r.id === activeRecordId) || records[0];

  // Modo de filtro: 'nc_ativa' (somente da NC selecionada) ou 'todas' (visão macro consolidada)
  const [scopeFilter, setScopeFilter] = useState<'nc_ativa' | 'todas'>('nc_ativa');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | Plano5W2HStatus>('TODOS');
  const [priorityFilter, setPriorityFilter] = useState<'TODAS' | Plano5W2HPriority>('TODAS');
  const [searchTerm, setSearchTerm] = useState('');

  // Modal 5W2H State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingActionId, setEditingActionId] = useState<string | null>(null);

  const [formWhat, setFormWhat] = useState('');
  const [formWhy, setFormWhy] = useState('');
  const [formWhere, setFormWhere] = useState('');
  const [formWhenStart, setFormWhenStart] = useState(new Date().toISOString().split('T')[0]);
  const [formWhenDeadline, setFormWhenDeadline] = useState('');
  const [formWho, setFormWho] = useState('');
  const [formHow, setFormHow] = useState('');
  const [formHowMuch, setFormHowMuch] = useState<number | ''>(0);
  const [formPriority, setFormPriority] = useState<Plano5W2HPriority>('Média');
  const [formStatus, setFormStatus] = useState<Plano5W2HStatus>('Não Iniciado');
  const [formNotes, setFormNotes] = useState('');

  // Bloco de Eficácia State
  const [eficaciaStatus, setEficaciaStatus] = useState<NcAc2EficaciaStatus>(
    activeRecord?.eficacia?.status || 'Pendente'
  );
  const [eficaciaParecer, setEficaciaParecer] = useState(activeRecord?.eficacia?.parecer || '');
  const [eficaciaEvidencias, setEficaciaEvidencias] = useState(activeRecord?.eficacia?.evidencias || '');
  const [eficaciaSalva, setEficaciaSalva] = useState(false);

  // Sincroniza Eficácia quando muda de NC
  React.useEffect(() => {
    if (activeRecord) {
      setEficaciaStatus(activeRecord.eficacia?.status || 'Pendente');
      setEficaciaParecer(activeRecord.eficacia?.parecer || '');
      setEficaciaEvidencias(activeRecord.eficacia?.evidencias || '');
    }
  }, [activeRecord?.id]);

  if (!activeRecord) {
    return (
      <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
        <p className="text-sm text-slate-500">Nenhuma Não Conformidade disponível para criação de Planos de Ação.</p>
      </div>
    );
  }

  // Lista de ações a exibir
  const displayedActions = useMemo(() => {
    let list: Array<NcAc2Plano5W2HItem & { parentRecord: NcAc2Record }> = [];

    if (scopeFilter === 'nc_ativa') {
      list = (activeRecord.planos5W2H || []).map(a => ({ ...a, parentRecord: activeRecord }));
    } else {
      list = records.flatMap(r => (r.planos5W2H || []).map(a => ({ ...a, parentRecord: r })));
    }

    return list.filter(item => {
      if (statusFilter !== 'TODOS' && item.status !== statusFilter) return false;
      if (priorityFilter !== 'TODAS' && item.priority !== priorityFilter) return false;
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchesWhat = item.what.toLowerCase().includes(term);
        const matchesWho = item.who.toLowerCase().includes(term);
        const matchesWhy = item.why.toLowerCase().includes(term);
        const matchesWhere = item.where.toLowerCase().includes(term);
        const matchesNC = item.parentRecord.numRegistro.toLowerCase().includes(term);
        if (!matchesWhat && !matchesWho && !matchesWhy && !matchesWhere && !matchesNC) return false;
      }
      return true;
    });
  }, [activeRecord, records, scopeFilter, statusFilter, priorityFilter, searchTerm]);

  // Abertura do modal para nova ação
  const handleOpenNewModal = () => {
    setEditingActionId(null);
    setFormWhat('');
    setFormWhy(activeRecord.ishikawa?.causaRaizConclusiva ? `Eliminar causa raiz: ${activeRecord.ishikawa.causaRaizConclusiva}` : '');
    setFormWhere(activeRecord.onde || '');
    setFormWhenStart(new Date().toISOString().split('T')[0]);
    setFormWhenDeadline(new Date(Date.now() + 10 * 84600000).toISOString().split('T')[0]);
    setFormWho('');
    setFormHow('');
    setFormHowMuch(0);
    setFormPriority(activeRecord.gravidade === 'Crítica' ? 'Crítica' : 'Média');
    setFormStatus('Não Iniciado');
    setFormNotes('');
    setIsModalOpen(true);
  };

  // Abertura do modal para edição
  const handleOpenEditModal = (item: NcAc2Plano5W2HItem) => {
    setEditingActionId(item.id);
    setFormWhat(item.what);
    setFormWhy(item.why);
    setFormWhere(item.where);
    setFormWhenStart(item.whenStart);
    setFormWhenDeadline(item.whenDeadline);
    setFormWho(item.who);
    setFormHow(item.how);
    setFormHowMuch(item.howMuch);
    setFormPriority(item.priority);
    setFormStatus(item.status);
    setFormNotes(item.observacoes || '');
    setIsModalOpen(true);
  };

  // Salvar no Modal
  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formWhat.trim() || !formWho.trim() || !formWhenDeadline) {
      alert('Preencha os campos obrigatórios: O quê (What), Quem (Who) e Prazo (When Deadline).');
      return;
    }

    const currentPlans = activeRecord.planos5W2H || [];
    let updatedPlans: NcAc2Plano5W2HItem[];

    if (editingActionId) {
      updatedPlans = currentPlans.map(p => p.id === editingActionId ? {
        ...p,
        what: formWhat.trim(),
        why: formWhy.trim(),
        where: formWhere.trim(),
        whenStart: formWhenStart,
        whenDeadline: formWhenDeadline,
        who: formWho.trim(),
        how: formHow.trim(),
        howMuch: Number(formHowMuch) || 0,
        priority: formPriority,
        status: formStatus,
        observacoes: formNotes.trim(),
        concluidoEm: formStatus === 'Concluído' ? (p.concluidoEm || new Date().toISOString().split('T')[0]) : undefined
      } : p);
    } else {
      const newPlan: NcAc2Plano5W2HItem = {
        id: `5w2h-${Date.now()}`,
        what: formWhat.trim(),
        why: formWhy.trim(),
        where: formWhere.trim(),
        whenStart: formWhenStart,
        whenDeadline: formWhenDeadline,
        who: formWho.trim(),
        how: formHow.trim(),
        howMuch: Number(formHowMuch) || 0,
        priority: formPriority,
        status: formStatus,
        observacoes: formNotes.trim(),
        concluidoEm: formStatus === 'Concluído' ? new Date().toISOString().split('T')[0] : undefined
      };
      updatedPlans = [...currentPlans, newPlan];
    }

    const updatedRecord: NcAc2Record = {
      ...activeRecord,
      planos5W2H: updatedPlans,
      atualizadoEm: new Date().toISOString(),
      workflowStage: updatedPlans.every(p => p.status === 'Concluído') ? 'validacao_eficacia' : 'execucao'
    };

    onSaveRecord(updatedRecord);
    setIsModalOpen(false);
  };

  // Excluir Ação
  const handleDeleteAction = (actionId: string, parentRec: NcAc2Record) => {
    if (!confirm('Deseja excluir esta ação 5W2H?')) return;
    const updatedPlans = parentRec.planos5W2H.filter(p => p.id !== actionId);
    onSaveRecord({
      ...parentRec,
      planos5W2H: updatedPlans,
      atualizadoEm: new Date().toISOString()
    });
  };

  // Salvar Validação de Eficácia
  const handleSaveEficacia = () => {
    const isEficaz = eficaciaStatus === 'Eficaz';
    const updatedRecord: NcAc2Record = {
      ...activeRecord,
      eficacia: {
        status: eficaciaStatus,
        dataValidacao: new Date().toISOString().split('T')[0],
        responsavel: currentUserName,
        parecer: eficaciaParecer.trim(),
        evidencias: eficaciaEvidencias.trim()
      },
      statusGeral: isEficaz ? 'Concluído' : 'Em Andamento',
      workflowStage: isEficaz ? 'encerrada' : 'validacao_eficacia',
      atualizadoEm: new Date().toISOString()
    };

    onSaveRecord(updatedRecord);
    setEficaciaSalva(true);
    setTimeout(() => setEficaciaSalva(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* SELETOR SUPERIOR DA NC E MODO DE ESCOPO */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center font-bold">
            <Target size={20} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Plano de Ação 5W2H Integrado
              <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                {activeRecord.numRegistro}
              </span>
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Desvio: <strong className="text-slate-700 dark:text-slate-300">{activeRecord.descricaoDesvio}</strong>
            </p>
          </div>
        </div>

        {/* Controles de Escopo e Ação */}
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          {/* Seletor de Escopo: Apenas esta NC vs Todas as Ações */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
            <button
              type="button"
              onClick={() => setScopeFilter('nc_ativa')}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                scopeFilter === 'nc_ativa'
                  ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Esta NC ({activeRecord.planos5W2H?.length || 0})
            </button>
            <button
              type="button"
              onClick={() => setScopeFilter('todas')}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                scopeFilter === 'todas'
                  ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Todas as NCs ({records.reduce((acc, r) => acc + (r.planos5W2H?.length || 0), 0)})
            </button>
          </div>

          {/* Seletor de NC */}
          {scopeFilter === 'nc_ativa' && (
            <select
              value={activeRecord.id}
              onChange={e => onSelectRecord(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none"
            >
              {records.map(r => (
                <option key={r.id} value={r.id}>
                  {r.numRegistro} ({r.planos5W2H?.length || 0} ações)
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={handleOpenNewModal}
            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-sm cursor-pointer shrink-0"
          >
            <Plus size={14} />
            Nova Ação 5W2H
          </button>
        </div>
      </div>

      {/* FILTROS E BUSCA RÁPIDA */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Busca */}
          <div className="relative w-full sm:w-60">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar ação, responsável..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none"
            />
          </div>

          {/* Filtro Status */}
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as any)}
            className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold"
          >
            <option value="TODOS">Todos os Status</option>
            <option value="Não Iniciado">Não Iniciado</option>
            <option value="Em Andamento">Em Andamento</option>
            <option value="Concluído">Concluído</option>
            <option value="Atrasado">Atrasado</option>
          </select>

          {/* Filtro Prioridade */}
          <select
            value={priorityFilter}
            onChange={e => setPriorityFilter(e.target.value as any)}
            className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold"
          >
            <option value="TODAS">Todas Prioridades</option>
            <option value="Crítica">Crítica</option>
            <option value="Alta">Alta</option>
            <option value="Média">Média</option>
            <option value="Baixa">Baixa</option>
          </select>
        </div>

        {/* Seletor Tabela / Cards */}
        <div className="flex items-center gap-1 self-end md:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`p-2 rounded-xl transition ${
              viewMode === 'table'
                ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white'
                : 'text-slate-400 hover:text-slate-600'
            }`}
            title="Visualização em Tabela"
          >
            <List size={16} />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`p-2 rounded-xl transition ${
              viewMode === 'cards'
                ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white'
                : 'text-slate-400 hover:text-slate-600'
            }`}
            title="Visualização em Cards"
          >
            <LayoutGrid size={16} />
          </button>
        </div>
      </div>

      {/* EXIBIÇÃO DAS AÇÕES 5W2H (TABELA OU CARDS) */}
      {viewMode === 'table' ? (
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold bg-slate-50/60 dark:bg-slate-800/40">
                  {scopeFilter === 'todas' && <th className="py-2.5 px-3">NC</th>}
                  <th className="py-2.5 px-3 min-w-[200px]">What (O quê)</th>
                  <th className="py-2.5 px-3 min-w-[150px]">Why (Por quê)</th>
                  <th className="py-2.5 px-3 min-w-[110px]">Where (Onde)</th>
                  <th className="py-2.5 px-3 min-w-[110px]">Who (Quem)</th>
                  <th className="py-2.5 px-3 min-w-[110px]">When (Prazo)</th>
                  <th className="py-2.5 px-3 min-w-[150px]">How (Como)</th>
                  <th className="py-2.5 px-3 text-right">How Much (R$)</th>
                  <th className="py-2.5 px-3 text-center">Prioridade</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {displayedActions.map(action => (
                  <tr key={action.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    {scopeFilter === 'todas' && (
                      <td className="py-3 px-3 font-mono font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                        {action.parentRecord.numRegistro}
                      </td>
                    )}
                    <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">
                      {action.what}
                      {action.origemFmeaId && (
                        <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                          FMEA
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {action.why}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {action.where}
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-800 dark:text-slate-200">
                      {action.who}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-mono text-slate-600 dark:text-slate-300">
                      {action.whenDeadline.split('-').reverse().join('/')}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-400 leading-snug">
                      {action.how}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-700 dark:text-slate-300">
                      {action.howMuch > 0 ? `R$ ${action.howMuch.toLocaleString('pt-BR')}` : 'R$ 0'}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        action.priority === 'Crítica'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                          : action.priority === 'Alta'
                          ? 'bg-orange-100 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300'
                          : action.priority === 'Média'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                      }`}>
                        {action.priority}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        action.status === 'Concluído'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : action.status === 'Em Andamento'
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                          : action.status === 'Atrasado'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}>
                        {action.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(action)}
                          className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                          title="Editar"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAction(action.id, action.parentRecord)}
                          className="p-1 rounded text-slate-400 hover:text-rose-500 cursor-pointer"
                          title="Excluir"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {displayedActions.length === 0 && (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-slate-400 italic">
                      Nenhuma ação 5W2H encontrada com os filtros selecionados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* VISUALIZAÇÃO EM CARDS */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayedActions.map(action => (
            <div 
              key={action.id}
              className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between space-y-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400">
                    {action.parentRecord.numRegistro}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      action.priority === 'Crítica' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {action.priority}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                      action.status === 'Concluído' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                    }`}>
                      {action.status}
                    </span>
                  </div>
                </div>

                <h5 className="text-xs font-bold text-slate-900 dark:text-white mb-1 leading-snug">
                  {action.what}
                </h5>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
                  <strong className="text-slate-700 dark:text-slate-300">Por quê:</strong> {action.why}
                </p>

                <div className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-1.5">
                    <MapPin size={12} className="text-slate-400" />
                    <span>{action.where}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <UserCheck size={12} className="text-slate-400" />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{action.who}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Calendar size={12} className="text-slate-400" />
                    <span>Prazo: {action.whenDeadline.split('-').reverse().join('/')}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                  {action.howMuch > 0 ? `R$ ${action.howMuch.toLocaleString('pt-BR')}` : 'Sem custo'}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleOpenEditModal(action)}
                    className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <Edit2 size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteAction(action.id, action.parentRecord)}
                    className="p-1 rounded text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* BLOCO DE VALIDAÇÃO DE EFICÁCIA (FINALIZAÇÃO DO CICLO DA NC) */}
      {scopeFilter === 'nc_ativa' && (
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-2">
              <FileCheck2 size={16} />
              Validação de Eficácia do Plano de Ação ({activeRecord.numRegistro})
            </span>

            {eficaciaSalva && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-bold animate-pulse">
                <CheckCircle2 size={14} />
                Parecer de eficácia atualizado!
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Status da Eficácia
              </label>
              <select
                value={eficaciaStatus}
                onChange={e => setEficaciaStatus(e.target.value as NcAc2EficaciaStatus)}
                className={`w-full px-3 py-2 rounded-xl font-bold border outline-none ${
                  eficaciaStatus === 'Eficaz'
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 text-emerald-800 dark:text-emerald-200'
                    : eficaciaStatus === 'Ineficaz'
                    ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-400 text-rose-800 dark:text-rose-200'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                }`}
              >
                <option value="Pendente">Pendente (Ações em execução)</option>
                <option value="Em Análise">Em Análise (Acompanhamento em lote)</option>
                <option value="Eficaz">Eficaz (Causa Raiz Bloqueada - Encerrar NC)</option>
                <option value="Ineficaz">Ineficaz (Reincidência - Reabrir Ishikawa)</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Parecer Conclusivo do Avaliador
              </label>
              <input
                type="text"
                placeholder="Descreva a comprovação prática de que a causa raiz não voltou a acontecer..."
                value={eficaciaParecer}
                onChange={e => setEficaciaParecer(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="lg:col-span-3">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Evidências Objetivas (Laudos, números de lotes subsequentes, fotos, auditorias)
              </label>
              <input
                type="text"
                placeholder="Ex: Laudo laboratorial CE056030 sem impurezas; 10 lotes processados sem desvios."
                value={eficaciaEvidencias}
                onChange={e => setEficaciaEvidencias(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end pt-2">
            <button
              type="button"
              onClick={handleSaveEficacia}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-sm cursor-pointer"
            >
              <CheckCircle2 size={14} />
              Salvar Parecer de Eficácia
            </button>
          </div>
        </div>
      )}

      {/* MODAL PARA NOVA / EDITAR AÇÃO 5W2H */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Target size={16} className="text-sky-500" />
                {editingActionId ? 'Editar Ação 5W2H' : 'Nova Ação no Plano 5W2H'}
                <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                  {activeRecord.numRegistro}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  WHAT (O quê / Ação Preventiva ou Corretiva) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Qual ação exata deve ser executada?"
                  value={formWhat}
                  onChange={e => setFormWhat(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-sky-500 font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  WHY (Por quê / Justificativa / Causa a combater)
                </label>
                <input
                  type="text"
                  placeholder="Por que essa ação é necessária?"
                  value={formWhy}
                  onChange={e => setFormWhy(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    WHERE (Onde / Local de execução)
                  </label>
                  <input
                    type="text"
                    placeholder="Local, máquina ou setor"
                    value={formWhere}
                    onChange={e => setFormWhere(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    WHO (Quem / Responsável) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Nome do executor"
                    value={formWho}
                    onChange={e => setFormWho(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-sky-500 font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    WHEN (Início)
                  </label>
                  <input
                    type="date"
                    value={formWhenStart}
                    onChange={e => setFormWhenStart(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    WHEN (Prazo Limite / Término) *
                  </label>
                  <input
                    type="date"
                    required
                    value={formWhenDeadline}
                    onChange={e => setFormWhenDeadline(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs outline-none font-bold text-sky-700 dark:text-sky-300"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  HOW (Como / Descrição do Método / Instruções)
                </label>
                <textarea
                  rows={2}
                  placeholder="Detalhamento operacional de como a ação será implementada..."
                  value={formHow}
                  onChange={e => setFormHow(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-sky-500 leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    HOW MUCH (Custo R$)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={formHowMuch}
                    onChange={e => setFormHowMuch(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Prioridade
                  </label>
                  <select
                    value={formPriority}
                    onChange={e => setFormPriority(e.target.value as Plano5W2HPriority)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold"
                  >
                    <option value="Baixa">Baixa</option>
                    <option value="Média">Média</option>
                    <option value="Alta">Alta</option>
                    <option value="Crítica">Crítica</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Status Atual
                  </label>
                  <select
                    value={formStatus}
                    onChange={e => setFormStatus(e.target.value as Plano5W2HStatus)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold"
                  >
                    <option value="Não Iniciado">Não Iniciado</option>
                    <option value="Em Andamento">Em Andamento</option>
                    <option value="Concluído">Concluído</option>
                    <option value="Atrasado">Atrasado</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Observações / Andamento
                </label>
                <input
                  type="text"
                  placeholder="Comentários sobre execução ou fornecedores..."
                  value={formNotes}
                  onChange={e => setFormNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-400 font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold cursor-pointer transition shadow-md"
                >
                  Salvar Ação 5W2H
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

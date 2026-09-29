import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  FileText,
  Trash2,
  Edit2,
  X,
  Target,
  Check,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { ActionItem, PlanoReuniao } from '../types';
import { db } from '../../../services/firebaseConfig';

interface Props {
  actions: ActionItem[];
  collaboratorsList: string[];
}

const STORAGE_KEY_REUNIOES = 'capricornio_plano_reunioes_v1';

export const PlanoReunioesTab: React.FC<Props> = ({
  actions,
  collaboratorsList
}) => {
  const [reunioes, setReunioes] = useState<PlanoReuniao[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_REUNIOES);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | PlanoReuniao['status']>('TODOS');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReuniaoId, setEditingReuniaoId] = useState<string | null>(null);

  // Form State
  const [formTitulo, setFormTitulo] = useState('');
  const [formData, setFormData] = useState(new Date().toISOString().split('T')[0]);
  const [formHorario, setFormHorario] = useState('09:00');
  const [formLocal, setFormLocal] = useState('Sala de Reuniões Operacional');
  const [formItensPauta, setFormItensPauta] = useState<number[]>([]);
  const [formParticipantes, setFormParticipantes] = useState<string[]>([]);
  const [formPautaDescricao, setFormPautaDescricao] = useState('');
  const [formStatus, setFormStatus] = useState<PlanoReuniao['status']>('Agendada');
  const [formAtaDecisoes, setFormAtaDecisoes] = useState('');

  // Expand Ata State por Card
  const [expandedAta, setExpandedAta] = useState<Record<string, boolean>>({});

  // Carregar do Firestore na montagem
  useEffect(() => {
    let isMounted = true;
    const fetchReunioes = async () => {
      try {
        const snap = await db.collection('plano_acao_reunioes').orderBy('data', 'desc').get();
        if (!snap.empty && isMounted) {
          const list: PlanoReuniao[] = [];
          snap.forEach(doc => {
            list.push({ id: doc.id, ...(doc.data() as any) });
          });
          setReunioes(list);
          try {
            localStorage.setItem(STORAGE_KEY_REUNIOES, JSON.stringify(list));
          } catch {}
        }
      } catch (err) {
        console.warn('[PlanoReunioesTab] Erro ao sincronizar do Firestore, usando localStorage:', err);
      }
    };
    fetchReunioes();
    return () => {
      isMounted = false;
    };
  }, []);

  const saveReunioesList = (list: PlanoReuniao[]) => {
    setReunioes(list);
    try {
      localStorage.setItem(STORAGE_KEY_REUNIOES, JSON.stringify(list));
    } catch {}
  };

  const handleOpenNew = () => {
    setEditingReuniaoId(null);
    setFormTitulo('');
    setFormData(new Date().toISOString().split('T')[0]);
    setFormHorario('09:00');
    setFormLocal('Sala de Reuniões Operacional');
    setFormItensPauta([]);
    setFormParticipantes([]);
    setFormPautaDescricao('');
    setFormStatus('Agendada');
    setFormAtaDecisoes('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (r: PlanoReuniao) => {
    setEditingReuniaoId(r.id);
    setFormTitulo(r.titulo);
    setFormData(r.data);
    setFormHorario(r.horario);
    setFormLocal(r.local);
    setFormItensPauta(r.itensPauta || []);
    setFormParticipantes(r.participantes || []);
    setFormPautaDescricao(r.pautaDescricao || '');
    setFormStatus(r.status);
    setFormAtaDecisoes(r.ataDecisoes || '');
    setIsModalOpen(true);
  };

  const handleSaveReuniao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitulo.trim() || !formData) {
      alert('Preencha ao menos o assunto e a data da reunião.');
      return;
    }

    if (editingReuniaoId) {
      const updated: PlanoReuniao = {
        id: editingReuniaoId,
        titulo: formTitulo.trim(),
        data: formData,
        horario: formHorario,
        local: formLocal.trim(),
        itensPauta: formItensPauta,
        participantes: formParticipantes,
        status: formStatus,
        pautaDescricao: formPautaDescricao.trim() || undefined,
        ataDecisoes: formAtaDecisoes.trim() || undefined,
        criadoEm: reunioes.find(r => r.id === editingReuniaoId)?.criadoEm || new Date().toISOString()
      };

      const newList = reunioes.map(r => r.id === editingReuniaoId ? updated : r);
      saveReunioesList(newList);

      try {
        await db.collection('plano_acao_reunioes').doc(editingReuniaoId).set(updated, { merge: true });
      } catch (err) {
        console.warn('Erro ao salvar reunião no Firestore:', err);
      }
    } else {
      const newId = `reuniao_${Date.now()}`;
      const newReuniao: PlanoReuniao = {
        id: newId,
        titulo: formTitulo.trim(),
        data: formData,
        horario: formHorario,
        local: formLocal.trim(),
        itensPauta: formItensPauta,
        participantes: formParticipantes,
        status: formStatus,
        pautaDescricao: formPautaDescricao.trim() || undefined,
        ataDecisoes: formAtaDecisoes.trim() || undefined,
        criadoEm: new Date().toISOString()
      };

      const newList = [newReuniao, ...reunioes];
      saveReunioesList(newList);

      try {
        await db.collection('plano_acao_reunioes').doc(newId).set(newReuniao);
      } catch (err) {
        console.warn('Erro ao criar reunião no Firestore:', err);
      }
    }

    setIsModalOpen(false);
  };

  const handleDeleteReuniao = async (id: string, titulo: string) => {
    if (!window.confirm(`Tem certeza que deseja excluir o agendamento da reunião "${titulo}"?`)) return;
    const newList = reunioes.filter(r => r.id !== id);
    saveReunioesList(newList);
    try {
      await db.collection('plano_acao_reunioes').doc(id).delete();
    } catch (err) {
      console.warn('Erro ao deletar reunião do Firestore:', err);
    }
  };

  const handleToggleConcluir = async (r: PlanoReuniao) => {
    const nextStatus: PlanoReuniao['status'] = r.status === 'Realizada' ? 'Agendada' : 'Realizada';
    const updated = { ...r, status: nextStatus };
    const newList = reunioes.map(item => item.id === r.id ? updated : item);
    saveReunioesList(newList);
    try {
      await db.collection('plano_acao_reunioes').doc(r.id).set(updated, { merge: true });
    } catch (err) {
      console.warn('Erro ao atualizar status da reunião:', err);
    }
  };

  const toggleItemPauta = (actionId: number) => {
    setFormItensPauta(prev =>
      prev.includes(actionId) ? prev.filter(id => id !== actionId) : [...prev, actionId]
    );
  };

  const toggleParticipante = (name: string) => {
    setFormParticipantes(prev =>
      prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name]
    );
  };

  // Filtragem
  const filteredReunioes = useMemo(() => {
    return reunioes.filter(r => {
      if (statusFilter !== 'TODOS' && r.status !== statusFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchTitulo = r.titulo.toLowerCase().includes(q);
        const matchLocal = r.local?.toLowerCase().includes(q);
        const matchPauta = r.pautaDescricao?.toLowerCase().includes(q);
        const matchPart = r.participantes?.some(p => p.toLowerCase().includes(q));
        const matchItem = r.itensPauta?.some(id => String(id) === q || `item ${id}`.includes(q));
        if (!matchTitulo && !matchLocal && !matchPauta && !matchPart && !matchItem) return false;
      }
      return true;
    }).sort((a, b) => b.data.localeCompare(a.data) || b.horario.localeCompare(a.horario));
  }, [reunioes, statusFilter, searchTerm]);

  // Contadores
  const totalAgendadas = reunioes.filter(r => r.status === 'Agendada').length;
  const totalRealizadas = reunioes.filter(r => r.status === 'Realizada').length;

  const formatDateBR = (dateStr: string) => {
    if (!dateStr) return '—';
    const parts = dateStr.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return dateStr;
  };

  return (
    <div className="space-y-6">
      {/* Barra de Topo com KPIs e Ação de Agendamento */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] uppercase font-bold tracking-wider text-slate-400">Total de Reuniões</span>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">{reunioes.length}</div>
          </div>
          <Calendar className="w-8 h-8 text-indigo-500 opacity-80" />
        </div>

        <div className="bg-blue-600 dark:bg-blue-600 border border-blue-700 rounded-xl p-4 shadow-sm text-white flex items-center justify-between">
          <div>
            <span className="text-[11px] uppercase font-bold tracking-wider text-blue-100">Agendadas</span>
            <div className="text-2xl font-black text-white mt-1">{totalAgendadas}</div>
          </div>
          <Clock className="w-8 h-8 text-blue-200" />
        </div>

        <div className="bg-emerald-600 dark:bg-emerald-600 border border-emerald-700 rounded-xl p-4 shadow-sm text-white flex items-center justify-between">
          <div>
            <span className="text-[11px] uppercase font-bold tracking-wider text-emerald-100">Realizadas</span>
            <div className="text-2xl font-black text-white mt-1">{totalRealizadas}</div>
          </div>
          <CheckCircle2 className="w-8 h-8 text-emerald-200" />
        </div>
      </div>

      {/* Barra de Filtros e Botão Novo Agendamento */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-2.5 w-full sm:w-auto">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por assunto, item, local, participante..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1.5 focus:ring-indigo-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as any)}
            className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-slate-200 cursor-pointer focus:outline-none focus:ring-1.5 focus:ring-indigo-500"
          >
            <option value="TODOS">Todos os Status</option>
            <option value="Agendada">Agendada</option>
            <option value="Em Andamento">Em Andamento</option>
            <option value="Realizada">Realizada</option>
            <option value="Cancelada">Cancelada</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleOpenNew}
          className="w-full sm:w-auto px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm shrink-0"
        >
          <Plus size={15} />
          <span>Agendar Reunião</span>
        </button>
      </div>

      {/* Lista de Reuniões */}
      {filteredReunioes.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center">
          <Calendar size={36} className="mx-auto text-slate-400 mb-3" />
          <h3 className="text-base font-bold text-slate-800 dark:text-white">Nenhuma reunião encontrada</h3>
          <p className="text-xs text-slate-500 mt-1">Clique em "Agendar Reunião" para registrar pautas e deliberações de itens 5W2H.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredReunioes.map(r => {
            const isDone = r.status === 'Realizada';
            const isCanc = r.status === 'Cancelada';
            const isExpanded = !!expandedAta[r.id];

            return (
              <div
                key={r.id}
                className={`bg-white dark:bg-slate-900 rounded-2xl border transition-all shadow-sm flex flex-col justify-between overflow-hidden p-5 ${
                  isDone
                    ? 'border-emerald-200 dark:border-emerald-900/50'
                    : isCanc
                    ? 'border-slate-200 dark:border-slate-800 opacity-60'
                    : 'border-indigo-200 dark:border-indigo-900/60'
                }`}
              >
                <div>
                  {/* Cabeçalho do Card */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className={`text-[10px] font-normal uppercase px-2.5 py-0.5 rounded-full border ${
                        isDone
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : r.status === 'Em Andamento'
                          ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300'
                          : isCanc
                          ? 'bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-400'
                          : 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300'
                      }`}
                    >
                      {r.status}
                    </span>

                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-normal">
                      <Calendar size={13} className="text-indigo-500" />
                      <span>{formatDateBR(r.data)}</span>
                      <span>às</span>
                      <Clock size={13} className="text-indigo-500" />
                      <span>{r.horario}</span>
                    </div>
                  </div>

                  {/* Assunto / Título */}
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug mb-2">
                    {r.titulo}
                  </h4>

                  {/* Local */}
                  <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 mb-3">
                    <MapPin size={13} className="text-slate-400 shrink-0" />
                    <span className="truncate">{r.local || 'Local não informado'}</span>
                  </div>

                  {/* Itens do 5W2H em Pauta */}
                  {r.itensPauta && r.itensPauta.length > 0 && (
                    <div className="mb-3 p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                      <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider flex items-center gap-1 mb-1.5">
                        <Target size={12} className="text-indigo-500" />
                        <span>Itens do 5W2H em Pauta ({r.itensPauta.length})</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {r.itensPauta.map(itemId => {
                          const actionItem = actions.find(a => a.id === itemId);
                          return (
                            <span
                              key={itemId}
                              className="text-[11px] font-normal px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shadow-2xs"
                              title={actionItem?.pendencia ? `Ação #${itemId}: ${actionItem.pendencia}` : `Ação #${itemId}`}
                            >
                              <strong>#{String(itemId).padStart(2, '0')}</strong> {actionItem?.pendencia ? `— ${actionItem.pendencia.slice(0, 30)}...` : ''}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Participantes */}
                  {r.participantes && r.participantes.length > 0 && (
                    <div className="flex items-center gap-2 mb-3 text-xs text-slate-600 dark:text-slate-300">
                      <Users size={13} className="text-slate-400 shrink-0" />
                      <div className="flex flex-wrap gap-1">
                        {r.participantes.map(p => (
                          <span
                            key={p}
                            className="text-[10px] font-normal px-2 py-0.5 rounded-full bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-800/40"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Descrição da Pauta */}
                  {r.pautaDescricao && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 mb-3 bg-slate-50/60 dark:bg-slate-800/30 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 line-clamp-2">
                      {r.pautaDescricao}
                    </p>
                  )}

                  {/* Ata e Deliberações */}
                  {r.ataDecisoes && (
                    <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => setExpandedAta(prev => ({ ...prev, [r.id]: !prev[r.id] }))}
                        className="w-full flex items-center justify-between text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:opacity-80 py-1"
                      >
                        <span className="flex items-center gap-1">
                          <FileText size={12} />
                          Ata da Reunião / Decisões Registradas
                        </span>
                        {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </button>
                      {isExpanded && (
                        <p className="text-xs text-slate-700 dark:text-slate-300 bg-emerald-50/40 dark:bg-emerald-950/20 p-2.5 rounded-lg border border-emerald-200/50 dark:border-emerald-800/40 mt-1 whitespace-pre-wrap">
                          {r.ataDecisoes}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Rodapé de Ações do Card */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleConcluir(r)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-normal flex items-center gap-1.5 transition-colors cursor-pointer ${
                      isDone
                        ? 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    <CheckCircle2 size={13} />
                    <span>{isDone ? 'Reabrir Reunião' : 'Marcar Realizada'}</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(r)}
                      className="p-1.5 text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                      title="Editar reunião ou registrar ata"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteReuniao(r.id, r.titulo)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
                      title="Excluir reunião"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de Agendar / Editar Reunião */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl p-6">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-5 h-5 text-indigo-600" />
                {editingReuniaoId ? 'Editar Reunião / Registrar Ata' : 'Agendar Nova Reunião'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveReuniao} className="space-y-4 text-xs">
              {/* Assunto */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Assunto da Reunião *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Alinhamento de Ações 5W2H - Itens Críticos"
                  value={formTitulo}
                  onChange={e => setFormTitulo(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>

              {/* Data, Horário e Local */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Data *</label>
                  <input
                    type="date"
                    required
                    value={formData}
                    onChange={e => setFormData(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Horário *</label>
                  <input
                    type="time"
                    required
                    value={formHorario}
                    onChange={e => setFormHorario(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Local / Link</label>
                  <input
                    type="text"
                    placeholder="Ex: Sala de Reuniões"
                    value={formLocal}
                    onChange={e => setFormLocal(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>
              </div>

              {/* Seleção de Itens 5W2H em Pauta */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Itens do Plano 5W2H a serem tratados (Marque os itens):
                </label>
                <div className="max-h-36 overflow-y-auto bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800">
                  {actions.length === 0 ? (
                    <div className="text-slate-400 py-2 text-center">Nenhum item cadastrado no 5W2H.</div>
                  ) : (
                    actions.map(a => {
                      const isSelected = formItensPauta.includes(a.id);
                      return (
                        <label
                          key={a.id}
                          className="flex items-center gap-2 py-1.5 px-1 hover:bg-white dark:hover:bg-slate-800 rounded cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleItemPauta(a.id)}
                            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                            #{String(a.id).padStart(2, '0')}
                          </span>
                          <span className="text-slate-800 dark:text-slate-200 truncate flex-1 font-normal">
                            {a.pendencia}
                          </span>
                          <span className="text-[10px] text-slate-400 font-normal">
                            ({a.setor})
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Convocação de Participantes */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Participantes Convocados:
                </label>
                <div className="flex flex-wrap gap-1.5 p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-300 dark:border-slate-700 max-h-28 overflow-y-auto">
                  {collaboratorsList.map(c => {
                    const isSelected = formParticipantes.includes(c);
                    return (
                      <button
                        type="button"
                        key={c}
                        onClick={() => toggleParticipante(c)}
                        className={`px-2.5 py-1 rounded-full text-xs font-normal transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-600 text-white shadow-2xs'
                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                        }`}
                      >
                        {isSelected && <Check size={11} className="inline mr-1 stroke-[3]" />}
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Status da Reunião */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Status da Reunião</label>
                <select
                  value={formStatus}
                  onChange={e => setFormStatus(e.target.value as any)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                >
                  <option value="Agendada">Agendada</option>
                  <option value="Em Andamento">Em Andamento</option>
                  <option value="Realizada">Realizada</option>
                  <option value="Cancelada">Cancelada</option>
                </select>
              </div>

              {/* Pauta / Objetivos */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Pauta e Objetivos da Reunião
                </label>
                <textarea
                  rows={2}
                  placeholder="Descreva a pauta, tópicos e alinhamentos a serem realizados..."
                  value={formPautaDescricao}
                  onChange={e => setFormPautaDescricao(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>

              {/* Ata e Deliberações da Reunião */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Ata da Reunião / Decisões e Conclusões
                </label>
                <textarea
                  rows={3}
                  placeholder="Registre o que foi deliberado na reunião, novos prazos ou resoluções acordadas..."
                  value={formAtaDecisoes}
                  onChange={e => setFormAtaDecisoes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>

              {/* Botões do Modal */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-sm transition-colors cursor-pointer"
                >
                  {editingReuniaoId ? 'Salvar Alterações' : 'Confirmar Agendamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

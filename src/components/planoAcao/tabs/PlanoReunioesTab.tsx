import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  Plus,
  Search,
  CheckCircle2,
  FileText,
  Trash2,
  Edit2,
  X,
  Target,
  Check,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  AlertTriangle,
  LayoutGrid,
  List,
  Eye,
  Info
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
  
  // Padrão solicitado: inicia sempre em Tabela
  const [viewMode, setViewMode] = useState<'tabela' | 'grade'>('tabela');

  // Modal 1: Agendar / Editar Reunião (Sem campo de Ata no agendamento inicial)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReuniaoId, setEditingReuniaoId] = useState<string | null>(null);
  const [formTitulo, setFormTitulo] = useState('');
  const [formData, setFormData] = useState(new Date().toISOString().split('T')[0]);
  const [formHorario, setFormHorario] = useState('09:00');
  const [formLocal, setFormLocal] = useState('Sala de Reuniões Operacional');
  const [formItensPauta, setFormItensPauta] = useState<number[]>([]);
  const [formParticipantes, setFormParticipantes] = useState<string[]>([]);
  const [formStatus, setFormStatus] = useState<PlanoReuniao['status']>('Agendada');

  // Modal 2: Registrar / Visualizar Ata e Deliberações
  const [ataModalReuniao, setAtaModalReuniao] = useState<PlanoReuniao | null>(null);
  const [ataTexto, setAtaTexto] = useState('');
  const [ataStatus, setAtaStatus] = useState<PlanoReuniao['status']>('Realizada');

  // Modal 3: Detalhes do Item 5W2H (ao clicar no item #01, #02, etc.)
  const [selectedActionDetail, setSelectedActionDetail] = useState<ActionItem | null>(null);

  // Expand Ata Inline State por Reunião
  const [expandedAta, setExpandedAta] = useState<Record<string, boolean>>({});

  // Seleção de Linha para Barra Flutuante de Ações
  const [selectedReuniaoId, setSelectedReuniaoId] = useState<string | null>(null);
  const selectedReuniao = reunioes.find(r => r.id === selectedReuniaoId) || null;

  // Ordenação por Data e Horário (alternável por setas no cabeçalho)
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Paginação (20 registros por página solicitado pelo usuário)
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  // Modal de Confirmação Segura de Exclusão (Exige confirmação para não apagar por engano)
  const [deleteConfirmReuniao, setDeleteConfirmReuniao] = useState<PlanoReuniao | null>(null);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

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
    setFormStatus('Agendada');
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
    setFormStatus(r.status);
    setIsModalOpen(true);
  };

  const handleSaveReuniao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitulo.trim() || !formData) {
      alert('Preencha ao menos o assunto e a data da reunião.');
      return;
    }

    if (editingReuniaoId) {
      const existing = reunioes.find(r => r.id === editingReuniaoId);
      const updated: PlanoReuniao = {
        id: editingReuniaoId,
        titulo: formTitulo.trim(),
        data: formData,
        horario: formHorario,
        local: formLocal.trim(),
        itensPauta: formItensPauta,
        participantes: formParticipantes,
        status: formStatus,
        ataDecisoes: existing?.ataDecisoes,
        criadoEm: existing?.criadoEm || new Date().toISOString()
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

  // Abertura e Salvamento da Ata
  const handleOpenAtaModal = (r: PlanoReuniao) => {
    setAtaModalReuniao(r);
    setAtaTexto(r.ataDecisoes || '');
    setAtaStatus(r.status === 'Agendada' ? 'Realizada' : r.status);
  };

  const handleSaveAta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ataModalReuniao) return;

    const updated: PlanoReuniao = {
      ...ataModalReuniao,
      status: ataStatus,
      ataDecisoes: ataTexto.trim() || undefined
    };

    const newList = reunioes.map(r => r.id === ataModalReuniao.id ? updated : r);
    saveReunioesList(newList);

    try {
      await db.collection('plano_acao_reunioes').doc(ataModalReuniao.id).set(updated, { merge: true });
    } catch (err) {
      console.warn('Erro ao salvar ata no Firestore:', err);
    }

    setAtaModalReuniao(null);
  };

  const handleRequestDelete = (r: PlanoReuniao) => {
    setDeleteConfirmReuniao(r);
    setDeleteConfirmInput('');
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmReuniao) return;
    if (deleteConfirmInput.trim().toUpperCase() !== 'EXCLUIR') return;
    const id = deleteConfirmReuniao.id;
    const titulo = deleteConfirmReuniao.titulo;
    const newList = reunioes.filter(r => r.id !== id);
    saveReunioesList(newList);
    if (selectedReuniaoId === id) setSelectedReuniaoId(null);
    setDeleteConfirmReuniao(null);
    setDeleteConfirmInput('');
    setSuccessMsg(`Reunião "${titulo}" excluída permanentemente.`);
    setTimeout(() => setSuccessMsg(null), 4000);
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
        const matchPart = r.participantes?.some(p => p.toLowerCase().includes(q));
        const matchItem = r.itensPauta?.some(id => String(id) === q || `item ${id}`.includes(q));
        if (!matchTitulo && !matchLocal && !matchPart && !matchItem) return false;
      }
      return true;
    });
  }, [reunioes, statusFilter, searchTerm]);

  // Ordenação por Data e Horário (alternável por clique no cabeçalho)
  const sortedReunioes = useMemo(() => {
    return [...filteredReunioes].sort((a, b) => {
      const cmp = a.data.localeCompare(b.data) || a.horario.localeCompare(b.horario);
      return sortOrder === 'asc' ? cmp : -cmp;
    });
  }, [filteredReunioes, sortOrder]);

  // Reseta para a página 1 ao filtrar ou ordenar
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, sortOrder]);

  const totalPages = Math.ceil(sortedReunioes.length / pageSize) || 1;

  // Itens paginados (20 registros por página conforme solicitado)
  const paginatedReunioes = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedReunioes.slice(start, start + pageSize);
  }, [sortedReunioes, currentPage, pageSize]);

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

      {/* Barra de Filtros, Seletor Tabela/Grade e Botão Novo Agendamento */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col lg:flex-row items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2.5 w-full lg:w-auto">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por assunto, item, local, participante..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1.5 focus:ring-indigo-500 font-normal"
            />
          </div>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as any)}
            className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-slate-200 cursor-pointer focus:outline-none focus:ring-1.5 focus:ring-indigo-500 font-normal"
          >
            <option value="TODOS">Todos os Status</option>
            <option value="Agendada">Agendada</option>
            <option value="Em Andamento">Em Andamento</option>
            <option value="Realizada">Realizada</option>
            <option value="Cancelada">Cancelada</option>
          </select>
        </div>

        <div className="flex items-center gap-2.5 w-full lg:w-auto justify-end">
          {/* Alternador de Visualização: Lista vs Grade */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('tabela')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'tabela'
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
              onClick={() => setViewMode('grade')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'grade'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Visualização em Grade (Cards)"
            >
              <LayoutGrid size={14} />
              <span>Grade</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleOpenNew}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm shrink-0"
          >
            <Plus size={15} />
            <span>Agendar Reunião</span>
          </button>
        </div>
      </div>

      {/* Conteúdo: Reuniões em Tabela ou Grade */}
      {filteredReunioes.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center">
          <Calendar size={36} className="mx-auto text-slate-400 mb-3" />
          <h3 className="text-base font-bold text-slate-800 dark:text-white">Nenhuma reunião encontrada</h3>
          <p className="text-xs text-slate-500 mt-1">Clique em "Agendar Reunião" para registrar pautas e atas de itens do 5W2H.</p>
        </div>
      ) : viewMode === 'tabela' ? (
        /* Visualização em Tabela (Início Padrão) */
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-900 dark:bg-slate-950 text-white font-bold uppercase tracking-wider text-[11px] select-none border-b border-slate-800">
                <tr>
                  <th 
                    onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
                    className="py-3.5 px-4 text-center whitespace-nowrap border-r border-slate-800 cursor-pointer hover:bg-slate-800 transition-colors select-none"
                    title={`Ordenar por Data e Horário (${sortOrder === 'desc' ? 'Mais recentes primeiro' : 'Mais antigas primeiro'})`}
                  >
                    <div className="flex items-center justify-center gap-1.5">
                      <span>Data e Horário</span>
                      <ArrowUpDown size={12} className="opacity-80" />
                    </div>
                  </th>
                  <th className="py-3.5 px-4 text-center border-r border-slate-800">Assunto da Reunião</th>
                  <th className="py-3.5 px-4 text-center whitespace-nowrap border-r border-slate-800">Local</th>
                  <th className="py-3.5 px-4 text-center border-r border-slate-800">Itens 5W2H</th>
                  <th className="py-3.5 px-4 text-center border-r border-slate-800">Participantes</th>
                  <th className="py-3.5 px-4 text-center whitespace-nowrap border-r border-slate-800">Status</th>
                  <th className="py-3.5 px-4 text-center whitespace-nowrap">Ata / Decisões</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 text-slate-700 dark:text-slate-300 font-medium">
                {paginatedReunioes.map(r => {
                  const isDone = r.status === 'Realizada';
                  const isCanc = r.status === 'Cancelada';
                  const isExpanded = !!expandedAta[r.id];
                  const isSelected = selectedReuniaoId === r.id;

                  return (
                    <React.Fragment key={r.id}>
                      <tr 
                        onClick={() => setSelectedReuniaoId(isSelected ? null : r.id)}
                        className={`transition-colors cursor-pointer select-none ${
                          isSelected
                            ? 'bg-indigo-50/90 dark:bg-indigo-950/60 ring-2 ring-indigo-500/70'
                            : 'hover:bg-slate-50/70 dark:hover:bg-slate-750'
                        }`}
                        title="Clique para selecionar e exibir as ações rápidas"
                      >
                        {/* Data e Horário em uma única linha */}
                        <td className="py-3 px-4 text-center whitespace-nowrap border-r border-slate-100 dark:border-slate-700/60">
                          <div className="inline-flex items-center justify-center gap-1.5 font-mono text-xs">
                            <span className="font-semibold text-slate-900 dark:text-white">{formatDateBR(r.data)}</span>
                            <span className="text-slate-400">—</span>
                            <span className="font-bold text-indigo-600 dark:text-indigo-400">{r.horario}</span>
                          </div>
                        </td>

                        {/* Assunto (Expandido com mais espaço) */}
                        <td className="py-3 px-4 text-center border-r border-slate-100 dark:border-slate-700/60">
                          <div className="font-semibold text-slate-900 dark:text-white max-w-md mx-auto truncate" title={r.titulo}>
                            {r.titulo}
                          </div>
                        </td>

                        {/* Local */}
                        <td className="py-3 px-4 text-center whitespace-nowrap text-slate-600 dark:text-slate-300 border-r border-slate-100 dark:border-slate-700/60">
                          <div className="flex items-center justify-center gap-1.5">
                            <MapPin size={12} className="text-slate-400 shrink-0" />
                            <span>{r.local || '—'}</span>
                          </div>
                        </td>

                        {/* Itens 5W2H com Badge Clicável para Ver Detalhes (Destaque Sutil) */}
                        <td className="py-3 px-4 text-center border-r border-slate-100 dark:border-slate-700/60">
                          {r.itensPauta && r.itensPauta.length > 0 ? (
                            <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-xs mx-auto">
                              {r.itensPauta.map(itemId => {
                                const actionItem = actions.find(a => a.id === itemId);
                                const itemFallback: ActionItem = {
                                  id: itemId,
                                  dataInicio: '',
                                  pendencia: 'Item não localizado no banco atual',
                                  setor: 'Armazém',
                                  responsavel: '—',
                                  prazo: '—',
                                  status: 'Não Iniciado',
                                  prioridade: 'Média',
                                  categoria: 'Outros',
                                  descAcao: '—',
                                  porQue: '—',
                                  onde: '—',
                                  quantoCusta: 0
                                };
                                return (
                                  <button
                                    type="button"
                                    key={itemId}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedActionDetail(actionItem || itemFallback);
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 font-bold transition-all cursor-pointer shadow-2xs hover:scale-105"
                                    title="Clique para ver os detalhes da ação 5W2H"
                                  >
                                    <span>#{String(itemId).padStart(2, '0')}</span>
                                    <Eye size={10} className="opacity-70" />
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="text-slate-400 text-[11px]">—</span>
                          )}
                        </td>

                        {/* Participantes (Sem destaque excessivo - Texto Simples e Legível) */}
                        <td className="py-3 px-4 text-center border-r border-slate-100 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-300 font-normal">
                          {r.participantes && r.participantes.length > 0 ? (
                            <span title={r.participantes.join(', ')} className="line-clamp-2 max-w-xs mx-auto">
                              {r.participantes.join(', ')}
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">—</span>
                          )}
                        </td>

                        {/* Status */}
                        <td className="py-3 px-4 text-center whitespace-nowrap border-r border-slate-100 dark:border-slate-700/60">
                          <span
                            className={`text-[10px] uppercase px-2.5 py-0.5 rounded-full border ${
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
                        </td>

                        {/* Ata / Decisões (Mais Amplo com Destaque Bacana) */}
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          {r.ataDecisoes ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setExpandedAta(prev => ({ ...prev, [r.id]: !prev[r.id] }));
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-medium flex items-center gap-1 cursor-pointer hover:bg-emerald-100"
                                title="Expandir ata na tabela"
                              >
                                <FileText size={12} />
                                <span>{isExpanded ? 'Ocultar' : 'Ver Ata'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenAtaModal(r);
                                }}
                                className="p-1 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                title="Editar Ata"
                              >
                                <Edit2 size={12} />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenAtaModal(r);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 text-[11px] font-semibold flex items-center gap-1 mx-auto hover:bg-indigo-100 cursor-pointer"
                            >
                              <Plus size={11} />
                              <span>Registrar Ata</span>
                            </button>
                          )}
                        </td>
                      </tr>

                      {/* Linha de Expansão da Ata em Tabela */}
                      {isExpanded && r.ataDecisoes && (
                        <tr className="bg-emerald-50/20 dark:bg-emerald-950/10">
                          <td colSpan={7} className="p-4 border-t border-slate-100 dark:border-slate-800">
                            <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-emerald-200/60 dark:border-emerald-800/40 shadow-2xs">
                              <div className="flex items-center justify-between mb-1.5">
                                <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                                  <FileText size={13} />
                                  <span>Ata da Reunião — Deliberações e Decisões:</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleOpenAtaModal(r)}
                                  className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                                >
                                  <Edit2 size={11} />
                                  <span>Editar Ata</span>
                                </button>
                              </div>
                              <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed font-normal">
                                {r.ataDecisoes}
                              </p>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Rodapé da Tabela com Paginação (20 itens por página) */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span>
                Exibindo <strong>{sortedReunioes.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}</strong>–<strong>{Math.min(currentPage * pageSize, sortedReunioes.length)}</strong> de <strong>{sortedReunioes.length}</strong> reuniões
              </span>
              {sortedReunioes.length > pageSize && (
                <span className="text-[11px] text-slate-400 font-medium">
                  • Página {currentPage} de {totalPages}
                </span>
              )}
            </div>

            {/* Controles de Paginação (20 itens por página) */}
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
                ✓ {sortedReunioes.filter(r => r.status === 'Realizada').length} Realizadas
              </span>
              <span>•</span>
              <span className="text-blue-600 dark:text-blue-400 font-bold">
                📅 {sortedReunioes.filter(r => r.status === 'Agendada').length} Agendadas
              </span>
              <span>•</span>
              <span className="text-slate-500 font-bold">
                ✕ {sortedReunioes.filter(r => r.status === 'Cancelada').length} Canceladas
              </span>
            </div>
          </div>

          {/* Bottom Banner Informativo Temático */}
          <div className="p-3 bg-indigo-50/80 dark:bg-indigo-950/40 border-t border-indigo-100 dark:border-indigo-900/50 flex items-center gap-2 text-xs text-indigo-950 dark:text-indigo-200 font-bold">
            <CheckCircle2 size={16} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span>
              Clique em uma linha para selecionar e acionar a barra de ações rápidas (Editar, Registrar Ata ou Concluir).
            </span>
          </div>

          {/* Barra Flutuante de Ações Rápidas (Aparece ao clicar na linha da reunião) */}
          {selectedReuniao && (
            <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900/95 dark:bg-slate-950/95 text-white backdrop-blur-md px-4 py-2.5 rounded-2xl shadow-2xl border border-slate-700/80 flex flex-wrap items-center justify-center gap-3 animate-in fade-in slide-in-from-bottom-3 duration-150 max-w-[92vw]">
              <div className="flex items-center gap-2 pr-3 border-r border-slate-700/80">
                <span className="font-mono font-bold text-indigo-400 text-xs whitespace-nowrap">
                  {formatDateBR(selectedReuniao.data)} {selectedReuniao.horario}
                </span>
                <span className="text-xs font-semibold max-w-[160px] sm:max-w-[240px] truncate text-slate-200" title={selectedReuniao.titulo}>
                  {selectedReuniao.titulo}
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleOpenEdit(selectedReuniao)}
                className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
              >
                <Edit2 size={13} />
                <span>Abrir / Editar</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenAtaModal(selectedReuniao)}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
              >
                <FileText size={13} />
                <span>{selectedReuniao.ataDecisoes ? 'Ver / Editar Ata' : 'Registrar Ata'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleToggleConcluir(selectedReuniao)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs ${
                  selectedReuniao.status === 'Realizada'
                    ? 'bg-blue-600 hover:bg-blue-500 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                {selectedReuniao.status === 'Realizada' ? <Clock size={13} /> : <CheckCircle2 size={13} />}
                <span>{selectedReuniao.status === 'Realizada' ? 'Reabrir Reunião' : 'Marcar Realizada'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleRequestDelete(selectedReuniao)}
                className="px-3 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Trash2 size={13} />
                <span>Excluir</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedReuniaoId(null)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                title="Desmarcar / Fechar barra"
              >
                <X size={15} />
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Visualização em Grade (Cards) */
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {paginatedReunioes.map(r => {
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
                      <span>—</span>
                      <Clock size={13} className="text-indigo-500" />
                      <span>{r.horario}</span>
                    </div>
                  </div>

                  {/* Assunto da Reunião */}
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white leading-snug mb-2 font-normal">
                    {r.titulo}
                  </h4>

                  {/* Local */}
                  <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 mb-3 font-normal">
                    <MapPin size={13} className="text-slate-400 shrink-0" />
                    <span className="truncate">{r.local || 'Local não informado'}</span>
                  </div>

                  {/* Itens do 5W2H em Pauta com Badge Clicável */}
                  {r.itensPauta && r.itensPauta.length > 0 && (
                    <div className="mb-3 p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                      <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider flex items-center gap-1 mb-1.5">
                        <Target size={12} className="text-indigo-500" />
                        <span>Itens do 5W2H em Pauta ({r.itensPauta.length})</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {r.itensPauta.map(itemId => {
                          const actionItem = actions.find(a => a.id === itemId);
                          const itemFallback: ActionItem = {
                            id: itemId,
                            dataInicio: '',
                            pendencia: 'Item não localizado no banco atual',
                            setor: 'Armazém',
                            responsavel: '—',
                            prazo: '—',
                            status: 'Não Iniciado',
                            prioridade: 'Média',
                            categoria: 'Outros',
                            descAcao: '—',
                            porQue: '—',
                            onde: '—',
                            quantoCusta: 0
                          };
                          return (
                            <button
                              type="button"
                              key={itemId}
                              onClick={() => setSelectedActionDetail(actionItem || itemFallback)}
                              className="text-[11px] font-normal px-2 py-0.5 rounded-md bg-white hover:bg-indigo-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shadow-2xs transition-all cursor-pointer hover:border-indigo-400 flex items-center gap-1"
                              title="Clique para ver os detalhes deste item 5W2H"
                            >
                              <strong className="text-indigo-600 dark:text-indigo-400">#{String(itemId).padStart(2, '0')}</strong>
                              {actionItem?.pendencia ? <span>— {actionItem.pendencia.slice(0, 24)}...</span> : ''}
                              <Eye size={10} className="text-slate-400" />
                            </button>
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

                  {/* Ata e Deliberações */}
                  {r.ataDecisoes ? (
                    <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex items-center justify-between py-1">
                        <button
                          type="button"
                          onClick={() => setExpandedAta(prev => ({ ...prev, [r.id]: !prev[r.id] }))}
                          className="flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:opacity-80 cursor-pointer"
                        >
                          <FileText size={12} />
                          <span>Ata da Reunião / Decisões</span>
                          {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenAtaModal(r)}
                          className="text-[10px] font-bold text-slate-500 hover:text-indigo-600 cursor-pointer"
                        >
                          Editar Ata
                        </button>
                      </div>
                      {isExpanded && (
                        <p className="text-xs text-slate-700 dark:text-slate-300 bg-emerald-50/40 dark:bg-emerald-950/20 p-2.5 rounded-lg border border-emerald-200/50 dark:border-emerald-800/40 mt-1 whitespace-pre-wrap font-normal">
                          {r.ataDecisoes}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => handleOpenAtaModal(r)}
                        className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={11} />
                        <span>Registrar Ata da Reunião</span>
                      </button>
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
                      title="Editar agendamento da reunião"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRequestDelete(r)}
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

        {/* Paginação da Grade (20 itens por página) */}
        {totalPages > 1 && (
          <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-4">
            <span>
              Exibindo <strong>{(currentPage - 1) * pageSize + 1}</strong>–<strong>{Math.min(currentPage * pageSize, sortedReunioes.length)}</strong> de <strong>{sortedReunioes.length}</strong> reuniões
            </span>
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
          </div>
        )}
      </>
      )}

      {/* MODAL 1: Agendar / Editar Agendamento (Sem campo de Ata no agendamento inicial) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl p-6">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-5 h-5 text-indigo-600" />
                {editingReuniaoId ? 'Editar Agendamento da Reunião' : 'Agendar Nova Reunião'}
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
              {/* Assunto da Reunião */}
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
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-normal focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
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
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-normal focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Horário *</label>
                  <input
                    type="time"
                    required
                    value={formHorario}
                    onChange={e => setFormHorario(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-normal focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Local / Link</label>
                  <input
                    type="text"
                    placeholder="Ex: Sala de Reuniões Operacional"
                    value={formLocal}
                    onChange={e => setFormLocal(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-normal focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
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
                    <div className="text-slate-400 py-2 text-center font-normal">Nenhum item cadastrado no 5W2H.</div>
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

              {/* Convocação de Participantes (Exclusivamente do Cadastro de Colaboradores) */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Participantes Convocados (Colaboradores do Cadastro):
                </label>
                <div className="flex flex-wrap gap-1.5 p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-300 dark:border-slate-700 max-h-28 overflow-y-auto">
                  {collaboratorsList.length === 0 ? (
                    <div className="text-slate-400 text-xs py-1">Nenhum colaborador cadastrado.</div>
                  ) : (
                    collaboratorsList.map(c => {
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
                    })
                  )}
                </div>
              </div>

              {/* Status Inicial da Reunião (Fim do fluxo de agendamento inicial) */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Status da Reunião</label>
                <select
                  value={formStatus}
                  onChange={e => setFormStatus(e.target.value as any)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-normal focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                >
                  <option value="Agendada">Agendada</option>
                  <option value="Em Andamento">Em Andamento</option>
                  <option value="Realizada">Realizada</option>
                  <option value="Cancelada">Cancelada</option>
                </select>
              </div>

              {/* Botões do Modal de Agendamento */}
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

      {/* MODAL 2: Registrar Ata da Reunião / Decisões (Focado especificamente na Ata) */}
      {ataModalReuniao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl p-6">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FileText className="w-5 h-5 text-emerald-600" />
                  Registrar Ata da Reunião
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Deliberações, acordos e resoluções dos itens em pauta
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAtaModalReuniao(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveAta} className="space-y-4 text-xs">
              {/* Resumo da Reunião */}
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="font-semibold text-sm text-slate-900 dark:text-white font-normal">
                  {ataModalReuniao.titulo}
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600 dark:text-slate-300 text-[11px] font-normal">
                  <span className="flex items-center gap-1">
                    <Calendar size={12} className="text-indigo-500" />
                    {formatDateBR(ataModalReuniao.data)} às {ataModalReuniao.horario}
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin size={12} className="text-slate-400" />
                    {ataModalReuniao.local || 'Local não informado'}
                  </span>
                </div>
                {ataModalReuniao.itensPauta && ataModalReuniao.itensPauta.length > 0 && (
                  <div className="pt-1 flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] uppercase font-bold text-slate-400">Itens em pauta:</span>
                    {ataModalReuniao.itensPauta.map(id => (
                      <span key={id} className="text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold text-indigo-600 dark:text-indigo-400">
                        #{String(id).padStart(2, '0')}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Status que ficou a Reunião */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Status da Reunião
                </label>
                <select
                  value={ataStatus}
                  onChange={e => setAtaStatus(e.target.value as any)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-normal focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                >
                  <option value="Realizada">Realizada (Concluída)</option>
                  <option value="Em Andamento">Em Andamento (Pendente de continuação)</option>
                  <option value="Cancelada">Cancelada</option>
                  <option value="Agendada">Agendada</option>
                </select>
              </div>

              {/* Campo de Ata / Decisões */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Ata da Reunião / Decisões e Conclusões *
                </label>
                <textarea
                  rows={6}
                  required
                  placeholder="Descreva o que foi acertado nesta reunião, novos prazos acordados, resoluções tomadas para os itens do 5W2H e próximos passos..."
                  value={ataTexto}
                  onChange={e => setAtaTexto(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 font-normal"
                />
              </div>

              {/* Botões da Ata */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setAtaModalReuniao(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-sm transition-colors cursor-pointer"
                >
                  Salvar Ata da Reunião
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Detalhes da Ação 5W2H (Aberto ao clicar no badge do item #01, #02, etc.) */}
      {selectedActionDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl p-6">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 font-bold">
                  #{String(selectedActionDetail.id).padStart(2, '0')}
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Detalhes do Item 5W2H
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedActionDetail(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 text-xs font-normal">
              {/* O que (What) / Pendência */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
                <div className="text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-1">
                  O quê (What) — Pendência / Ação
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white leading-relaxed">
                  {selectedActionDetail.pendencia || 'Não informado'}
                </div>
              </div>

              {/* Grade de Informações 5W2H */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Por quê */}
                <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
                  <div className="text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-0.5">
                    Por quê (Why)
                  </div>
                  <div className="text-slate-700 dark:text-slate-200">
                    {selectedActionDetail.porQue || '—'}
                  </div>
                </div>

                {/* Onde */}
                <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
                  <div className="text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-0.5">
                    Onde (Where) — Setor / Local
                  </div>
                  <div className="text-slate-700 dark:text-slate-200">
                    {selectedActionDetail.onde || selectedActionDetail.setor || '—'}
                  </div>
                </div>

                {/* Quem */}
                <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
                  <div className="text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-0.5">
                    Quem (Who) — Responsável
                  </div>
                  <div className="text-slate-700 dark:text-slate-200 font-semibold">
                    {selectedActionDetail.responsavel || '—'}
                  </div>
                </div>

                {/* Quando / Prazo */}
                <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
                  <div className="text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-0.5">
                    Quando (When) — Prazo
                  </div>
                  <div className="text-slate-700 dark:text-slate-200 font-mono font-bold">
                    {formatDateBR(selectedActionDetail.prazo)}
                  </div>
                </div>

                {/* Como */}
                <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
                  <div className="text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-0.5">
                    Como (How) — Método
                  </div>
                  <div className="text-slate-700 dark:text-slate-200">
                    {selectedActionDetail.descAcao || '—'}
                  </div>
                </div>

                {/* Quanto Custa */}
                <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
                  <div className="text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-0.5">
                    Quanto Custa (How Much)
                  </div>
                  <div className="text-slate-700 dark:text-slate-200 font-mono">
                    {selectedActionDetail.quantoCusta !== undefined
                      ? selectedActionDetail.quantoCusta.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
                      : 'R$ 0,00'}
                  </div>
                </div>
              </div>

              {/* Status, Prioridade e Categoria */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="px-2.5 py-1 rounded-full text-xs font-normal border bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700">
                  Status: <strong>{selectedActionDetail.status}</strong>
                </span>
                <span className="px-2.5 py-1 rounded-full text-xs font-normal border bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700">
                  Prioridade: <strong>{selectedActionDetail.prioridade}</strong>
                </span>
                <span className="px-2.5 py-1 rounded-full text-xs font-normal border bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700">
                  Categoria: <strong>{selectedActionDetail.categoria}</strong>
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end pt-4 mt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSelectedActionDetail(null)}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-sm cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação Segura de Exclusão de Reunião (Exige digitar 'EXCLUIR') */}
      {deleteConfirmReuniao && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle size={24} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Confirmar Exclusão
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {formatDateBR(deleteConfirmReuniao.data)} às {deleteConfirmReuniao.horario}
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2 bg-rose-50/50 dark:bg-rose-950/20 p-3.5 rounded-xl border border-rose-200/60 dark:border-rose-900/40">
              <p>
                Tem certeza de que deseja excluir permanentemente o agendamento da reunião <strong>"{deleteConfirmReuniao.titulo}"</strong>?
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
                  setDeleteConfirmReuniao(null);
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

      {/* Toast de Sucesso */}
      {successMsg && (
        <div className="fixed top-20 right-6 z-50 bg-emerald-600 text-white px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 text-xs font-bold animate-in fade-in slide-in-from-top-2 duration-200">
          <CheckCircle2 size={16} />
          <span>{successMsg}</span>
        </div>
      )}
    </div>
  );
};

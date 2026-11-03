// src/components/nc_ac2/tabs/NcAc2ReunioesTab.tsx
// Aba Oficial de Reuniões da Melhoria (Não Conformidade e Oportunidades de Melhoria)
// Reutiliza e adapta o padrão homologado do Plano de Ação 5W2H (PlanoReunioesTab.tsx)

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
  Info,
  ShieldCheck,
  ExternalLink
} from 'lucide-react';
import { NcAc2Record, NcAc2Reuniao } from '../../../types/ncAc2Types';
import { 
  loadStoredNcAc2Reunioes, 
  saveStoredNcAc2Reunioes,
  fetchNcAc2ReunioesFromFirestore,
  saveNcAc2Reuniao,
  deleteNcAc2Reuniao,
  addNcAc2Log
} from '../../../services/ncAc2Data';

interface NcAc2ReunioesTabProps {
  records: NcAc2Record[];
  collaboratorsList?: string[];
  initialSelectedRecordId?: string | null;
  onOpenTratamento?: (record: NcAc2Record) => void;
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
}

export const NcAc2ReunioesTab: React.FC<NcAc2ReunioesTabProps> = ({
  records,
  collaboratorsList = [],
  initialSelectedRecordId,
  onOpenTratamento,
  currentUser
}) => {
  const currentUserName = currentUser?.name || currentUser?.email?.split('@')[0] || 'Gestor da Qualidade';

  const [reunioes, setReunioes] = useState<NcAc2Reuniao[]>(() => loadStoredNcAc2Reunioes());
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | NcAc2Reuniao['status']>('TODOS');
  const [tipoFilter, setTipoFilter] = useState<'TODOS' | 'NC' | 'OM'>('TODOS');
  
  // Padrão solicitado: inicia sempre em Tabela
  const [viewMode, setViewMode] = useState<'tabela' | 'grade'>('tabela');

  // Modal 1: Agendar / Editar Reunião
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReuniaoId, setEditingReuniaoId] = useState<string | null>(null);
  const [formTipoRegistro, setFormTipoRegistro] = useState<'NC' | 'OM'>('NC');
  const [formRegistroId, setFormRegistroId] = useState<string>('');
  const [formTitulo, setFormTitulo] = useState('');
  const [formData, setFormData] = useState(new Date().toISOString().split('T')[0]);
  const [formHorario, setFormHorario] = useState('09:00');
  const [formLocal, setFormLocal] = useState('Sala de Reuniões Operacional');
  const [formPauta, setFormPauta] = useState('');
  const [formParticipantes, setFormParticipantes] = useState<string[]>([]);
  const [formParticipanteInput, setFormParticipanteInput] = useState('');
  const [formStatus, setFormStatus] = useState<NcAc2Reuniao['status']>('Agendada');
  const [formError, setFormError] = useState<string | null>(null);

  // Modal 2: Registrar / Visualizar Ata e Deliberações
  const [ataModalReuniao, setAtaModalReuniao] = useState<NcAc2Reuniao | null>(null);
  const [ataDecisoes, setAtaDecisoes] = useState('');
  const [ataPendencias, setAtaPendencias] = useState('');
  const [ataProximosPassos, setAtaProximosPassos] = useState('');
  const [ataStatus, setAtaStatus] = useState<NcAc2Reuniao['status']>('Realizada');

  // Modal de Confirmação Segura de Exclusão
  const [deleteConfirmReuniao, setDeleteConfirmReuniao] = useState<NcAc2Reuniao | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Ordenação por Data e Horário
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Paginação (20 registros por página conforme padrão 5W2H)
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  // Carregar do Firestore na montagem
  useEffect(() => {
    let isMounted = true;
    const fetchReunioes = async () => {
      try {
        const res = await fetchNcAc2ReunioesFromFirestore();
        if (res.success && res.list && isMounted) {
          setReunioes(res.list);
        }
      } catch (err) {
        console.warn('[NcAc2ReunioesTab] Erro ao sincronizar reuniões do Firestore:', err);
      }
    };
    fetchReunioes();
    return () => {
      isMounted = false;
    };
  }, []);

  // Lista de ocorrências disponíveis para vínculo conforme o tipo selecionado
  const registrosDisponiveis = useMemo(() => {
    return records.filter(r => {
      const isOm = (r.tipo as string) === 'MELHORIA' || r.tipo === 'OM' || Boolean((r as any).isOportunidadeMelhoria);
      return formTipoRegistro === 'OM' ? isOm : !isOm;
    });
  }, [records, formTipoRegistro]);

  const handleOpenNew = (preSelectedRecId?: string) => {
    setEditingReuniaoId(null);
    setFormError(null);
    setFormTitulo('');
    setFormData(new Date().toISOString().split('T')[0]);
    setFormHorario('09:00');
    setFormLocal('Sala de Reuniões SGQ');
    setFormPauta('');
    setFormParticipantes([]);
    setFormParticipanteInput('');
    setFormStatus('Agendada');

    const targetId = preSelectedRecId || initialSelectedRecordId;
    if (targetId) {
      const found = records.find(r => r.id === targetId);
      if (found) {
        const isOm = (found.tipo as string) === 'MELHORIA' || found.tipo === 'OM' || Boolean((found as any).isOportunidadeMelhoria);
        setFormTipoRegistro(isOm ? 'OM' : 'NC');
        setFormRegistroId(found.id);
        setFormTitulo(`Alinhamento sobre ${found.numRegistro}`);
      } else {
        setFormTipoRegistro('NC');
        setFormRegistroId(records[0]?.id || '');
      }
    } else {
      setFormTipoRegistro('NC');
      setFormRegistroId(registrosDisponiveis[0]?.id || '');
    }

    setIsModalOpen(true);
  };

  const handleOpenEdit = (r: NcAc2Reuniao) => {
    setEditingReuniaoId(r.id);
    setFormError(null);
    setFormTipoRegistro(r.tipoRegistro);
    setFormRegistroId(r.registroId);
    setFormTitulo(r.titulo);
    setFormData(r.data);
    setFormHorario(r.horario);
    setFormLocal(r.local);
    setFormPauta(r.pauta);
    setFormParticipantes(r.participantes || []);
    setFormParticipanteInput('');
    setFormStatus(r.status);
    setIsModalOpen(true);
  };

  const handleOpenAtaModal = (r: NcAc2Reuniao) => {
    setAtaModalReuniao(r);
    setAtaDecisoes(r.decisoes || '');
    setAtaPendencias(r.pendencias || '');
    setAtaProximosPassos(r.proximosPassos || '');
    setAtaStatus(r.status === 'Agendada' ? 'Realizada' : r.status);
  };

  const handleSaveAta = async () => {
    if (!ataModalReuniao) return;

    const updated: NcAc2Reuniao = {
      ...ataModalReuniao,
      decisoes: ataDecisoes.trim() || undefined,
      pendencias: ataPendencias.trim() || undefined,
      proximosPassos: ataProximosPassos.trim() || undefined,
      status: ataStatus,
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };

    const res = await saveNcAc2Reuniao(updated, currentUserName);
    if (res.success) {
      setReunioes(prev => prev.map(r => r.id === updated.id ? updated : r));
      setAtaModalReuniao(null);
      setSuccessMsg('Ata e deliberações registradas com sucesso.');
      setTimeout(() => setSuccessMsg(null), 3000);
    }
  };

  const handleAddParticipante = () => {
    const val = formParticipanteInput.trim();
    if (!val) return;
    if (!formParticipantes.includes(val)) {
      setFormParticipantes(prev => [...prev, val]);
    }
    setFormParticipanteInput('');
  };

  const handleRemoveParticipante = (name: string) => {
    setFormParticipantes(prev => prev.filter(p => p !== name));
  };

  const handleSaveModalForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const tit = formTitulo.trim();
    if (!tit) {
      setFormError('Informe o assunto/título da reunião.');
      return;
    }

    if (!formRegistroId) {
      setFormError('Selecione uma Não Conformidade ou Oportunidade de Melhoria vinculada.');
      return;
    }

    const recVinculado = records.find(r => r.id === formRegistroId);
    if (!recVinculado) {
      setFormError('Registro selecionado não foi localizado na base.');
      return;
    }

    const agoraStr = new Date().toISOString();

    const reuniaoData: NcAc2Reuniao = {
      id: editingReuniaoId || `reuniao_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      tipoRegistro: formTipoRegistro,
      registroId: recVinculado.id,
      registroNumero: recVinculado.numRegistro,
      registroTitulo: recVinculado.titulo || recVinculado.descricaoDesvio?.slice(0, 50),
      titulo: tit,
      data: formData,
      horario: formHorario,
      local: formLocal.trim() || 'Sala de Reuniões',
      pauta: formPauta.trim(),
      participantes: formParticipantes,
      status: formStatus,
      criadoEm: editingReuniaoId ? (reunioes.find(r => r.id === editingReuniaoId)?.criadoEm || agoraStr) : agoraStr,
      criadoPor: editingReuniaoId ? (reunioes.find(r => r.id === editingReuniaoId)?.criadoPor || currentUserName) : currentUserName,
      atualizadoEm: agoraStr,
      atualizadoPor: currentUserName
    };

    const res = await saveNcAc2Reuniao(reuniaoData, currentUserName);
    if (res.success) {
      setReunioes(prev => {
        const idx = prev.findIndex(r => r.id === reuniaoData.id);
        if (idx !== -1) {
          return prev.map(r => r.id === reuniaoData.id ? reuniaoData : r);
        }
        return [reuniaoData, ...prev];
      });
      setIsModalOpen(false);
      setSuccessMsg(`Reunião ${editingReuniaoId ? 'atualizada' : 'agendada'} com sucesso.`);
      setTimeout(() => setSuccessMsg(null), 3000);
    } else {
      setFormError(res.error || 'Erro ao persistir reunião.');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirmReuniao) return;
    const targetId = deleteConfirmReuniao.id;
    const res = await deleteNcAc2Reuniao(targetId, currentUserName);
    if (res.success) {
      setReunioes(prev => prev.filter(r => r.id !== targetId));
      setDeleteConfirmReuniao(null);
      setSuccessMsg('Reunião excluída com sucesso.');
      setTimeout(() => setSuccessMsg(null), 3000);
    }
  };

  // Filtragem e ordenação
  const reunioesFiltradas = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return reunioes
      .filter(r => {
        const matchSearch =
          !term ||
          r.titulo.toLowerCase().includes(term) ||
          r.registroNumero.toLowerCase().includes(term) ||
          (r.registroTitulo && r.registroTitulo.toLowerCase().includes(term)) ||
          r.pauta.toLowerCase().includes(term) ||
          r.local.toLowerCase().includes(term) ||
          r.participantes.some(p => p.toLowerCase().includes(term));

        const matchStatus = statusFilter === 'TODOS' ? true : r.status === statusFilter;
        const matchTipo = tipoFilter === 'TODOS' ? true : r.tipoRegistro === tipoFilter;

        return matchSearch && matchStatus && matchTipo;
      })
      .sort((a, b) => {
        const dtA = `${a.data}T${a.horario || '00:00'}`;
        const dtB = `${b.data}T${b.horario || '00:00'}`;
        return sortOrder === 'desc' ? dtB.localeCompare(dtA) : dtA.localeCompare(dtB);
      });
  }, [reunioes, searchTerm, statusFilter, tipoFilter, sortOrder]);

  // Paginação
  const totalPages = Math.ceil(reunioesFiltradas.length / pageSize) || 1;
  const paginatedList = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return reunioesFiltradas.slice(start, start + pageSize);
  }, [reunioesFiltradas, currentPage, pageSize]);

  return (
    <div className="space-y-6">
      {/* Toast de Sucesso */}
      {successMsg && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* BARRA SUPERIOR: KPI + AÇÕES + MODO DE VISUALIZAÇÃO */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="p-2.5 rounded-xl bg-emerald-600 text-white shadow-md shadow-emerald-600/20">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <span>Reuniões de Melhoria e Alinhamento</span>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                {reunioes.length} {reunioes.length === 1 ? 'Reunião' : 'Reuniões'}
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Planejamento, pauta, deliberações e atas vinculadas às Não Conformidades e Oportunidades de Melhoria
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          {/* Alternador Tabela / Grade */}
          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setViewMode('tabela')}
              className={`p-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'tabela'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Visualização em Tabela (padrão)"
            >
              <List className="w-4 h-4" />
              <span className="hidden sm:inline">Tabela</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grade')}
              className={`p-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'grade'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Visualização em Grade / Cards"
            >
              <LayoutGrid className="w-4 h-4" />
              <span className="hidden sm:inline">Grade</span>
            </button>
          </div>

          {/* Botão Nova Reunião */}
          <button
            type="button"
            onClick={() => handleOpenNew()}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-600/20 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nova Reunião</span>
          </button>
        </div>
      </div>

      {/* BARRA DE FILTROS: BUSCA, STATUS, TIPO E ORDENAÇÃO */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col lg:flex-row items-center justify-between gap-3">
        {/* Pesquisa */}
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Buscar por assunto, registro (NC/OM), pauta, participante ou local..."
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* Filtro por Tipo de Registro (NC x OM) */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-xs w-full lg:w-auto">
          <button
            type="button"
            onClick={() => { setTipoFilter('TODOS'); setCurrentPage(1); }}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
              tipoFilter === 'TODOS'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            Todos
          </button>
          <button
            type="button"
            onClick={() => { setTipoFilter('NC'); setCurrentPage(1); }}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
              tipoFilter === 'NC'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            NC ({reunioes.filter(r => r.tipoRegistro === 'NC').length})
          </button>
          <button
            type="button"
            onClick={() => { setTipoFilter('OM'); setCurrentPage(1); }}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
              tipoFilter === 'OM'
                ? 'bg-sky-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            OM ({reunioes.filter(r => r.tipoRegistro === 'OM').length})
          </button>
        </div>

        {/* Filtro por Status */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-xs w-full lg:w-auto overflow-x-auto">
          {(['TODOS', 'Agendada', 'Em Andamento', 'Realizada', 'Cancelada'] as const).map(st => (
            <button
              key={st}
              type="button"
              onClick={() => { setStatusFilter(st); setCurrentPage(1); }}
              className={`px-2.5 py-1.5 rounded-lg font-bold transition-all whitespace-nowrap cursor-pointer ${
                statusFilter === st
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              {st === 'TODOS' ? 'Todos os Status' : st}
            </button>
          ))}
        </div>

        {/* Alternar Ordenação */}
        <button
          type="button"
          onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 text-xs font-bold flex items-center gap-1.5 shrink-0 transition cursor-pointer"
          title={`Ordenação por data: ${sortOrder === 'desc' ? 'Mais recentes primeiro' : 'Mais antigas primeiro'}`}
        >
          <ArrowUpDown className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{sortOrder === 'desc' ? 'Mais recentes' : 'Mais antigas'}</span>
        </button>
      </div>

      {/* CONTEÚDO PRINCIPAL: TABELA OU GRADE */}
      {viewMode === 'tabela' ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto overscroll-contain">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-950 text-white border-b border-slate-800 font-bold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4 border-r border-slate-800 w-44">Registro Vinculado</th>
                  <th className="py-3 px-4 border-r border-slate-800">Assunto / Pauta</th>
                  <th className="py-3 px-4 border-r border-slate-800 text-center w-36">Data e Horário</th>
                  <th className="py-3 px-4 border-r border-slate-800 w-40">Local / Sala</th>
                  <th className="py-3 px-4 border-r border-slate-800 w-48">Participantes</th>
                  <th className="py-3 px-4 text-center border-r border-slate-800 w-32">Status</th>
                  <th className="py-3 px-4 text-center w-36">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {paginatedList.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400 italic">
                      Nenhuma reunião encontrada com os filtros aplicados.
                    </td>
                  </tr>
                ) : (
                  paginatedList.map(r => {
                    const isOm = r.tipoRegistro === 'OM';
                    const rec = records.find(rec => rec.id === r.registroId || rec.numRegistro === r.registroNumero);

                    return (
                      <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        {/* Registro Vinculado */}
                        <td className="py-3 px-4 border-r border-slate-200 dark:border-slate-800 align-top">
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-1.5">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                                isOm
                                  ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              }`}>
                                {isOm ? 'OM' : 'NC'}
                              </span>
                              <span className="font-mono font-bold text-slate-900 dark:text-white">
                                {r.registroNumero}
                              </span>
                            </div>
                            {rec && onOpenTratamento && (
                              <button
                                type="button"
                                onClick={() => onOpenTratamento(rec)}
                                className="text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 text-left line-clamp-1"
                                title="Abrir tratamento desta ocorrência"
                              >
                                <span>Ver ocorrência</span>
                                <ExternalLink size={10} />
                              </button>
                            )}
                          </div>
                        </td>

                        {/* Assunto / Pauta */}
                        <td className="py-3 px-4 border-r border-slate-200 dark:border-slate-800 align-top max-w-sm">
                          <div className="space-y-1">
                            <span className="font-bold text-slate-900 dark:text-white text-xs block">
                              {r.titulo}
                            </span>
                            {r.pauta && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                                {r.pauta}
                              </p>
                            )}
                            {r.decisoes && (
                              <div className="mt-1 flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                <FileText size={11} />
                                <span>Ata / Decisões registradas</span>
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Data e Horário */}
                        <td className="py-3 px-4 border-r border-slate-200 dark:border-slate-800 text-center align-top whitespace-nowrap">
                          <div className="flex flex-col items-center gap-0.5">
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {r.data.split('-').reverse().join('/')}
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono">
                              {r.horario}
                            </span>
                          </div>
                        </td>

                        {/* Local */}
                        <td className="py-3 px-4 border-r border-slate-200 dark:border-slate-800 align-top text-slate-700 dark:text-slate-300">
                          <div className="flex items-center gap-1.5 text-xs">
                            <MapPin size={13} className="text-slate-400 shrink-0" />
                            <span className="truncate">{r.local}</span>
                          </div>
                        </td>

                        {/* Participantes */}
                        <td className="py-3 px-4 border-r border-slate-200 dark:border-slate-800 align-top">
                          <div className="flex flex-wrap gap-1 max-w-xs">
                            {r.participantes && r.participantes.length > 0 ? (
                              r.participantes.slice(0, 3).map((p, pIdx) => (
                                <span
                                  key={pIdx}
                                  className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-medium"
                                >
                                  {p}
                                </span>
                              ))
                            ) : (
                              <span className="text-slate-400 italic text-[11px]">Nenhum informado</span>
                            )}
                            {r.participantes && r.participantes.length > 3 && (
                              <span className="text-[10px] text-slate-400 self-center">
                                +{r.participantes.length - 3}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Status */}
                        <td className="py-3 px-4 border-r border-slate-200 dark:border-slate-800 text-center align-top whitespace-nowrap">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                            r.status === 'Realizada'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : r.status === 'Em Andamento'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 animate-pulse'
                              : r.status === 'Cancelada'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          }`}>
                            {r.status}
                          </span>
                        </td>

                        {/* Ações */}
                        <td className="py-3 px-4 text-center align-top whitespace-nowrap">
                          <div className="flex items-center justify-center space-x-1.5">
                            {/* Registrar / Ver Ata */}
                            <button
                              type="button"
                              onClick={() => handleOpenAtaModal(r)}
                              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition cursor-pointer"
                              title="Registrar / Visualizar Ata e Deliberações"
                            >
                              <FileText size={15} />
                            </button>

                            {/* Editar */}
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(r)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition cursor-pointer"
                              title="Editar reunião"
                            >
                              <Edit2 size={14} />
                            </button>

                            {/* Excluir */}
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmReuniao(r)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                              title="Excluir reunião"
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
        </div>
      ) : (
        /* MODO GRADE / CARDS */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {paginatedList.length === 0 ? (
            <div className="col-span-full p-12 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
              Nenhuma reunião cadastrada com os filtros ativos.
            </div>
          ) : (
            paginatedList.map(r => {
              const isOm = r.tipoRegistro === 'OM';
              return (
                <div
                  key={r.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3 flex flex-col justify-between hover:border-emerald-500/40 transition"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                          isOm ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}>
                          {isOm ? 'OM' : 'NC'}
                        </span>
                        <span className="font-mono font-bold text-xs text-slate-900 dark:text-white">
                          {r.registroNumero}
                        </span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                        r.status === 'Realizada' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' :
                        r.status === 'Cancelada' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}>
                        {r.status}
                      </span>
                    </div>

                    <h4 className="font-bold text-sm text-slate-900 dark:text-white leading-snug">
                      {r.titulo}
                    </h4>

                    {r.pauta && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {r.pauta}
                      </p>
                    )}

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                      <div className="flex items-center gap-2">
                        <Calendar size={13} className="text-emerald-500 shrink-0" />
                        <span>{r.data.split('-').reverse().join('/')} às {r.horario}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin size={13} className="text-emerald-500 shrink-0" />
                        <span className="truncate">{r.local}</span>
                      </div>
                      {r.participantes && r.participantes.length > 0 && (
                        <div className="flex items-center gap-2">
                          <Users size={13} className="text-emerald-500 shrink-0" />
                          <span className="truncate">{r.participantes.join(', ')}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => handleOpenAtaModal(r)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100 transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileText size={13} />
                      <span>{r.decisoes ? 'Ver Ata' : 'Registrar Ata'}</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(r)}
                        className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                        title="Editar"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmReuniao(r)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                        title="Excluir"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* PAGINAÇÃO */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
          <span>Página <strong>{currentPage}</strong> de <strong>{totalPages}</strong> ({reunioesFiltradas.length} reuniões)</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* MODAL 1: AGENDAR / EDITAR REUNIÃO */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 bg-slate-950 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-sm">
                  {editingReuniaoId ? 'Editar Reunião' : 'Agendar Nova Reunião'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveModalForm} className="p-6 overflow-y-auto space-y-4">
              {formError && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-xl text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                  <AlertTriangle size={15} />
                  <span>{formError}</span>
                </div>
              )}

              {/* Seletor Tipo: NC ou OM */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Origem do Registro Vinculado *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFormTipoRegistro('NC');
                      const firstNc = records.find(r => !((r.tipo as string) === 'MELHORIA' || r.tipo === 'OM' || Boolean((r as any).isOportunidadeMelhoria)));
                      if (firstNc) setFormRegistroId(firstNc.id);
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                      formTipoRegistro === 'NC'
                        ? 'border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300 shadow-xs'
                        : 'border-slate-200 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    <span>Não Conformidade (NC)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFormTipoRegistro('OM');
                      const firstOm = records.find(r => (r.tipo as string) === 'MELHORIA' || r.tipo === 'OM' || Boolean((r as any).isOportunidadeMelhoria));
                      if (firstOm) setFormRegistroId(firstOm.id);
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                      formTipoRegistro === 'OM'
                        ? 'border-sky-500 bg-sky-500/10 text-sky-700 dark:text-sky-300 shadow-xs'
                        : 'border-slate-200 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    <span>Oportunidade de Melhoria (OM)</span>
                  </button>
                </div>
              </div>

              {/* Registro Relacionado Obrigatório */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Selecione a {formTipoRegistro === 'OM' ? 'Oportunidade de Melhoria' : 'Não Conformidade'} *
                </label>
                <select
                  required
                  value={formRegistroId}
                  onChange={(e) => {
                    const selId = e.target.value;
                    setFormRegistroId(selId);
                    const found = records.find(r => r.id === selId);
                    if (found && !formTitulo.trim()) {
                      setFormTitulo(`Alinhamento sobre ${found.numRegistro}`);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">Selecione o registro...</option>
                  {registrosDisponiveis.map(r => (
                    <option key={r.id} value={r.id}>
                      {r.numRegistro} — {r.titulo || r.descricaoDesvio?.slice(0, 50) || 'Sem título'} ({r.status})
                    </option>
                  ))}
                </select>
              </div>

              {/* Título / Assunto */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Título / Assunto da Reunião *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Análise de Causa Raiz e Definição de Contenção"
                  value={formTitulo}
                  onChange={(e) => setFormTitulo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Data, Horário e Local */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Data *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData}
                    onChange={(e) => setFormData(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Horário *
                  </label>
                  <input
                    type="time"
                    required
                    value={formHorario}
                    onChange={(e) => setFormHorario(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Status *
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Agendada">Agendada</option>
                    <option value="Em Andamento">Em Andamento</option>
                    <option value="Realizada">Realizada</option>
                    <option value="Cancelada">Cancelada</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Local / Sala de Reunião
                </label>
                <input
                  type="text"
                  placeholder="Ex: Sala de Reuniões SGQ / Google Meet"
                  value={formLocal}
                  onChange={(e) => setFormLocal(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Pauta */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Pauta da Reunião
                </label>
                <textarea
                  rows={3}
                  placeholder="Descreva os tópicos a serem abordados..."
                  value={formPauta}
                  onChange={(e) => setFormPauta(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                />
              </div>

              {/* Participantes */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Participantes Convocados
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    placeholder="Nome do participante..."
                    value={formParticipanteInput}
                    onChange={(e) => setFormParticipanteInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddParticipante();
                      }
                    }}
                    className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddParticipante}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-200 cursor-pointer"
                  >
                    Adicionar
                  </button>
                </div>
                {formParticipantes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 p-2 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700">
                    {formParticipantes.map((p, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-xs font-medium flex items-center gap-1.5"
                      >
                        <span>{p}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveParticipante(p)}
                          className="hover:text-rose-500 cursor-pointer"
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/30 transition cursor-pointer"
                >
                  {editingReuniaoId ? 'Atualizar Reunião' : 'Agendar Reunião'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: REGISTRAR / VISUALIZAR ATA E DELIBERAÇÕES */}
      {ataModalReuniao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 bg-slate-950 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="font-bold text-sm">
                    Ata e Deliberações da Reunião
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {ataModalReuniao.tipoRegistro} {ataModalReuniao.registroNumero} — {ataModalReuniao.titulo}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAtaModalReuniao(null)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                <div>
                  <span className="text-slate-400 block text-[11px]">Data / Horário:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{ataModalReuniao.data.split('-').reverse().join('/')} às {ataModalReuniao.horario}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Local:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{ataModalReuniao.local}</span>
                </div>
              </div>

              {/* Status da Reunião */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Status da Reunião *
                </label>
                <select
                  value={ataStatus}
                  onChange={(e) => setAtaStatus(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="Realizada">Realizada (Ata Homologada)</option>
                  <option value="Em Andamento">Em Andamento</option>
                  <option value="Agendada">Agendada</option>
                  <option value="Cancelada">Cancelada</option>
                </select>
              </div>

              {/* Decisões e Deliberações */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Decisões / Deliberações Tomadas *
                </label>
                <textarea
                  rows={4}
                  placeholder="Descreva as decisões acordadas na reunião..."
                  value={ataDecisoes}
                  onChange={(e) => setAtaDecisoes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                />
              </div>

              {/* Pendências */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Pendências / Pontos em Aberto (Opcional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Itens que ficaram para definição posterior..."
                  value={ataPendencias}
                  onChange={(e) => setAtaPendencias(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                />
              </div>

              {/* Próximos Passos */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Próximos Passos / Encaminhamentos
                </label>
                <input
                  type="text"
                  placeholder="Ex: Atualizar plano 5W2H até 10/11"
                  value={ataProximosPassos}
                  onChange={(e) => setAtaProximosPassos(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setAtaModalReuniao(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  onClick={handleSaveAta}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/30 transition cursor-pointer"
                >
                  Salvar Ata
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO */}
      {deleteConfirmReuniao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4 animate-scaleIn">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <Trash2 className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                Excluir Reunião?
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Deseja realmente excluir a reunião <strong className="text-slate-900 dark:text-white">"{deleteConfirmReuniao.titulo}"</strong> vinculada à {deleteConfirmReuniao.tipoRegistro} <strong className="text-slate-900 dark:text-white">{deleteConfirmReuniao.registroNumero}</strong>?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmReuniao(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition cursor-pointer shadow-lg shadow-rose-600/20"
              >
                Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NcAc2ReunioesTab;

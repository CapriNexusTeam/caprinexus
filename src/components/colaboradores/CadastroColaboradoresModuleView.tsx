import React, { useState, useMemo } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { 
  Users, 
  UserCheck, 
  UserX, 
  UserPlus, 
  Search, 
  Edit3, 
  Trash2, 
  Calendar, 
  Briefcase, 
  Building, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  X, 
  Save, 
  ArrowUp,
  ArrowDown,
  AlertTriangle
} from 'lucide-react';
import { Collaborator } from '../horasExtras/types';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { useData } from '../../context/DataContext';
import { useNotify } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import { hasPermission } from '../../rbac';

/**
 * Cálculo exato do tempo de permanência ou tempo de empresa (DATEDIF em anos, meses e dias)
 */
export function calculateTenureDetails(
  startDateStr?: string,
  endDateStr?: string
): { formatted: string; isValid: boolean; error?: string } {
  if (!startDateStr) {
    return { 
      formatted: 'Admissão não informada', 
      isValid: false, 
      error: 'Informe a data de admissão para realizar o cálculo do tempo de permanência.' 
    };
  }

  const [sy, sm, sd] = startDateStr.split('-').map(Number);
  if (!sy || !sm || !sd) {
    return { formatted: 'Data inválida', isValid: false, error: 'Data de admissão inválida.' };
  }
  const startDate = new Date(sy, sm - 1, sd);

  let endDate: Date;
  if (endDateStr) {
    const [ey, em, ed] = endDateStr.split('-').map(Number);
    if (!ey || !em || !ed) {
      return { formatted: 'Data inválida', isValid: false, error: 'Data de demissão inválida.' };
    }
    endDate = new Date(ey, em - 1, ed);
  } else {
    endDate = new Date();
  }

  if (endDate < startDate) {
    return { 
      formatted: 'Data inconsistente', 
      isValid: false, 
      error: 'A data de demissão não pode ser anterior à data de admissão.' 
    };
  }

  let years = endDate.getFullYear() - startDate.getFullYear();
  let months = endDate.getMonth() - startDate.getMonth();
  let days = endDate.getDate() - startDate.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonthDays = new Date(endDate.getFullYear(), endDate.getMonth(), 0).getDate();
    days += prevMonthDays;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const parts: string[] = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? 'ano' : 'anos'}`);
  if (months > 0) parts.push(`${months} ${months === 1 ? 'mês' : 'meses'}`);
  if (days > 0 || parts.length === 0) parts.push(`${days} ${days === 1 ? 'dia' : 'dias'}`);

  let formatted = '';
  if (parts.length === 1) {
    formatted = parts[0];
  } else if (parts.length === 2) {
    formatted = `${parts[0]} e ${parts[1]}`;
  } else {
    formatted = `${parts[0]}, ${parts[1]} e ${parts[2]}`;
  }

  return { formatted, isValid: true };
}

const COMMON_DEMISSAO_MOTIVOS = [
  'Pedido de Demissão',
  'Dispensa sem Justa Causa',
  'Término de Contrato de Experiência',
  'Acordo Mútuo (Art. 484-A CLT)',
  'Dispensa com Justa Causa',
  'Aposentadoria',
  'Transferência Interna'
];

export const CadastroColaboradoresModuleView: React.FC = () => {
  const { user } = useAuth();
  const { users } = useData();
  const { notify } = useNotify();

  const canCreate = hasPermission(user, 'cadastro_colaboradores', 'create');
  const canEdit = hasPermission(user, 'cadastro_colaboradores', 'edit');
  const canDelete = hasPermission(user, 'cadastro_colaboradores', 'delete');

  // Base centralizada de colaboradores no Firestore (horas_extras_colaboradores)
  const {
    data: firestoreColabs,
    addDoc: firestoreAddColab,
    updateDoc: firestoreUpdateColab,
    deleteDoc: firestoreDeleteColab,
  } = useFirestoreCollection<Collaborator>('horas_extras_colaboradores', {
    orderByField: 'name',
    orderDirection: 'asc'
  });

  // Base fallback caso o cadastro ainda esteja vazio
  const fallbackCollaborators = useMemo<Collaborator[]>(() => {
    if (users && users.length > 0) {
      return users.map(u => ({
        id: u.id,
        name: u.username,
        role: u.cargo || u.specialty || 'Colaborador',
        status: 'Ativo',
        department: 'Operações / Armazém',
        email: u.email,
        dataAdmissao: u.dataAdmissao
      }));
    }
    return [];
  }, [users]);

  // Lista efetiva de colaboradores
  const collaborators = useMemo<Collaborator[]>(() => {
    if (firestoreColabs && firestoreColabs.length > 0) {
      return firestoreColabs;
    }
    return fallbackCollaborators;
  }, [firestoreColabs, fallbackCollaborators]);

  // Estados de Filtro e Ordenação
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | 'Ativo' | 'Inativo'>('TODOS');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingColab, setEditingColab] = useState<Collaborator | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    role: '',
    department: 'Operações / Armazém',
    dataAdmissao: new Date().toISOString().split('T')[0],
    matricula: '',
    status: 'Ativo' as 'Ativo' | 'Inativo',
    dataDemissao: '',
    motivoDemissao: '',
    observacoesDemissao: '',
  });

  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Alternar ordenação A -> Z / Z -> A
  const toggleSortDirection = () => {
    setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
  };

  // Cálculo dos 3 Indicadores do Topo
  const totalCount = collaborators.length;
  const activeCount = useMemo(() => collaborators.filter(c => (c.status || 'Ativo') === 'Ativo').length, [collaborators]);
  const inactiveCount = useMemo(() => collaborators.filter(c => c.status === 'Inativo').length, [collaborators]);

  // Filtragem e Ordenação dos colaboradores
  const displayedCollaborators = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();

    const filtered = collaborators.filter(c => {
      const matchSearch = !term ||
        (c.name || '').toLowerCase().includes(term) ||
        (c.role || '').toLowerCase().includes(term) ||
        (c.department || '').toLowerCase().includes(term) ||
        (c.matricula || '').toLowerCase().includes(term) ||
        (c.motivoDemissao || '').toLowerCase().includes(term);

      const isColabActive = (c.status || 'Ativo') === 'Ativo';
      const matchStatus = 
        statusFilter === 'TODOS' ? true :
        statusFilter === 'Ativo' ? isColabActive :
        !isColabActive;

      return matchSearch && matchStatus;
    });

    return filtered.sort((a, b) => {
      const nameA = (a.name || '').trim().toLowerCase();
      const nameB = (b.name || '').trim().toLowerCase();
      const cmp = nameA.localeCompare(nameB, 'pt-BR');
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [collaborators, searchTerm, statusFilter, sortDirection]);

  // Abertura do Modal de Cadastro
  const handleOpenAdd = () => {
    if (!canCreate) {
      notify.warning({ title: 'Acesso Restrito', message: 'Seu perfil possui permissão apenas de visualização.' });
      return;
    }
    setEditingColab(null);
    setFormError(null);
    setFormData({
      name: '',
      role: '',
      department: 'Operações / Armazém',
      dataAdmissao: new Date().toISOString().split('T')[0],
      matricula: '',
      status: 'Ativo',
      dataDemissao: '',
      motivoDemissao: '',
      observacoesDemissao: '',
    });
    setIsModalOpen(true);
  };

  // Abertura do Modal de Edição
  const handleOpenEdit = (colab: Collaborator) => {
    if (!canEdit) {
      notify.warning({ title: 'Acesso Restrito', message: 'Seu perfil possui permissão apenas de visualização.' });
      return;
    }
    setEditingColab(colab);
    setFormError(null);
    setFormData({
      name: colab.name || '',
      role: colab.role || '',
      department: colab.department || 'Operações / Armazém',
      dataAdmissao: colab.dataAdmissao || '',
      matricula: colab.matricula || '',
      status: colab.status || 'Ativo',
      dataDemissao: colab.dataDemissao || '',
      motivoDemissao: colab.motivoDemissao || '',
      observacoesDemissao: colab.observacoesDemissao || '',
    });
    setIsModalOpen(true);
  };

  // Submissão do Formulário
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.name.trim()) {
      setFormError('O Nome Completo do colaborador é obrigatório.');
      return;
    }
    if (!formData.role.trim()) {
      setFormError('O Cargo / Função é obrigatório.');
      return;
    }

    // Validação de Inativo
    if (formData.status === 'Inativo') {
      if (!formData.dataDemissao) {
        setFormError('Informe a Data da Demissão para colaboradores inativos.');
        return;
      }
      if (!formData.motivoDemissao.trim()) {
        setFormError('Informe o Motivo da Demissão para colaboradores inativos.');
        return;
      }
      if (!formData.dataAdmissao) {
        setFormError('Preencha a Data de Admissão para que o tempo de permanência seja calculado.');
        return;
      }
      if (formData.dataDemissao < formData.dataAdmissao) {
        setFormError('A Data da Demissão não pode ser anterior à Data de Admissão.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const tenure = calculateTenureDetails(
        formData.dataAdmissao,
        formData.status === 'Inativo' ? formData.dataDemissao : undefined
      );

      const payload: Omit<Collaborator, 'id'> = {
        name: formData.name.trim(),
        role: formData.role.trim(),
        department: formData.department.trim(),
        dataAdmissao: formData.dataAdmissao || undefined,
        matricula: formData.matricula.trim() || undefined,
        status: formData.status,
        dataDemissao: formData.status === 'Inativo' ? formData.dataDemissao : undefined,
        motivoDemissao: formData.status === 'Inativo' ? formData.motivoDemissao.trim() : undefined,
        observacoesDemissao: formData.status === 'Inativo' ? formData.observacoesDemissao.trim() : undefined,
        tempoPermanencia: tenure.isValid ? tenure.formatted : undefined,
      };

      if (editingColab) {
        await firestoreUpdateColab(editingColab.id, {
          ...editingColab,
          ...payload,
        });
        notify.success({ title: 'Cadastro Atualizado', message: `Colaborador "${formData.name.trim()}" atualizado com sucesso!` });
      } else {
        const id = `colab-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
        await firestoreAddColab({ ...payload, id }, id);
        notify.success({ title: 'Colaborador Cadastrado', message: `Colaborador "${formData.name.trim()}" cadastrado com sucesso!` });
      }

      setIsModalOpen(false);
    } catch (err: any) {
      console.error(err);
      setFormError(err.message || 'Falha ao salvar colaborador.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Exclusão de Colaborador
  const handleDelete = async (id: string, name: string) => {
    if (!canDelete) {
      notify.warning({ title: 'Acesso Restrito', message: 'Seu perfil não possui permissão para excluir colaboradores.' });
      return;
    }

    if (window.confirm(`Deseja realmente remover o colaborador "${name}"? Os lançamentos históricos existentes de horas extras serão preservados.`)) {
      try {
        await firestoreDeleteColab(id);
        notify.info({ title: 'Colaborador Removido', message: `Colaborador "${name}" removido com sucesso.` });
      } catch (err: any) {
        console.error(err);
        notify.error({ title: 'Erro', message: 'Falha ao excluir colaborador.' });
      }
    }
  };

  // Tempo de permanência dinâmico no formulário
  const previewTenure = useMemo(() => {
    return calculateTenureDetails(
      formData.dataAdmissao,
      formData.status === 'Inativo' ? formData.dataDemissao : undefined
    );
  }, [formData.dataAdmissao, formData.dataDemissao, formData.status]);

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/horas_extras_bg.jpg?v=1" 
          alt="Identificação Visual de Gestão de Colaboradores" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-indigo-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Banner Padrão Homologado */}
        <ModuleBanner
          title="Cadastro de Colaboradores"
          subtitle="Quadro funcional centralizado, controle de ativos, inativos e tempo de permanência."
          badgeText="GESTÃO DE PESSOAS"
          icon={<Users size={24} />}
          themeColor="indigo"
          backgroundImage="/horas_extras_bg.jpg?v=1"
        />

        <div className="space-y-6">
          {/* 1. Indicadores do Cadastro (Total, Ativos, Inativos) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Total de Colaboradores */}
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-4">
              <div className="p-3 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                <Users size={24} />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                  Total de Colaboradores
                </p>
                <p className="text-2xl font-black text-slate-900 dark:text-white">
                  {totalCount}
                </p>
              </div>
            </div>

            {/* Ativos */}
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-4">
              <div className="p-3 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                <UserCheck size={24} />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                  Ativos
                </p>
                <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                  {activeCount}
                </p>
              </div>
            </div>

            {/* Inativos */}
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-4">
              <div className="p-3 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
                <UserX size={24} />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                  Inativos
                </p>
                <p className="text-2xl font-black text-rose-600 dark:text-rose-400">
                  {inactiveCount}
                </p>
              </div>
            </div>
          </div>

          {/* 2. Barra de Controle: Filtro Situação + Busca + Botão Cadastro de Colaborador */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex flex-1 flex-col sm:flex-row items-center gap-3 w-full">
              {/* Busca Textual */}
              <div className="relative w-full sm:w-80">
                <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
                <input
                  type="text"
                  placeholder="Buscar por nome, cargo, matrícula..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Filtro por Situação (Todos | Ativos | Inativos) */}
              <div className="flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setStatusFilter('TODOS')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    statusFilter === 'TODOS'
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Todos ({totalCount})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('Ativo')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    statusFilter === 'Ativo'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400'
                  }`}
                >
                  <CheckCircle2 size={13} />
                  <span>Ativos ({activeCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('Inativo')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    statusFilter === 'Inativo'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400'
                  }`}
                >
                  <XCircle size={13} />
                  <span>Inativos ({inactiveCount})</span>
                </button>
              </div>
            </div>

            {/* Botão Oficial: Cadastro de Colaborador */}
            <button
              type="button"
              onClick={handleOpenAdd}
              className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-md shadow-indigo-600/20 transition-all cursor-pointer hover:scale-[1.02] active:scale-95 shrink-0"
              title="Cadastrar novo colaborador na base central"
            >
              <UserPlus size={18} />
              <span>Cadastro de Colaborador</span>
            </button>
          </div>

          {/* 3. Tabela com Ordenação Alfabética A-Z / Z-A */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-[11px] font-black uppercase text-slate-500 dark:text-slate-400 tracking-wider">
                    {/* Cabeçalho Colaborador com Ordenação Alfabética A-Z / Z-A */}
                    <th className="py-3.5 px-4 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors select-none" onClick={toggleSortDirection} title="Clique para alternar ordenação A-Z ou Z-A">
                      <div className="flex items-center gap-2">
                        <span>Colaborador</span>
                        <div className="p-1 rounded bg-slate-200 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400">
                          {sortDirection === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />}
                        </div>
                        <span className="text-[9px] font-mono lowercase text-slate-400">
                          ({sortDirection === 'asc' ? 'A → Z' : 'Z → A'})
                        </span>
                      </div>
                    </th>
                    <th className="py-3.5 px-4">Cargo / Função</th>
                    <th className="py-3.5 px-4">Departamento</th>
                    <th className="py-3.5 px-4 text-center">Data Admissão</th>
                    <th className="py-3.5 px-4 text-center">Data Demissão</th>
                    <th className="py-3.5 px-4 text-center">Tempo de Permanência</th>
                    <th className="py-3.5 px-4 text-center">Situação</th>
                    <th className="py-3.5 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
                  {displayedCollaborators.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <Users size={36} className="mx-auto mb-2 opacity-40 text-indigo-400" />
                        <p className="font-semibold text-slate-600 dark:text-slate-300">
                          Nenhum colaborador encontrado com os filtros atuais.
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          {searchTerm ? 'Tente ajustar os termos de busca.' : 'Clique em "Cadastro de Colaborador" para iniciar os registros.'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    displayedCollaborators.map((c) => {
                      const isAtivo = (c.status || 'Ativo') === 'Ativo';
                      const tenure = calculateTenureDetails(
                        c.dataAdmissao,
                        !isAtivo ? c.dataDemissao : undefined
                      );

                      return (
                        <tr
                          key={c.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors group"
                        >
                          {/* Colaborador */}
                          <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                            <div className="flex items-center gap-2.5">
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-xs shrink-0 ${
                                isAtivo
                                  ? 'bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300'
                                  : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                              }`}>
                                {c.name.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <span className={`block leading-tight ${!isAtivo ? 'text-slate-600 dark:text-slate-300' : ''}`}>
                                  {c.name}
                                </span>
                                {c.matricula && (
                                  <span className="text-[10px] text-slate-400 font-mono">
                                    Matrícula: {c.matricula}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* Cargo / Função */}
                          <td className="py-3 px-4 text-slate-700 dark:text-slate-300 text-xs">
                            <div className="flex items-center gap-1.5">
                              <Briefcase size={14} className="text-slate-400 shrink-0" />
                              <span>{c.role}</span>
                            </div>
                          </td>

                          {/* Departamento */}
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-400 text-xs">
                            <div className="flex items-center gap-1.5">
                              <Building size={14} className="text-slate-400 shrink-0" />
                              <span>{c.department || 'Geral'}</span>
                            </div>
                          </td>

                          {/* Data Admissão */}
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-400 text-xs text-center font-mono">
                            {c.dataAdmissao ? c.dataAdmissao.split('-').reverse().join('/') : '—'}
                          </td>

                          {/* Data Demissão */}
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-400 text-xs text-center font-mono">
                            {c.dataDemissao ? (
                              <div className="flex flex-col items-center">
                                <span className="font-bold text-rose-600 dark:text-rose-400">
                                  {c.dataDemissao.split('-').reverse().join('/')}
                                </span>
                                {c.motivoDemissao && (
                                  <span className="text-[9px] text-slate-400 truncate max-w-[140px]" title={c.motivoDemissao}>
                                    {c.motivoDemissao}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-600">—</span>
                            )}
                          </td>

                          {/* Tempo de Permanência */}
                          <td className="py-3 px-4 text-center text-xs font-semibold">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200">
                              <Clock size={13} className="text-indigo-500 shrink-0" />
                              <span className="font-medium text-[11px]">{tenure.formatted}</span>
                            </div>
                          </td>

                          {/* Situação: Ativo / Inativo */}
                          <td className="py-3 px-4 text-center">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                isAtivo
                                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300/40'
                                  : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300/40'
                              }`}
                            >
                              {isAtivo ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                              {isAtivo ? 'Ativo' : 'Inativo'}
                            </span>
                          </td>

                          {/* Ações */}
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(c)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                title="Editar Cadastro do Colaborador"
                              >
                                <Edit3 size={16} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(c.id, c.name)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                                title="Excluir Colaborador"
                              >
                                <Trash2 size={16} />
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

            {/* Rodapé Informativo */}
            <div className="px-4 py-3 bg-slate-50 dark:bg-slate-950/40 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
              <span>
                Exibindo <strong>{displayedCollaborators.length}</strong> de <strong>{totalCount}</strong> colaboradores
              </span>
              <span className="text-[11px] text-slate-400">
                Base central sincronizada com os apontamentos de Horas Extras e Gestão
              </span>
            </div>
          </div>
        </div>

        {/* 4. Modal Oficial de Cadastro / Edição: Título Padronizado "Cadastro de Colaborador" */}
        {isModalOpen && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col my-auto max-h-[90vh] animate-in zoom-in-95 duration-150 text-slate-900 dark:text-white">
              {/* Modal Header Padronizado */}
              <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/80 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                    <Users size={20} />
                  </div>
                  <div>
                    <h3 className="text-base font-black uppercase tracking-wide">
                      Cadastro de Colaborador
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Preencha os dados funcionais e de situação do colaborador.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Modal Form com Rolagem Interna */}
              <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
                {formError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-bold flex items-center gap-2">
                    <AlertTriangle size={16} className="shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* Nome Completo */}
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                    Nome Completo *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Carlos Eduardo de Oliveira"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* Cargo e Departamento */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                      Cargo / Função *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Operador de Empilhadeira"
                      value={formData.role}
                      onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                      Departamento / Setor
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Operações Armazém"
                      value={formData.department}
                      onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                {/* Data Admissão e Matrícula */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                      Data de Admissão
                    </label>
                    <input
                      type="date"
                      value={formData.dataAdmissao}
                      onChange={(e) => setFormData({ ...formData, dataAdmissao: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                      Matrícula / ID (Opcional)
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: 1042"
                      value={formData.matricula}
                      onChange={(e) => setFormData({ ...formData, matricula: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                {/* Seletor de Situação: Ativo / Inativo */}
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                  <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300">
                    Situação Operacional do Colaborador *
                  </label>
                  <div className="flex items-center gap-6">
                    <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-bold">
                      <input
                        type="radio"
                        name="status"
                        value="Ativo"
                        checked={formData.status === 'Ativo'}
                        onChange={() => setFormData({ ...formData, status: 'Ativo' })}
                        className="text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 size={14} /> Ativo
                      </span>
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-bold">
                      <input
                        type="radio"
                        name="status"
                        value="Inativo"
                        checked={formData.status === 'Inativo'}
                        onChange={() => setFormData({ ...formData, status: 'Inativo' })}
                        className="text-rose-600 focus:ring-rose-500"
                      />
                      <span className="text-rose-600 dark:text-rose-400 flex items-center gap-1">
                        <XCircle size={14} /> Inativo (Desligado)
                      </span>
                    </label>
                  </div>
                </div>

                {/* Bloco Condicional de Inativo: Data Demissão, Motivo e Observações */}
                {formData.status === 'Inativo' && (
                  <div className="p-4 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 space-y-3.5 animate-in fade-in duration-200">
                    <div className="flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-300 border-b border-rose-200 dark:border-rose-900/40 pb-2">
                      <UserX size={16} />
                      <span>Dados de Desligamento do Colaborador</span>
                    </div>

                    {/* Data da Demissão */}
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">
                        Data da Demissão *
                      </label>
                      <input
                        type="date"
                        required={formData.status === 'Inativo'}
                        value={formData.dataDemissao}
                        onChange={(e) => setFormData({ ...formData, dataDemissao: e.target.value })}
                        className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>

                    {/* Motivo da Demissão com Sugestões */}
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">
                        Motivo da Demissão *
                      </label>
                      <input
                        type="text"
                        required={formData.status === 'Inativo'}
                        placeholder="Ex: Pedido de Demissão, Término de Contrato..."
                        value={formData.motivoDemissao}
                        onChange={(e) => setFormData({ ...formData, motivoDemissao: e.target.value })}
                        className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                      {/* Sugestões rápidas de motivos */}
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {COMMON_DEMISSAO_MOTIVOS.map(mot => (
                          <button
                            key={mot}
                            type="button"
                            onClick={() => setFormData(prev => ({ ...prev, motivoDemissao: mot }))}
                            className="px-2 py-0.5 rounded-md text-[10px] bg-rose-100/70 hover:bg-rose-200 dark:bg-rose-900/30 dark:hover:bg-rose-900/50 text-rose-800 dark:text-rose-200 font-medium transition cursor-pointer"
                          >
                            {mot}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Observações de Desligamento */}
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">
                        Observações de Desligamento
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Detalhes adicionais sobre o desligamento ou histórico..."
                        value={formData.observacoesDemissao}
                        onChange={(e) => setFormData({ ...formData, observacoesDemissao: e.target.value })}
                        className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>

                    {/* Exibição Automática do Tempo de Permanência */}
                    <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/50 flex items-start gap-2.5">
                      <Clock size={16} className="text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500 block">
                          Tempo de Permanência Calculado:
                        </span>
                        <span className={`text-xs font-black ${previewTenure.isValid ? 'text-rose-700 dark:text-rose-300' : 'text-amber-600 dark:text-amber-400'}`}>
                          {previewTenure.formatted}
                        </span>
                        {previewTenure.error && (
                          <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5">
                            {previewTenure.error}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Tempo de Permanência para Ativos */}
                {formData.status === 'Ativo' && formData.dataAdmissao && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center gap-2.5">
                    <Clock size={16} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500 block">
                        Tempo de Empresa Atual:
                      </span>
                      <span className="text-xs font-black text-indigo-700 dark:text-indigo-300">
                        {previewTenure.formatted}
                      </span>
                    </div>
                  </div>
                )}

                {/* Ações do Formulário */}
                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    disabled={isSubmitting}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-md shadow-indigo-600/20 transition-all cursor-pointer hover:scale-[1.02] active:scale-95"
                  >
                    <Save size={18} />
                    <span>{isSubmitting ? 'Salvando...' : 'Salvar Colaborador'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </ModuleContainer>
    </div>
  );
};

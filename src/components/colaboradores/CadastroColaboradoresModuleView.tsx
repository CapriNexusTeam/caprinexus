import React, { useState, useMemo } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs } from '../ModuleTabs';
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
  ArrowUp,
  ArrowDown,
  AlertTriangle,
  LayoutDashboard,
  Eye,
  Award,
  ShieldCheck,
  ChevronRight,
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  Filter,
  Check,
  Building2,
  Receipt,
  Plane
} from 'lucide-react';
import { Collaborator, OvertimeRecord } from '../horasExtras/types';
import { StorageService } from '../despesasViagem/services/storage';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { useData } from '../../context/DataContext';
import { useNotify } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import { CadastroSenhaModal } from './CadastroSenhaModal';
import { ConfirmDeleteModal, ConfirmEditModal, ContextualCreateButton } from '../common';
import { hasPermission } from '../../rbac';

/**
 * Cálculo exato do tempo de permanência ou tempo de empresa (DATEDIF em anos, meses e dias)
 * Para colaboradores ativos: da admissão até a data atual.
 * Para colaboradores inativos: da admissão até a data da demissão (congelado!).
 */
export function calculateTenureDetails(
  startDateStr?: string,
  endDateStr?: string
): { formatted: string; isValid: boolean; error?: string; totalDays: number } {
  if (!startDateStr) {
    return { 
      formatted: 'Admissão não informada', 
      isValid: false, 
      totalDays: 0,
      error: 'Informe a data de admissão para realizar o cálculo do tempo de permanência.' 
    };
  }

  const [sy, sm, sd] = startDateStr.split('-').map(Number);
  if (!sy || !sm || !sd) {
    return { formatted: 'Data inválida', isValid: false, totalDays: 0, error: 'Data de admissão inválida.' };
  }
  const startDate = new Date(sy, sm - 1, sd);

  let endDate: Date;
  if (endDateStr) {
    const [ey, em, ed] = endDateStr.split('-').map(Number);
    if (!ey || !em || !ed) {
      return { formatted: 'Data inválida', isValid: false, totalDays: 0, error: 'Data de demissão inválida.' };
    }
    endDate = new Date(ey, em - 1, ed);
  } else {
    endDate = new Date();
  }

  if (endDate < startDate) {
    return { 
      formatted: 'Data inconsistente', 
      isValid: false, 
      totalDays: 0,
      error: 'A data de demissão não pode ser anterior à data de admissão.' 
    };
  }

  const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
  const totalDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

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

  return { formatted, isValid: true, totalDays };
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

  // Sub-abas do Módulo: Dashboard | Colaboradores
  const [activeSubTab, setActiveSubTab] = useState<'dashboard' | 'colaboradores'>('dashboard');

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

  // Base de horas extras para verificação de dependência ao excluir colaborador
  const { data: overtimeRecords } = useFirestoreCollection<OvertimeRecord>('horas_extras');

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

  // Indicadores Principais em Tempo Real
  const totalCount = collaborators.length;
  const activeCount = useMemo(() => collaborators.filter(c => (c.status || 'Ativo') === 'Ativo').length, [collaborators]);
  const inactiveCount = useMemo(() => collaborators.filter(c => c.status === 'Inativo').length, [collaborators]);

  // Setores Únicos Cadastrados
  const sectorsSummary = useMemo(() => {
    const map = new Map<string, { total: number; active: number; inactive: number; members: Collaborator[] }>();
    
    collaborators.forEach(c => {
      const sectorName = (c.department && c.department.trim()) ? c.department.trim() : 'Sem Setor';
      if (!map.has(sectorName)) {
        map.set(sectorName, { total: 0, active: 0, inactive: 0, members: [] });
      }
      const item = map.get(sectorName)!;
      item.total += 1;
      if ((c.status || 'Ativo') === 'Ativo') {
        item.active += 1;
      } else {
        item.inactive += 1;
      }
      item.members.push(c);
    });

    return Array.from(map.entries()).map(([name, data]) => ({
      name,
      ...data
    })).sort((a, b) => {
      if (a.name === 'Sem Setor') return 1;
      if (b.name === 'Sem Setor') return -1;
      return a.name.localeCompare(b.name, 'pt-BR');
    });
  }, [collaborators]);

  const sectorsCount = useMemo(() => {
    // Contagem de setores cadastrados (excluindo 'Sem Setor' ou contabilizando os válidos)
    return sectorsSummary.filter(s => s.name !== 'Sem Setor').length;
  }, [sectorsSummary]);

  // Ranking de Colaboradores por Tempo de Casa (Mais antigo -> Mais recente)
  const [rankingStatusFilter, setRankingStatusFilter] = useState<'Ativo' | 'Inativo' | 'Todos'>('Ativo');

  const tenureRanking = useMemo(() => {
    const list = collaborators.map(c => {
      const isAtivo = (c.status || 'Ativo') === 'Ativo';
      const tenureInfo = calculateTenureDetails(
        c.dataAdmissao,
        !isAtivo ? c.dataDemissao : undefined
      );
      return {
        ...c,
        isAtivo,
        tenureFormatted: tenureInfo.formatted,
        totalDays: tenureInfo.totalDays,
        isValidTenure: tenureInfo.isValid
      };
    });

    const filtered = list.filter(item => {
      if (rankingStatusFilter === 'Todos') return true;
      if (rankingStatusFilter === 'Ativo') return item.isAtivo;
      return !item.isAtivo;
    });

    // Ordenação padrão: Mais antigo de casa -> Mais recente (maior totalDays primeiro)
    return filtered.sort((a, b) => {
      if (a.isValidTenure && !b.isValidTenure) return -1;
      if (!a.isValidTenure && b.isValidTenure) return 1;
      if (b.totalDays !== a.totalDays) {
        return b.totalDays - a.totalDays; // Maior tempo de casa primeiro
      }
      return (a.name || '').localeCompare(b.name || '', 'pt-BR');
    });
  }, [collaborators, rankingStatusFilter]);

  // Paginação Oficial do Ranking de Tempo de Empresa (12 registros por página)
  const [rankingPage, setRankingPage] = useState(1);
  const RANKING_PAGE_SIZE = 12;
  const rankingTotalPages = Math.max(1, Math.ceil(tenureRanking.length / RANKING_PAGE_SIZE));
  const paginatedTenureRanking = useMemo(() => {
    const start = (rankingPage - 1) * RANKING_PAGE_SIZE;
    return tenureRanking.slice(start, start + RANKING_PAGE_SIZE);
  }, [tenureRanking, rankingPage, RANKING_PAGE_SIZE]);

  // Destaque visual do colaborador recém-criado ou recém-editado
  const [highlightedColabId, setHighlightedColabId] = useState<string | null>(null);

  // Estados de Filtro e Ordenação da Tabela
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | 'Ativo' | 'Inativo'>('TODOS');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Alternar ordenação por nome usando setas ↑ ↓
  const toggleSortDirection = () => {
    setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
  };

  // Filtragem e Ordenação dos colaboradores para a Tabela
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

  // Paginação Padrão Oficial (12 registros por página)
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(displayedCollaborators.length / pageSize));
  const paginatedCollaborators = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return displayedCollaborators.slice(start, start + pageSize);
  }, [displayedCollaborators, currentPage, pageSize]);

  // Modais
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingColab, setEditingColab] = useState<Collaborator | null>(null);
  const [viewingColab, setViewingColab] = useState<Collaborator | null>(null);
  const [viewingSector, setViewingSector] = useState<{ name: string; members: Collaborator[] } | null>(null);

  // Modal de Senha para Ações Críticas (Editar e Excluir)
  const [senhaModalState, setSenhaModalState] = useState<{
    isOpen: boolean;
    acaoNome: string;
    descricao: string;
    onSuccess: () => void | Promise<void>;
  }>({
    isOpen: false,
    acaoNome: '',
    descricao: '',
    onSuccess: () => {},
  });

  // Modal de Confirmação de Exclusão
  const [deleteConfirmState, setDeleteConfirmState] = useState<{
    isOpen: boolean;
    colab: Collaborator | null;
    overtimeCount: number;
  }>({
    isOpen: false,
    colab: null,
    overtimeCount: 0,
  });

  // Modal de Confirmação de Edição (Resumo de Alterações + Confirmação textual EDITAR)
  const [editConfirmState, setEditConfirmState] = useState<{
    isOpen: boolean;
    diffSummary: Array<{ campo: string; anterior: string; novo: string }>;
    payload: Collaborator | null;
  }>({
    isOpen: false,
    diffSummary: [],
    payload: null
  });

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
    rdvViajante: true,
    rdvFinanceiro: false,
  });

  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Abertura do Modal de Cadastro (Novo) - com foco em primeiro plano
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
      rdvViajante: true,
      rdvFinanceiro: false,
    });
    setIsModalOpen(true);
  };

  // Abrir Edição a partir do painel de detalhes
  const handleOpenEditFromDetails = (colab: Collaborator) => {
    if (!canEdit) {
      notify.warning({ title: 'Acesso Restrito', message: 'Seu perfil possui permissão apenas de visualização.' });
      return;
    }
    setViewingColab(null);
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
      rdvViajante: colab.rdvAccess?.viajante ?? true,
      rdvFinanceiro: colab.rdvAccess?.financeiro ?? false,
    });
    setIsModalOpen(true);
  };

  // Abrir Exclusão a partir do painel de detalhes (com dupla ciência e confirmação EXCLUIR)
  const handleOpenDeleteFromDetails = (colab: Collaborator) => {
    if (!canDelete) {
      notify.warning({ title: 'Acesso Restrito', message: 'Seu perfil não possui permissão para excluir colaboradores.' });
      return;
    }
    setViewingColab(null);
    const linkedCount = (overtimeRecords || []).filter(r => r.colaborador === colab.name).length;
    setDeleteConfirmState({
      isOpen: true,
      colab,
      overtimeCount: linkedCount
    });
  };

  // Confirmar Exclusão Definitiva
  const handleConfirmDelete = async () => {
    if (!deleteConfirmState.colab) return;
    const colab = deleteConfirmState.colab;

    try {
      await firestoreDeleteColab(colab.id);
      notify.info({ 
        title: 'Colaborador Removido', 
        message: `Colaborador "${colab.name}" foi removido com sucesso.` 
      });
      setDeleteConfirmState({ isOpen: false, colab: null, overtimeCount: 0 });
    } catch (err: any) {
      console.error(err);
      notify.error({ title: 'Erro ao excluir', message: err.message || 'Falha ao excluir colaborador.' });
    }
  };

  // Executar Confirmação Final de Edição após digitação textual de EDITAR
  const handleExecuteEditConfirm = async (motivo?: string) => {
    if (!editConfirmState.payload || !editingColab) return;
    setIsSubmitting(true);
    try {
      const updatedPayload = editConfirmState.payload;
      await firestoreUpdateColab(editingColab.id, updatedPayload);

      // Log de Auditoria
      try {
        const auditEntry = {
          tipo: 'EDICAO_COLABORADOR',
          usuario: user?.email || user?.username || 'Usuário',
          dataHora: new Date().toISOString(),
          colaboradorId: editingColab.id,
          colaboradorNome: updatedPayload.name,
          motivo: motivo || 'Edição confirmada com validação textual EDITAR',
          alteracoes: editConfirmState.diffSummary
        };
        console.info('[AUDIT] Edição de Colaborador realizada:', auditEntry);
        if (typeof StorageService !== 'undefined' && (StorageService as any).logAuditAction) {
          (StorageService as any).logAuditAction(auditEntry);
        }
      } catch (_) {}

      notify.success({
        title: 'Cadastro Atualizado',
        message: `Colaborador "${updatedPayload.name}" atualizado com sucesso!`
      });

      // Destacar registro alterado na tabela
      setHighlightedColabId(editingColab.id);
      setTimeout(() => setHighlightedColabId(null), 5000);

      setEditConfirmState({ isOpen: false, diffSummary: [], payload: null });
      setIsModalOpen(false);
      setEditingColab(null);
    } catch (err: any) {
      console.error(err);
      notify.error({ title: 'Erro ao salvar', message: err.message || 'Falha ao atualizar colaborador.' });
    } finally {
      setIsSubmitting(false);
    }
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
        rdvAccess: {
          viajante: formData.rdvViajante,
          financeiro: formData.rdvFinanceiro,
        },
      };

      try {
        StorageService.updateUserRdvAccess(formData.name.trim(), {
          viajante: formData.rdvViajante,
          financeiro: formData.rdvFinanceiro,
        });
      } catch (_) {}

      if (editingColab) {
        // Computar diferenças entre o registro original e o novo
        const diffs: Array<{ campo: string; anterior: string; novo: string }> = [];
        if ((editingColab.name || '').trim() !== payload.name) {
          diffs.push({ campo: 'Nome Completo', anterior: editingColab.name || '(vazio)', novo: payload.name });
        }
        if ((editingColab.role || '').trim() !== payload.role) {
          diffs.push({ campo: 'Cargo / Função', anterior: editingColab.role || '(vazio)', novo: payload.role });
        }
        if ((editingColab.department || '').trim() !== payload.department) {
          diffs.push({ campo: 'Setor / Departamento', anterior: editingColab.department || '(vazio)', novo: payload.department });
        }
        if ((editingColab.matricula || '').trim() !== (payload.matricula || '')) {
          diffs.push({ campo: 'Matrícula', anterior: editingColab.matricula || '(vazio)', novo: payload.matricula || '(vazio)' });
        }
        if ((editingColab.dataAdmissao || '').trim() !== (payload.dataAdmissao || '')) {
          diffs.push({ 
            campo: 'Data de Admissão', 
            anterior: editingColab.dataAdmissao ? editingColab.dataAdmissao.split('-').reverse().join('/') : '(não informada)', 
            novo: payload.dataAdmissao ? payload.dataAdmissao.split('-').reverse().join('/') : '(não informada)' 
          });
        }
        if ((editingColab.status || 'Ativo') !== payload.status) {
          diffs.push({ campo: 'Situação / Status', anterior: editingColab.status || 'Ativo', novo: payload.status });
        }
        if ((editingColab.dataDemissao || '').trim() !== (payload.dataDemissao || '')) {
          diffs.push({ 
            campo: 'Data de Demissão', 
            anterior: editingColab.dataDemissao ? editingColab.dataDemissao.split('-').reverse().join('/') : '(não informada)', 
            novo: payload.dataDemissao ? payload.dataDemissao.split('-').reverse().join('/') : '(não informada)' 
          });
        }
        if ((editingColab.motivoDemissao || '').trim() !== (payload.motivoDemissao || '')) {
          diffs.push({ campo: 'Motivo da Demissão', anterior: editingColab.motivoDemissao || '(vazio)', novo: payload.motivoDemissao || '(vazio)' });
        }
        if ((editingColab.observacoesDemissao || '').trim() !== (payload.observacoesDemissao || '')) {
          diffs.push({ campo: 'Observações da Demissão', anterior: editingColab.observacoesDemissao || '(vazio)', novo: payload.observacoesDemissao || '(vazio)' });
        }
        const prevViajante = editingColab.rdvAccess?.viajante ?? true;
        const prevFinanceiro = editingColab.rdvAccess?.financeiro ?? false;
        if (prevViajante !== formData.rdvViajante) {
          diffs.push({ campo: 'Acesso RDV Viajante', anterior: prevViajante ? 'Sim' : 'Não', novo: formData.rdvViajante ? 'Sim' : 'Não' });
        }
        if (prevFinanceiro !== formData.rdvFinanceiro) {
          diffs.push({ campo: 'Acesso RDV Financeiro', anterior: prevFinanceiro ? 'Sim' : 'Não', novo: formData.rdvFinanceiro ? 'Sim' : 'Não' });
        }

        if (diffs.length === 0) {
          notify.info({ title: 'Sem Alterações', message: 'Nenhuma alteração foi realizada nos dados do colaborador.' });
          setIsModalOpen(false);
          setEditingColab(null);
          return;
        }

        // Exigir confirmação textual EDITAR com resumo de alterações
        setEditConfirmState({
          isOpen: true,
          diffSummary: diffs,
          payload: {
            ...editingColab,
            ...payload,
          }
        });
        return;
      } else {
        const id = `colab-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
        await firestoreAddColab({ ...payload, id }, id);
        notify.success({ title: 'Colaborador Cadastrado', message: `Colaborador "${formData.name.trim()}" cadastrado com sucesso!` });
        setIsModalOpen(false);
        setHighlightedColabId(id);
        setTimeout(() => setHighlightedColabId(null), 5000);
      }

      setIsModalOpen(false);
    } catch (err: any) {
      console.error(err);
      setFormError(err.message || 'Falha ao salvar colaborador.');
    } finally {
      setIsSubmitting(false);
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
    <div className="relative min-h-screen w-full max-w-full overflow-x-hidden">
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
        {/* Breadcrumb Contextual */}
        <nav className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
          <span>Recursos Humanos e Gestão</span>
          <span>/</span>
          <span className="font-semibold text-slate-800 dark:text-slate-200">Colaboradores</span>
        </nav>

        {/* Banner Padrão Homologado */}
        <ModuleBanner
          title="Cadastro"
          subtitle="Quadro funcional centralizado, indicadores, setores, tempo de casa e controle de colaboradores."
          badgeText="GESTÃO DE PESSOAS"
          icon={<Users size={24} />}
          themeColor="indigo"
          backgroundImage="/horas_extras_bg.jpg?v=1"
        />

        {/* Sub-abas Oficiais: Dashboard | Colaboradores */}
        <ModuleTabs
          tabs={[
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'colaboradores', label: 'Colaboradores', icon: Users, badge: collaborators.length },
          ]}
          activeTab={activeSubTab}
          onChange={(tabId) => setActiveSubTab(tabId as 'dashboard' | 'colaboradores')}
          themeColor="indigo"
        />

        {/* ========================================================================= */}
        {/* ABA 1: DASHBOARD */}
        {/* ========================================================================= */}
        {activeSubTab === 'dashboard' && (
          <div className="space-y-6 animate-fade-in">
            {/* 2.1 Indicadores Principais em Tempo Real */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Total Cadastrados */}
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-4">
                <div className="p-3 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                  <Users size={24} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                    Total Cadastrados
                  </p>
                  <p className="text-2xl font-black text-slate-900 dark:text-white">
                    {totalCount}
                  </p>
                </div>
              </div>

              {/* Colaboradores Ativos */}
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-4">
                <div className="p-3 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                  <UserCheck size={24} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                    Colaboradores Ativos
                  </p>
                  <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                    {activeCount}
                  </p>
                </div>
              </div>

              {/* Colaboradores Inativos */}
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-4">
                <div className="p-3 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
                  <UserX size={24} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                    Colaboradores Inativos
                  </p>
                  <p className="text-2xl font-black text-rose-600 dark:text-rose-400">
                    {inactiveCount}
                  </p>
                </div>
              </div>

              {/* Total de Setores Cadastrados */}
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-4">
                <div className="p-3 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                  <Building2 size={24} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                    Setores Ativos
                  </p>
                  <p className="text-2xl font-black text-amber-600 dark:text-amber-400">
                    {sectorsCount}
                  </p>
                </div>
              </div>
            </div>

            {/* 3. Colaboradores por Setor (Cards Dinâmicos) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <Building size={16} className="text-indigo-600 dark:text-indigo-400" />
                    <span>Colaboradores por Setor</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Distribuição dinâmica do quadro funcional por área operacional.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {sectorsSummary.map((sec) => (
                  <div 
                    key={sec.name}
                    className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700/60 transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-black uppercase tracking-wide text-slate-800 dark:text-slate-100 truncate" title={sec.name}>
                          {sec.name}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                          {sec.total} {sec.total === 1 ? 'colab.' : 'colabs.'}
                        </span>
                      </div>

                      <div className="space-y-1 mb-4 text-xs text-slate-600 dark:text-slate-400">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                            Ativos:
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white">{sec.active}</span>
                        </div>
                        {sec.inactive > 0 && (
                          <div className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5 text-rose-500 dark:text-rose-400 font-semibold">
                              <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                              Inativos:
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white">{sec.inactive}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setViewingSector({ name: sec.name, members: sec.members })}
                      className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-indigo-50 dark:bg-slate-800 dark:hover:bg-indigo-950/50 text-slate-700 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Eye size={14} />
                      <span>Ver Detalhes</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 2.2 Ranking de Colaboradores com Mais Tempo de Empresa */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-950/30">
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <Award size={18} className="text-amber-500" />
                    <span>Colaboradores com Mais Tempo de Empresa</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ordenação padrão: Mais antigo → Mais recente. O tempo de inativos é congelado na data da demissão.
                  </p>
                </div>

                {/* Filtro do Ranking: Ativos (padrão) | Inativos | Todos */}
                <div className="flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => { setRankingStatusFilter('Ativo'); setRankingPage(1); }}
                    className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                      rankingStatusFilter === 'Ativo'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <CheckCircle2 size={13} />
                    <span>Ativos ({activeCount})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setRankingStatusFilter('Inativo'); setRankingPage(1); }}
                    className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                      rankingStatusFilter === 'Inativo'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <XCircle size={13} />
                    <span>Inativos ({inactiveCount})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setRankingStatusFilter('Todos'); setRankingPage(1); }}
                    className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                      rankingStatusFilter === 'Todos'
                        ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Todos ({totalCount})
                  </button>
                </div>
              </div>

              {/* Tabela do Ranking com Divisórias Completas e Rolagem Isolada */}
              <div className="overflow-x-auto max-h-[500px] overflow-y-auto w-full max-w-full">
                <table className="w-full text-left border-collapse border-b border-slate-200 dark:border-slate-800 min-w-[700px]">
                  <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-950 text-[11px] font-black uppercase text-slate-600 dark:text-slate-300 tracking-wider">
                    <tr className="border-b border-slate-200 dark:border-slate-800 divide-x divide-slate-200 dark:divide-slate-800">
                      <th className="py-3 px-3 text-center w-14">#</th>
                      <th className="py-3 px-4">Colaborador</th>
                      <th className="py-3 px-4">Setor / Departamento</th>
                      <th className="py-3 px-4 text-center">Data Admissão</th>
                      <th className="py-3 px-4 text-center">Tempo de Empresa</th>
                      <th className="py-3 px-4 text-center">Situação</th>
                      <th className="py-3 px-4 text-center w-24">Detalhes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                    {paginatedTenureRanking.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-slate-400">
                          Nenhum colaborador encontrado para este filtro de ranking.
                        </td>
                      </tr>
                    ) : (
                      paginatedTenureRanking.map((colab, idx) => {
                        const globalIdx = (rankingPage - 1) * RANKING_PAGE_SIZE + idx;
                        return (
                          <tr 
                            key={colab.id}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors divide-x divide-slate-200 dark:divide-slate-800"
                          >
                            {/* Posição */}
                            <td className="py-2.5 px-3 text-center font-black">
                              {globalIdx === 0 && <span className="inline-block px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 text-[10px]">🥇 1º</span>}
                              {globalIdx === 1 && <span className="inline-block px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px]">🥈 2º</span>}
                              {globalIdx === 2 && <span className="inline-block px-1.5 py-0.5 rounded bg-amber-700/10 text-amber-800 dark:text-amber-400 text-[10px]">🥉 3º</span>}
                              {globalIdx > 2 && <span className="text-slate-400 font-mono">{globalIdx + 1}º</span>}
                            </td>

                            {/* Nome */}
                            <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-white">
                              <div className="flex items-center gap-2">
                                <span>{colab.name}</span>
                                {colab.matricula && (
                                  <span className="text-[10px] text-slate-400 font-mono">
                                    ({colab.matricula})
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Setor */}
                            <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">
                              {colab.department || 'Sem Setor'}
                            </td>

                            {/* Data Admissão */}
                            <td className="py-2.5 px-4 text-center font-mono text-slate-700 dark:text-slate-300">
                              {colab.dataAdmissao ? colab.dataAdmissao.split('-').reverse().join('/') : '—'}
                            </td>

                            {/* Tempo de Empresa */}
                            <td className="py-2.5 px-4 text-center font-bold text-indigo-600 dark:text-indigo-400">
                              {colab.tenureFormatted}
                              {!colab.isAtivo && (
                                <span className="block text-[10px] text-slate-400 font-normal">
                                  (congelado na demissão)
                                </span>
                              )}
                            </td>

                            {/* Situação */}
                            <td className="py-2.5 px-4 text-center">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                colab.isAtivo
                                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                              }`}>
                                {colab.isAtivo ? 'Ativo' : 'Inativo'}
                              </span>
                            </td>

                            {/* Ação Ver Cadastro */}
                            <td className="py-2.5 px-4 text-center">
                              <button
                                type="button"
                                onClick={() => setViewingColab(colab)}
                                className="p-1 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:hover:bg-slate-800 transition cursor-pointer"
                                title="Visualizar Detalhes do Colaborador"
                              >
                                <Eye size={15} />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Rodapé Oficial de Paginação do Ranking (12 por página) */}
              <div className="px-4 py-3 bg-slate-50 dark:bg-slate-950/40 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-3">
                <span>
                  Mostrando {tenureRanking.length === 0 ? 0 : (rankingPage - 1) * RANKING_PAGE_SIZE + 1}–{Math.min(rankingPage * RANKING_PAGE_SIZE, tenureRanking.length)} de {tenureRanking.length} registros
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRankingPage(1)}
                    disabled={rankingPage === 1}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition text-xs font-semibold cursor-pointer"
                  >
                    Primeira
                  </button>
                  <button
                    type="button"
                    onClick={() => setRankingPage(prev => Math.max(1, prev - 1))}
                    disabled={rankingPage === 1}
                    className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
                    title="Página Anterior"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span className="px-2.5 py-1 text-xs font-bold text-slate-800 dark:text-slate-200">
                    Página {rankingPage} de {rankingTotalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRankingPage(prev => Math.min(rankingTotalPages, prev + 1))}
                    disabled={rankingPage === rankingTotalPages}
                    className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
                    title="Próxima Página"
                  >
                    <ChevronRight size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRankingPage(rankingTotalPages)}
                    disabled={rankingPage === rankingTotalPages}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition text-xs font-semibold cursor-pointer"
                  >
                    Última
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* ABA 2: COLABORADORES (TABELA PADRONIZADA COM GRADE E CABEÇALHO FIXO) */}
        {/* ========================================================================= */}
        {activeSubTab === 'colaboradores' && (
          <div className="space-y-4 animate-fade-in">
            {/* Barra de Controle: Filtro Situação + Busca + Botão Cadastro de Colaborador */}
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex flex-1 flex-col sm:flex-row items-center gap-3 w-full">
                {/* Busca Textual */}
                <div className="relative w-full sm:w-80">
                  <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
                  <input
                    type="text"
                    placeholder="Buscar por nome, cargo, matrícula..."
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* Filtro por Situação (Todos | Ativos | Inativos) */}
                <div className="flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter('TODOS');
                      setCurrentPage(1);
                    }}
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
                    onClick={() => {
                      setStatusFilter('Ativo');
                      setCurrentPage(1);
                    }}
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
                    onClick={() => {
                      setStatusFilter('Inativo');
                      setCurrentPage(1);
                    }}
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

              {/* Botão Contextual de Criação Oficial (+) */}
              <ContextualCreateButton
                label="Novo Colaborador"
                onClick={handleOpenAdd}
                themeColor="indigo"
              />
            </div>

            {/* Tabela Padronizada com Grade Completa e Largura Estável */}
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden capri-table-container">
              <div className="overflow-x-auto max-h-[560px] overflow-y-auto capri-table-scroll w-full max-w-full">
                <table className="w-full text-center border-collapse table-fixed min-w-[980px]">
                  <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-950 text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 tracking-wider shadow-xs">
                    <tr className="border-b border-slate-200 dark:border-slate-800 divide-x divide-slate-200 dark:divide-slate-800">
                      {/* Coluna Colaborador */}
                      <th 
                        className="py-3 px-4 w-[24%] cursor-pointer hover:bg-slate-200/70 dark:hover:bg-slate-800 transition select-none text-center"
                        onClick={toggleSortDirection}
                        title="Alternar ordem alfabética"
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          <span>Colaborador</span>
                          <div className="flex items-center gap-0.5">
                            <ArrowUp size={14} className={sortDirection === 'asc' ? 'text-indigo-600 dark:text-indigo-400 stroke-[3]' : 'text-slate-300 dark:text-slate-600'} />
                            <ArrowDown size={14} className={sortDirection === 'desc' ? 'text-indigo-600 dark:text-indigo-400 stroke-[3]' : 'text-slate-300 dark:text-slate-600'} />
                          </div>
                        </div>
                      </th>
                      <th className="py-3 px-4 text-center w-[15%]">Cargo / Função</th>
                      <th className="py-3 px-4 text-center w-[15%]">Setor / Dep.</th>
                      <th className="py-3 px-3 text-center w-[11%]">Admissão</th>
                      <th className="py-3 px-3 text-center w-[11%]">Demissão</th>
                      <th className="py-3 px-3 text-center w-[13%]">Tempo Empresa</th>
                      <th className="py-3 px-3 text-center w-[9%]">Situação</th>
                      <th className="py-3 px-3 text-center w-[13%]">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                    {displayedCollaborators.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-slate-400">
                          <Users size={36} className="mx-auto mb-2 opacity-40 text-indigo-400" />
                          <p className="font-semibold text-slate-600 dark:text-slate-300">
                            Nenhum colaborador encontrado com os filtros atuais.
                          </p>
                          <p className="text-xs text-slate-400 mt-1">
                            {searchTerm ? 'Tente ajustar os termos de busca.' : 'Utilize o botão de cadastro acima para registrar.'}
                          </p>
                        </td>
                      </tr>
                    ) : (
                      paginatedCollaborators.map((c) => {
                        const isAtivo = (c.status || 'Ativo') === 'Ativo';
                        const isHighlighted = highlightedColabId === c.id;
                        const tenure = calculateTenureDetails(
                          c.dataAdmissao,
                          !isAtivo ? c.dataDemissao : undefined
                        );

                        return (
                          <tr
                            key={c.id}
                            className={`transition-colors divide-x divide-slate-200 dark:divide-slate-800 ${
                              isHighlighted 
                                ? 'bg-amber-100/80 dark:bg-amber-950/60 ring-2 ring-indigo-500 ring-inset' 
                                : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            {/* Colaborador */}
                            <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-white text-center">
                              <div className="flex items-center justify-center gap-2.5 max-w-full mx-auto">
                                <div className={`w-7 h-7 rounded-full flex items-center justify-center font-black text-xs shrink-0 ${
                                  isAtivo
                                    ? 'bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300'
                                    : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                                }`}>
                                  {c.name.charAt(0).toUpperCase()}
                                </div>
                                <div className="truncate text-center">
                                  <button
                                    type="button"
                                    onClick={() => setViewingColab(c)}
                                    className="font-bold hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer truncate block mx-auto text-center"
                                    title="Visualizar detalhes do colaborador"
                                  >
                                    {c.name}
                                  </button>
                                  {c.matricula && (
                                    <span className="text-[10px] text-slate-400 font-mono block text-center">
                                      Matrícula: {c.matricula}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>

                            {/* Cargo / Função */}
                            <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300 text-center truncate" title={c.role}>
                              <div className="flex items-center justify-center gap-1.5 truncate">
                                <Briefcase size={13} className="text-slate-400 shrink-0" />
                                <span className="truncate">{c.role}</span>
                              </div>
                            </td>

                            {/* Setor */}
                            <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400 text-center truncate" title={c.department || 'Sem Setor'}>
                              <div className="flex items-center justify-center gap-1.5 truncate">
                                <Building size={13} className="text-slate-400 shrink-0" />
                                <span className="truncate">{c.department || 'Sem Setor'}</span>
                              </div>
                            </td>

                            {/* Data Admissão */}
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 text-center font-mono">
                              {c.dataAdmissao ? c.dataAdmissao.split('-').reverse().join('/') : '—'}
                            </td>

                            {/* Data Demissão */}
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 text-center font-mono">
                              {c.dataDemissao ? (
                                <span className="font-bold text-rose-600 dark:text-rose-400" title={c.motivoDemissao || undefined}>
                                  {c.dataDemissao.split('-').reverse().join('/')}
                                </span>
                              ) : (
                                <span className="text-slate-300 dark:text-slate-600">—</span>
                              )}
                            </td>

                            {/* Tempo de Permanência / Empresa */}
                            <td className="py-2.5 px-3 text-center font-medium">
                              <span className="text-[11px] text-slate-800 dark:text-slate-200">
                                {tenure.formatted}
                              </span>
                            </td>

                            {/* Situação */}
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  isAtivo
                                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                }`}
                              >
                                {isAtivo ? 'Ativo' : 'Inativo'}
                              </span>
                            </td>

                            {/* Ação Principal Única: Ver detalhes */}
                            <td className="py-2.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => setViewingColab(c)}
                                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 transition cursor-pointer"
                                title="Ver detalhes do colaborador"
                              >
                                <Eye size={15} />
                                <span>Ver detalhes</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Rodapé Oficial de Paginação */}
              <div className="px-4 py-3 bg-slate-50 dark:bg-slate-950/40 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-3">
                <span>
                  Mostrando {displayedCollaborators.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, displayedCollaborators.length)} de {displayedCollaborators.length} registros
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentPage(1)}
                    disabled={currentPage === 1}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition text-xs font-semibold cursor-pointer"
                  >
                    Primeira
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition text-xs font-semibold cursor-pointer"
                  >
                    Anterior
                  </button>
                  <span className="px-3 py-1 font-semibold text-slate-800 dark:text-slate-200 text-xs">
                    Página {currentPage} de {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition text-xs font-semibold cursor-pointer"
                  >
                    Próxima
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={currentPage === totalPages}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition text-xs font-semibold cursor-pointer"
                  >
                    Última
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* MODAL 1: FORMULÁRIO DE CADASTRO / EDIÇÃO (TELA CHEIA NO MOBILE) */}
        {/* ========================================================================= */}
        {isModalOpen && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-0 sm:p-4 bg-slate-950/75 backdrop-blur-xs animate-fade-in">
            <div className="w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-lg sm:rounded-2xl rounded-none bg-white dark:bg-slate-900 border-0 sm:border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col text-slate-900 dark:text-white animate-scale-up">
              {/* Modal Header */}
              <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/80 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                    <Users size={20} />
                  </div>
                  <div>
                    <h3 className="text-base font-black uppercase tracking-wide">
                      {editingColab ? 'Editar Colaborador' : 'Cadastro de Colaborador'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Preencha os dados funcionais e de situação do colaborador.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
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
                    autoFocus
                    placeholder="Ex: Carlos Eduardo de Oliveira"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* Cargo e Setor */}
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
                      Setor / Departamento
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Recebimento, Rebenefício, Expedição..."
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
                  <div className="p-4 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 space-y-3.5 animate-fade-in">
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

                    {/* Motivo da Demissão */}
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">
                        Motivo da Demissão *
                      </label>
                      <select
                        value={formData.motivoDemissao}
                        onChange={(e) => setFormData({ ...formData, motivoDemissao: e.target.value })}
                        className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500 mb-2 cursor-pointer"
                      >
                        <option value="">Selecione um motivo comum...</option>
                        {COMMON_DEMISSAO_MOTIVOS.map(m => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="Ou digite outro motivo detalhado..."
                        value={formData.motivoDemissao}
                        onChange={(e) => setFormData({ ...formData, motivoDemissao: e.target.value })}
                        className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>

                    {/* Observações */}
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">
                        Observações de Desligamento (Opcional)
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Anotações internas sobre a rescisão ou histórico..."
                        value={formData.observacoesDemissao}
                        onChange={(e) => setFormData({ ...formData, observacoesDemissao: e.target.value })}
                        className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-rose-500 resize-none"
                      />
                    </div>
                  </div>
                )}

                {/* ========================================================================= */}
                {/* SEÇÃO: ACESSOS AO RDV (RELATÓRIO DE DESPESAS DE VIAGEM) */}
                {/* ========================================================================= */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
                        <Receipt size={16} />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold uppercase text-slate-800 dark:text-slate-200">
                          Acessos ao RDV
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Perfis de acesso no módulo de Relatório de Despesas de Viagem.
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700">
                      {formData.rdvViajante && formData.rdvFinanceiro
                        ? 'Viajante e Financeiro'
                        : formData.rdvViajante
                        ? 'Viajante'
                        : formData.rdvFinanceiro
                        ? 'Financeiro'
                        : 'Nenhum'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {/* Opção 1: Viajante */}
                    <label
                      className={`p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 select-none ${
                        formData.rdvViajante
                          ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800/80 text-slate-900 dark:text-white ring-1 ring-rose-400/30'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={formData.rdvViajante}
                        onChange={(e) => setFormData({ ...formData, rdvViajante: e.target.checked })}
                        className="sr-only"
                      />
                      <div
                        className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border mt-0.5 transition-colors ${
                          formData.rdvViajante
                            ? 'bg-rose-600 border-rose-600 text-white shadow-xs'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                        }`}
                      >
                        {formData.rdvViajante && <Check size={11} strokeWidth={3} />}
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5 text-xs font-black uppercase text-rose-700 dark:text-rose-300">
                          <Plane size={13} />
                          <span>Viajante</span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          Acessa as viagens às quais está associado e gerencia seus próprios RDVs e despesas.
                        </p>
                      </div>
                    </label>

                    {/* Opção 2: Financeiro */}
                    <label
                      className={`p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 select-none ${
                        formData.rdvFinanceiro
                          ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800/80 text-slate-900 dark:text-white ring-1 ring-emerald-400/30'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={formData.rdvFinanceiro}
                        onChange={(e) => setFormData({ ...formData, rdvFinanceiro: e.target.checked })}
                        className="sr-only"
                      />
                      <div
                        className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border mt-0.5 transition-colors ${
                          formData.rdvFinanceiro
                            ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                        }`}
                      >
                        {formData.rdvFinanceiro && <Check size={11} strokeWidth={3} />}
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5 text-xs font-black uppercase text-emerald-700 dark:text-emerald-300">
                          <Receipt size={13} />
                          <span>Financeiro</span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          Consulta, confere e audita os RDVs e as despesas autorizadas para sua função.
                        </p>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Preview de Tempo de Empresa / Permanência */}
                <div className="p-3.5 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/40 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock size={16} className="text-indigo-600 dark:text-indigo-400" />
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {formData.status === 'Inativo' ? 'Tempo Total de Permanência:' : 'Tempo de Empresa (Até Hoje):'}
                    </span>
                  </div>
                  <span className="text-xs font-black text-indigo-700 dark:text-indigo-300 font-mono">
                    {previewTenure.isValid ? previewTenure.formatted : 'Aguardando admissão...'}
                  </span>
                </div>

                {/* Botões do Rodapé */}
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-600/20 transition cursor-pointer disabled:opacity-50"
                  >
                    {isSubmitting ? 'Salvando...' : editingColab ? 'Atualizar Colaborador' : 'Cadastrar Colaborador'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* MODAL 2: DETALHES DO COLABORADOR (AÇÕES PERMITIDAS DENTRO DO MODAL) */}
        {/* ========================================================================= */}
        {viewingColab && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-0 sm:p-4 bg-slate-950/75 backdrop-blur-xs animate-fade-in">
            <div className="w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-md sm:rounded-2xl rounded-none bg-white dark:bg-slate-900 border-0 sm:border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden p-5 sm:p-6 text-slate-900 dark:text-white animate-scale-up flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-sm ${
                      (viewingColab.status || 'Ativo') === 'Ativo'
                        ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400'
                        : 'bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400'
                    }`}>
                      {viewingColab.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                        {viewingColab.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {viewingColab.role}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewingColab(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="space-y-2.5 text-xs mt-4">
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/60">
                    <span className="text-slate-500 dark:text-slate-400">Setor / Departamento:</span>
                    <span className="font-bold">{viewingColab.department || 'Sem Setor'}</span>
                  </div>
                  {viewingColab.matricula && (
                    <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/60">
                      <span className="text-slate-500 dark:text-slate-400">Matrícula:</span>
                      <span className="font-mono font-bold">{viewingColab.matricula}</span>
                    </div>
                  )}
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/60">
                    <span className="text-slate-500 dark:text-slate-400">Data de Admissão:</span>
                    <span className="font-mono font-bold">
                      {viewingColab.dataAdmissao ? viewingColab.dataAdmissao.split('-').reverse().join('/') : 'Não informada'}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/60">
                    <span className="text-slate-500 dark:text-slate-400">Situação:</span>
                    <span className={`font-bold ${
                      (viewingColab.status || 'Ativo') === 'Ativo'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}>
                      {(viewingColab.status || 'Ativo') === 'Ativo' ? 'Ativo' : 'Inativo (Desligado)'}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/60">
                    <span className="text-slate-500 dark:text-slate-400">Tempo de Permanência:</span>
                    <span className="font-bold text-indigo-600 dark:text-indigo-400">
                      {calculateTenureDetails(
                        viewingColab.dataAdmissao,
                        viewingColab.status === 'Inativo' ? viewingColab.dataDemissao : undefined
                      ).formatted}
                    </span>
                  </div>

                  {viewingColab.status === 'Inativo' && (
                    <div className="mt-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-rose-700 dark:text-rose-300 font-semibold">Data da Demissão:</span>
                        <span className="font-mono font-bold text-rose-800 dark:text-rose-200">
                          {viewingColab.dataDemissao ? viewingColab.dataDemissao.split('-').reverse().join('/') : '—'}
                        </span>
                      </div>
                      {viewingColab.motivoDemissao && (
                        <div className="flex justify-between">
                          <span className="text-rose-700 dark:text-rose-300 font-semibold">Motivo:</span>
                          <span className="font-bold text-rose-800 dark:text-rose-200">{viewingColab.motivoDemissao}</span>
                        </div>
                      )}
                      {viewingColab.observacoesDemissao && (
                        <div className="pt-1 text-[11px] text-slate-600 dark:text-slate-300 border-t border-rose-200/60 dark:border-rose-900/40">
                          {viewingColab.observacoesDemissao}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Ações Permitidas dentro do Painel de Detalhes */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-4 mt-4 border-t border-slate-200 dark:border-slate-800">
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => handleOpenDeleteFromDetails(viewingColab)}
                    className="px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold transition cursor-pointer flex items-center gap-1.5 border border-rose-200 dark:border-rose-900/50"
                    title="Excluir Colaborador"
                  >
                    <Trash2 size={14} />
                    <span>Excluir</span>
                  </button>
                )}
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => handleOpenEditFromDetails(viewingColab)}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-xs"
                    title="Editar Cadastro do Colaborador"
                  >
                    <Edit3 size={14} />
                    <span>Editar Cadastro</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewingColab(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* MODAL 3: DETALHES DO SETOR (LISTA DE COLABORADORES DO SETOR) */}
        {/* ========================================================================= */}
        {viewingSector && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-0 sm:p-4 bg-slate-950/75 backdrop-blur-xs animate-fade-in">
            <div className="w-full h-full sm:h-auto sm:max-h-[85vh] sm:max-w-xl sm:rounded-2xl rounded-none bg-white dark:bg-slate-900 border-0 sm:border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col text-slate-900 dark:text-white animate-scale-up">
              <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/80">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                    <Building size={20} />
                  </div>
                  <div>
                    <h3 className="text-base font-black uppercase tracking-wide">
                      Setor: {viewingSector.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {viewingSector.members.length} {viewingSector.members.length === 1 ? 'colaborador vinculado' : 'colaboradores vinculados'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingSector(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="p-4 overflow-y-auto space-y-2 flex-1">
                {viewingSector.members.map((m) => {
                  const isAtivo = (m.status || 'Ativo') === 'Ativo';
                  const tenure = calculateTenureDetails(
                    m.dataAdmissao,
                    !isAtivo ? m.dataDemissao : undefined
                  );

                  return (
                    <div 
                      key={m.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 flex items-center justify-between gap-3 hover:bg-slate-100/60 dark:hover:bg-slate-800/40 transition"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${
                          isAtivo
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                        }`}>
                          {m.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                            {m.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {m.role} • {tenure.formatted}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isAtivo
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                        }`}>
                          {isAtivo ? 'Ativo' : 'Inativo'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setViewingSector(null);
                            setViewingColab(m);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-white dark:hover:bg-slate-800 transition cursor-pointer"
                          title="Ver Cadastro Individual"
                        >
                          <Eye size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex justify-end bg-slate-50/50 dark:bg-slate-950/30">
                <button
                  type="button"
                  onClick={() => setViewingSector(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 transition cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* MODAL 4: CONFIRMAÇÃO DE EXCLUSÃO (DUPLA CIÊNCIA E DIGITAÇÃO OBRIGATÓRIA) */}
        {/* ========================================================================= */}
        {deleteConfirmState.isOpen && deleteConfirmState.colab && (
          <ConfirmDeleteModal
            isOpen={deleteConfirmState.isOpen && !!deleteConfirmState.colab}
            onClose={() => setDeleteConfirmState({ isOpen: false, colab: null, overtimeCount: 0 })}
            onConfirm={handleConfirmDelete}
            title="Excluir Colaborador"
            itemDescription={`Colaborador: ${deleteConfirmState.colab.name} (${deleteConfirmState.colab.role || 'Sem cargo'})`}
            impactWarning={
              deleteConfirmState.overtimeCount > 0
                ? `ATENÇÃO: Este colaborador possui ${deleteConfirmState.overtimeCount} lançamento(s) de horas extras vinculados. Recomenda-se inativar o colaborador em vez de excluí-lo para preservar a integridade do histórico operacional.`
                : 'Esta ação removerá o colaborador do quadro funcional central permanentemente.'
            }
          />
        )}

        {/* ========================================================================= */}
        {/* MODAL 5: CONFIRMAÇÃO DE EDIÇÃO (RESUMO DE ALTERAÇÕES E DIGITAÇÃO EDITAR) */}
        {/* ========================================================================= */}
        {editConfirmState.isOpen && editConfirmState.payload && (
          <ConfirmEditModal
            isOpen={editConfirmState.isOpen && !!editConfirmState.payload}
            onClose={() => setEditConfirmState({ isOpen: false, diffSummary: [], payload: null })}
            onConfirm={handleExecuteEditConfirm}
            title="Confirmar Edição do Colaborador"
            itemDescription={`Colaborador: ${editConfirmState.payload.name} (${editConfirmState.payload.role || 'Sem cargo'})`}
            changesSummary={editConfirmState.diffSummary}
            isLoading={isSubmitting}
          />
        )}

        {/* ========================================================================= */}
        {/* MODAL 6: MODAL DE SENHA DE AUTORIZAÇÃO (QUANDO EXIGIDO) */}
        {/* ========================================================================= */}
        <CadastroSenhaModal
          isOpen={senhaModalState.isOpen}
          onClose={() => setSenhaModalState(prev => ({ ...prev, isOpen: false }))}
          onSuccess={senhaModalState.onSuccess}
          acaoNome={senhaModalState.acaoNome}
          descricao={senhaModalState.descricao}
        />
      </ModuleContainer>
    </div>
  );
};

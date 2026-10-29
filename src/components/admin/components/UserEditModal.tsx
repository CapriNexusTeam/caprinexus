import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Save,
  UserPlus,
  Shield,
  ShieldCheck,
  Lock,
  CheckSquare,
  Square,
  Check,
  Layers,
  KeyRound,
  Wrench,
  UserCheck,
  Truck,
  Scale,
  Warehouse,
  FlaskConical,
  FileSpreadsheet,
  ClipboardCheck,
  Sparkles,
  Receipt,
  Search,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  Info,
  ArrowRight,
  Boxes,
  Briefcase
} from 'lucide-react';
import { Card, Spinner } from '../../ui';
import { AppUser, UserRole, UserPermissions, PermissionAction } from '../../../types';
import { Collaborator } from '../../horasExtras/types';
import {
  SYSTEM_MODULES,
  ROLE_DEFAULT_PERMISSIONS,
  ROLE_DISPLAY_NAMES,
  ModuleCategory
} from '../../../rbac';
import {
  normalizeUserPermissions,
  normalizeModuleActions,
  formatBrDate
} from '../../../utils/permissionNormalizer';
import { useFirestoreCollection } from '../../../hooks/useFirestoreCollection';

export interface ChecklistDefinition {
  id: string;
  sectorRole: UserRole;
  label: string;
  sectorName: string;
  description: string;
  icon: React.FC<{ size?: number; className?: string }>;
  borderActive: string;
  bgActive: string;
  textActive: string;
  badgeActive: string;
}

export const CHECKLIST_DEFINITIONS: ChecklistDefinition[] = [
  {
    id: 'patio_checklist_portaria',
    sectorRole: 'portaria',
    label: 'Checklist Portaria',
    sectorName: 'Portaria e Acesso',
    description: 'Inspeção de entrada/saída, integridade externa, lacres e documentação básica do motorista',
    icon: Truck,
    borderActive: 'border-amber-500/50',
    bgActive: 'bg-amber-500/10',
    textActive: 'text-amber-300',
    badgeActive: 'bg-amber-500/20 text-amber-300 border-amber-500/30'
  },
  {
    id: 'patio_checklist_balanca',
    sectorRole: 'balanca',
    label: 'Checklist Balança',
    sectorName: 'Balança e Pesagem',
    description: 'Pesagem inicial/final, conformidade das bicas, conferência de tara e liberação de pesagem',
    icon: Scale,
    borderActive: 'border-blue-500/50',
    bgActive: 'bg-blue-500/10',
    textActive: 'text-blue-300',
    badgeActive: 'bg-blue-500/20 text-blue-300 border-blue-500/30'
  },
  {
    id: 'patio_checklist_armazem',
    sectorRole: 'armazem',
    label: 'Checklist Armazém',
    sectorName: 'Armazém e Docas',
    description: 'Inspeção interna do caminhão/contêiner, forração, pragas, doca e carregamento',
    icon: Warehouse,
    borderActive: 'border-emerald-500/50',
    bgActive: 'bg-emerald-500/10',
    textActive: 'text-emerald-300',
    badgeActive: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
  },
  {
    id: 'patio_checklist_qualidade',
    sectorRole: 'qualidade',
    label: 'Checklist Qualidade',
    sectorName: 'Qualidade e Qualilab',
    description: 'Classificação preliminar, amostragem de café, umidade e conformidade sensorial',
    icon: FlaskConical,
    borderActive: 'border-purple-500/50',
    bgActive: 'bg-purple-500/10',
    textActive: 'text-purple-300',
    badgeActive: 'bg-purple-500/20 text-purple-300 border-purple-500/30'
  },
  {
    id: 'patio_checklist_logistica',
    sectorRole: 'logistica',
    label: 'Checklist Logística',
    sectorName: 'Logística e Expedição',
    description: 'Conferência final de liberação do embarcador, lacres finais, romaneio e faturamento',
    icon: FileSpreadsheet,
    borderActive: 'border-cyan-500/50',
    bgActive: 'bg-cyan-500/10',
    textActive: 'text-cyan-300',
    badgeActive: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
  }
];

const CHECKLIST_MODULE_IDS = new Set(CHECKLIST_DEFINITIONS.map(c => c.id));

export interface UserEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AppUser | null;
  allUsers?: AppUser[];
  existingCargos?: string[];
  onSave: (userData: any) => Promise<void>;
}

// 6 Categorias Oficiais Alinhadas à Barra Lateral
const NAVIGATION_CATEGORIES: { id: string; label: string }[] = [
  { id: 'TODOS', label: 'Todos os Módulos' },
  { id: 'Gestão', label: 'Gestão' },
  { id: 'Operações Armazém', label: 'Operações Armazém' },
  { id: 'Operações Classificação', label: 'Operações Classificação' },
  { id: 'Operações Balança', label: 'Operações Balança' },
  { id: 'Operações Manutenção', label: 'Operações Manutenção' },
  { id: 'Administração', label: 'Administração' }
];

interface SupportedAction {
  id: PermissionAction;
  label: string;
  description: string;
}

const getSupportedActionsForModule = (modId: string, defaultActions: PermissionAction[]): SupportedAction[] => {
  if (modId === 'horas_extras') {
    return [
      { id: 'view', label: 'Visualizar', description: 'Consultar espelhos e apontamentos de horas' },
      { id: 'validate', label: 'Validar Horas Extras (RH)', description: 'Aprovar ou rejeitar justificativas de horas' }
    ];
  }
  if (modId === 'rdv') {
    return [
      { id: 'view', label: 'Visualizar e Registrar', description: 'Visualizar e lançar relatórios de viagem próprios' },
      { id: 'validate', label: 'Aprovar e Marcar Pago (Controladoria)', description: 'Aprovar despesas e confirmar pagamentos financeiros' }
    ];
  }

  const actions = defaultActions && defaultActions.length > 0 ? defaultActions : ['view' as PermissionAction];
  return actions.map(act => {
    switch (act) {
      case 'view':
        return { id: 'view', label: 'Visualizar', description: 'Acesso de leitura ao módulo' };
      case 'create':
        return { id: 'create', label: 'Cadastrar', description: 'Criar novos lançamentos' };
      case 'edit':
        return { id: 'edit', label: 'Editar', description: 'Alterar registros cadastrados' };
      case 'delete':
        return { id: 'delete', label: 'Excluir', description: 'Remover registros cadastrados' };
      case 'validate':
        return { id: 'validate', label: 'Validar', description: 'Aprovação formal no fluxo operacional' };
      default:
        return { id: act, label: act, description: 'Ação operacional' };
    }
  });
};

export const UserEditModal: React.FC<UserEditModalProps> = ({
  isOpen,
  onClose,
  user,
  allUsers = [],
  onSave,
}) => {
  // Base de colaboradores do Firestore para vínculo cadastral
  const { data: firestoreCollaborators } = useFirestoreCollection<Collaborator>('horas_extras_colaboradores', {
    orderByField: 'name',
    orderDirection: 'asc'
  });
  const collaborators = useMemo(() => firestoreCollaborators || [], [firestoreCollaborators]);

  // Estados dos Dados Cadastrais
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [selectedColabId, setSelectedColabId] = useState<string>('');
  const [department, setDepartment] = useState('');
  const [cargo, setCargo] = useState('');
  const [status, setStatus] = useState<'Ativo' | 'Inativo'>('Ativo');
  const [role, setRole] = useState<UserRole>('requester');
  const [password, setPassword] = useState('');
  const [isForceReset, setIsForceReset] = useState(false);

  // Estados da Matriz de Permissões
  const [permissions, setPermissions] = useState<UserPermissions>({});
  const [initialPermissions, setInitialPermissions] = useState<UserPermissions>({});

  // Navegação e Filtros na Matriz
  const [activeCategoryTab, setActiveCategoryTab] = useState<string>('TODOS');
  const [searchModuleQuery, setSearchModuleQuery] = useState('');
  const [selectedTemplateUserId, setSelectedTemplateUserId] = useState<string>('');
  const [templateNotice, setTemplateNotice] = useState<string | null>(null);

  // Modal de Confirmação com Resumo de Alterações
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Inicialização determinística de permissões padrão por perfil
  const getInitialPermissionsForRole = (r: UserRole): UserPermissions => {
    const defaults: UserPermissions = {};
    const allowedModules = ROLE_DEFAULT_PERMISSIONS[r] || [];
    allowedModules.forEach((mod) => {
      const actions: PermissionAction[] = ['view'];
      if (mod === 'horas_extras' && (r === 'admin' || r === 'qualidade')) {
        actions.push('validate');
      }
      if (mod === 'rdv' && (r === 'control' || r === 'admin')) {
        actions.push('validate');
      }
      defaults[mod] = actions;
    });

    // Checklists setoriais padrão da função
    CHECKLIST_DEFINITIONS.forEach(c => delete defaults[c.id]);
    if (r === 'admin') {
      CHECKLIST_DEFINITIONS.forEach(c => { defaults[c.id] = ['view']; });
    } else {
      const match = CHECKLIST_DEFINITIONS.find(c => c.sectorRole === r);
      if (match) {
        defaults[match.id] = ['view'];
      }
    }

    return defaults;
  };

  useEffect(() => {
    if (isOpen) {
      if (user) {
        setFullName(user.name || user.displayName || user.username || '');
        setUsername(user.username || '');
        setEmail(user.email || '');
        setSelectedColabId(user.collaboratorId || '');
        setDepartment(user.department || '');
        setCargo(user.cargo || user.specialty || '');
        setStatus(user.status || 'Ativo');
        setRole(user.role || 'requester');
        setPassword('');
        setIsForceReset(Boolean(user.forcePasswordChange));

        // Normalização resiliente para evitar erro TypeError: t.includes is not a function
        let initialPerms: UserPermissions = {};
        if (user.permissions && Object.keys(user.permissions).length > 0) {
          initialPerms = normalizeUserPermissions(user.permissions);
        } else {
          initialPerms = getInitialPermissionsForRole(user.role || 'requester');
        }

        // Garante que checklist da função esteja preenchido se não houver checklist explícito
        const hasExplicitChecklists = CHECKLIST_DEFINITIONS.some(c => (initialPerms[c.id] || []).length > 0);
        if (!hasExplicitChecklists && user.role) {
          if (user.role === 'admin') {
            CHECKLIST_DEFINITIONS.forEach(c => { initialPerms[c.id] = ['view']; });
          } else {
            const match = CHECKLIST_DEFINITIONS.find(c => c.sectorRole === user.role);
            if (match) {
              initialPerms[match.id] = ['view'];
            }
          }
        }

        setPermissions(initialPerms);
        setInitialPermissions(JSON.parse(JSON.stringify(initialPerms)));
      } else {
        setFullName('');
        setUsername('');
        setEmail('');
        setSelectedColabId('');
        setDepartment('');
        setCargo('');
        setStatus('Ativo');
        setRole('requester');
        setPassword('0000');
        setIsForceReset(true);

        const def = getInitialPermissionsForRole('requester');
        setPermissions(def);
        setInitialPermissions({});
      }
      setActiveCategoryTab('TODOS');
      setSearchModuleQuery('');
      setSelectedTemplateUserId('');
      setTemplateNotice(null);
      setShowSummaryModal(false);
    }
  }, [isOpen, user]);

  // Vínculo reativo com o catálogo de colaboradores
  const handleSelectCollaborator = (colabId: string) => {
    setSelectedColabId(colabId);
    if (!colabId) return;

    const matched = collaborators.find(c => c.id === colabId);
    if (matched) {
      if (!fullName || !user) setFullName(matched.name);
      if (matched.role && (!cargo || !user)) setCargo(matched.role);
      if (matched.department && (!department || !user)) setDepartment(matched.department);
      if (matched.email && (!email || !user)) setEmail(matched.email);
    }
  };

  const handleRoleChange = (newRole: UserRole) => {
    setRole(newRole);
    const defaults = getInitialPermissionsForRole(newRole);
    setPermissions(defaults);
  };

  const handleSetTemporaryPassword = () => {
    setPassword('0000');
    setIsForceReset(true);
  };

  // Manipulação de Ações de Permissão (sempre mantendo formato normalizado array)
  const handleToggleAction = (module: string, action: PermissionAction) => {
    setPermissions((prev) => {
      const currentActions = normalizeModuleActions(prev[module]);
      const hasAction = currentActions.includes(action);

      let updatedActions: PermissionAction[];
      if (hasAction) {
        updatedActions = currentActions.filter(a => a !== action);
      } else {
        updatedActions = [...currentActions, action];
      }

      const next = { ...prev };
      if (updatedActions.length === 0) {
        delete next[module];
      } else {
        next[module] = updatedActions;
      }
      return next;
    });
  };

  // Alternar todos os acessos de um módulo
  const toggleAllForModule = (modId: string, defaultActions: PermissionAction[]) => {
    setPermissions((prev) => {
      const currentActions = normalizeModuleActions(prev[modId]);
      const supported = getSupportedActionsForModule(modId, defaultActions).map(a => a.id);
      const isAnyActive = currentActions.length > 0;

      const next = { ...prev };
      if (isAnyActive) {
        delete next[modId];
      } else {
        next[modId] = supported;
      }
      return next;
    });
  };

  const handleSelectAllModules = () => {
    const all: UserPermissions = {};
    SYSTEM_MODULES.forEach((m) => {
      const actions = getSupportedActionsForModule(m.id, m.defaultActions).map(a => a.id);
      all[m.id] = actions;
    });
    setPermissions(all);
  };

  const handleDeselectAllModules = () => {
    setPermissions({});
  };

  const handleResetToRoleDefaults = () => {
    setPermissions(getInitialPermissionsForRole(role));
  };

  // Clonagem de permissões estritamente para revisão (NÃO altera dados pessoais ou credenciais)
  const handleApplyTemplateUser = (templateUserId: string) => {
    setSelectedTemplateUserId(templateUserId);
    if (!templateUserId) return;
    const target = allUsers.find(u => u.id === templateUserId);
    if (target && target.permissions) {
      const cloned = normalizeUserPermissions(target.permissions);
      setPermissions(cloned);
      setTemplateNotice(`Permissões clonadas de "${target.username || target.email}" para revisão. Apenas a matriz de acesso foi copiada.`);
      setTimeout(() => setTemplateNotice(null), 4500);
    }
  };

  // Checklists do pátio
  const handleToggleChecklist = (checklistId: string) => {
    setPermissions((prev) => {
      const next = { ...prev };
      const current = normalizeModuleActions(prev[checklistId]);
      if (current.length > 0) {
        delete next[checklistId];
      } else {
        next[checklistId] = ['view'];
      }
      return next;
    });
  };

  const handleSyncChecklistsWithRole = () => {
    setPermissions((prev) => {
      const next = { ...prev };
      CHECKLIST_DEFINITIONS.forEach((c) => delete next[c.id]);
      if (role === 'admin') {
        CHECKLIST_DEFINITIONS.forEach((c) => { next[c.id] = ['view']; });
      } else {
        const match = CHECKLIST_DEFINITIONS.find((c) => c.sectorRole === role);
        if (match) {
          next[match.id] = ['view'];
        }
      }
      return next;
    });
  };

  const handleSelectAllChecklists = () => {
    setPermissions((prev) => {
      const next = { ...prev };
      CHECKLIST_DEFINITIONS.forEach((c) => { next[c.id] = ['view']; });
      return next;
    });
  };

  const handleClearAllChecklists = () => {
    setPermissions((prev) => {
      const next = { ...prev };
      CHECKLIST_DEFINITIONS.forEach((c) => { delete next[c.id]; });
      return next;
    });
  };

  // Contagem dinâmica de módulos concedidos
  const grantedModulesCount = useMemo(() => {
    return Object.keys(permissions).filter((k) => (normalizeModuleActions(permissions[k])).length > 0).length;
  }, [permissions]);

  const activeChecklistsCount = useMemo(() => {
    return CHECKLIST_DEFINITIONS.filter((c) => (normalizeModuleActions(permissions[c.id])).length > 0).length;
  }, [permissions]);

  // Lista de outros usuários disponíveis para clonagem de permissão
  const modelUsers = useMemo(() => {
    return allUsers.filter(u => !user || u.id !== user.id);
  }, [allUsers, user]);

  // Módulos filtrados por Categoria da Barra Lateral e Busca
  const displayedModules = useMemo(() => {
    const nonChecklist = SYSTEM_MODULES.filter(m => !CHECKLIST_MODULE_IDS.has(m.id));

    let list = nonChecklist;
    if (activeCategoryTab !== 'TODOS') {
      list = list.filter(m => m.category === activeCategoryTab);
    }

    if (searchModuleQuery.trim()) {
      const q = searchModuleQuery.toLowerCase().trim();
      list = list.filter(m =>
        m.label.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q)
      );
    }

    return list;
  }, [activeCategoryTab, searchModuleQuery]);

  // Módulos de Almoxarifado dentro de Operações Manutenção para visualização hierárquica
  const isAlmoxarifadoModule = (modId: string): boolean => {
    return modId.startsWith('almoxarifado');
  };

  // Cálculo comparativo das permissões concedidas e revogadas antes de salvar
  const permissionChanges = useMemo(() => {
    const addedModules: { id: string; label: string; actions: PermissionAction[] }[] = [];
    const removedModules: { id: string; label: string }[] = [];
    const modifiedModules: { id: string; label: string; before: PermissionAction[]; after: PermissionAction[] }[] = [];

    const allKeys = new Set([...Object.keys(initialPermissions), ...Object.keys(permissions)]);

    allKeys.forEach((key) => {
      const before = normalizeModuleActions(initialPermissions[key]);
      const after = normalizeModuleActions(permissions[key]);
      const mod = SYSTEM_MODULES.find(m => m.id === key);
      const label = mod ? mod.label : key;

      if (before.length === 0 && after.length > 0) {
        addedModules.push({ id: key, label, actions: after });
      } else if (before.length > 0 && after.length === 0) {
        removedModules.push({ id: key, label });
      } else if (before.length > 0 && after.length > 0) {
        const isSame = before.length === after.length && before.every(a => after.includes(a));
        if (!isSame) {
          modifiedModules.push({ id: key, label, before, after });
        }
      }
    });

    return { addedModules, removedModules, modifiedModules, totalChanges: addedModules.length + removedModules.length + modifiedModules.length };
  }, [initialPermissions, permissions]);

  // Indicador de status de autorização do módulo (Sem 'Total' quando somente 'Visualizar')
  const getModuleStatusBadge = (modId: string, currentActions: PermissionAction[], supportedActions: SupportedAction[]) => {
    if (currentActions.length === 0) {
      return (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-500">
          Bloqueado
        </span>
      );
    }
    const isOnlyView = currentActions.length === 1 && currentActions.includes('view');
    if (isOnlyView) {
      return (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30">
          Apenas Visualização
        </span>
      );
    }
    const allSupported = supportedActions.every(a => currentActions.includes(a.id));
    if (allSupported && supportedActions.length > 1) {
      return (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
          Acesso Completo
        </span>
      );
    }
    return (
      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
        Acesso Parcial
      </span>
    );
  };

  // Comparação com padrão do perfil para distinguir permissão herdada vs personalizada
  const isActionDefaultInRole = (modId: string, act: PermissionAction): boolean => {
    const roleAllowed = ROLE_DEFAULT_PERMISSIONS[role] || [];
    if (!roleAllowed.includes(modId as any)) return false;
    if (act === 'view') return true;
    if (act === 'validate' && modId === 'horas_extras' && role === 'admin') return true;
    if (act === 'validate' && modId === 'rdv' && (role === 'control' || role === 'admin')) return true;
    return false;
  };

  // Validação e Pré-Salvar
  const handlePreSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!user && !password) {
      alert('Senha é obrigatória para novos usuários.');
      return;
    }
    if (password && password.length < 4) {
      alert('A senha deve ter no mínimo 4 caracteres.');
      return;
    }

    const cleanUsername = username.trim();
    if (!cleanUsername) {
      alert('O nome de usuário / login é obrigatório.');
      return;
    }

    if (!user) {
      const isDuplicate = allUsers.some(u =>
        u.username && u.username.toLowerCase().trim() === cleanUsername.toLowerCase()
      );
      if (isDuplicate) {
        alert(`O login "${cleanUsername}" já está em uso por outro colaborador.`);
        return;
      }
    }

    // Se houver alterações em relação ao original, exibe o resumo de confirmação
    if (user && permissionChanges.totalChanges > 0) {
      setShowSummaryModal(true);
    } else {
      executeSave();
    }
  };

  const executeSave = async () => {
    setIsSaving(true);
    try {
      const cleanUsername = username.trim();
      const targetEmail = email.trim() || user?.email || (cleanUsername.toLowerCase().replace(/\s+/g, '.') + '@caprinexus.local');
      const isTemp = password === '0000' || isForceReset;

      // RDV governance: sincroniza rdvAccess respeitando permissões dentro do card
      const rdvActions = normalizeModuleActions(permissions['rdv']);
      const rdvViajante = rdvActions.includes('view') || rdvActions.includes('create');
      const rdvFinanceiro = rdvActions.includes('validate') || role === 'control';

      await onSave({
        name: fullName.trim() || cleanUsername,
        username: cleanUsername,
        email: targetEmail,
        role,
        status: status || 'Ativo',
        collaboratorId: selectedColabId || undefined,
        department: department.trim() || undefined,
        cargo: cargo.trim() || undefined,
        password: password || undefined,
        forcePasswordChange: isTemp,
        useCustomPermissions: true,
        permissions: normalizeUserPermissions(permissions),
        rdvAccess: {
          viajante: rdvViajante,
          financeiro: rdvFinanceiro
        }
      });
      setShowSummaryModal(false);
      onClose();
    } catch (err: any) {
      console.error(err);
      alert('Erro ao salvar colaborador: ' + (err.message || 'Falha na gravação'));
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-150">
      <Card className="w-full max-w-5xl max-h-[94vh] flex flex-col p-0 overflow-hidden shadow-2xl border border-slate-700 bg-slate-900 text-slate-100 animate-in zoom-in-95 duration-150">

        {/* Cabeçalho */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-800 bg-slate-950/90 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 shrink-0">
              {user ? <Shield size={22} /> : <UserPlus size={22} />}
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-white uppercase tracking-wide flex items-center gap-2">
                <span>{user ? `Editar Cadastro e Permissões • ${user.username}` : 'Novo Colaborador / Usuário'}</span>
                {user?.isMaster && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase font-black">
                    Master Admin
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {user
                  ? 'Organização de dados cadastrais, vínculo de colaborador e matriz de permissões alinhada à barra lateral.'
                  : 'Preencha os dados do colaborador, selecione o vínculo e defina a matriz de permissões.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Formulário Principal com Scroll Customizado */}
        <form onSubmit={handlePreSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 custom-scroll">

          {/* ========================================================================= */}
          {/* SEÇÃO 1: DADOS CADASTRAIS E VÍNCULO COM O COLABORADOR */}
          {/* ========================================================================= */}
          <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-800/80">
              <UserCheck size={18} className="text-amber-400" />
              <h4 className="text-xs font-black text-white uppercase tracking-wider">
                1. Identificação e Vínculo com Cadastro de Colaboradores
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">

              {/* Vínculo de Colaborador */}
              <div className="lg:col-span-3">
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1 flex items-center justify-between">
                  <span>Vínculo com Colaborador (Base Centralizada)</span>
                  <span className="text-[10px] text-amber-400 font-normal">
                    {collaborators.length} colaboradores cadastrados
                  </span>
                </label>
                <select
                  value={selectedColabId}
                  onChange={(e) => handleSelectCollaborator(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 cursor-pointer"
                >
                  <option value="">-- Usuário Avulso / Sem Vínculo Cadastral Direto --</option>
                  {collaborators.map((c) => (
                    <option key={c.id} value={c.id} className="bg-slate-900 text-white">
                      {c.name} {c.role ? `• ${c.role}` : ''} {c.department ? `(${c.department})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Nome Completo */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Nome Completo <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ex: Pedro Silvério de Oliveira"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                />
              </div>

              {/* Login / Username */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Login / Identificador <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ex: pedro.silverio ou auditor_homologacao"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 font-mono"
                />
              </div>

              {/* E-mail Institucional */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                  E-mail Institucional
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Ex: pedro@capricorniocoffees.com.br"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 font-mono"
                />
              </div>

              {/* Área / Setor */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Área / Setor
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Ex: Armazém, Qualidade, Controladoria"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                />
              </div>

              {/* Cargo Profissional */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Cargo Profissional
                </label>
                <input
                  type="text"
                  value={cargo}
                  onChange={(e) => setCargo(e.target.value)}
                  placeholder="Ex: Técnico de Manutenção, Auditor"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                />
              </div>

              {/* Status do Acesso */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Status do Acesso
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'Ativo' | 'Inativo')}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 cursor-pointer"
                >
                  <option value="Ativo">Ativo (Acesso Liberado)</option>
                  <option value="Inativo">Inativo (Acesso Bloqueado)</option>
                </select>
              </div>
            </div>

            {/* Aviso de Governança sobre Cargo Profissional */}
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px] flex items-start gap-2.5">
              <AlertCircle size={15} className="shrink-0 text-amber-400 mt-0.5" />
              <p className="leading-relaxed">
                <strong>Nota de Governança:</strong> O cargo profissional e a área são dados puramente funcionais e cadastrais. O cargo <u>NÃO confere autorização automática</u> no sistema. Os privilégios de acesso são definidos exclusivamente pelo Perfil de Acesso Base e pelas permissões da matriz abaixo.
              </p>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* SEÇÃO 2: PERFIL DE ACESSO BASE E CREDENCIAIS */}
          {/* ========================================================================= */}
          <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-800/80">
              <Shield size={18} className="text-amber-400" />
              <h4 className="text-xs font-black text-white uppercase tracking-wider">
                2. Perfil de Acesso Base e Credenciais
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  Perfil de Acesso Base <span className="text-rose-500">*</span>
                </label>
                <select
                  value={role}
                  onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 cursor-pointer"
                >
                  {Object.entries(ROLE_DISPLAY_NAMES).map(([rKey, rLabel]) => (
                    <option key={rKey} value={rKey} className="bg-slate-900 text-white">
                      {rLabel}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500 mt-1">
                  Ao trocar o perfil base, a matriz de permissões carrega o pacote padrão da função.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  {user ? 'Senha de Acesso (em branco = manter)' : 'Senha de Acesso Inicial *'}
                </label>
                <div className="space-y-1.5">
                  <div className="relative">
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (e.target.value !== '0000') setIsForceReset(false);
                      }}
                      placeholder={user ? '••••••••' : 'Defina uma senha ou use 0000'}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 font-mono"
                    />
                    <Lock size={15} className="absolute right-3 top-2.5 text-slate-500" />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleSetTemporaryPassword}
                      className="text-[11px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 px-2.5 py-1 rounded-lg border border-amber-500/30 transition-colors cursor-pointer"
                    >
                      <KeyRound size={12} />
                      Definir "0000" (Exige troca no login)
                    </button>
                    {password === '0000' && (
                      <span className="text-[10px] text-amber-300 font-semibold animate-pulse">
                        Exigirá nova senha no próximo login
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* SEÇÃO 3: CLONAGEM DE PERMISSÕES DE OUTRO USUÁRIO (ESTRITAMENTE PARA REVISÃO) */}
          {/* ========================================================================= */}
          <div className="bg-gradient-to-r from-amber-500/10 via-slate-900 to-slate-950 p-4 rounded-xl border border-amber-500/30 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-400 text-slate-950 font-black shrink-0 shadow-md">
                <UserCheck size={18} />
              </div>
              <div>
                <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                  Copiar Permissões de um Usuário Modelo
                </h4>
                <p className="text-[11px] text-slate-400">
                  Clona exclusivamente a matriz de permissões para revisão. <u>Não clona identidade, senha ou dados pessoais</u>.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                value={selectedTemplateUserId}
                onChange={(e) => handleApplyTemplateUser(e.target.value)}
                className="px-3 py-2 text-xs font-bold rounded-xl bg-slate-950 border border-amber-500/40 text-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer min-w-[220px]"
              >
                <option value="">-- Selecionar Usuário Modelo --</option>
                {modelUsers.map((m) => {
                  const count = Object.keys(m.permissions || {}).filter(k => (normalizeModuleActions(m.permissions?.[k])).length > 0).length;
                  return (
                    <option key={m.id} value={m.id} className="bg-slate-900 text-white">
                      {m.username || m.email} ({count} módulos)
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {templateNotice && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in">
              <Check size={14} className="shrink-0 text-emerald-400" />
              <span>{templateNotice}</span>
            </div>
          )}

          {/* ========================================================================= */}
          {/* SEÇÃO 4: MATRIZ DE PERMISSÕES ALINHADA À BARRA LATERAL */}
          {/* ========================================================================= */}
          <div className="space-y-4">

            {/* Barra de Busca e Ações Rápidas da Matriz */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-950/70 p-3.5 rounded-xl border border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0">
                  <Layers size={18} />
                </div>
                <div>
                  <h4 className="text-xs font-black text-white uppercase tracking-wider">
                    3. Matriz de Permissões por Módulo
                  </h4>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-amber-500/10 text-amber-300 border-amber-500/30">
                      {grantedModulesCount} de {SYSTEM_MODULES.length} módulos com acesso
                    </span>
                    <span className="text-[11px] text-slate-400 hidden sm:inline">
                      {role === 'admin' ? '(Acesso Administrativo Base)' : '(Permissões Granulares)'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAllModules}
                  className="px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <CheckSquare size={13} /> Marcar Todos
                </button>
                <button
                  type="button"
                  onClick={handleDeselectAllModules}
                  className="px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Square size={13} /> Desmarcar Todos
                </button>
                <button
                  type="button"
                  onClick={handleResetToRoleDefaults}
                  className="px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 transition-colors cursor-pointer"
                  title="Restaurar para os acessos padrão do Perfil Base selecionado"
                >
                  Padrões do Papel
                </button>
              </div>
            </div>

            {/* Campo de Busca por Módulo */}
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                value={searchModuleQuery}
                onChange={(e) => setSearchModuleQuery(e.target.value)}
                placeholder="Buscar módulo por nome, categoria ou descrição..."
                className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-amber-500"
              />
              {searchModuleQuery && (
                <button
                  type="button"
                  onClick={() => setSearchModuleQuery('')}
                  className="absolute right-3 top-2.5 text-xs text-slate-400 hover:text-white"
                >
                  Limpar
                </button>
              )}
            </div>

            {/* Abas das 6 Categorias Oficiais (Alinhadas à Barra Lateral) */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800 pb-2">
              {NAVIGATION_CATEGORIES.map((cat) => {
                const isActive = activeCategoryTab === cat.id;
                const catCount = cat.id === 'TODOS'
                  ? SYSTEM_MODULES.filter(m => !CHECKLIST_MODULE_IDS.has(m.id)).length
                  : SYSTEM_MODULES.filter(m => !CHECKLIST_MODULE_IDS.has(m.id) && m.category === cat.id).length;

                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategoryTab(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${isActive
                        ? 'bg-amber-400 text-slate-950 shadow-md font-black'
                        : 'bg-slate-950/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800'
                      }`}
                  >
                    <span>{cat.label}</span>
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isActive ? 'bg-slate-950/20 text-slate-950 font-black' : 'bg-slate-800 text-slate-400'
                      }`}>
                      {catCount}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Grid dos Módulos Filtrados */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {displayedModules.map((mod) => {
                const modulePerms = normalizeModuleActions(permissions[mod.id]);
                const supportedActions = getSupportedActionsForModule(mod.id, mod.defaultActions);
                const isAnySelected = modulePerms.length > 0;
                const isHe = mod.id === 'horas_extras';
                const isRdv = mod.id === 'rdv';
                const isAlmox = isAlmoxarifadoModule(mod.id);

                return (
                  <div
                    key={mod.id}
                    className={`p-3.5 rounded-xl border transition-all ${isAnySelected
                        ? 'bg-slate-950/80 border-slate-700 shadow-sm'
                        : 'bg-slate-950/30 border-slate-800/80 opacity-75'
                      } ${isHe || isRdv ? 'ring-1 ring-amber-500/30 md:col-span-2 bg-slate-950/90' : ''}`}
                  >
                    {/* Cabeçalho do Card do Módulo */}
                    <div className="flex items-start justify-between pb-2 mb-2 border-b border-slate-800 gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black text-white uppercase tracking-wider truncate">
                            {mod.label}
                          </span>
                          {isAlmox && (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                              Almoxarifado
                            </span>
                          )}
                          {isRdv && (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-teal-500/20 text-teal-300 border border-teal-500/30">
                              Operações Manutenção
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400 block mt-0.5 line-clamp-1">
                          {mod.category} • {mod.description}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {getModuleStatusBadge(mod.id, modulePerms, supportedActions)}
                        <button
                          type="button"
                          onClick={() => toggleAllForModule(mod.id, mod.defaultActions)}
                          className={`text-[10px] font-bold px-2 py-0.5 rounded cursor-pointer transition-colors ${isAnySelected
                              ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                              : 'bg-slate-800 text-slate-500 hover:text-slate-300'
                            }`}
                        >
                          {isAnySelected ? 'Limpar' : 'Liberar'}
                        </button>
                      </div>
                    </div>

                    {/* Ações Específicas do Módulo */}
                    <div className={`grid gap-1.5 ${supportedActions.length > 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                      {supportedActions.map((action) => {
                        const isChecked = modulePerms.includes(action.id);
                        const isValidate = action.id === 'validate';
                        const isDefault = isActionDefaultInRole(mod.id, action.id);

                        return (
                          <label
                            key={action.id}
                            className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-all ${isChecked
                                ? isValidate
                                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200 shadow-xs'
                                  : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                                : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:border-slate-700'
                              }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => handleToggleAction(mod.id, action.id)}
                                className="w-3.5 h-3.5 rounded border-slate-700 text-amber-400 focus:ring-amber-500 cursor-pointer bg-slate-800 shrink-0"
                              />
                              <div className="min-w-0">
                                <span className="block truncate font-bold">{action.label}</span>
                                {action.description && (
                                  <span className="block text-[10px] text-slate-400 font-normal truncate">
                                    {action.description}
                                  </span>
                                )}
                              </div>
                            </div>

                            {isDefault && (
                              <span className="text-[9px] px-1 py-0.2 rounded bg-slate-800 text-slate-400 shrink-0 ml-1">
                                Padrão
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>

                    {/* Dica operacional do módulo */}
                    {isHe && (
                      <p className="text-[10px] text-slate-400 mt-2 flex items-center gap-1">
                        <Lock size={10} className="text-emerald-400 shrink-0" />
                        <span className="text-emerald-400/90 font-semibold">Regra de RH:</span> Apenas usuários com a ação "Validar Horas Extras" autorizada podem homologar registros no espelho.
                      </p>
                    )}
                    {isRdv && (
                      <p className="text-[10px] text-slate-400 mt-2 flex items-center gap-1">
                        <Receipt size={10} className="text-teal-400 shrink-0" />
                        <span className="text-teal-400/90 font-semibold">Regra de Controladoria:</span> Colaborador comum visualiza e lança seus próprios RDVs. Aprovação e pagamento financeiro é exclusivo da Controladoria ("Aprovar e Marcar Pago").
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* ========================================================================= */}
          {/* SEÇÃO 5: CHECKLISTS SETORIAIS DO PÁTIO (OPERAÇÕES BALANÇA) */}
          {/* ========================================================================= */}
          <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-slate-800/80">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                  <ClipboardCheck size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-black text-white uppercase tracking-wider">
                      4. Checklists Operacionais do Pátio (CapriFlow)
                    </h4>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                      {activeChecklistsCount} de {CHECKLIST_DEFINITIONS.length} liberado(s)
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Permissões para os 5 checklists setoriais na esteira de triagem de caminhões.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleSyncChecklistsWithRole}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition-colors cursor-pointer flex items-center gap-1"
                >
                  <Sparkles size={11} /> Padrão da Função
                </button>
                <button
                  type="button"
                  onClick={handleSelectAllChecklists}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors cursor-pointer"
                >
                  Todos
                </button>
                <button
                  type="button"
                  onClick={handleClearAllChecklists}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 border border-slate-700 transition-colors cursor-pointer"
                >
                  Limpar
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {CHECKLIST_DEFINITIONS.map((chk) => {
                const currentActions = normalizeModuleActions(permissions[chk.id]);
                const isChecked = currentActions.length > 0;
                const isRoleMatch = chk.sectorRole === role;
                const IconComp = chk.icon;

                return (
                  <div
                    key={chk.id}
                    onClick={() => handleToggleChecklist(chk.id)}
                    className={`p-3 rounded-xl border transition-all cursor-pointer select-none flex flex-col justify-between ${isChecked
                        ? `${chk.bgActive} ${chk.borderActive} shadow-xs ring-1 ring-white/10`
                        : 'bg-slate-950/40 border-slate-800/80 hover:border-slate-700 opacity-75 hover:opacity-100'
                      }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2">
                          <div className={`p-1.5 rounded-lg border ${isChecked ? chk.badgeActive : 'bg-slate-900 border-slate-800 text-slate-500'}`}>
                            <IconComp size={16} />
                          </div>
                          <div>
                            <span className="text-xs font-bold text-white block leading-tight">
                              {chk.label}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {chk.sectorName}
                            </span>
                          </div>
                        </div>

                        {isRoleMatch && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
                            Padrão
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-400 line-clamp-2 leading-snug mb-2.5">
                        {chk.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/60 mt-auto">
                      <span className="text-[10px] text-slate-500 font-mono">
                        {isChecked ? 'Liberado' : 'Bloqueado'}
                      </span>
                      <div className={`w-4 h-4 rounded flex items-center justify-center border transition-all ${isChecked
                          ? 'bg-amber-400 border-amber-400 text-slate-950'
                          : 'border-slate-700 bg-slate-900'
                        }`}>
                        {isChecked && <Check size={12} strokeWidth={3} />}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rodapé de Ações */}
          <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-slate-950 bg-amber-400 hover:bg-amber-300 disabled:opacity-50 transition-all flex items-center gap-2 shadow-lg shadow-amber-500/20 cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Spinner className="w-3.5 h-3.5 text-slate-950" />
                  <span>Gravando Atualizações...</span>
                </>
              ) : (
                <>
                  <Save size={15} />
                  <span>Confirmar e Salvar</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Modal de Confirmação com Resumo de Concessões e Revogações antes de Salvar */}
        {showSummaryModal && (
          <div className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden p-5 space-y-4 animate-in zoom-in-95">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    Confirmar Alterações de Permissão
                  </h3>
                  <p className="text-xs text-slate-400">
                    Revise as permissões concedidas e revogadas antes de aplicar a gravação.
                  </p>
                </div>
              </div>

              <div className="max-h-60 overflow-y-auto space-y-3 p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs custom-scroll">
                {permissionChanges.addedModules.length > 0 && (
                  <div>
                    <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider block mb-1">
                      + Módulos Concedidos ({permissionChanges.addedModules.length}):
                    </span>
                    <ul className="list-disc pl-4 space-y-0.5 text-slate-300">
                      {permissionChanges.addedModules.map(m => (
                        <li key={m.id}>
                          <strong>{m.label}</strong> ({m.actions.join(', ')})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {permissionChanges.removedModules.length > 0 && (
                  <div>
                    <span className="text-[11px] font-bold text-rose-400 uppercase tracking-wider block mb-1">
                      - Módulos Revogados ({permissionChanges.removedModules.length}):
                    </span>
                    <ul className="list-disc pl-4 space-y-0.5 text-slate-300">
                      {permissionChanges.removedModules.map(m => (
                        <li key={m.id}>
                          <strong>{m.label}</strong>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {permissionChanges.modifiedModules.length > 0 && (
                  <div>
                    <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider block mb-1">
                      ~ Ações Modificadas ({permissionChanges.modifiedModules.length}):
                    </span>
                    <ul className="list-disc pl-4 space-y-0.5 text-slate-300">
                      {permissionChanges.modifiedModules.map(m => (
                        <li key={m.id}>
                          <strong>{m.label}</strong>: [{m.before.join(', ')}] → [{m.after.join(', ')}]
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {permissionChanges.totalChanges === 0 && (
                  <p className="text-slate-400 text-center py-2">
                    Nenhuma alteração detectada na matriz de permissões.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSummaryModal(false)}
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 cursor-pointer"
                >
                  Voltar e Ajustar
                </button>
                <button
                  type="button"
                  onClick={executeSave}
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl text-xs font-black uppercase text-slate-950 bg-amber-400 hover:bg-amber-300 flex items-center gap-1.5 cursor-pointer shadow-md"
                >
                  {isSaving ? <Spinner className="w-3.5 h-3.5" /> : <Save size={14} />}
                  <span>Confirmar Gravação</span>
                </button>
              </div>
            </div>
          </div>
        )}

      </Card>
    </div>,
    document.body
  );
};

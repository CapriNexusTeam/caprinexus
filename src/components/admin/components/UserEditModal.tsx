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
  Briefcase,
  Minus
} from 'lucide-react';
import { Card, Spinner } from '../../ui';
import { AppUser, UserRole, UserPermissions, PermissionAction } from '../../../types';
import { Collaborator } from '../../horasExtras/types';
import { MENU_ITEMS_CONFIG } from '../../Sidebar';
import {
  SYSTEM_MODULES,
  ROLE_DEFAULT_PERMISSIONS,
  ROLE_DISPLAY_NAMES,
  ModuleCategory,
  PermissionTreeNode,
  buildDynamicSidebarPermissionTree,
  getTreeNodePermissionState,
  getTreeNodeLeafCounts,
  togglePermissionTreeNode,
  getGranularActionsForModule,
  getSubTabPermissionKey,
  hasExplicitSubTabConfig
} from '../../../rbac';
import {
  normalizeUserPermissions,
  normalizeModuleActions,
  formatBrDate
} from '../../../utils/permissionNormalizer';
import { useFirestoreCollection } from '../../../hooks/useFirestoreCollection';
import {
  provisionFirebaseAuthUser,
  normalizeLoginUsername,
  normalizeTemporaryPassword
} from '../../../services/userAccessService';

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
    label: 'Checklist da Portaria',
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
    label: 'Checklist da Balança',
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
    label: 'Checklist do Armazém',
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
    label: 'Checklist da Qualidade',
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
    label: 'Checklist da Logística',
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
  initialSection?: 'dados' | 'permissoes' | 'completa';
  defaultRoleForNewUser?: UserRole;
  onSave: (userData: any) => Promise<void>;
}

// 6 Categorias Oficiais Alinhadas à Barra Lateral
const NAVIGATION_CATEGORIES: { id: string; label: string }[] = [
  { id: 'TODOS', label: 'Todas as Abas Principais' },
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
  initialSection,
  defaultRoleForNewUser,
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

  // Navegação por Seção do Modal e Filtros na Matriz Dinâmica
  const [modalSection, setModalSection] = useState<'dados' | 'permissoes' | 'completa'>('completa');
  const [activeCategoryTab, setActiveCategoryTab] = useState<string>('TODOS');
  const [permissionStatusFilter, setPermissionStatusFilter] = useState<'ALL' | 'GRANTED' | 'PARTIAL' | 'BLOCKED'>('ALL');
  const [searchModuleQuery, setSearchModuleQuery] = useState('');
  const [selectedTemplateUserId, setSelectedTemplateUserId] = useState<string>('');
  const [templateNotice, setTemplateNotice] = useState<string | null>(null);
  const [expandedNodeIds, setExpandedNodeIds] = useState<Record<string, boolean>>({});

  // Árvore dinâmica sincronizada automaticamente com MENU_ITEMS_CONFIG da Barra Lateral
  const dynamicPermissionTree = useMemo<PermissionTreeNode[]>(() => {
    return buildDynamicSidebarPermissionTree(MENU_ITEMS_CONFIG as any);
  }, [isOpen]);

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
        setStatus(user.status === 'Inativo' ? 'Inativo' : 'Ativo');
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
        setModalSection(initialSection || 'completa');
      } else {
        const initRole = defaultRoleForNewUser || 'requester';
        setFullName('');
        setUsername('');
        setEmail('');
        setSelectedColabId('');
        setDepartment('');
        setCargo('');
        setStatus('Ativo');
        setRole(initRole);
        setPassword('000000');
        setIsForceReset(true);

        const def = getInitialPermissionsForRole(initRole);
        setPermissions(def);
        setInitialPermissions({});
        setModalSection(initialSection || 'completa');
      }
      setActiveCategoryTab('TODOS');
      setPermissionStatusFilter('ALL');
      setSearchModuleQuery('');
      setSelectedTemplateUserId('');
      setTemplateNotice(null);
      setExpandedNodeIds({});
      setShowSummaryModal(false);
    }
  }, [isOpen, user, initialSection, defaultRoleForNewUser]);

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
    setPassword('000000');
    setIsForceReset(true);
  };

  // Alterna a expansão de qualquer Aba Principal ou Subaba intermediária
  const handleToggleExpandNode = (nodeId: string) => {
    setExpandedNodeIds(prev => ({
      ...prev,
      [nodeId]: !prev[nodeId]
    }));
  };

  const handleExpandAllNodes = () => {
    const all: Record<string, boolean> = {};
    const markRecursive = (nodes: PermissionTreeNode[]) => {
      nodes.forEach(n => {
        if (n.children && n.children.length > 0) {
          all[n.id] = true;
          markRecursive(n.children);
        }
      });
    };
    markRecursive(dynamicPermissionTree);
    setExpandedNodeIds(all);
  };

  const handleCollapseAllNodes = () => {
    setExpandedNodeIds({});
  };

  // Manipulação hierárquica de qualquer nó (Aba Principal, Subaba ou Sub-subaba)
  const handleToggleTreeNode = (targetNode: PermissionTreeNode, rootNode: PermissionTreeNode) => {
    setPermissions(prev => togglePermissionTreeNode(prev, targetNode, rootNode));
  };

  // Manipulação de Ações de Permissão de um módulo (mantendo formato normalizado array)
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

  // Alternar todos os acessos de todas as Abas e Subabas
  const handleSelectAllModules = () => {
    let next: UserPermissions = {};
    dynamicPermissionTree.forEach(rootNode => {
      next = togglePermissionTreeNode(next, rootNode, rootNode, true);
    });
    setPermissions(next);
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

  // Categorias dinâmicas extraídas das Abas Principais do Menu Lateral com contagem de ativos/total
  const dynamicCategories = useMemo(() => {
    const counts = new Map<string, number>();
    const grantedCounts = new Map<string, number>();
    let totalGranted = 0;

    dynamicPermissionTree.forEach(node => {
      counts.set(node.groupLabel, (counts.get(node.groupLabel) || 0) + 1);
      const isGranted = getTreeNodePermissionState(permissions, node, node) !== 'NONE';
      if (isGranted) {
        totalGranted++;
        grantedCounts.set(node.groupLabel, (grantedCounts.get(node.groupLabel) || 0) + 1);
      }
    });

    const baseOrder = [
      'Gestão',
      'Operações Armazém',
      'Operações Classificação',
      'Operações Balança',
      'Operações Manutenção',
      'Administração'
    ];
    const extraGroups = Array.from(counts.keys()).filter(g => !baseOrder.includes(g));
    return [
      { id: 'TODOS', label: 'Todos os Módulos', count: dynamicPermissionTree.length, grantedCount: totalGranted },
      ...[...baseOrder, ...extraGroups]
        .filter(g => (counts.get(g) || 0) > 0)
        .map(g => ({
          id: g,
          label: g,
          count: counts.get(g) || 0,
          grantedCount: grantedCounts.get(g) || 0
        }))
    ];
  }, [dynamicPermissionTree, permissions]);

  // Contagens dinâmicas por estado de permissão (Liberados, Parciais e Bloqueados)
  const { grantedModulesCount, partialModulesCount, blockedModulesCount } = useMemo(() => {
    let granted = 0;
    let partial = 0;
    let blocked = 0;
    dynamicPermissionTree.forEach(rootNode => {
      const state = getTreeNodePermissionState(permissions, rootNode, rootNode);
      if (state === 'NONE') {
        blocked++;
      } else {
        granted++;
        if (state === 'PARTIAL') partial++;
      }
    });
    return {
      grantedModulesCount: granted,
      partialModulesCount: partial,
      blockedModulesCount: blocked
    };
  }, [dynamicPermissionTree, permissions]);

  // Lista de outros usuários disponíveis para clonagem de permissão
  const modelUsers = useMemo(() => {
    return allUsers.filter(u => !user || u.id !== user.id);
  }, [allUsers, user]);

  // Verifica recursivamente se o nó ou alguma de suas subabas corresponde à busca
  const matchesNodeOrChildren = (node: PermissionTreeNode, q: string): boolean => {
    if (
      node.label.toLowerCase().includes(q) ||
      node.groupLabel.toLowerCase().includes(q) ||
      node.description.toLowerCase().includes(q)
    ) {
      return true;
    }
    if (node.children && node.children.length > 0) {
      return node.children.some(child => matchesNodeOrChildren(child, q));
    }
    return false;
  };

  // Módulos filtrados por Categoria da Barra Lateral, Status de Acesso e Busca (incluindo busca em subabas)
  const displayedTreeNodes = useMemo(() => {
    let list = dynamicPermissionTree;
    if (activeCategoryTab !== 'TODOS') {
      list = list.filter(node => node.groupLabel === activeCategoryTab);
    }

    if (permissionStatusFilter !== 'ALL') {
      list = list.filter(node => {
        const state = getTreeNodePermissionState(permissions, node, node);
        if (permissionStatusFilter === 'GRANTED') return state !== 'NONE';
        if (permissionStatusFilter === 'PARTIAL') return state === 'PARTIAL';
        if (permissionStatusFilter === 'BLOCKED') return state === 'NONE';
        return true;
      });
    }

    if (searchModuleQuery.trim()) {
      const q = searchModuleQuery.toLowerCase().trim();
      list = list.filter(node => matchesNodeOrChildren(node, q));
    }

    return list;
  }, [dynamicPermissionTree, activeCategoryTab, permissionStatusFilter, permissions, searchModuleQuery]);

  // Cálculo comparativo das permissões concedidas e revogadas antes de salvar
  const permissionChanges = useMemo(() => {
    const addedModules: { id: string; label: string; actions: PermissionAction[] }[] = [];
    const removedModules: { id: string; label: string }[] = [];
    const modifiedModules: { id: string; label: string; before: PermissionAction[]; after: PermissionAction[] }[] = [];

    const allKeys = new Set([...Object.keys(initialPermissions), ...Object.keys(permissions)]);

    const resolveKeyLabel = (key: string): string => {
      const mod = SYSTEM_MODULES.find(m => m.id === key);
      if (mod) return mod.label;
      if (key.includes(':subtab:')) {
        const [modId, subPath] = key.split(':subtab:');
        const parentMod = SYSTEM_MODULES.find(m => m.id === modId);
        return `${parentMod ? parentMod.label : modId} › ${subPath.replace(/:/g, ' › ')}`;
      }
      return key;
    };

    allKeys.forEach((key) => {
      if (key.endsWith(':__subtabs_configured__')) return;
      const before = normalizeModuleActions(initialPermissions[key]);
      const after = normalizeModuleActions(permissions[key]);
      const label = resolveKeyLabel(key);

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
    if (password && password !== '000' && password !== '0000' && password !== '000000' && password.length < 6) {
      alert('A senha deve ter no mínimo 6 caracteres (ou 000000 para temporária).');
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
      const cleanUsername = normalizeLoginUsername(username);
      const targetEmail = (user?.email || `${cleanUsername}@caprinexus.local`).trim().toLowerCase();
      const isTemp = password === '000' || password === '0000' || password === '000000' || isForceReset;
      const normalizedPassword = password ? normalizeTemporaryPassword(password) : undefined;

      if (!user) {
        // Novo usuário criado pelo modal: provisiona no Firebase Auth com instância secundária e reporta erro real se falhar
        const provPass = normalizedPassword && normalizedPassword.length >= 6 ? normalizedPassword : '000000';
        const provResult = await provisionFirebaseAuthUser(targetEmail, provPass);
        if (!provResult.success) {
          throw new Error(`Falha ao provisionar conta de autenticação: ${provResult.error || 'erro desconhecido'}`);
        }
      }

      // Governança RDV e Despesas de Viagem: sincroniza rdvAccess respeitando módulo e subabas
      const rdvActions = normalizeModuleActions(permissions['rdv']);
      const despActions = normalizeModuleActions(permissions['despesas_viagem']);
      const approvalsKey = getSubTabPermissionKey('despesas_viagem', 'approvals');
      const hasExplicitDespSubs = hasExplicitSubTabConfig(permissions, 'despesas_viagem');
      const despApprovalsAllowed = hasExplicitDespSubs
        ? normalizeModuleActions(permissions[approvalsKey]).length > 0
        : (despActions.includes('approve' as any) || despActions.includes('validate') || role === 'control' || role === 'admin');

      const rdvViajante =
        rdvActions.includes('view') ||
        rdvActions.includes('create') ||
        despActions.includes('view') ||
        despActions.includes('create');
      const rdvFinanceiro =
        rdvActions.includes('validate') ||
        despActions.includes('approve' as any) ||
        despApprovalsAllowed ||
        role === 'control';

      await onSave({
        name: fullName.trim() || cleanUsername,
        username: cleanUsername,
        email: targetEmail,
        role,
        status: status || 'Ativo',
        collaboratorId: selectedColabId || undefined,
        department: department.trim() || undefined,
        cargo: cargo.trim() || undefined,
        password: normalizedPassword,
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
      <Card className="w-full max-w-6xl max-h-[94vh] flex flex-col p-0 overflow-hidden shadow-2xl border border-slate-700 bg-slate-900 text-slate-100 animate-in zoom-in-95 duration-150">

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
                  ? 'Organização de dados cadastrais, vínculo de colaborador e permissões de abas principais e opções.'
                  : 'Preencha os dados do colaborador, selecione o vínculo e defina as permissões de abas principais e opções.'}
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

        {/* Barra de Navegação Rápida Interna do Modal (Dados vs Permissões vs Visão Completa) */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2.5 bg-slate-950/70 border-b border-slate-800 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setModalSection('dados')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                modalSection === 'dados'
                  ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                  : 'bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-800'
              }`}
            >
              <UserCheck size={14} />
              <span>1. Dados e Credenciais</span>
            </button>
            <button
              type="button"
              onClick={() => setModalSection('permissoes')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                modalSection === 'permissoes'
                  ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                  : 'bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-800'
              }`}
            >
              <Layers size={14} />
              <span>2. Permissões de Acesso</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                  modalSection === 'permissoes'
                    ? 'bg-slate-950/20 text-slate-950 font-black'
                    : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {grantedModulesCount}/{dynamicPermissionTree.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setModalSection('completa')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                modalSection === 'completa'
                  ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                  : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800'
              }`}
            >
              <span>Visão Completa</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <span>
              Perfil Base: <strong className="text-amber-300">{ROLE_DISPLAY_NAMES[role] || role}</strong>
            </span>
            {partialModulesCount > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold text-[10px]">
                {partialModulesCount} {partialModulesCount === 1 ? 'aba parcial' : 'abas parciais'}
              </span>
            )}
          </div>
        </div>

        {/* Formulário Principal com Scroll Customizado */}
        <form onSubmit={handlePreSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 custom-scroll">

          {/* Banner de Aprovação para Solicitações Pendentes */}
          {user && (user.status === 'pending' || user.status === 'AGUARDANDO_LIBERACAO' || user.status === 'Pendente') && (
            <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-start gap-3 text-amber-200 text-xs">
              <AlertCircle size={18} className="shrink-0 text-amber-400 mt-0.5" />
              <div>
                <span className="font-bold text-amber-300 block">Solicitação de Acesso Pendente</span>
                <span>Revise os dados, defina o perfil e libere as abas principais e opções desejadas. Ao salvar, o acesso deste colaborador será automaticamente aprovado e liberado no sistema.</span>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* SEÇÃO 1: DADOS CADASTRAIS E VÍNCULO COM O COLABORADOR */}
          {/* ========================================================================= */}
          {(modalSection === 'dados' || modalSection === 'completa') && (
          <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
              <div className="flex items-center gap-2">
                <UserCheck size={18} className="text-amber-400" />
                <h4 className="text-xs font-black text-white uppercase tracking-wider">
                  1. Identificação e Vínculo com Cadastro de Colaboradores
                </h4>
              </div>
              {modalSection === 'dados' && (
                <button
                  type="button"
                  onClick={() => setModalSection('permissoes')}
                  className="text-[11px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
                >
                  <span>Ir para Permissões</span>
                  <ArrowRight size={13} />
                </button>
              )}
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
                <strong>Nota de Governança:</strong> O cargo profissional e a área são dados puramente funcionais e cadastrais. O cargo <u>NÃO confere autorização automática</u> no sistema. Os privilégios de acesso são definidos exclusivamente pelo Perfil de Acesso Base e pelas permissões das abas principais e opções abaixo.
              </p>
            </div>
          </div>
          )}

          {/* ========================================================================= */}
          {/* SEÇÃO 2: PERFIL DE ACESSO BASE E CREDENCIAIS */}
          {/* ========================================================================= */}
          <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
              <div className="flex items-center gap-2">
                <Shield size={18} className="text-amber-400" />
                <h4 className="text-xs font-black text-white uppercase tracking-wider">
                  2. Perfil de Acesso Base {modalSection !== 'permissoes' ? 'e Credenciais' : 'e Clonagem Rápida'}
                </h4>
              </div>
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
                  Ao trocar o perfil base, o sistema carrega as abas principais e opções padrão da função.
                </p>
              </div>

              {modalSection !== 'permissoes' ? (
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
                          if (e.target.value !== '000' && e.target.value !== '0000' && e.target.value !== '000000') setIsForceReset(false);
                        }}
                        placeholder={user ? '••••••••' : 'Mínimo 6 caracteres, ex: 000000'}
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
                        Definir "000000" (Exige troca no login)
                      </button>
                      {(password === '000' || password === '0000' || password === '000000' || isForceReset) && (
                        <span className="text-[10px] text-amber-300 font-semibold animate-pulse">
                          Exigirá nova senha no próximo login
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                    Copiar Permissões de um Usuário Modelo
                  </label>
                  <select
                    value={selectedTemplateUserId}
                    onChange={(e) => handleApplyTemplateUser(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-bold rounded-xl bg-slate-900 border border-amber-500/40 text-amber-300 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                  >
                    <option value="">-- Selecionar Usuário Modelo --</option>
                    {modelUsers.map((m) => {
                      const count = Object.keys(m.permissions || {}).filter(k => (normalizeModuleActions(m.permissions?.[k])).length > 0).length;
                      return (
                        <option key={m.id} value={m.id} className="bg-slate-900 text-white">
                          {m.username || m.email} ({count} abas principais)
                        </option>
                      );
                    })}
                  </select>
                  <p className="text-[10px] text-slate-500 mt-1">
                    Clona exclusivamente a matriz de permissões para revisão sem alterar dados pessoais.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* ========================================================================= */}
          {/* SEÇÃO 3: CLONAGEM DE PERMISSÕES DE OUTRO USUÁRIO (NA VISÃO COMPLETA) */}
          {/* ========================================================================= */}
          {modalSection === 'completa' && (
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
                      {m.username || m.email} ({count} abas principais)
                    </option>
                  );
                })}
              </select>
            </div>
          </div>
          )}

          {templateNotice && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in">
              <Check size={14} className="shrink-0 text-emerald-400" />
              <span>{templateNotice}</span>
            </div>
          )}

          {/* Botão de avanço rápido quando estiver apenas na aba Dados */}
          {modalSection === 'dados' && (
            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs text-slate-300">
                Este colaborador possui atualmente <strong className="text-emerald-400">{grantedModulesCount} de {dynamicPermissionTree.length} abas principais</strong> liberadas.
              </div>
              <button
                type="button"
                onClick={() => setModalSection('permissoes')}
                className="px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <Layers size={14} />
                <span>Gerenciar Permissões de Acesso</span>
                <ArrowRight size={14} />
              </button>
            </div>
          )}

          {/* ========================================================================= */}
          {/* SEÇÃO 4: ÁRVORE HIERÁRQUICA DINÂMICA DE PERMISSÕES (SINCRONIZADA COM O MENU LATERAL) */}
          {/* ========================================================================= */}
          {(modalSection === 'permissoes' || modalSection === 'completa') && (
          <div className="space-y-3.5">

            {/* Cabeçalho da Matriz + Legenda de Cores + Controles Gerais */}
            <div className="bg-slate-950/80 p-3.5 rounded-xl border border-slate-800 space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0">
                    <Layers size={18} />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-xs font-black text-white uppercase tracking-wider">
                        3. Permissões por Abas Principais e Opções
                      </h4>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        {grantedModulesCount} de {dynamicPermissionTree.length} abas principais ativas
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Clique em qualquer aba principal para expandir suas opções e liberar ou bloquear acessos individualmente.
                    </p>
                  </div>
                </div>

                {/* Controles Gerais da Matriz */}
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleExpandAllNodes}
                    className="px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700/80 transition-colors flex items-center gap-1 cursor-pointer"
                    title="Expandir todos os módulos e subabas"
                  >
                    <ChevronDown size={13} /> Expandir tudo
                  </button>
                  <button
                    type="button"
                    onClick={handleCollapseAllNodes}
                    className="px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-700/80 transition-colors flex items-center gap-1 cursor-pointer"
                    title="Recolher todos os módulos para visão compacta"
                  >
                    <ChevronRight size={13} /> Recolher tudo
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectAllModules}
                    className="px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <CheckSquare size={13} /> Liberar tudo
                  </button>
                  <button
                    type="button"
                    onClick={handleDeselectAllModules}
                    className="px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Square size={13} /> Bloquear tudo
                  </button>
                  <button
                    type="button"
                    onClick={handleResetToRoleDefaults}
                    className="px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition-colors cursor-pointer"
                    title="Restaurar para os acessos padrão do Perfil Base selecionado"
                  >
                    Padrões do Papel
                  </button>
                </div>
              </div>

              {/* Barra Integrada: Busca + Filtros Rápidos de Status (Todos / Liberados / Parciais / Bloqueados) */}
              <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 pt-2 border-t border-slate-800/80">
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    value={searchModuleQuery}
                    onChange={(e) => setSearchModuleQuery(e.target.value)}
                    placeholder="Pesquisar aba principal ou opção (ex: Controle de Pátio e Fila, Portaria, Balança, Almoxarifado)..."
                    className="w-full pl-8 pr-14 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-amber-500"
                  />
                  {searchModuleQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchModuleQuery('')}
                      className="absolute right-2.5 top-1.5 text-[11px] font-semibold text-slate-400 hover:text-white cursor-pointer"
                    >
                      Limpar
                    </button>
                  )}
                </div>

                {/* Filtros Rápidos por Situação da Permissão */}
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPermissionStatusFilter('ALL')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border ${
                      permissionStatusFilter === 'ALL'
                        ? 'bg-slate-800 text-white border-slate-600'
                        : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    Todos ({dynamicPermissionTree.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPermissionStatusFilter('GRANTED')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border ${
                      permissionStatusFilter === 'GRANTED'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-emerald-300'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    Liberados ({grantedModulesCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPermissionStatusFilter('PARTIAL')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border ${
                      permissionStatusFilter === 'PARTIAL'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-amber-300'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    Parciais ({partialModulesCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPermissionStatusFilter('BLOCKED')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border ${
                      permissionStatusFilter === 'BLOCKED'
                        ? 'bg-slate-800 text-slate-200 border-slate-600'
                        : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-slate-500" />
                    Bloqueados ({blockedModulesCount})
                  </button>
                </div>
              </div>
            </div>

            {/* Filtro de Categorias do Menu Lateral com Contador Ativos/Total */}
            <div className="flex flex-wrap items-center gap-1.5">
              {dynamicCategories.map((cat) => {
                const isActive = activeCategoryTab === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategoryTab(cat.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-amber-400 text-slate-950 shadow-xs font-black'
                        : 'bg-slate-950/70 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800'
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                        isActive
                          ? 'bg-slate-950/20 text-slate-950 font-black'
                          : cat.grantedCount > 0
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {cat.grantedCount}/{cat.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {displayedTreeNodes.length === 0 && (
              <div className="p-6 rounded-xl bg-slate-950/60 border border-slate-800 text-center space-y-2">
                <p className="text-xs font-bold text-slate-300">
                  Nenhuma aba principal encontrada para o filtro selecionado.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategoryTab('TODOS');
                    setPermissionStatusFilter('ALL');
                    setSearchModuleQuery('');
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 cursor-pointer"
                >
                  Mostrar Todas as Abas Principais
                </button>
              </div>
            )}

            {/* Grade Inteligente de Módulos:
                - Módulos recolhidos distribuem-se em 2 colunas compactas e padronizadas (lg:grid-cols-2).
                - Módulos expandidos ocupam automaticamente toda a largura (lg:col-span-2) para exibir nomes completos sem cortes. */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 items-start">
              {displayedTreeNodes.map((rootNode) => {
                const rootState = getTreeNodePermissionState(permissions, rootNode, rootNode);
                const { enabled: rootEnabled, total: rootTotal } = getTreeNodeLeafCounts(permissions, rootNode, rootNode);
                const isSearching = searchModuleQuery.trim().length > 0;
                const isRootExpanded = Boolean(expandedNodeIds[rootNode.id]) || isSearching;
                const modulePerms = normalizeModuleActions(permissions[rootNode.moduleId]);
                const supportedActions = rootNode.supportedActions || getGranularActionsForModule(rootNode.moduleId);
                const childCount = rootNode.children ? rootNode.children.length : 0;

                // Renderizador recursivo de Subabas e Sub-subabas com espaço completo para leitura
                const renderSubNodeRecursive = (subNode: PermissionTreeNode): React.ReactNode => {
                  const subState = getTreeNodePermissionState(permissions, subNode, rootNode);
                  const hasSubChildren = Boolean(subNode.children && subNode.children.length > 0);
                  // Quando o módulo principal é aberto, sub-grupos (ex: Checklists Setoriais) iniciam abertos por padrão, podendo ser recolhidos
                  const isSubExpanded =
                    expandedNodeIds[subNode.id] !== undefined
                      ? Boolean(expandedNodeIds[subNode.id])
                      : true;
                  const { enabled: subEnabled, total: subTotal } = getTreeNodeLeafCounts(permissions, subNode, rootNode);

                  // Caso 1: Sub-seção expansível que possui subitens (ex: Checklists Setoriais -> 5 Checklists, ou Unidades do Almoxarifado)
                  if (hasSubChildren && subNode.children) {
                    return (
                      <div
                        key={subNode.id}
                        className={`col-span-full rounded-xl border transition-all overflow-hidden ${
                          subState === 'FULL'
                            ? 'bg-emerald-950/15 border-emerald-500/35'
                            : subState === 'PARTIAL'
                            ? 'bg-amber-950/15 border-amber-500/40'
                            : 'bg-slate-900/50 border-slate-800'
                        }`}
                      >
                        {/* Cabeçalho da Sub-seção (ex: Checklists Setoriais) */}
                        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-slate-900/80 border-b border-slate-800/70">
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => handleToggleTreeNode(subNode, rootNode)}
                              aria-label={`Alternar permissão de ${subNode.label}`}
                              className={`w-4 h-4 rounded flex items-center justify-center border transition-all shrink-0 cursor-pointer ${
                                subState === 'FULL'
                                  ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                                  : subState === 'PARTIAL'
                                  ? 'bg-amber-400 border-amber-300 text-slate-950'
                                  : 'bg-slate-900 border-slate-600 text-transparent hover:border-slate-400'
                              }`}
                            >
                              {subState === 'FULL' && <Check size={11} strokeWidth={3} />}
                              {subState === 'PARTIAL' && <Minus size={11} strokeWidth={3} />}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedNodeIds(prev => ({
                                  ...prev,
                                  [subNode.id]: !isSubExpanded
                                }))
                              }
                              className="flex items-center gap-2 text-left min-w-0 flex-1 cursor-pointer group"
                            >
                              <span className="text-slate-400 group-hover:text-white transition-colors shrink-0">
                                {isSubExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                              </span>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-black text-white uppercase tracking-wide leading-snug">
                                    {subNode.label}
                                  </span>
                                  <span
                                    className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.2 rounded-md border ${
                                      subState === 'FULL'
                                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                        : subState === 'PARTIAL'
                                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                                        : 'bg-slate-800 text-slate-400 border-slate-700'
                                    }`}
                                  >
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full ${
                                        subState === 'FULL'
                                          ? 'bg-emerald-400'
                                          : subState === 'PARTIAL'
                                          ? 'bg-amber-400'
                                          : 'bg-slate-500'
                                      }`}
                                    />
                                    {subEnabled}/{subTotal} opções liberadas
                                  </span>
                                </div>
                                {subNode.description && (
                                  <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                                    {subNode.description}
                                  </p>
                                )}
                              </div>
                            </button>
                          </div>

                          {/* Controles rápidos de Opções */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setPermissions(prev => togglePermissionTreeNode(prev, subNode, rootNode, true))
                              }
                              disabled={subState === 'FULL'}
                              className="px-2 py-0.5 text-[10px] font-bold rounded bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 text-emerald-300 border border-emerald-500/30 cursor-pointer disabled:cursor-default transition-colors"
                            >
                              Liberar todas as opções
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPermissions(prev => togglePermissionTreeNode(prev, subNode, rootNode, false))
                              }
                              disabled={subState === 'NONE'}
                              className="px-2 py-0.5 text-[10px] font-bold rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300 border border-slate-700 cursor-pointer disabled:cursor-default transition-colors"
                            >
                              Bloquear opções
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedNodeIds(prev => ({
                                  ...prev,
                                  [subNode.id]: !isSubExpanded
                                }))
                              }
                              className="px-2 py-0.5 text-[10px] font-semibold rounded bg-slate-800/80 hover:bg-slate-700 text-slate-300 cursor-pointer transition-colors"
                            >
                              {isSubExpanded ? 'Recolher' : 'Expandir'}
                            </button>
                          </div>
                        </div>

                        {/* Opções organizadas em grade responsiva com nomes completos */}
                        {isSubExpanded && (
                          <div className="p-2.5 bg-slate-950/60 space-y-2">
                            <button
                              type="button"
                              onClick={() => handleToggleTreeNode(subNode, rootNode)}
                              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 cursor-pointer transition-colors"
                            >
                              <span
                                className={`w-4 h-4 rounded flex items-center justify-center border transition-all shrink-0 ${
                                  subState === 'FULL'
                                    ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                                    : subState === 'PARTIAL'
                                    ? 'bg-amber-400 border-amber-300 text-slate-950'
                                    : 'bg-slate-950 border-slate-600 text-transparent'
                                }`}
                              >
                                {subState === 'FULL' && <Check size={11} strokeWidth={3} />}
                                {subState === 'PARTIAL' && <Minus size={11} strokeWidth={3} />}
                              </span>
                              <span>Liberar todas as opções</span>
                            </button>

                            <div
                              className={`grid grid-cols-1 gap-2 ${
                                subNode.children.length === 2
                                  ? 'sm:grid-cols-2'
                                  : 'sm:grid-cols-2 lg:grid-cols-3'
                              }`}
                            >
                              {subNode.children.map(grandChild => renderSubNodeRecursive(grandChild))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  }

                  // Caso 2: Subaba ou Sub-subaba folha individual (apresentação limpa, sem texto cortado e sem badges redundantes)
                  const isAllowed = subState === 'FULL';
                  return (
                    <div
                      key={subNode.id}
                      onClick={() => handleToggleTreeNode(subNode, rootNode)}
                      role="checkbox"
                      aria-checked={isAllowed}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === ' ' || e.key === 'Enter') {
                          e.preventDefault();
                          handleToggleTreeNode(subNode, rootNode);
                        }
                      }}
                      className={`group flex items-start justify-between gap-2.5 p-2.5 rounded-lg border transition-all cursor-pointer select-none ${
                        isAllowed
                          ? 'bg-emerald-500/[0.08] border-emerald-500/35 hover:border-emerald-500/55'
                          : 'bg-slate-900/55 border-slate-800/90 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <span
                          className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border transition-all shrink-0 ${
                            isAllowed
                              ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                              : 'bg-slate-950 border-slate-600 text-transparent group-hover:border-slate-400'
                          }`}
                        >
                          {isAllowed && <Check size={11} strokeWidth={3} />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <span
                            className={`block text-xs font-bold leading-snug break-words ${
                              isAllowed ? 'text-white' : 'text-slate-300 group-hover:text-white'
                            }`}
                          >
                            {subNode.label}
                          </span>
                          {subNode.description && (
                            <span className="block text-[11px] text-slate-400 leading-relaxed break-words mt-0.5">
                              {subNode.description}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Indicador discreto de status (Verde = Liberado, Cinza = Bloqueado) */}
                      <span
                        title={isAllowed ? 'Acesso liberado' : 'Acesso bloqueado'}
                        className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                          isAllowed ? 'bg-emerald-400 shadow-xs shadow-emerald-400/50' : 'bg-slate-600'
                        }`}
                      />
                    </div>
                  );
                };

                return (
                  <div
                    key={rootNode.id}
                    className={`rounded-xl border transition-all overflow-hidden ${
                      isRootExpanded ? 'lg:col-span-2' : 'lg:col-span-1'
                    } ${
                      rootState === 'FULL'
                        ? 'bg-slate-950/95 border-emerald-500/40 shadow-xs'
                        : rootState === 'PARTIAL'
                        ? 'bg-slate-950/95 border-amber-500/45 shadow-xs'
                        : 'bg-slate-950/60 border-slate-800/90 hover:border-slate-700'
                    }`}
                  >
                    {/* Cabeçalho Padronizado do Módulo Principal */}
                    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between px-3.5 py-3 gap-2.5">
                      <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                        {/* Checkbox Geral do Módulo (Verde = Liberado, Amarelo = Parcial, Cinza = Bloqueado) */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleTreeNode(rootNode, rootNode);
                          }}
                          aria-label={`Alternar todas as permissões do módulo ${rootNode.label}`}
                          title={
                            rootState === 'FULL'
                              ? 'Clique para bloquear todo o módulo'
                              : 'Clique para liberar todo o módulo e suas subabas'
                          }
                          className={`mt-0.5 sm:mt-0 w-4.5 h-4.5 rounded-md flex items-center justify-center border transition-all shrink-0 cursor-pointer ${
                            rootState === 'FULL'
                              ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                              : rootState === 'PARTIAL'
                              ? 'bg-amber-400 border-amber-300 text-slate-950'
                              : 'bg-slate-900 border-slate-600 text-transparent hover:border-slate-400'
                          }`}
                        >
                          {rootState === 'FULL' && <Check size={12} strokeWidth={3} />}
                          {rootState === 'PARTIAL' && <Minus size={12} strokeWidth={3} />}
                        </button>

                        {/* Título e Descrição do Módulo (clique expande/recolhe) */}
                        <button
                          type="button"
                          onClick={() => handleToggleExpandNode(rootNode.id)}
                          className="flex items-start sm:items-center gap-2 min-w-0 flex-1 text-left cursor-pointer group"
                        >
                          <span className="mt-0.5 sm:mt-0 p-1 rounded-md bg-slate-900 border border-slate-800 text-slate-300 group-hover:text-amber-400 group-hover:border-amber-500/40 transition-colors shrink-0">
                            {isRootExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs sm:text-[13px] font-black text-white uppercase tracking-wide leading-snug break-words group-hover:text-amber-300 transition-colors">
                                {rootNode.label}
                              </span>
                              {activeCategoryTab === 'TODOS' && (
                                <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-slate-900 text-slate-400 border border-slate-800">
                                  {rootNode.groupLabel}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 leading-snug break-words mt-0.5">
                              {rootNode.description}
                            </p>
                          </div>
                        </button>
                      </div>

                      {/* Indicador Discreto de Status + Controles do Módulo */}
                      <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                        {/* Indicador de Status Consistente (Verde / Amarelo / Cinza) */}
                        <span
                          className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                            rootState === 'FULL'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : rootState === 'PARTIAL'
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                              : 'bg-slate-900 text-slate-400 border-slate-800'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              rootState === 'FULL'
                                ? 'bg-emerald-400'
                                : rootState === 'PARTIAL'
                                ? 'bg-amber-400'
                                : 'bg-slate-500'
                            }`}
                          />
                          <span>
                            {rootState === 'FULL'
                              ? `Liberado (${rootEnabled}/${rootTotal})`
                              : rootState === 'PARTIAL'
                              ? `Parcial (${rootEnabled}/${rootTotal})`
                              : 'Bloqueado'}
                          </span>
                        </span>

                        {/* Quando expandido, exibe controles diretos de Liberar tudo / Bloquear tudo */}
                        {isRootExpanded && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setPermissions(prev => togglePermissionTreeNode(prev, rootNode, rootNode, true))
                              }
                              disabled={rootState === 'FULL'}
                              className="px-2 py-1 text-[10px] font-bold rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 text-emerald-300 border border-emerald-500/30 cursor-pointer disabled:cursor-default transition-colors"
                            >
                              Liberar tudo
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPermissions(prev => togglePermissionTreeNode(prev, rootNode, rootNode, false))
                              }
                              disabled={rootState === 'NONE'}
                              className="px-2 py-1 text-[10px] font-bold rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300 border border-slate-700 cursor-pointer disabled:cursor-default transition-colors"
                            >
                              Bloquear tudo
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => handleToggleExpandNode(rootNode.id)}
                          className="px-2 py-1 text-[10px] font-bold rounded-md bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 cursor-pointer transition-colors"
                        >
                          {isRootExpanded ? 'Recolher' : `Opções (${childCount})`}
                        </button>
                      </div>
                    </div>

                    {/* Área Expansível: Opções da Aba Principal + Permissões de Operação */}
                    {isRootExpanded && (
                      <div className="p-3.5 border-t border-slate-800/90 bg-slate-950/70 space-y-3.5 animate-in fade-in duration-150">
                        {/* 1. Opções da Aba Principal */}
                        {rootNode.children && rootNode.children.length > 0 && (
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[10px] font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                                <Layers size={12} className="text-amber-400" />
                                Opções ({rootEnabled} de {rootTotal} liberadas)
                              </span>

                              <button
                                type="button"
                                onClick={() => handleToggleTreeNode(rootNode, rootNode)}
                                className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 cursor-pointer transition-colors"
                              >
                                <span
                                  className={`w-4 h-4 rounded flex items-center justify-center border transition-all shrink-0 ${
                                    rootState === 'FULL'
                                      ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                                      : rootState === 'PARTIAL'
                                      ? 'bg-amber-400 border-amber-300 text-slate-950'
                                      : 'bg-slate-950 border-slate-600 text-transparent'
                                  }`}
                                >
                                  {rootState === 'FULL' && <Check size={11} strokeWidth={3} />}
                                  {rootState === 'PARTIAL' && <Minus size={11} strokeWidth={3} />}
                                </span>
                                <span>Liberar todas as opções</span>
                              </button>
                            </div>

                            {/* Grade adaptativa: se tiver apenas 2 opções usa 2 colunas; se tiver mais usa até 3 colunas */}
                            <div
                              className={`grid grid-cols-1 gap-2 ${
                                rootNode.children.length === 2
                                  ? 'sm:grid-cols-2'
                                  : 'sm:grid-cols-2 lg:grid-cols-3'
                              }`}
                            >
                              {rootNode.children.map(subNode => renderSubNodeRecursive(subNode))}
                            </div>
                          </div>
                        )}

                        {/* 2. Permissões de Operação no Módulo (pílulas compactas e alinhadas) */}
                        <div className="pt-2.5 border-t border-slate-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5 shrink-0">
                            <ShieldCheck size={12} className="text-emerald-400" />
                            Operações permitidas:
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5 flex-1 sm:justify-end">
                            {supportedActions.map((action) => {
                              const isChecked = modulePerms.includes(action.id as PermissionAction);
                              const isDefault = isActionDefaultInRole(rootNode.moduleId, action.id as PermissionAction);

                              return (
                                <label
                                  key={action.id}
                                  title={action.description || action.label}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-all select-none ${
                                    isChecked
                                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                                      : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => handleToggleAction(rootNode.moduleId, action.id as PermissionAction)}
                                    className="w-3.5 h-3.5 rounded border-slate-700 text-emerald-500 focus:ring-emerald-500 cursor-pointer bg-slate-950 shrink-0"
                                  />
                                  <span>{action.label}</span>
                                  {isDefault && (
                                    <span className="text-[9px] font-normal text-slate-400">
                                      (padrão)
                                    </span>
                                  )}
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          )}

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
                      + Abas Principais Liberadas ({permissionChanges.addedModules.length}):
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
                      - Abas Principais Bloqueadas ({permissionChanges.removedModules.length}):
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
                      ~ Opções e Permissões Modificadas ({permissionChanges.modifiedModules.length}):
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
                    Nenhuma alteração detectada nas abas principais e opções.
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

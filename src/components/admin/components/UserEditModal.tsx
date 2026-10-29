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
  Crown,
  KeyRound,
  Wrench,
  Copy,
  UserCheck,
  Truck,
  Scale,
  Warehouse,
  FlaskConical,
  FileSpreadsheet,
  ClipboardCheck,
  Sparkles,
  Receipt,
  Plane
} from 'lucide-react';
import { Card, Spinner } from '../../ui';
import { AppUser, UserRole, UserPermissions, PermissionAction } from '../../../types';
import { SYSTEM_MODULES, ROLE_DEFAULT_PERMISSIONS, ROLE_DISPLAY_NAMES } from '../../../rbac';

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

const BASE_ACTIONS: { id: PermissionAction; label: string }[] = [
  { id: 'view', label: 'Visualizar' },
];

const getModuleActions = (modId: string): { id: PermissionAction; label: string }[] => {
  if (modId === 'horas_extras') {
    return [
      { id: 'view', label: 'Visualizar' },
      { id: 'validate', label: 'Validar' }
    ];
  }
  if (modId === 'rdv') {
    return [
      { id: 'view', label: 'Visualizar / Registrar' },
      { id: 'validate', label: 'Validar Pagamento' }
    ];
  }
  return BASE_ACTIONS;
};

export const UserEditModal: React.FC<UserEditModalProps> = ({
  isOpen,
  onClose,
  user,
  allUsers = [],
  onSave,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isForceReset, setIsForceReset] = useState(false);
  const [role, setRole] = useState<UserRole>('requester');
  const [status, setStatus] = useState<'Ativo' | 'Inativo'>('Ativo');
  const [permissions, setPermissions] = useState<UserPermissions>({});
  const [isSaving, setIsSaving] = useState(false);
  const [selectedTemplateUserId, setSelectedTemplateUserId] = useState<string>('');
  const [activeCategoryTab, setActiveCategoryTab] = useState<string>('TODOS');
  const [rdvViajante, setRdvViajante] = useState<boolean>(false);
  const [rdvFinanceiro, setRdvFinanceiro] = useState<boolean>(false);

  const getInitialPermissionsForRole = (r: UserRole): UserPermissions => {
    const defaults: UserPermissions = {};
    const allowedModules = ROLE_DEFAULT_PERMISSIONS[r] || [];
    allowedModules.forEach((mod) => {
      const actions: PermissionAction[] = ['view'];
      if (mod === 'horas_extras' && r === 'admin') {
        actions.push('validate');
      }
      defaults[mod] = actions;
    });

    // Garante que o checklist da função específica esteja ativo por padrão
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
        setUsername(user.username || '');
        setRole(user.role || 'requester');
        setStatus(user.status || 'Ativo');

        let initialPerms: UserPermissions = {};
        if (user.permissions !== undefined && user.permissions !== null && Object.keys(user.permissions).length > 0) {
          initialPerms = { ...user.permissions };
        } else {
          initialPerms = getInitialPermissionsForRole(user.role || 'requester');
        }

        // Se o usuário possui função com checklist nativo mas nenhum checklist específico estava marcado:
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
        setPassword('');
        setIsForceReset(Boolean(user.forcePasswordChange));

        if (user.rdvAccess) {
          setRdvViajante(Boolean(user.rdvAccess.viajante));
          setRdvFinanceiro(Boolean(user.rdvAccess.financeiro));
        } else {
          const isFin = user.role === 'admin' || user.role === 'control' || user.role === 'qualidade';
          const isTrav = user.role === 'admin' || !isFin;
          setRdvViajante(isTrav);
          setRdvFinanceiro(isFin);
        }
      } else {
        setUsername('');
        setRole('requester');
        setStatus('Ativo');
        setPermissions(getInitialPermissionsForRole('requester'));
        setPassword('0000');
        setIsForceReset(true);
        setRdvViajante(true);
        setRdvFinanceiro(false);
      }
    }
  }, [isOpen, user]);

  // Contagem dinâmica de módulos concedidos
  const grantedModulesCount = useMemo(() => {
    return Object.keys(permissions).filter((k) => (permissions[k] || []).length > 0).length;
  }, [permissions]);

  const activeChecklistsCount = useMemo(() => {
    return CHECKLIST_DEFINITIONS.filter((c) => (permissions[c.id] || []).length > 0).length;
  }, [permissions]);

  // Lista de outros usuários disponíveis como modelo
  const modelUsers = useMemo(() => {
    return allUsers.filter(u => !user || u.id !== user.id);
  }, [allUsers, user]);

  const getModuleSection = (mod: typeof SYSTEM_MODULES[0]): string => {
    if (mod.id === 'almoxarifado' || mod.id === 'almoxarifado_armazem' || mod.id === 'almoxarifado_embalagem' || mod.id === 'almoxarifado_administrativo') {
      return 'Almoxarifado';
    }
    if (mod.category === 'Gestão') return 'Gestão';
    if (mod.category === 'Operações') return 'Operações';
    if (mod.category.includes('Manutenção') || mod.category.includes('Qualidade')) return 'Manutenção';
    return 'Administração';
  };

  const displayedModules = useMemo(() => {
    const nonChecklistModules = SYSTEM_MODULES.filter(m => !CHECKLIST_MODULE_IDS.has(m.id));
    if (activeCategoryTab === 'TODOS') return nonChecklistModules;
    return nonChecklistModules.filter(m => getModuleSection(m) === activeCategoryTab);
  }, [activeCategoryTab]);

  if (!isOpen) return null;

  const handleRoleChange = (newRole: UserRole) => {
    setRole(newRole);
    setPermissions(getInitialPermissionsForRole(newRole));
  };

  const handleToggleChecklist = (checklistId: string) => {
    setPermissions((prev) => {
      const next = { ...prev };
      const current = prev[checklistId] || [];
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
        CHECKLIST_DEFINITIONS.forEach((c) => {
          next[c.id] = ['view'];
        });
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
      CHECKLIST_DEFINITIONS.forEach((c) => {
        next[c.id] = ['view'];
      });
      return next;
    });
  };

  const handleClearAllChecklists = () => {
    setPermissions((prev) => {
      const next = { ...prev };
      CHECKLIST_DEFINITIONS.forEach((c) => {
        delete next[c.id];
      });
      return next;
    });
  };

  const handleSetTemporaryPassword = () => {
    setPassword('0000');
    setIsForceReset(true);
  };

  const handlePermissionChange = (module: string, action: PermissionAction) => {
    setPermissions((prev) => {
      const modulePerms = prev[module] || [];
      const hasPerm = modulePerms.includes(action);

      let newModulePerms: PermissionAction[];
      if (hasPerm) {
        if (module === 'rdv' && action === 'view') {
          newModulePerms = modulePerms.filter((p) => p !== 'view' && p !== 'create');
        } else {
          newModulePerms = modulePerms.filter((p) => p !== action);
        }
      } else {
        if (module === 'rdv' && action === 'view') {
          const combined = new Set([...modulePerms, 'view' as PermissionAction, 'create' as PermissionAction]);
          newModulePerms = Array.from(combined);
        } else {
          newModulePerms = [...modulePerms, action];
        }
      }

      const next = { ...prev };
      if (newModulePerms.length === 0) {
        delete next[module];
      } else {
        next[module] = newModulePerms;
      }
      return next;
    });
  };

  const handleSelectAllModules = () => {
    const all: UserPermissions = {};
    SYSTEM_MODULES.forEach((m) => {
      const actions: PermissionAction[] = ['view'];
      if (m.id === 'horas_extras') {
        actions.push('validate');
      }
      all[m.id] = actions;
    });
    setPermissions(all);
  };

  const handleDeselectAllModules = () => {
    setPermissions({});
  };

  const handleApplyTemplateUser = (templateUserId: string) => {
    setSelectedTemplateUserId(templateUserId);
    if (!templateUserId) return;
    const target = allUsers.find(u => u.id === templateUserId);
    if (target && target.permissions) {
      // Clona perfeitamente as permissões do usuário modelo
      const cloned: UserPermissions = JSON.parse(JSON.stringify(target.permissions));
      setPermissions(cloned);
    }
  };

  // Categorização inteligente dos módulos sem o caractere '&'
  const MODULE_CATEGORIES: { id: string; label: string }[] = [
    { id: 'TODOS', label: 'Todos os Módulos' },
    { id: 'Almoxarifado', label: 'Almoxarifado' },
    { id: 'Operações', label: 'Operações e Rebenefício' },
    { id: 'Gestão', label: 'Gestão e Pessoal' },
    { id: 'Manutenção', label: 'Operações Manutenção' }
  ];

  const handleSelectTabModules = () => {
    setPermissions(prev => {
      const next = { ...prev };
      displayedModules.forEach(m => {
        const actions: PermissionAction[] = ['view'];
        if (m.id === 'horas_extras') {
          actions.push('validate');
        }
        next[m.id] = actions;
      });
      return next;
    });
  };

  const handleDeselectTabModules = () => {
    setPermissions(prev => {
      const next = { ...prev };
      displayedModules.forEach(m => {
        delete next[m.id];
      });
      return next;
    });
  };

  const handleResetToRoleDefaults = () => {
    setPermissions(getInitialPermissionsForRole(role));
  };

  const toggleAllForModule = (module: string) => {
    setPermissions((prev) => {
      const modulePerms = prev[module] || [];
      const moduleActions = getModuleActions(module);
      const allActionIds = moduleActions.map((a) => a.id);
      const isAnyActive = modulePerms.length > 0;
      
      const next = { ...prev };
      if (isAnyActive) {
        delete next[module];
      } else {
        next[module] = allActionIds;
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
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
    const targetEmail = user?.email || (cleanUsername.toLowerCase().replace(/\s+/g, '.') + '@caprinexus.local');

    if (!user) {
      const isDuplicate = allUsers.some(u => 
        (u.username && u.username.toLowerCase().trim() === cleanUsername.toLowerCase()) ||
        (u.email && u.email.toLowerCase().trim() === targetEmail.toLowerCase().trim())
      );
      if (isDuplicate) {
        alert(`O colaborador "${cleanUsername}" já está cadastrado no sistema.`);
        return;
      }
    }

    setIsSaving(true);
    try {
      const isTemp = password === '0000' || isForceReset;
      await onSave({
        username: cleanUsername,
        email: targetEmail,
        role,
        status: status || 'Ativo',
        password: password || undefined,
        forcePasswordChange: isTemp,
        useCustomPermissions: true,
        permissions,
        rdvAccess: {
          viajante: rdvViajante,
          financeiro: rdvFinanceiro
        }
      });
      onClose();
    } catch (err: any) {
      console.error(err);
      alert('Erro ao salvar usuário: ' + (err.message || 'Falha na gravação'));
    } finally {
      setIsSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-xs animate-in fade-in duration-150">
      <Card className="w-full max-w-4xl max-h-[92vh] flex flex-col p-0 overflow-hidden shadow-2xl border border-slate-700 bg-slate-900 text-slate-100 animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-950/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
              {user ? <Shield size={22} /> : <UserPlus size={22} />}
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-white uppercase tracking-wide">
                {user ? `Editar Colaborador • ${user.username}` : 'Novo Colaborador / Usuário'}
              </h3>
              <p className="text-xs text-slate-400">
                {user
                  ? 'Ajuste os dados de cadastro e permissões de acesso aos módulos.'
                  : 'Preencha o nome e conceda os acessos necessários para o colaborador.'}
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6 custom-scroll">
          {/* Dados Principais Simplificados */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                Nome de Usuário / Colaborador <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ex: primeiro.sobrenome ou Nome"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                Status do Colaborador
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'Ativo' | 'Inativo')}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 cursor-pointer"
              >
                <option value="Ativo">Ativo</option>
                <option value="Inativo">Inativo</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                Perfil de Acesso Base <span className="text-rose-500">*</span>
              </label>
              <select
                value={role}
                onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 cursor-pointer"
              >
                {Object.entries(ROLE_DISPLAY_NAMES).map(([rKey, rLabel]) => (
                  <option key={rKey} value={rKey} className="bg-slate-900 text-white">
                    {rLabel}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                {user ? 'Senha de Acesso (em branco = manter)' : 'Senha Provisória'}
                {!user && <span className="text-rose-500"> *</span>}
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 font-mono"
                  />
                  <Lock size={16} className="absolute right-3.5 top-3 text-slate-500" />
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
                      Exige nova senha
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* SEÇÃO: ACESSOS AO RDV (RELATÓRIO DE DESPESAS DE VIAGEM) */}
          {/* ========================================================================= */}
          <div className="pt-4 border-t border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/30 shrink-0">
                  <Receipt size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-black text-white uppercase tracking-wider">
                      Acessos ao RDV
                    </h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-slate-800 text-slate-300 border-slate-700">
                      {rdvViajante && rdvFinanceiro
                        ? 'Viajante e Financeiro'
                        : rdvViajante
                        ? 'Viajante'
                        : rdvFinanceiro
                        ? 'Financeiro'
                        : 'Nenhum perfil selecionado'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Defina os perfis de acesso do colaborador no módulo RDV (Relatório de Despesas de Viagem).
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Opção 1: Viajante */}
              <label
                className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 select-none ${
                  rdvViajante
                    ? 'bg-rose-500/10 border-rose-500/40 text-white ring-1 ring-rose-500/30'
                    : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <input
                  type="checkbox"
                  checked={rdvViajante}
                  onChange={(e) => setRdvViajante(e.target.checked)}
                  className="sr-only"
                />
                <div
                  className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border mt-0.5 transition-colors ${
                    rdvViajante
                      ? 'bg-rose-500 border-rose-500 text-white shadow-xs'
                      : 'border-slate-700 bg-slate-900'
                  }`}
                >
                  {rdvViajante && <Check size={13} strokeWidth={3} />}
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-rose-300">
                      <Plane size={13} />
                      <span>Viajante</span>
                    </div>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                      Prestação de Contas
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    Define que o colaborador pode acessar as viagens às quais está associado e gerenciar seus próprios RDVs e despesas, conforme as permissões existentes.
                  </p>
                </div>
              </label>

              {/* Opção 2: Financeiro */}
              <label
                className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 select-none ${
                  rdvFinanceiro
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-white ring-1 ring-emerald-500/30'
                    : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <input
                  type="checkbox"
                  checked={rdvFinanceiro}
                  onChange={(e) => setRdvFinanceiro(e.target.checked)}
                  className="sr-only"
                />
                <div
                  className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border mt-0.5 transition-colors ${
                    rdvFinanceiro
                      ? 'bg-emerald-500 border-emerald-500 text-white shadow-xs'
                      : 'border-slate-700 bg-slate-900'
                  }`}
                >
                  {rdvFinanceiro && <Check size={13} strokeWidth={3} />}
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-emerald-300">
                      <Receipt size={13} />
                      <span>Financeiro</span>
                    </div>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      Auditoria e Conferência
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    Define que o colaborador pode consultar, conferir e auditar os RDVs e as despesas autorizadas para sua função.
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Controle de Acesso por Módulo */}
          <div className="pt-4 border-t border-slate-800 space-y-4">
            {/* Linha de Clonagem de Usuário Modelo (Operador Modelo) */}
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
                    Selecione um colaborador já configurado para clonar os mesmos módulos e acessos liberados.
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
                    const count = Object.keys(m.permissions || {}).filter(k => (m.permissions?.[k] || []).length > 0).length;
                    return (
                      <option key={m.id} value={m.id} className="bg-slate-900 text-white">
                        {m.username || m.email} ({count} módulos)
                      </option>
                    );
                  })}
                </select>
                {selectedTemplateUserId && (
                  <span className="text-[11px] font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/30">
                    Copiado!
                  </span>
                )}
              </div>
            </div>

            {/* Cabeçalho de Status e Ações Globais */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0">
                  <Layers size={18} />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white uppercase tracking-wider">
                    Controle de Acesso por Módulo
                  </h4>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-amber-500/10 text-amber-300 border-amber-500/30">
                      {grantedModulesCount} de {SYSTEM_MODULES.length} módulos liberados
                    </span>
                    <span className="text-[11px] text-slate-400 hidden sm:inline">
                      {role === 'admin' ? '(Acesso Administrativo)' : '(Permissões Customizadas)'}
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
                >
                  Padrões do Papel
                </button>
              </div>
            </div>

            {/* Abas de Categorias dos Módulos (Sem o caractere '&') */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800 pb-2">
              {MODULE_CATEGORIES.map((cat) => {
                const isActive = activeCategoryTab === cat.id;
                const catCount = cat.id === 'TODOS'
                  ? SYSTEM_MODULES.length
                  : SYSTEM_MODULES.filter(m => getModuleSection(m) === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategoryTab(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-amber-400 text-slate-950 shadow-md font-black'
                        : 'bg-slate-950/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800'
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      isActive ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-800 text-slate-400'
                    }`}>
                      {catCount}
                    </span>
                  </button>
                );
              })}

              {activeCategoryTab !== 'TODOS' && (
                <div className="ml-auto flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSelectTabModules}
                    className="text-[10px] font-bold text-amber-400 hover:underline cursor-pointer"
                  >
                    Marcar Esta Aba
                  </button>
                  <span className="text-slate-600">|</span>
                  <button
                    type="button"
                    onClick={handleDeselectTabModules}
                    className="text-[10px] font-bold text-slate-400 hover:underline cursor-pointer"
                  >
                    Desmarcar Esta Aba
                  </button>
                </div>
              )}
            </div>

            {/* Grid de Módulos (Filtrado por Aba Selecionada) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {displayedModules.map((mod) => {
                const modulePerms = permissions[mod.id] || [];
                const moduleActions = getModuleActions(mod.id);
                const allSelected = moduleActions.every((a) => modulePerms.includes(a.id));
                const someSelected = moduleActions.some((a) => modulePerms.includes(a.id));
                const isHe = mod.id === 'horas_extras';
                const isRdv = mod.id === 'rdv';

                return (
                  <div
                    key={mod.id}
                    className={`p-3.5 rounded-xl border transition-all ${
                      someSelected
                        ? 'bg-slate-950/70 border-slate-700 shadow-xs'
                        : 'bg-slate-950/30 border-slate-800/80 opacity-70'
                    } ${isHe ? 'ring-1 ring-amber-500/30 md:col-span-2 bg-slate-950/90' : ''}`}
                  >
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
                      <div className="flex items-center gap-2">
                        <div>
                          <span className="text-xs font-black text-white uppercase tracking-wider block">
                            {mod.label}
                          </span>
                          <span className="text-[10px] text-slate-400">{mod.category}</span>
                        </div>
                        {isHe && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                            <ShieldCheck size={11} /> Controle RH
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleAllForModule(mod.id)}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded cursor-pointer transition-colors ${
                          allSelected
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                            : someSelected
                            ? 'bg-slate-800 text-slate-300'
                            : 'bg-slate-800 text-slate-500 hover:text-slate-300'
                        }`}
                      >
                        {allSelected ? 'Total' : someSelected ? 'Parcial' : 'Nenhum'}
                      </button>
                    </div>

                    <div className={`grid gap-1.5 ${isHe ? 'grid-cols-2' : 'grid-cols-1'}`}>
                      {moduleActions.map((action) => {
                        const isChecked = modulePerms.includes(action.id);
                        const isValidate = action.id === 'validate';
                        return (
                          <label
                            key={action.id}
                            className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-bold cursor-pointer transition-all ${
                              isChecked
                                ? isValidate
                                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200 shadow-xs'
                                  : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                                : 'bg-slate-900/60 border-slate-800 text-slate-500 hover:border-slate-700'
                            }`}
                            title={isValidate ? (isRdv ? 'Permissão financeira para validar e alterar status de pagamento de RDV' : 'Permissão específica para validar e homologar horas extras') : undefined}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handlePermissionChange(mod.id, action.id)}
                              className="sr-only"
                            />
                            <span className="flex items-center gap-1.5">
                              {isValidate && <ShieldCheck size={13} className={isChecked ? 'text-emerald-400' : 'text-slate-500'} />}
                              {action.label}
                            </span>
                            {isChecked ? (
                              <Check size={13} className={isValidate ? 'text-emerald-400' : 'text-amber-400'} />
                            ) : (
                              <Square size={13} className="text-slate-600" />
                            )}
                          </label>
                        );
                      })}
                    </div>

                    {mod.id === 'dashboard' && (
                      <p className="text-[10px] text-slate-400 mt-2 flex items-center gap-1">
                        <span className="text-amber-400/90 font-medium">Dashboard Executivo Global:</span> reúne indicadores consolidados, gráficos de produção e chamados de todos os setores.
                      </p>
                    )}

                    {mod.id === 'em_revisao' && (
                      <p className="text-[10px] text-slate-400 mt-2 flex items-center gap-1">
                        <Wrench size={10} className="text-amber-400" />
                        <span className="text-amber-400/90 font-medium">Módulo Em Revisão:</span> concede acesso ao painel de triagem e recebimento de módulos sob revisão.
                      </p>
                    )}

                    {isHe && (
                      <p className="text-[10px] text-slate-400 mt-2 flex items-center gap-1">
                        <Lock size={10} className="text-emerald-400" />
                        <span className="text-emerald-400/90 font-semibold">Apenas quem tiver a opção "Validar" ativada</span> conseguirá validar os lançamentos de horas extras no sistema.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Checklists Operacionais por Função / Setor */}
          <div className="pt-4 border-t border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                  <ClipboardCheck size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                      Checklists do Pátio
                    </h4>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                      {activeChecklistsCount === 0
                        ? 'Nenhum liberado'
                        : `${activeChecklistsCount} de ${CHECKLIST_DEFINITIONS.length} liberado(s)`}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Defina quais checklists de setor este usuário pode preencher ou visualizar.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleSyncChecklistsWithRole}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition-colors cursor-pointer flex items-center gap-1"
                  title={`Ativar apenas o checklist da função (${ROLE_DISPLAY_NAMES[role] || role})`}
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

            {/* Grid dos 5 Checklists Setoriais */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {CHECKLIST_DEFINITIONS.map((chk) => {
                const isChecked = (permissions[chk.id] || []).length > 0;
                const isRoleMatch = chk.sectorRole === role;
                const IconComp = chk.icon;

                return (
                  <div
                    key={chk.id}
                    onClick={() => handleToggleChecklist(chk.id)}
                    className={`p-3 rounded-xl border transition-all cursor-pointer select-none flex flex-col justify-between ${
                      isChecked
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
                      <div className={`w-4 h-4 rounded flex items-center justify-center border transition-all ${
                        isChecked 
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

          {/* Footer Ações */}
          <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-3">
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
                  <span>Aplicando atualização...</span>
                </>
              ) : (
                <>
                  <Save size={15} />
                  <span>Confirmar Atualização</span>
                </>
              )}
            </button>
          </div>
        </form>
      </Card>
    </div>,
    document.body
  );
};

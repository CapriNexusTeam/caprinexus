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
  UserCheck
} from 'lucide-react';
import { Card, Spinner } from '../../ui';
import { AppUser, UserRole, UserPermissions, PermissionAction } from '../../../types';
import { SYSTEM_MODULES, ROLE_DEFAULT_PERMISSIONS, ROLE_DISPLAY_NAMES } from '../../../rbac';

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
    return defaults;
  };

  useEffect(() => {
    if (isOpen) {
      if (user) {
        setUsername(user.username || '');
        setRole(user.role || 'requester');
        setStatus(user.status || 'Ativo');
        setPermissions(
          user.permissions !== undefined && user.permissions !== null
            ? user.permissions
            : {}
        );
        setPassword('');
        setIsForceReset(Boolean(user.forcePasswordChange));
      } else {
        setUsername('');
        setRole('requester');
        setStatus('Ativo');
        setPermissions({});
        setPassword('0000');
        setIsForceReset(true);
      }
    }
  }, [isOpen, user]);

  // Ranking dinâmico baseado na quantidade de módulos e permissões liberadas
  const grantedModulesCount = useMemo(() => {
    return Object.keys(permissions).filter((k) => (permissions[k] || []).length > 0).length;
  }, [permissions]);

  const accessRank = useMemo(() => {
    if (role === 'admin') {
      return {
        level: 'Nível 5',
        title: 'Administrador Geral',
        badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
        desc: 'Acesso total a todos os módulos e configurações do sistema'
      };
    }
    if (grantedModulesCount >= 18) {
      return {
        level: 'Nível 4',
        title: 'Operação Avançada',
        badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
        desc: `${grantedModulesCount} módulos liberados`
      };
    }
    if (grantedModulesCount >= 8) {
      return {
        level: 'Nível 3',
        title: 'Operação Plena',
        badge: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
        desc: `${grantedModulesCount} módulos liberados`
      };
    }
    if (grantedModulesCount >= 2) {
      return {
        level: 'Nível 2',
        title: 'Operação Básica',
        badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
        desc: `${grantedModulesCount} módulos liberados`
      };
    }
    if (grantedModulesCount === 1) {
      return {
        level: 'Nível 1',
        title: 'Acesso Pontual',
        badge: 'bg-slate-700 text-slate-300 border-slate-600',
        desc: '1 módulo liberado'
      };
    }
    return {
      level: 'Nível 0',
      title: 'Aguardando Liberação',
      badge: 'bg-slate-800 text-slate-400 border-slate-700',
      desc: 'Nenhum módulo operacional'
    };
  }, [role, grantedModulesCount]);

  // Lista de outros usuários disponíveis como modelo
  const modelUsers = useMemo(() => {
    return allUsers.filter(u => !user || u.id !== user.id);
  }, [allUsers, user]);

  const getModuleSection = (mod: typeof SYSTEM_MODULES[0]): string => {
    if (mod.id.startsWith('almoxarifado')) return 'Almoxarifado';
    if (mod.category === 'Gestão') return 'Gestão';
    if (mod.category === 'Operações') return 'Operações';
    return 'Manutenção';
  };

  const displayedModules = useMemo(() => {
    if (activeCategoryTab === 'TODOS') return SYSTEM_MODULES;
    return SYSTEM_MODULES.filter(m => getModuleSection(m) === activeCategoryTab);
  }, [activeCategoryTab]);

  if (!isOpen) return null;

  const handleRoleChange = (newRole: UserRole) => {
    setRole(newRole);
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
        newModulePerms = modulePerms.filter((p) => p !== action);
      } else {
        newModulePerms = [...modulePerms, action];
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
    { id: 'Manutenção', label: 'Manutenção e Qualidade' }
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

    setIsSaving(true);
    try {
      const isTemp = password === '0000' || isForceReset;
      await onSave({
        username: username.trim(),
        email: user?.email || (username.toLowerCase().trim().replace(/\s+/g, '.') + '@caprinexus.local'),
        role,
        status: status || 'Ativo',
        password: password || undefined,
        forcePasswordChange: isTemp,
        useCustomPermissions: true,
        permissions,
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
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${accessRank.badge}`}>
                      {accessRank.level} • {accessRank.title}
                    </span>
                    <span className="text-[11px] text-slate-400 hidden sm:inline">
                      ({accessRank.desc})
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
                            title={isValidate ? 'Permissão específica para validar e homologar horas extras' : undefined}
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
                  <span>Salvando Usuário...</span>
                </>
              ) : (
                <>
                  <Save size={15} />
                  <span>Salvar Dados e Permissões</span>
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

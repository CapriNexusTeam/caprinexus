import React, { useState, useEffect } from 'react';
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
  Crown
} from 'lucide-react';
import { Card, Spinner } from '../../ui';
import { AppUser, UserRole, UserPermissions, PermissionAction } from '../../../types';
import { SYSTEM_MODULES, ROLE_DEFAULT_PERMISSIONS, ROLE_DISPLAY_NAMES } from '../../../rbac';

export interface UserEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AppUser | null;
  existingCargos: string[];
  onSave: (userData: any) => Promise<void>;
}

const BASE_ACTIONS: { id: PermissionAction; label: string }[] = [
  { id: 'view', label: 'Visualizar' },
  { id: 'create', label: 'Criar' },
  { id: 'edit', label: 'Editar' },
  { id: 'delete', label: 'Excluir' },
];

const getModuleActions = (modId: string): { id: PermissionAction; label: string }[] => {
  if (modId === 'horas_extras') {
    return [
      ...BASE_ACTIONS,
      { id: 'validate', label: 'Validar (RH)' }
    ];
  }
  if (modId === 'dashboard') {
    return [
      { id: 'view', label: 'Visualizar' }
    ];
  }
  return BASE_ACTIONS;
};

export const UserEditModal: React.FC<UserEditModalProps> = ({
  isOpen,
  onClose,
  user,
  existingCargos,
  onSave,
}) => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('requester');
  const [cargo, setCargo] = useState('');
  const [dataAdmissao, setDataAdmissao] = useState('');
  const [departamento, setDepartamento] = useState('Armazém');
  const [status, setStatus] = useState<'Ativo' | 'Inativo'>('Ativo');
  const [permissions, setPermissions] = useState<UserPermissions>({});
  const [isSaving, setIsSaving] = useState(false);

  const getInitialPermissionsForRole = (r: UserRole): UserPermissions => {
    const defaults: UserPermissions = {};
    const allowedModules = ROLE_DEFAULT_PERMISSIONS[r] || [];
    allowedModules.forEach((mod) => {
      if (mod === 'dashboard') {
        defaults[mod] = ['view'];
        return;
      }
      const actions: PermissionAction[] = ['view', 'create', 'edit', 'delete'];
      if (mod === 'horas_extras') {
        const isRhDeptOrCargo = 
          (departamento && departamento.toLowerCase().includes('rh')) || 
          (cargo && (cargo.toLowerCase().includes('rh') || cargo.toLowerCase().includes('recursos humanos')));
        if (r === 'admin' || isRhDeptOrCargo) {
          actions.push('validate');
        }
      }
      defaults[mod] = actions;
    });
    return defaults;
  };

  useEffect(() => {
    if (isOpen) {
      if (user) {
        setUsername(user.username || '');
        setEmail(user.email || '');
        setRole(user.role || 'requester');
        setCargo(user.cargo || user.specialty || '');
        setDataAdmissao(user.dataAdmissao || '');
        setDepartamento(user.departamento || 'Armazém');
        setStatus(user.status || 'Ativo');
        setPermissions(
          user.permissions !== undefined && user.permissions !== null
            ? user.permissions
            : {}
        );
        setPassword('');
      } else {
        setUsername('');
        setEmail('');
        setRole('requester');
        setCargo('');
        setDataAdmissao(new Date().toISOString().split('T')[0]);
        setDepartamento('Armazém');
        setStatus('Ativo');
        setPermissions({});
        setPassword('123456');
      }
    }
  }, [isOpen, user]);

  if (!isOpen) return null;

  const handleRoleChange = (newRole: UserRole) => {
    setRole(newRole);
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

      return {
        ...prev,
        [module]: newModulePerms,
      };
    });
  };

  const handleSelectAllModules = () => {
    const all: UserPermissions = {};
    SYSTEM_MODULES.forEach((m) => {
      if (m.id === 'dashboard') {
        all[m.id] = ['view'];
        return;
      }
      const actions: PermissionAction[] = ['view', 'create', 'edit', 'delete'];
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

  const handleResetToRoleDefaults = () => {
    setPermissions(getInitialPermissionsForRole(role));
  };

  const toggleAllForModule = (module: string) => {
    setPermissions((prev) => {
      const modulePerms = prev[module] || [];
      const moduleActions = getModuleActions(module);
      const allActionIds = moduleActions.map((a) => a.id);
      if (modulePerms.length === allActionIds.length) {
        return { ...prev, [module]: [] };
      } else {
        return { ...prev, [module]: allActionIds };
      }
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user && !password) {
      alert('Senha é obrigatória para novos usuários.');
      return;
    }
    if (!user && password.length < 6) {
      alert('A senha deve ter no mínimo 6 caracteres.');
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        username,
        email,
        role,
        cargo: cargo.trim(),
        dataAdmissao: dataAdmissao || undefined,
        departamento: departamento || undefined,
        status: status || 'Ativo',
        password: password || undefined,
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
                {user ? `Editar Colaborador • ${user.username || user.email}` : 'Novo Colaborador / Usuário'}
              </h3>
              <p className="text-xs text-slate-400">
                {user
                  ? 'Ajuste os dados de cadastro, admissão, departamento e matriz de permissões.'
                  : 'Preencha os dados e conceda os acessos necessários para o colaborador.'}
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
          {/* Dados Principais */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                Nome Completo <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ex: João da Silva"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                E-mail Corporativo <span className="text-rose-500">*</span>
              </label>
              <input
                type="email"
                required
                value={email}
                disabled={!!user}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nome@capricorniocoffees.com.br"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${
                  user
                    ? 'bg-slate-950/50 border-slate-800 text-slate-400 cursor-not-allowed'
                    : 'bg-slate-950 border-slate-700 text-white placeholder-slate-500 focus:border-amber-500 focus:ring-1 focus:ring-amber-500'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                Data de Admissão
              </label>
              <input
                type="date"
                value={dataAdmissao}
                onChange={(e) => setDataAdmissao(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                Departamento / Setor
              </label>
              <select
                value={departamento}
                onChange={(e) => setDepartamento(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 cursor-pointer"
              >
                <option value="Armazém">Armazém / Operações</option>
                <option value="Produção">Produção / Rebenefício</option>
                <option value="Manutenção">Manutenção Industrial</option>
                <option value="Qualidade">Qualidade / Laboratório</option>
                <option value="Controladoria">Controladoria</option>
                <option value="Administrativo/RH">Administrativo / RH</option>
                <option value="TI">Tecnologia da Informação</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                Cargo / Função Operacional
              </label>
              <div className="relative">
                <input
                  type="text"
                  list="cargos-list"
                  value={cargo}
                  onChange={(e) => setCargo(e.target.value)}
                  placeholder="Ex: Operador de Empilhadeira, Almoxarife..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 uppercase"
                />
                <datalist id="cargos-list">
                  {existingCargos.map((c, i) => (
                    <option key={i} value={c} />
                  ))}
                </datalist>
              </div>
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
                {user ? 'Redefinir Senha (em branco = manter)' : 'Senha Provisória'}
                {!user && <span className="text-rose-500"> *</span>}
              </label>
              <div className="relative">
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={user ? '••••••••' : 'Mínimo de 6 caracteres (Ex: 123456)'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                />
                <Lock size={16} className="absolute right-3.5 top-3 text-slate-500" />
              </div>
            </div>
          </div>

          {/* Matriz Granular de Permissões */}
          <div className="pt-4 border-t border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <Layers size={17} className="text-amber-400" />
                  Matriz Granular de Acesso por Módulo (RBAC)
                </h4>
                <p className="text-xs text-slate-400 mt-0.5">
                  Controle individualmente quais ações o usuário pode executar em cada área do CAPRI NEXUS.
                </p>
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

            {/* Grid de Módulos */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {SYSTEM_MODULES.map((mod) => {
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

                    <div className={`grid gap-1.5 ${isHe ? 'grid-cols-2 sm:grid-cols-5' : mod.id === 'dashboard' ? 'grid-cols-1' : 'grid-cols-4'}`}>
                      {moduleActions.map((action) => {
                        const isChecked = modulePerms.includes(action.id);
                        const isValidate = action.id === 'validate';
                        return (
                          <label
                            key={action.id}
                            className={`flex flex-col items-center justify-center p-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-all ${
                              isChecked
                                ? isValidate
                                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200 shadow-xs'
                                  : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                                : 'bg-slate-900/60 border-slate-800 text-slate-500 hover:border-slate-700'
                            }`}
                            title={isValidate ? 'Permissão estrita para validar e aprovar horas extras pelo setor de RH' : undefined}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handlePermissionChange(mod.id, action.id)}
                              className="sr-only"
                            />
                            <span className="flex items-center gap-1">
                              {isValidate && <ShieldCheck size={11} className={isChecked ? 'text-emerald-400' : 'text-slate-500'} />}
                              {action.label}
                            </span>
                            {isChecked && (
                              <Check size={11} className={`mt-0.5 ${isValidate ? 'text-emerald-400' : 'text-amber-400'}`} />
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

                    {isHe && (
                      <p className="text-[10px] text-slate-400 mt-2 flex items-center gap-1">
                        <Lock size={10} className="text-emerald-400" />
                        <span className="text-emerald-400/90 font-semibold">Apenas quem tiver a opção "Validar (RH)" ativada</span> conseguirá validar os lançamentos de horas extras no sistema.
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
                  <span>Salvar Dados & Permissões</span>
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

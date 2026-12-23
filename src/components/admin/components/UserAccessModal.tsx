// src/components/admin/components/UserAccessModal.tsx
// Modal oficial de liberação de acessos — Fonte da verdade unificada (Desktop e Mobile idênticos)
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Save,
  ShieldCheck,
  Search,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Lock,
  Copy
} from 'lucide-react';
import { AppUser } from '../../../types';
import {
  NAVIGATION_GROUPS,
  NAVIGATION_CONFIG,
  SPECIAL_CAPABILITIES,
  NavigationItemConfig,
  saveUserAccess,
  isMasterAdmin,
  normalizeNavigationId,
  NON_OPERATIONAL_MODULE_IDS,
  getOperationalModules,
  effectiveAccess,
  extractLegacyUnmappedModules,
  CAPABILITY_PARENT_MODULE
} from '../../../rbac';

interface UserAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AppUser | null;
  currentUser?: AppUser | null;
  allUsers?: AppUser[];
  onSaved?: (updatedUser: AppUser) => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error', title?: string, eventId?: string) => void;
}

export const UserAccessModal: React.FC<UserAccessModalProps> = ({
  isOpen,
  onClose,
  user,
  currentUser,
  allUsers = [],
  onSaved,
  addNotification
}) => {
  const isMaster = user ? isMasterAdmin(user) : false;
  const isAdmin = user ? (user.role === 'admin' || isMaster) : false;

  // Extração inicial alinhada à mesma fonte da verdade da listagem principal (effectiveAccess)
  const initialData = useMemo(() => {
    if (!user) {
      return { allowedModules: [], specialCapabilities: [], legacyModules: [] };
    }
    const access = effectiveAccess(user);
    return {
      allowedModules: getOperationalModules(access.allowedModules),
      specialCapabilities: access.specialCapabilities || [],
      legacyModules: extractLegacyUnmappedModules(user)
    };
  }, [user]);

  const [selectedModules, setSelectedModules] = useState<Set<string>>(new Set(initialData.allowedModules));
  const [selectedCaps, setSelectedCaps] = useState<Set<string>>(new Set(initialData.specialCapabilities));
  const [legacyModules, setLegacyModules] = useState<string[]>(initialData.legacyModules);
  const [searchTerm, setSearchTerm] = useState('');
  // Por padrão, todas as abas/grupos começam FECHADAS (recolhidas). Expandem sob demanda ao clique ou busca.
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [selectedSourceUserId, setSelectedSourceUserId] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);
  const [saveStatus, setSaveStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Detecta se houve alguma alteração em relação aos dados originais (comparação ordenada por valor)
  const hasChanges = useMemo(() => {
    const normSort = (arr: string[]) => Array.from(new Set(arr.map(s => String(s).trim()).filter(Boolean))).sort().join('|');
    if (normSort(legacyModules) !== normSort(initialData.legacyModules)) return true;

    const currentMods = normSort(Array.from(selectedModules));
    const initialMods = normSort(initialData.allowedModules);
    if (currentMods !== initialMods) return true;

    const currentCaps = normSort(Array.from(selectedCaps));
    const initialCaps = normSort(initialData.specialCapabilities || []);
    if (currentCaps !== initialCaps) return true;

    return false;
  }, [selectedModules, selectedCaps, legacyModules, initialData]);

  // Colaboradores disponíveis para clonar/copiar acessos (exclui o próprio usuário sendo editado)
  const copyableUsers = useMemo(() => {
    const currentTargetId = user?.id || '';
    return (allUsers || []).filter(
      (u): u is AppUser => Boolean(u && (u.id || u.username) && (!currentTargetId || u.id !== currentTargetId))
    );
  }, [allUsers, user?.id]);

  // Sincroniza ao abrir ou trocar de usuário
  useEffect(() => {
    if (!user) return;
    const access = effectiveAccess(user);
    setSelectedModules(new Set(getOperationalModules(access.allowedModules)));
    setSelectedCaps(new Set(access.specialCapabilities || []));
    setLegacyModules(extractLegacyUnmappedModules(user));
    setSearchTerm('');
    setExpandedGroups({});
    setSelectedSourceUserId('');
    setSaveStatus(null);
    isSavingRef.current = false;
  }, [user]);

  // Alterna grupo expandido/recolhido
  const toggleGroup = (groupKey: string) => {
    setExpandedGroups(prev => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };

  const handleExpandAll = () => {
    const allExp: Record<string, boolean> = {};
    NAVIGATION_GROUPS.forEach(g => {
      allExp[g.key] = true;
    });
    setExpandedGroups(allExp);
  };

  const handleCollapseAll = () => {
    setExpandedGroups({});
  };

  // Copia os acessos (módulos e capacidades) de outro colaborador selecionado
  const handleCopyFromUser = (sourceUserId: string) => {
    if (!sourceUserId) return;
    const sourceUser = copyableUsers.find(u => u.id === sourceUserId);
    if (!sourceUser) return;

    if (sourceUser.role === 'admin' || isMasterAdmin(sourceUser)) {
      handleSelectAll();
      const feedbackMsg = `Acessos totais de administrador copiados de ${sourceUser.name || sourceUser.username}! Revise os módulos e clique em Salvar Acessos.`;
      setSaveStatus({ type: 'success', message: feedbackMsg });
      addNotification?.(feedbackMsg, 'success');
      setSelectedSourceUserId('');
      return;
    }

    const access = effectiveAccess(sourceUser);
    setSelectedModules(new Set(access.allowedModules));
    setSelectedCaps(new Set(access.specialCapabilities));
    const count = access.allowedModules.length;
    const feedbackMsg = `Acessos de ${sourceUser.name || sourceUser.username} (@${sourceUser.username}) copiados com sucesso (${count} ${count === 1 ? 'módulo' : 'módulos'})! Revise os módulos e clique em Salvar Acessos.`;
    setSaveStatus({ type: 'success', message: feedbackMsg });
    addNotification?.(feedbackMsg, 'success');
    setSelectedSourceUserId('');
  };

  // Retorna os filhos de um item pai
  const getChildrenOf = (parentId: string): NavigationItemConfig[] => {
    return NAVIGATION_CONFIG.filter(item => item.parentId === parentId && item.permissionNode);
  };

  // Alterna módulo individual
  const toggleModule = (moduleItem: NavigationItemConfig) => {
    if (isAdmin) return; // Administrador tem acesso a todos os nós

    const normId = normalizeNavigationId(moduleItem.id);
    const nextSet = new Set(selectedModules);
    const willSelect = !nextSet.has(normId);

    const children = getChildrenOf(moduleItem.id);

    if (willSelect) {
      nextSet.add(normId);
      // Se for pai, seleciona todos os filhos
      if (children.length > 0) {
        children.forEach(c => nextSet.add(normalizeNavigationId(c.id)));
      }
      // Se for filho, garante que o pai também esteja marcado
      if (moduleItem.parentId) {
        nextSet.add(normalizeNavigationId(moduleItem.parentId));
      }
    } else {
      const removedModuleIds = new Set<string>([normId]);
      nextSet.delete(normId);
      // Se for pai, remove os filhos
      if (children.length > 0) {
        children.forEach(c => {
          const childNorm = normalizeNavigationId(c.id);
          nextSet.delete(childNorm);
          removedModuleIds.add(childNorm);
        });
      }
      // Ao desmarcar um módulo, desmarca capacidades dependentes desse módulo para evitar ressurreição
      setSelectedCaps(prevCaps => {
        const nextCaps = new Set(prevCaps);
        for (const [capId, parentMod] of Object.entries(CAPABILITY_PARENT_MODULE)) {
          if (removedModuleIds.has(parentMod)) {
            nextCaps.delete(capId);
          }
        }
        return nextCaps;
      });
      setLegacyModules(prevLegacy =>
        prevLegacy.filter(leg => {
          const root = normalizeNavigationId(String(leg || '').split(':')[0]);
          return !removedModuleIds.has(root);
        })
      );
    }

    setSelectedModules(nextSet);
  };

  // Alterna capacidade especial
  const toggleCapability = (capId: string) => {
    if (isAdmin) return;
    const nextSet = new Set(selectedCaps);
    if (nextSet.has(capId)) {
      nextSet.delete(capId);
    } else {
      nextSet.add(capId);
      const parentModule = CAPABILITY_PARENT_MODULE[capId];
      if (parentModule) {
        setSelectedModules(prevMods => {
          const updatedMods = new Set(prevMods);
          updatedMods.add(normalizeNavigationId(parentModule));
          return updatedMods;
        });
      }
    }
    setSelectedCaps(nextSet);
  };

  // Marcar/Desmarcar todos de um grupo
  const toggleAllInGroup = (groupKey: string, shouldSelect: boolean) => {
    if (isAdmin) return;
    const groupItems = NAVIGATION_CONFIG.filter(item => item.group === groupKey && item.permissionNode);
    const nextSet = new Set(selectedModules);
    const removedModuleIds = new Set<string>();

    groupItems.forEach(item => {
      const norm = normalizeNavigationId(item.id);
      if (shouldSelect) {
        nextSet.add(norm);
      } else {
        nextSet.delete(norm);
        removedModuleIds.add(norm);
      }
    });

    if (!shouldSelect && removedModuleIds.size > 0) {
      setSelectedCaps(prevCaps => {
        const nextCaps = new Set(prevCaps);
        for (const [capId, parentMod] of Object.entries(CAPABILITY_PARENT_MODULE)) {
          if (removedModuleIds.has(parentMod)) {
            nextCaps.delete(capId);
          }
        }
        return nextCaps;
      });
    }

    setSelectedModules(nextSet);
  };

  // Selecionar todos os módulos do sistema
  const handleSelectAll = () => {
    if (isAdmin) return;
    const allIds = NAVIGATION_CONFIG
      .filter(item => item.permissionNode)
      .map(item => normalizeNavigationId(item.id));
    setSelectedModules(new Set(allIds));
  };

  // Limpar todos os módulos
  const handleClearAll = () => {
    if (isAdmin) return;
    setSelectedModules(new Set());
    setSelectedCaps(new Set());
    setLegacyModules([]);
  };

  // Salvar permissões diretamente com Read-After-Write (sempre dispara persistência em PUT /api/users)
  const handleSave = async () => {
    if (isSavingRef.current || isSaving) return;

    isSavingRef.current = true;
    setIsSaving(true);
    setSaveStatus(null);

    try {
      const capsArray = Array.from(selectedCaps);
      const allowedArray = Array.from(new Set([
        ...getOperationalModules(Array.from(selectedModules)),
        ...Array.from(selectedModules).map(m => normalizeNavigationId(m)).filter(Boolean)
      ]));
      const cleanUsername = String(user.username || '').trim().replace(/^@+/, '').toLowerCase();

      const result = await saveUserAccess(
        user.id,
        allowedArray,
        capsArray,
        {
          useCustomPermissions: true,
          username: cleanUsername,
          email: user.email,
          name: user.name,
          displayName: user.displayName,
          role: user.role,
          status: user.status || 'Ativo'
        }
      );

      setSaveStatus({ type: 'success', message: result.message });
      addNotification?.(
        `Acessos de ${user.username || user.name || 'usuário'} atualizados com sucesso.`,
        'success',
        undefined,
        `user-access-update:${user.id}`
      );

      if (onSaved) {
        onSaved(result.user);
      }

      // Fecha após breve feedback
      setTimeout(() => {
        onClose();
      }, 700);
    } catch (err: any) {
      const msg = err?.message || 'Falha ao salvar acessos.';
      setSaveStatus({ type: 'error', message: msg });
      addNotification?.(msg, 'error');
    } finally {
      setIsSaving(false);
      isSavingRef.current = false;
    }
  };

  // Módulos filtrados pela busca
  const filteredGroups = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    return NAVIGATION_GROUPS.map(group => {
      // Itens principais do grupo (sem parentId ou itens do topo)
      const groupItems = NAVIGATION_CONFIG.filter(
        item => item.group === group.key && item.permissionNode && !item.parentId
      );

      if (!term) return { ...group, items: groupItems };

      const matchingItems = groupItems.filter(item => {
        const matchTitle = item.label.toLowerCase().includes(term);
        const matchRoute = item.route.toLowerCase().includes(term);
        const children = getChildrenOf(item.id);
        const matchChildren = children.some(c => c.label.toLowerCase().includes(term));
        return matchTitle || matchRoute || matchChildren;
      });

      return { ...group, items: matchingItems };
    }).filter(group => group.items.length > 0);
  }, [searchTerm]);

  const operationalSelectedCount = useMemo(() => {
    return getOperationalModules(Array.from(selectedModules)).length;
  }, [selectedModules]);

  if (!isOpen || !user) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden text-slate-800 dark:text-slate-100"
        onClick={e => e.stopPropagation()}
      >
        {/* CABEÇALHO DO MODAL */}
        <div className="p-4 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 bg-slate-50/70 dark:bg-slate-950/40">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-500 border border-amber-500/20 shrink-0">
              <ShieldCheck size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  Editar Acessos
                </h2>
                {isAdmin && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                    Administrador (Acesso Total)
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Usuário: <strong className="text-slate-800 dark:text-slate-200 font-bold">{user.name || user.username}</strong>
                <span className="font-mono text-amber-600 dark:text-amber-400 ml-1.5">(@{user.username})</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            aria-label="Fechar modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* BARRA DE BUSCA E CONTROLES RÁPIDOS */}
        <div className="p-3 sm:p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 bg-white dark:bg-slate-900">
          {/* Busca em tempo real */}
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-2.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Pesquisar módulo por nome..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* Ações de Seleção Rápida e Controle de Abas */}
          {!isAdmin && (
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={handleSelectAll}
                className="px-2.5 py-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 rounded-lg transition border border-amber-500/30 cursor-pointer"
              >
                Liberar Todos
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="px-2.5 py-1.5 text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                Bloquear Todos
              </button>
              <button
                type="button"
                onClick={handleExpandAll}
                className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition border border-slate-200 dark:border-slate-700 cursor-pointer"
                title="Expandir todas as abas"
              >
                Expandir Abas
              </button>
              <button
                type="button"
                onClick={handleCollapseAll}
                className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition border border-slate-200 dark:border-slate-700 cursor-pointer"
                title="Recolher todas as abas"
              >
                Recolher Abas
              </button>
            </div>
          )}

          {/* Contador de selecionados */}
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 shrink-0 self-center">
            Liberados: <span className="font-mono text-amber-500 font-black">{operationalSelectedCount}</span> {operationalSelectedCount === 1 ? 'módulo' : 'módulos'}
          </div>
        </div>

        {/* RECURSO: COPIAR ACESSOS DE OUTRO COLABORADOR */}
        {!isAdmin && copyableUsers.length > 0 && (
          <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <div className="p-1.5 rounded-lg bg-amber-500/15 text-amber-500 border border-amber-500/30 shrink-0">
                <Copy size={14} />
              </div>
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                Copiar Acessos de Outro Colaborador:
              </span>
            </div>

            <div className="flex items-center gap-2 flex-1 sm:max-w-md">
              <select
                value={selectedSourceUserId}
                onChange={e => setSelectedSourceUserId(e.target.value)}
                className="w-full text-xs py-1.5 px-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
              >
                <option value="">Selecione o colaborador modelo...</option>
                {copyableUsers.map(u => {
                  const access = effectiveAccess(u);
                  const count = access.allowedModules.length;
                  const countLabel = (u.role === 'admin' || isMasterAdmin(u))
                    ? 'Acesso Total (Admin)'
                    : `${count} ${count === 1 ? 'módulo' : 'módulos'}`;
                  return (
                    <option key={u.id} value={u.id}>
                      {u.name || u.username} (@{u.username}) • {countLabel}
                    </option>
                  );
                })}
              </select>

              <button
                type="button"
                disabled={!selectedSourceUserId}
                onClick={() => handleCopyFromUser(selectedSourceUserId)}
                className="px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 shadow-sm transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0 flex items-center gap-1.5"
              >
                <Copy size={13} />
                <span>Copiar</span>
              </button>
            </div>
          </div>
        )}

        {/* FEEDBACK STATUS DE SALVAMENTO */}
        {saveStatus && (
          <div className={`p-3 text-xs flex items-center gap-2 ${saveStatus.type === 'success'
            ? 'bg-emerald-500/15 border-b border-emerald-500/30 text-emerald-400 font-bold'
            : 'bg-rose-500/15 border-b border-rose-500/30 text-rose-300 font-bold'
            }`}>
            {saveStatus.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{saveStatus.message}</span>
          </div>
        )}

        {/* CONTEÚDO COM ROLAGEM: ÁRVORE DE MÓDULOS AGRUPADA */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {isAdmin ? (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3">
              <Lock size={20} className="text-amber-500 shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <strong className="text-slate-800 dark:text-slate-100 block font-bold mb-1">
                  Usuário Administrador Master
                </strong>
                Este usuário possui acesso total a todos os módulos, abas e capacidades do sistema Caprinexus. Não é necessário configurar módulos individuais para o perfil de administrador.
              </div>
            </div>
          ) : (
            <>
              {legacyModules.length > 0 && (
                <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <AlertCircle size={16} className="text-amber-500 shrink-0" />
                      <span className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                        Permissões Legadas ou Não Mapeadas ({legacyModules.length})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLegacyModules([])}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-800 dark:text-amber-200 border border-amber-500/30 transition cursor-pointer"
                    >
                      Remover Todas
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Estes identificadores antigos estavam gravados no cadastro, mas não pertencem à lista atual de módulos. Eles serão limpos automaticamente ao salvar.
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {legacyModules.map(slug => (
                      <span
                        key={slug}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold bg-white/80 dark:bg-slate-900/80 text-slate-700 dark:text-slate-200 border border-amber-500/30"
                      >
                        <span>{slug}</span>
                        <button
                          type="button"
                          aria-label={`Remover permissão legada ${slug}`}
                          onClick={() => setLegacyModules(prev => prev.filter(item => item !== slug))}
                          className="text-slate-400 hover:text-rose-500 transition cursor-pointer"
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {filteredGroups.map(group => {
                const isSearchActive = searchTerm.trim().length > 0;
                // Por padrão FECHADA (recolhida). Expandida se pesquisa ativa ou se admin clicou para abrir.
                const isExpanded = isSearchActive ? true : Boolean(expandedGroups[group.key]);
                const isCollapsed = !isExpanded;
                const groupItems = group.items;
                const selectedInGroup = groupItems.filter(item => selectedModules.has(normalizeNavigationId(item.id))).length;
                const isAllSelected = groupItems.length > 0 && selectedInGroup === groupItems.length;

                return (
                  <div
                    key={group.key}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50/40 dark:bg-slate-950/20"
                  >
                    {/* Cabeçalho do Grupo */}
                    <div
                      className="p-3.5 bg-slate-100/70 dark:bg-slate-800/50 flex items-center justify-between cursor-pointer select-none hover:bg-slate-200/50 dark:hover:bg-slate-800/80 transition"
                      onClick={() => toggleGroup(group.key)}
                    >
                      <div className="flex items-center gap-2">
                        {isCollapsed ? <ChevronRight size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
                        <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                          {group.label}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                          {selectedInGroup} de {groupItems.length}
                        </span>
                      </div>

                      <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => toggleAllInGroup(group.key, !isAllSelected)}
                          className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition border cursor-pointer ${isAllSelected
                            ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                            : 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-500/40'
                            }`}
                        >
                          {isAllSelected ? 'Desmarcar Grupo' : 'Liberar Grupo'}
                        </button>
                      </div>
                    </div>

                    {/* Itens do Grupo */}
                    {!isCollapsed && (
                      <div className="p-3 divide-y divide-slate-100 dark:divide-slate-800/60 space-y-2">
                        {groupItems.map(item => {
                          const normId = normalizeNavigationId(item.id);
                          const isSelected = selectedModules.has(normId);
                          const children = getChildrenOf(item.id);

                          return (
                            <div key={item.id} className="pt-2 first:pt-0">
                              <label
                                className={`flex items-start gap-3 p-2.5 rounded-xl cursor-pointer transition select-none ${isSelected
                                  ? 'bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/30'
                                  : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/40 border border-transparent'
                                  }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleModule(item)}
                                  className="mt-0.5 h-4 w-4 rounded text-amber-500 focus:ring-amber-500 border-slate-300 dark:border-slate-600 cursor-pointer"
                                />
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    {item.id.startsWith('patio_checklist_') && (
                                      <ShieldCheck size={16} className="text-amber-500 shrink-0" />
                                    )}
                                    <span className={`text-xs font-bold text-slate-800 dark:text-slate-100 ${item.id.startsWith('patio_checklist_') ? 'uppercase tracking-wide' : ''}`}>
                                      {item.label}
                                    </span>
                                    <span className="text-[10px] font-mono text-slate-400">
                                      ({item.route})
                                    </span>
                                  </div>
                                </div>
                              </label>

                              {/* Submódulos filhos (ex: Almoxarifados) */}
                              {children.length > 0 && isSelected && (
                                <div className="ml-7 mt-1.5 pl-3 border-l-2 border-amber-500/30 space-y-1.5">
                                  {children.map(child => {
                                    const childNorm = normalizeNavigationId(child.id);
                                    const isChildSelected = selectedModules.has(childNorm);

                                    return (
                                      <label
                                        key={child.id}
                                        className={`flex items-start gap-2.5 p-2 rounded-lg cursor-pointer transition select-none ${isChildSelected
                                          ? 'bg-amber-500/10 border border-amber-500/20'
                                          : 'hover:bg-slate-100 dark:hover:bg-slate-800/40'
                                          }`}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={isChildSelected}
                                          onChange={() => {
                                            const nextSet = new Set(selectedModules);
                                            if (isChildSelected) {
                                              nextSet.delete(childNorm);
                                            } else {
                                              nextSet.add(childNorm);
                                            }
                                            setSelectedModules(nextSet);
                                          }}
                                          className="mt-0.5 h-3.5 w-3.5 rounded text-amber-500 focus:ring-amber-500 cursor-pointer"
                                        />
                                        <div>
                                          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                            {child.label}
                                          </span>
                                        </div>
                                      </label>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* SEÇÃO: CAPACIDADES ESPECIAIS */}
              <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/30 dark:bg-indigo-950/20 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Sparkles size={16} className="text-indigo-500" />
                  <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-indigo-900 dark:text-indigo-300">
                    Capacidades e Aprovações Especiais
                  </h3>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  Permissões de aprovação e validação operacional independente do nível de acesso padrão do módulo:
                </p>

                <div className="space-y-2 pt-1">
                  {SPECIAL_CAPABILITIES.map(cap => {
                    const isCapSelected = selectedCaps.has(cap.id);
                    return (
                      <label
                        key={cap.id}
                        className={`flex items-start gap-3 p-3 rounded-xl cursor-pointer transition select-none ${isCapSelected
                          ? 'bg-indigo-500/15 border border-indigo-500/30'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent'
                          }`}
                      >
                        <input
                          type="checkbox"
                          checked={isCapSelected}
                          onChange={() => toggleCapability(cap.id)}
                          className="mt-0.5 h-4 w-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                        <div className="flex-1">
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 block">
                            {cap.label}
                          </span>
                          {cap.description && (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {cap.description}
                            </span>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* RODAPÉ COM BOTÕES DE AÇÃO */}
        <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer disabled:opacity-50"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isAdmin}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg shadow-amber-500/20 transition flex items-center gap-2 cursor-pointer disabled:opacity-50 active:scale-95"
          >
            {isSaving ? (
              <div className="w-4 h-4 border-2 border-slate-950/30 border-t-slate-950 rounded-full animate-spin" />
            ) : (
              <Save size={15} />
            )}
            <span>{isSaving ? 'Gravando Acessos...' : 'Salvar Acessos'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default UserAccessModal;

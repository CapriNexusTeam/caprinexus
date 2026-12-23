// src/services/userAccessService.ts
// Serviço central, oficial e canônico para gestão de usuários, autorização (effectiveAccess),
// mutations de permissão com read-after-write, exclusão definitiva e sincronização cross-device.

import { AppUser, UserRole, UserPermissions } from '../types';
import {
  NAVIGATION_CONFIG,
  SPECIAL_CAPABILITIES,
  getPermissionNodes,
  normalizeNavigationId
} from '../constants/navigationConfig';
import { ROLE_DEFAULT_PERMISSIONS, isMasterAdmin, isAdminOrMaster } from '../rbac';
import { systemSyncService } from './systemSyncService';
import { logSystemEvent } from './systemLogService';
import { fetchCollectionDocFromTurso, saveCollectionDocToTurso } from './tursoService';

export interface EffectiveAccessResult {
  userId: string;
  role: UserRole;
  isMaster: boolean;
  isAdmin: boolean;
  allowedModules: string[];
  specialCapabilities: string[];
  hasAccess: (moduleIdOrRoute: string) => boolean;
  hasCapability: (capabilityId: string) => boolean;
}

export const USERS_STORAGE_KEY = 'talos_registered_accounts_v2';
export const AUTH_STORAGE_KEY = 'talos_auth_user_v2';

function buildApiSessionHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    if (typeof window !== 'undefined') {
      const sessionToken = localStorage.getItem('capri_session_token_v1');
      if (sessionToken) {
        headers['Authorization'] = `Bearer ${sessionToken}`;
      }
      const rawUser = localStorage.getItem(AUTH_STORAGE_KEY);
      if (rawUser) {
        const parsed = JSON.parse(rawUser);
        if (parsed?.id) headers['x-user-id'] = String(parsed.id);
        if (parsed?.username) headers['x-username'] = String(parsed.username);
        if (parsed?.email) headers['x-user-email'] = String(parsed.email);
        headers['X-Capri-User'] = encodeURIComponent(JSON.stringify({
          id: parsed?.id || '',
          username: parsed?.username || '',
          email: parsed?.email || '',
          role: parsed?.role || '',
          cargo: parsed?.cargo || '',
          isMaster: Boolean(parsed?.isMaster)
        }));
      }
    }
  } catch (_) {}
  return headers;
}
export const USERS_CACHE_KEY = 'talos_users_cache';
export const DEFAULT_TEMPORARY_PASSWORD = '000000';

/**
 * Provisiona um usuário no Firebase Auth utilizando uma instância secundária temporária,
 * impedindo que o Administrador logado atualmente seja desconectado.
 */
export async function provisionFirebaseAuthUser(
  _email: string,
  _pass: string = DEFAULT_TEMPORARY_PASSWORD
): Promise<{ success: boolean; uid?: string; error?: string }> {
  // Provisionamento legado no Firebase Auth desativado; contas gerenciadas 100% no Turso
  return { success: true };
}

/**
 * Conjunto de rotas e identificadores utilitários/globais que NUNCA são módulos operacionais configuráveis.
 */
export const NON_OPERATIONAL_MODULE_IDS = new Set(['welcome', 'notifications']);

/**
 * Retorna os módulos operacionais reais e válidos liberados para o usuário (excluindo rotas do sistema como 'welcome').
 */
export function getOperationalModules(allowedModules: string[] = []): string[] {
  if (!Array.isArray(allowedModules) || allowedModules.length === 0) return [];
  const permissionNodeIds = new Set(getPermissionNodes().map(n => normalizeNavigationId(n.id)));
  return Array.from(new Set(
    allowedModules
      .map(m => normalizeNavigationId(m))
      .filter(m => !NON_OPERATIONAL_MODULE_IDS.has(m) && permissionNodeIds.has(m))
  ));
}

/**
 * Retorna slugs legados/não mapeados gravados no usuário que não existem mais na árvore atual de permissões.
 */
export function extractLegacyUnmappedModules(user: AppUser | null | undefined): string[] {
  if (!user) return [];
  const permissionNodeIds = new Set(getPermissionNodes().map(n => normalizeNavigationId(n.id)));
  const legacySet = new Set<string>();

  const collect = (rawId: string) => {
    const trimmed = String(rawId || '').trim();
    if (!trimmed) return;
    const norm = normalizeNavigationId(trimmed);
    if (!NON_OPERATIONAL_MODULE_IDS.has(norm) && !permissionNodeIds.has(norm)) {
      legacySet.add(trimmed);
    }
  };

  if (Array.isArray((user as any).allowedModules)) {
    (user as any).allowedModules.forEach((m: unknown) => {
      if (typeof m === 'string') collect(m);
    });
  }

  if (user.permissions && typeof user.permissions === 'object') {
    Object.entries(user.permissions).forEach(([key, actions]) => {
      const hasActions = Array.isArray(actions) ? actions.length > 0 : Boolean(actions);
      if (hasActions) collect(key);
    });
  }

  return Array.from(legacySet);
}

/**
 * Retorna o nome amigável oficial de um módulo para exibição em aprovações e notificações.
 */
export function getModuleLabel(moduleId: string): string {
  if (!moduleId) return '';
  const norm = normalizeNavigationId(moduleId);
  const found = NAVIGATION_CONFIG.find(item => normalizeNavigationId(item.id) === norm);
  if (found && found.label) return found.label;
  if (norm === 'boletim_producao') return 'Boletim Diário';
  if (norm === 'produtividade_operacional') return 'Produtividade Operacional';
  return moduleId;
}

/**
 * Converte a lista limpa de módulos autorizados (allowedModules) e capacidades especiais
 * para o mapa granular `UserPermissions` legado, garantindo retrocompatibilidade total com
 * qualquer componente que ainda consulte `user.permissions[moduleId]`.
 */
export const CAPABILITY_PARENT_MODULE: Record<string, string> = {
  rdv_validar_pagamento: 'rdv',
  he_aprovar: 'horas_extras',
  despesas_viagem_viajante: 'despesas_viagem',
  despesas_aprovar: 'despesas_viagem',
  aprovador_etapa8_limpeza: 'logistica_armazem',
  nc_master_edit: 'nc_ac2'
};

export function convertAllowedModulesToPermissions(
  allowedModules: string[],
  specialCapabilities: string[] = []
): UserPermissions {
  const perms: UserPermissions = {};
  const canonicalSet = new Set<string>();

  allowedModules.forEach(modId => {
    const canonicalId = normalizeNavigationId(modId);
    if (!canonicalId) return;
    canonicalSet.add(canonicalId);
    perms[canonicalId] = ['view', 'create', 'edit'];
    if (modId !== canonicalId) {
      perms[modId] = ['view', 'create', 'edit'];
    }
  });

  // Capacidades especiais mapeadas para ações reconhecidas (sem ressuscitar módulos desmarcados nem poluir :subtab:)
  if (specialCapabilities.includes('rdv_validar_pagamento') && canonicalSet.has('rdv')) {
    if (!perms['rdv']) perms['rdv'] = ['view'];
    if (!perms['rdv'].includes('validate')) {
      perms['rdv'].push('validate');
    }
  }

  if (specialCapabilities.includes('he_aprovar') && canonicalSet.has('horas_extras')) {
    if (!perms['horas_extras']) perms['horas_extras'] = ['view'];
    if (!perms['horas_extras'].includes('validate')) {
      perms['horas_extras'].push('validate');
    }
  }

  if (specialCapabilities.includes('despesas_viagem_viajante') && canonicalSet.has('despesas_viagem')) {
    if (!perms['despesas_viagem']) perms['despesas_viagem'] = ['view'];
    ['view', 'create', 'edit'].forEach(act => {
      if (!perms['despesas_viagem'].includes(act as any)) {
        perms['despesas_viagem'].push(act as any);
      }
    });
  }

  if (specialCapabilities.includes('despesas_aprovar') && canonicalSet.has('despesas_viagem')) {
    if (!perms['despesas_viagem']) perms['despesas_viagem'] = ['view'];
    if (!perms['despesas_viagem'].includes('approve' as any)) {
      perms['despesas_viagem'].push('approve' as any);
    }
  }

  if (specialCapabilities.includes('aprovador_etapa8_limpeza')) {
    perms['aprovador_etapa8_limpeza'] = ['view'];
    if (canonicalSet.has('logistica_armazem')) {
      if (!perms['logistica_armazem']) perms['logistica_armazem'] = ['view', 'create', 'edit'];
      if (!perms['logistica_armazem'].includes('aprovador_etapa8_limpeza' as any)) {
        perms['logistica_armazem'].push('aprovador_etapa8_limpeza' as any);
      }
    }
  }

  if (specialCapabilities.includes('nc_master_edit')) {
    perms['nc_master_edit'] = ['view'];
    if (canonicalSet.has('nc_ac2')) {
      if (!perms['nc_ac2']) perms['nc_ac2'] = ['view', 'create', 'edit'];
      if (!perms['nc_ac2'].includes('nc_master_edit' as any)) {
        perms['nc_ac2'].push('nc_master_edit' as any);
      }
    }
  }

  // Se tem qualquer almoxarifado filho, garante acesso ao portal pai 'almoxarifado'
  const hasAnyAlmox =
    allowedModules.includes('almoxarifado') ||
    allowedModules.includes('almoxarifado_armazem') ||
    allowedModules.includes('almoxarifado_embalagem') ||
    allowedModules.includes('almoxarifado_administrativo');
  if (hasAnyAlmox) {
    perms['almoxarifado'] = ['view'];
  }

  return perms;
}

/**
 * Converte `UserPermissions` legado de volta para a lista limpa de `allowedModules` e `specialCapabilities`.
 */
export function extractAllowedModulesFromUser(user: AppUser | null | undefined): {
  allowedModules: string[];
  specialCapabilities: string[];
} {
  if (!user) return { allowedModules: [], specialCapabilities: [] };

  const modulesSet = new Set<string>();
  const capsSet = new Set<string>();

  // 1. Módulos explícitos em `allowedModules` (suporta array ou string JSON)
  let rawAllowedModules: unknown = (user as any).allowedModules;
  if (typeof rawAllowedModules === 'string') {
    try {
      rawAllowedModules = JSON.parse(rawAllowedModules);
    } catch {
      rawAllowedModules = [];
    }
  }
  const hasExplicitAllowedModules = Array.isArray(rawAllowedModules);
  if (hasExplicitAllowedModules) {
    (rawAllowedModules as unknown[]).forEach((m: unknown) => {
      if (typeof m === 'string' && m.trim()) {
        modulesSet.add(normalizeNavigationId(m));
      }
    });
  }

  // 2. Capacidades explícitas em `specialCapabilities` (suporta array ou string JSON)
  let rawSpecialCaps: unknown = (user as any).specialCapabilities;
  if (typeof rawSpecialCaps === 'string') {
    try {
      rawSpecialCaps = JSON.parse(rawSpecialCaps);
    } catch {
      rawSpecialCaps = [];
    }
  }
  const hasExplicitSpecialCapabilities = Array.isArray(rawSpecialCaps);
  if (hasExplicitSpecialCapabilities) {
    (rawSpecialCaps as unknown[]).forEach((c: unknown) => {
      if (typeof c === 'string' && c.trim()) {
        capsSet.add(c.trim());
      }
    });
  }

  // 3. Permissões mapeadas no formato legado `permissions`
  // REGRA DE OURO: Só extrai módulos de `permissions` se o usuário NÃO tiver a lista explícita `allowedModules`.
  // Se `allowedModules` foi definido (mesmo que vazio []), ele é a fonte única da verdade dos módulos permitidos.
  // Isso impede que módulos desmarcados pelo administrador sejam ressuscitados pelo mapa legado do Firestore.
  if (!hasExplicitAllowedModules && user.permissions && typeof user.permissions === 'object') {
    Object.entries(user.permissions).forEach(([key, actions]) => {
      const canonicalId = normalizeNavigationId(key);
      const acts = Array.isArray(actions) ? actions : typeof actions === 'boolean' && actions ? ['view'] : [];
      if (acts.length > 0) {
        modulesSet.add(canonicalId);
      }
    });
  }

  // Se capacidades especiais não estiverem explícitas, extrai de `permissions` ou `rdvAccess`,
  // respeitando estritamente os módulos liberados em `modulesSet`
  if (!hasExplicitSpecialCapabilities) {
    if (user.permissions && typeof user.permissions === 'object') {
      Object.entries(user.permissions).forEach(([key, actions]) => {
        const canonicalId = normalizeNavigationId(key);
        const acts = Array.isArray(actions) ? actions : typeof actions === 'boolean' && actions ? ['view'] : [];
        if (acts.length > 0) {
          if (canonicalId === 'rdv' && acts.includes('validate') && modulesSet.has('rdv')) {
            capsSet.add('rdv_validar_pagamento');
          }
          if (canonicalId === 'horas_extras' && acts.includes('validate') && modulesSet.has('horas_extras')) {
            capsSet.add('he_aprovar');
          }
          if (canonicalId === 'despesas_viagem' && acts.includes('approve' as any) && modulesSet.has('despesas_viagem')) {
            capsSet.add('despesas_aprovar');
          }
          if (
            canonicalId === 'despesas_viagem' &&
            (acts.includes('create' as any) || acts.includes('edit' as any) || acts.includes('view' as any)) &&
            modulesSet.has('despesas_viagem') &&
            !acts.includes('approve' as any)
          ) {
            capsSet.add('despesas_viagem_viajante');
          }
          if (
            (key === 'aprovador_etapa8_limpeza' ||
              key === 'logistica_armazem:subtab:aprovador_etapa8_limpeza' ||
              key === 'logistica_armazem:subtab:limpeza_linha:aprovador_etapa8_limpeza' ||
              (canonicalId === 'logistica_armazem' && acts.includes('aprovador_etapa8_limpeza' as any))) &&
            modulesSet.has('logistica_armazem')
          ) {
            capsSet.add('aprovador_etapa8_limpeza');
          }
          if (
            (key === 'nc_master_edit' ||
              (canonicalId === 'nc_ac2' && acts.includes('nc_master_edit' as any))) &&
            modulesSet.has('nc_ac2')
          ) {
            capsSet.add('nc_master_edit');
          }
        }
      });
    }

    if (user.rdvAccess?.financeiro && (!hasExplicitAllowedModules || modulesSet.has('rdv'))) {
      capsSet.add('rdv_validar_pagamento');
    }
  }

  // 4. Legado: se não houver allowedModules explícito e possuir capacidade financeira de RDV, libera rdv
  if (!hasExplicitAllowedModules && (capsSet.has('rdv_validar_pagamento') || user.rdvAccess?.financeiro)) {
    modulesSet.add('rdv');
  }

  // 5. Retorna SEMPRE os módulos operacionais válidos sanitizados
  // Expurga rotas utilitárias ('welcome', 'notifications'), capacidades e views legadas
  const cleanOperationalModules = getOperationalModules(Array.from(modulesSet));

  return {
    allowedModules: cleanOperationalModules,
    specialCapabilities: Array.from(capsSet)
  };
}

/**
 * Função canônica central de resolução de acesso (effectiveAccess).
 * Retorna os módulos e capacidades autorizados para o usuário.
 * REGRA ABSOLUTA: Dispositivo (mobile/desktop/user-agent) NUNCA altera o resultado.
 */
export function effectiveAccess(user: AppUser | null | undefined): EffectiveAccessResult {
  if (!user) {
    return {
      userId: '',
      role: 'requester',
      isMaster: false,
      isAdmin: false,
      allowedModules: [],
      specialCapabilities: [],
      hasAccess: () => false,
      hasCapability: () => false
    };
  }

  const isMaster = isMasterAdmin(user);
  const isAdmin = isAdminOrMaster(user);

  // Administrador possui acesso irrestrito a todos os nós de permissão e capacidades
  if (isAdmin) {
    const allModuleIds = getPermissionNodes().map(n => n.id);
    const allCapabilities = Array.from(
      new Set([
        ...SPECIAL_CAPABILITIES.map(c => c.id),
        'patio_portaria',
        'patio_balanca',
        'patio_armazem',
        'patio_qualidade',
        'patio_logistica_chk'
      ])
    );

    return {
      userId: user.id || '',
      role: 'admin',
      isMaster,
      isAdmin: true,
      allowedModules: allModuleIds,
      specialCapabilities: allCapabilities,
      hasAccess: () => true,
      hasCapability: () => true
    };
  }

  // Usuário com permissões personalizadas configuradas
  let allowed: string[] = [];
  let capabilities: string[] = [];

  const hasCustom = Boolean(
    user.useCustomPermissions ||
    Array.isArray((user as any).allowedModules) ||
    (user.permissions && Object.keys(user.permissions).length > 0)
  );

  if (hasCustom) {
    const extracted = extractAllowedModulesFromUser(user);
    allowed = extracted.allowedModules;
    capabilities = extracted.specialCapabilities;

    // Fallback de segurança apenas se NÃO houver lista explícita `allowedModules` nem `useCustomPermissions`
    if (
      allowed.length === 0 &&
      !user.useCustomPermissions &&
      !Array.isArray((user as any).allowedModules) &&
      user.role &&
      ROLE_DEFAULT_PERMISSIONS[user.role]
    ) {
      const roleDefaults = ROLE_DEFAULT_PERMISSIONS[user.role] || [];
      allowed = getOperationalModules(roleDefaults.map(m => normalizeNavigationId(String(m))));
    }
  } else {
    // Fallback: Permissões padrão do perfil (Role Default Permissions)
    const roleDefaults = ROLE_DEFAULT_PERMISSIONS[user.role] || [];
    allowed = getOperationalModules(roleDefaults.map(m => normalizeNavigationId(String(m))));
    if (user.role === 'control') {
      capabilities.push('rdv_validar_pagamento', 'despesas_aprovar');
    }
  }

  // Regra inviolável de papéis operacionais do Pátio e Logística:
  // Operadores de Portaria, Balança, Armazém, Qualidade ou Logística sempre mantêm acesso garantido ao seu respectivo checklist
  if (user.role === 'portaria' || user.username?.toLowerCase().includes('portaria')) {
    if (!allowed.includes('patio_checklist_portaria')) allowed.push('patio_checklist_portaria');
    if (!allowed.includes('patio_logistica')) allowed.push('patio_logistica');
  } else if (user.role === 'balanca') {
    if (!allowed.includes('patio_checklist_balanca')) allowed.push('patio_checklist_balanca');
    if (!allowed.includes('patio_logistica')) allowed.push('patio_logistica');
  } else if (user.role === 'armazem') {
    if (!allowed.includes('patio_checklist_armazem')) allowed.push('patio_checklist_armazem');
    if (!allowed.includes('patio_logistica')) allowed.push('patio_logistica');
  } else if (user.role === 'qualidade') {
    if (!allowed.includes('patio_checklist_qualidade')) allowed.push('patio_checklist_qualidade');
    if (!allowed.includes('patio_logistica')) allowed.push('patio_logistica');
  } else if (user.role === 'logistica') {
    if (!allowed.includes('patio_checklist_logistica')) allowed.push('patio_checklist_logistica');
    if (!allowed.includes('patio_logistica')) allowed.push('patio_logistica');
  }

  // Regra do portal Almoxarifado:
  // Se possuir acesso a qualquer um dos três almoxarifados filhos, o portal pai está liberado
  const hasChildAlmox =
    allowed.includes('almoxarifado_armazem') ||
    allowed.includes('almoxarifado_embalagem') ||
    allowed.includes('almoxarifado_administrativo');
  if (hasChildAlmox && !allowed.includes('almoxarifado')) {
    allowed.push('almoxarifado');
  }

  // Regra dos Checklists de Acesso:
  // Se possuir acesso a qualquer um dos cinco checklists de acesso, garante permissão para carregar o portal Pátio e Logística
  const hasAnyChecklistAcesso =
    allowed.includes('patio_checklist_portaria') ||
    allowed.includes('patio_checklist_logistica') ||
    allowed.includes('patio_checklist_qualidade') ||
    allowed.includes('patio_checklist_armazem') ||
    allowed.includes('patio_checklist_balanca');
  if (hasAnyChecklistAcesso && !allowed.includes('patio_logistica')) {
    allowed.push('patio_logistica');
  }

  // allowedSet para checagem interna de rotas
  const allowedSet = new Set(allowed.map(m => normalizeNavigationId(m)));
  allowedSet.add('welcome');
  allowedSet.add('notifications');
  const capabilitiesSet = new Set(capabilities);

  const checkAccess = (moduleIdOrRoute: string): boolean => {
    if (!moduleIdOrRoute) return false;
    const clean = normalizeNavigationId(moduleIdOrRoute);
    if (clean === 'welcome' || clean === 'notifications') return true;
    return allowedSet.has(clean);
  };

  const checkCapability = (capId: string): boolean => {
    if (!capId) return false;
    return capabilitiesSet.has(capId);
  };

  // allowedModules público retorna estritamente os módulos operacionais configuráveis reais
  const operationalAllowed = getOperationalModules(allowed);

  return {
    userId: user.id || '',
    role: user.role || 'requester',
    isMaster,
    isAdmin: false,
    allowedModules: operationalAllowed,
    specialCapabilities: Array.from(capabilitiesSet),
    hasAccess: checkAccess,
    hasCapability: checkCapability
  };
}

// ---------------------------------------------------------------------------
// MUTATIONS CENTRAIS (READ-AFTER-WRITE & BROADCAST)
// ---------------------------------------------------------------------------

export interface UserAccessMutationResult {
  success: boolean;
  user: AppUser;
  readBackConfirmed: boolean;
  message: string;
}

function normalizeFetchedUser(u: any): AppUser {
  const rawStatus = String(u?.status ?? '').trim().toLowerCase();
  const isPending =
    rawStatus === 'pending' ||
    rawStatus === 'pendente' ||
    rawStatus === 'aguardando_liberacao';
  const isInactive =
    !isPending && (
      u?.active === 0 ||
      u?.active === false ||
      u?.ativo === false ||
      rawStatus === 'inativo' ||
      rawStatus === 'bloqueado'
    );

  const normalizedStatus: AppUser['status'] = isPending
    ? (u.status as AppUser['status'])
    : isInactive
      ? 'Inativo'
      : 'Ativo';

  const parseJsonValue = <T,>(val: unknown, fallback: T): T => {
    let cur: unknown = val;
    for (let i = 0; i < 2; i++) {
      if (typeof cur !== 'string') break;
      const trimmed = cur.trim();
      if (!trimmed) return fallback;
      try {
        cur = JSON.parse(trimmed);
      } catch {
        return fallback;
      }
    }
    if (Array.isArray(fallback)) return (Array.isArray(cur) ? cur : fallback) as T;
    return (cur && typeof cur === 'object' && !Array.isArray(cur) ? cur : fallback) as T;
  };

  const permObj = parseJsonValue<Record<string, string[]>>(u?.permissions, {});
  const permKeys = Object.keys(permObj).filter(
    k =>
      Array.isArray(permObj[k]) &&
      permObj[k].length > 0 &&
      !k.includes(':subtab:') &&
      !k.includes(':__subtabs_configured__')
  );
  const hasExplicitAllowed =
    Array.isArray(u?.allowedModules) ||
    (typeof u?.allowedModules === 'string' && u.allowedModules.trim().startsWith('['));
  const hasExplicitModules =
    Array.isArray(u?.modules) ||
    (typeof u?.modules === 'string' && u.modules.trim().startsWith('['));

  const parsedAllowed = parseJsonValue<string[]>(u?.allowedModules, []);
  const parsedModules = parseJsonValue<string[]>(u?.modules, []);
  const parsedCaps = parseJsonValue<string[]>(u?.specialCapabilities, []);

  // REGRA DE OURO: Se allowedModules (ou modules) veio explicitamente como array (mesmo []),
  // jamais ressuscita chaves legadas de permissions.
  const resolvedModules = hasExplicitAllowed
    ? Array.from(new Set(parsedAllowed.map(m => String(m || '').trim()).filter(Boolean)))
    : hasExplicitModules
      ? Array.from(new Set(parsedModules.map(m => String(m || '').trim()).filter(Boolean)))
      : Array.from(new Set(permKeys));

  return {
    ...u,
    username: String(u?.username || '').trim().toLowerCase().replace(/^@+/, ''),
    status: normalizedStatus,
    permissions: permObj,
    allowedModules: resolvedModules,
    specialCapabilities: parsedCaps,
    useCustomPermissions: u?.useCustomPermissions !== undefined ? Boolean(u.useCustomPermissions) : true
  };
}

/**
 * Busca a lista atualizada de usuários diretamente do Turso (/api/users e /api/user-access) sem cache.
 */
export async function fetchUsersFromTurso(): Promise<AppUser[]> {
  try {
    const headers = buildApiSessionHeaders();

    const tryEndpoint = async (url: string): Promise<AppUser[]> => {
      try {
        const res = await fetch(url, {
          method: 'GET',
          cache: 'no-store',
          headers
        });
        if (!res.ok) return [];
        const payload = await res.json().catch(() => ({}));
        const list = Array.isArray(payload)
          ? payload
          : (Array.isArray(payload?.users)
              ? payload.users
              : (Array.isArray(payload?.data) ? payload.data : []));
        return list.map(normalizeFetchedUser);
      } catch {
        return [];
      }
    };

    const primary = await tryEndpoint(`/api/users?_t=${Date.now()}`);
    if (primary.length > 0) return primary;

    return await tryEndpoint(`/api/user-access?_t=${Date.now()}`);
  } catch {
    return [];
  }
}

/**
 * Busca os dados e permissões atualizados de um usuário específico no Turso (/api/user-access) sem cache.
 */
export async function fetchUserFromTursoByIdentity(
  id?: string,
  username?: string,
  email?: string,
  name?: string
): Promise<AppUser | null> {
  const cleanId = String(id || '').trim();
  const cleanUsername = String(username || '').trim().toLowerCase().replace(/^@+/, '');
  const cleanEmail = String(email || '').trim().toLowerCase();
  const normWords = (v?: string) =>
    String(v || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[._-]+/g, ' ')
      .trim();
  const cleanNameWords = normWords(name || cleanUsername.split('@')[0]);
  if (!cleanId && !cleanUsername && !cleanEmail && !cleanNameWords) return null;

  const list = await fetchUsersFromTurso();
  return (
    list.find(u => {
      const uId = String(u?.id || '').trim();
      const uName = String(u?.username || '').trim().toLowerCase().replace(/^@+/, '');
      const uEmail = String(u?.email || '').trim().toLowerCase();
      const uDisplayWords = normWords(u?.name || u?.displayName);
      return (
        (cleanId && uId === cleanId) ||
        (cleanUsername && uName === cleanUsername) ||
        (cleanEmail && uEmail === cleanEmail) ||
        (cleanNameWords && uDisplayWords && uDisplayWords === cleanNameWords)
      );
    }) || null
  );
}

/**
 * Mescla a lista base de usuários com os registros autoritativos do Turso.
 * As permissões e módulos do Turso sempre prevalecem sobre snapshots legados.
 */
export function mergeUsersWithTurso(baseUsers: AppUser[], tursoUsers: AppUser[]): AppUser[] {
  if (!Array.isArray(tursoUsers) || tursoUsers.length === 0) return baseUsers;

  const byId = new Map<string, AppUser>();
  const byUsername = new Map<string, AppUser>();
  const normUsername = (u?: string) => String(u || '').trim().toLowerCase().replace(/^@+/, '');

  for (const tu of tursoUsers) {
    if (!tu) continue;
    if (tu.id) byId.set(tu.id, tu);
    const uname = normUsername(tu.username);
    if (uname) byUsername.set(uname, tu);
  }

  const matchedIds = new Set<string>();
  const merged = (baseUsers || []).map(bu => {
    const match = (bu.id && byId.get(bu.id)) || (bu.username && byUsername.get(normUsername(bu.username)));
    if (!match) return bu;
    if (match.id) matchedIds.add(match.id);
    return {
      ...bu,
      ...match,
      id: bu.id || match.id,
      allowedModules: Array.isArray(match.allowedModules) ? match.allowedModules : bu.allowedModules,
      specialCapabilities: Array.isArray(match.specialCapabilities) ? match.specialCapabilities : bu.specialCapabilities,
      permissions: match.permissions || bu.permissions,
      rdvAccess: match.rdvAccess || bu.rdvAccess,
      useCustomPermissions: match.useCustomPermissions ?? true
    };
  });

  for (const tu of tursoUsers) {
    if (tu?.id && !matchedIds.has(tu.id)) {
      const alreadyPresent = merged.some(
        m => m.id === tu.id || (tu.username && normUsername(m.username) === normUsername(tu.username))
      );
      if (!alreadyPresent) merged.push(tu);
    }
  }

  return merged;
}

/**
 * Salva as permissões e módulos de um usuário utilizando rigorosamente a mesma mutation
 * no Mobile e no Desktop, com Read-After-Write e notificação reativa de sessão.
 */
export async function saveUserAccess(
  userId: string,
  allowedModules: string[],
  specialCapabilities: string[] = [],
  extraUpdates: Partial<AppUser> = {}
): Promise<UserAccessMutationResult> {
  if (!userId) {
    throw new Error('Identificador de usuário não informado.');
  }

  const normalizedModules = getOperationalModules(allowedModules);
  const normalizedCapabilities = Array.from(new Set(specialCapabilities));
  const granularPermissions = convertAllowedModulesToPermissions(normalizedModules, normalizedCapabilities);

  const payload: any = {
    ...extraUpdates,
    allowedModules: normalizedModules,
    specialCapabilities: normalizedCapabilities,
    permissions: granularPermissions,
    useCustomPermissions: true,
    rdvAccess: {
      viajante: normalizedModules.includes('rdv'),
      financeiro: normalizedCapabilities.includes('rdv_validar_pagamento')
    },
    updatedAt: new Date().toISOString()
  };

  // 1. Grava permissões via endpoint oficial PUT /api/users (sincroniza users e capri_users no Turso)
  const cleanU = extraUpdates?.username
    ? extraUpdates.username.trim().replace(/^@+/, '').toLowerCase().replace(/\s+/g, '.')
    : '';
  if (cleanU) {
    payload.username = cleanU;
    payload.usernameLower = cleanU;
  }

  const headers = buildApiSessionHeaders();
  let callerSnapshot: any = null;
  try {
    const rawCaller = typeof window !== 'undefined' ? localStorage.getItem(AUTH_STORAGE_KEY) : null;
    if (rawCaller) callerSnapshot = JSON.parse(rawCaller);
  } catch (_) {}

  const resolvedActive = extraUpdates?.status
    ? String(extraUpdates.status).trim().toLowerCase() !== 'inativo'
    : true;

  const apiRes = await fetch('/api/users', {
    method: 'PUT',
    cache: 'no-store',
    headers,
    body: JSON.stringify({
      id: userId,
      targetUserId: userId,
      username: cleanU || undefined,
      email: extraUpdates?.email,
      name: extraUpdates?.name || extraUpdates?.displayName,
      role: extraUpdates?.role,
      active: resolvedActive,
      status: resolvedActive ? 'Ativo' : 'Inativo',
      allowedModules: normalizedModules,
      specialCapabilities: normalizedCapabilities,
      approvals: normalizedCapabilities,
      permissions: granularPermissions,
      rdvAccess: payload.rdvAccess,
      isMaster: cleanU === 'developments',
      requesterUsername: callerSnapshot?.username || undefined,
      actor: callerSnapshot
        ? {
            id: callerSnapshot.id || '',
            username: callerSnapshot.username || '',
            email: callerSnapshot.email || '',
            role: callerSnapshot.role || '',
            isMaster: Boolean(callerSnapshot.isMaster)
          }
        : undefined,
      userContext: callerSnapshot
        ? {
            id: callerSnapshot.id || '',
            username: callerSnapshot.username || '',
            email: callerSnapshot.email || '',
            role: callerSnapshot.role || '',
            isMaster: Boolean(callerSnapshot.isMaster)
          }
        : undefined
    })
  });

  const apiRawText = await apiRes.text().catch(() => '');
  let apiJson: any = {};
  try {
    apiJson = apiRawText ? JSON.parse(apiRawText) : {};
  } catch {
    apiJson = {};
  }
  if (!apiRes.ok || !apiJson?.success) {
    if (apiRes.status === 401) {
      throw new Error(
        apiJson?.error ||
        'Sessão de segurança expirada ou sem token assinado (401). Saia e entre novamente no sistema para salvar permissões.'
      );
    }
    const fallbackText = apiRawText && !apiRawText.trim().startsWith('<') ? apiRawText.trim().slice(0, 220) : '';
    throw new Error(apiJson?.error || fallbackText || `Falha ao salvar permissões no servidor (HTTP ${apiRes.status}).`);
  }

  const normalizedServerUser = apiJson.user ? normalizeFetchedUser(apiJson.user) : null;
  const readBackUser: AppUser | null = normalizedServerUser
    ? ({
        ...normalizedServerUser,
        id: normalizedServerUser.id || userId,
        allowedModules: getOperationalModules(normalizedServerUser.allowedModules || normalizedModules),
        specialCapabilities: Array.isArray(normalizedServerUser.specialCapabilities)
          ? normalizedServerUser.specialCapabilities
          : normalizedCapabilities,
        permissions: normalizedServerUser.permissions || granularPermissions,
        useCustomPermissions: true
      } as AppUser)
    : null;
  const readBackConfirmed = Boolean(readBackUser);

  const broadcastUsername = readBackUser?.username || extraUpdates?.username || payload.username || '';
  const broadcastEmail = readBackUser?.email || extraUpdates?.email || payload.email || '';

  try {
    void logSystemEvent({
      action: 'update_permissions',
      category: 'USER',
      details: {
        targetUserId: userId,
        username: broadcastUsername,
        email: broadcastEmail,
        allowedModules: normalizedModules,
        specialCapabilities: normalizedCapabilities
      }
    });
  } catch (_) {}

    // 4. Invalida e sincroniza o armazenamento local (localStorage)
    try {
      const rawAccounts = localStorage.getItem(USERS_STORAGE_KEY);
      if (rawAccounts) {
        const accounts = JSON.parse(rawAccounts);
        const idx = accounts.findIndex((a: any) => a.user?.id === userId);
        if (idx !== -1) {
          accounts[idx].user = {
            ...accounts[idx].user,
            ...payload
          };
          localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(accounts));
        }
      }
    } catch (_) { }

    // 5. Se o usuário atual logado neste cliente for o alterado, atualiza imediatamente talos_auth_user_v2
    try {
      const rawAuth = localStorage.getItem(AUTH_STORAGE_KEY);
      if (rawAuth) {
        const authUser = JSON.parse(rawAuth);
        if (authUser.id === userId) {
          const mergedAuth = { ...authUser, ...payload };
          localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(mergedAuth));
        }
      }
    } catch (_) { }

    // 6. Broadcast reativo cross-device e cross-session
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('capri_permissions_updated', {
        detail: {
          userId,
          user: readBackUser || payload,
          allowedModules: normalizedModules,
          specialCapabilities: normalizedCapabilities,
          permissions: granularPermissions,
          updates: readBackUser || payload
        }
      }));
    }
    try {
      await systemSyncService.publishSystemUpdate('PERMISSIONS', 'users', {
        userId,
        username: broadcastUsername,
        email: broadcastEmail,
        allowedModules: normalizedModules,
        specialCapabilities: normalizedCapabilities,
        permissions: granularPermissions,
        useCustomPermissions: true,
        updatedAt: payload.updatedAt,
        updates: payload
      });
    } catch (_) { }

    return {
      success: true,
      user: readBackUser || ({ id: userId, ...payload } as AppUser),
      readBackConfirmed,
      message: 'Permissões atualizadas e confirmadas com sucesso.'
    };
  }

/**
 * Exclusão definitiva de um usuário diretamente no Turso (/api/user-access),
 * com limpeza de caches locais (localStorage) e atualização reativa da interface.
 */
export async function permanentlyDeleteUserAccount(
  userId: string,
  _currentUser?: AppUser | null,
  userMeta?: { username?: string; email?: string }
): Promise<{ success: boolean; message: string }> {
  if (!userId) {
    throw new Error('ID do usuário não fornecido.');
  }

  // Proteção exclusiva do Usuário Master institucional
  if (isMasterAdmin(userId) || userId === 'master_developments_admin') {
    throw new Error('Operação negada: Contas administrativas mestres não podem ser excluídas.');
  }

  const userEmail = (userMeta?.email || '').toLowerCase().trim();
  const username = (userMeta?.username || '').toLowerCase().trim();

  // 1. Exclusão autoritativa no Turso (/api/user-access)
  const headers = buildApiSessionHeaders();

  const apiRes = await fetch('/api/user-access', {
    method: 'POST',
    cache: 'no-store',
    headers,
    body: JSON.stringify({
      action: 'delete_user',
      targetUserId: userId,
      username
    })
  });
  const apiJson = await apiRes.json().catch(() => ({}));
  if (!apiRes.ok || !apiJson?.success) {
    throw new Error(apiJson?.error || `Falha ao excluir usuário no servidor (HTTP ${apiRes.status}).`);
  }

  // 2. Limpeza rigorosa em todos os caches locais (localStorage)
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (raw) {
      const accounts = JSON.parse(raw);
      if (Array.isArray(accounts)) {
        const remaining = accounts.filter((a: any) =>
          a.user?.id !== userId &&
          (!userEmail || a.user?.email?.toLowerCase().trim() !== userEmail) &&
          (!username || a.user?.username?.toLowerCase().trim() !== username)
        );
        localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(remaining));
      }
    }
  } catch (_) {}

  try {
    const rawCache = localStorage.getItem(USERS_CACHE_KEY);
    if (rawCache) {
      const list = JSON.parse(rawCache);
      if (Array.isArray(list)) {
        const remaining = list.filter((u: any) => u.id !== userId);
        localStorage.setItem(USERS_CACHE_KEY, JSON.stringify(remaining));
      }
    }
  } catch (_) {}

  // 4. Broadcast de exclusão em tempo real
  try {
    await systemSyncService.publishSystemUpdate('PERMISSIONS', 'users_deleted', { userId });
  } catch (_) {}

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('capri_user_deleted', { detail: { userId, username } }));
  }

  return {
    success: true,
    message: 'Usuário excluído definitivamente com sucesso.'
  };
}

  /**
   * Redefine a senha do usuário para a senha padrão oficial '000000' (seis zeros)
   * e ativa forcePasswordChange = true, obrigando a criação de nova senha no próximo login.
   */
  export async function resetUserPasswordToDefault(
    userId: string,
    adminName: string = 'Administrador'
  ): Promise<{ success: boolean; message: string; temporaryPassword: string }> {
    if (!userId) {
      throw new Error('ID do usuário não fornecido.');
    }

    if (isMasterAdmin(userId)) {
      throw new Error('Operação negada: A senha do Administrador Master não pode ser redefinida por este fluxo.');
    }

    // 1. Executa reset via endpoint seguro /api/user-access (Turso libSQL)
    const headers = buildApiSessionHeaders();

    const apiRes = await fetch('/api/user-access', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        action: 'reset_password',
        targetUserId: userId,
        temporaryPassword: DEFAULT_TEMPORARY_PASSWORD
      })
    });

    const apiJson = await apiRes.json().catch(() => ({}));
    if (!apiRes.ok || !apiJson?.success) {
      throw new Error(apiJson?.error || `Falha ao redefinir senha no servidor (HTTP ${apiRes.status}).`);
    }

    // 3. Atualiza na persistência local
    try {
      const raw = localStorage.getItem(USERS_STORAGE_KEY);
      if (raw) {
        const accounts = JSON.parse(raw);
        const idx = accounts.findIndex((a: any) => a.user?.id === userId);
        if (idx !== -1) {
          accounts[idx].passwordHash = DEFAULT_TEMPORARY_PASSWORD;
          accounts[idx].user.forcePasswordChange = true;
          localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(accounts));
        }
      }
    } catch (_) { }

    // 4. Broadcast
    try {
      await systemSyncService.publishSystemUpdate('PERMISSIONS', 'users_password_reset', { userId, forcePasswordChange: true });
    } catch (_) { }

    return {
      success: true,
      message: `Senha redefinida com sucesso para ${DEFAULT_TEMPORARY_PASSWORD}. O usuário deverá criar uma nova senha no próximo acesso.`,
      temporaryPassword: DEFAULT_TEMPORARY_PASSWORD
    };
  }

  /**
   * Criação simplificada de novo usuário contendo apenas NOME e LOGIN (Item 20).
   * Status inicial: PENDENTE. Senha inicial: 000000 com forcePasswordChange = true.
   * Provisiona no Firebase Auth utilizando instância secundária sem deslogar o admin.
   */
  export async function createNewUserAccount(
    nome: string,
    login: string
  ): Promise<{ success: boolean; user: AppUser; message: string }> {
    const cleanNome = nome.trim();
    const cleanLogin = login.trim().replace(/\s+/g, '.');

    if (!cleanNome || cleanNome.length < 2) {
      throw new Error('Informe o nome completo do usuário.');
    }
    if (!cleanLogin || cleanLogin.length < 3) {
      throw new Error('O login deve ter pelo menos 3 caracteres.');
    }

    const generatedEmail = `${cleanLogin.toLowerCase()}@caprinexus.local`;
    const targetId = `user_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const newUser: AppUser = {
      id: targetId,
      name: cleanNome,
      username: cleanLogin,
      email: generatedEmail,
      role: 'requester',
      status: 'Pendente',
      forcePasswordChange: true,
      useCustomPermissions: true,
      allowedModules: [],
      specialCapabilities: [],
      permissions: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    } as any;

    await saveCollectionDocToTurso('users', targetId, {
      ...newUser,
      password: DEFAULT_TEMPORARY_PASSWORD
    });

    // 3. Grava na persistência local
    try {
      const raw = localStorage.getItem(USERS_STORAGE_KEY);
      const accounts = raw ? JSON.parse(raw) : [];
      accounts.push({
        user: newUser,
        passwordHash: DEFAULT_TEMPORARY_PASSWORD
      });
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(accounts));
    } catch (_) { }

    // 4. Broadcast
    try {
      await systemSyncService.publishSystemUpdate('PERMISSIONS', 'users_created', { userId: targetId, user: newUser });
    } catch (_) { }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('capri_user_created', { detail: { user: newUser } }));
    }

    return {
      success: true,
      user: newUser,
      message: `Usuário ${cleanLogin} cadastrado com sucesso com status Pendente. Senha inicial: ${DEFAULT_TEMPORARY_PASSWORD}.`
    };
  }

/**
 * Aprova um usuário pendente, alterando status para 'Ativo' e atribuindo módulos iniciais no Turso.
 */
export async function approvePendingUser(
  userId: string,
  allowedModules: string[] = [],
  userMeta?: Partial<AppUser>
): Promise<UserAccessMutationResult> {
  return saveUserAccess(userId, allowedModules, [], {
    ...(userMeta || {}),
    status: 'Ativo'
  });
}

  /**
   * Alterna status entre 'Ativo' e 'Inativo'.
   */
  export async function toggleUserStatus(
    userId: string,
    currentStatus: string = 'Ativo'
  ): Promise<{ success: boolean; newStatus: string }> {
    if (isMasterAdmin(userId)) {
      throw new Error('Operação negada: O status do Administrador Master não pode ser inativado.');
    }

    const nextStatus = currentStatus === 'Ativo' ? 'Inativo' : 'Ativo';
    const updates = { status: nextStatus, ativo: nextStatus === 'Ativo', updatedAt: new Date().toISOString() };

    const headers = buildApiSessionHeaders();
    const apiRes = await fetch('/api/users', {
      method: 'PUT',
      cache: 'no-store',
      headers,
      body: JSON.stringify({
        id: userId,
        targetUserId: userId,
        active: nextStatus === 'Ativo',
        status: nextStatus
      })
    });
    const apiJson = await apiRes.json().catch(() => ({}));
    if (!apiRes.ok || !apiJson?.success) {
      throw new Error(apiJson?.error || `Falha ao atualizar status no servidor (HTTP ${apiRes.status}).`);
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('capri_permissions_updated', {
        detail: {
          userId,
          user: apiJson.user || { id: userId, status: nextStatus, active: nextStatus === 'Ativo' ? 1 : 0 },
          updates: apiJson.user || { status: nextStatus, active: nextStatus === 'Ativo' ? 1 : 0 }
        }
      }));
    }

    try {
      const raw = localStorage.getItem(USERS_STORAGE_KEY);
      if (raw) {
        const accounts = JSON.parse(raw);
        const idx = accounts.findIndex((a: any) => a.user?.id === userId);
        if (idx !== -1) {
          accounts[idx].user.status = nextStatus;
          localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(accounts));
        }
      }
    } catch (_) { }

    try {
      await systemSyncService.publishSystemUpdate('PERMISSIONS', 'users_status_toggled', { userId, status: nextStatus });
    } catch (_) { }

    return { success: true, newStatus: nextStatus };
  }

  export interface ModuleAccessRequestItem {
    moduleKey: string;
    moduleLabel: string;
    requestedAt: string;
    status: 'PENDENTE' | 'APROVADO' | 'REJEITADO';
  }

  /**
   * Registra a solicitação de acesso a um módulo/aba pelo próprio usuário diretamente na interface.
   */
  export async function requestModuleAccess(
    userId: string,
    moduleKey: string,
    moduleLabel?: string,
    user?: Partial<AppUser> | null
  ): Promise<{ success: boolean; message: string }> {
    if (!userId || !moduleKey) {
      throw new Error('Identificador do usuário ou módulo não informado.');
    }

    const normalizedModule = normalizeNavigationId(moduleKey);
    const resolvedLabel = (moduleLabel && moduleLabel !== moduleKey)
      ? moduleLabel
      : getModuleLabel(normalizedModule);
    const now = new Date().toISOString();

    // 1. Busca solicitações atuais do usuário no Turso
    let currentRequested: ModuleAccessRequestItem[] = [];
    try {
      const remoteReq = await fetchCollectionDocFromTurso<any>('module_access_requests', userId);
      if (remoteReq && Array.isArray(remoteReq.requestedModules)) {
        currentRequested = remoteReq.requestedModules;
      }
    } catch (err) {
      console.warn('[UserAccessService] Erro ao ler solicitações de acesso existentes:', err);
    }

    // 2. Verifica se já existe pendência para o módulo
    const alreadyPending = currentRequested.some(
      r => (r.moduleKey === normalizedModule || r.moduleKey === moduleKey) && r.status === 'PENDENTE'
    );

    if (alreadyPending) {
      return {
        success: true,
        message: `A solicitação de liberação para "${resolvedLabel}" já foi enviada e está aguardando aprovação.`
      };
    }

    const updatedRequests: ModuleAccessRequestItem[] = [
      ...currentRequested.filter(r => r.moduleKey !== normalizedModule && r.moduleKey !== moduleKey),
      {
        moduleKey: normalizedModule,
        moduleLabel: resolvedLabel,
        requestedAt: now,
        status: 'PENDENTE'
      }
    ];

    const payload: any = {
      requestedModules: updatedRequests,
      hasPendingAccessRequest: true,
      updatedAt: now
    };

    if (user?.name) payload.name = user.name;
    if (user?.username) payload.username = user.username;
    if (user?.email) payload.email = user.email;

    // Persistência no Turso (capri_collection_docs -> module_access_requests)
    try {
      await saveCollectionDocToTurso('module_access_requests', userId, {
        id: userId,
        ...payload
      });
    } catch (tursoErr) {
      console.warn('[UserAccessService] Aviso ao gravar solicitação de acesso no Turso:', tursoErr);
    }

    // 3. Atualiza cache local de usuários (USERS_STORAGE_KEY)
    try {
      const rawUsers = localStorage.getItem(USERS_STORAGE_KEY);
      if (rawUsers) {
        const accounts = JSON.parse(rawUsers);
        let changed = false;
        accounts.forEach((acc: any) => {
          if (acc.user && (acc.user.id === userId || acc.user.username === user?.username)) {
            acc.user.requestedModules = updatedRequests;
            acc.user.hasPendingAccessRequest = true;
            changed = true;
          }
        });
        if (changed) {
          localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(accounts));
        }
      }
    } catch (_) { }

    // 4. Atualiza cache local da sessão (AUTH_STORAGE_KEY)
    try {
      const rawAuth = localStorage.getItem(AUTH_STORAGE_KEY);
      if (rawAuth) {
        const authUser = JSON.parse(rawAuth);
        authUser.requestedModules = updatedRequests;
        authUser.hasPendingAccessRequest = true;
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authUser));
      }
    } catch (_) { }

    // Notifica o sistema em tempo real para sincronização com administradores
    try {
      await systemSyncService.publishSystemUpdate('PERMISSIONS', 'module_access_requested', {
        userId,
        moduleKey: normalizedModule,
        moduleLabel: resolvedLabel,
        username: user?.username || ''
      });
    } catch (_) { }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('capri_permissions_updated', {
        detail: { userId, requestedModules: updatedRequests, hasPendingAccessRequest: true }
      }));
    }

    return {
      success: true,
      message: `Solicitação de liberação para "${resolvedLabel}" enviada com sucesso aos administradores.`
    };
  }

  /**
   * Aprova a solicitação de acesso a um módulo específico para o usuário.
   * Ao aprovar, concede o módulo e remove a pendência da fila.
   */
  export async function approveModuleAccessRequest(
    userId: string,
    moduleKey: string
  ): Promise<UserAccessMutationResult> {
    const normalizedModule = normalizeNavigationId(moduleKey);

    const tursoUser = await fetchUserFromTursoByIdentity(userId);
    if (!tursoUser) {
      throw new Error('Usuário não encontrado para aprovação de módulo.');
    }

    const reqDoc = await fetchCollectionDocFromTurso<any>('module_access_requests', userId);
    const currentModules: string[] = Array.isArray(tursoUser.allowedModules)
      ? tursoUser.allowedModules
      : Object.keys(tursoUser.permissions || {});
    const currentRequests: ModuleAccessRequestItem[] = Array.isArray(reqDoc?.requestedModules)
      ? reqDoc.requestedModules
      : Array.isArray((tursoUser as any).requestedModules)
      ? (tursoUser as any).requestedModules
      : [];

    const newAllowedModules = Array.from(new Set([...currentModules, normalizedModule]));
    const updatedRequests = currentRequests.filter(
      r => r.moduleKey !== normalizedModule && r.moduleKey !== moduleKey
    );
    const hasRemainingPending = updatedRequests.some(r => r.status === 'PENDENTE');

    await saveCollectionDocToTurso('module_access_requests', userId, {
      id: userId,
      requestedModules: updatedRequests,
      hasPendingAccessRequest: hasRemainingPending,
      updatedAt: new Date().toISOString()
    });

    return saveUserAccess(
      userId,
      newAllowedModules,
      tursoUser.specialCapabilities || [],
      {
        requestedModules: updatedRequests,
        hasPendingAccessRequest: hasRemainingPending,
        status: tursoUser.status === 'Inativo' ? 'Inativo' : 'Ativo',
        username: tursoUser.username,
        email: tursoUser.email,
        name: tursoUser.name,
        displayName: tursoUser.displayName,
        role: tursoUser.role
      }
    );
  }

  /**
   * Rejeita a solicitação de acesso a um módulo.
   * Remove a solicitação para que saia da fila e permita o usuário solicitar novamente no futuro.
   */
  export async function rejectModuleAccessRequest(
    userId: string,
    moduleKey: string
  ): Promise<{ success: boolean; message: string }> {
    const normalizedModule = normalizeNavigationId(moduleKey);
    const reqDoc = await fetchCollectionDocFromTurso<any>('module_access_requests', userId);
    const currentRequests: ModuleAccessRequestItem[] = Array.isArray(reqDoc?.requestedModules) ? reqDoc.requestedModules : [];

    // Remove a solicitação recusada da lista para que suma e possa ser pedida novamente
    const updatedRequests = currentRequests.filter(
      r => r.moduleKey !== normalizedModule && r.moduleKey !== moduleKey
    );

    const hasRemainingPending = updatedRequests.some(r => r.status === 'PENDENTE');
    const now = new Date().toISOString();
    const updates = {
      id: userId,
      requestedModules: updatedRequests,
      hasPendingAccessRequest: hasRemainingPending,
      updatedAt: now
    };

    await saveCollectionDocToTurso('module_access_requests', userId, updates);

    // LocalStorage USERS_STORAGE_KEY
    try {
      const rawUsers = localStorage.getItem(USERS_STORAGE_KEY);
      if (rawUsers) {
        const accounts = JSON.parse(rawUsers);
        const idx = accounts.findIndex((a: any) => a.user?.id === userId);
        if (idx !== -1) {
          accounts[idx].user.requestedModules = updatedRequests;
          accounts[idx].user.hasPendingAccessRequest = hasRemainingPending;
          localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(accounts));
        }
      }
    } catch (_) { }

    // LocalStorage AUTH_STORAGE_KEY
    try {
      const rawAuth = localStorage.getItem(AUTH_STORAGE_KEY);
      if (rawAuth) {
        const authUser = JSON.parse(rawAuth);
        if (authUser.id === userId || (reqDoc?.username && authUser.username === reqDoc.username)) {
          authUser.requestedModules = updatedRequests;
          authUser.hasPendingAccessRequest = hasRemainingPending;
          localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authUser));
        }
      }
    } catch (_) { }

    // Notifica via systemSyncService
    try {
      await systemSyncService.publishSystemUpdate('PERMISSIONS', 'module_access_rejected', {
        userId,
        moduleKey: normalizedModule,
        username: reqDoc?.username || ''
      });
    } catch (_) { }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('capri_permissions_updated', {
        detail: { userId, requestedModules: updatedRequests, hasPendingAccessRequest: hasRemainingPending }
      }));
    }

    return { success: true, message: 'Solicitação de acesso recusada com sucesso.' };
  }

// src/utils/permissionNormalizer.ts
// Normalizador e sanitizador resiliente de permissões e datas para o CAPRI NEXUS

import { PermissionAction, UserPermissions } from '../types';

/**
 * Normaliza qualquer formato legado de ações de módulo (booleano, string, objeto de flags, array)
 * para um array seguro de PermissionAction, prevenindo falhas de runtime como "t.includes is not a function".
 */
export function normalizeModuleActions(rawActions: any): PermissionAction[] {
  if (!rawActions) return [];

  // Formato moderno homologado: array de strings ['view', 'create', ...]
  if (Array.isArray(rawActions)) {
    return rawActions
      .filter((a): a is PermissionAction => typeof a === 'string' && a.trim().length > 0)
      .map(a => a.trim() as PermissionAction);
  }

  // Formato legado 1: string única "view" ou "create"
  if (typeof rawActions === 'string') {
    const clean = rawActions.trim();
    return clean.length > 0 ? [clean as PermissionAction] : [];
  }

  // Formato legado 2: booleano true/false (ex: { nc_ac2: true }) -> converte para visualização segura
  if (typeof rawActions === 'boolean') {
    return rawActions ? ['view'] : [];
  }

  // Formato legado 3: objeto de flags (ex: { view: true, create: false, edit: true })
  if (typeof rawActions === 'object') {
    const actions: PermissionAction[] = [];
    Object.entries(rawActions).forEach(([actionKey, isEnabled]) => {
      if (Boolean(isEnabled) && typeof actionKey === 'string' && actionKey.trim().length > 0) {
        actions.push(actionKey.trim() as PermissionAction);
      }
    });
    return actions;
  }

  return [];
}

/**
 * Normaliza o mapa completo de permissões de um usuário, garantindo que todos os valores
 * sejam arrays seguros e filtrando chaves nulas ou vazias.
 */
export function normalizeUserPermissions(rawPermissions?: any): UserPermissions {
  if (!rawPermissions || typeof rawPermissions !== 'object') {
    return {};
  }

  const normalized: UserPermissions = {};
  Object.keys(rawPermissions).forEach((moduleKey) => {
    const actions = normalizeModuleActions(rawPermissions[moduleKey]);
    if (actions.length > 0) {
      normalized[moduleKey] = actions;
    }
  });

  return normalized;
}

/**
 * Formata qualquer formato de data (string ISO, Timestamp Firestore, Date, YYYY-MM-DD)
 * para o formato oficial brasileiro DD/MM/AAAA, corrigindo anomalias como "Thu Oct 29".
 */
export function formatBrDate(rawDate?: any): string {
  if (!rawDate) return 'Não informada';

  try {
    // 1. Objeto Date nativo
    if (rawDate instanceof Date && !isNaN(rawDate.getTime())) {
      const d = String(rawDate.getDate()).padStart(2, '0');
      const m = String(rawDate.getMonth() + 1).padStart(2, '0');
      const y = rawDate.getFullYear();
      return `${d}/${m}/${y}`;
    }

    // 2. Timestamp Firestore (toMillis ou seconds)
    if (typeof rawDate?.toMillis === 'function') {
      const dt = new Date(rawDate.toMillis());
      if (!isNaN(dt.getTime())) {
        const d = String(dt.getDate()).padStart(2, '0');
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const y = dt.getFullYear();
        return `${d}/${m}/${y}`;
      }
    }
    if (typeof rawDate?.seconds === 'number') {
      const dt = new Date(rawDate.seconds * 1000);
      if (!isNaN(dt.getTime())) {
        const d = String(dt.getDate()).padStart(2, '0');
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const y = dt.getFullYear();
        return `${d}/${m}/${y}`;
      }
    }

    // 3. String de data
    if (typeof rawDate === 'string') {
      const clean = rawDate.trim();
      if (!clean) return 'Não informada';

      // Se já estiver no formato brasileiro DD/MM/AAAA
      if (/^\d{2}\/\d{2}\/\d{4}$/.test(clean)) {
        return clean;
      }

      // Se estiver no formato YYYY-MM-DD ou YYYY-MM-DDTHH:mm:ss...
      const matchYmd = clean.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (matchYmd) {
        return `${matchYmd[3]}/${matchYmd[2]}/${matchYmd[1]}`;
      }

      // Tentativa de parse padrão
      const parsed = new Date(clean);
      if (!isNaN(parsed.getTime())) {
        const d = String(parsed.getDate()).padStart(2, '0');
        const m = String(parsed.getMonth() + 1).padStart(2, '0');
        const y = parsed.getFullYear();
        return `${d}/${m}/${y}`;
      }
    }
  } catch (_) {}

  return 'Não informada';
}

/**
 * Formata data e horário no padrão oficial brasileiro DD/MM/AAAA HH:mm.
 */
export function formatBrDateTime(rawDate?: any): string {
  if (!rawDate) return 'Não informada';

  try {
    let dt: Date | null = null;
    if (rawDate instanceof Date && !isNaN(rawDate.getTime())) {
      dt = rawDate;
    } else if (typeof rawDate?.toMillis === 'function') {
      dt = new Date(rawDate.toMillis());
    } else if (typeof rawDate?.seconds === 'number') {
      dt = new Date(rawDate.seconds * 1000);
    } else if (typeof rawDate === 'string') {
      const parsed = new Date(rawDate);
      if (!isNaN(parsed.getTime())) {
        dt = parsed;
      }
    }

    if (dt && !isNaN(dt.getTime())) {
      const d = String(dt.getDate()).padStart(2, '0');
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const y = dt.getFullYear();
      const h = String(dt.getHours()).padStart(2, '0');
      const min = String(dt.getMinutes()).padStart(2, '0');
      return `${d}/${m}/${y} ${h}:${min}`;
    }
  } catch (_) {}

  return formatBrDate(rawDate);
}


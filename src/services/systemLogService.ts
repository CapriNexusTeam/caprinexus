import { AuditLog, UserRole } from '../types';
import { fetchCollectionFromTurso } from './tursoService';

export const SYSTEM_LOGS_UPDATED_EVENT = 'caprinexus:audit-logs-updated';
const SYSTEM_LOGS_CACHE_KEY = 'caprinexus_system_audit_logs_v1';
const MAX_CACHED_LOGS = 1000;

let systemAuditSchemaEnsured = false;

export type SystemLogCategory = 'AUTH' | 'TICKET' | 'ASSET' | 'USER' | 'OTHER';

export interface SystemLogInput {
  action: string;
  category?: SystemLogCategory;
  level?: string;
  userId?: string;
  username?: string;
  userName?: string;
  details?: Record<string, any> | string;
  userSnapshot?: any;
}

function inferCategory(action: string): SystemLogCategory {
  const lower = String(action || '').toLowerCase();
  if (lower.includes('login') || lower.includes('logout')) return 'AUTH';
  if (lower.includes('ticket') || lower.includes('os_') || lower.includes('nc_') || lower.includes('rebeneficio')) return 'TICKET';
  if (lower.includes('asset') || lower.includes('item') || lower.includes('rdv') || lower.includes('despesa')) return 'ASSET';
  if (
    lower.includes('user') ||
    lower.includes('role') ||
    lower.includes('password') ||
    lower.includes('permission') ||
    lower.includes('signature') ||
    lower.includes('acesso')
  ) {
    return 'USER';
  }
  return 'OTHER';
}

function getCurrentAuthSnapshot(explicitSnapshot?: any): any {
  if (explicitSnapshot && typeof explicitSnapshot === 'object') {
    return explicitSnapshot;
  }
  try {
    if (typeof window !== 'undefined') {
      const raw = localStorage.getItem('talos_auth_user_v2');
      if (raw) return JSON.parse(raw);
    }
  } catch {
    // Silencioso
  }
  return null;
}

function buildTursoLogHeaders(explicitSnapshot?: any): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    if (typeof window !== 'undefined') {
      const sessionToken = localStorage.getItem('capri_session_token_v1');
      if (sessionToken) {
        headers['Authorization'] = `Bearer ${sessionToken}`;
      }
      const userSnap = getCurrentAuthSnapshot(explicitSnapshot);
      if (userSnap) {
        headers['X-Capri-User'] = encodeURIComponent(
          JSON.stringify({
            id: userSnap?.id || '',
            username: userSnap?.username || '',
            email: userSnap?.email || '',
            role: userSnap?.role || '',
            isMaster: Boolean(userSnap?.isMaster),
            permissions: userSnap?.permissions || {},
            allowedModules: Array.isArray(userSnap?.allowedModules) ? userSnap.allowedModules : []
          })
        );
      }
    }
  } catch {
    // Silencioso para nunca impactar sessão
  }
  return headers;
}

async function executeSystemLogSql(
  sql: string,
  args: unknown[] = [],
  explicitSnapshot?: any
): Promise<{ rows: any[] } | null> {
  try {
    const res = await fetch(`/api/turso?_t=${Date.now()}`, {
      method: 'POST',
      cache: 'no-store',
      headers: buildTursoLogHeaders(explicitSnapshot),
      body: JSON.stringify({
        action: 'execute',
        sql,
        args
      })
    });
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    if (json?.success) {
      return { rows: Array.isArray(json.rows) ? json.rows : [] };
    }
    return null;
  } catch {
    return null;
  }
}

export async function ensureSystemAuditLogsTable(explicitSnapshot?: any): Promise<void> {
  if (systemAuditSchemaEnsured) return;
  const res = await executeSystemLogSql(
    `CREATE TABLE IF NOT EXISTS system_audit_logs (
      id TEXT PRIMARY KEY,
      timestamp TEXT,
      user_id TEXT,
      username TEXT,
      user_name TEXT,
      category TEXT,
      level TEXT,
      action TEXT,
      details TEXT,
      metadata_json TEXT
    )`,
    [],
    explicitSnapshot
  );
  if (res !== null) {
    systemAuditSchemaEnsured = true;
  }
}

export function loadCachedSystemAuditLogs(): AuditLog[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = localStorage.getItem(SYSTEM_LOGS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AuditLog[]) : [];
  } catch {
    return [];
  }
}

function saveCachedSystemAuditLogs(logs: AuditLog[]): void {
  try {
    if (typeof window === 'undefined') return;
    localStorage.setItem(SYSTEM_LOGS_CACHE_KEY, JSON.stringify(logs.slice(0, MAX_CACHED_LOGS)));
  } catch {
    // Silencioso
  }
}

function mergeAuditLogs(primary: AuditLog[], secondary: AuditLog[], limit = MAX_CACHED_LOGS): AuditLog[] {
  const byId = new Map<string, AuditLog>();
  for (const item of [...primary, ...secondary]) {
    if (item && item.id && !byId.has(item.id)) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => {
      const ta = new Date((a.createdAt as any) || 0).getTime();
      const tb = new Date((b.createdAt as any) || 0).getTime();
      return (isNaN(tb) ? 0 : tb) - (isNaN(ta) ? 0 : ta);
    })
    .slice(0, limit);
}

function mapTursoRowToAuditLog(row: any): AuditLog {
  let metadata: Record<string, any> = {};
  if (row?.metadata_json) {
    try {
      const parsed = JSON.parse(String(row.metadata_json));
      if (parsed && typeof parsed === 'object') {
        metadata = parsed;
      }
    } catch {
      // Silencioso
    }
  }

  const rawDetails = row?.details ? String(row.details) : '';
  if (rawDetails && !metadata.summary && !metadata.description) {
    try {
      const parsedDetails = JSON.parse(rawDetails);
      if (parsedDetails && typeof parsedDetails === 'object') {
        metadata = { ...parsedDetails, ...metadata };
      } else {
        metadata.summary = rawDetails;
      }
    } catch {
      metadata.summary = rawDetails;
    }
  }

  const userEmail = String(row?.username || row?.user_name || row?.user_id || 'Sistema').trim();
  const userRole = (String(row?.level || metadata.userRole || 'colaborador').trim() || 'colaborador') as UserRole;

  return {
    id: String(row?.id || `log_${Date.now()}`),
    userEmail,
    userRole,
    action: String(row?.action || 'event'),
    details: {
      ...metadata,
      category: row?.category || metadata.category || inferCategory(String(row?.action || '')),
      userName: row?.user_name || metadata.userName || undefined,
      userId: row?.user_id || metadata.userId || undefined
    },
    createdAt: (row?.timestamp || new Date().toISOString()) as any
  };
}

export async function logSystemEvent(input: SystemLogInput): Promise<void> {
  try {
    const authSnap = getCurrentAuthSnapshot(input.userSnapshot);
    const id = `log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const timestamp = new Date().toISOString();
    const userId = String(input.userId || authSnap?.id || '');
    const username = String(input.username || authSnap?.email || authSnap?.username || 'Sistema').trim();
    const userName = String(input.userName || authSnap?.name || authSnap?.displayName || authSnap?.username || username).trim();
    const category = input.category || inferCategory(input.action);
    const level = String(input.level || authSnap?.role || 'colaborador').trim();

    const detailsObj: Record<string, any> =
      typeof input.details === 'string'
        ? { summary: input.details }
        : input.details && typeof input.details === 'object'
        ? JSON.parse(JSON.stringify(input.details))
        : {};

    const detailsText =
      typeof input.details === 'string'
        ? input.details
        : String(detailsObj.summary || detailsObj.description || detailsObj.motivo || input.action);

    const metadataJson = JSON.stringify({
      ...detailsObj,
      category,
      userRole: level,
      userId,
      userName
    });

    const localEntry: AuditLog = {
      id,
      userEmail: username,
      userRole: level as UserRole,
      action: input.action,
      details: {
        ...detailsObj,
        category,
        userName,
        userId
      },
      createdAt: timestamp as any
    };

    const currentCached = loadCachedSystemAuditLogs();
    const updatedCache = mergeAuditLogs([localEntry], currentCached, MAX_CACHED_LOGS);
    saveCachedSystemAuditLogs(updatedCache);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(SYSTEM_LOGS_UPDATED_EVENT));
    }

    await ensureSystemAuditLogsTable(authSnap);
    await executeSystemLogSql(
      `INSERT OR REPLACE INTO system_audit_logs (
        id, timestamp, user_id, username, user_name, category, level, action, details, metadata_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, timestamp, userId, username, userName, category, level, input.action, detailsText, metadataJson],
      authSnap
    );
  } catch {
    // Gravação silenciosa para nunca bloquear login, logout ou fluxos operacionais
  }
}

function normalizeAuditTimestampToIso(rawTs: unknown, fallbackTs?: unknown): string {
  const tryParse = (val: unknown): string => {
    if (!val) return '';
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed || trimmed === '[object Object]') return '';
      const d = new Date(trimmed);
      return isNaN(d.getTime()) ? '' : d.toISOString();
    }
    if (typeof val === 'number' && Number.isFinite(val)) {
      const d = new Date(val > 1e12 ? val : val * 1000);
      return isNaN(d.getTime()) ? '' : d.toISOString();
    }
    if (typeof val === 'object') {
      const obj = val as any;
      if (typeof obj.toDate === 'function') {
        try {
          const d = obj.toDate();
          if (d instanceof Date && !isNaN(d.getTime())) return d.toISOString();
        } catch {}
      }
      const sec = obj.seconds ?? obj._seconds;
      if (sec !== undefined && sec !== null && !isNaN(Number(sec))) {
        const d = new Date(Number(sec) * 1000);
        return isNaN(d.getTime()) ? '' : d.toISOString();
      }
    }
    return '';
  };

  return tryParse(rawTs) || tryParse(fallbackTs) || '';
}

function mapLegacyAuditRowToAuditLog(row: any): AuditLog {
  let parsed: Record<string, any> = {};
  if (row?.raw_data) {
    try {
      const p = JSON.parse(String(row.raw_data));
      if (p && typeof p === 'object') parsed = p;
    } catch {
      // Silencioso
    }
  } else if (row && typeof row === 'object') {
    parsed = row;
  }

  const action = String(parsed.action || row?.action || 'event');
  const rawDetails =
    parsed.details && typeof parsed.details === 'object'
      ? parsed.details
      : row?.details && typeof row.details === 'object'
      ? row.details
      : {};
  const userEmail = String(
    parsed.userEmail || row?.user_email || row?.userEmail || parsed.username || 'Sistema'
  ).trim();
  const userRole = (String(
    parsed.userRole || row?.user_role || row?.userRole || 'requester'
  ).trim() || 'requester') as UserRole;
  const createdAtIso =
    normalizeAuditTimestampToIso(
      parsed.createdAt ?? row?.createdAt,
      row?.created_at ?? row?.updatedAt
    ) || new Date(0).toISOString();

  return {
    id: String(parsed.id || row?.id || `legacy_${Math.random().toString(36).slice(2, 8)}`),
    userEmail,
    userRole,
    action,
    details: {
      ...rawDetails,
      category: rawDetails.category || inferCategory(action)
    },
    createdAt: createdAtIso as any
  };
}

export async function fetchSystemAuditLogsFromTurso(limit = MAX_CACHED_LOGS): Promise<AuditLog[]> {
  const cached = loadCachedSystemAuditLogs();
  try {
    await ensureSystemAuditLogsTable();
    const [sysRes, legacyRes, collDocs] = await Promise.all([
      executeSystemLogSql(
        `SELECT id, timestamp, user_id, username, user_name, category, level, action, details, metadata_json
         FROM system_audit_logs
         ORDER BY timestamp DESC
         LIMIT ?`,
        [limit]
      ),
      executeSystemLogSql(
        `SELECT id, user_email, user_role, action, created_at, raw_data
         FROM audit_logs
         LIMIT ?`,
        [limit]
      ),
      fetchCollectionFromTurso<any>('auditLogs', limit).catch(() => [])
    ]);

    const sysLogs = sysRes && Array.isArray(sysRes.rows) ? sysRes.rows.map(mapTursoRowToAuditLog) : [];
    const legacyTableLogs = legacyRes && Array.isArray(legacyRes.rows) ? legacyRes.rows.map(mapLegacyAuditRowToAuditLog) : [];
    const legacyCollLogs = Array.isArray(collDocs) ? collDocs.map(mapLegacyAuditRowToAuditLog) : [];

    const remoteLogs = [...sysLogs, ...legacyTableLogs, ...legacyCollLogs];
    if (remoteLogs.length > 0) {
      const merged = mergeAuditLogs(remoteLogs, cached, limit);
      saveCachedSystemAuditLogs(merged);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(SYSTEM_LOGS_UPDATED_EVENT));
      }
      return merged;
    }
  } catch {
    // Fallback silencioso para cache local
  }
  return cached;
}

export async function fetchSystemAuditLogsCountFromTurso(): Promise<number> {
  const cachedCount = loadCachedSystemAuditLogs().length;
  try {
    await ensureSystemAuditLogsTable();
    const [sysRes, legacyRes] = await Promise.all([
      executeSystemLogSql('SELECT COUNT(*) as total FROM system_audit_logs'),
      executeSystemLogSql('SELECT COUNT(*) as total FROM audit_logs')
    ]);
    const sysTotal = Number(sysRes?.rows?.[0]?.total ?? 0);
    const legacyTotal = Number(legacyRes?.rows?.[0]?.total ?? 0);
    return Math.max(sysTotal + legacyTotal, cachedCount);
  } catch {
    return cachedCount;
  }
}

export async function deleteSystemAuditLog(logId: string): Promise<void> {
  try {
    const filtered = loadCachedSystemAuditLogs().filter(l => l.id !== logId);
    saveCachedSystemAuditLogs(filtered);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(SYSTEM_LOGS_UPDATED_EVENT));
    }
    await ensureSystemAuditLogsTable();
    await executeSystemLogSql('DELETE FROM system_audit_logs WHERE id = ?', [logId]);
  } catch {
    // Silencioso
  }
}

export async function batchDeleteSystemAuditLogs(logIds: string[]): Promise<void> {
  if (!Array.isArray(logIds) || logIds.length === 0) return;
  try {
    const idsSet = new Set(logIds);
    const filtered = loadCachedSystemAuditLogs().filter(l => !idsSet.has(l.id));
    saveCachedSystemAuditLogs(filtered);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(SYSTEM_LOGS_UPDATED_EVENT));
    }
    await ensureSystemAuditLogsTable();
    const chunkSize = 100;
    for (let i = 0; i < logIds.length; i += chunkSize) {
      const chunk = logIds.slice(i, i + chunkSize);
      const placeholders = chunk.map(() => '?').join(', ');
      await executeSystemLogSql(`DELETE FROM system_audit_logs WHERE id IN (${placeholders})`, chunk);
    }
  } catch {
    // Silencioso
  }
}

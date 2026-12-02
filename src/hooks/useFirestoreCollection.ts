import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  fetchCollectionFromTurso,
  getTursoClient,
  saveCollectionDocToTurso,
  deleteCollectionDocFromTurso
} from '../services/tursoService';
import { getSafeDate } from '../utils';

export interface UseFirestoreCollectionOptions {
  orderByField?: string;
  orderDirection?: 'asc' | 'desc';
  limitCount?: number;
  initialData?: any[];
}

function sanitizeFirestoreData<T>(data: T): T {
  if (data === null || data === undefined) return data;
  if (Array.isArray(data)) {
    return data.map(item => sanitizeFirestoreData(item)) as unknown as T;
  }
  if (typeof data === 'object' && !(data instanceof Date)) {
    const sanitized: any = {};
    for (const [key, value] of Object.entries(data as any)) {
      if (value !== undefined) {
        sanitized[key] = sanitizeFirestoreData(value);
      }
    }
    return sanitized as T;
  }
  return data;
}

// Global in-memory cache shared across the session to guarantee 0ms instant route switching
const globalMemoryCache = new Map<string, any[]>();

function buildCacheKey(collectionName: string, options?: UseFirestoreCollectionOptions): string {
  const hasQueryOptions = Boolean(options?.orderByField || options?.orderDirection || options?.limitCount);
  if (!hasQueryOptions) return collectionName;
  return `${collectionName}::${options?.orderByField || ''}::${options?.orderDirection || 'asc'}::${options?.limitCount || ''}`;
}

export function clearFirestoreCollectionCaches(collectionName?: string): void {
  if (!collectionName) {
    globalMemoryCache.clear();
    if (typeof localStorage !== 'undefined') {
      const toDelete: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('talos_cache_') || k.startsWith('talos_cleared_'))) {
          toDelete.push(k);
        }
      }
      toDelete.forEach(k => {
        try { localStorage.removeItem(k); } catch {}
      });
    }
    return;
  }

  Array.from(globalMemoryCache.keys()).forEach((key) => {
    if (key === collectionName || key.startsWith(`${collectionName}::`)) {
      globalMemoryCache.delete(key);
    }
  });
  if (typeof localStorage !== 'undefined') {
    const toDelete: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (
        k &&
        (k === `talos_cache_${collectionName}` ||
          k.startsWith(`talos_cache_${collectionName}::`) ||
          k === `talos_cleared_${collectionName}` ||
          k.startsWith(`talos_cleared_${collectionName}::`))
      ) {
        toDelete.push(k);
      }
    }
    toDelete.forEach(k => {
      try { localStorage.removeItem(k); } catch {}
    });
  }
}

if (typeof window !== 'undefined') {
  const w = window as any;
  if (!w.__capriFirestoreCacheEventsRegistered) {
    w.__capriFirestoreCacheEventsRegistered = true;
    window.addEventListener('capri_nexus_logout', () => clearFirestoreCollectionCaches());
    window.addEventListener('capri_clear_operational_caches', (evt: Event) => {
      const detail = (evt as CustomEvent<any>)?.detail;
      if (!detail?.scope || detail.scope === 'all' || detail.scope === 'logout') {
        clearFirestoreCollectionCaches();
      } else {
        clearFirestoreCollectionCaches(detail.scope);
      }
    });
  }
}

function getInitialCachedData<T>(cacheKey: string, initialData?: T[]): T[] {
  // 1. Memória da sessão (0ms)
  if (globalMemoryCache.has(cacheKey)) {
    const memData = globalMemoryCache.get(cacheKey);
    if (Array.isArray(memData)) {
      return memData;
    }
  }

  // 2. LocalStorage persistente (0ms)
  try {
    const stored = localStorage.getItem(`talos_cache_${cacheKey}`);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        globalMemoryCache.set(cacheKey, parsed);
        return parsed;
      }
    }
  } catch (e) {
    // Falha silenciosa de leitura de cache
  }

  // 3. Fallback estático inicial se fornecido
  if (initialData && Array.isArray(initialData) && initialData.length > 0) {
    globalMemoryCache.set(cacheKey, initialData);
    return initialData;
  }

  return [];
}

export function useFirestoreCollection<T extends { id?: any }>(
  collectionName: string,
  options?: UseFirestoreCollectionOptions
) {
  const cacheKey = useMemo(
    () => buildCacheKey(collectionName, options),
    [collectionName, options?.orderByField, options?.orderDirection, options?.limitCount]
  );
  const cachedData = useMemo(() => getInitialCachedData<T>(cacheKey, options?.initialData), [cacheKey]);
  const [data, setData] = useState<T[]>(cachedData);
  const [loading, setLoading] = useState<boolean>(!globalMemoryCache.has(cacheKey));
  const [syncedWithServer, setSyncedWithServer] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);
  const latestDataRef = useRef<T[]>(cachedData);
  latestDataRef.current = data;

  const persistCacheSnapshot = useCallback((items: T[]) => {
    globalMemoryCache.set(cacheKey, items);
    try {
      localStorage.setItem(`talos_cache_${cacheKey}`, JSON.stringify(items));
      if (items.length > 0) {
        localStorage.removeItem(`talos_cleared_${cacheKey}`);
      }
    } catch {}
  }, [cacheKey]);

  const refreshFromServer = useCallback(async (): Promise<T[]> => {
    const items = await fetchCollectionFromTurso<T>(collectionName);
    if (items.length === 0 && latestDataRef.current.length > 0) {
      setSyncedWithServer(true);
      setLoading(false);
      setError(null);
      return latestDataRef.current;
    }
    latestDataRef.current = items;
    setData(items);
    persistCacheSnapshot(items);
    setSyncedWithServer(true);
    setLoading(false);
    setError(null);
    return items;
  }, [collectionName, persistCacheSnapshot]);

  useEffect(() => {
    let isSubscribed = true;
    let lastServerSyncAt = 0;

    const loadFromTurso = async () => {
      if (!isSubscribed) return;
      try {
        const tursoItems = await fetchCollectionFromTurso<T>(collectionName);
        if (!isSubscribed) return;
        if (Array.isArray(tursoItems) && (tursoItems.length > 0 || latestDataRef.current.length === 0)) {
          latestDataRef.current = tursoItems;
          setData(tursoItems);
          persistCacheSnapshot(tursoItems);
        }
        setSyncedWithServer(true);
        setLoading(false);
        setError(null);
      } catch (err: any) {
        if (!isSubscribed) return;
        console.warn(`[useTursoCollection] Erro ao carregar '${collectionName}':`, err);
        setError(err);
        setLoading(false);
      }
    };

    const forceServerRevalidate = () => {
      if (!isSubscribed) return;
      const now = Date.now();
      if (now - lastServerSyncAt < 2500) return;
      lastServerSyncAt = now;
      void loadFromTurso();
    };

    const handleLogoutEvent = () => {
      if (!isSubscribed) return;
      clearFirestoreCollectionCaches(collectionName);
      latestDataRef.current = [];
      setData([]);
      setSyncedWithServer(false);
    };

    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        forceServerRevalidate();
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('focus', forceServerRevalidate);
      window.addEventListener('online', forceServerRevalidate);
      window.addEventListener('capri_nexus_logout', handleLogoutEvent);
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', handleVisibility);
      }
    }

    void loadFromTurso();

    return () => {
      isSubscribed = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', forceServerRevalidate);
        window.removeEventListener('online', forceServerRevalidate);
        window.removeEventListener('capri_nexus_logout', handleLogoutEvent);
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', handleVisibility);
        }
      }
    };
  }, [collectionName, persistCacheSnapshot]);

  const rollbackSnapshot = useCallback((previousSnapshot: T[]) => {
    latestDataRef.current = previousSnapshot;
    setData(previousSnapshot);
    persistCacheSnapshot(previousSnapshot);
  }, [persistCacheSnapshot]);

  const addDoc = useCallback(
    async (item: Omit<T, 'id'> & { id?: any }, customId?: string | number): Promise<string> => {
      const targetId = customId !== undefined ? String(customId) : (item.id !== undefined ? String(item.id) : undefined);
      const id = targetId || `${collectionName}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const nowIso = new Date().toISOString();
      const rawPayload = {
        ...item,
        id,
        createdAt: (item as any).createdAt || nowIso,
        updatedAt: nowIso,
      };

      const previousSnapshot = latestDataRef.current;
      const next = [rawPayload as unknown as T, ...previousSnapshot.filter(x => String(x.id) !== String(id))];
      latestDataRef.current = next;
      setData(next);
      persistCacheSnapshot(next);

      try {
        const ok = await saveCollectionDocToTurso(collectionName, String(id), sanitizeFirestoreData(rawPayload));
        if (!ok) {
          throw new Error(`Falha ao gravar registro em '${collectionName}' no Turso.`);
        }
        setError(null);
        setSyncedWithServer(true);
        return String(id);
      } catch (err: any) {
        rollbackSnapshot(previousSnapshot);
        setError(err);
        throw err;
      }
    },
    [collectionName, persistCacheSnapshot, rollbackSnapshot]
  );

  const updateDoc = useCallback(
    async (id: string | number, updates: Partial<T>): Promise<void> => {
      const nowIso = new Date().toISOString();
      const rawPayload = {
        ...updates,
        updatedAt: nowIso,
      };

      const previousSnapshot = latestDataRef.current;
      const existing = previousSnapshot.find(item => String(item.id) === String(id));
      const mergedPayload = existing ? { ...existing, ...rawPayload, id: String(id) } : { ...rawPayload, id: String(id) };
      const next = previousSnapshot.map(item => String(item.id) === String(id) ? { ...item, ...rawPayload } : item);
      latestDataRef.current = next;
      setData(next);
      persistCacheSnapshot(next);

      try {
        const ok = await saveCollectionDocToTurso(collectionName, String(id), sanitizeFirestoreData(mergedPayload));
        if (!ok) {
          throw new Error(`Falha ao atualizar registro em '${collectionName}' no Turso.`);
        }
        setError(null);
        setSyncedWithServer(true);
      } catch (err: any) {
        rollbackSnapshot(previousSnapshot);
        setError(err);
        throw err;
      }
    },
    [collectionName, persistCacheSnapshot, rollbackSnapshot]
  );

  const deleteDoc = useCallback(
    async (id: string | number): Promise<void> => {
      const previousSnapshot = latestDataRef.current;
      const next = previousSnapshot.filter(item => String(item.id) !== String(id));
      latestDataRef.current = next;
      setData(next);
      persistCacheSnapshot(next);
      if (next.length === 0) {
        try { localStorage.setItem(`talos_cleared_${cacheKey}`, 'true'); } catch {}
      }

      try {
        const ok = await deleteCollectionDocFromTurso(collectionName, String(id));
        if (!ok) {
          throw new Error(`Falha ao excluir registro em '${collectionName}' no Turso.`);
        }
        setError(null);
        setSyncedWithServer(true);
      } catch (err: any) {
        rollbackSnapshot(previousSnapshot);
        setError(err);
        throw err;
      }
    },
    [collectionName, cacheKey, persistCacheSnapshot, rollbackSnapshot]
  );

  const batchAdd = useCallback(
    async (items: (Omit<T, 'id'> & { id?: any })[]): Promise<void> => {
      if (!items || items.length === 0) return;

      const nowIso = new Date().toISOString();
      const formattedItems = items.map((item, idx) => ({
        ...item,
        id: item.id !== undefined ? item.id : `${collectionName}_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: (item as any).createdAt || nowIso,
        updatedAt: nowIso,
      })) as unknown as T[];

      const previousSnapshot = latestDataRef.current;
      const addedIds = new Set(formattedItems.map(i => String(i.id)));
      const next = [...formattedItems, ...previousSnapshot.filter(p => !addedIds.has(String(p.id)))];
      latestDataRef.current = next;
      setData(next);
      persistCacheSnapshot(next);

      try {
        const client = getTursoClient();
        const chunkSize = 50;
        for (let i = 0; i < formattedItems.length; i += chunkSize) {
          const chunk = formattedItems.slice(i, i + chunkSize);
          const statements = chunk.map((item: any) => {
            const sanitized = sanitizeFirestoreData(item);
            return {
              sql: `
                INSERT INTO capri_collection_docs (
                  collection_name, doc_id, area, status, created_at, updated_at, raw_data
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(collection_name, doc_id) DO UPDATE SET
                  area = excluded.area,
                  status = excluded.status,
                  updated_at = excluded.updated_at,
                  raw_data = excluded.raw_data
              `,
              args: [
                collectionName,
                String(sanitized.id),
                sanitized.area ? String(sanitized.area) : (sanitized.setor ? String(sanitized.setor) : null),
                sanitized.status ? String(sanitized.status) : null,
                String(sanitized.createdAt || nowIso),
                String(sanitized.updatedAt || nowIso),
                JSON.stringify(sanitized)
              ]
            };
          });
          await client.batch(statements);
        }
        setError(null);
        setSyncedWithServer(true);
      } catch (err: any) {
        rollbackSnapshot(previousSnapshot);
        setError(err);
        throw err;
      }
    },
    [collectionName, persistCacheSnapshot, rollbackSnapshot]
  );

  const batchDelete = useCallback(
    async (ids: (string | number)[]): Promise<void> => {
      if (!ids || ids.length === 0) return;
      const idsSet = new Set(ids.map(String));

      const previousSnapshot = latestDataRef.current;
      const next = previousSnapshot.filter(item => !idsSet.has(String(item.id)));
      latestDataRef.current = next;
      setData(next);
      persistCacheSnapshot(next);
      if (next.length === 0) {
        try { localStorage.setItem(`talos_cleared_${cacheKey}`, 'true'); } catch {}
      }

      try {
        const client = getTursoClient();
        const chunkSize = 50;
        const idsArray = Array.from(ids);
        for (let i = 0; i < idsArray.length; i += chunkSize) {
          const chunk = idsArray.slice(i, i + chunkSize);
          const statements = chunk.map(id => ({
            sql: 'DELETE FROM capri_collection_docs WHERE collection_name = ? AND doc_id = ?',
            args: [collectionName, String(id)]
          }));
          await client.batch(statements);
        }
        setError(null);
        setSyncedWithServer(true);
      } catch (err: any) {
        rollbackSnapshot(previousSnapshot);
        setError(err);
        throw err;
      }
    },
    [collectionName, cacheKey, persistCacheSnapshot, rollbackSnapshot]
  );

  return {
    data,
    loading,
    syncedWithServer,
    error,
    addDoc,
    updateDoc,
    deleteDoc,
    batchAdd,
    batchDelete,
    refreshFromServer,
  };
}

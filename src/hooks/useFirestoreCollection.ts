import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import firebase from 'firebase/compat/app';
import { db, auth } from '../services/firebaseConfig';
import { fetchCollectionFromTurso } from '../services/tursoService';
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

  const mapSnapshotItems = useCallback((snapshot: firebase.firestore.QuerySnapshot): T[] => {
    return snapshot.docs.map((doc) => {
      const docData = doc.data();
      const rawId = doc.id || (docData.id !== undefined ? docData.id : doc.id);
      return {
        ...docData,
        id: rawId,
        createdAt: docData.createdAt
          ? getSafeDate(docData.createdAt.toDate ? docData.createdAt.toDate() : docData.createdAt).toISOString()
          : undefined,
        updatedAt: docData.updatedAt
          ? getSafeDate(docData.updatedAt.toDate ? docData.updatedAt.toDate() : docData.updatedAt).toISOString()
          : undefined,
      };
    }) as unknown as T[];
  }, []);

  const buildQuery = useCallback((): firebase.firestore.Query => {
    let q: firebase.firestore.Query = db.collection(collectionName);
    if (options?.orderByField) {
      q = q.orderBy(options.orderByField, options.orderDirection || 'asc');
    }
    if (options?.limitCount) {
      q = q.limit(options.limitCount);
    }
    return q;
  }, [collectionName, options?.orderByField, options?.orderDirection, options?.limitCount]);

  const refreshFromServer = useCallback(async (): Promise<T[]> => {
    const snapshot = await buildQuery().get({ source: 'server' });
    const items = mapSnapshotItems(snapshot);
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
  }, [buildQuery, mapSnapshotItems, persistCacheSnapshot]);

  useEffect(() => {
    let unsubscribeSnapshot: (() => void) | null = null;
    let isSubscribed = true;
    let retryTimer: NodeJS.Timeout | null = null;
    let lastServerSyncAt = 0;

    const setupListener = () => {
      if (!isSubscribed) return;
      if (unsubscribeSnapshot) {
        unsubscribeSnapshot();
        unsubscribeSnapshot = null;
      }

      const q = buildQuery();

      unsubscribeSnapshot = q.onSnapshot(
        (snapshot) => {
          if (!isSubscribed) return;
          const items = mapSnapshotItems(snapshot);

          if (items.length === 0 && latestDataRef.current.length > 0) {
            setLoading(false);
            setError(null);
            return;
          }

          latestDataRef.current = items;
          setData(items);
          persistCacheSnapshot(items);
          if (!snapshot.metadata?.fromCache) {
            setSyncedWithServer(true);
          }

          setLoading(false);
          setError(null);
        },
        (err) => {
          console.warn(`[useFirestoreCollection] Offline/error na coleção '${collectionName}':`, err);
          setError(err);
          setLoading(false);
          // Reconexão automática em caso de permissão negada durante transição de auth ou indisponibilidade
          if (isSubscribed && (err.code === 'permission-denied' || err.code === 'unavailable')) {
            if (retryTimer) clearTimeout(retryTimer);
            retryTimer = setTimeout(() => {
              if (isSubscribed) {
                setupListener();
              }
            }, 2000);
          }
        }
      );
    };

    const forceServerRevalidate = () => {
      if (!isSubscribed) return;
      const now = Date.now();
      if (now - lastServerSyncAt < 2500) return;
      lastServerSyncAt = now;
      refreshFromServer().catch(() => {});
    };

    // Escuta transições de autenticação para reatar listener assim que o usuário estiver autenticado
    const unsubscribeAuth = auth.onAuthStateChanged((user) => {
      if (user && isSubscribed) {
        setupListener();
        forceServerRevalidate();
      }
    });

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

    // Carrega dados do novo Turso (capri_collection_docs) imediatamente
    fetchCollectionFromTurso<T>(collectionName)
      .then((tursoItems) => {
        if (!isSubscribed || !Array.isArray(tursoItems) || tursoItems.length === 0) return;
        latestDataRef.current = tursoItems;
        setData(tursoItems);
        persistCacheSnapshot(tursoItems);
        setSyncedWithServer(true);
        setLoading(false);
        setError(null);
      })
      .catch(() => {});

    // Inicia o listener de imediato
    setupListener();

    return () => {
      isSubscribed = false;
      if (retryTimer) clearTimeout(retryTimer);
      if (unsubscribeSnapshot) unsubscribeSnapshot();
      unsubscribeAuth();
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', forceServerRevalidate);
        window.removeEventListener('online', forceServerRevalidate);
        window.removeEventListener('capri_nexus_logout', handleLogoutEvent);
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', handleVisibility);
        }
      }
    };
  }, [collectionName, buildQuery, mapSnapshotItems, persistCacheSnapshot, refreshFromServer]);

  const rollbackSnapshot = useCallback((previousSnapshot: T[]) => {
    latestDataRef.current = previousSnapshot;
    setData(previousSnapshot);
    persistCacheSnapshot(previousSnapshot);
  }, [persistCacheSnapshot]);

  const addDoc = useCallback(
    async (item: Omit<T, 'id'> & { id?: any }, customId?: string | number): Promise<string> => {
      const colRef = db.collection(collectionName);
      const targetId = customId !== undefined ? String(customId) : (item.id !== undefined ? String(item.id) : undefined);
      const docRef = targetId ? colRef.doc(targetId) : colRef.doc();
      const id = item.id !== undefined ? item.id : docRef.id;
      const rawPayload = {
        ...item,
        id,
        createdAt: (item as any).createdAt || new Date(),
        updatedAt: new Date(),
      };

      const previousSnapshot = latestDataRef.current;
      const next = [rawPayload as unknown as T, ...previousSnapshot.filter(x => String(x.id) !== String(id))];
      latestDataRef.current = next;
      setData(next);
      persistCacheSnapshot(next);

      try {
        await docRef.set(sanitizeFirestoreData(rawPayload), { merge: true });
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
      const rawPayload = {
        ...updates,
        updatedAt: new Date(),
      };

      const previousSnapshot = latestDataRef.current;
      const next = previousSnapshot.map(item => String(item.id) === String(id) ? { ...item, ...rawPayload } : item);
      latestDataRef.current = next;
      setData(next);
      persistCacheSnapshot(next);

      try {
        await db.collection(collectionName).doc(String(id)).set(sanitizeFirestoreData(rawPayload), { merge: true });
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
        await db.collection(collectionName).doc(String(id)).delete();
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

      const formattedItems = items.map(item => ({
        ...item,
        id: item.id !== undefined ? item.id : db.collection(collectionName).doc().id,
        createdAt: (item as any).createdAt || new Date(),
        updatedAt: new Date(),
      })) as unknown as T[];

      const previousSnapshot = latestDataRef.current;
      const addedIds = new Set(formattedItems.map(i => String(i.id)));
      const next = [...formattedItems, ...previousSnapshot.filter(p => !addedIds.has(String(p.id)))];
      latestDataRef.current = next;
      setData(next);
      persistCacheSnapshot(next);

      try {
        const chunkSize = 400;
        const colRef = db.collection(collectionName);
        for (let i = 0; i < formattedItems.length; i += chunkSize) {
          const chunk = formattedItems.slice(i, i + chunkSize);
          const batch = db.batch();
          for (const item of chunk) {
            const targetId = String((item as any).id);
            batch.set(colRef.doc(targetId), sanitizeFirestoreData(item), { merge: true });
          }
          await batch.commit();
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
        const chunkSize = 400;
        const colRef = db.collection(collectionName);
        const idsArray = Array.from(ids);
        for (let i = 0; i < idsArray.length; i += chunkSize) {
          const chunk = idsArray.slice(i, i + chunkSize);
          const batch = db.batch();
          for (const id of chunk) {
            batch.delete(colRef.doc(String(id)));
          }
          await batch.commit();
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

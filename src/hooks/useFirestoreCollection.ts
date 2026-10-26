import { useState, useEffect, useCallback, useMemo } from 'react';
import firebase from 'firebase/compat/app';
import { db, auth } from '../services/firebaseConfig';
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

function getInitialCachedData<T>(collectionName: string, initialData?: T[]): T[] {
  // 1. Memória da sessão (0ms)
  if (globalMemoryCache.has(collectionName)) {
    const memData = globalMemoryCache.get(collectionName);
    if (Array.isArray(memData) && memData.length > 0) {
      return memData;
    }
  }

  // 2. LocalStorage persistente (0ms)
  try {
    const stored = localStorage.getItem(`talos_cache_${collectionName}`);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) {
        globalMemoryCache.set(collectionName, parsed);
        return parsed;
      }
    }
  } catch (e) {
    // Falha silenciosa de leitura de cache
  }

  // 3. Fallback estático inicial se fornecido
  if (initialData && Array.isArray(initialData) && initialData.length > 0) {
    globalMemoryCache.set(collectionName, initialData);
    return initialData;
  }

  return [];
}

export function useFirestoreCollection<T extends { id?: any }>(
  collectionName: string,
  options?: UseFirestoreCollectionOptions
) {
  const cachedData = useMemo(() => getInitialCachedData<T>(collectionName, options?.initialData), [collectionName]);
  const [data, setData] = useState<T[]>(cachedData);
  const [loading, setLoading] = useState<boolean>(cachedData.length === 0);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let unsubscribeSnapshot: (() => void) | null = null;
    let isSubscribed = true;
    let retryTimer: NodeJS.Timeout | null = null;

    const setupListener = () => {
      if (!isSubscribed) return;
      if (unsubscribeSnapshot) {
        unsubscribeSnapshot();
        unsubscribeSnapshot = null;
      }

      let q: firebase.firestore.Query = db.collection(collectionName);
      if (options?.orderByField) {
        q = q.orderBy(options.orderByField, options.orderDirection || 'asc');
      }
      if (options?.limitCount) {
        q = q.limit(options.limitCount);
      }

      unsubscribeSnapshot = q.onSnapshot(
        (snapshot) => {
          if (!isSubscribed) return;
          const items = snapshot.docs.map((doc) => {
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

          // Se Firestore responder com dados, atualiza estado e caches
          if (items.length > 0) {
            setData(items);
            globalMemoryCache.set(collectionName, items);
            try {
              localStorage.setItem(`talos_cache_${collectionName}`, JSON.stringify(items));
              localStorage.removeItem(`talos_cleared_${collectionName}`);
            } catch {}
          } else {
            // A coleção está vazia no Firestore: reflete a realidade do banco de dados (0 registros)
            setData([]);
            globalMemoryCache.set(collectionName, []);
            try {
              localStorage.setItem(`talos_cache_${collectionName}`, JSON.stringify([]));
            } catch {}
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

    // Escuta transições de autenticação para reatar listener assim que o usuário estiver autenticado
    const unsubscribeAuth = auth.onAuthStateChanged((user) => {
      if (user && isSubscribed) {
        setupListener();
      }
    });

    // Inicia o listener de imediato
    setupListener();

    return () => {
      isSubscribed = false;
      if (retryTimer) clearTimeout(retryTimer);
      if (unsubscribeSnapshot) unsubscribeSnapshot();
      unsubscribeAuth();
    };
  }, [collectionName, options?.orderByField, options?.orderDirection, options?.limitCount]);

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

      // Atualização otimista imediata (0ms)
      setData(prev => {
        const next = [rawPayload as unknown as T, ...prev.filter(x => String(x.id) !== String(id))];
        globalMemoryCache.set(collectionName, next);
        try { 
          localStorage.setItem(`talos_cache_${collectionName}`, JSON.stringify(next)); 
          localStorage.removeItem(`talos_cleared_${collectionName}`);
        } catch {}
        return next;
      });

      await docRef.set(sanitizeFirestoreData(rawPayload), { merge: true });
      return String(id);
    },
    [collectionName]
  );

  const updateDoc = useCallback(
    async (id: string | number, updates: Partial<T>): Promise<void> => {
      const rawPayload = {
        ...updates,
        updatedAt: new Date(),
      };

      // Atualização otimista imediata (0ms)
      setData(prev => {
        const next = prev.map(item => String(item.id) === String(id) ? { ...item, ...rawPayload } : item);
        globalMemoryCache.set(collectionName, next);
        try { localStorage.setItem(`talos_cache_${collectionName}`, JSON.stringify(next)); } catch {}
        return next;
      });

      await db.collection(collectionName).doc(String(id)).set(sanitizeFirestoreData(rawPayload), { merge: true });
    },
    [collectionName]
  );

  const deleteDoc = useCallback(
    async (id: string | number): Promise<void> => {
      // Atualização otimista imediata (0ms)
      setData(prev => {
        const next = prev.filter(item => String(item.id) !== String(id));
        globalMemoryCache.set(collectionName, next);
        try { 
          localStorage.setItem(`talos_cache_${collectionName}`, JSON.stringify(next)); 
          if (next.length === 0) {
            localStorage.setItem(`talos_cleared_${collectionName}`, 'true');
          }
        } catch {}
        return next;
      });

      await db.collection(collectionName).doc(String(id)).delete();
    },
    [collectionName]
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

      // Atualização otimista imediata (0ms)
      setData(prev => {
        const next = [...formattedItems, ...prev];
        globalMemoryCache.set(collectionName, next);
        try { 
          localStorage.setItem(`talos_cache_${collectionName}`, JSON.stringify(next)); 
          localStorage.removeItem(`talos_cleared_${collectionName}`);
        } catch {}
        return next;
      });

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
    },
    [collectionName]
  );

  const batchDelete = useCallback(
    async (ids: (string | number)[]): Promise<void> => {
      if (!ids || ids.length === 0) return;
      const idsSet = new Set(ids.map(String));

      // Atualização otimista imediata (0ms)
      setData(prev => {
        const next = prev.filter(item => !idsSet.has(String(item.id)));
        globalMemoryCache.set(collectionName, next);
        try { 
          localStorage.setItem(`talos_cache_${collectionName}`, JSON.stringify(next)); 
          if (next.length === 0) {
            localStorage.setItem(`talos_cleared_${collectionName}`, 'true');
          }
        } catch {}
        return next;
      });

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
    },
    [collectionName]
  );

  return {
    data,
    loading,
    error,
    addDoc,
    updateDoc,
    deleteDoc,
    batchAdd,
    batchDelete,
  };
}

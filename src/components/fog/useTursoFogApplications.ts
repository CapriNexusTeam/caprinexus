import { useState, useEffect, useCallback, useRef } from 'react';
import { FogApplication } from './types';
import { INITIAL_FOG_APPLICATIONS } from './mockData';
import {
  fetchFogApplicationsFromTurso,
  saveFogApplicationToTurso,
  deleteFogApplicationFromTurso,
  batchSaveFogApplicationsToTurso
} from '../../services/tursoService';
import { systemSyncService } from '../../services/systemSyncService';

const CACHE_KEY = 'capri_nexus_fog_applications_cache_v4';
const SEEDED_FLAG_KEY = 'capri_nexus_fog_seeded_v1';

const saveLocalCache = (list: FogApplication[]) => {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(list));
  } catch {}
};

export function useTursoFogApplications(options: { isPublic?: boolean; enabled?: boolean } = {}) {
  const { isPublic = false, enabled = true } = options;

  const [applications, setApplications] = useState<FogApplication[]>(() => {
    if (isPublic && !enabled) return [];
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {}
    return [];
  });

  const [loading, setLoading] = useState<boolean>(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const isMounted = useRef<boolean>(true);
  const lastSyncRef = useRef<number>(0);

  const syncFromTurso = useCallback(async (force = false) => {
    if (!enabled) {
      setApplications(INITIAL_FOG_APPLICATIONS);
      setLoading(false);
      return;
    }
    const now = Date.now();
    if (!force && now - lastSyncRef.current < 1500) return;
    lastSyncRef.current = now;

    try {
      const tursoData = await fetchFogApplicationsFromTurso();
      if (!isMounted.current) return;

      setSyncError(null);
      if (Array.isArray(tursoData) && tursoData.length > 0) {
        try {
          localStorage.setItem(SEEDED_FLAG_KEY, '1');
        } catch {}
        setApplications(tursoData);
        saveLocalCache(tursoData);
      } else {
        const alreadySeeded = (() => {
          try { return Boolean(localStorage.getItem(SEEDED_FLAG_KEY)); } catch { return true; }
        })();

        if (!alreadySeeded && !isPublic && INITIAL_FOG_APPLICATIONS.length > 0) {
          try {
            localStorage.setItem(SEEDED_FLAG_KEY, '1');
          } catch {}
          setApplications(INITIAL_FOG_APPLICATIONS);
          saveLocalCache(INITIAL_FOG_APPLICATIONS);
          batchSaveFogApplicationsToTurso(INITIAL_FOG_APPLICATIONS).catch(() => {});
        } else {
          // Respeita base vazia (não ressuscita registros de exemplo após exclusão)
          setApplications([]);
          saveLocalCache([]);
        }
      }
    } catch (err: any) {
      console.warn('[Turso FOG Hook] Erro ao sincronizar dados do Turso:', err);
      if (isMounted.current) {
        setSyncError(err?.message || 'Falha ao sincronizar cronograma com o servidor.');
      }
    } finally {
      if (isMounted.current) {
        setLoading(false);
      }
    }
  }, [enabled, isPublic]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    isMounted.current = true;
    syncFromTurso(true);

    // Polling a cada 15 segundos + revalidação imediata ao voltar do segundo plano/reconexão/sync bus
    const interval = setInterval(() => {
      syncFromTurso(false);
    }, 15000);

    const handleWakeup = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      syncFromTurso(false);
    };

    window.addEventListener('focus', handleWakeup);
    window.addEventListener('online', handleWakeup);
    document.addEventListener('visibilitychange', handleWakeup);
    const unsubSync = systemSyncService.subscribe((msg) => {
      if (msg.scope === 'fog_applications') {
        syncFromTurso(true);
      }
    });

    return () => {
      isMounted.current = false;
      clearInterval(interval);
      window.removeEventListener('focus', handleWakeup);
      window.removeEventListener('online', handleWakeup);
      document.removeEventListener('visibilitychange', handleWakeup);
      unsubSync();
    };
  }, [enabled, syncFromTurso]);

  const addApplication = useCallback(async (appData: Omit<FogApplication, 'id'>) => {
    const newId = `fog-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const newApp: FogApplication = {
      ...appData,
      id: newId
    };

    let prevSnapshot: FogApplication[] = [];
    setApplications(prev => {
      prevSnapshot = prev;
      const updated = [newApp, ...prev];
      saveLocalCache(updated);
      return updated;
    });

    try {
      await saveFogApplicationToTurso(newApp);
      setSyncError(null);
      systemSyncService.publishSystemUpdate('CONFIG', 'fog_applications', { id: newId }).catch(() => {});
      return newApp;
    } catch (err: any) {
      setApplications(prevSnapshot);
      saveLocalCache(prevSnapshot);
      setSyncError(err?.message || 'Não foi possível salvar a aplicação no servidor.');
      throw err;
    }
  }, []);

  const batchAddApplications = useCallback(async (appsData: Omit<FogApplication, 'id'>[]) => {
    if (!appsData.length) return [];
    const newApps: FogApplication[] = appsData.map((data, idx) => ({
      ...data,
      id: `fog-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`
    }));

    let prevSnapshot: FogApplication[] = [];
    setApplications(prev => {
      prevSnapshot = prev;
      const updated = [...newApps, ...prev];
      saveLocalCache(updated);
      return updated;
    });

    try {
      await batchSaveFogApplicationsToTurso(newApps);
      setSyncError(null);
      systemSyncService.publishSystemUpdate('CONFIG', 'fog_applications', { batchCount: newApps.length }).catch(() => {});
      return newApps;
    } catch (err: any) {
      setApplications(prevSnapshot);
      saveLocalCache(prevSnapshot);
      setSyncError(err?.message || 'Não foi possível salvar os agendamentos no servidor.');
      throw err;
    }
  }, []);

  const updateApplication = useCallback(async (updatedApp: FogApplication) => {
    let prevSnapshot: FogApplication[] = [];
    setApplications(prev => {
      prevSnapshot = prev;
      const updated = prev.map(a => (a.id === updatedApp.id ? updatedApp : a));
      saveLocalCache(updated);
      return updated;
    });

    try {
      await saveFogApplicationToTurso(updatedApp);
      setSyncError(null);
      systemSyncService.publishSystemUpdate('CONFIG', 'fog_applications', { id: updatedApp.id }).catch(() => {});
    } catch (err: any) {
      setApplications(prevSnapshot);
      saveLocalCache(prevSnapshot);
      setSyncError(err?.message || 'Não foi possível atualizar a aplicação no servidor.');
      throw err;
    }
  }, []);

  const deleteApplication = useCallback(async (id: string) => {
    let prevSnapshot: FogApplication[] = [];
    setApplications(prev => {
      prevSnapshot = prev;
      const updated = prev.filter(a => a.id !== id);
      saveLocalCache(updated);
      return updated;
    });

    try {
      await deleteFogApplicationFromTurso(id);
      setSyncError(null);
      systemSyncService.publishSystemUpdate('CONFIG', 'fog_applications', { deletedId: id }).catch(() => {});
    } catch (err: any) {
      setApplications(prevSnapshot);
      saveLocalCache(prevSnapshot);
      setSyncError(err?.message || 'Não foi possível excluir a aplicação no servidor.');
      throw err;
    }
  }, []);

  return {
    applications,
    loading,
    syncError,
    addApplication,
    batchAddApplications,
    updateApplication,
    deleteApplication,
    refresh: () => syncFromTurso(true)
  };
}

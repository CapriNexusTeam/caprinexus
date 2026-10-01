import { useState, useEffect, useCallback, useRef } from 'react';
import { FogApplication } from './types';
import { INITIAL_FOG_APPLICATIONS } from './mockData';
import {
  fetchFogApplicationsFromTurso,
  saveFogApplicationToTurso,
  deleteFogApplicationFromTurso,
  batchSaveFogApplicationsToTurso
} from '../../services/tursoService';

const CACHE_KEY = 'capri_nexus_fog_applications_cache_v3';

export function useTursoFogApplications(options: { isPublic?: boolean; enabled?: boolean } = {}) {
  const { isPublic = false, enabled = true } = options;

  const [applications, setApplications] = useState<FogApplication[]>(() => {
    if (isPublic && !enabled) return [];
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) {
          return parsed.filter((a: any) => !String(a.id).startsWith('fog-2026-'));
        }
      }
    } catch {}
    return [];
  });

  const [loading, setLoading] = useState<boolean>(true);
  const isMounted = useRef<boolean>(true);

  const syncFromTurso = useCallback(async () => {
    if (!enabled) {
      setApplications([]);
      setLoading(false);
      return;
    }

    try {
      const tursoData = await fetchFogApplicationsFromTurso();
      if (!isMounted.current) return;

      if (tursoData && tursoData.length > 0) {
        // Filtra e limpa registros fictícios/mock que possam ter sido gravados anteriormente
        const realData = tursoData.filter((a: any) => !String(a.id).startsWith('fog-2026-'));
        const mockItems = tursoData.filter((a: any) => String(a.id).startsWith('fog-2026-'));
        if (mockItems.length > 0) {
          mockItems.forEach((m: any) => {
            deleteFogApplicationFromTurso(m.id).catch(() => {});
          });
        }
        setApplications(realData);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(realData));
        } catch {}
      } else {
        setApplications([]);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify([]));
        } catch {}
      }
    } catch (err) {
      console.warn('[Turso FOG Hook] Erro ao sincronizar dados do Turso:', err);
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
    syncFromTurso();

    // Polling em tempo real a cada 15 segundos (para sincronização contínua com a página pública e outros usuários)
    const interval = setInterval(() => {
      syncFromTurso();
    }, 15000);

    return () => {
      isMounted.current = false;
      clearInterval(interval);
    };
  }, [enabled, syncFromTurso]);

  const addApplication = useCallback(async (appData: Omit<FogApplication, 'id'>) => {
    const newId = `fog-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const newApp: FogApplication = {
      ...appData,
      id: newId
    };

    setApplications(prev => {
      const updated = [newApp, ...prev];
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    try {
      await saveFogApplicationToTurso(newApp);
    } catch (err) {
      console.error('[Turso FOG Hook] Erro ao salvar novo agendamento no Turso:', err);
    }
    return newApp;
  }, []);

  const updateApplication = useCallback(async (updatedApp: FogApplication) => {
    setApplications(prev => {
      const updated = prev.map(a => (a.id === updatedApp.id ? updatedApp : a));
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    try {
      await saveFogApplicationToTurso(updatedApp);
    } catch (err) {
      console.error('[Turso FOG Hook] Erro ao atualizar agendamento no Turso:', err);
    }
  }, []);

  const deleteApplication = useCallback(async (id: string) => {
    setApplications(prev => {
      const updated = prev.filter(a => a.id !== id);
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    try {
      await deleteFogApplicationFromTurso(id);
    } catch (err) {
      console.error('[Turso FOG Hook] Erro ao excluir agendamento no Turso:', err);
    }
  }, []);

  return {
    applications,
    loading,
    addApplication,
    updateApplication,
    deleteApplication,
    refresh: syncFromTurso
  };
}

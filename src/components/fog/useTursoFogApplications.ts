import { useState, useEffect, useCallback, useRef } from 'react';
import { FogApplication } from './types';
import { INITIAL_FOG_APPLICATIONS } from './mockData';
import {
  fetchFogApplicationsFromTurso,
  saveFogApplicationToTurso,
  deleteFogApplicationFromTurso,
  batchSaveFogApplicationsToTurso
} from '../../services/tursoService';

const CACHE_KEY = 'capri_nexus_fog_applications_cache_v1';

export function useTursoFogApplications(options: { isPublic?: boolean } = {}) {
  const [applications, setApplications] = useState<FogApplication[]>(() => {
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {}
    return INITIAL_FOG_APPLICATIONS;
  });

  const [loading, setLoading] = useState<boolean>(true);
  const isMounted = useRef<boolean>(true);

  const syncFromTurso = useCallback(async () => {
    try {
      const tursoData = await fetchFogApplicationsFromTurso();
      if (!isMounted.current) return;

      if (tursoData && tursoData.length > 0) {
        setApplications(tursoData);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(tursoData));
        } catch {}
      } else if (!options.isPublic) {
        // Se a base do Turso estiver vazia e estivermos no modo administrativo, inicializa com os dados oficiais
        await batchSaveFogApplicationsToTurso(INITIAL_FOG_APPLICATIONS);
        setApplications(INITIAL_FOG_APPLICATIONS);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(INITIAL_FOG_APPLICATIONS));
        } catch {}
      }
    } catch (err) {
      console.warn('[Turso FOG Hook] Erro ao sincronizar dados do Turso:', err);
    } finally {
      if (isMounted.current) {
        setLoading(false);
      }
    }
  }, [options.isPublic]);

  useEffect(() => {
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
  }, [syncFromTurso]);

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

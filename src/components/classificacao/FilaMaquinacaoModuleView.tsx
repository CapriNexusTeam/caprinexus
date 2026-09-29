import React, { useState, useEffect, useMemo } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { GuiaRebeneficio, GuiaStatus } from './types';
import { loadStoredGuias, saveStoredGuias } from './mockData';
import { FilaMaquinacaoTab } from './tabs/FilaMaquinacaoTab';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { useNotify } from '../../context/NotificationContext';
import { Layers } from 'lucide-react';

export const FilaMaquinacaoModuleView: React.FC = () => {
  const { notify } = useNotify();

  // Conexão em tempo real com o Cloud Firestore
  const {
    data: firestoreGuias,
    addDoc: firestoreAddDoc,
    updateDoc: firestoreUpdateDoc,
    deleteDoc: firestoreDeleteDoc,
    batchAdd: firestoreBatchAdd,
  } = useFirestoreCollection<GuiaRebeneficio>('rebeneficio_guias', {
    orderByField: 'dataEnvio',
    orderDirection: 'asc'
  });

  // Base de guias efetivas (prioriza Firestore se disponível; caso vazio, utiliza fallback local)
  const [localGuias, setLocalGuias] = useState<GuiaRebeneficio[]>(() => loadStoredGuias());

  const guias = useMemo<GuiaRebeneficio[]>(() => {
    const list = (firestoreGuias && firestoreGuias.length > 0) ? firestoreGuias : localGuias;
    return [...list].sort((a, b) => {
      const ordA = typeof a.ordem === 'number' ? a.ordem : 999999;
      const ordB = typeof b.ordem === 'number' ? b.ordem : 999999;
      if (ordA !== ordB) return ordA - ordB;
      return (a.dataEnvio || '').localeCompare(b.dataEnvio || '');
    });
  }, [firestoreGuias, localGuias]);

  // Sincroniza fallback local
  useEffect(() => {
    if (guias.length > 0) {
      saveStoredGuias(guias);
    }
  }, [guias]);

  // Auto-recuperação/persistência: se o Firestore estiver vazio mas existirem guias locais salvas, faz upload para o Firestore
  useEffect(() => {
    if ((!firestoreGuias || firestoreGuias.length === 0) && localGuias.length > 0) {
      if (firestoreBatchAdd) {
        firestoreBatchAdd(localGuias).catch(console.warn);
      }
    }
  }, [firestoreGuias, localGuias, firestoreBatchAdd]);

  // Handler Adicionar Guia
  const handleAddGuia = async (guiaData: Omit<GuiaRebeneficio, 'id'>) => {
    const id = `guia-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const newGuia: GuiaRebeneficio = {
      ...guiaData,
      id,
      ordem: guias.length + 1,
      criadoEm: new Date().toISOString()
    };

    setLocalGuias(prev => [newGuia, ...prev]);
    try {
      await firestoreAddDoc(newGuia, id);
    } catch (_) {}

    notify.success({
      title: 'Guia Cadastrada',
      message: `Guia ${newGuia.numeroGuia} inserida na fila de maquinação!`
    });
  };

  // Handler Importação em Lote
  const handleBatchAddGuias = async (guiasNovas: Omit<GuiaRebeneficio, 'id'>[]) => {
    const currentMaxOrdem = guias.reduce((max, g) => Math.max(max, g.ordem || 0), 0);
    const comId: GuiaRebeneficio[] = guiasNovas.map((g, idx) => ({
      ...g,
      id: `guia-${Date.now()}-${Math.random().toString(36).substr(2, 6)}-${idx}`,
      ordem: currentMaxOrdem + idx + 1,
      criadoEm: new Date().toISOString()
    }));

    setLocalGuias(prev => [...comId, ...prev]);
    try {
      if (firestoreBatchAdd) {
        await firestoreBatchAdd(comId);
      } else {
        for (const g of comId) {
          await firestoreAddDoc(g, g.id);
        }
      }
    } catch (_) {}

    notify.success({
      title: 'Importação Concluída',
      message: `${comId.length} guias importadas para a Fila de Maquinação!`
    });
  };

  // Handler Atualizar Guia
  const handleUpdateGuia = async (updatedGuia: GuiaRebeneficio) => {
    setLocalGuias(prev => prev.map(g => g.id === updatedGuia.id ? updatedGuia : g));
    try {
      await firestoreUpdateDoc(updatedGuia.id, updatedGuia);
    } catch (_) {}

    notify.success({
      title: 'Guia Atualizada',
      message: `Guia ${updatedGuia.numeroGuia} atualizada com sucesso!`
    });
  };

  // Handler Deletar Guia
  const handleDeleteGuia = async (id: string) => {
    setLocalGuias(prev => prev.filter(g => g.id !== id));
    try {
      await firestoreDeleteDoc(id);
    } catch (_) {}

    notify.info({
      title: 'Guia Removida',
      message: 'A guia foi removida da sequência de rebenefício.'
    });
  };

  // Handler Troca Rápida de Status
  const handleStatusChange = async (id: string, newStatus: GuiaStatus) => {
    const guiaAlvo = guias.find(g => g.id === id);
    if (!guiaAlvo) return;

    const updated: GuiaRebeneficio = {
      ...guiaAlvo,
      status: newStatus,
      atualizadoEm: new Date().toISOString()
    };

    handleUpdateGuia(updated);
  };

  // Handler Reordenar Fila (Drag & Drop e Botões de Subir/Descer)
  const handleReorderGuias = async (reordered: GuiaRebeneficio[]) => {
    const updated = reordered.map((g, idx) => ({
      ...g,
      ordem: idx + 1
    }));
    setLocalGuias(updated);
    saveStoredGuias(updated);

    try {
      for (const g of updated) {
        await firestoreUpdateDoc(g.id, { ordem: g.ordem });
      }
    } catch (_) {}

    notify.success({
      title: 'Sequência Reordenada',
      message: 'A sequência da fila de maquinação foi atualizada com sucesso.'
    });
  };

  return (
    <div className="relative min-h-screen">
      {/* Background Temático Homologado TALOS (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/roasted_coffee_beans.jpg?v=1" 
          alt="Identificação Visual de Fila de Maquinação e PCP" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10 p-3 sm:p-5 lg:p-7 space-y-6 max-w-[1600px] mx-auto min-h-screen text-slate-800 dark:text-slate-200">
        {/* Banner Oficial do Módulo */}
        <ModuleBanner
          title="FILA DE MAQUINAÇÃO"
          subtitle=""
          icon={<Layers size={24} className="text-white" />}
          themeColor="amber"
          backgroundImage="/roasted_coffee_beans.jpg?v=1"
        />

        {/* Visualização da Fila de Maquinação (PCP e Simuladores + Sequência de Rebenefício) */}
        <div className="w-full">
          <FilaMaquinacaoTab
            guias={guias}
            onAddGuia={handleAddGuia}
            onBatchAddGuias={handleBatchAddGuias}
            onUpdateGuia={handleUpdateGuia}
            onDeleteGuia={handleDeleteGuia}
            onStatusChange={handleStatusChange}
            onReorderGuias={handleReorderGuias}
          />
        </div>
      </ModuleContainer>
    </div>
  );
};

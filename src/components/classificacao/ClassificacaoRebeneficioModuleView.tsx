import React, { useState, useEffect, useMemo } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs } from '../ModuleTabs';
import { ClassificacaoTab, GuiaRebeneficio, GuiaStatus } from './types';
import { loadStoredGuias, saveStoredGuias } from './mockData';
import { ClassificacaoRegistroTab } from './tabs/ClassificacaoRegistroTab';
import { FilaMaquinacaoTab } from './tabs/FilaMaquinacaoTab';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { useNotify } from '../../context/NotificationContext';
import { 
  Coffee, 
  Layers 
} from 'lucide-react';

interface ClassificacaoRebeneficioModuleViewProps {
  initialTab?: ClassificacaoTab;
}

export const ClassificacaoRebeneficioModuleView: React.FC<ClassificacaoRebeneficioModuleViewProps> = ({ initialTab = 'registro_operacional' }) => {
  const { notify } = useNotify();

  // Tab Ativa (Padrão: initialTab ou registro_operacional)
  const [activeTab, setActiveTab] = useState<ClassificacaoTab>(initialTab);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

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
    if (firestoreGuias && firestoreGuias.length > 0) {
      return firestoreGuias;
    }
    return localGuias;
  }, [firestoreGuias, localGuias]);

  // Sincroniza fallback local
  useEffect(() => {
    if (guias.length > 0) {
      saveStoredGuias(guias);
    }
  }, [guias]);

  // Contagem de guias ativas para badge
  const guiasAtivasCount = useMemo(() => {
    return guias.filter(g => g.status === 'Pendente' || g.status === 'Em execução').length;
  }, [guias]);

  // Handler Adicionar Guia
  const handleAddGuia = async (guiaData: Omit<GuiaRebeneficio, 'id'>) => {
    const id = `guia-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const newGuia: GuiaRebeneficio = {
      ...guiaData,
      id,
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
    const comId: GuiaRebeneficio[] = guiasNovas.map(g => ({
      ...g,
      id: `guia-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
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
      message: `${comId.length} guias importadas para a Fila de Rebenefício!`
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

  return (
    <div className="relative min-h-screen">
      {/* Background Temático Homologado TALOS (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/roasted_coffee_beans.jpg?v=1" 
          alt="Identificação Visual de Café e Rebenefício" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10 p-3 sm:p-5 lg:p-7 space-y-6 max-w-[1600px] mx-auto min-h-screen text-slate-800 dark:text-slate-200">
        {/* Banner Oficial do Módulo */}
        <ModuleBanner
          title="OPERAÇÕES CLASSIFICAÇÃO"
          subtitle="Registro operacional, medição QUALILAB, fila de maquinação e simulação preditiva de capacidade (PCP)"
          icon={<Coffee size={24} className="text-white" />}
          themeColor="amber"
          backgroundImage="/roasted_coffee_beans.jpg?v=1"
        />

        {/* Barra de Navegação por Abas Homologada */}
        <ModuleTabs
          tabs={[
            { 
              id: 'registro_operacional', 
              label: 'Registro Operacional', 
              icon: Coffee 
            },
            { 
              id: 'fila_maquinacao', 
              label: 'Fila de Maquinação', 
              icon: Layers, 
              badge: guiasAtivasCount > 0 ? guiasAtivasCount : undefined 
            },
          ]}
          activeTab={activeTab === 'rebeneficio_fila' || activeTab === 'dashboard_pcp' ? 'fila_maquinacao' : activeTab}
          onChange={(tabId) => setActiveTab(tabId as ClassificacaoTab)}
          themeColor="amber"
        />

        {/* Conteúdo da Aba Ativa */}
        <div className="w-full">
          {activeTab === 'registro_operacional' && (
            <ClassificacaoRegistroTab />
          )}

          {(activeTab === 'fila_maquinacao' || activeTab === 'rebeneficio_fila' || activeTab === 'dashboard_pcp') && (
            <FilaMaquinacaoTab
              guias={guias}
              onAddGuia={handleAddGuia}
              onBatchAddGuias={handleBatchAddGuias}
              onUpdateGuia={handleUpdateGuia}
              onDeleteGuia={handleDeleteGuia}
              onStatusChange={handleStatusChange}
            />
          )}
        </div>
      </ModuleContainer>
    </div>
  );
};

import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabNav, TabItem } from '../ModuleTabNav';
import React, { useState } from 'react';
import { useNotify } from '../../context/NotificationContext';
import { FogTab, FogApplication, FogPestTrap, FOG_DOCUMENT_CODE, FOG_DOCUMENT_REV } from './types';
import { 
  INITIAL_FOG_APPLICATIONS, 
  INITIAL_FOG_TRAPS
} from './mockData';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { FogCalendarioOutlookTab } from './tabs/FogCalendarioOutlookTab';
import { FogMonitoramentoPragasTab } from './tabs/FogMonitoramentoPragasTab';
import { FogLaudosImpressaoTab } from './tabs/FogLaudosImpressaoTab';
import { 
  Flame, 
  CalendarDays, 
  Bug, 
  Printer, 
  RotateCcw
} from 'lucide-react';

export const FogModuleView: React.FC = () => {
  const { notify } = useNotify();
  
  // Always default to 'calendario'
  const [activeTab, setActiveTab] = useState<FogTab>('calendario');

  // Aplicações de FOG sincronizadas em tempo real no Cloud Firestore
  const {
    data: applications,
    addDoc: addAppDoc,
    updateDoc: updateAppDoc,
    deleteDoc: deleteAppDoc,
    batchDelete: batchDeleteApps,
    batchAdd: batchAddApps,
  } = useFirestoreCollection<FogApplication>('fog', {
    orderByField: 'dataProgramada',
    orderDirection: 'desc',
    initialData: [],
  });

  // Armadilhas de Pragas sincronizadas em tempo real no Cloud Firestore
  const {
    data: traps,
    addDoc: addTrapDoc,
    updateDoc: updateTrapDoc,
    deleteDoc: deleteTrapDoc,
    batchDelete: batchDeleteTraps,
    batchAdd: batchAddTraps,
  } = useFirestoreCollection<FogPestTrap>('fog_armadilhas', {
    orderByField: 'codigo',
    orderDirection: 'asc',
    initialData: [],
  });

  const [selectedAppForPrint, setSelectedAppForPrint] = useState<FogApplication | null>(null);

  const showToast = (msg: string, type: 'success' | 'info' | 'warning' | 'error' = 'success') => {
    notify[type]({
      title: 'Termonebulização',
      message: msg
    });
  };

  // Handlers
  const handleAddApplication = async (appData: Omit<FogApplication, 'id'>) => {
    const newId = `fog-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const newApp: FogApplication = {
      ...appData,
      id: newId,
    };
    await addAppDoc(newApp, newId);
    showToast(`Aplicação FOG registrada para ${newApp.galpaoSetor}!`);
  };

  const handleUpdateApplication = async (updatedApp: FogApplication) => {
    await updateAppDoc(updatedApp.id, updatedApp);
    showToast('Registro de FOG atualizado.');
  };

  const handleDeleteApplication = async (id: string) => {
    await deleteAppDoc(id);
    showToast('Registro de FOG excluído.', 'info');
  };

  const handleBatchDeleteApplications = async (ids: string[]) => {
    await batchDeleteApps(ids);
    showToast(`${ids.length} registros de FOG excluídos.`, 'info');
  };

  const handleAddTrap = async (trapData: Omit<FogPestTrap, 'id'>) => {
    const newId = `trap-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const newTrap: FogPestTrap = {
      ...trapData,
      id: newId,
    };
    await addTrapDoc(newTrap, newId);
    showToast(`Armadilha ${newTrap.codigo} cadastrada!`);
  };

  const handleUpdateTrap = async (updatedTrap: FogPestTrap) => {
    await updateTrapDoc(updatedTrap.id, updatedTrap);
    showToast(`Dados da armadilha ${updatedTrap.codigo} atualizados!`);
  };

  const handleDeleteTrap = async (id: string) => {
    await deleteTrapDoc(id);
    showToast('Ponto de armadilha removido.', 'info');
  };

  const handleSelectForPrint = (app: FogApplication) => {
    setSelectedAppForPrint(app);
    setActiveTab('laudos');
  };

  const handleResetDefaults = async () => {
    if (window.confirm('Deseja restaurar as aplicações e armadilhas padrão do FOG?')) {
      await batchDeleteApps(applications.map(a => a.id));
      await batchAddApps(INITIAL_FOG_APPLICATIONS);
      await batchDeleteTraps(traps.map(t => t.id));
      await batchAddTraps(INITIAL_FOG_TRAPS);
      showToast('Dados de FOG restaurados para o padrão oficial!');
    }
  };

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo da aba Termonebulização (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/fog_desinfestacao_bg.jpg?v=1" 
          alt="Termonebulização" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Banner Homologado */}
        <ModuleBanner
          title="CALENDÁRIO DE TERMO NEBULIZAÇÃO E DESINFECÇÃO"
          subtitle="Planejamento e controle operacional de desinfecção e termonebulização."
          badgeText={`${FOG_DOCUMENT_CODE} (${FOG_DOCUMENT_REV})`}
          icon={<CalendarDays size={24} />}
          themeColor="amber"
          backgroundImage="/fog_desinfestacao_bg.jpg?v=1"
        />

        {/* Tab Content: Calendário Operacional Real */}
        <div className="w-full mt-4 sm:mt-6">
          <FogCalendarioOutlookTab
            applications={applications}
            onAddApplication={handleAddApplication}
            onUpdateApplication={handleUpdateApplication}
            onDeleteApplication={handleDeleteApplication}
            onSelectForPrint={handleSelectForPrint}
          />
        </div>
      </ModuleContainer>
    </div>
  );
};

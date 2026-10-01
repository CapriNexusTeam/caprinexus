import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import React, { useState } from 'react';
import { useNotify } from '../../context/NotificationContext';
import { FogTab, FogApplication, FOG_DOCUMENT_CODE, FOG_DOCUMENT_REV } from './types';
import { useTursoFogApplications } from './useTursoFogApplications';
import { FogCalendarioOutlookTab } from './tabs/FogCalendarioOutlookTab';
import { Bug } from 'lucide-react';

export const FogModuleView: React.FC = () => {
  const { notify } = useNotify();
  
  // Always default to 'calendario'
  const [activeTab, setActiveTab] = useState<FogTab>('calendario');

  // Aplicações de FOG persistidas e sincronizadas diretamente no Banco de Dados Turso
  const {
    applications,
    loading,
    addApplication,
    updateApplication,
    deleteApplication,
  } = useTursoFogApplications();

  const [selectedAppForPrint, setSelectedAppForPrint] = useState<FogApplication | null>(null);

  const showToast = (msg: string, type: 'success' | 'info' | 'warning' | 'error' = 'success') => {
    notify[type]({
      title: 'Termonebulização',
      message: msg
    });
  };

  // Handlers Turso DB
  const handleAddApplication = async (appData: Omit<FogApplication, 'id'>) => {
    const newApp = await addApplication(appData);
    showToast(`Aplicação registrada para ${newApp.galpaoSetor || 'Armazém'}!`);
  };

  const handleUpdateApplication = async (updatedApp: FogApplication) => {
    await updateApplication(updatedApp);
    showToast('Registro de aplicação atualizado.');
  };

  const handleDeleteApplication = async (id: string) => {
    await deleteApplication(id);
    showToast('Registro de aplicação excluído.', 'info');
  };

  const handleSelectForPrint = (app: FogApplication) => {
    setSelectedAppForPrint(app);
    setActiveTab('laudos');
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
          icon={<Bug size={24} />}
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

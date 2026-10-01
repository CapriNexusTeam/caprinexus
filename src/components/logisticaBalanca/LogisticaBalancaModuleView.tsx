// src/components/logisticaBalanca/LogisticaBalancaModuleView.tsx
// Módulo de Operações Balança • Logística Balança

import React, { useState } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabNav, TabItem } from '../ModuleTabNav';
import { Scale, Truck } from 'lucide-react';

// Tabs
import { PesagensBalancaTab } from './tabs/PesagensBalancaTab';

export type LogisticaBalancaTabKey = 'pesagens_balanca';

export const LogisticaBalancaModuleView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<LogisticaBalancaTabKey>('pesagens_balanca');

  const tabs: TabItem[] = [
    { id: 'pesagens_balanca', label: 'Pesagens da Balança', icon: Scale },
  ];

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo Logística Balança (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/logistica_balanca_bg.jpg?v=1" 
          alt="Logística de Embarque e Balança" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-indigo-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Top Banner do Módulo Homologado */}
        <ModuleBanner
          title="LOGÍSTICA BALANÇA • PESAGENS"
          subtitle="Controle de tickets de pesagem rodoviária, fluxo de veículos e contratos de exportação."
          badgeText="Balança Rodoviária & Expedição"
          icon={<Truck size={24} />}
          themeColor="indigo"
          backgroundImage="/logistica_balanca_bg.jpg?v=1"
        />

        {/* Barra de Navegação de Abas */}
        <ModuleTabNav
          tabs={tabs}
          activeTab={activeTab}
          onChange={(tabId) => setActiveTab(tabId as LogisticaBalancaTabKey)}
          themeColor="indigo"
          className="touch-pan-x"
        />

        {/* Conteúdo das Abas */}
        <div className="mt-4">
          {activeTab === 'pesagens_balanca' && (
            <PesagensBalancaTab />
          )}
        </div>
      </ModuleContainer>
    </div>
  );
};

export default LogisticaBalancaModuleView;

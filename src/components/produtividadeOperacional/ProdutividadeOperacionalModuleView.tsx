// src/components/produtividadeOperacional/ProdutividadeOperacionalModuleView.tsx
// Módulo de Produtividade Operacional • Armazém
// Setores: Recebimento, Rebenefício, Expedição e Embalagem

import React, { useState } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabNav, TabItem } from '../ModuleTabNav';
import { 
  TrendingUp, 
  ArrowDownToLine, 
  Layers, 
  Truck, 
  Package 
} from 'lucide-react';
import { SetorProdutividade } from './types';

// Tabs dos Setores
import { RecebimentoTab } from './tabs/RecebimentoTab';
import { RebeneficioTab } from './tabs/RebeneficioTab';
import { ExpedicaoTab } from './tabs/ExpedicaoTab';
import { EmbalagemTab } from './tabs/EmbalagemTab';

export const ProdutividadeOperacionalModuleView: React.FC = () => {
  // Setor Ativo — Ordem homologada oficial: Recebimento -> Rebenefício -> Expedição -> Embalagem
  const [activeSetor, setActiveSetor] = useState<SetorProdutividade>('recebimento');

  const tabs: TabItem[] = [
    { id: 'recebimento', label: 'Recebimento', icon: ArrowDownToLine },
    { id: 'rebeneficio', label: 'Rebenefício', icon: Layers },
    { id: 'expedicao', label: 'Expedição', icon: Truck },
    { id: 'embalagem', label: 'Embalagem', icon: Package },
  ];

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo Produtividade Operacional (35% Opacidade - Regra 3) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/boletim_producao_bg.jpg?v=1" 
          alt="Produtividade Operacional de Armazém" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-emerald-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Banner Oficial do Módulo */}
        <ModuleBanner
          title="REGISTRO OPERACIONAL"
          subtitle="Central de registros operacionais e chão de fábrica integrados às filas de movimentação do armazém."
          badgeText="Chão de Fábrica • Operações"
          icon={<TrendingUp size={24} />}
          themeColor="emerald"
          backgroundImage="/boletim_producao_bg.jpg?v=1"
        />

        {/* Navegação entre os 4 Setores Homologados */}
        <ModuleTabNav
          tabs={tabs}
          activeTab={activeSetor}
          onChange={(setorId) => setActiveSetor(setorId as SetorProdutividade)}
          themeColor="emerald"
          className="touch-pan-x"
        />

        {/* Conteúdo do Setor Selecionado */}
        <div className="mt-4">
          {activeSetor === 'recebimento' && <RecebimentoTab />}
          {activeSetor === 'rebeneficio' && <RebeneficioTab />}
          {activeSetor === 'expedicao' && <ExpedicaoTab />}
          {activeSetor === 'embalagem' && <EmbalagemTab />}
        </div>
      </ModuleContainer>
    </div>
  );
};

export default ProdutividadeOperacionalModuleView;

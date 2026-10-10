// src/components/logisticaBalanca/CalculadoraPaletizacaoModuleView.tsx
// Módulo de Operações Balança • Calculadora de Paletização

import React from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { Box } from 'lucide-react';
import { CalculadoraPaletizacaoTab } from './tabs/CalculadoraPaletizacaoTab';

export const CalculadoraPaletizacaoModuleView: React.FC = () => {
  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo (35% Opacidade Homologado) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/logistica_balanca_bg.jpg?v=1" 
          alt="Operações Balança • Calculadora de Paletização" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-indigo-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Top Banner do Módulo Homologado */}
        <ModuleBanner
          title="OPERAÇÕES BALANÇA • CALCULADORA DE PALETIZAÇÃO"
          subtitle="Cálculo e simulação inteligente de cubagem, peso, lastro e arranjo de paletização de café."
          badgeText="Calculadora Operacional"
          icon={<Box size={24} />}
          themeColor="indigo"
          backgroundImage="/logistica_balanca_bg.jpg?v=1"
        />

        {/* Conteúdo da Calculadora */}
        <div className="mt-4">
          <CalculadoraPaletizacaoTab />
        </div>
      </ModuleContainer>
    </div>
  );
};

export default CalculadoraPaletizacaoModuleView;

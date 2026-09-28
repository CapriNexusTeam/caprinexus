import React from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ClassificacaoRegistroTab } from './tabs/ClassificacaoRegistroTab';
import { Coffee } from 'lucide-react';

export const ClassificacaoRegistroModuleView: React.FC = () => {
  return (
    <div className="relative min-h-screen">
      {/* Background Temático Homologado TALOS (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/roasted_coffee_beans.jpg?v=1" 
          alt="Identificação Visual de Classificação e QUALILAB" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10 p-3 sm:p-5 lg:p-7 space-y-6 max-w-[1600px] mx-auto min-h-screen text-slate-800 dark:text-slate-200">
        {/* Banner Oficial do Módulo */}
        <ModuleBanner
          title="REGISTRO OPERACIONAL — QUALILAB"
          subtitle="Medição diária, semanal e mensal de produtividade, apontamento de amostras e laudos técnicos"
          icon={<Coffee size={24} className="text-white" />}
          themeColor="amber"
          backgroundImage="/roasted_coffee_beans.jpg?v=1"
        />

        {/* Visualização de Registro Operacional (Dashboard QUALILAB, Apontamento e Cadastros) */}
        <div className="w-full">
          <ClassificacaoRegistroTab />
        </div>
      </ModuleContainer>
    </div>
  );
};

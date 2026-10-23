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

      <ModuleContainer className="relative z-10">
        {/* Breadcrumb Contextual Homologado */}
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
          <span className="hover:text-slate-700 dark:hover:text-slate-200">Módulo</span>
          <span>›</span>
          <span className="hover:text-slate-700 dark:hover:text-slate-200">Qualidade e Recepção de Café</span>
          <span>›</span>
          <span className="text-amber-600 dark:text-amber-400 font-bold">Registro Operacional QUALILAB</span>
        </div>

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

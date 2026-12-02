import React from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ClassificacaoRegistroTab } from './tabs/ClassificacaoRegistroTab';
import { Coffee } from 'lucide-react';

export const ClassificacaoRegistroModuleView: React.FC = () => {
  return (
    <div className="relative min-h-screen bg-slate-100 dark:bg-slate-950">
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

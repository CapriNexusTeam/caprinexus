// src/components/logisticaBalanca/LogisticaBalancaModuleView.tsx
import React from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { Scale, Truck, ArrowRightLeft, Clock, ShieldCheck } from 'lucide-react';

export const LogisticaBalancaModuleView: React.FC = () => {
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
          title="LOGÍSTICA DE EMBARQUE • BALANÇA"
          subtitle="Controle e acompanhamento de pesagens, fluxo rodoviário e expedição de cargas."
          badgeText="Balança Rodoviária"
          icon={<Scale size={24} />}
          themeColor="indigo"
          backgroundImage="/logistica_balanca_bg.jpg?v=1"
        />

        {/* Área Limpa e Estruturada Pronta para o Módulo */}
        <div className="mt-6 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-8 sm:p-12 text-center shadow-xl">
          <div className="w-16 h-16 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto mb-4 border border-indigo-200 dark:border-indigo-800/60 shadow-inner">
            <Truck size={32} />
          </div>

          <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-wide">
            Logística de Embarque
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-lg mx-auto mt-2 leading-relaxed">
            Área de controle de pesagens, tickets de balança e agendamentos de carregamento. Módulo configurado e pronto para o fluxo operacional.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl mx-auto mt-8 text-left">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-bold text-xs uppercase mb-1">
                <Scale size={16} />
                Pesagem Rodoviária
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Registro de peso bruto, tara e peso líquido das carretas.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-xs uppercase mb-1">
                <ArrowRightLeft size={16} />
                Fluxo de Embarques
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ordens de carregamento e expedição integrada.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-bold text-xs uppercase mb-1">
                <ShieldCheck size={16} />
                Conformidade
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tickets oficiais de balança e conferência fiscal.
              </p>
            </div>
          </div>
        </div>
      </ModuleContainer>
    </div>
  );
};

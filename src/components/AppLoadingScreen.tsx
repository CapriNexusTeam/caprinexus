// src/components/AppLoadingScreen.tsx - Tela de Carregamento Inicial do Sistema CAPRI NEXUS
import React from 'react';
import { TalosBrainLogo } from './TalosBrainLogo';

interface AppLoadingScreenProps {
  message?: string;
}

export const AppLoadingScreen: React.FC<AppLoadingScreenProps> = ({ 
  message = 'Carregando CAPRI NEXUS...' 
}) => {
  return (
    <div className="fixed inset-0 z-[9999999] flex flex-col items-center justify-center bg-slate-950 select-none overflow-hidden">
      
      {/* Background temático de grãos de café com overlay escuro */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <img 
          src="/roasted_coffee_beans.jpg" 
          alt="Café Capricornio" 
          className="w-full h-full object-cover object-center opacity-30 scale-105 filter blur-[1px]"
        />
        <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/10 via-transparent to-slate-950/90"></div>
      </div>

      {/* Card Central com Animação Fluida */}
      <div className="relative z-10 flex flex-col items-center text-center p-8 max-w-sm mx-auto space-y-6 animate-in fade-in zoom-in-95 duration-500">
        
        {/* Logo Pulsante */}
        <div className="relative">
          <div className="absolute -inset-4 rounded-full bg-gradient-to-r from-amber-500/20 via-indigo-500/20 to-blue-500/20 blur-xl animate-pulse"></div>
          <div className="relative w-24 h-24 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-2xl p-4 flex items-center justify-center">
            <TalosBrainLogo className="w-16 h-16 object-contain" />
          </div>
        </div>

        {/* Textos de Identificação */}
        <div className="space-y-1.5">
          <h1 className="text-3xl font-black tracking-tight text-white">
            CAPRI <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">NEXUS</span>
          </h1>
          <p className="text-xs text-slate-400 font-medium">
            Gestão Inteligente de Dados e Operações Industriais
          </p>
        </div>

        {/* Barra de Progresso com Pulso */}
        <div className="w-64 space-y-2.5">
          <div className="w-full h-1.5 bg-slate-800/80 rounded-full overflow-hidden p-0.5 border border-slate-700/50">
            <div className="h-full bg-gradient-to-r from-amber-500 via-blue-500 to-indigo-500 rounded-full w-full animate-[talosBrandWave_1.8s_ease-in-out_infinite]"></div>
          </div>
          <span className="text-[11px] font-mono text-slate-400 block animate-pulse">
            {message}
          </span>
        </div>

        {/* Rodapé institucional */}
        <div className="text-[10px] text-slate-500 font-medium">
          Capricornio Coffees • Ourinhos - SP
        </div>

      </div>

    </div>
  );
};

export default AppLoadingScreen;

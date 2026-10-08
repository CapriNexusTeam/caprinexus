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
      
      {/* Estilos locais para a animação da barra de carregamento */}
      <style>{`
        @keyframes capriLoadingSlide {
          0% {
            background-position: 200% 0;
          }
          100% {
            background-position: -200% 0;
          }
        }
        @keyframes capriPulseGlow {
          0%, 100% {
            opacity: 0.6;
            filter: drop-shadow(0 0 6px rgba(59, 130, 246, 0.4));
          }
          50% {
            opacity: 1;
            filter: drop-shadow(0 0 14px rgba(245, 158, 11, 0.7));
          }
        }
      `}</style>

      {/* Background temático de grãos de café com overlay escuro */}
      <div className="absolute inset-0 z-0 pointer-events-none" aria-hidden="true">
        <img 
          src="/roasted_coffee_beans.jpg" 
          alt="Café Especial Capricornio" 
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

        {/* Título Limpo da Marca */}
        <div>
          <h1 className="text-3xl font-black tracking-tight text-white">
            CAPRI <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">NEXUS</span>
          </h1>
        </div>

        {/* Nova Barra de Carregamento Moderna */}
        <div className="w-64 sm:w-72 space-y-3">
          
          {/* Trilho da Barra com Borda e Sombra Interna */}
          <div className="relative w-full h-2.5 rounded-full bg-slate-900/95 border border-slate-700/80 p-0.5 overflow-hidden shadow-inner shadow-black/80">
            {/* Feixe Luminoso em Loop Contínuo */}
            <div 
              className="h-full w-full rounded-full"
              style={{
                background: 'linear-gradient(90deg, #2563eb 0%, #6366f1 25%, #f59e0b 50%, #6366f1 75%, #2563eb 100%)',
                backgroundSize: '200% 100%',
                animation: 'capriLoadingSlide 2s linear infinite, capriPulseGlow 2s ease-in-out infinite'
              }}
            />
          </div>

          {/* Mensagem de Carregamento com Indicador Sutil */}
          <div className="flex items-center justify-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping shrink-0" />
            <span className="text-xs font-semibold text-slate-300 tracking-wider">
              {message}
            </span>
          </div>

        </div>

        {/* Rodapé Padronizado da Marca */}
        <div className="pt-2">
          <span className="font-sans font-black tracking-widest uppercase text-slate-400 text-xs">
            CAPRICORNIO COFFEES
          </span>
        </div>

      </div>

    </div>
  );
};

export default AppLoadingScreen;

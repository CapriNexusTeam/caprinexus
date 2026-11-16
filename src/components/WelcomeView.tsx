import React from 'react';
import { 
  ExternalLink, 
  ShieldCheck 
} from 'lucide-react';
import { UserRole, View, AppUser } from '../types';
import { hasPermission } from '../rbac';

interface WelcomeViewProps {
  userRole?: UserRole;
  user?: AppUser;
  setView?: (view: View) => void;
}

export const WelcomeView: React.FC<WelcomeViewProps> = ({ userRole, user, setView }) => {
  const isPortaria = 
    userRole === 'portaria' ||
    user?.role === 'portaria' ||
    Boolean(user?.username?.toLowerCase().includes('portaria')) ||
    Boolean(user?.email?.toLowerCase().includes('portaria')) ||
    Boolean(user?.cargo?.toLowerCase().includes('portaria')) ||
    Boolean(user?.displayName?.toLowerCase().includes('portaria')) ||
    Boolean(user?.name?.toLowerCase().includes('portaria')) ||
    hasPermission(user || userRole, 'patio_checklist_portaria');
  return (
    <div className="relative w-full min-h-[calc(100vh-4rem)] flex flex-col justify-between items-center text-white overflow-hidden animate-fade-in px-4 py-8 sm:py-12">
      {/* Background Imagery with Dark Atmosphere */}
      <div className="fixed inset-0 z-0 pointer-events-none welcome-background-art">
        <img 
          src="/roasted_coffee_beans.jpg" 
          alt="Atmospheric Background" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-60"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/85 via-slate-950/80 to-slate-950/95 backdrop-blur-[2px]"></div>
        <div className="absolute inset-0 bg-radial from-amber-950/25 via-transparent to-slate-950/85"></div>
      </div>

      {/* Central Static Presentation Card */}
      <div className="relative z-10 max-w-2xl w-full mx-auto my-auto text-center is-welcome-theme">
        <div className="bg-slate-900/80 backdrop-blur-xl border border-white/10 p-8 sm:p-12 rounded-3xl shadow-2xl shadow-black/80 space-y-6 relative overflow-hidden">
          {/* Subtle warm decorative glow */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20"></div>

          {/* Central Animated Brain Icon & Security Badge */}
          <div className="flex justify-center items-center py-2">
            <div className="relative w-36 h-36 sm:w-40 sm:h-40 flex items-center justify-center">
              {/* Halo sutil de energia alinhado com o círculo */}
              <div className="absolute inset-0 translate-x-2 rounded-full bg-radial from-sky-500/20 via-rose-500/10 to-transparent blur-2xl pointer-events-none animate-pulse"></div>

              {/* Borda azul redonda com os tracinhos - Deslocada para o lado direito para centralizar perfeitamente com o desenho */}
              <div className="absolute w-32 h-32 sm:w-36 sm:h-36 translate-x-2 rounded-full border border-sky-400/40 border-dashed animate-[spin_32s_linear_infinite] pointer-events-none"></div>

              {/* Ícone Oficial TALOS perfeitamente centralizado com animação viva */}
              <div className="relative flex items-center justify-center talos-brain-living select-none">
                <img 
                  src="/talos-logo.png" 
                  alt="CAPRI NEXUS" 
                  className="w-24 h-24 sm:w-28 sm:h-28 object-contain drop-shadow-[0_8px_20px_rgba(14,165,233,0.35)]"
                  loading="eager"
                  decoding="async"
                />

                {/* Pulso de sinapse no lado das conexões */}
                <span className="absolute top-2 right-3.5 w-2 h-2 rounded-full bg-cyan-300 shadow-[0_0_10px_#38bdf8] talos-synapse-node pointer-events-none"></span>
                <span className="absolute bottom-5 right-0.5 w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#38bdf8] talos-synapse-node pointer-events-none" style={{ animationDelay: '0.9s' }}></span>
                <span className="absolute top-1/2 right-0 w-1.5 h-1.5 rounded-full bg-sky-300 shadow-[0_0_6px_#38bdf8] talos-synapse-node pointer-events-none" style={{ animationDelay: '1.6s' }}></span>
              </div>

              {/* Selo de Segurança com Símbolo de Verificação (ShieldCheck) anterior */}
              <div 
                className="absolute bottom-1 right-1 sm:bottom-2 sm:right-2 p-1.5 sm:p-2 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 shadow-lg shadow-amber-500/30 border border-amber-300 flex items-center justify-center cursor-default z-10 transform hover:scale-105 transition-transform"
                title="CAPRI NEXUS • Sistema Homologado"
              >
                <ShieldCheck size={16} strokeWidth={2.6} />
              </div>
            </div>
          </div>

          {/* Título de Boas-Vindas */}
          <div className="pt-1">
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
              Bem-vindo
            </h1>
          </div>

          {/* Esteira Operacional de Valor */}
          <div className="max-w-xl mx-auto pt-1">
            <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold text-slate-300">
              <span className="px-3 py-1 rounded-lg bg-slate-800/80 border border-slate-700/60 text-slate-200">
                Registro de Dados
              </span>
              <span className="text-amber-400 font-bold">→</span>
              <span className="px-3 py-1 rounded-lg bg-slate-800/80 border border-slate-700/60 text-slate-200">
                Organização
              </span>
              <span className="text-amber-400 font-bold">→</span>
              <span className="px-3 py-1 rounded-lg bg-slate-800/80 border border-slate-700/60 text-slate-200">
                Análise
              </span>
              <span className="text-amber-400 font-bold">→</span>
              <span className="px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 font-bold">
                Tomada de Decisão
              </span>
            </div>
          </div>

          {/* Acesso Operacional Direto para Portaria */}
          {isPortaria && setView && (
            <div className="pt-2 flex justify-center max-w-sm mx-auto">
              <button
                type="button"
                onClick={() => setView('patio_checklist_portaria')}
                className="animate-portaria-pulse w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-teal-500 via-emerald-600 to-teal-600 hover:from-teal-400 hover:to-emerald-500 text-slate-950 font-black text-sm shadow-xl shadow-teal-500/30 ring-2 ring-teal-400/80 transition-all cursor-pointer select-none active:scale-95 border border-teal-300/60"
              >
                <ShieldCheck size={18} strokeWidth={2.5} />
                <span>Acessar Checklist da Portaria ➔</span>
              </button>
            </div>
          )}

          {/* Action Links */}
          <div className="pt-2 flex items-center justify-center max-w-xs mx-auto">
            <a
              href="https://www.capricorniocoffees.com.br/?lang=pt"
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-bold flex items-center justify-center gap-2 border border-white/15 backdrop-blur-md transition-all hover:border-amber-400/40 shadow-lg"
            >
              <span>Visitar Site Oficial</span>
              <ExternalLink size={14} />
            </a>
          </div>
        </div>
      </div>

      {/* Static Footer with Capricornio Coffees Identity */}
      <div className="relative z-10 text-center space-y-1.5 pt-6 text-slate-400 text-xs">
        <p className="font-black text-slate-200 uppercase tracking-widest text-sm">
          Capricornio Coffees
        </p>
        <p className="font-semibold text-amber-400/90 text-xs tracking-wider uppercase">
          OURINHOS - SÃO PAULO - BRASIL
        </p>
        <p className="text-[11px] text-slate-400">
          Excelência do produtor ao cliente final • Rua Hugo Luz, nº 361, Vila Santos Dumont, Ourinhos, SP 19908-120
        </p>
      </div>
    </div>
  );
};

export default WelcomeView;

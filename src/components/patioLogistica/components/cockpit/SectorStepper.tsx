import React from 'react';
import { PerfilAcessoChecklist } from '../../types';
import { cn } from '../../../../utils/cn';
import { EtapaFluxoInfo } from './types';

interface SectorStepperProps {
  etapas: EtapaFluxoInfo[];
  etapaAtiva: PerfilAcessoChecklist;
  pendenciasPorEtapa: Record<string, number>;
  onSelectEtapa: (etapaId: PerfilAcessoChecklist) => void;
}

export const SectorStepper: React.FC<SectorStepperProps> = ({
  etapas,
  etapaAtiva,
  pendenciasPorEtapa,
  onSelectEtapa
}) => {
  return (
    <nav
      aria-label="Etapas operacionais do pátio"
      className="bg-[#0F172A] border border-[#1E293B] rounded-2xl p-2 shadow-md"
    >
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5">
        {etapas.map((etapa, idx) => {
          const isAtiva = etapaAtiva === etapa.id;
          const Icon = etapa.icon;
          const count = pendenciasPorEtapa[etapa.id] || 0;

          return (
            <button
              key={etapa.id}
              type="button"
              onClick={() => onSelectEtapa(etapa.id)}
              className={cn(
                'flex items-center justify-between p-3 min-h-[48px] rounded-xl border text-left transition-all cursor-pointer relative overflow-hidden',
                'focus:outline-none focus:ring-2 focus:ring-[#00D2A0]/50',
                isAtiva
                  ? 'border-[#00D2A0] bg-[#00D2A0]/10 text-white shadow-md'
                  : 'border-[#1E293B] bg-[#090D16]/60 hover:bg-[#1E293B]/40 text-slate-400 hover:text-slate-200'
              )}
              aria-current={isAtiva ? 'step' : undefined}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={cn(
                    'w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs font-bold',
                    isAtiva
                      ? 'bg-[#00D2A0] text-[#090D16]'
                      : 'bg-[#1E293B] text-slate-400'
                  )}
                >
                  <Icon size={14} className="stroke-[2.5]" />
                </div>

                <div className="min-w-0 truncate">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono text-slate-500 font-bold">
                      0{idx + 1}
                    </span>
                    <h3
                      className={cn(
                        'text-xs font-black truncate',
                        isAtiva ? 'text-white' : 'text-slate-300'
                      )}
                    >
                      {etapa.label}
                    </h3>
                  </div>
                  <p className="text-[10px] text-slate-400 truncate">
                    {etapa.sublabel}
                  </p>
                </div>
              </div>

              {/* Badge de Contagem */}
              <span
                className={cn(
                  'text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ml-1.5',
                  count > 0
                    ? isAtiva
                      ? 'bg-[#00D2A0] text-[#090D16]'
                      : 'bg-amber-950/80 text-amber-300 border border-amber-800/80'
                    : 'bg-[#1E293B] text-slate-500'
                )}
              >
                {count}
              </span>

              {/* Indicador inferior da etapa ativa */}
              {isAtiva && (
                <div className="absolute bottom-0 inset-x-0 h-0.5 bg-[#00D2A0]" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};

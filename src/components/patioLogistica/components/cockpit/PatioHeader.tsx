import React from 'react';
import { Truck, Plus, ChevronRight } from 'lucide-react';
import { cn } from '../../../../utils/cn';
import { OperationStep } from './types';

interface PatioHeaderProps {
  currentStep: OperationStep;
  kpis: {
    naPortaria: number;
    noPatio: number;
    bloqueados: number;
  };
  onOpenNewEntry: () => void;
}

export const PatioHeader: React.FC<PatioHeaderProps> = ({
  currentStep,
  kpis,
  onOpenNewEntry
}) => {
  const isPulsing = currentStep === 'IDLE_LOCKED';

  return (
    <div className="bg-[#0F172A] border border-[#1E293B] rounded-3xl p-4 sm:p-6 shadow-xl">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        {/* Identificação, Breadcrumb e Status */}
        <div className="space-y-1.5">
          {/* Breadcrumb Limpo */}
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            <span>Operações</span>
            <ChevronRight size={12} className="text-slate-600" />
            <span className="text-slate-300">Pátio e Logística</span>
            <ChevronRight size={12} className="text-slate-600" />
            <span className="text-[#00D2A0]">Cockpit Unificado</span>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#00D2A0]/10 text-[#00D2A0] border border-[#00D2A0]/30 flex items-center justify-center shrink-0 shadow-inner">
              <Truck size={22} className="stroke-[2.5]" />
            </div>

            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  Pátio e Logística
                </h1>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-950/80 text-emerald-400 border border-emerald-800/80">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Operação Online
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Monitoramento sequencial de fila, conferência e liberação operacional
              </p>
            </div>
          </div>
        </div>

        {/* Métricas Inline e CTA Guia */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-2 bg-[#090D16] border border-[#1E293B] rounded-2xl p-1.5 shadow-inner">
            <div className="px-3 py-1.5 text-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-tight">
                Fila Portaria
              </span>
              <span className="text-base font-black text-amber-400 leading-none">
                {kpis.naPortaria}
              </span>
            </div>

            <div className="w-px h-7 bg-[#1E293B]" />

            <div className="px-3 py-1.5 text-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-tight">
                No Pátio
              </span>
              <span className="text-base font-black text-[#00D2A0] leading-none">
                {kpis.noPatio}
              </span>
            </div>

            <div className="w-px h-7 bg-[#1E293B]" />

            <div className="px-3 py-1.5 text-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-tight">
                Bloqueios
              </span>
              <span className="text-base font-black text-rose-400 leading-none">
                {kpis.bloqueados}
              </span>
            </div>
          </div>

          {/* CTA Guia com Efeito Visual (Pulse Glow / Efeito Piscar Elegante) */}
          <button
            type="button"
            onClick={onOpenNewEntry}
            className={cn(
              'inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl font-black text-xs uppercase tracking-wider transition-all cursor-pointer',
              'bg-gradient-to-r from-emerald-500 to-[#00D2A0] hover:from-emerald-400 hover:to-[#00D2A0] text-[#090D16] shadow-lg shadow-[#00D2A0]/25',
              'focus:outline-none focus:ring-2 focus:ring-[#00D2A0]/60 active:scale-[0.98]',
              isPulsing ? 'btn-pulse-active' : 'opacity-90 hover:opacity-100'
            )}
            title="Registrar Nova Entrada de Veículo no Pátio"
            aria-label="Registrar Nova Entrada no Pátio"
          >
            <Plus size={18} className="stroke-[3]" />
            <span>+ Nova Entrada no Pátio</span>
          </button>
        </div>
      </div>
    </div>
  );
};

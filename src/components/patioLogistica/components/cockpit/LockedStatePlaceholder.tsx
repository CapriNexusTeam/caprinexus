import React from 'react';
import { Lock, Plus, ArrowRight, Truck, Clock, AlertTriangle } from 'lucide-react';
import { TruckEntry } from './types';
import { cn } from '../../../../utils/cn';

interface LockedStatePlaceholderProps {
  caminhoesFila: TruckEntry[];
  onOpenNewEntry: () => void;
  onSelectCaminhao: (id: string) => void;
}

export const LockedStatePlaceholder: React.FC<LockedStatePlaceholderProps> = ({
  caminhoesFila,
  onOpenNewEntry,
  onSelectCaminhao
}) => {
  return (
    <div
      aria-disabled="true"
      className="relative rounded-3xl overflow-hidden border border-[#1E293B] bg-[#0F172A] p-6 sm:p-8 shadow-2xl"
    >
      {/* Empty State Limpo Central */}
      <div className="text-center py-6 sm:py-10 px-4 max-w-xl mx-auto">
        <div className="w-16 h-16 rounded-2xl bg-[#090D16] border border-[#1E293B] text-[#00D2A0] flex items-center justify-center mx-auto mb-4 shadow-inner">
          <Lock size={28} className="stroke-[2.5]" />
        </div>

        {/* Badge Contextual */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#090D16] border border-amber-500/40 text-amber-300 text-[11px] font-black uppercase tracking-wider mb-3">
          <Lock size={12} className="text-amber-400" />
          <span>ETAPA BLOQUEADA - AGUARDANDO ENTRADA</span>
        </div>

        <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
          Nenhum veículo em conferência ativa
        </h2>

        <p className="text-xs sm:text-sm text-slate-400 mt-2 leading-relaxed">
          O checklist de liberação requer um caminhão vinculado. Clique no botão de entrada abaixo para registrar um veículo ou selecione um caminhão aguardando na fila.
        </p>

        {/* CTA Guia: Nova Entrada no Pátio (Padrão Oficial CapriNexus com animação pulsante) */}
        <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenNewEntry}
            className="animate-portaria-pulse inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-teal-600/30 ring-2 ring-teal-400/60 hover:ring-teal-400 transition-all duration-150 cursor-pointer select-none active:scale-95 border border-teal-500/30"
            aria-label="Iniciar Nova Entrada no Pátio"
          >
            <Plus size={18} className="shrink-0" />
            <span>Nova Entrada no Pátio</span>
          </button>
        </div>

        {/* Grid Secundário: Atalhos Rápidos dos Caminhões Aguardando */}
        {caminhoesFila.length > 0 && (
          <div className="mt-8 pt-6 border-t border-[#1E293B] text-left">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-3 text-center sm:text-left">
              Ou selecione um caminhão aguardando na portaria ({caminhoesFila.length}):
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-44 overflow-y-auto pr-1">
              {caminhoesFila.slice(0, 6).map(caminhao => (
                <button
                  key={caminhao.id}
                  type="button"
                  onClick={() => onSelectCaminhao(caminhao.id)}
                  className="flex items-center justify-between p-3 min-h-[48px] rounded-xl border border-[#1E293B] bg-[#090D16] hover:border-[#00D2A0]/60 hover:bg-[#1E293B]/60 transition-all text-left group cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono font-black text-xs px-2 py-1 rounded-md bg-[#0F172A] border border-slate-700 text-white shrink-0">
                      {caminhao.placa}
                    </span>
                    <div className="min-w-0 truncate">
                      <h4 className="text-xs font-bold text-slate-200 truncate group-hover:text-[#00D2A0] transition-colors">
                        {caminhao.motorista}
                      </h4>
                      <p className="text-[10px] text-slate-400 truncate">
                        {caminhao.transportadora}
                      </p>
                    </div>
                  </div>

                  <ArrowRight
                    size={14}
                    className="text-slate-500 group-hover:text-[#00D2A0] group-hover:translate-x-0.5 transition-all shrink-0 ml-2"
                  />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Prévia da Estrutura do Formulário Bloqueado com pointer-events-none opacity-40 select-none */}
      <div className="mt-4 border-t border-[#1E293B] pt-6 pointer-events-none opacity-40 select-none">
        <div className="flex items-center justify-between pb-3 border-b border-[#1E293B] mb-4">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
              Formulário Operacional
            </span>
            <h3 className="text-sm font-bold text-slate-400">
              Identificação, condições externas e liberação de entrada
            </h3>
          </div>
          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-[#090D16] text-slate-500 border border-[#1E293B]">
            Etapa Bloqueada
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
          <div className="h-10 rounded-xl bg-[#090D16] border border-[#1E293B]" />
          <div className="h-10 rounded-xl bg-[#090D16] border border-[#1E293B]" />
          <div className="h-10 rounded-xl bg-[#090D16] border border-[#1E293B]" />
          <div className="h-10 rounded-xl bg-[#090D16] border border-[#1E293B]" />
        </div>

        <div className="space-y-2.5">
          <div className="h-14 rounded-2xl bg-[#090D16] border border-[#1E293B]" />
          <div className="h-14 rounded-2xl bg-[#090D16] border border-[#1E293B]" />
          <div className="h-14 rounded-2xl bg-[#090D16] border border-[#1E293B]" />
        </div>
      </div>
    </div>
  );
};

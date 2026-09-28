// src/components/logisticaArmazem/aiMonitor/components/AiMonitorKpiCards.tsx
import React from 'react';
import { 
  FileCheck, 
  CheckCircle2, 
  AlertTriangle, 
  AlertOctagon, 
  Clock, 
  Ship 
} from 'lucide-react';
import { ContratoLogistico } from '../types';

interface AiMonitorKpiCardsProps {
  contratos: ContratoLogistico[];
  onFiltrarRisco?: (risco: string | null) => void;
  filtroRiscoAtual?: string | null;
}

export const AiMonitorKpiCards: React.FC<AiMonitorKpiCardsProps> = ({
  contratos,
  onFiltrarRisco,
  filtroRiscoAtual
}) => {
  const total = contratos.length;
  const ok = contratos.filter(c => c.pendenciasAtivas.length === 0).length;
  const pendentes = contratos.filter(c => c.pendenciasAtivas.length > 0).length;
  const riscoAlto = contratos.filter(c => c.nivelRisco === 'ALTO').length;
  const riscoMedio = contratos.filter(c => c.nivelRisco === 'MEDIO').length;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      
      {/* 1. Total de Contratos */}
      <div 
        onClick={() => onFiltrarRisco && onFiltrarRisco(null)}
        className={`p-4 rounded-xl border transition-all cursor-pointer ${
          filtroRiscoAtual === null 
            ? 'bg-slate-900 text-white border-teal-500 shadow-md ring-1 ring-teal-500/50' 
            : 'bg-white dark:bg-slate-900/90 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-xs'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total de Contratos
          </span>
          <div className="p-2 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400">
            <FileCheck size={18} />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
            {total}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            monitorados
          </span>
        </div>
      </div>

      {/* 2. Contratos OK */}
      <div 
        onClick={() => onFiltrarRisco && onFiltrarRisco('OK')}
        className={`p-4 rounded-xl border transition-all cursor-pointer ${
          filtroRiscoAtual === 'OK' 
            ? 'bg-emerald-950/40 text-white border-emerald-500 shadow-md ring-1 ring-emerald-500/50' 
            : 'bg-white dark:bg-slate-900/90 border-slate-200 dark:border-slate-800 hover:border-emerald-400/50 shadow-xs'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Contratos Regulares (OK)
          </span>
          <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 size={18} />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400">
            {ok}
          </span>
          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400/80">
            {total > 0 ? `${((ok / total) * 100).toFixed(0)}% da carteira` : '0%'}
          </span>
        </div>
      </div>

      {/* 3. Contratos com Pendências */}
      <div 
        onClick={() => onFiltrarRisco && onFiltrarRisco('PENDENTES')}
        className={`p-4 rounded-xl border transition-all cursor-pointer ${
          filtroRiscoAtual === 'PENDENTES' 
            ? 'bg-amber-950/40 text-white border-amber-500 shadow-md ring-1 ring-amber-500/50' 
            : 'bg-white dark:bg-slate-900/90 border-slate-200 dark:border-slate-800 hover:border-amber-400/50 shadow-xs'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Com Pendências
          </span>
          <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
            <AlertTriangle size={18} />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400">
            {pendentes}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            requerem ação
          </span>
        </div>
      </div>

      {/* 4. Risco Alto / Críticos (ETD < 7 dias) */}
      <div 
        onClick={() => onFiltrarRisco && onFiltrarRisco('ALTO')}
        className={`p-4 rounded-xl border-2 transition-all cursor-pointer relative overflow-hidden ${
          filtroRiscoAtual === 'ALTO' 
            ? 'bg-red-950/80 border-red-500 text-white shadow-lg ring-2 ring-red-500/50' 
            : 'bg-red-500/5 dark:bg-red-950/30 border-red-500/40 hover:border-red-500 shadow-xs'
        }`}
      >
        <div className="flex items-center justify-between text-red-600 dark:text-red-400">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-ping"></span>
            <span className="text-[11px] font-black uppercase tracking-wider text-red-600 dark:text-red-400">
              Risco Alto (ETD &lt; 7d)
            </span>
          </div>
          <div className="p-2 rounded-lg bg-red-100 dark:bg-red-900/50 text-red-600 dark:text-red-400">
            <AlertOctagon size={18} />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-2xl sm:text-3xl font-black text-red-600 dark:text-red-400">
            {riscoAlto}
          </span>
          <span className="text-xs font-bold text-red-500 dark:text-red-400">
            críticos para embarque
          </span>
        </div>
      </div>

    </div>
  );
};

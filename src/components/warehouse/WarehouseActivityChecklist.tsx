import React from 'react';
import { ProductionEntry, WarehouseActivity } from '../../types';
import { ALL_ACTIVITIES, ACTIVITY_SECTOR_MAP } from '../../services/warehouseData';
import { getActivityCompletionChecklist } from '../../services/warehouseEntryHelpers';
import { 
  CheckCircle2, 
  Clock, 
  Plus, 
  Table, 
  Layers, 
  AlertCircle, 
  Sparkles,
  ChevronRight
} from 'lucide-react';

interface WarehouseActivityChecklistProps {
  entries: ProductionEntry[];
  selectedDate: string;
  onOpenNewEntryForActivity?: (activity: WarehouseActivity) => void;
  onQuickEntryClick?: () => void;
  onOpenQuickGrid?: () => void;
  isLocked?: boolean;
}

export const WarehouseActivityChecklist: React.FC<WarehouseActivityChecklistProps> = ({
  entries,
  selectedDate,
  onOpenNewEntryForActivity,
  onQuickEntryClick,
  onOpenQuickGrid,
  isLocked = false,
}) => {
  const { checklist, completedCount, totalCount, percent } = getActivityCompletionChecklist(
    entries,
    selectedDate
  );

  const handleOpenGrid = onOpenQuickGrid || onQuickEntryClick || (() => {});

  return (
    <div className="p-4 bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs space-y-3">
      {/* Top Header & Progress */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <Layers size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs sm:text-sm font-black uppercase tracking-wide text-slate-900 dark:text-slate-100">
                Checklist Operacional do Dia
              </h3>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full font-mono ${
                completedCount === totalCount
                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                  : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
              }`}>
                {completedCount}/{totalCount} ({percent}%)
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Acompanhe a cobertura das 8 atividades do armazém para {selectedDate.split('-').reverse().join('/')}.
            </p>
          </div>
        </div>

        {/* Quick Grid Button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleOpenGrid}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
            title="Abrir matriz em grade para preencher todas as atividades em lote"
          >
            <Table size={14} />
            <span>Matriz Rápida (Grade)</span>
          </button>
        </div>
      </div>

      {/* Visual Progress Bar */}
      <div className="w-full bg-slate-100 dark:bg-slate-700/60 h-2 rounded-full overflow-hidden">
        <div 
          className={`h-full rounded-full transition-all duration-500 ${
            percent === 100 ? 'bg-emerald-500' : 'bg-gradient-to-r from-emerald-500 to-amber-500'
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>

      {/* 8 Activity Interactive Chips Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 pt-1">
        {checklist.map(({ activity, sector, isCompleted, entry }) => (
          <div
            key={activity}
            onClick={() => {
              if (!isCompleted && !isLocked) {
                if (onOpenNewEntryForActivity) {
                  onOpenNewEntryForActivity(activity);
                } else {
                  handleOpenGrid();
                }
              }
            }}
            className={`p-2.5 rounded-xl border transition-all flex flex-col justify-between ${
              isCompleted
                ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800/60 text-emerald-950 dark:text-emerald-200'
                : isLocked
                ? 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60 text-slate-400 opacity-60'
                : 'bg-slate-50 dark:bg-slate-800/60 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-400 text-slate-700 dark:text-slate-300 cursor-pointer group'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="text-[9px] uppercase font-bold text-slate-400 dark:text-slate-500 truncate">
                  {sector}
                </span>
                {isCompleted ? (
                  <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <Plus size={13} className="text-slate-400 group-hover:text-emerald-600 shrink-0 transition-colors" />
                )}
              </div>
              <div className="text-[11px] font-bold uppercase line-clamp-2 leading-tight">
                {activity}
              </div>
            </div>

            <div className="mt-2 pt-1.5 border-t border-slate-200/60 dark:border-slate-700/50 flex items-center justify-between text-[10px] font-mono">
              {isCompleted && entry ? (
                <>
                  <span className="font-black text-emerald-700 dark:text-emerald-300">
                    {entry.qtddSacas.toLocaleString('pt-BR')} sc
                  </span>
                  <span className="text-slate-500">
                    {entry.horasProducao}
                  </span>
                </>
              ) : (
                <span className="text-slate-400 italic">
                  Pendente
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Nota de rodapé oficial sobre escopo de registros */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 italic">
        <span className="text-emerald-500 font-bold">ℹ️</span>
        <span>Métricas abrangem registros próprios e de terceiros (Incluindo terceiros).</span>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { 
  NcAc2Record, 
  NcAc2WorkflowStage, 
  NcAc2SubTab,
  NcAc2Severity
} from '../../../types/ncAc2Types';
import { 
  Columns3, 
  ChevronLeft, 
  ChevronRight, 
  GitBranch, 
  ShieldAlert, 
  ListTodo, 
  Eye, 
  CheckCircle2, 
  Clock, 
  AlertTriangle,
  FolderOpen,
  ArrowRight
} from 'lucide-react';

interface NcAc2KanbanTabProps {
  records: NcAc2Record[];
  activeRecord: NcAc2Record | null;
  onSelectRecord: (record: NcAc2Record) => void;
  onUpdateRecordStage: (recordId: string, newStage: NcAc2WorkflowStage) => void;
  onSwitchTab: (tab: NcAc2SubTab) => void;
}

interface ColumnConfig {
  key: NcAc2WorkflowStage;
  title: string;
  badgeBg: string;
  badgeText: string;
  borderTop: string;
  targetTab: NcAc2SubTab;
}

const KANBAN_COLUMNS: ColumnConfig[] = [
  {
    key: 'aberto',
    title: '1. Triagem / Aberto',
    badgeBg: 'bg-slate-100 dark:bg-slate-800',
    badgeText: 'text-slate-700 dark:text-slate-300',
    borderTop: 'border-t-slate-400',
    targetTab: 'registro'
  },
  {
    key: 'analise_causa',
    title: '2. Análise de Causa (6Ms)',
    badgeBg: 'bg-purple-100 dark:bg-purple-950/60',
    badgeText: 'text-purple-700 dark:text-purple-300',
    borderTop: 'border-t-purple-500',
    targetTab: 'ishikawa'
  },
  {
    key: 'plano_5w2h',
    title: '3. Plano 5W2H',
    badgeBg: 'bg-amber-100 dark:bg-amber-950/60',
    badgeText: 'text-amber-700 dark:text-amber-300',
    borderTop: 'border-t-amber-500',
    targetTab: 'plano5w2h'
  },
  {
    key: 'execucao',
    title: '4. Em Execução',
    badgeBg: 'bg-blue-100 dark:bg-blue-950/60',
    badgeText: 'text-blue-700 dark:text-blue-300',
    borderTop: 'border-t-blue-500',
    targetTab: 'plano5w2h'
  },
  {
    key: 'validacao_eficacia',
    title: '5. Validação de Eficácia',
    badgeBg: 'bg-indigo-100 dark:bg-indigo-950/60',
    badgeText: 'text-indigo-700 dark:text-indigo-300',
    borderTop: 'border-t-indigo-500',
    targetTab: 'plano5w2h'
  },
  {
    key: 'encerrada',
    title: '6. Encerrada / Eficaz',
    badgeBg: 'bg-emerald-100 dark:bg-emerald-950/60',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
    borderTop: 'border-t-emerald-500',
    targetTab: 'relatorio'
  }
];

const STAGE_ORDER: NcAc2WorkflowStage[] = [
  'aberto',
  'analise_causa',
  'plano_5w2h',
  'execucao',
  'validacao_eficacia',
  'encerrada'
];

export const NcAc2KanbanTab: React.FC<NcAc2KanbanTabProps> = ({
  records,
  activeRecord,
  onSelectRecord,
  onUpdateRecordStage,
  onSwitchTab
}) => {
  const [filterDepto, setFilterDepto] = useState('Todos');

  const filteredRecords = records.filter(r => {
    if (filterDepto !== 'Todos' && r.departamento !== filterDepto) return false;
    return true;
  });

  const distinctDeptos = Array.from(new Set(records.map(r => r.departamento))).sort();

  const handleMoveStage = (record: NcAc2Record, direction: 'prev' | 'next', e: React.MouseEvent) => {
    e.stopPropagation();
    const currentIndex = STAGE_ORDER.indexOf(record.workflowStage);
    if (currentIndex === -1) return;

    const newIndex = direction === 'next' ? currentIndex + 1 : currentIndex - 1;
    if (newIndex >= 0 && newIndex < STAGE_ORDER.length) {
      onUpdateRecordStage(record.id, STAGE_ORDER[newIndex]);
    }
  };

  const getSeverityBadge = (sev: NcAc2Severity) => {
    switch (sev) {
      case 'Crítica':
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-400">Crítica</span>;
      case 'Alta':
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-400">Alta</span>;
      case 'Média':
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-400">Média</span>;
      case 'Baixa':
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400">Baixa</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white/80 dark:bg-slate-900/80 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-md">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="p-2 bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 rounded-lg">
              <Columns3 className="w-5 h-5" />
            </span>
            Quadro Kanban do Ciclo de Resolução
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Acompanhe o fluxo contínuo desde a triagem da Não Conformidade até a validação formal de eficácia.
          </p>
        </div>

        {/* Filter */}
        <div className="flex items-center gap-3">
          <label className="text-xs text-slate-600 dark:text-slate-300 font-medium">Filtrar Depto:</label>
          <select
            value={filterDepto}
            onChange={(e) => setFilterDepto(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-rose-500"
          >
            <option value="Todos">Todos os Departamentos</option>
            {distinctDeptos.map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Kanban Board Horizontal Scroll Container */}
      <div className="overflow-x-auto pb-4">
        <div className="grid grid-cols-6 gap-4 min-w-[1300px]">
          {KANBAN_COLUMNS.map((col) => {
            const colRecords = filteredRecords.filter(r => r.workflowStage === col.key);
            const colIndex = STAGE_ORDER.indexOf(col.key);

            return (
              <div 
                key={col.key}
                className={`bg-slate-100/70 dark:bg-slate-900/50 rounded-2xl p-3 border border-slate-200/80 dark:border-slate-800 flex flex-col h-[750px] border-t-4 ${col.borderTop}`}
              >
                {/* Column Header */}
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200/80 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 leading-tight">
                      {col.title}
                    </span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${col.badgeBg} ${col.badgeText}`}>
                    {colRecords.length}
                  </span>
                </div>

                {/* Cards List */}
                <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                  {colRecords.length === 0 ? (
                    <div className="h-32 flex items-center justify-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-slate-400 dark:text-slate-600 text-xs text-center p-3">
                      Nenhuma ocorrência nesta fase
                    </div>
                  ) : (
                    colRecords.map((r) => {
                      const isSelected = activeRecord?.id === r.id;
                      const totalCauses = 
                        (r.ishikawa?.metodo?.length || 0) +
                        (r.ishikawa?.maquina?.length || 0) +
                        (r.ishikawa?.maoDeObra?.length || 0) +
                        (r.ishikawa?.material?.length || 0) +
                        (r.ishikawa?.medicao?.length || 0) +
                        (r.ishikawa?.meioAmbiente?.length || 0);

                      const maxRpn = r.fmea?.length ? Math.max(...r.fmea.map(f => f.rpn)) : 0;
                      const totalActions = r.planos5W2H?.length || 0;
                      const doneActions = r.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;

                      return (
                        <div
                          key={r.id}
                          onClick={() => onSelectRecord(r)}
                          className={`bg-white dark:bg-slate-800/90 rounded-xl p-3.5 border transition cursor-pointer shadow-sm hover:shadow-md ${
                            isSelected
                              ? 'border-rose-500 ring-2 ring-rose-500/20'
                              : 'border-slate-200/80 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600'
                          }`}
                        >
                          {/* Card Header */}
                          <div className="flex items-center justify-between gap-1 mb-2">
                            <span className="font-bold text-xs text-rose-600 dark:text-rose-400">
                              {r.numRegistro}
                            </span>
                            <div className="flex items-center gap-1">
                              {getSeverityBadge(r.gravidade)}
                            </div>
                          </div>

                          {/* Description */}
                          <p className="text-xs text-slate-700 dark:text-slate-300 font-medium line-clamp-2 mb-2">
                            {r.descricaoDesvio}
                          </p>

                          {/* Meta depto and data */}
                          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-3">
                            <span className="truncate max-w-[100px]">{r.departamento}</span>
                            <span>{r.dataAbertura}</span>
                          </div>

                          {/* Chips: Ishikawa, FMEA, 5W2H */}
                          <div className="grid grid-cols-3 gap-1 pt-2 border-t border-slate-100 dark:border-slate-700/60 mb-3">
                            {/* Ishikawa */}
                            <div 
                              title={`Ishikawa: ${totalCauses} causas`}
                              className="flex items-center justify-center gap-1 py-1 rounded bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 text-[10px] font-semibold"
                            >
                              <GitBranch className="w-2.5 h-2.5" />
                              <span>{totalCauses}</span>
                            </div>

                            {/* FMEA */}
                            <div 
                              title={`FMEA: ${r.fmea?.length || 0} modos. RPN Max: ${maxRpn}`}
                              className={`flex items-center justify-center gap-1 py-1 rounded text-[10px] font-semibold ${
                                maxRpn >= 150
                                  ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              <ShieldAlert className="w-2.5 h-2.5" />
                              <span>{maxRpn > 0 ? maxRpn : 0}</span>
                            </div>

                            {/* 5W2H */}
                            <div 
                              title={`5W2H: ${doneActions}/${totalActions} concluídas`}
                              className="flex items-center justify-center gap-1 py-1 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[10px] font-semibold"
                            >
                              <ListTodo className="w-2.5 h-2.5" />
                              <span>{doneActions}/{totalActions}</span>
                            </div>
                          </div>

                          {/* Card Footer Actions */}
                          <div className="flex items-center justify-between gap-1 pt-1">
                            {/* Prev stage button */}
                            <button
                              onClick={(e) => handleMoveStage(r, 'prev', e)}
                              disabled={colIndex === 0}
                              title="Recuar etapa"
                              className={`p-1 rounded-lg border transition ${
                                colIndex === 0
                                  ? 'opacity-30 cursor-not-allowed border-slate-200 dark:border-slate-700 text-slate-400'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                              }`}
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>

                            {/* Jump to specific tab */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectRecord(r);
                                onSwitchTab(col.targetTab);
                              }}
                              title={`Abrir ${col.targetTab}`}
                              className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition"
                            >
                              <span>Acessar</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>

                            {/* Next stage button */}
                            <button
                              onClick={(e) => handleMoveStage(r, 'next', e)}
                              disabled={colIndex === STAGE_ORDER.length - 1}
                              title="Avançar etapa"
                              className={`p-1 rounded-lg border transition ${
                                colIndex === STAGE_ORDER.length - 1
                                  ? 'opacity-30 cursor-not-allowed border-slate-200 dark:border-slate-700 text-slate-400'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                              }`}
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

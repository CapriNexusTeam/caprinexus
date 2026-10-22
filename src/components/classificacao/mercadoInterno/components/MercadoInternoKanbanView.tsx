import React, { useState } from 'react';
import { MercadoInternoProcesso, MercadoInternoStageId } from '../types';
import { MERCADO_INTERNO_STAGES, STAGE_MAP } from '../constants';
import { 
  CheckCircle2, 
  FileText, 
  Image as ImageIcon, 
  Files, 
  Calendar, 
  MapPin, 
  Package, 
  ChevronRight,
  MoreVertical
} from 'lucide-react';

interface MercadoInternoKanbanViewProps {
  processos: MercadoInternoProcesso[];
  onSelectProcesso: (processo: MercadoInternoProcesso) => void;
  onMoveStage: (processo: MercadoInternoProcesso, newStage: MercadoInternoStageId) => void;
}

export const MercadoInternoKanbanView: React.FC<MercadoInternoKanbanViewProps> = ({
  processos,
  onSelectProcesso,
  onMoveStage
}) => {
  const [draggedProcessoId, setDraggedProcessoId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<MercadoInternoStageId | null>(null);

  // Agrupamento dos processos por stage
  const processosPorStage = React.useMemo(() => {
    const map: Record<MercadoInternoStageId, MercadoInternoProcesso[]> = {
      BUSINESS_CONFIRMED: [],
      CONTRACT_WAITING_APPROVAL: [],
      CONTRACT_APPROVED: [],
      GUIDE_ISSUED: [],
      COFFEE_PACKED: [],
      WAITING_PAYMENT: [],
      PAYMENT_CONFIRMED: [],
      READY_FOR_PICKUP: [],
      PICKUP_SCHEDULED: [],
      INVOICE_ISSUED: [],
      SHIPPED: [],
      COMPLETED: []
    };

    processos.forEach(p => {
      if (map[p.current_stage]) {
        map[p.current_stage].push(p);
      } else {
        map.BUSINESS_CONFIRMED.push(p);
      }
    });

    return map;
  }, [processos]);

  return (
    <div className="w-full overflow-x-auto pb-4 pt-2">
      <div className="flex items-start gap-4 min-w-[3200px]">
        {MERCADO_INTERNO_STAGES.map(stage => {
          const cards = processosPorStage[stage.id] || [];
          const isOver = dragOverStage === stage.id;

          return (
            <div
              key={stage.id}
              onDragOver={e => {
                e.preventDefault();
                setDragOverStage(stage.id);
              }}
              onDragLeave={() => {
                if (dragOverStage === stage.id) setDragOverStage(null);
              }}
              onDrop={e => {
                e.preventDefault();
                setDragOverStage(null);
                if (draggedProcessoId) {
                  const targetProc = processos.find(p => p.id === draggedProcessoId);
                  if (targetProc && targetProc.current_stage !== stage.id) {
                    onMoveStage(targetProc, stage.id);
                  }
                  setDraggedProcessoId(null);
                }
              }}
              className={`w-72 sm:w-80 rounded-3xl border transition-all flex flex-col max-h-[78vh] shrink-0 ${
                isOver
                  ? 'border-teal-400 bg-teal-500/10 shadow-lg'
                  : 'border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 shadow-xs backdrop-blur-xs'
              }`}
            >
              {/* Topo da Coluna */}
              <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-800 text-[10px] font-black flex items-center justify-center text-slate-700 dark:text-slate-300">
                      {stage.step}
                    </span>
                    <h4 className="text-xs font-black text-slate-900 dark:text-slate-100 truncate" title={stage.label}>
                      {stage.shortLabel}
                    </h4>
                  </div>
                  <p className="text-[10px] text-slate-400 truncate mt-0.5">
                    {stage.label}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                  {cards.length}
                </span>
              </div>

              {/* Lista de Cards da Coluna com Scroll Interno */}
              <div className="p-3 space-y-3 overflow-y-auto flex-1 min-h-[140px]">
                {cards.length === 0 ? (
                  <div className="h-28 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl flex items-center justify-center text-[11px] text-slate-400 italic">
                    Nenhum processo nesta etapa
                  </div>
                ) : (
                  cards.map(p => {
                    const checklistTotal = p.checklist?.length || 0;
                    const checklistConcluidos = p.checklist?.filter(c => c.isCompleted).length || 0;
                    const pct = checklistTotal > 0 ? Math.round((checklistConcluidos / checklistTotal) * 100) : 0;

                    const temGuia = p.documentos?.some(d => d.documentType === 'GUIA');
                    const temArte = p.documentos?.some(d => d.documentType === 'ARTE');
                    const totalDocs = p.documentos?.length || 0;

                    return (
                      <div
                        key={p.id}
                        draggable
                        onDragStart={() => setDraggedProcessoId(p.id)}
                        onClick={() => onSelectProcesso(p)}
                        role="button"
                        tabIndex={0}
                        aria-label={`Abrir processo ${p.contrato} - ${p.cliente}`}
                        onKeyDown={e => {
                          if (e.key === 'Enter' || e.key === ' ') onSelectProcesso(p);
                        }}
                        className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-teal-400 dark:hover:border-teal-400 shadow-2xs hover:shadow-md transition-all cursor-pointer group space-y-2.5 select-none"
                      >
                        {/* Identificação Principal: [Contrato] - [Cliente] */}
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-mono font-black text-teal-600 dark:text-teal-400 truncate">
                              {p.contrato}
                            </span>
                            {p.numeroGuia && (
                              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300">
                                GR {p.numeroGuia}
                              </span>
                            )}
                          </div>
                          <h5 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate mt-0.5" title={p.cliente}>
                            {p.cliente}
                          </h5>
                        </div>

                        {/* Informações Operacionais Essenciais (Requisito 32) */}
                        <div className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-2">
                          {p.quantidade != null && (
                            <div className="flex items-center justify-between">
                              <span className="flex items-center gap-1">
                                <Package size={12} className="text-slate-400" />
                                <span>Volume:</span>
                              </span>
                              <strong className="text-slate-800 dark:text-slate-200">
                                {p.quantidade.toLocaleString('pt-BR')} scs
                              </strong>
                            </div>
                          )}

                          {p.embarquePrevisto && (
                            <div className="flex items-center justify-between">
                              <span className="flex items-center gap-1">
                                <Calendar size={12} className="text-slate-400" />
                                <span>Embarque:</span>
                              </span>
                              <span className="font-semibold text-slate-700 dark:text-slate-300">
                                {new Date(p.embarquePrevisto + 'T00:00:00').toLocaleDateString('pt-BR')}
                              </span>
                            </div>
                          )}

                          {p.destinoFinal && (
                            <div className="flex items-center justify-between">
                              <span className="flex items-center gap-1">
                                <MapPin size={12} className="text-slate-400" />
                                <span>Destino:</span>
                              </span>
                              <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[140px]" title={p.destinoFinal}>
                                {p.destinoFinal}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Indicadores Compactos (Requisito 32) */}
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[10px]">
                          {/* Checklist % */}
                          <div className="flex items-center gap-1 font-bold text-teal-600 dark:text-teal-400">
                            <CheckCircle2 size={12} />
                            <span>{pct}%</span>
                          </div>

                          {/* Badges de Documentos */}
                          <div className="flex items-center gap-1.5 text-slate-400">
                            <span 
                              className={`px-1.5 py-0.5 rounded font-bold ${
                                temGuia 
                                  ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400' 
                                  : 'text-slate-400 opacity-60'
                              }`}
                              title={temGuia ? 'Guia Anexada' : 'Sem Guia'}
                            >
                              G {temGuia ? '✓' : '—'}
                            </span>
                            <span 
                              className={`px-1.5 py-0.5 rounded font-bold ${
                                temArte 
                                  ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400' 
                                  : 'text-slate-400 opacity-60'
                              }`}
                              title={temArte ? 'Arte de Sacaria Anexada' : 'Sem Arte'}
                            >
                              A {temArte ? '✓' : '—'}
                            </span>
                            <span 
                              className="px-1.5 py-0.5 rounded font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500"
                              title={`${totalDocs} documentos`}
                            >
                              Docs: {totalDocs}
                            </span>
                          </div>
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
  );
};

import React from 'react';
import { MercadoInternoProcesso, MercadoInternoStageId } from '../types';
import { STAGE_MAP } from '../constants';
import { CheckCircle2, ChevronRight, Calendar, MapPin, Package, FileText, Image as ImageIcon } from 'lucide-react';

interface MercadoInternoListViewProps {
  processos: MercadoInternoProcesso[];
  onSelectProcesso: (processo: MercadoInternoProcesso) => void;
  onMoveStage?: (processo: MercadoInternoProcesso, newStage: MercadoInternoStageId) => void;
}

export const MercadoInternoListView: React.FC<MercadoInternoListViewProps> = ({
  processos,
  onSelectProcesso,
  onMoveStage
}) => {
  if (processos.length === 0) {
    return (
      <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800">
        <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
          Nenhum processo localizado com os filtros atuais.
        </p>
        <p className="text-xs text-slate-400 mt-1">
          Crie um novo processo pelo botão "+ Novo Processo".
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-black tracking-wider">
              <th className="py-3 px-4">Contrato</th>
              <th className="py-3 px-4">Cliente</th>
              <th className="py-3 px-4">Status Atual</th>
              <th className="py-3 px-4">Volume</th>
              <th className="py-3 px-4">Embarque Previsto</th>
              <th className="py-3 px-4">Destino Final</th>
              <th className="py-3 px-4">Checklist</th>
              <th className="py-3 px-4">Documentos</th>
              <th className="py-3 px-4 text-right">Ação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {processos.map(p => {
              const stageDef = STAGE_MAP[p.current_stage];
              const checklistTotal = p.checklist?.length || 0;
              const checklistConcluidos = p.checklist?.filter(c => c.isCompleted).length || 0;
              const pct = checklistTotal > 0 ? Math.round((checklistConcluidos / checklistTotal) * 100) : 0;

              const temGuia = p.documentos?.some(d => d.documentType === 'GUIA');
              const temArte = p.documentos?.some(d => d.documentType === 'ARTE');
              const totalDocs = p.documentos?.length || 0;

              return (
                <tr
                  key={p.id}
                  onClick={() => onSelectProcesso(p)}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group"
                >
                  {/* Contrato */}
                  <td className="py-3.5 px-4 font-mono font-black text-teal-600 dark:text-teal-400">
                    {p.contrato}
                    {p.numeroGuia && (
                      <span className="block text-[10px] text-indigo-600 dark:text-indigo-400 font-sans font-bold">
                        Guia {p.numeroGuia}
                      </span>
                    )}
                  </td>

                  {/* Cliente */}
                  <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-slate-100 max-w-[200px] truncate" title={p.cliente}>
                    {p.cliente}
                  </td>

                  {/* Status Atual */}
                  <td className="py-3.5 px-4">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black border ${stageDef?.bgColor || 'bg-slate-100'} ${stageDef?.color || 'text-slate-600'} ${stageDef?.borderColor || 'border-slate-300'}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      <span>{stageDef?.shortLabel || p.current_stage}</span>
                    </span>
                  </td>

                  {/* Volume */}
                  <td className="py-3.5 px-4 font-bold text-slate-800 dark:text-slate-200">
                    {p.quantidade != null ? `${p.quantidade.toLocaleString('pt-BR')} scs` : '—'}
                  </td>

                  {/* Embarque Previsto */}
                  <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 font-medium whitespace-nowrap">
                    {p.embarquePrevisto ? (
                      <span className="flex items-center gap-1">
                        <Calendar size={13} className="text-teal-500" />
                        <span>{new Date(p.embarquePrevisto + 'T00:00:00').toLocaleDateString('pt-BR')}</span>
                      </span>
                    ) : '—'}
                  </td>

                  {/* Destino Final */}
                  <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400 max-w-[160px] truncate" title={p.destinoFinal || ''}>
                    {p.destinoFinal || '—'}
                  </td>

                  {/* Checklist */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div 
                          className="h-full bg-teal-500 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-black text-teal-600 dark:text-teal-400">
                        {pct}%
                      </span>
                    </div>
                  </td>

                  {/* Documentos */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <span className={`px-1.5 py-0.5 rounded font-bold ${temGuia ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400' : 'text-slate-400 opacity-60'}`}>
                        G {temGuia ? '✓' : '—'}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded font-bold ${temArte ? 'bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400' : 'text-slate-400 opacity-60'}`}>
                        A {temArte ? '✓' : '—'}
                      </span>
                      <span className="px-1.5 py-0.5 rounded font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500">
                        {totalDocs} docs
                      </span>
                    </div>
                  </td>

                  {/* Ação */}
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectProcesso(p);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-teal-500 hover:text-white text-slate-700 dark:text-slate-300 font-bold text-xs transition-colors cursor-pointer"
                    >
                      Detalhes
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

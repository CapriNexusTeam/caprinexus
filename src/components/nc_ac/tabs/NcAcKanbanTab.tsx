import React, { useState, useMemo } from 'react';
import { 
  NcAcRecord, 
  NcAcKanbanStage, 
  NC_AC_KANBAN_STAGES, 
  NC_AC_DEPARTMENTS, 
  NC_AC_SEVERITIES 
} from '../../../types/ncAcTypes';
import { 
  Kanban, 
  Search, 
  RotateCcw, 
  PlusCircle, 
  User, 
  Calendar, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  ArrowRight, 
  ArrowLeft,
  Edit,
  FileText,
  Building,
  Trash2
} from 'lucide-react';

interface NcAcKanbanTabProps {
  records: NcAcRecord[];
  onUpdateRecordStage: (id: string, newStage: NcAcKanbanStage) => void;
  onSelectRecordToEdit: (record: NcAcRecord) => void;
  onSelectRecordToReport: (record: NcAcRecord) => void;
  onDeleteRecord?: (id: string) => void;
  onNewRecord: () => void;
}

export const NcAcKanbanTab: React.FC<NcAcKanbanTabProps> = ({
  records,
  onUpdateRecordStage,
  onSelectRecordToEdit,
  onSelectRecordToReport,
  onDeleteRecord,
  onNewRecord,
}) => {
  // Filters
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [filterTipo, setFilterTipo] = useState<string>('all');
  const [filterDept, setFilterDept] = useState<string>('all');
  const [filterGravidade, setFilterGravidade] = useState<string>('all');

  // Estado para Modal de Confirmação Homologado
  const [modalConfirm, setModalConfirm] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmText?: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    description: '',
    onConfirm: () => {}
  });

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const match = 
          r.numRegistro.toLowerCase().includes(query) ||
          r.emitente.toLowerCase().includes(query) ||
          r.atividade.toLowerCase().includes(query) ||
          r.descricaoDesvio.toLowerCase().includes(query) ||
          r.responsavel.toLowerCase().includes(query);
        if (!match) return false;
      }

      if (filterTipo !== 'all' && r.tipo !== filterTipo) return false;
      if (filterDept !== 'all' && r.departamento !== filterDept) return false;
      if (filterGravidade !== 'all' && r.gravidade !== filterGravidade) return false;

      return true;
    });
  }, [records, searchTerm, filterTipo, filterDept, filterGravidade]);

  const handleClearFilters = () => {
    setSearchTerm('');
    setFilterTipo('all');
    setFilterDept('all');
    setFilterGravidade('all');
  };

  const getStageIndex = (stageId: NcAcKanbanStage) => {
    return NC_AC_KANBAN_STAGES.findIndex(s => s.id === stageId);
  };

  const handleMoveStage = (record: NcAcRecord, direction: 'prev' | 'next') => {
    const currentIndex = getStageIndex(record.etapaStatus || 'aberto_tratamento');
    let nextIndex = direction === 'next' ? currentIndex + 1 : currentIndex - 1;
    if (nextIndex >= 0 && nextIndex < NC_AC_KANBAN_STAGES.length) {
      const nextStage = NC_AC_KANBAN_STAGES[nextIndex].id;
      onUpdateRecordStage(record.id, nextStage);
    }
  };

  const getGravidadeBadge = (grav: string) => {
    switch (grav) {
      case 'Baixa':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-300';
      case 'Média':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-300';
      case 'Alta':
        return 'bg-orange-100 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300 border-orange-300';
      case 'Crítica':
        return 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border-rose-300';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-300';
    }
  };

  const getColumnColorClasses = (color: string) => {
    switch (color) {
      case 'sky':
        return {
          header: 'bg-sky-900 text-white',
          badge: 'bg-sky-800 text-sky-100',
          border: 'border-sky-200 dark:border-sky-900/50',
          bg: 'bg-sky-50/40 dark:bg-sky-950/20',
        };
      case 'amber':
        return {
          header: 'bg-amber-700 text-white',
          badge: 'bg-amber-800 text-amber-100',
          border: 'border-amber-200 dark:border-amber-900/50',
          bg: 'bg-amber-50/40 dark:bg-amber-950/20',
        };
      case 'orange':
        return {
          header: 'bg-orange-700 text-white',
          badge: 'bg-orange-800 text-orange-100',
          border: 'border-orange-200 dark:border-orange-900/50',
          bg: 'bg-orange-50/40 dark:bg-orange-950/20',
        };
      case 'blue':
        return {
          header: 'bg-blue-800 text-white',
          badge: 'bg-blue-900 text-blue-100',
          border: 'border-blue-200 dark:border-blue-900/50',
          bg: 'bg-blue-50/40 dark:bg-blue-950/20',
        };
      case 'purple':
        return {
          header: 'bg-indigo-800 text-white',
          badge: 'bg-indigo-900 text-indigo-100',
          border: 'border-indigo-200 dark:border-indigo-900/50',
          bg: 'bg-indigo-50/40 dark:bg-indigo-950/20',
        };
      case 'emerald':
        return {
          header: 'bg-emerald-800 text-white',
          badge: 'bg-emerald-900 text-emerald-100',
          border: 'border-emerald-200 dark:border-emerald-900/50',
          bg: 'bg-emerald-50/40 dark:bg-emerald-950/20',
        };
      default:
        return {
          header: 'bg-slate-800 text-white',
          badge: 'bg-slate-700 text-slate-100',
          border: 'border-slate-200 dark:border-slate-800',
          bg: 'bg-slate-50/40 dark:bg-slate-900/30',
        };
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-teal-800 text-white shadow-md shadow-teal-800/20">
            <Kanban size={24} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
              KANBAN – FLUXO DE TRATATIVA DE NC / AC
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Acompanhamento visual das etapas do processo de não conformidades
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onNewRecord}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-800 hover:bg-teal-900 active:bg-teal-950 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-teal-800/20 transition-all cursor-pointer shrink-0"
        >
          <PlusCircle size={15} />
          <span>+ Nova Ocorrência</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 items-end">
          {/* Search */}
          <div className="md:col-span-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Buscar por Nº Registro / Texto
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-teal-500 focus:outline-none"
                placeholder="ex: NC-2026-001, Carlos Lima..."
              />
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          {/* Tipo */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Tipo
            </label>
            <select
              value={filterTipo}
              onChange={e => setFilterTipo(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-teal-500 focus:outline-none"
            >
              <option value="all">Todos</option>
              <option value="NC">NC</option>
              <option value="AC">AC</option>
              <option value="OM">OM</option>
            </select>
          </div>

          {/* Departamento */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Departamento
            </label>
            <select
              value={filterDept}
              onChange={e => setFilterDept(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-teal-500 focus:outline-none"
            >
              <option value="all">Todos</option>
              {NC_AC_DEPARTMENTS.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          {/* Limpar */}
          <div>
            <button
              type="button"
              onClick={handleClearFilters}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 transition-all cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Limpar Filtros</span>
            </button>
          </div>
        </div>
      </div>

      {/* 6 Kanban Columns Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 items-start">
        {NC_AC_KANBAN_STAGES.map((stage, colIdx) => {
          const colStyles = getColumnColorClasses(stage.color);
          const stageRecords = filteredRecords.filter(r => (r.etapaStatus || 'aberto_tratamento') === stage.id);

          return (
            <div 
              key={stage.id}
              className={`rounded-2xl border ${colStyles.border} ${colStyles.bg} flex flex-col min-h-[520px] max-h-[750px] shadow-sm`}
            >
              {/* Column Header */}
              <div className={`p-3.5 rounded-t-2xl ${colStyles.header} flex items-center justify-between gap-2 shadow-sm`}>
                <div className="text-xs font-black uppercase tracking-wider line-clamp-1">
                  {stage.title}
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-black ${colStyles.badge} shrink-0`}>
                  {stageRecords.length}
                </span>
              </div>

              {/* Cards Container */}
              <div className="p-2.5 flex-1 overflow-y-auto space-y-3">
                {stageRecords.length === 0 ? (
                  <div className="h-32 flex items-center justify-center text-center p-3 text-slate-400 text-xs font-medium border-2 border-dashed border-slate-200 dark:border-slate-700/60 rounded-xl">
                    Nenhuma ocorrência nesta etapa
                  </div>
                ) : (
                  stageRecords.map(r => (
                    <div
                      key={r.id}
                      className="bg-white dark:bg-slate-800 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md transition-all space-y-2.5"
                    >
                      {/* Top Row: NumRegistro + Type */}
                      <div className="flex items-center justify-between gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectRecordToEdit(r)}
                          className="font-black text-xs text-teal-800 dark:text-teal-300 hover:underline cursor-pointer"
                        >
                          {r.numRegistro}
                        </button>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-black ${
                          r.tipo === 'NC' ? 'bg-sky-900 text-white' : r.tipo === 'AC' ? 'bg-emerald-800 text-white' : 'bg-indigo-800 text-white'
                        }`}>
                          {r.tipo}
                        </span>
                      </div>

                      {/* Description / Activity */}
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100 line-clamp-2 leading-tight">
                        {r.descricaoDesvio || r.atividade}
                      </div>

                      {/* Department & Origin */}
                      <div className="flex items-center gap-1.5 flex-wrap text-[10px] text-slate-600 dark:text-slate-400 font-medium">
                        <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700">
                          <Building size={11} />
                          {r.departamento}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700">
                          {r.origem}
                        </span>
                      </div>

                      {/* Responsible & Deadline */}
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                        <div className="flex items-center gap-1 truncate max-w-[110px]" title={r.responsavel}>
                          <User size={12} className="text-slate-400 shrink-0" />
                          <span className="truncate">{r.responsavel}</span>
                        </div>

                        <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${getGravidadeBadge(r.gravidade)}`}>
                          {r.gravidade}
                        </span>
                      </div>

                      {/* Stage Action Controls */}
                      <div className="pt-1.5 flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectRecordToReport(r)}
                            className="p-1 text-slate-500 hover:text-teal-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition-colors cursor-pointer"
                            title="Ver Relatório"
                          >
                            <FileText size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectRecordToEdit(r)}
                            className="p-1 text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition-colors cursor-pointer"
                            title="Editar Ocorrência"
                          >
                            <Edit size={13} />
                          </button>
                          {onDeleteRecord && (
                            <button
                              type="button"
                              onClick={() => {
                                setModalConfirm({
                                  isOpen: true,
                                  title: 'Excluir Ocorrência',
                                  description: `Deseja realmente excluir definitivamente a ocorrência ${r.numRegistro} do banco de dados? Esta ação não pode ser desfeita.`,
                                  confirmText: 'Excluir Ocorrência',
                                  onConfirm: () => {
                                    onDeleteRecord(r.id);
                                    setModalConfirm(prev => ({ ...prev, isOpen: false }));
                                  }
                                });
                              }}
                              className="p-1 text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition-colors cursor-pointer"
                              title="Excluir Ocorrência"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          {colIdx > 0 && (
                            <button
                              type="button"
                              onClick={() => handleMoveStage(r, 'prev')}
                              className="p-1 text-slate-600 hover:text-teal-800 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition-colors"
                              title="Mover para etapa anterior"
                            >
                              <ArrowLeft size={13} />
                            </button>
                          )}
                          {colIdx < NC_AC_KANBAN_STAGES.length - 1 && (
                            <button
                              type="button"
                              onClick={() => handleMoveStage(r, 'next')}
                              className="p-1 text-slate-600 hover:text-teal-800 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition-colors"
                              title="Mover para próxima etapa"
                            >
                              <ArrowRight size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal de Confirmação Homologado com Backdrop Blur */}
      {modalConfirm.isOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/50">
                <Trash2 size={24} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {modalConfirm.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Gestão da Qualidade e Ocorrências
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {modalConfirm.description}
            </p>

            <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setModalConfirm(prev => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={modalConfirm.onConfirm}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-sm transition-all cursor-pointer"
              >
                {modalConfirm.confirmText || 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

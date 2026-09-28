import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Download,
  Filter,
  Trash2,
  Edit2,
  Calendar,
  Clock,
  User,
  Building,
  HeartPulse,
  AlertCircle,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { AbsenceRecord, Genero, Departamento, MotivoAusencia, Turno, TipoMaoDeObra } from '../types';

interface BaseDadosTabProps {
  records: AbsenceRecord[];
  onOpenNewModal: () => void;
  onEditRecord: (record: AbsenceRecord) => void;
  onDeleteRecord: (id: string) => void;
  onBatchDeleteRecords?: (ids: string[]) => void;
}

const ITEMS_PER_PAGE = 25;

export const BaseDadosTab: React.FC<BaseDadosTabProps> = ({
  records,
  onOpenNewModal,
  onEditRecord,
  onDeleteRecord,
  onBatchDeleteRecords
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDepto, setSelectedDepto] = useState<string>('TODOS');
  const [selectedMotivo, setSelectedMotivo] = useState<string>('TODOS');
  const [selectedAno, setSelectedAno] = useState<string>('TODOS');
  const [selectedTurno, setSelectedTurno] = useState<string>('TODOS');
  const [currentPage, setCurrentPage] = useState(1);

  // Selection state for batch actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBatchDeleteModalOpen, setIsBatchDeleteModalOpen] = useState(false);

  // Filtered
  const filtered = useMemo(() => {
    return records.filter(r => {
      if (selectedDepto !== 'TODOS' && r.departamento !== selectedDepto) return false;
      if (selectedMotivo !== 'TODOS' && r.motivo !== selectedMotivo) return false;
      if (selectedAno !== 'TODOS' && String(r.ano) !== selectedAno) return false;
      if (selectedTurno !== 'TODOS' && r.turno !== selectedTurno) return false;

      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const matchColab = r.colaborador.toLowerCase().includes(query);
        const matchId = r.id.toLowerCase().includes(query);
        const matchMotivo = r.motivo.toLowerCase().includes(query);
        const matchObs = r.observacoes?.toLowerCase().includes(query);
        if (!matchColab && !matchId && !matchMotivo && !matchObs) return false;
      }

      return true;
    });
  }, [records, searchTerm, selectedDepto, selectedMotivo, selectedAno, selectedTurno]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filtered.slice(start, start + ITEMS_PER_PAGE);
  }, [filtered, currentPage]);

  const isAllSelected = paginatedData.length > 0 && paginatedData.every(r => selectedIds.includes(r.id));
  const isSomeSelected = paginatedData.some(r => selectedIds.includes(r.id)) && !isAllSelected;

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(paginatedData.map(r => r.id));
    }
  };

  const handleToggleSelectRow = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const singleSelectedRecord = useMemo(() => {
    if (selectedIds.length === 1) {
      return records.find(r => r.id === selectedIds[0]);
    }
    return null;
  }, [selectedIds, records]);

  const handleConfirmBatchDelete = () => {
    if (onBatchDeleteRecords) {
      onBatchDeleteRecords(selectedIds);
    } else {
      selectedIds.forEach(id => onDeleteRecord(id));
    }
    setSelectedIds([]);
    setIsBatchDeleteModalOpen(false);
  };

  const handleExportCSV = () => {
    const headers = [
      'ID',
      'Turno',
      'Colaborador',
      'Departamento',
      'Data',
      'Dia Semana',
      'Semana ISO',
      'Mês',
      'Ano',
      'Motivo',
      'Atendimento',
      'Horário',
      'Horas Perdidas',
      'Observações / CID'
    ];

    const rows = filtered.map(r => [
      r.id,
      r.turno,
      `"${r.colaborador}"`,
      `"${r.departamento}"`,
      r.data,
      r.diaSemana,
      r.semanaIso,
      r.mes,
      r.ano,
      `"${r.motivo}"`,
      r.atendimento,
      `"${r.horario || ''}"`,
      r.horasPerdidas,
      `"${r.observacoes || ''}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(';'), ...rows.map(e => e.join(';'))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `base_dados_absenteismo_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      {/* Top Filter Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por colaborador, código, motivo ou CID..."
            value={searchTerm}
            onChange={e => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-amber-500 text-slate-900 dark:text-white"
          />
        </div>

        {/* Filters and Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedAno}
            onChange={e => {
              setSelectedAno(e.target.value);
              setCurrentPage(1);
            }}
            className="p-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-semibold"
          >
            <option value="TODOS">Todos os Anos</option>
            <option value="2020">2020</option>
            <option value="2019">2019</option>
            <option value="2018">2018</option>
            <option value="2017">2017</option>
            <option value="2016">2016</option>
          </select>

          <select
            value={selectedDepto}
            onChange={e => {
              setSelectedDepto(e.target.value);
              setCurrentPage(1);
            }}
            className="p-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-semibold"
          >
            <option value="TODOS">Todos Deptos</option>
            <option value="Separação">Separação</option>
            <option value="Cartonagem">Cartonagem</option>
            <option value="Montagem">Montagem</option>
            <option value="Envase">Envase</option>
          </select>

          <select
            value={selectedMotivo}
            onChange={e => {
              setSelectedMotivo(e.target.value);
              setCurrentPage(1);
            }}
            className="p-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-semibold max-w-[160px] truncate"
          >
            <option value="TODOS">Todos os Motivos</option>
            <option value="Atestado">Atestado</option>
            <option value="Atrasos Justificados">Atrasos Justificados</option>
            <option value="Falta Injustificada">Falta Injustificada</option>
            <option value="Falta Justificada">Falta Justificada</option>
            <option value="Suspensão">Suspensão</option>
            <option value="Licença">Licença</option>
          </select>

          <select
            value={selectedAno}
            onChange={e => {
              setSelectedAno(e.target.value);
              setCurrentPage(1);
            }}
            className="p-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-semibold cursor-pointer"
          >
            <option value="TODOS">Ano: Todos</option>
            <option value="2024">2024</option>
            <option value="2025">2025</option>
            <option value="2026">2026</option>
          </select>

          <select
            value={selectedTurno}
            onChange={e => {
              setSelectedTurno(e.target.value);
              setCurrentPage(1);
            }}
            className="p-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-semibold cursor-pointer"
          >
            <option value="TODOS">Turno: Todos</option>
            <option value="1">Turno 1</option>
            <option value="2">Turno 2</option>
            <option value="3">Turno 3</option>
          </select>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold uppercase tracking-wider text-[10px]">
                <th className="p-3 w-12 text-center">
                  <input 
                    type="checkbox"
                    checked={isAllSelected}
                    ref={el => { if (el) el.indeterminate = isSomeSelected; }}
                    onChange={handleToggleSelectAll}
                    disabled={paginatedData.length === 0}
                    className="w-4 h-4 rounded border-slate-400 text-amber-500 focus:ring-amber-400 cursor-pointer"
                    title="Selecionar Todos"
                  />
                </th>
                <th className="p-3 w-16 text-center">Código</th>
                <th className="p-3 w-14 text-center">Turno</th>
                <th className="p-3">Colaborador</th>
                <th className="p-3">Departamento</th>
                <th className="p-3">Data / Semana</th>
                <th className="p-3">Motivo da Ausência</th>
                <th className="p-3">Atendimento</th>
                <th className="p-3 text-right">Horas Perdidas</th>
                <th className="p-3">Observações / CID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-medium">
              {paginatedData.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-500">
                    Nenhum registro encontrado com os filtros selecionados.
                  </td>
                </tr>
              ) : (
                paginatedData.map(record => {
                  const isSelected = selectedIds.includes(record.id);
                  return (
                    <tr 
                      key={record.id} 
                      onClick={() => handleToggleSelectRow(record.id)}
                      className={`cursor-pointer transition-colors select-none ${
                        isSelected 
                          ? 'bg-amber-500/10 dark:bg-amber-950/30' 
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="p-3 text-center" onClick={e => e.stopPropagation()}>
                        <input 
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectRow(record.id)}
                          className="w-4 h-4 rounded border-slate-400 text-amber-500 focus:ring-amber-400 cursor-pointer"
                        />
                      </td>
                      <td className="p-3 text-center font-mono text-[11px] text-slate-500">
                        {record.id}
                      </td>
                      <td className="p-3 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          T{record.turno}
                        </span>
                      </td>
                      <td className="p-3 font-bold text-slate-900 dark:text-white">
                        {record.colaborador}
                      </td>
                      <td className="p-3">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {record.departamento}
                        </span>
                      </td>
                      <td className="p-3 font-mono text-[11px] text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <div>{record.data} ({record.diaSemana})</div>
                        <div className="text-[10px] text-slate-400">{record.semanaIso} • {record.mes}/{record.ano}</div>
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-block ${
                            record.motivo === 'Atestado'
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                              : record.motivo.includes('Falta')
                              ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
                              : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {record.motivo}
                        </span>
                      </td>
                      <td className="p-3 text-slate-600 dark:text-slate-400 text-xs">
                        {record.atendimento}
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {record.horasPerdidas.toFixed(1)} h
                      </td>
                      <td className="p-3 text-slate-500 dark:text-slate-400 text-xs max-w-xs truncate" title={record.observacoes || ''}>
                        {record.observacoes ? (
                          <span className="font-mono text-[11px]">{record.observacoes}</span>
                        ) : (
                          <span className="text-slate-400 italic">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/40">
          <div>
            Exibindo <strong>{paginatedData.length}</strong> de <strong>{filtered.length}</strong> registros
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <span>Página {currentPage} de {totalPages}</span>
            <button
              type="button"
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Floating Batch Action Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-slate-700 flex flex-wrap items-center justify-between gap-4 max-w-2xl w-[92%] animate-in slide-in-from-bottom-5 duration-200">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center font-mono font-bold text-xs">
              {selectedIds.length}
            </span>
            <div>
              <div className="text-xs font-black uppercase tracking-wide">
                {selectedIds.length} {selectedIds.length === 1 ? 'Registro Selecionado' : 'Registros Selecionados'}
              </div>
              {singleSelectedRecord && (
                <div className="text-[11px] text-slate-400 font-mono">
                  {singleSelectedRecord.id} • {singleSelectedRecord.colaborador} ({singleSelectedRecord.motivo})
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {singleSelectedRecord && (
              <button
                type="button"
                onClick={() => onEditRecord(singleSelectedRecord)}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md"
                title="Editar este registro"
              >
                <Edit2 size={13} />
                <span>Editar</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsBatchDeleteModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-rose-600/20"
              title="Excluir registros selecionados"
            >
              <Trash2 size={13} />
              <span>Excluir</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer ml-1"
              title="Desmarcar todas"
            >
              <span className="text-xs font-bold">✕</span>
            </button>
          </div>
        </div>
      )}

      {/* Modal de Confirmação de Exclusão em Lote - Centered in Viewport */}
      {isBatchDeleteModalOpen && (
        <div 
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in"
          onClick={() => setIsBatchDeleteModalOpen(false)}
        >
          <div 
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 max-w-md w-full shadow-2xl space-y-4 my-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-rose-100 dark:bg-rose-950/50 text-rose-600">
                <Trash2 size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Confirmar Exclusão ({selectedIds.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Os registros selecionados serão removidos permanentemente.
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              Tem certeza que deseja excluir os <strong>{selectedIds.length}</strong> registros selecionados?
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsBatchDeleteModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmBatchDelete}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Trash2 size={14} /> Excluir Definitivamente
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

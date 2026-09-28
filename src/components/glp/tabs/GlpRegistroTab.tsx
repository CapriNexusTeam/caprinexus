import React, { useState, useMemo } from 'react';
import { 
  Plus, 
  Search, 
  Filter, 
  Calendar, 
  Clock, 
  Gauge, 
  User, 
  DollarSign, 
  Edit2, 
  Trash2, 
  Truck, 
  Info, 
  Download, 
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  X,
  FileSpreadsheet
} from 'lucide-react';
import { GlpExchangeRecord, EquipmentInfo } from '../types';
import { STANDARD_BOTIJAO_COST } from '../mockData';

interface GlpRegistroTabProps {
  records: GlpExchangeRecord[];
  equipments: EquipmentInfo[];
  standardCost?: number;
  onAddRecord: (record: Omit<GlpExchangeRecord, 'id' | 'createdAt'>) => void;
  onUpdateRecord: (record: GlpExchangeRecord) => void;
  onDeleteRecord: (id: string) => void;
  onBatchDeleteRecords?: (ids: string[]) => void;
  onResetToDefaults: () => void;
}

export const GlpRegistroTab: React.FC<GlpRegistroTabProps> = ({
  records,
  equipments,
  standardCost = STANDARD_BOTIJAO_COST,
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
  onBatchDeleteRecords,
  onResetToDefaults,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterEmp, setFilterEmp] = useState<'TODOS' | 'EMP01' | 'EMP02'>('TODOS');
  const [filterColab, setFilterColab] = useState<string>('TODOS');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  // Selection state for Batch Actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBatchDeleteModalOpen, setIsBatchDeleteModalOpen] = useState(false);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<GlpExchangeRecord | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    data: new Date().toISOString().split('T')[0],
    horario: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    empilhadeira: 'EMP01' as 'EMP01' | 'EMP02',
    horimetro: '',
    colaborador: 'Alexandre',
    custo: STANDARD_BOTIJAO_COST.toString(),
    observacao: '',
  });

  const [formError, setFormError] = useState<string | null>(null);

  const latestHorimeterByEmp = useMemo(() => {
    const map: { [key: string]: number } = {
      EMP01: equipments.find(e => e.tag === 'EMP01')?.horimetroBase || 1240.0,
      EMP02: equipments.find(e => e.tag === 'EMP02')?.horimetroBase || 1810.0,
    };
    records.forEach(r => {
      if (r.empilhadeira in map && r.horimetro > map[r.empilhadeira]) {
        map[r.empilhadeira] = r.horimetro;
      }
    });
    return map;
  }, [records, equipments]);

  const collaborators = useMemo(() => {
    const list = Array.from(new Set(records.map(r => r.colaborador))).filter(Boolean);
    if (!list.includes('Alexandre')) list.push('Alexandre');
    if (!list.includes('Claudio')) list.push('Claudio');
    if (!list.includes('Valter')) list.push('Valter');
    return list.sort();
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records
      .filter(record => {
        const matchesSearch = 
          record.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
          record.data.includes(searchTerm) ||
          record.colaborador.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (record.observacao && record.observacao.toLowerCase().includes(searchTerm.toLowerCase()));
        
        const matchesEmp = filterEmp === 'TODOS' || record.empilhadeira === filterEmp;
        const matchesColab = filterColab === 'TODOS' || record.colaborador === filterColab;

        return matchesSearch && matchesEmp && matchesColab;
      })
      .sort((a, b) => {
        const dateA = new Date(`${a.data}T${a.horario}:00`).getTime();
        const dateB = new Date(`${b.data}T${b.horario}:00`).getTime();
        return dateB - dateA;
      });
  }, [records, searchTerm, filterEmp, filterColab]);

  const totalPages = Math.ceil(filteredRecords.length / itemsPerPage) || 1;
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredRecords.slice(start, start + itemsPerPage);
  }, [filteredRecords, currentPage]);

  const handleToggleSelectRow = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.length === filteredRecords.length && filteredRecords.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredRecords.map(r => r.id));
    }
  };

  const isAllSelected = filteredRecords.length > 0 && selectedIds.length === filteredRecords.length;
  const isSomeSelected = selectedIds.length > 0 && selectedIds.length < filteredRecords.length;

  const handleOpenAddModal = () => {
    setEditingRecord(null);
    const defaultEmp = 'EMP01';
    const lastH = latestHorimeterByEmp[defaultEmp] || 1240.0;
    setFormData({
      data: new Date().toISOString().split('T')[0],
      horario: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      empilhadeira: defaultEmp,
      horimetro: (lastH + 12.0).toFixed(1),
      colaborador: collaborators[0] || 'Alexandre',
      custo: standardCost.toString(),
      observacao: '',
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (record: GlpExchangeRecord) => {
    setEditingRecord(record);
    setFormData({
      data: record.data,
      horario: record.horario,
      empilhadeira: record.empilhadeira,
      horimetro: record.horimetro.toString(),
      colaborador: record.colaborador,
      custo: record.custo.toString(),
      observacao: record.observacao || '',
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleEditSingleSelected = () => {
    if (selectedIds.length !== 1) return;
    const target = records.find(r => r.id === selectedIds[0]);
    if (target) handleOpenEditModal(target);
  };

  const handleConfirmBatchDelete = () => {
    if (onBatchDeleteRecords) {
      onBatchDeleteRecords(selectedIds);
    } else {
      selectedIds.forEach(id => onDeleteRecord(id));
    }
    setSelectedIds([]);
    setIsBatchDeleteModalOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const horimetroNum = parseFloat(formData.horimetro);
    const custoNum = parseFloat(formData.custo);

    if (isNaN(horimetroNum) || horimetroNum <= 0) {
      setFormError('Informe um valor de horímetro válido maior que zero.');
      return;
    }
    if (isNaN(custoNum) || custoNum <= 0) {
      setFormError('Informe um custo de botijão válido.');
      return;
    }

    if (editingRecord) {
      onUpdateRecord({
        ...editingRecord,
        data: formData.data,
        horario: formData.horario,
        empilhadeira: formData.empilhadeira,
        horimetro: horimetroNum,
        colaborador: formData.colaborador,
        custo: custoNum,
        observacao: formData.observacao.trim() || undefined,
      });
    } else {
      onAddRecord({
        data: formData.data,
        horario: formData.horario,
        empilhadeira: formData.empilhadeira,
        horimetro: horimetroNum,
        colaborador: formData.colaborador,
        custo: custoNum,
        observacao: formData.observacao.trim() || undefined,
      });
    }
    setIsModalOpen(false);
  };

  const handleExportCSV = () => {
    const headers = ['ID', 'Data', 'Horario', 'Empilhadeira', 'Horimetro', 'Colaborador', 'Custo_RS', 'Observacao'];
    const rows = filteredRecords.map(r => [
      r.id,
      r.data,
      r.horario,
      r.empilhadeira,
      r.horimetro.toFixed(1),
      `"${r.colaborador}"`,
      r.custo.toFixed(2),
      `"${r.observacao || ''}"`
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `registro_troca_glp_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const selectedRecord = selectedIds.length === 1 ? records.find(r => r.id === selectedIds[0]) : null;

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="relative w-full sm:w-64">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por ID, data, operador..."
              value={searchTerm}
              onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              className="w-full pl-10 pr-4 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <Filter size={14} className="text-slate-400" />
            <select
              value={filterEmp}
              onChange={e => { setFilterEmp(e.target.value as any); setCurrentPage(1); }}
              className="text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2 text-slate-700 dark:text-slate-300 font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
            >
              <option value="TODOS">Empilhadeira: Todas</option>
              <option value="EMP01">Apenas EMP01</option>
              <option value="EMP02">Apenas EMP02</option>
            </select>
          </div>
          <select
            value={filterColab}
            onChange={e => { setFilterColab(e.target.value); setCurrentPage(1); }}
            className="text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2 text-slate-700 dark:text-slate-300 font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
          >
            <option value="TODOS">Operador: Todos</option>
            {collaborators.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2.5 w-full md:w-auto justify-end">
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl flex items-center gap-1.5 transition-colors border border-slate-200 dark:border-slate-700 cursor-pointer"
            title="Exportar registros filtrados para planilha CSV"
          >
            <Download size={14} /> Exportar CSV
          </button>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="px-4 py-2 text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 active:bg-amber-600 rounded-xl flex items-center gap-1.5 shadow-sm shadow-amber-500/20 transition-transform active:scale-95 cursor-pointer"
          >
            <Plus size={16} /> Novo Registro
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Registros de Troca de Botijões de GLP P20</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Total de <strong>{filteredRecords.length}</strong> apontamentos</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                <th className="py-3 px-4 w-12 text-center">
                  <input 
                    type="checkbox" checked={isAllSelected}
                    ref={el => { if (el) el.indeterminate = isSomeSelected; }}
                    onChange={handleToggleSelectAll} disabled={filteredRecords.length === 0}
                    className="w-4 h-4 rounded border-slate-400 text-amber-500 focus:ring-amber-400 cursor-pointer"
                  />
                </th>
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Data</th>
                <th className="py-3 px-4">Horário</th>
                <th className="py-3 px-4">Empilhadeira</th>
                <th className="py-3 px-4 text-right">Horímetro</th>
                <th className="py-3 px-4">Colaborador</th>
                <th className="py-3 px-4 text-right">Custo</th>
                <th className="py-3 px-4">Observações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedRecords.length === 0 ? (
                <tr><td colSpan={9} className="py-10 text-center text-slate-400"><AlertCircle size={28} className="mx-auto mb-2 opacity-50" />Nenhum registro encontrado.</td></tr>
              ) : (
                paginatedRecords.map((r) => {
                  const isSelected = selectedIds.includes(r.id);
                  return (
                    <tr 
                      key={r.id} onClick={() => handleToggleSelectRow(r.id)}
                      className={`cursor-pointer transition-colors select-none ${isSelected ? 'bg-amber-500/10 dark:bg-amber-950/30' : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'}`}
                    >
                      <td className="py-3 px-4 text-center" onClick={e => e.stopPropagation()}>
                        <input 
                          type="checkbox" 
                          checked={isSelected} 
                          onClick={e => e.stopPropagation()}
                          onChange={() => handleToggleSelectRow(r.id)} 
                          className="w-4 h-4 rounded border-slate-400 text-amber-500 focus:ring-amber-400 cursor-pointer" 
                        />
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-400 text-[11px]">{r.id}</td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">{new Date(r.data + 'T12:00:00').toLocaleDateString('pt-BR')}</td>
                      <td className="py-3 px-4 font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">{r.horario}</td>
                      <td className="py-3 px-4 whitespace-nowrap"><span className={`px-2.5 py-1 rounded-lg text-xs font-black inline-flex items-center gap-1 ${r.empilhadeira === 'EMP01' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'}`}><Truck size={12} /> {r.empilhadeira}</span></td>
                      <td className="py-3 px-4 text-right font-black text-slate-900 dark:text-slate-100 font-mono">{r.horimetro.toFixed(1)} h</td>
                      <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap"><span className="flex items-center gap-1.5"><User size={13} className="text-slate-400" />{r.colaborador}</span></td>
                      <td className="py-3 px-4 text-right font-semibold text-slate-700 dark:text-slate-300">R$ {r.custo.toFixed(2)}</td>
                      <td className="py-3 px-4 text-slate-500 max-w-xs truncate text-[11px]">{r.observacao || '—'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-slate-700 flex flex-wrap items-center justify-between gap-4 max-w-2xl w-[92%] animate-in slide-in-from-bottom-5 duration-200">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center font-mono font-bold text-xs">{selectedIds.length}</span>
            <div>
              <div className="text-xs font-black uppercase tracking-wide">{selectedIds.length} {selectedIds.length === 1 ? 'Seleção' : 'Seleções'}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {selectedIds.length === 1 && (
              <button type="button" onClick={handleEditSingleSelected} className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md"><Edit2 size={13} /> Editar</button>
            )}
            <button type="button" onClick={() => setIsBatchDeleteModalOpen(true)} className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md"><Trash2 size={13} /> Excluir ({selectedIds.length})</button>
            <button type="button" onClick={() => setSelectedIds([])} className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"><X size={15} /></button>
          </div>
        </div>
      )}

      {isBatchDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs" onClick={() => setIsBatchDeleteModalOpen(false)}>
          <div className="bg-white dark:bg-slate-900 rounded-3xl border p-6 max-w-md w-full shadow-2xl space-y-4" onClick={e => e.stopPropagation()}>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Confirmar Exclusão ({selectedIds.length})</h3>
            <div className="flex items-center justify-end gap-2 pt-3">
              <button type="button" onClick={() => setIsBatchDeleteModalOpen(false)} className="px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer">Cancelar</button>
              <button type="button" onClick={handleConfirmBatchDelete} className="px-4 py-2 text-xs font-bold text-white bg-rose-600 rounded-xl cursor-pointer">Excluir</button>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm" onClick={() => setIsModalOpen(false)}>
          <div className="bg-white dark:bg-slate-900 border rounded-3xl p-6 max-w-lg w-full shadow-2xl relative" onClick={e => e.stopPropagation()}>
            <button type="button" onClick={() => setIsModalOpen(false)} className="absolute right-4 top-4 p-2 text-slate-400 cursor-pointer"><X size={18} /></button>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <input type="date" required value={formData.data} onChange={e => setFormData({ ...formData, data: e.target.value })} className="w-full px-3 py-2 text-xs border rounded-xl" />
                <input type="time" required value={formData.horario} onChange={e => setFormData({ ...formData, horario: e.target.value })} className="w-full px-3 py-2 text-xs border rounded-xl" />
              </div>
              <select value={formData.empilhadeira} onChange={e => setFormData({ ...formData, empilhadeira: e.target.value as any })} className="w-full px-3 py-2 text-xs border rounded-xl font-bold cursor-pointer">
                <option value="EMP01">EMP01</option>
                <option value="EMP02">EMP02</option>
              </select>
              <input type="number" step="0.1" required value={formData.horimetro} onChange={e => setFormData({ ...formData, horimetro: e.target.value })} className="w-full px-3 py-2 text-xs border rounded-xl" />
              <input type="number" step="0.01" required value={formData.custo} onChange={e => setFormData({ ...formData, custo: e.target.value })} className="w-full px-3 py-2 text-xs border rounded-xl" />
              <div className="flex items-center justify-end gap-2">
                <button type="submit" className="px-5 py-2 text-xs font-bold text-slate-950 bg-amber-500 rounded-xl cursor-pointer">Salvar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

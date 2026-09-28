import React, { useState, useMemo } from 'react';
import {
  UserMinus,
  Plus,
  Trash2,
  Edit2,
  Calendar,
  AlertCircle,
  Building2,
  Clock,
  Briefcase
} from 'lucide-react';
import { ExFuncionarioRecord, SetorArmazem, Turno } from '../types';
import { INITIAL_EX_FUNCIONARIOS } from '../mockData';

interface ExFuncionariosTabProps {
  exFuncionarios: ExFuncionarioRecord[];
  onSaveExFuncionario: (record: ExFuncionarioRecord) => void;
  onDeleteExFuncionario: (id: string) => void;
  onBatchDeleteExFuncionarios?: (ids: string[]) => void;
}

// Calculate duration between admission and departure
function calculatePastTenure(admissaoStr: string, saidaStr: string) {
  const admissao = new Date(admissaoStr);
  const saida = new Date(saidaStr);
  let years = saida.getFullYear() - admissao.getFullYear();
  let months = saida.getMonth() - admissao.getMonth();
  let days = saida.getDate() - admissao.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonth = new Date(saida.getFullYear(), saida.getMonth(), 0);
    days += prevMonth.getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return {
    years: Math.max(0, years),
    months: Math.max(0, months),
    days: Math.max(0, days),
    formatted: `${years}a ${months}m ${days}d`
  };
}

export const ExFuncionariosTab: React.FC<ExFuncionariosTabProps> = ({
  exFuncionarios,
  onSaveExFuncionario,
  onDeleteExFuncionario,
  onBatchDeleteExFuncionarios
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ExFuncionarioRecord | null>(null);

  // Selection state for batch actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBatchDeleteModalOpen, setIsBatchDeleteModalOpen] = useState(false);

  const [formData, setFormData] = useState<Partial<ExFuncionarioRecord>>({
    colaborador: '',
    funcao: 'Auxiliar de Armazém',
    setor: 'Armazém',
    admissao: '',
    saida: '',
    turno: '1',
    tipoDesligamento: 'Demitido',
    motivoReal: ''
  });

  const handleOpenEdit = (item: ExFuncionarioRecord) => {
    setEditingItem(item);
    setFormData({ ...item });
    setIsModalOpen(true);
  };

  const handleOpenNew = () => {
    setEditingItem(null);
    setFormData({
      colaborador: '',
      funcao: 'Auxiliar de Armazém',
      setor: 'Armazém',
      admissao: '',
      saida: new Date().toISOString().split('T')[0],
      turno: '1',
      tipoDesligamento: 'Demitido',
      motivoReal: ''
    });
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.colaborador || !formData.admissao || !formData.saida) return;

    const tenure = calculatePastTenure(formData.admissao, formData.saida);

    const newRecord: ExFuncionarioRecord = {
      id: editingItem?.id || `EX-${Date.now().toString().slice(-4)}`,
      colaborador: formData.colaborador || '',
      funcao: formData.funcao || '',
      setor: (formData.setor as SetorArmazem) || 'Armazém',
      admissao: formData.admissao || '',
      saida: formData.saida || '',
      turno: (formData.turno as Turno) || '1',
      tipoDesligamento: formData.tipoDesligamento || 'Demitido',
      motivoReal: formData.motivoReal || '',
      tempoEmpresaAnos: tenure.years,
      tempoEmpresaMeses: tenure.months,
      tempoEmpresaDias: tenure.days
    };

    onSaveExFuncionario(newRecord);
    setIsModalOpen(false);
  };

  const isAllSelected = exFuncionarios.length > 0 && exFuncionarios.every(e => selectedIds.includes(e.id));
  const isSomeSelected = exFuncionarios.some(e => selectedIds.includes(e.id)) && !isAllSelected;

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(exFuncionarios.map(e => e.id));
    }
  };

  const handleToggleSelectRow = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const singleSelectedExFunc = useMemo(() => {
    if (selectedIds.length === 1) {
      return exFuncionarios.find(e => e.id === selectedIds[0]);
    }
    return null;
  }, [selectedIds, exFuncionarios]);

  const handleConfirmBatchDelete = () => {
    if (onBatchDeleteExFuncionarios) {
      onBatchDeleteExFuncionarios(selectedIds);
    } else {
      selectedIds.forEach(id => onDeleteExFuncionario(id));
    }
    setSelectedIds([]);
    setIsBatchDeleteModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded text-xs font-mono font-black bg-rose-500 text-white shadow-xs">
              RH-TURNOVER • REV 01
            </span>
            <span className="text-xs text-slate-500">Gestão de Turn-over & Desligamentos</span>
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 mt-1">
            <Building2 size={16} className="text-rose-500" />
            <span>Histórico de Desligamentos & Entrevistas de Saída</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Registro de ex-colaboradores, tempo de casa até o desligamento e motivos reais informados
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenNew}
          className="px-3.5 py-2 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-500 text-white flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
        >
          <Plus size={14} />
          <span>Registrar Desligamento</span>
        </button>
      </div>

      {/* Main Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700 uppercase tracking-wider text-[10px]">
                <th className="p-3 w-12 text-center">
                  <input 
                    type="checkbox"
                    checked={isAllSelected}
                    ref={el => { if (el) el.indeterminate = isSomeSelected; }}
                    onChange={handleToggleSelectAll}
                    disabled={exFuncionarios.length === 0}
                    className="w-4 h-4 rounded border-slate-400 text-rose-600 focus:ring-rose-500 cursor-pointer"
                    title="Selecionar Todos"
                  />
                </th>
                <th className="p-3">Ex-Colaborador</th>
                <th className="p-3">Função</th>
                <th className="p-3">Setor</th>
                <th className="p-3 text-center">Turno</th>
                <th className="p-3">Admissão</th>
                <th className="p-3">Saída</th>
                <th className="p-3">Tempo de Casa</th>
                <th className="p-3">Tipo Desligamento</th>
                <th className="p-3">Motivo Real Declarado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-medium">
              {exFuncionarios.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-500">
                    Nenhum desligamento registrado até o momento.
                  </td>
                </tr>
              ) : (
                exFuncionarios.map(row => {
                  const tenure = calculatePastTenure(row.admissao, row.saida);
                  const isSelected = selectedIds.includes(row.id);

                  return (
                    <tr
                      key={row.id}
                      onClick={() => handleToggleSelectRow(row.id)}
                      className={`cursor-pointer transition-colors select-none ${
                        isSelected 
                          ? 'bg-rose-500/10 dark:bg-rose-950/30' 
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="p-3 text-center" onClick={e => e.stopPropagation()}>
                        <input 
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectRow(row.id)}
                          className="w-4 h-4 rounded border-slate-400 text-rose-600 focus:ring-rose-500 cursor-pointer"
                        />
                      </td>
                      <td className="p-3 font-bold text-slate-900 dark:text-white">
                        {row.colaborador}
                      </td>
                      <td className="p-3 text-slate-700 dark:text-slate-300">
                        {row.funcao}
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {row.setor}
                        </span>
                      </td>
                      <td className="p-3 text-center font-mono">
                        T{row.turno}
                      </td>
                      <td className="p-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {row.admissao}
                      </td>
                      <td className="p-3 font-mono text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
                        {row.saida}
                      </td>
                      <td className="p-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                        {tenure.formatted}
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300">
                          {row.tipoDesligamento}
                        </span>
                      </td>
                      <td className="p-3 text-slate-600 dark:text-slate-400 text-[11px] max-w-xs">
                        {row.motivoReal}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Floating Batch Action Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-slate-700 flex flex-wrap items-center justify-between gap-4 max-w-2xl w-[92%] animate-in slide-in-from-bottom-5 duration-200">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-lg bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center font-mono font-bold text-xs">
              {selectedIds.length}
            </span>
            <div>
              <div className="text-xs font-black uppercase tracking-wide">
                {selectedIds.length} {selectedIds.length === 1 ? 'Ex-Colaborador Selecionado' : 'Ex-Colaboradores Selecionados'}
              </div>
              {singleSelectedExFunc && (
                <div className="text-[11px] text-slate-400 font-mono">
                  {singleSelectedExFunc.colaborador} • {singleSelectedExFunc.funcao} ({singleSelectedExFunc.setor})
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {singleSelectedExFunc && (
              <button
                type="button"
                onClick={() => handleOpenEdit(singleSelectedExFunc)}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md"
                title="Editar registro de desligamento"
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

      {/* Modal de Confirmação de Exclusão em Lote - Centered */}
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
                  Os registros selecionados serão removidos do histórico.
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

      {/* Modal de Desligamento - Centered */}
      {isModalOpen && (
        <div 
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 animate-in fade-in"
          onClick={() => setIsModalOpen(false)}
        >
          <div 
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 my-auto"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UserMinus className="text-rose-500" size={20} />
              {editingItem ? 'Editar Registro de Desligamento' : 'Novo Registro de Desligamento'}
            </h3>

            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nome do Ex-Colaborador:
                </label>
                <input
                  type="text"
                  required
                  value={formData.colaborador}
                  onChange={e => setFormData({ ...formData, colaborador: e.target.value })}
                  placeholder="Ex: Alexandre Borges Silveira"
                  className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Função:
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.funcao}
                    onChange={e => setFormData({ ...formData, funcao: e.target.value })}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Setor:
                  </label>
                  <select
                    value={formData.setor}
                    onChange={e => setFormData({ ...formData, setor: e.target.value as SetorArmazem })}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="Armazém">Armazém</option>
                    <option value="Rebenefício">Rebenefício</option>
                    <option value="Expedição">Expedição</option>
                    <option value="Recebimento">Recebimento</option>
                    <option value="Manutenção">Manutenção</option>
                    <option value="Embalagem">Embalagem</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Data de Admissão:
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.admissao}
                    onChange={e => setFormData({ ...formData, admissao: e.target.value })}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Data de Saída:
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.saida}
                    onChange={e => setFormData({ ...formData, saida: e.target.value })}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Turno:
                  </label>
                  <select
                    value={formData.turno}
                    onChange={e => setFormData({ ...formData, turno: e.target.value as Turno })}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="1">Turno 1</option>
                    <option value="2">Turno 2</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tipo de Desligamento:
                  </label>
                  <select
                    value={formData.tipoDesligamento}
                    onChange={e => setFormData({ ...formData, tipoDesligamento: e.target.value as any })}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="Demitido">Demitido</option>
                    <option value="Pedido de Demissão">Pedido de Demissão</option>
                    <option value="Acordo">Acordo</option>
                    <option value="Término de Contrato">Término de Contrato</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Motivo Real / Observações do RH:
                </label>
                <textarea
                  rows={3}
                  value={formData.motivoReal}
                  onChange={e => setFormData({ ...formData, motivoReal: e.target.value })}
                  placeholder="Ex: Problemas de adaptação ao ritmo de trabalho, pontualidade, etc."
                  className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold"
                >
                  Salvar Registro
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

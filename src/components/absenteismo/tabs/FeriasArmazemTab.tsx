import React, { useState, useMemo } from 'react';
import {
  Calendar,
  Clock,
  UserCheck,
  AlertTriangle,
  Plus,
  CheckCircle2,
  CalendarCheck,
  Building2,
  FileText,
  HelpCircle,
  Edit2,
  Trash2
} from 'lucide-react';
import { FeriasRecord, SetorArmazem } from '../types';

interface FeriasArmazemTabProps {
  ferias: FeriasRecord[];
  onSaveFerias: (record: FeriasRecord) => void;
  onDeleteFerias: (id: string) => void;
  onBatchDeleteFerias?: (ids: string[]) => void;
}

// Helper to calculate exact time with company (years, months, days)
function calculateTenure(admissaoStr: string) {
  const admissao = new Date(admissaoStr);
  const now = new Date();
  let years = now.getFullYear() - admissao.getFullYear();
  let months = now.getMonth() - admissao.getMonth();
  let days = now.getDate() - admissao.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonth = new Date(now.getFullYear(), now.getMonth(), 0);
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

export const FeriasArmazemTab: React.FC<FeriasArmazemTabProps> = ({
  ferias,
  onSaveFerias,
  onDeleteFerias,
  onBatchDeleteFerias
}) => {
  const [selectedSetor, setSelectedSetor] = useState<string>('TODOS');
  const [editingItem, setEditingItem] = useState<FeriasRecord | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Selection state for batch actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBatchDeleteModalOpen, setIsBatchDeleteModalOpen] = useState(false);

  // Form State
  const [formData, setFormData] = useState<Partial<FeriasRecord>>({
    colaborador: '',
    setor: 'Armazém',
    admissao: '',
    mesProgramado: 'Fevereiro',
    inicioFerias: '',
    diasGozados: 20,
    abonoPecuniario: true,
    status: 'Programado',
    aprovadoAviso: true
  });

  const filtered = useMemo(() => {
    return ferias.filter(f => {
      if (selectedSetor !== 'TODOS' && f.setor !== selectedSetor) return false;
      return true;
    });
  }, [ferias, selectedSetor]);

  const pendentesCount = ferias.filter(f => f.status === 'A Definir' || !f.inicioFerias).length;

  const isAllSelected = filtered.length > 0 && filtered.every(f => selectedIds.includes(f.id));
  const isSomeSelected = filtered.some(f => selectedIds.includes(f.id)) && !isAllSelected;

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map(f => f.id));
    }
  };

  const handleToggleSelectRow = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const singleSelectedFerias = useMemo(() => {
    if (selectedIds.length === 1) {
      return ferias.find(f => f.id === selectedIds[0]);
    }
    return null;
  }, [selectedIds, ferias]);

  const handleConfirmBatchDelete = () => {
    if (onBatchDeleteFerias) {
      onBatchDeleteFerias(selectedIds);
    } else {
      selectedIds.forEach(id => onDeleteFerias(id));
    }
    setSelectedIds([]);
    setIsBatchDeleteModalOpen(false);
  };

  const handleOpenEdit = (item: FeriasRecord) => {
    setEditingItem(item);
    setFormData({ ...item });
    setIsModalOpen(true);
  };

  const handleOpenNew = () => {
    setEditingItem(null);
    setFormData({
      colaborador: '',
      setor: 'Armazém',
      admissao: new Date().toISOString().split('T')[0],
      mesProgramado: 'Março',
      inicioFerias: '',
      diasGozados: 20,
      abonoPecuniario: true,
      status: 'Programado',
      aprovadoAviso: true
    });
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.colaborador || !formData.admissao) return;

    let ret20 = undefined;
    let ret30 = undefined;
    if (formData.inicioFerias) {
      const dt = new Date(formData.inicioFerias);
      const d20 = new Date(dt);
      d20.setDate(d20.getDate() + 20);
      ret20 = d20.toISOString().split('T')[0];

      const d30 = new Date(dt);
      d30.setDate(d30.getDate() + 30);
      ret30 = d30.toISOString().split('T')[0];
    }

    const newRecord: FeriasRecord = {
      id: editingItem?.id || `FER-${Date.now().toString().slice(-4)}`,
      colaborador: formData.colaborador || '',
      setor: (formData.setor as SetorArmazem) || 'Armazém',
      admissao: formData.admissao || '',
      mesProgramado: formData.mesProgramado || 'A DEFINIR',
      inicioFerias: formData.inicioFerias || undefined,
      retorno20Dias: ret20,
      retorno30Dias: ret30,
      diasGozados: formData.diasGozados || 20,
      abonoPecuniario: !!formData.abonoPecuniario,
      status: formData.status || 'Programado',
      aprovadoAviso: !!formData.aprovadoAviso
    };

    onSaveFerias(newRecord);
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded text-xs font-mono font-black bg-amber-500 text-slate-950 shadow-xs">
              CONTROLE DE FÉRIAS ARMAZÉM
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Planejamento Anual & Legislação Trabalhista (20+10 dias)
            </span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <CalendarCheck className="text-amber-500" size={20} />
            Programação de Férias, Tempo de Empresa & Experiência
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Relação dos colaboradores do Armazém com cálculo automático do tempo de casa (DATEDIF), prazos legais de retorno (20 ou 30 dias) e controle de vencimento de contratos de experiência.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleOpenNew}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors flex items-center gap-1.5 shadow-sm"
          >
            <Plus size={16} />
            Agendar Férias
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Total Colaboradores Armazém
          </span>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 font-mono">
            {ferias.length}
          </p>
          <div className="flex items-center gap-1 text-[11px] text-emerald-600 font-semibold mt-1">
            <UserCheck size={13} />
            <span>Quadro ativo monitorado</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Férias Programadas / Em Curso
          </span>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 font-mono">
            {ferias.filter(f => f.status === 'Programado' || f.status === 'Em Andamento').length}
          </p>
          <div className="flex items-center gap-1 text-[11px] text-blue-600 font-semibold mt-1">
            <Calendar size={13} />
            <span>Cronograma 2026</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-amber-300 dark:border-amber-700/60 shadow-2xs bg-amber-500/5">
          <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
            Pendentes de Definição
          </span>
          <p className="text-2xl font-black text-amber-700 dark:text-amber-400 mt-1 font-mono">
            {pendentesCount}
          </p>
          <div className="flex items-center gap-1 text-[11px] text-amber-600 font-semibold mt-1">
            <AlertTriangle size={13} />
            <span>Destacados em amarelo na planilha</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Abono Pecuniário (20 + 10 Dias)
          </span>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 font-mono">
            {ferias.filter(f => f.abonoPecuniario).length}
          </p>
          <div className="flex items-center gap-1 text-[11px] text-purple-600 font-semibold mt-1">
            <Clock size={13} />
            <span>Venda legal de 1/3 das férias</span>
          </div>
        </div>
      </div>

      {/* Notice Card: Vencimento de Experiência */}
      <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/30 flex items-start gap-3">
        <Clock size={18} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
          <p className="font-bold">
            Instrução Operacional de RH — Vencimento de Experiência:
          </p>
          <p className="mt-1 text-slate-600 dark:text-slate-300">
            Avisar o Departamento de Recursos Humanos com <strong>no mínimo 7 dias de antecedência</strong> ao término do 1º (45 dias) ou 2º período de experiência (90 dias) caso o colaborador não seja aprovado para efetivação no armazém.
          </p>
        </div>
      </div>

      {/* Main Vacation Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/30">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 size={16} className="text-amber-500" />
              <span>Controle Anual de Férias — Armazém</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cálculo de tempo de casa e datas de retorno estimadas
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <select
              value={selectedSetor}
              onChange={e => setSelectedSetor(e.target.value)}
              className="p-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <option value="TODOS">Todos os Setores</option>
              <option value="Armazém">Armazém</option>
              <option value="Rebenefício">Rebenefício</option>
              <option value="Expedição">Expedição</option>
              <option value="Recebimento">Recebimento</option>
              <option value="Manutenção">Manutenção</option>
              <option value="Embalagem">Embalagem</option>
            </select>

            <button
              type="button"
              onClick={handleOpenNew}
              className="px-3.5 py-1.5 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
            >
              <Plus size={14} />
              <span>Programar Férias</span>
            </button>
          </div>
        </div>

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
                    disabled={filtered.length === 0}
                    className="w-4 h-4 rounded border-slate-400 text-amber-500 focus:ring-amber-400 cursor-pointer"
                    title="Selecionar Todos"
                  />
                </th>
                <th className="p-3">Colaborador</th>
                <th className="p-3">Setor</th>
                <th className="p-3">Admissão</th>
                <th className="p-3">Tempo de Casa (DATEDIF)</th>
                <th className="p-3">Mês Programado</th>
                <th className="p-3">Início das Férias</th>
                <th className="p-3">Retorno (20 Dias)</th>
                <th className="p-3">Retorno (30 Dias)</th>
                <th className="p-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-medium">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-500">
                    Nenhum colaborador encontrado com os filtros aplicados.
                  </td>
                </tr>
              ) : (
                filtered.map(row => {
                  const tenure = calculateTenure(row.admissao);
                  const isPending = row.status === 'A Definir' || !row.inicioFerias;
                  const isSelected = selectedIds.includes(row.id);

                  return (
                    <tr
                      key={row.id}
                      onClick={() => handleToggleSelectRow(row.id)}
                      className={`cursor-pointer transition-colors select-none ${
                        isSelected 
                          ? 'bg-amber-500/10 dark:bg-amber-950/30' 
                          : isPending
                          ? 'bg-amber-100/60 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/60'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="p-3 text-center" onClick={e => e.stopPropagation()}>
                        <input 
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectRow(row.id)}
                          className="w-4 h-4 rounded border-slate-400 text-amber-500 focus:ring-amber-400 cursor-pointer"
                        />
                      </td>
                      <td className="p-3 font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        {isPending && <AlertTriangle size={14} className="text-amber-600 shrink-0" />}
                        <span>{row.colaborador}</span>
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
                          {row.setor}
                        </span>
                      </td>
                      <td className="p-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {row.admissao}
                      </td>
                      <td className="p-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                        {tenure.formatted}
                      </td>
                      <td className="p-3 font-semibold">
                        {row.mesProgramado === 'A DEFINIR' ? (
                          <span className="text-amber-700 dark:text-amber-400 font-bold">
                            A DEFINIR
                          </span>
                        ) : (
                          row.mesProgramado
                        )}
                      </td>
                      <td className="p-3 font-mono text-slate-900 dark:text-white">
                        {row.inicioFerias || <span className="text-slate-400 italic">Pendente</span>}
                      </td>
                      <td className="p-3 font-mono text-blue-600 dark:text-blue-400 font-semibold">
                        {row.retorno20Dias || '-'}
                      </td>
                      <td className="p-3 font-mono text-purple-600 dark:text-purple-400 font-semibold">
                        {row.retorno30Dias || '-'}
                      </td>
                      <td className="p-3 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-block ${
                            row.status === 'Concluído'
                              ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                              : row.status === 'Em Andamento'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : row.status === 'A Definir'
                              ? 'bg-amber-200 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200'
                              : 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                          }`}
                        >
                          {row.status}
                        </span>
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
            <span className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center font-mono font-bold text-xs">
              {selectedIds.length}
            </span>
            <div>
              <div className="text-xs font-black uppercase tracking-wide">
                {selectedIds.length} {selectedIds.length === 1 ? 'Colaborador Selecionado' : 'Colaboradores Selecionados'}
              </div>
              {singleSelectedFerias && (
                <div className="text-[11px] text-slate-400 font-mono">
                  {singleSelectedFerias.colaborador} • {singleSelectedFerias.setor} ({singleSelectedFerias.mesProgramado})
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {singleSelectedFerias && (
              <button
                type="button"
                onClick={() => handleOpenEdit(singleSelectedFerias)}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md"
                title="Editar programação de férias"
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
                  A programação de férias dos colaboradores selecionados será removida.
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              Tem certeza que deseja excluir as férias de <strong>{selectedIds.length}</strong> colaboradores?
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

      {/* Modal Agendamento / Edição - Centered */}
      {isModalOpen && (
        <div 
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 animate-in fade-in"
          onClick={() => setIsModalOpen(false)}
        >
          <div 
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl space-y-4 my-auto"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CalendarCheck className="text-amber-500" size={20} />
              {editingItem ? 'Editar Programação de Férias' : 'Agendar Novas Férias no Armazém'}
            </h3>

            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nome do Colaborador:
                </label>
                <input
                  type="text"
                  required
                  value={formData.colaborador}
                  onChange={e => setFormData({ ...formData, colaborador: e.target.value })}
                  placeholder="Nome do colaborador..."
                  className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Setor do Armazém:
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
                  >
                  </input>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Mês Programado:
                  </label>
                  <input
                    type="text"
                    value={formData.mesProgramado}
                    onChange={e => setFormData({ ...formData, mesProgramado: e.target.value })}
                    placeholder="Ex: Março ou A DEFINIR"
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Início das Férias (Opcional):
                  </label>
                  <input
                    type="date"
                    value={formData.inicioFerias || ''}
                    onChange={e => setFormData({ ...formData, inicioFerias: e.target.value })}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Status:
                  </label>
                  <select
                    value={formData.status}
                    onChange={e => setFormData({ ...formData, status: e.target.value as any })}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="Programado">Programado</option>
                    <option value="Em Andamento">Em Andamento</option>
                    <option value="Concluído">Concluído</option>
                    <option value="A Definir">A Definir</option>
                  </select>
                </div>

                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="abono"
                    checked={formData.abonoPecuniario}
                    onChange={e => setFormData({ ...formData, abonoPecuniario: e.target.checked })}
                    className="rounded text-amber-500 focus:ring-amber-500"
                  />
                  <label htmlFor="abono" className="font-semibold text-slate-700 dark:text-slate-300">
                    Abono Pecuniário (20 dias)
                  </label>
                </div>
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
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold"
                >
                  Salvar Programação
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

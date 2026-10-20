import React, { useState, useEffect, useMemo } from 'react';
import { OvertimeRecord, Collaborator, isRhUser } from '../types';
import { calculateMinutes, formatMinutesToHHMM } from '../mockData';
import { Clock, X, Trash2, CheckCircle2, ShieldCheck, AlertCircle, Users } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';

interface SingleRecordData {
  data: string;
  colaborador: string;
  horaInicio: string;
  horaFim: string;
  totalHeMinutos: number;
  totalHeFormatado: string;
  assinatura: string;
  justificativa: string;
  validadoRh: boolean;
}

interface HeLancamentoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (recordData: SingleRecordData | SingleRecordData[]) => void | Promise<void>;
  editingRecord?: OvertimeRecord | null;
  collaborators: Collaborator[];
  existingRecords: OvertimeRecord[];
  onDeleteRecord?: (id: string) => void;
}

const COMMON_JUSTIFICATIONS = [
  'Recebimento de Café',
  'Embarque',
  'Feriado X2',
  'Carga e Descarga de Carreta',
  'Pico de Rebenefício',
  'Inventário / Fechamento Mensal',
  'Manutenção Preventiva de Emergência',
  'Operação Especial de Café Especial / Micro-lote'
];

interface BatchRowItem {
  id: string;
  colaborador: string;
  horaInicio: string;
  horaFim: string;
  justificativa: string;
}

export const HeLancamentoModal: React.FC<HeLancamentoModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingRecord,
  collaborators,
  existingRecords,
  onDeleteRecord,
}) => {
  const { user } = useAuth();
  const canValidateRh = useMemo(() => isRhUser(user), [user]);

  // Modo: 'single' (individual) ou 'batch' (em lote / múltiplos colaboradores)
  const [entryMode, setEntryMode] = useState<'single' | 'batch'>('single');
  const [commonDate, setCommonDate] = useState(new Date().toISOString().split('T')[0]);

  // Estado para lançamento individual
  const [formData, setFormData] = useState({
    data: new Date().toISOString().split('T')[0],
    colaborador: '',
    horaInicio: '17:00',
    horaFim: '19:30',
    justificativa: '',
    assinatura: '',
    validadoRh: false,
  });

  // Estado para lançamento em lote (múltiplas linhas na mesma data)
  const [batchRows, setBatchRows] = useState<BatchRowItem[]>([
    { id: 'row-1', colaborador: '', horaInicio: '17:00', horaFim: '19:30', justificativa: '' },
    { id: 'row-2', colaborador: '', horaInicio: '17:00', horaFim: '19:30', justificativa: '' }
  ]);

  // Atualizar o formulário ao abrir ou alterar editingRecord
  useEffect(() => {
    if (editingRecord) {
      setEntryMode('single');
      setFormData({
        data: editingRecord.data,
        colaborador: editingRecord.colaborador,
        horaInicio: editingRecord.horaInicio,
        horaFim: editingRecord.horaFim,
        justificativa: editingRecord.justificativa,
        assinatura: editingRecord.assinatura || editingRecord.colaborador,
        validadoRh: editingRecord.validadoRh,
      });
    } else {
      setFormData({
        data: new Date().toISOString().split('T')[0],
        colaborador: '',
        horaInicio: '17:00',
        horaFim: '19:30',
        justificativa: '',
        assinatura: '',
        validadoRh: false,
      });
      setCommonDate(new Date().toISOString().split('T')[0]);
      setBatchRows([
        { id: `row-${Date.now()}-1`, colaborador: '', horaInicio: '17:00', horaFim: '19:30', justificativa: '' },
        { id: `row-${Date.now()}-2`, colaborador: '', horaInicio: '17:00', horaFim: '19:30', justificativa: '' }
      ]);
    }
  }, [editingRecord, isOpen]);

  // Colaboradores disponíveis (somente ativos para novos lançamentos)
  const availableCollaborators = useMemo(() => {
    const actives = collaborators.filter(c => (c.status || 'Ativo') === 'Ativo');
    if (editingRecord) {
      const current = collaborators.find(c => c.name === editingRecord.colaborador);
      if (current && !actives.some(c => c.name === current.name)) {
        return [current, ...actives];
      }
    }
    return actives;
  }, [collaborators, editingRecord]);

  // Sugestões Dinâmicas de Motivo
  const dynamicSuggestions = useMemo(() => {
    const set = new Set<string>(COMMON_JUSTIFICATIONS);
    existingRecords.forEach(r => {
      if (r.justificativa && r.justificativa.trim()) {
        set.add(r.justificativa.trim());
      }
    });
    return Array.from(set);
  }, [existingRecords]);

  // Hook seguro: antes de qualquer return condicional
  const currentDurationMin = useMemo(() => {
    return calculateMinutes(formData.horaInicio, formData.horaFim);
  }, [formData.horaInicio, formData.horaFim]);

  const currentDurationFormatted = useMemo(() => {
    return formatMinutesToHHMM(currentDurationMin);
  }, [currentDurationMin]);

  if (!isOpen) return null;

  const handleAddBatchRow = () => {
    const defaultJustif = batchRows[0]?.justificativa || '';
    const defaultIni = batchRows[0]?.horaInicio || '17:00';
    const defaultFim = batchRows[0]?.horaFim || '19:30';
    setBatchRows(prev => [
      ...prev,
      {
        id: `row-${Date.now()}-${prev.length + 1}`,
        colaborador: '',
        horaInicio: defaultIni,
        horaFim: defaultFim,
        justificativa: defaultJustif
      }
    ]);
  };

  const handleRemoveBatchRow = (id: string) => {
    if (batchRows.length <= 1) return;
    setBatchRows(prev => prev.filter(r => r.id !== id));
  };

  const handleUpdateBatchRow = (id: string, updates: Partial<BatchRowItem>) => {
    setBatchRows(prev => prev.map(r => r.id === id ? { ...r, ...updates } : r));
  };

  const handleApplyJustificationToAll = (justif: string) => {
    setBatchRows(prev => prev.map(r => ({ ...r, justificativa: justif })));
  };

  const handleApplyHoursToAll = (ini: string, fim: string) => {
    setBatchRows(prev => prev.map(r => ({ ...r, horaInicio: ini, horaFim: fim })));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (entryMode === 'single' || editingRecord) {
      if (!formData.colaborador.trim()) {
        alert('Por favor, selecione um colaborador da lista oficial.');
        return;
      }

      if (editingRecord) {
        const confirmar = window.confirm(`Deseja salvar as alterações no lançamento de ${formData.colaborador}?`);
        if (!confirmar) return;
      }

      onSave({
        data: formData.data,
        colaborador: formData.colaborador,
        horaInicio: formData.horaInicio,
        horaFim: formData.horaFim,
        totalHeMinutos: currentDurationMin,
        totalHeFormatado: currentDurationFormatted,
        assinatura: formData.colaborador,
        justificativa: formData.justificativa,
        validadoRh: formData.validadoRh,
      });
      onClose();
    } else {
      // Validação do lote
      const validRows = batchRows.filter(r => r.colaborador.trim().length > 0);
      if (validRows.length === 0) {
        alert('Por favor, preencha o colaborador em pelo menos uma linha.');
        return;
      }

      const recordsToSave: SingleRecordData[] = validRows.map(row => {
        const durMin = calculateMinutes(row.horaInicio, row.horaFim);
        return {
          data: commonDate,
          colaborador: row.colaborador,
          horaInicio: row.horaInicio,
          horaFim: row.horaFim,
          totalHeMinutos: durMin,
          totalHeFormatado: formatMinutesToHHMM(durMin),
          assinatura: row.colaborador,
          justificativa: row.justificativa.trim() || 'Hora Extra Operacional',
          validadoRh: false,
        };
      });

      onSave(recordsToSave);
      onClose();
    }
  };

  return (
    <div 
      className="fixed inset-0 z-[150] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div 
        className={`relative w-full ${entryMode === 'batch' ? 'max-w-3xl' : 'max-w-lg'} bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-6 my-auto max-h-[92vh] overflow-y-auto animate-scale-up text-slate-900 dark:text-white transition-all duration-200`}
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <Clock size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingRecord ? 'Editar Lançamento de Hora Extra' : 'Novo Lançamento de Hora Extra'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Preencha os dados e a justificativa operacional do apontamento.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            title="Fechar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Mode Selector (Apenas em Novo Lançamento) - Mesmo peso, tamanho e estrutura simétrica */}
        {!editingRecord && (
          <div className="grid grid-cols-2 gap-2 mt-4 p-1.5 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
            <button
              type="button"
              onClick={() => setEntryMode('single')}
              className={`h-11 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 border ${
                entryMode === 'single'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800/80 shadow-xs ring-1 ring-indigo-500/20'
                  : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
              }`}
            >
              <Clock size={15} />
              <span>Lançamento Individual</span>
            </button>
            <button
              type="button"
              onClick={() => setEntryMode('batch')}
              className={`h-11 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 border ${
                entryMode === 'batch'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800/80 shadow-xs ring-1 ring-indigo-500/20'
                  : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
              }`}
            >
              <Users size={15} />
              <span>Vários Colaboradores</span>
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-md bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300">
                {batchRows.length}
              </span>
            </button>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-4 mt-4 text-xs">
          {entryMode === 'single' || editingRecord ? (
            /* Modo Individual */
            <>
              {/* Data da Hora Extra e Colaborador */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Data da Hora Extra *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.data}
                    onChange={(e) => setFormData(prev => ({ ...prev, data: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-indigo-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Colaborador *
                  </label>
                  <select
                    required
                    value={formData.colaborador}
                    onChange={(e) => setFormData(prev => ({ ...prev, colaborador: e.target.value, assinatura: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-indigo-600 cursor-pointer"
                  >
                    <option value="" disabled>Selecione o colaborador...</option>
                    {availableCollaborators.map(c => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Horários Início e Fim */}
              <div className="grid grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Hora Início (HH:mm) *
                  </label>
                  <input
                    type="time"
                    required
                    value={formData.horaInicio}
                    onChange={(e) => setFormData(prev => ({ ...prev, horaInicio: e.target.value }))}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-indigo-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Hora Fim (HH:mm) *
                  </label>
                  <input
                    type="time"
                    required
                    value={formData.horaFim}
                    onChange={(e) => setFormData(prev => ({ ...prev, horaFim: e.target.value }))}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-indigo-600"
                  />
                </div>

                <div className="col-span-2 flex items-center justify-between pt-1.5 border-t border-slate-200 dark:border-slate-700/60 text-slate-600 dark:text-slate-400">
                  <span className="font-semibold">Duração calculada:</span>
                  <span className="font-mono font-black text-indigo-600 dark:text-indigo-400 text-sm">
                    {currentDurationFormatted}
                  </span>
                </div>
              </div>

              {/* Justificativa / Motivo Operacional com Sugestões Dinâmicas */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-700 dark:text-slate-300">
                    Motivo / Justificativa *
                  </label>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                    Sugestões dinâmicas
                  </span>
                </div>
                <input
                  type="text"
                  required
                  placeholder="Digite o motivo ou clique em uma sugestão abaixo..."
                  value={formData.justificativa}
                  onChange={(e) => setFormData(prev => ({ ...prev, justificativa: e.target.value }))}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-indigo-600"
                />

                {/* Sugestões Dinâmicas */}
                {dynamicSuggestions.length > 0 && (
                  <div className="mt-2">
                    <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                      Sugestões rápidas (clique para aplicar):
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-1.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                      {dynamicSuggestions.map(sug => (
                        <button
                          key={sug}
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, justificativa: sug }))}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer border ${
                            formData.justificativa === sug
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs font-bold'
                              : 'bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {sug}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Status de Validação do RH (Exibido no modo de edição com controle formal) */}
              {editingRecord && (
                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="block font-bold text-slate-800 dark:text-slate-200 text-xs">
                        Validação pelo RH
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formData.validadoRh 
                          ? 'Registro validado e homologado pelo RH.' 
                          : 'Registro pendente de homologação do RH.'}
                      </span>
                    </div>

                    {canValidateRh ? (
                      <label className="relative inline-flex items-center cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={formData.validadoRh}
                          onChange={(e) => {
                            const next = e.target.checked;
                            if (!next) {
                              if (window.confirm('Deseja realmente desmarcar a validação deste registro e torná-lo pendente novamente?')) {
                                setFormData(prev => ({ ...prev, validadoRh: false }));
                              }
                            } else {
                              setFormData(prev => ({ ...prev, validadoRh: true }));
                            }
                          }}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-slate-300 peer-focus:outline-hidden rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-slate-600 peer-checked:bg-emerald-600"></div>
                        <span className="ml-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                          {formData.validadoRh ? 'Homologado' : 'Pendente'}
                        </span>
                      </label>
                    ) : (
                      <span className={`px-2.5 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1 ${
                        formData.validadoRh 
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' 
                          : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}>
                        {formData.validadoRh ? <ShieldCheck size={13} /> : <AlertCircle size={13} />}
                        <span>{formData.validadoRh ? 'Validado RH' : 'Pendente RH'}</span>
                      </span>
                    )}
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Modo em Lote (Múltiplos Colaboradores na Mesma Data) */
            <div className="space-y-4">
              {/* Data Comum do Lote e Ações em Massa */}
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Data Comum do Lote *
                    </label>
                    <input
                      type="date"
                      required
                      value={commonDate}
                      onChange={(e) => setCommonDate(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-bold focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Aplicar Horário a Todos
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="time"
                        defaultValue="17:00"
                        id="batch-quick-ini"
                        className="w-1/2 px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono text-xs"
                      />
                      <span className="text-slate-400">até</span>
                      <input
                        type="time"
                        defaultValue="19:30"
                        id="batch-quick-fim"
                        className="w-1/2 px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const ini = (document.getElementById('batch-quick-ini') as HTMLInputElement)?.value || '17:00';
                          const fim = (document.getElementById('batch-quick-fim') as HTMLInputElement)?.value || '19:30';
                          handleApplyHoursToAll(ini, fim);
                        }}
                        className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap shadow-xs"
                        title="Aplicar horário para todas as linhas"
                      >
                        Aplicar
                      </button>
                    </div>
                  </div>
                </div>

                {/* Sugestão Rápida de Motivo para Todo o Lote */}
                <div>
                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center justify-between">
                    <span>Aplicar Motivo Comum a Todos:</span>
                    <span className="text-[10px] text-slate-400">Clique para preencher todas as linhas</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto p-1.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700">
                    {dynamicSuggestions.slice(0, 6).map(sug => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => handleApplyJustificationToAll(sug)}
                        className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-600 dark:hover:text-indigo-400 text-slate-700 dark:text-slate-300 text-[10px] font-medium transition cursor-pointer border border-slate-200 dark:border-slate-700"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Tabela de Linhas de Colaboradores */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    Colaboradores do Lote ({batchRows.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleAddBatchRow}
                    className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 shadow-xs cursor-pointer transition"
                  >
                    <span>+ Adicionar Linha</span>
                  </button>
                </div>

                <div className="max-h-[300px] overflow-y-auto space-y-2.5 pr-1 border border-slate-200 dark:border-slate-700 rounded-xl p-2 bg-slate-50/50 dark:bg-slate-950/40">
                  {batchRows.map((row, idx) => {
                    const durMin = calculateMinutes(row.horaInicio, row.horaFim);
                    const durFmt = formatMinutesToHHMM(durMin);
                    return (
                      <div 
                        key={row.id} 
                        className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-black text-slate-400">#{idx + 1}</span>
                          <div className="flex-1">
                            <select
                              required
                              value={row.colaborador}
                              onChange={(e) => handleUpdateBatchRow(row.id, { colaborador: e.target.value })}
                              className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium text-xs focus:ring-2 focus:ring-indigo-600 cursor-pointer"
                            >
                              <option value="" disabled>Selecione o colaborador...</option>
                              {availableCollaborators.map(c => (
                                <option key={c.id} value={c.name}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          {batchRows.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveBatchRow(row.id)}
                              className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition cursor-pointer"
                              title="Remover colaborador do lote"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <div className="sm:col-span-5 flex items-center gap-1.5">
                            <input
                              type="time"
                              required
                              value={row.horaInicio}
                              onChange={(e) => handleUpdateBatchRow(row.id, { horaInicio: e.target.value })}
                              className="w-1/2 px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-xs font-mono font-bold"
                            />
                            <span className="text-slate-400 text-[10px]">às</span>
                            <input
                              type="time"
                              required
                              value={row.horaFim}
                              onChange={(e) => handleUpdateBatchRow(row.id, { horaFim: e.target.value })}
                              className="w-1/2 px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-xs font-mono font-bold"
                            />
                          </div>

                          <div className="sm:col-span-2 text-center">
                            <span className="text-[11px] font-mono font-black text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-1 rounded-md inline-block">
                              {durFmt}
                            </span>
                          </div>

                          <div className="sm:col-span-5">
                            <input
                              type="text"
                              placeholder="Motivo / Justificativa..."
                              value={row.justificativa}
                              onChange={(e) => handleUpdateBatchRow(row.id, { justificativa: e.target.value })}
                              className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Botões do Rodapé */}
          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
            {editingRecord && onDeleteRecord && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Tem certeza que deseja excluir o lançamento de hora extra de ${editingRecord.colaborador} em ${editingRecord.data}?`)) {
                    onDeleteRecord(editingRecord.id);
                    onClose();
                  }
                }}
                className="mr-auto px-3.5 py-2 text-rose-600 hover:text-white hover:bg-rose-600 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border border-rose-200 dark:border-rose-900/50"
                title="Excluir este lançamento"
              >
                <Trash2 size={14} />
                <span>Excluir Lançamento</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl font-bold cursor-pointer transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-xl font-bold shadow-md shadow-indigo-600/20 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <CheckCircle2 size={14} />
              <span>
                {editingRecord
                  ? 'Salvar Alterações'
                  : entryMode === 'batch'
                  ? `Registrar Lote (${batchRows.filter(r => r.colaborador.trim().length > 0).length} Colaboradores)`
                  : 'Registrar Hora Extra'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

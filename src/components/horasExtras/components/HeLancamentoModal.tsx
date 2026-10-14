import React, { useState, useEffect, useMemo } from 'react';
import { OvertimeRecord, Collaborator } from '../types';
import { calculateMinutes, formatMinutesToHHMM } from '../mockData';
import { Clock, X, Trash2, Sparkles, CheckCircle2 } from 'lucide-react';

interface HeLancamentoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (recordData: {
    data: string;
    colaborador: string;
    horaInicio: string;
    horaFim: string;
    totalHeMinutos: number;
    totalHeFormatado: string;
    assinatura: string;
    justificativa: string;
    validadoRh: boolean;
  }) => void | Promise<void>;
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

export const HeLancamentoModal: React.FC<HeLancamentoModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingRecord,
  collaborators,
  existingRecords,
  onDeleteRecord,
}) => {
  const [formData, setFormData] = useState({
    data: new Date().toISOString().split('T')[0],
    colaborador: '',
    horaInicio: '17:00',
    horaFim: '19:30',
    justificativa: '',
    assinatura: '',
    validadoRh: false,
  });

  // Atualizar o formulário ao abrir ou alterar editingRecord
  useEffect(() => {
    if (editingRecord) {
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

  if (!isOpen) return null;

  const currentDurationMin = calculateMinutes(formData.horaInicio, formData.horaFim);
  const currentDurationFormatted = formatMinutesToHHMM(currentDurationMin);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.colaborador.trim()) {
      alert('Por favor, selecione um colaborador da lista oficial.');
      return;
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
      validadoRh: editingRecord ? editingRecord.validadoRh : false,
    });
    onClose();
  };

  return (
    <div 
      className="fixed inset-0 z-[150] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div 
        className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-6 my-auto max-h-[90vh] overflow-y-auto animate-scale-up text-slate-900 dark:text-white"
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-4 mt-4 text-xs">
          {/* Data da Hora Extra & Colaborador */}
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
              <span className="text-[10px] text-slate-400 dark:text-slate-500 flex items-center gap-1 font-medium">
                <Sparkles size={11} className="text-amber-500" />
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
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-xl font-bold shadow-md shadow-indigo-600/20 transition-colors cursor-pointer"
            >
              {editingRecord ? 'Salvar Alterações' : 'Registrar Hora Extra'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

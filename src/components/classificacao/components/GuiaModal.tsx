import React, { useState, useEffect } from 'react';
import { GuiaRebeneficio, GuiaStatus } from '../types';
import { getHojeStr } from '../calculations';
import { X, Save, CheckCircle2, Clock, PlayCircle } from 'lucide-react';

interface GuiaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (guia: Omit<GuiaRebeneficio, 'id'> | GuiaRebeneficio) => void;
  editingGuia?: GuiaRebeneficio | null;
}

export const GuiaModal: React.FC<GuiaModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingGuia
}) => {
  const [formData, setFormData] = useState<Omit<GuiaRebeneficio, 'id'>>({
    depositante: '',
    numeroGuia: '',
    certificado: '',
    quantidadeSacas: 0,
    dataEnvio: getHojeStr(),
    dataInicioProcessamento: '',
    previsaoTermino: '',
    status: 'Pendente',
    producaoDia: 0,
    dataProducao: '',
    observacoes: ''
  });

  useEffect(() => {
    if (editingGuia) {
      setFormData({
        depositante: editingGuia.depositante || '',
        numeroGuia: editingGuia.numeroGuia || '',
        certificado: editingGuia.certificado || '',
        quantidadeSacas: editingGuia.quantidadeSacas || 0,
        dataEnvio: editingGuia.dataEnvio || getHojeStr(),
        dataInicioProcessamento: editingGuia.dataInicioProcessamento || '',
        previsaoTermino: editingGuia.previsaoTermino || '',
        status: editingGuia.status || 'Pendente',
        producaoDia: editingGuia.producaoDia || 0,
        dataProducao: editingGuia.dataProducao || '',
        observacoes: editingGuia.observacoes || ''
      });
    } else {
      setFormData({
        depositante: '',
        numeroGuia: '',
        certificado: '',
        quantidadeSacas: 0,
        dataEnvio: getHojeStr(),
        dataInicioProcessamento: '',
        previsaoTermino: '',
        status: 'Pendente',
        producaoDia: 0,
        dataProducao: '',
        observacoes: ''
      });
    }
  }, [editingGuia, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.depositante.trim()) {
      alert('Informe o nome do Depositante.');
      return;
    }
    if (!formData.numeroGuia.trim()) {
      alert('Informe o Número da Guia.');
      return;
    }
    if (!formData.quantidadeSacas || formData.quantidadeSacas <= 0) {
      alert('Informe uma quantidade válida de sacas.');
      return;
    }

    if (editingGuia) {
      onSave({
        ...editingGuia,
        ...formData
      });
    } else {
      onSave(formData);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-500"></span>
              {editingGuia ? 'Editar Guia de Rebenefício' : 'Nova Guia de Rebenefício'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Controle de entrada e sequência da fila de maquinação
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Depositante */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Depositante / Cliente *
              </label>
              <input
                type="text"
                required
                value={formData.depositante}
                onChange={e => setFormData({ ...formData, depositante: e.target.value })}
                placeholder="Ex: Fazenda Santa Maria - José Carlos"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none"
              />
            </div>

            {/* Número da Guia */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Número da Guia *
              </label>
              <input
                type="text"
                required
                value={formData.numeroGuia}
                onChange={e => setFormData({ ...formData, numeroGuia: e.target.value })}
                placeholder="Ex: G-10492"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 font-mono focus:ring-2 focus:ring-amber-500 outline-none"
              />
            </div>

            {/* Certificado */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Certificado
              </label>
              <input
                type="text"
                list="modal-certificados-list"
                value={formData.certificado || ''}
                onChange={e => setFormData({ ...formData, certificado: e.target.value })}
                placeholder="Ex: Rainforest, UTZ, Fairtrade, Orgânico..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none"
              />
              <datalist id="modal-certificados-list">
                <option value="Rainforest Alliance" />
                <option value="UTZ Certified" />
                <option value="Fairtrade" />
                <option value="Orgânico Brasil" />
                <option value="Café Practices" />
                <option value="4C Association" />
                <option value="Certifica Minas" />
                <option value="Convencional" />
              </datalist>
            </div>

            {/* Quantidade de Sacas */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Quantidade de Sacas *
              </label>
              <input
                type="number"
                required
                min={1}
                value={formData.quantidadeSacas || ''}
                onChange={e => setFormData({ ...formData, quantidadeSacas: Number(e.target.value) || 0 })}
                placeholder="Ex: 850"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-amber-500 outline-none"
              />
            </div>

            {/* Data de Envio */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Data de Envio *
              </label>
              <input
                type="date"
                required
                value={formData.dataEnvio}
                onChange={e => setFormData({ ...formData, dataEnvio: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none"
              />
            </div>

            {/* Status */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Status Atual *
              </label>
              <select
                value={formData.status}
                onChange={e => setFormData({ ...formData, status: e.target.value as GuiaStatus })}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none font-semibold"
              >
                <option value="Pendente">Pendente (Na Fila)</option>
                <option value="Em execução">Em execução (Maquinação Ativa)</option>
                <option value="Concluído">Concluído (Finalizado)</option>
              </select>
            </div>

            {/* Data Início Processamento */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Data Início Processamento
              </label>
              <input
                type="date"
                value={formData.dataInicioProcessamento || ''}
                onChange={e => setFormData({ ...formData, dataInicioProcessamento: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none"
              />
            </div>

            {/* Previsão de Término */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Previsão de Término
              </label>
              <input
                type="date"
                value={formData.previsaoTermino || ''}
                onChange={e => setFormData({ ...formData, previsaoTermino: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none"
              />
            </div>

            {/* Bloco de Apontamento de Produção Diária (Col. L e M) */}
            <div className="sm:col-span-2 p-3 bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-xl space-y-3">
              <div className="flex items-center gap-2">
                <Clock size={16} className="text-amber-600 dark:text-amber-400" />
                <span className="text-xs font-bold text-amber-900 dark:text-amber-300">
                  Apontamento de Produção do Dia (Para Cálculo da Média Diária)
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Produção do Dia (Sacas maquinadas)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formData.producaoDia || ''}
                    onChange={e => setFormData({ ...formData, producaoDia: Number(e.target.value) || 0 })}
                    placeholder="Ex: 850"
                    className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Data do Apontamento
                  </label>
                  <input
                    type="date"
                    value={formData.dataProducao || ''}
                    onChange={e => setFormData({ ...formData, dataProducao: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Observações */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Observações / Detalhes do Lote
              </label>
              <textarea
                rows={2}
                value={formData.observacoes || ''}
                onChange={e => setFormData({ ...formData, observacoes: e.target.value })}
                placeholder="Padrão de café, tipo de preparo, instruções de expedição..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none resize-none"
              />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-2 transition-all cursor-pointer"
            >
              <Save size={15} />
              <span>Salvar Guia</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

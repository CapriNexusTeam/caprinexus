import React, { useState, useEffect } from 'react';
import { 
  QualilabApontamento, 
  QualilabCategoria, 
  QualilabPrioridade, 
  QualilabStatus,
  QUALILAB_CATEGORIAS_FIXAS 
} from '../qualilabTypes';
import { 
  calcularPrazoPorPrioridade, 
  calcularDiferencaDias, 
  SETORES_PADRAO_INICIAIS 
} from '../qualilabData';
import { getHojeStr } from '../calculations';
import { X, Save, AlertTriangle, Calendar, Clock, User, CheckCircle2 } from 'lucide-react';

interface ApontamentoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Omit<QualilabApontamento, 'id'> | QualilabApontamento) => void;
  editingItem?: QualilabApontamento | null;
  subtiposDisponiveis: string[];
  responsaveisDisponiveis: string[];
}

export const ApontamentoModal: React.FC<ApontamentoModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingItem,
  subtiposDisponiveis,
  responsaveisDisponiveis
}) => {
  const hoje = getHojeStr();

  const [formData, setFormData] = useState<Omit<QualilabApontamento, 'id'>>({
    dataEntrada: hoje,
    setor: SETORES_PADRAO_INICIAIS[0],
    categoria: 'Classificação Física',
    subtipo: subtiposDisponiveis[0] || 'Compra Física',
    loteRef: '',
    fornecedorCliente: '',
    prioridade: 'Média',
    responsavel: responsaveisDisponiveis[0] || 'Marcos Lima',
    prazo: calcularPrazoPorPrioridade(hoje, 'Média'),
    status: 'Não Iniciado',
    dataConclusao: '',
    tempoConclusaoDias: 0,
    naoConforme: false,
    observacao: ''
  });

  useEffect(() => {
    if (editingItem) {
      setFormData({
        dataEntrada: editingItem.dataEntrada || hoje,
        setor: editingItem.setor || SETORES_PADRAO_INICIAIS[0],
        categoria: editingItem.categoria || 'Classificação Física',
        subtipo: editingItem.subtipo || subtiposDisponiveis[0] || 'Compra Física',
        loteRef: editingItem.loteRef || '',
        fornecedorCliente: editingItem.fornecedorCliente || '',
        prioridade: editingItem.prioridade || 'Média',
        responsavel: editingItem.responsavel || responsaveisDisponiveis[0] || 'Marcos Lima',
        prazo: editingItem.prazo || calcularPrazoPorPrioridade(editingItem.dataEntrada || hoje, editingItem.prioridade || 'Média'),
        status: editingItem.status || 'Não Iniciado',
        dataConclusao: editingItem.dataConclusao || '',
        tempoConclusaoDias: editingItem.tempoConclusaoDias || 0,
        naoConforme: !!editingItem.naoConforme,
        observacao: editingItem.observacao || ''
      });
    } else {
      setFormData({
        dataEntrada: hoje,
        setor: SETORES_PADRAO_INICIAIS[0],
        categoria: 'Classificação Física',
        subtipo: subtiposDisponiveis[0] || 'Compra Física',
        loteRef: '',
        fornecedorCliente: '',
        prioridade: 'Média',
        responsavel: responsaveisDisponiveis[0] || 'Marcos Lima',
        prazo: calcularPrazoPorPrioridade(hoje, 'Média'),
        status: 'Não Iniciado',
        dataConclusao: '',
        tempoConclusaoDias: 0,
        naoConforme: false,
        observacao: ''
      });
    }
  }, [editingItem, isOpen]);

  if (!isOpen) return null;

  // Atualizar prazo automaticamente ao mudar prioridade ou data de entrada
  const handlePrioridadeChange = (p: QualilabPrioridade) => {
    const novoPrazo = calcularPrazoPorPrioridade(formData.dataEntrada, p);
    setFormData(prev => ({
      ...prev,
      prioridade: p,
      prazo: novoPrazo
    }));
  };

  const handleDataEntradaChange = (data: string) => {
    const novoPrazo = calcularPrazoPorPrioridade(data, formData.prioridade);
    setFormData(prev => ({
      ...prev,
      dataEntrada: data,
      prazo: novoPrazo
    }));
  };

  const handleStatusChange = (st: QualilabStatus) => {
    let dataConc = formData.dataConclusao;
    let tempoDias = formData.tempoConclusaoDias;

    if (st === 'Concluído') {
      if (!dataConc) dataConc = hoje;
      tempoDias = calcularDiferencaDias(formData.dataEntrada, dataConc);
    } else {
      dataConc = '';
      tempoDias = 0;
    }

    setFormData(prev => ({
      ...prev,
      status: st,
      dataConclusao: dataConc,
      tempoConclusaoDias: tempoDias
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.loteRef.trim()) {
      alert('Informe o Lote/Referência.');
      return;
    }
    if (!formData.fornecedorCliente.trim()) {
      alert('Informe o Fornecedor ou Cliente.');
      return;
    }

    if (editingItem) {
      onSave({
        ...editingItem,
        ...formData
      });
    } else {
      onSave(formData);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
              {editingItem ? 'Editar Apontamento de Tarefa' : 'Novo Apontamento / Amostra'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Controle de atividades operacionais de laboratório e classificação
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
            {/* Data de Entrada */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Data de Entrada *
              </label>
              <input
                type="date"
                required
                value={formData.dataEntrada}
                onChange={e => handleDataEntradaChange(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            {/* Setor */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Setor *
              </label>
              <select
                value={formData.setor}
                onChange={e => setFormData({ ...formData, setor: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-none"
              >
                {SETORES_PADRAO_INICIAIS.map(st => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            {/* Categoria / Etapa (Fixa conforme requisito) */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Categoria / Atividade (Fixa) *
              </label>
              <select
                value={formData.categoria}
                onChange={e => setFormData({ ...formData, categoria: e.target.value as QualilabCategoria })}
                className="w-full px-3 py-2 bg-blue-50/50 dark:bg-blue-950/40 border-2 border-blue-400/40 dark:border-blue-600/40 rounded-lg text-xs font-bold text-blue-900 dark:text-blue-200 focus:ring-2 focus:ring-blue-500 outline-none"
              >
                {QUALILAB_CATEGORIAS_FIXAS.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            {/* Subtipo (Detalhamento dinâmico) */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Subtipo da Atividade *
              </label>
              <select
                value={formData.subtipo}
                onChange={e => setFormData({ ...formData, subtipo: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-none"
              >
                {subtiposDisponiveis.map(sub => (
                  <option key={sub} value={sub}>{sub}</option>
                ))}
              </select>
            </div>

            {/* Lote / Referência */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Lote / Referência da Amostra *
              </label>
              <input
                type="text"
                required
                value={formData.loteRef}
                onChange={e => setFormData({ ...formData, loteRef: e.target.value })}
                placeholder="Ex: LOT-2026-881"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            {/* Fornecedor / Cliente */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Fornecedor / Cliente *
              </label>
              <input
                type="text"
                required
                value={formData.fornecedorCliente}
                onChange={e => setFormData({ ...formData, fornecedorCliente: e.target.value })}
                placeholder="Ex: Fazenda Bela Vista"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            {/* Prioridade & Prazo */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Prioridade (Gera Prazo) *
              </label>
              <select
                value={formData.prioridade}
                onChange={e => handlePrioridadeChange(e.target.value as QualilabPrioridade)}
                className={`w-full px-3 py-2 border rounded-lg text-xs font-bold outline-none ${
                  formData.prioridade === 'Crítica'
                    ? 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300'
                    : formData.prioridade === 'Alta'
                    ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300'
                    : formData.prioridade === 'Média'
                    ? 'bg-blue-50 text-blue-700 border-blue-300 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'bg-slate-50 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <option value="Baixa">Baixa (+3 dias)</option>
                <option value="Média">Média (+2 dias)</option>
                <option value="Alta">Alta (+1 dia)</option>
                <option value="Crítica">Crítica (Hoje)</option>
              </select>
            </div>

            {/* Prazo Calculado */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Prazo Limite Estimado *
              </label>
              <input
                type="date"
                required
                value={formData.prazo}
                onChange={e => setFormData({ ...formData, prazo: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            {/* Responsável */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Responsável / Colaborador *
              </label>
              <select
                value={formData.responsavel}
                onChange={e => setFormData({ ...formData, responsavel: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-none"
              >
                {responsaveisDisponiveis.map(resp => (
                  <option key={resp} value={resp}>{resp}</option>
                ))}
              </select>
            </div>

            {/* Status */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Status *
              </label>
              <select
                value={formData.status}
                onChange={e => handleStatusChange(e.target.value as QualilabStatus)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="Não Iniciado">Não Iniciado</option>
                <option value="Em Andamento">Em Andamento</option>
                <option value="Concluído">Concluído</option>
                <option value="Impedido">Impedido</option>
              </select>
            </div>

            {/* Data de Conclusão (se Concluído) */}
            {formData.status === 'Concluído' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Data de Conclusão
                </label>
                <input
                  type="date"
                  value={formData.dataConclusao || hoje}
                  onChange={e => {
                    const dataC = e.target.value;
                    const diff = calcularDiferencaDias(formData.dataEntrada, dataC);
                    setFormData({ ...formData, dataConclusao: dataC, tempoConclusaoDias: diff });
                  }}
                  className="w-full px-3 py-2 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 rounded-lg text-xs font-mono font-bold text-emerald-800 dark:text-emerald-300 focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
            )}

            {/* Não Conforme (Atenção Operacional) */}
            <div className="flex items-center gap-3 pt-6">
              <label className="relative flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={!!formData.naoConforme}
                  onChange={e => setFormData({ ...formData, naoConforme: e.target.checked })}
                  className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 border-slate-300 dark:border-slate-600 cursor-pointer"
                />
                <span className="text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                  <AlertTriangle size={14} />
                  <span>Não Conforme Registrado</span>
                </span>
              </label>
            </div>

            {/* Observações */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Observações
              </label>
              <textarea
                rows={2}
                value={formData.observacao || ''}
                onChange={e => setFormData({ ...formData, observacao: e.target.value })}
                placeholder="Detalhes adicionais, padrão de bebida, umidade, etc."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-none resize-none"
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
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-2 transition-all cursor-pointer"
            >
              <Save size={15} />
              <span>Salvar Apontamento</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

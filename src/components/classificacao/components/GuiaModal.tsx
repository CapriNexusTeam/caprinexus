import React, { useState, useEffect } from 'react';
import { GuiaRebeneficio, GuiaStatus } from '../types';
import { getHojeStr, somarDias, normalizarDataParaIso, normalizarNomeCliente } from '../calculations';
import { ItemCadastroFila, loadStoredDepositantes, loadStoredAspectos } from '../cadastrosData';
import { X, Save, CheckCircle2, PlayCircle, AlertTriangle, Check } from 'lucide-react';

interface GuiaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (guia: Omit<GuiaRebeneficio, 'id'> | GuiaRebeneficio) => void;
  editingGuia?: GuiaRebeneficio | null;
  producaoMedia?: number;
  depositantesCadastrados?: ItemCadastroFila[];
  aspectosCadastrados?: ItemCadastroFila[];
}

export const GuiaModal: React.FC<GuiaModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingGuia,
  producaoMedia = 800,
  depositantesCadastrados,
  aspectosCadastrados
}) => {
  const [showSaveConfirmDialog, setShowSaveConfirmDialog] = useState(false);

  // Lista de depositantes ativos
  const depositantesAtivos = React.useMemo(() => {
    if (depositantesCadastrados && depositantesCadastrados.length > 0) {
      return depositantesCadastrados.filter(d => d.ativo).map(d => d.nome);
    }
    return loadStoredDepositantes().filter(d => d.ativo).map(d => d.nome);
  }, [depositantesCadastrados]);

  // Lista de aspectos ativos
  const aspectosAtivos = React.useMemo(() => {
    if (aspectosCadastrados && aspectosCadastrados.length > 0) {
      return aspectosCadastrados.filter(a => a.ativo).map(a => a.nome);
    }
    return loadStoredAspectos().filter(a => a.ativo).map(a => a.nome);
  }, [aspectosCadastrados]);

  const [formData, setFormData] = useState<Omit<GuiaRebeneficio, 'id'>>({
    depositante: '',
    numeroGuia: '',
    certificado: '',
    aspecto: '',
    quantidadeSacas: 0,
    dataEnvio: getHojeStr(),
    dataInicioProcessamento: '',
    previsaoTermino: '',
    dataTermino: '',
    concluidaEm: undefined,
    status: 'Pendente',
    observacoes: '',
    necessarioLimparLinha: false,
    tipoLimpezaQualidade: null
  });

  useEffect(() => {
    setShowSaveConfirmDialog(false);
    if (editingGuia) {
      setFormData({
        depositante: editingGuia.depositante || '',
        numeroGuia: editingGuia.numeroGuia || '',
        certificado: editingGuia.certificado || '',
        aspecto: editingGuia.aspecto || '',
        quantidadeSacas: editingGuia.quantidadeSacas || 0,
        dataEnvio: normalizarDataParaIso(editingGuia.dataEnvio, editingGuia.numeroGuia) || editingGuia.dataEnvio || getHojeStr(),
        dataInicioProcessamento: normalizarDataParaIso(editingGuia.dataInicioProcessamento, editingGuia.numeroGuia) || editingGuia.dataInicioProcessamento || '',
        previsaoTermino: normalizarDataParaIso(editingGuia.previsaoTermino, editingGuia.numeroGuia) || editingGuia.previsaoTermino || '',
        dataTermino: normalizarDataParaIso(editingGuia.dataTermino, editingGuia.numeroGuia) || editingGuia.dataTermino || '',
        concluidaEm: editingGuia.concluidaEm,
        status: editingGuia.status || 'Pendente',
        observacoes: editingGuia.observacoes || '',
        necessarioLimparLinha: Boolean(editingGuia.necessarioLimparLinha),
        tipoLimpezaQualidade: editingGuia.tipoLimpezaQualidade || (editingGuia.necessarioLimparLinha ? 'padrao' : null)
      });
    } else {
      setFormData({
        depositante: '',
        numeroGuia: '',
        certificado: '',
        aspecto: '',
        quantidadeSacas: 0,
        dataEnvio: getHojeStr(),
        dataInicioProcessamento: '',
        previsaoTermino: '',
        dataTermino: '',
        concluidaEm: undefined,
        status: 'Pendente',
        observacoes: '',
        necessarioLimparLinha: false,
        tipoLimpezaQualidade: null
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

    const depositantePadrao = normalizarNomeCliente(formData.depositante);
    const dadosAtualizados = {
      ...formData,
      depositante: depositantePadrao
    };

    if (editingGuia) {
      setShowSaveConfirmDialog(true);
      return;
    }

    let updatedConcluidaEm = dadosAtualizados.concluidaEm;
    const finalDataTermino = dadosAtualizados.dataTermino ? (normalizarDataParaIso(dadosAtualizados.dataTermino, dadosAtualizados.numeroGuia) || dadosAtualizados.dataTermino) : '';
    if (dadosAtualizados.status === 'Concluído') {
      if (finalDataTermino) {
        if (updatedConcluidaEm && updatedConcluidaEm.includes('T')) {
          const timePart = updatedConcluidaEm.split('T')[1];
          updatedConcluidaEm = `${finalDataTermino}T${timePart}`;
        } else {
          updatedConcluidaEm = `${finalDataTermino}T12:00:00.000Z`;
        }
      } else {
        if (!updatedConcluidaEm) {
          updatedConcluidaEm = new Date().toISOString();
        }
      }
    } else {
      updatedConcluidaEm = undefined;
    }

    onSave({
      ...dadosAtualizados,
      dataTermino: finalDataTermino,
      concluidaEm: updatedConcluidaEm
    });
    onClose();
  };

  const handleConfirmSaveEditedGuia = () => {
    if (!editingGuia) return;

    const depositantePadrao = normalizarNomeCliente(formData.depositante);
    const dadosAtualizados = {
      ...formData,
      depositante: depositantePadrao
    };

    let finalDataTermino = editingGuia.dataTermino || '';
    let updatedConcluidaEm = editingGuia.concluidaEm;

    if (dadosAtualizados.status === 'Concluído') {
      // Se o usuário digitou/alterou a data de término explicitamente no campo
      if (dadosAtualizados.dataTermino && dadosAtualizados.dataTermino !== editingGuia.dataTermino) {
        finalDataTermino = normalizarDataParaIso(dadosAtualizados.dataTermino, dadosAtualizados.numeroGuia) || dadosAtualizados.dataTermino;
        if (updatedConcluidaEm && updatedConcluidaEm.includes('T')) {
          const timePart = updatedConcluidaEm.split('T')[1];
          updatedConcluidaEm = `${finalDataTermino}T${timePart}`;
        } else {
          updatedConcluidaEm = `${finalDataTermino}T12:00:00.000Z`;
        }
      } else if (editingGuia.status === 'Concluído') {
        // Preserva rigorosamente as datas originais da guia já fechada
        finalDataTermino = editingGuia.dataTermino || (editingGuia.concluidaEm ? editingGuia.concluidaEm.slice(0, 10) : '');
        updatedConcluidaEm = editingGuia.concluidaEm;
      } else {
        // Transição nova para Concluído: define hoje se não houver data
        if (!finalDataTermino) {
          finalDataTermino = dadosAtualizados.dataTermino ? (normalizarDataParaIso(dadosAtualizados.dataTermino, dadosAtualizados.numeroGuia) || dadosAtualizados.dataTermino) : getHojeStr();
        }
        if (!updatedConcluidaEm) {
          updatedConcluidaEm = new Date().toISOString();
        }
      }
    } else {
      finalDataTermino = '';
      updatedConcluidaEm = undefined;
    }

    onSave({
      ...editingGuia,
      ...dadosAtualizados,
      dataTermino: finalDataTermino,
      concluidaEm: updatedConcluidaEm
    });
    setShowSaveConfirmDialog(false);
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
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Depositante / Cliente *
                </label>
                {depositantesAtivos.length > 0 && (
                  <div className="flex items-center gap-1.5 text-[10px] flex-wrap justify-end">
                    <span className="text-slate-400">Opções ativas:</span>
                    {depositantesAtivos.slice(0, 4).map(depNome => (
                      <button
                        key={depNome}
                        type="button"
                        onClick={() => setFormData({ ...formData, depositante: depNome })}
                        className="px-2 py-0.5 rounded bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 font-bold border border-amber-500/30 transition-colors cursor-pointer"
                      >
                        {depNome}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <input
                type="text"
                required
                list="modal-depositantes-list"
                value={formData.depositante}
                onChange={e => {
                  const val = e.target.value.toUpperCase();
                  setFormData({ ...formData, depositante: val });
                }}
                onBlur={() => {
                  if (formData.depositante) {
                    setFormData({ ...formData, depositante: normalizarNomeCliente(formData.depositante) });
                  }
                }}
                placeholder="Selecione da lista ou digite o depositante..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-slate-100 uppercase focus:ring-2 focus:ring-amber-500 outline-none"
              />
              <datalist id="modal-depositantes-list">
                {depositantesAtivos.map(depNome => (
                  <option key={depNome} value={depNome} />
                ))}
              </datalist>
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

            {/* Aspecto do Café (Qualidade e Chão de Fábrica) */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Aspecto do Café (Qualidade)
                </label>
                {aspectosAtivos.length > 0 && (
                  <div className="flex items-center gap-1 text-[10px] flex-wrap justify-end">
                    <span className="text-slate-400">Opções:</span>
                    {aspectosAtivos.slice(0, 3).map(aspNome => (
                      <button
                        key={aspNome}
                        type="button"
                        onClick={() => setFormData({ ...formData, aspecto: aspNome })}
                        className="px-1.5 py-0.2 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-bold border border-emerald-500/30 transition-colors cursor-pointer"
                      >
                        {aspNome}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <input
                type="text"
                list="modal-aspectos-list"
                value={formData.aspecto || ''}
                onChange={e => setFormData({ ...formData, aspecto: e.target.value })}
                placeholder="Selecione ou digite o aspecto..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none"
              />
              <datalist id="modal-aspectos-list">
                {aspectosAtivos.map(aspNome => (
                  <option key={aspNome} value={aspNome} />
                ))}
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
                onChange={e => {
                  const newStatus = e.target.value as GuiaStatus;
                  let updatedDataInicio = formData.dataInicioProcessamento;
                  let updatedPrevisao = formData.previsaoTermino;
                  let updatedDataTermino = formData.dataTermino;

                  if (newStatus === 'Em execução') {
                    if (editingGuia?.status !== 'Em execução' || !updatedDataInicio || editingGuia?.numeroGuia === 'TRC359326') {
                      updatedDataInicio = getHojeStr();
                    }
                    if (formData.quantidadeSacas > 0) {
                      const safeMedia = producaoMedia > 0 ? producaoMedia : 800;
                      const dias = Math.max(1, Math.ceil(formData.quantidadeSacas / safeMedia));
                      updatedPrevisao = somarDias(updatedDataInicio, dias);
                    }
                  }

                  let updatedConcluidaEm = formData.concluidaEm;
                  if (newStatus === 'Concluído') {
                    if (editingGuia?.status === 'Concluído') {
                      updatedDataTermino = formData.dataTermino || editingGuia.dataTermino || (editingGuia.concluidaEm ? editingGuia.concluidaEm.slice(0, 10) : getHojeStr());
                      updatedConcluidaEm = formData.concluidaEm || editingGuia.concluidaEm;
                    } else {
                      if (!updatedDataTermino) {
                        updatedDataTermino = getHojeStr();
                      }
                      if (!updatedConcluidaEm) {
                        updatedConcluidaEm = new Date().toISOString();
                      }
                    }
                  } else {
                    updatedConcluidaEm = undefined;
                  }

                  setFormData({
                    ...formData,
                    status: newStatus,
                    dataInicioProcessamento: updatedDataInicio,
                    previsaoTermino: updatedPrevisao,
                    dataTermino: updatedDataTermino,
                    concluidaEm: updatedConcluidaEm
                  });
                }}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-amber-500 outline-none font-semibold"
              >
                <option value="Pendente">Pendente (Na Fila)</option>
                <option value="Em execução">Em execução (Maquinação Ativa)</option>
                <option value="Pausado">Pausado (Interrompido)</option>
                <option value="Concluído">Concluído (Finalizado)</option>
                <option value="Cancelado">Cancelado</option>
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

            {/* Data Real de Término */}
            <div className={formData.status === 'Concluído' ? 'p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30' : ''}>
              <label className={`block text-xs font-semibold mb-1 ${formData.status === 'Concluído' ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-slate-700 dark:text-slate-300'}`}>
                Data Real de Término {formData.status === 'Concluído' && '(Concluído)'}
              </label>
              <input
                type="date"
                value={formData.dataTermino || ''}
                onChange={e => {
                  const val = e.target.value;
                  let updatedConcl = formData.concluidaEm;
                  if (val) {
                    if (updatedConcl && updatedConcl.includes('T')) {
                      const timePart = updatedConcl.split('T')[1];
                      updatedConcl = `${val}T${timePart}`;
                    } else if (formData.status === 'Concluído') {
                      updatedConcl = `${val}T12:00:00.000Z`;
                    }
                  }
                  setFormData({ ...formData, dataTermino: val, concluidaEm: updatedConcl });
                }}
                className={`w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg text-xs outline-none focus:ring-2 ${
                  formData.status === 'Concluído'
                    ? 'border-emerald-500 text-emerald-800 dark:text-emerald-200 font-bold focus:ring-emerald-500'
                    : 'border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:ring-amber-500'
                }`}
              />
            </div>

            {/* Observações e Flag de Limpeza de Linha (Qualidade) */}
            <div className="sm:col-span-2 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Observações / Detalhes do Lote
                </label>
                <label className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border cursor-pointer transition-all select-none ${
                  formData.necessarioLimparLinha
                    ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-400 dark:border-rose-600 text-rose-700 dark:text-rose-300 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                }`}>
                  <input
                    type="checkbox"
                    checked={!!formData.necessarioLimparLinha}
                    onChange={e => {
                      const checked = e.target.checked;
                      setFormData({
                        ...formData,
                        necessarioLimparLinha: checked,
                        tipoLimpezaQualidade: checked ? (formData.tipoLimpezaQualidade || 'padrao') : null
                      });
                    }}
                    className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 border-slate-300 dark:border-slate-600 cursor-pointer accent-rose-600"
                  />
                  <span className="text-xs font-bold">
                    Necessário limpar a linha para receber este lote
                  </span>
                </label>
              </div>

              {/* Seleção do Nível de Limpeza pela Qualidade: Limpeza Padrão vs Limpeza Completa */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setFormData({
                      ...formData,
                      necessarioLimparLinha: true,
                      tipoLimpezaQualidade: 'padrao'
                    })
                  }
                  className={`flex items-center justify-between px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                    formData.necessarioLimparLinha && (formData.tipoLimpezaQualidade || 'padrao') === 'padrao'
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-500 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/40'
                      : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-amber-400/70'
                  }`}
                >
                  <div>
                    <span className="block text-xs font-bold">Limpeza Padrão</span>
                    <span className="block text-[10px] opacity-80">Limpeza operacional padrão de linha</span>
                  </div>
                  <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                    formData.necessarioLimparLinha && (formData.tipoLimpezaQualidade || 'padrao') === 'padrao'
                      ? 'border-amber-500 bg-amber-500'
                      : 'border-slate-400 dark:border-slate-500'
                  }`} />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setFormData({
                      ...formData,
                      necessarioLimparLinha: true,
                      tipoLimpezaQualidade: 'completa'
                    })
                  }
                  className={`flex items-center justify-between px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                    formData.necessarioLimparLinha && formData.tipoLimpezaQualidade === 'completa'
                      ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-500 text-rose-800 dark:text-rose-200 ring-1 ring-rose-500/40'
                      : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-rose-400/70'
                  }`}
                >
                  <div>
                    <span className="block text-xs font-bold">Limpeza Completa</span>
                    <span className="block text-[10px] opacity-80">Higienização total e descontaminação</span>
                  </div>
                  <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                    formData.necessarioLimparLinha && formData.tipoLimpezaQualidade === 'completa'
                      ? 'border-rose-500 bg-rose-500'
                      : 'border-slate-400 dark:border-slate-500'
                  }`} />
                </button>
              </div>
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

      {/* Confirmação Segura de Salvamento (Etapa 2 de 2: Confirmação Explícita) */}
      {showSaveConfirmDialog && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
              <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/60">
                <AlertTriangle size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Confirmar Alterações na Guia
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Etapa 2 de 2: Confirmação definitiva de gravação
                </p>
              </div>
            </div>

            <div className="p-4 bg-amber-50/60 dark:bg-amber-950/20 rounded-xl border border-amber-200 dark:border-amber-900/40 text-xs space-y-2.5">
              <p className="text-sm font-black text-slate-900 dark:text-slate-100 text-center leading-snug">
                Tem certeza que deseja salvar esta alteração?
              </p>
              <div className="p-2.5 bg-white/70 dark:bg-slate-800/70 rounded-lg space-y-1 text-slate-700 dark:text-slate-300">
                <p>Guia: <strong className="font-mono text-amber-600 dark:text-amber-400">{formData.numeroGuia}</strong></p>
                <p>Depositante: <strong>{formData.depositante}</strong></p>
                <p>Volume: <strong>{Number(formData.quantidadeSacas).toLocaleString('pt-BR')} sacas</strong></p>
                <p>Status: <strong>{formData.status}</strong></p>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center font-medium">
                Os dados desta guia na fila de maquinação serão atualizados com as alterações informadas.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowSaveConfirmDialog(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Voltar e Revisar
              </button>
              <button
                type="button"
                onClick={handleConfirmSaveEditedGuia}
                className="px-5 py-2 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Check size={14} />
                <span>Sim, Salvar Alteração</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

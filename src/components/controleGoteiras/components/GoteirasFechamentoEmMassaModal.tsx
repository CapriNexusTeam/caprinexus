// src/components/controleGoteiras/components/GoteirasFechamentoEmMassaModal.tsx
// Modal de Fechamento em Massa de Goteiras Pendentes (Conclusão e Registro Operacional)

import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, 
  CheckCircle2, 
  Calendar, 
  Users, 
  FileText, 
  AlertTriangle,
  Loader2,
  Check,
  Plus
} from 'lucide-react';
import { GoteiraRecord } from '../types';

interface GoteirasFechamentoEmMassaModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedRecords: GoteiraRecord[];
  tecnicosSugeridos: string[];
  onConfirm: (dados: {
    dataConclusao: string;
    tecnicos: string[];
    observacoes: string;
  }) => Promise<void>;
  isLoading?: boolean;
}

export const GoteirasFechamentoEmMassaModal: React.FC<GoteirasFechamentoEmMassaModalProps> = ({
  isOpen,
  onClose,
  selectedRecords,
  tecnicosSugeridos = [],
  onConfirm,
  isLoading = false
}) => {
  // Retorna a data no fuso de Brasília (YYYY-MM-DD)
  const getTodayStr = () => {
    try {
      const formatter = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
      const parts = formatter.formatToParts(new Date());
      const day = parts.find(p => p.type === 'day')?.value || '01';
      const month = parts.find(p => p.type === 'month')?.value || '01';
      const year = parts.find(p => p.type === 'year')?.value || '2026';
      return `${year}-${month}-${day}`;
    } catch {
      return new Date().toISOString().split('T')[0];
    }
  };

  const [dataConclusao, setDataConclusao] = useState(getTodayStr());
  const [selectedTecnicos, setSelectedTecnicos] = useState<string[]>([]);
  const [novoTecnicoInput, setNovoTecnicoInput] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [erroValidacao, setErroValidacao] = useState<string | null>(null);

  // Inicializa o estado toda vez que o modal for aberto
  useEffect(() => {
    if (isOpen) {
      setDataConclusao(getTodayStr());
      setSelectedTecnicos([]);
      setNovoTecnicoInput('');
      setObservacoes('');
      setShowConfirmation(false);
      setErroValidacao(null);
    }
  }, [isOpen]);

  // Lista combinada de técnicos disponíveis
  const allAvailableTecnicos = useMemo(() => {
    const set = new Set<string>(tecnicosSugeridos);
    selectedTecnicos.forEach(t => set.add(t));
    return Array.from(set).sort();
  }, [tecnicosSugeridos, selectedTecnicos]);

  if (!isOpen) return null;

  const count = selectedRecords.length;

  const handleToggleTecnico = (nome: string) => {
    setSelectedTecnicos(prev => 
      prev.includes(nome) ? prev.filter(t => t !== nome) : [...prev, nome]
    );
  };

  const handleAddNovoTecnico = () => {
    const trimmed = novoTecnicoInput.trim();
    if (!trimmed) return;
    if (!selectedTecnicos.includes(trimmed)) {
      setSelectedTecnicos(prev => [...prev, trimmed]);
    }
    setNovoTecnicoInput('');
  };

  const handleAvancarParaConfirmacao = (e: React.FormEvent) => {
    e.preventDefault();
    setErroValidacao(null);

    if (!dataConclusao) {
      setErroValidacao('Informe a data de conclusão do reparo.');
      return;
    }

    if (selectedTecnicos.length === 0) {
      setErroValidacao('Selecione ou informe ao menos um técnico responsável.');
      return;
    }

    if (!observacoes.trim()) {
      setErroValidacao('Descreva o serviço executado ou observações da manutenção.');
      return;
    }

    setShowConfirmation(true);
  };

  const handleFinalConfirm = async () => {
    try {
      await onConfirm({
        dataConclusao,
        tecnicos: selectedTecnicos,
        observacoes: observacoes.trim()
      });
      onClose();
    } catch {
      // Erro é capturado e notificado pelo chamador
    }
  };

  const formatDateBR = (isoDate: string) => {
    if (!isoDate) return '-';
    const parts = isoDate.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return isoDate;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-xl max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-800 dark:text-slate-100">
                Fechamento em Massa de Goteiras
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Conclusão de <strong className="text-emerald-600 dark:text-emerald-400 font-bold">{count}</strong> {count === 1 ? 'goteira selecionada' : 'goteiras selecionadas'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            aria-label="Fechar modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Corpo do Modal */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {erroValidacao && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{erroValidacao}</span>
            </div>
          )}

          {!showConfirmation ? (
            <form id="form-fechamento-massa" onSubmit={handleAvancarParaConfirmacao} className="space-y-4">
              {/* Status (Readonly) */}
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                  Status Final
                </label>
                <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                    <Check className="w-3.5 h-3.5" />
                    CONCLUÍDO
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 italic">
                    (Definido automaticamente para todas as goteiras selecionadas)
                  </span>
                </div>
              </div>

              {/* Data de Conclusão */}
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                  Data de Conclusão <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input
                    type="date"
                    value={dataConclusao}
                    onChange={(e) => setDataConclusao(e.target.value)}
                    required
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition"
                  />
                </div>
              </div>

              {/* Técnicos Responsáveis */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                    Técnicos Responsáveis <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[11px] text-slate-400">
                    {selectedTecnicos.length} selecionado(s)
                  </span>
                </div>

                {/* Tags Selecionadas / Disponíveis */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                    {allAvailableTecnicos.length === 0 ? (
                      <span className="text-xs text-slate-400 italic">Nenhum técnico cadastrado ainda. Digite abaixo para adicionar.</span>
                    ) : (
                      allAvailableTecnicos.map(tec => {
                        const isChecked = selectedTecnicos.includes(tec);
                        return (
                          <button
                            key={tec}
                            type="button"
                            onClick={() => handleToggleTecnico(tec)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 border ${
                              isChecked
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                            }`}
                          >
                            {isChecked && <Check className="w-3 h-3" />}
                            <span>{tec}</span>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {/* Campo para Adicionar Novo Técnico */}
                  <div className="flex items-center gap-1.5 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                    <input
                      type="text"
                      placeholder="Outro técnico..."
                      value={novoTecnicoInput}
                      onChange={(e) => setNovoTecnicoInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddNovoTecnico();
                        }
                      }}
                      className="flex-1 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs focus:ring-1 focus:ring-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddNovoTecnico}
                      className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-emerald-600 hover:text-white text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer flex items-center gap-1"
                    >
                      <Plus size={13} />
                      <span>Adicionar</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Observações */}
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                  Observações da Manutenção <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <textarea
                    rows={3}
                    value={observacoes}
                    onChange={(e) => setObservacoes(e.target.value)}
                    required
                    placeholder="Descreva o serviço executado (ex: vedação com manta asfáltica, aperto de parafusos, troca de telha)..."
                    className="w-full p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition"
                  />
                </div>
              </div>

              {/* Amostra das goteiras selecionadas */}
              <div>
                <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  Goteiras afetadas ({count}):
                </span>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 max-h-24 overflow-y-auto flex flex-wrap gap-1">
                  {selectedRecords.map(r => (
                    <span 
                      key={r.id}
                      className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                    >
                      #{r.id} {r.localRua ? `(${r.localRua})` : ''}
                    </span>
                  ))}
                </div>
              </div>
            </form>
          ) : (
            /* Tela de Confirmação Resumida */
            <div className="space-y-4 animate-fadeIn">
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/80 text-amber-900 dark:text-amber-200">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-bold">
                      Confirma a conclusão de {count} {count === 1 ? 'goteira' : 'goteiras'}?
                    </h3>
                    <p className="text-xs text-amber-800/90 dark:text-amber-300/80 mt-1">
                      Esta ação atualizará o status de todos os registros selecionados para <strong>CONCLUÍDO</strong> e registrará o histórico operacional de auditoria individualmente.
                    </p>
                  </div>
                </div>
              </div>

              {/* Resumo da Operação */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2.5 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-200/60 dark:border-slate-700/60">
                  <span className="font-bold text-slate-500 dark:text-slate-400">Total de Goteiras:</span>
                  <span className="font-black text-slate-800 dark:text-slate-100">{count} registro(s)</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-200/60 dark:border-slate-700/60">
                  <span className="font-bold text-slate-500 dark:text-slate-400">Status Final:</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">CONCLUÍDO</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-200/60 dark:border-slate-700/60">
                  <span className="font-bold text-slate-500 dark:text-slate-400">Data de Conclusão:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">{formatDateBR(dataConclusao)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-200/60 dark:border-slate-700/60">
                  <span className="font-bold text-slate-500 dark:text-slate-400">Técnicos:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100 text-right">{selectedTecnicos.join(', ')}</span>
                </div>
                <div className="py-1">
                  <span className="font-bold text-slate-500 dark:text-slate-400 block mb-1">Observações:</span>
                  <p className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-mono text-[11px] whitespace-pre-wrap">
                    {observacoes}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Rodapé / Ações */}
        <div className="flex items-center justify-end gap-2.5 p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
          {!showConfirmation ? (
            <>
              <button
                type="button"
                onClick={onClose}
                disabled={isLoading}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                form="form-fechamento-massa"
                disabled={isLoading}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-sm cursor-pointer flex items-center gap-1.5"
              >
                <span>Avançar</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setShowConfirmation(false)}
                disabled={isLoading}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Voltar e Editar
              </button>
              <button
                type="button"
                onClick={handleFinalConfirm}
                disabled={isLoading}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-sm cursor-pointer flex items-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Concluindo...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirmar Conclusão ({count})</span>
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};


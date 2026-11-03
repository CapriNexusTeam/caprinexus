// src/components/projetos/modals/MedicaoFormModal.tsx
// Modal de Lançamento de Medição Manual de Indicador de Desempenho

import React, { useState, useEffect } from 'react';
import {
  ProjetoPdca,
  IndicadorPdca,
  MedicaoPdca
} from '../../../types/projetosPdcaTypes';
import { AppUser } from '../../../types';
import {
  salvarMedicaoPdca,
  canEditIndicador
} from '../../../services/projetosPdcaData';
import {
  formatBrNumber,
  getBusinessDateStr
} from '../../../services/projetosPdcaCalculos';
import {
  X,
  Activity,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  FileText,
  Paperclip,
  Target
} from 'lucide-react';

interface MedicaoFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AppUser;
  indicadores: IndicadorPdca[];
  projetos: ProjetoPdca[];
  indicadorPreSelecionado?: IndicadorPdca | null;
  onSuccess: () => void;
}

export const MedicaoFormModal: React.FC<MedicaoFormModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  indicadores,
  projetos,
  indicadorPreSelecionado,
  onSuccess
}) => {
  const hojeStr = getBusinessDateStr();

  // Indicador selecionado
  const [indicadorId, setIndicadorId] = useState(
    indicadorPreSelecionado?.id || (indicadores[0]?.id || '')
  );

  const indicadorAtual = indicadores.find(i => i.id === indicadorId);
  const projetoAtual = indicadorAtual ? projetos.find(p => p.id === indicadorAtual.projetoId) : undefined;

  // Campos da Medição
  const [dataMedicao, setDataMedicao] = useState(hojeStr);
  const [valor, setValor] = useState('');
  const [observacoes, setObservacoes] = useState('');

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);

    const indId = indicadorPreSelecionado?.id || indicadores[0]?.id || '';
    setIndicadorId(indId);
    setDataMedicao(hojeStr);
    setValor('');
    setObservacoes('');
  }, [isOpen, indicadorPreSelecionado, indicadores, hojeStr]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!indicadorAtual || !projetoAtual) {
      setFormError('Selecione um indicador válido.');
      return;
    }

    const valNum = Number(valor.replace(',', '.'));
    if (isNaN(valNum)) {
      setFormError('Informe um valor numérico válido para a medição.');
      return;
    }

    if (!dataMedicao) {
      setFormError('Informe a data da medição.');
      return;
    }

    if (!canEditIndicador(currentUser, projetoAtual, indicadorAtual)) {
      setFormError('Você não possui permissão para registrar medições neste indicador.');
      return;
    }

    setSaving(true);
    try {
      const res = await salvarMedicaoPdca(
        {
          indicadorId: indicadorAtual.id,
          projetoId: projetoAtual.id,
          dataMedicao,
          valor: valNum,
          observacoes: observacoes.trim()
        },
        indicadorAtual,
        projetoAtual,
        currentUser
      );

      if (!res.success) {
        setFormError(res.error || 'Erro ao registrar medição.');
        return;
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setFormError(err.message || 'Erro inesperado ao registrar medição.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-medicao-titulo"
    >
      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Activity size={22} />
            </div>
            <div>
              <h2 id="modal-medicao-titulo" className="text-lg font-bold text-slate-900 dark:text-white">
                Registrar Medição
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Lançamento de valor apurado para aferição do ciclo PDCA (Fase C — Verificar)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            aria-label="Fechar modal de medição"
          >
            <X size={20} />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {formError && (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 flex items-start gap-3 text-sm">
              <AlertTriangle size={18} className="shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {/* Seleção do Indicador */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Indicador Alvo *
            </label>
            <select
              value={indicadorId}
              onChange={e => setIndicadorId(e.target.value)}
              disabled={Boolean(indicadorPreSelecionado)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-purple-500 disabled:opacity-60 disabled:cursor-not-allowed font-medium"
            >
              {indicadores.map(ind => {
                const proj = projetos.find(p => p.id === ind.projetoId);
                return (
                  <option key={ind.id} value={ind.id}>
                    {proj?.codigo ? `[${proj.codigo}] ` : ''}{ind.nome} ({ind.unidade})
                  </option>
                );
              })}
            </select>
          </div>

          {/* Card Resumo do Indicador */}
          {indicadorAtual && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 grid grid-cols-3 gap-2 text-center text-xs">
              <div>
                <span className="text-[10px] text-slate-400 block">Sentido</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {indicadorAtual.sentido}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Linha de Base</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {formatBrNumber(indicadorAtual.linhaDeBase)} {indicadorAtual.unidade}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Meta</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {formatBrNumber(indicadorAtual.meta)} {indicadorAtual.unidade}
                </span>
              </div>
            </div>
          )}

          {/* Data e Valor */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Data da Medição *
              </label>
              <input
                type="date"
                value={dataMedicao}
                onChange={e => setDataMedicao(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Valor Apurado ({indicadorAtual?.unidade || ''}) *
              </label>
              <input
                type="text"
                value={valor}
                onChange={e => setValor(e.target.value)}
                placeholder="Ex: 4.2"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:ring-2 focus:ring-purple-500"
              />
            </div>
          </div>

          {/* Observações */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Observações / Contexto da Coleta
            </label>
            <textarea
              rows={3}
              value={observacoes}
              onChange={e => setObservacoes(e.target.value)}
              placeholder="Descreva condições da amostra, turno, lote ou equipamento avaliado..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-purple-500 resize-none"
            />
          </div>

          {/* Rodapé e Botões */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold shadow-md shadow-purple-600/20 transition disabled:opacity-50"
            >
              {saving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Salvando...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} />
                  <span>Salvar Medição</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

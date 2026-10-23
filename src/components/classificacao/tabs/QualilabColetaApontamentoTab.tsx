// src/components/classificacao/tabs/QualilabColetaApontamentoTab.tsx
// Aba de Coleta / Entrada Rápida de Apontamento Operacional no Laboratório (QUALILAB)

import React, { useState } from 'react';
import { 
  QualilabApontamento, 
  QualilabCategoria, 
  QualilabPrioridade, 
  QualilabStatus,
  QUALILAB_CATEGORIAS_FIXAS 
} from '../qualilabTypes';
import { 
  calcularPrazoPorPrioridade, 
  SETORES_PADRAO_INICIAIS 
} from '../qualilabData';
import { getHojeStr, formatarDataBr } from '../calculations';
import { 
  Send, 
  RotateCcw, 
  CheckCircle2, 
  Calendar, 
  User, 
  Layers, 
  Coffee, 
  AlertTriangle, 
  Clock, 
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { useNotify } from '../../../context/NotificationContext';

interface QualilabColetaApontamentoTabProps {
  apontamentos: QualilabApontamento[];
  subtipos: string[];
  responsaveis: string[];
  onAddApontamento: (item: Omit<QualilabApontamento, 'id'>) => void;
  onNavigateToRegistro: () => void;
}

export const QualilabColetaApontamentoTab: React.FC<QualilabColetaApontamentoTabProps> = ({
  apontamentos,
  subtipos,
  responsaveis,
  onAddApontamento,
  onNavigateToRegistro
}) => {
  const { notify } = useNotify();
  const hoje = getHojeStr();

  const [formData, setFormData] = useState<Omit<QualilabApontamento, 'id'>>({
    dataEntrada: hoje,
    setor: SETORES_PADRAO_INICIAIS[0] || 'Laboratório de Classificação',
    categoria: 'Classificação Física',
    subtipo: subtipos[0] || 'Compra Física',
    loteRef: '',
    fornecedorCliente: '',
    prioridade: 'Média',
    responsavel: responsaveis[0] || 'Marcos Lima',
    prazo: calcularPrazoPorPrioridade(hoje, 'Média'),
    status: 'Não Iniciado',
    naoConforme: false,
    observacao: ''
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Recalcula prazo quando a prioridade ou data de entrada muda
  const handlePrioridadeChange = (prio: QualilabPrioridade) => {
    setFormData(prev => ({
      ...prev,
      prioridade: prio,
      prazo: calcularPrazoPorPrioridade(prev.dataEntrada, prio)
    }));
  };

  const handleDataEntradaChange = (data: string) => {
    setFormData(prev => ({
      ...prev,
      dataEntrada: data,
      prazo: calcularPrazoPorPrioridade(data, prev.prioridade)
    }));
  };

  const handleResetForm = () => {
    setFormData({
      dataEntrada: hoje,
      setor: SETORES_PADRAO_INICIAIS[0] || 'Laboratório de Classificação',
      categoria: 'Classificação Física',
      subtipo: subtipos[0] || 'Compra Física',
      loteRef: '',
      fornecedorCliente: '',
      prioridade: 'Média',
      responsavel: responsaveis[0] || 'Marcos Lima',
      prazo: calcularPrazoPorPrioridade(hoje, 'Média'),
      status: 'Não Iniciado',
      naoConforme: false,
      observacao: ''
    });
    setErrorMessage(null);
  };

  const handleSubmit = (e: React.FormEvent, manterTela = false) => {
    e.preventDefault();
    if (!formData.loteRef.trim()) {
      setErrorMessage('Informe a identificação do lote ou amostra.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      onAddApontamento(formData);
      handleResetForm();

      if (!manterTela) {
        onNavigateToRegistro();
      }
    } catch (_) {
      setErrorMessage('Falha ao salvar apontamento.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Últimos apontamentos cadastrados hoje
  const apontamentosHoje = apontamentos
    .filter(a => a.dataEntrada === hoje)
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Banner de Topo */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Coffee size={22} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Coleta e Apontamento Operacional — QUALILAB
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Formulário ágil de entrada de lotes, amostras e tarefas laboratoriais
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onNavigateToRegistro}
          className="px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition flex items-center gap-1.5 cursor-pointer self-end sm:self-auto"
        >
          <span>Ver Tabela de Registros</span>
          <ArrowRight size={13} />
        </button>
      </div>

      {/* Formulário Principal */}
      <div className="bg-white/90 dark:bg-slate-900/90 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 sm:p-7">
        {errorMessage && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
            <AlertTriangle size={15} className="shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={(e) => handleSubmit(e, false)} className="space-y-5 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Data de Entrada */}
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Data de Entrada: <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={formData.dataEntrada}
                onChange={(e) => handleDataEntradaChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                required
              />
            </div>

            {/* Setor Operacional */}
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Setor / Área:
              </label>
              <select
                value={formData.setor}
                onChange={(e) => setFormData({ ...formData, setor: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 font-medium"
              >
                {SETORES_PADRAO_INICIAIS.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            {/* Categoria / Atividade Fixa */}
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Categoria / Atividade: <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.categoria}
                onChange={(e) => setFormData({ ...formData, categoria: e.target.value as QualilabCategoria })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 font-bold text-amber-600 dark:text-amber-400"
              >
                {QUALILAB_CATEGORIAS_FIXAS.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Subtipo */}
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Subtipo / Detalhamento:
              </label>
              <select
                value={formData.subtipo}
                onChange={(e) => setFormData({ ...formData, subtipo: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 font-medium"
              >
                {subtipos.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            {/* Lote / Ref */}
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Lote ou Código de Referência: <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                placeholder="Ex: LOT-2026-44, AMS-089..."
                value={formData.loteRef}
                onChange={(e) => setFormData({ ...formData, loteRef: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 font-mono font-bold"
                required
              />
            </div>

            {/* Fornecedor / Cliente */}
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Depositante, Cooperativa ou Cliente:
              </label>
              <input
                type="text"
                placeholder="Ex: Fazenda Boa Vista, Cooperativa..."
                value={formData.fornecedorCliente}
                onChange={(e) => setFormData({ ...formData, fornecedorCliente: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Prioridade */}
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Prioridade da Amostra:
              </label>
              <div className="grid grid-cols-4 gap-1">
                {(['Baixa', 'Média', 'Alta', 'Crítica'] as QualilabPrioridade[]).map(p => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => handlePrioridadeChange(p)}
                    className={`py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer text-center ${
                      formData.prioridade === p
                        ? p === 'Crítica' ? 'bg-red-600 text-white border-red-700 shadow-xs' :
                          p === 'Alta' ? 'bg-amber-500 text-slate-950 border-amber-600 shadow-xs' :
                          p === 'Média' ? 'bg-blue-600 text-white border-blue-700 shadow-xs' :
                          'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Responsável */}
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Colaborador / Responsável:
              </label>
              <select
                value={formData.responsavel}
                onChange={(e) => setFormData({ ...formData, responsavel: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 font-medium"
              >
                {responsaveis.map(r => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            {/* Prazo Estimado */}
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Prazo Estimado (Automático):
              </label>
              <div className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-slate-800 dark:text-slate-200 flex items-center justify-between">
                <span>{formatarDataBr(formData.prazo)}</span>
                <Clock size={13} className="text-slate-400" />
              </div>
            </div>
          </div>

          {/* Observações e Atenção Operacional */}
          <div className="space-y-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Observações Operacionais ou Características do Lote:
              </label>
              <textarea
                rows={2}
                placeholder="Ex: Padrão peneira 16 acima, umidade 11.5%, café com aroma característico..."
                value={formData.observacao}
                onChange={(e) => setFormData({ ...formData, observacao: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 resize-none"
              />
            </div>

            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={formData.naoConforme}
                onChange={(e) => setFormData({ ...formData, naoConforme: e.target.checked })}
                className="rounded text-red-600 focus:ring-red-500 w-4 h-4"
              />
              <span className="font-semibold text-red-600 dark:text-red-400 flex items-center gap-1">
                <AlertTriangle size={14} />
                <span>Sinalizar como Não Conforme / Exige Atenção Especial</span>
              </span>
            </label>
          </div>

          {/* Ações de Envio */}
          <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleResetForm}
              className="px-4 py-2.5 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold transition cursor-pointer flex items-center gap-1.5"
            >
              <RotateCcw size={14} />
              <span>Limpar Formulário</span>
            </button>

            <button
              type="button"
              onClick={(e) => handleSubmit(e, true)}
              disabled={isSubmitting || !formData.loteRef.trim()}
              className="px-4.5 py-2.5 rounded-xl border border-amber-500 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 font-bold transition cursor-pointer disabled:opacity-50"
            >
              Salvar e Adicionar Outro
            </button>

            <button
              type="submit"
              disabled={isSubmitting || !formData.loteRef.trim()}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/20 active:scale-[0.98] transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Send size={15} />
              <span>Salvar Apontamento</span>
            </button>
          </div>
        </form>
      </div>

      {/* Amostras Apontadas Hoje */}
      {apontamentosHoje.length > 0 && (
        <div className="bg-white/80 dark:bg-slate-900/80 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4">
          <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <CheckCircle2 size={13} className="text-emerald-500" />
            <span>Últimos Lançamentos Registrados Hoje ({apontamentosHoje.length})</span>
          </h4>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {apontamentosHoje.map(a => (
              <div key={a.id} className="py-2 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-amber-600 dark:text-amber-400">{a.loteRef}</span>
                  <span className="text-slate-600 dark:text-slate-300">• {a.categoria} ({a.subtipo})</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-400">
                  <span>{a.responsavel}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-bold">{a.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

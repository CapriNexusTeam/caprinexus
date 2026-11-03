// src/components/projetos/modals/IndicadorFormModal.tsx
// Modal de Criação e Edição de Indicador Vinculado a Projeto PDCA

import React, { useState, useEffect } from 'react';
import {
  ProjetoPdca,
  IndicadorPdca,
  IndicadorSentido,
  IndicadorFrequencia
} from '../../../types/projetosPdcaTypes';
import { AppUser } from '../../../types';
import {
  salvarIndicadorPdca,
  canChangeResponsibles,
  canEditIndicador
} from '../../../services/projetosPdcaData';
import { getBusinessDateStr } from '../../../services/projetosPdcaCalculos';
import {
  X,
  Target,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Lock,
  CheckCircle2,
  Calendar,
  HelpCircle
} from 'lucide-react';

interface IndicadorFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AppUser;
  users: AppUser[];
  projetos: ProjetoPdca[];
  projetoPreSelecionadoId?: string;
  indicadorExistente?: IndicadorPdca | null;
  onSuccess: () => void;
}

const FREQUENCIAS: IndicadorFrequencia[] = [
  'Diária',
  'Semanal',
  'Quinzenal',
  'Mensal',
  'Trimestral'
];

export const IndicadorFormModal: React.FC<IndicadorFormModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  users,
  projetos,
  projetoPreSelecionadoId,
  indicadorExistente,
  onSuccess
}) => {
  const hojeStr = getBusinessDateStr();
  const isEditing = Boolean(indicadorExistente);

  // Projeto selecionado
  const [projetoId, setProjetoId] = useState(projetoPreSelecionadoId || (projetos[0]?.id || ''));
  const projetoAtual = projetos.find(p => p.id === projetoId);

  // Campos do Indicador
  const [nome, setNome] = useState('');
  const [unidade, setUnidade] = useState('%');
  const [sentido, setSentido] = useState<IndicadorSentido>('Menor é melhor');
  const [linhaDeBase, setLinhaDeBase] = useState('');
  const [meta, setMeta] = useState('');
  const [frequencia, setFrequencia] = useState<IndicadorFrequencia>('Semanal');
  const [orientacoes, setOrientacoes] = useState('');
  const [responsavelId, setResponsavelId] = useState(currentUser.id);
  const [dataInicioAcompanhamento, setDataInicioAcompanhamento] = useState(hojeStr);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Permissão de troca de responsável: somente o criador do projeto!
  const podeTrocarResponsavel = projetoAtual ? canChangeResponsibles(currentUser, projetoAtual) : false;

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);

    if (indicadorExistente) {
      setProjetoId(indicadorExistente.projetoId);
      setNome(indicadorExistente.nome);
      setUnidade(indicadorExistente.unidade || '%');
      setSentido(indicadorExistente.sentido);
      setLinhaDeBase(String(indicadorExistente.linhaDeBase));
      setMeta(String(indicadorExistente.meta));
      setFrequencia(indicadorExistente.frequencia);
      setOrientacoes(indicadorExistente.orientacoes || '');
      setResponsavelId(indicadorExistente.responsavelId);
      setDataInicioAcompanhamento(indicadorExistente.dataInicioAcompanhamento || hojeStr);
    } else {
      const pId = projetoPreSelecionadoId || projetos[0]?.id || '';
      setProjetoId(pId);
      setNome('');
      setUnidade('%');
      setSentido('Menor é melhor');
      setLinhaDeBase('');
      setMeta('');
      setFrequencia('Semanal');
      setOrientacoes('');
      setResponsavelId(currentUser.id);
      setDataInicioAcompanhamento(hojeStr);
    }
  }, [isOpen, indicadorExistente, projetoPreSelecionadoId, projetos, currentUser.id, hojeStr]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!projetoAtual) {
      setFormError('Selecione um projeto válido para o indicador.');
      return;
    }

    if (!nome.trim()) {
      setFormError('O nome do indicador é obrigatório.');
      return;
    }

    const valLinhaBase = Number(linhaDeBase.replace(',', '.'));
    const valMeta = Number(meta.replace(',', '.'));

    if (isNaN(valLinhaBase)) {
      setFormError('A linha de base deve ser um número válido.');
      return;
    }

    if (isNaN(valMeta)) {
      setFormError('A meta deve ser um número válido.');
      return;
    }

    if (valMeta === valLinhaBase) {
      setFormError('A meta não pode ser idêntica à linha de base. Um projeto de melhoria requer um objetivo de alteração mensurável.');
      return;
    }

    if (isEditing && indicadorExistente && !canEditIndicador(currentUser, projetoAtual, indicadorExistente)) {
      setFormError('Você não tem permissão para editar este indicador.');
      return;
    }

    setSaving(true);
    try {
      const respUser = users.find(u => u.id === responsavelId);
      const respNome = respUser ? (respUser.name || respUser.username) : currentUser.name || currentUser.username;
      const respEmail = respUser?.email || currentUser.email;

      const res = await salvarIndicadorPdca({
        indicador: {
          id: indicadorExistente?.id,
          projetoId: projetoAtual.id,
          nome: nome.trim(),
          unidade: unidade.trim() || '%',
          sentido,
          linhaDeBase: valLinhaBase,
          meta: valMeta,
          frequencia,
          orientacoes: orientacoes.trim(),
          responsavelId: podeTrocarResponsavel ? responsavelId : (indicadorExistente ? indicadorExistente.responsavelId : currentUser.id),
          responsavelNome: podeTrocarResponsavel ? respNome : (indicadorExistente ? indicadorExistente.responsavelNome : (currentUser.name || currentUser.username)),
          responsavelEmail: podeTrocarResponsavel ? respEmail : (indicadorExistente ? indicadorExistente.responsavelEmail : currentUser.email),
          dataInicioAcompanhamento
        },
        projeto: projetoAtual,
        currentUser,
        isNew: !isEditing,
        indicadorExistente: indicadorExistente || undefined
      });

      if (!res.success) {
        setFormError(res.error || 'Erro ao salvar indicador.');
        return;
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setFormError(err.message || 'Erro inesperado ao salvar indicador.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-indicador-titulo"
    >
      <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Target size={22} />
            </div>
            <div>
              <h2 id="modal-indicador-titulo" className="text-lg font-bold text-slate-900 dark:text-white">
                {isEditing ? 'Editar Indicador de Desempenho' : 'Novo Indicador de Desempenho'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEditing
                  ? `Atualização das metas do indicador no projeto ${projetoAtual?.codigo || ''}`
                  : 'Definição de métrica mensurável para acompanhamento no ciclo PDCA'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            aria-label="Fechar modal de indicador"
          >
            <X size={20} />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[calc(85vh-140px)] overflow-y-auto">
          {formError && (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 flex items-start gap-3 text-sm">
              <AlertTriangle size={18} className="shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {/* Seleção do Projeto */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Projeto Vinculado *
            </label>
            <select
              value={projetoId}
              onChange={e => setProjetoId(e.target.value)}
              disabled={isEditing || Boolean(projetoPreSelecionadoId)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {projetos.map(p => (
                <option key={p.id} value={p.id}>
                  {p.codigo} — {p.nome} {p.isDemonstrativo ? '(Demonstrativo)' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Nome e Unidade */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Nome do Indicador *
              </label>
              <input
                type="text"
                value={nome}
                onChange={e => setNome(e.target.value)}
                placeholder="Ex: Índice de Quebra no Rebenefício"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Unidade *
              </label>
              <input
                type="text"
                value={unidade}
                onChange={e => setUnidade(e.target.value)}
                placeholder="%, R$, kg, sacas"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Sentido do Indicador */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Sentido do Indicador (Critério de Sucesso) *
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSentido('Menor é melhor')}
                className={`flex items-center gap-3 p-3 rounded-xl border text-left transition ${
                  sentido === 'Menor é melhor'
                    ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200 ring-2 ring-blue-500/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                }`}
              >
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <TrendingDown size={18} />
                </div>
                <div>
                  <div className="text-xs font-bold">Menor é melhor</div>
                  <div className="text-[10px] opacity-75">Redução de perdas, custos, falhas</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSentido('Maior é melhor')}
                className={`flex items-center gap-3 p-3 rounded-xl border text-left transition ${
                  sentido === 'Maior é melhor'
                    ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200 ring-2 ring-blue-500/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                }`}
              >
                <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <TrendingUp size={18} />
                </div>
                <div>
                  <div className="text-xs font-bold">Maior é melhor</div>
                  <div className="text-[10px] opacity-75">Aumento de rendimento, eficácia</div>
                </div>
              </button>
            </div>
          </div>

          {/* Linha de Base e Meta */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Linha de Base (Valor Inicial) *
              </label>
              <input
                type="text"
                value={linhaDeBase}
                onChange={e => setLinhaDeBase(e.target.value)}
                placeholder="Ex: 8.5"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Meta do Projeto *
              </label>
              <input
                type="text"
                value={meta}
                onChange={e => setMeta(e.target.value)}
                placeholder="Ex: 3.0"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Responsável e Frequência */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Responsável pela Medição *
                </label>
                {!podeTrocarResponsavel && (
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 flex items-center gap-1">
                    <Lock size={10} /> Apenas criador altera
                  </span>
                )}
              </div>
              <select
                value={responsavelId}
                onChange={e => setResponsavelId(e.target.value)}
                disabled={!podeTrocarResponsavel}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {users.map(u => (
                  <option key={u.id} value={u.id}>
                    {u.name || u.username} ({u.role || 'Usuário'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Frequência de Acompanhamento *
              </label>
              <select
                value={frequencia}
                onChange={e => setFrequencia(e.target.value as IndicadorFrequencia)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500"
              >
                {FREQUENCIAS.map(f => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Data Início e Orientações */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Início da Coleta *
              </label>
              <input
                type="date"
                value={dataInicioAcompanhamento}
                onChange={e => setDataInicioAcompanhamento(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Orientações para Coleta / Procedimento
              </label>
              <input
                type="text"
                value={orientacoes}
                onChange={e => setOrientacoes(e.target.value)}
                placeholder="Ex: Medir na saída do classificador ao final do turno"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500"
              />
            </div>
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
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-md shadow-blue-600/20 transition disabled:opacity-50"
            >
              {saving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Salvando...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} />
                  <span>{isEditing ? 'Atualizar Indicador' : 'Salvar Indicador'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

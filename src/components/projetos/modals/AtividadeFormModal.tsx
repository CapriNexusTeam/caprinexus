// src/components/projetos/modals/AtividadeFormModal.tsx
// Modal de Criação e Edição de Atividade PDCA com Proteção de Atribuição pelo Criador

import React, { useState, useEffect } from 'react';
import {
  ProjetoPdca,
  AtividadePdca,
  PdcaFase,
  PDCA_FASES,
  AtividadeStatus,
  ProjetoPrioridade
} from '../../../types/projetosPdcaTypes';
import { AppUser } from '../../../types';
import {
  salvarAtividadePdca,
  canChangeResponsibles,
  canEditAtividade
} from '../../../services/projetosPdcaData';
import { getBusinessDateStr } from '../../../services/projetosPdcaCalculos';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  FolderKanban,
  User,
  Calendar,
  Lock,
  FileText,
  Clock,
  Layers,
  HelpCircle
} from 'lucide-react';

interface AtividadeFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AppUser;
  users: AppUser[];
  projetos: ProjetoPdca[];
  atividades: AtividadePdca[];
  projetoPreSelecionadoId?: string;
  atividadeExistente?: AtividadePdca | null;
  onSuccess: () => void;
}

const PRIORIDADES: ProjetoPrioridade[] = ['Baixa', 'Média', 'Alta', 'Urgente'];
const STATUS_OPTIONS: AtividadeStatus[] = [
  'Não iniciada',
  'Em andamento',
  'Concluída',
  'Cancelada'
];

export const AtividadeFormModal: React.FC<AtividadeFormModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  users,
  projetos,
  atividades,
  projetoPreSelecionadoId,
  atividadeExistente,
  onSuccess
}) => {
  const hojeStr = getBusinessDateStr();
  const isEditing = Boolean(atividadeExistente);

  // Projeto selecionado
  const [projetoId, setProjetoId] = useState(projetoPreSelecionadoId || (projetos[0]?.id || ''));
  const projetoAtual = projetos.find(p => p.id === projetoId);

  // Campos da Atividade
  const [fase, setFase] = useState<PdcaFase>('P');
  const [descricao, setDescricao] = useState('');
  const [comoExecutar, setComoExecutar] = useState('');
  const [responsavelId, setResponsavelId] = useState(currentUser.id);
  const [dataInicio, setDataInicio] = useState(hojeStr);
  const [prazo, setPrazo] = useState('');
  const [prioridade, setPrioridade] = useState<ProjetoPrioridade>('Média');
  const [status, setStatus] = useState<AtividadeStatus>('Não iniciada');

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Permissão de troca de responsável: somente o criador do projeto!
  const podeTrocarResponsavel = projetoAtual ? canChangeResponsibles(currentUser, projetoAtual) : false;

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);

    if (atividadeExistente) {
      setProjetoId(atividadeExistente.projetoId);
      setFase(atividadeExistente.fase);
      setDescricao(atividadeExistente.descricao || '');
      setComoExecutar(atividadeExistente.comoExecutar || '');
      setResponsavelId(atividadeExistente.responsavelId);
      setDataInicio(atividadeExistente.dataInicio || hojeStr);
      setPrazo(atividadeExistente.prazo || '');
      setPrioridade(atividadeExistente.prioridade);
      setStatus(atividadeExistente.status);
    } else {
      const pId = projetoPreSelecionadoId || projetos[0]?.id || '';
      setProjetoId(pId);
      setFase('P');
      setDescricao('');
      setComoExecutar('');
      setResponsavelId(currentUser.id);
      setDataInicio(hojeStr);
      setPrazo('');
      setPrioridade('Média');
      setStatus('Não iniciada');
    }
  }, [isOpen, atividadeExistente, projetoPreSelecionadoId, projetos, currentUser.id, hojeStr]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!projetoAtual) {
      setFormError('Selecione um projeto válido para a atividade.');
      return;
    }

    if (!descricao.trim()) {
      setFormError('A descrição da ação da atividade é obrigatória.');
      return;
    }

    if (!prazo) {
      setFormError('O prazo limite da atividade é obrigatório.');
      return;
    }

    // Se estiver editando, verificar se tem permissão para editar
    if (isEditing && atividadeExistente && !canEditAtividade(currentUser, projetoAtual, atividadeExistente)) {
      setFormError('Você não tem permissão para editar esta atividade.');
      return;
    }

    setSaving(true);
    try {
      const respUser = users.find(u => u.id === responsavelId);
      const respNome = respUser ? (respUser.name || respUser.username) : currentUser.name || currentUser.username;
      const respEmail = respUser?.email || currentUser.email;

      const todasDoProjeto = atividades.filter(a => a.projetoId === projetoAtual.id);

      const res = await salvarAtividadePdca({
        atividade: {
          id: atividadeExistente?.id,
          projetoId: projetoAtual.id,
          fase,
          descricao: descricao.trim(),
          comoExecutar: comoExecutar.trim(),
          responsavelId: podeTrocarResponsavel ? responsavelId : (atividadeExistente ? atividadeExistente.responsavelId : currentUser.id),
          responsavelNome: podeTrocarResponsavel ? respNome : (atividadeExistente ? atividadeExistente.responsavelNome : (currentUser.name || currentUser.username)),
          responsavelEmail: podeTrocarResponsavel ? respEmail : (atividadeExistente ? atividadeExistente.responsavelEmail : currentUser.email),
          dataInicio,
          prazo,
          prioridade,
          status,
          dataConclusao: status === 'Concluída' ? (atividadeExistente?.dataConclusao || hojeStr) : undefined
        },
        projeto: projetoAtual,
        todasAtividadesDoProjeto: todasDoProjeto,
        currentUser,
        isNew: !isEditing,
        atividadeExistente: atividadeExistente || undefined
      });

      if (!res.success) {
        setFormError(res.error || 'Erro ao salvar atividade.');
        return;
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setFormError(err.message || 'Erro inesperado ao salvar atividade.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-atividade-titulo"
    >
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 size={22} />
            </div>
            <div>
              <h2 id="modal-atividade-titulo" className="text-lg font-bold text-slate-900 dark:text-white">
                {isEditing ? 'Editar Atividade PDCA' : 'Nova Atividade PDCA'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEditing
                  ? `Atualização da atividade no projeto ${projetoAtual?.codigo || ''}`
                  : 'Planejamento e acompanhamento das etapas do ciclo de melhoria'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            aria-label="Fechar modal de atividade"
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
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {projetos.map(p => (
                <option key={p.id} value={p.id}>
                  {p.codigo} — {p.nome} {p.isDemonstrativo ? '(Demonstrativo)' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Seletor da Fase PDCA */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Fase do Ciclo PDCA *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PDCA_FASES.map(f => {
                const isSelected = fase === f.key;
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setFase(f.key)}
                    className={`flex flex-col items-center p-3 rounded-xl border text-xs font-semibold transition ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <span className="text-base font-bold mb-0.5">{f.key}</span>
                    <span>{f.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Descrição / Ação */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Descrição da Ação *
            </label>
            <input
              type="text"
              value={descricao}
              onChange={e => setDescricao(e.target.value)}
              placeholder="Ex: Treinar operadores no padrão de calibração"
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Como Executar / Detalhamento */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Como Executar (Procedimento / Detalhamento)
            </label>
            <textarea
              rows={3}
              value={comoExecutar}
              onChange={e => setComoExecutar(e.target.value)}
              placeholder="Descreva as etapas, equipamentos, materiais ou procedimentos a serem seguidos..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500 resize-none"
            />
          </div>

          {/* Responsável e Prioridade */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Responsável pela Execução *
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
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500 disabled:opacity-60 disabled:cursor-not-allowed"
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
                Prioridade *
              </label>
              <select
                value={prioridade}
                onChange={e => setPrioridade(e.target.value as ProjetoPrioridade)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500"
              >
                {PRIORIDADES.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Prazos */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Data de Início
              </label>
              <input
                type="date"
                value={dataInicio}
                onChange={e => setDataInicio(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Prazo Limite *
              </label>
              <input
                type="date"
                value={prazo}
                onChange={e => setPrazo(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Status (se editando ou avançando) */}
          {isEditing && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Status Atual da Ação *
              </label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value as AtividadeStatus)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500 font-medium"
              >
                {STATUS_OPTIONS.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          )}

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
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-md shadow-emerald-600/20 transition disabled:opacity-50"
            >
              {saving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Salvando...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} />
                  <span>{isEditing ? 'Atualizar Atividade' : 'Salvar Atividade'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

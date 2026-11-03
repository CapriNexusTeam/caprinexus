// src/components/projetos/modals/ProjetoFormModal.tsx
// Modal de Criação e Edição de Projeto PDCA com 1º Indicador Obrigatório Integrado

import React, { useState, useEffect } from 'react';
import {
  ProjetoPdca,
  ProjetoPrioridade,
  IndicadorSentido,
  IndicadorFrequencia
} from '../../../types/projetosPdcaTypes';
import { AppUser } from '../../../types';
import {
  salvarProjetoPdca,
  canChangeResponsibles
} from '../../../services/projetosPdcaData';
import { getBusinessDateStr } from '../../../services/projetosPdcaCalculos';
import {
  X,
  Target,
  AlertTriangle,
  FolderKanban,
  User,
  Calendar,
  Lock,
  Layers,
  HelpCircle,
  TrendingUp,
  TrendingDown
} from 'lucide-react';

interface ProjetoFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AppUser;
  users: AppUser[];
  projetoExistente?: ProjetoPdca | null;
  onSuccess: (novoProjetoId?: string) => void;
}

const SETORES_HOMOLOGADOS = [
  'Qualidade',
  'Produção',
  'Manutenção',
  'Operações Armazém',
  'Operações Classificação',
  'Operações Balança',
  'Logística',
  'Compras',
  'Comercial',
  'RH',
  'TI',
  'Financeiro',
  'Diretoria'
];

export const ProjetoFormModal: React.FC<ProjetoFormModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  users,
  projetoExistente,
  onSuccess
}) => {
  const hojeStr = getBusinessDateStr();
  const isEditing = Boolean(projetoExistente);

  // Campos do Projeto
  const [nome, setNome] = useState('');
  const [descricaoProblema, setDescricaoProblema] = useState('');
  const [objetivo, setObjetivo] = useState('');
  const [area, setArea] = useState(SETORES_HOMOLOGADOS[0]);
  const [prioridade, setPrioridade] = useState<ProjetoPrioridade>('Média');
  const [responsavelId, setResponsavelId] = useState(currentUser.id);
  const [dataInicio, setDataInicio] = useState(hojeStr);
  const [prazoFinal, setPrazoFinal] = useState('');

  // 1º Indicador Obrigatório (Fluxo de Criação)
  const [indNome, setIndNome] = useState('');
  const [indUnidade, setIndUnidade] = useState('%');
  const [indSentido, setIndSentido] = useState<IndicadorSentido>('Menor é melhor');
  const [indLinhaBase, setIndLinhaBase] = useState('');
  const [indMeta, setIndMeta] = useState('');
  const [indFrequencia, setIndFrequencia] = useState<IndicadorFrequencia>('Semanal');
  const [indOrientacoes, setIndOrientacoes] = useState('');

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Permissão de troca de responsável: somente o criador!
  const podeTrocarResponsavel = !isEditing || (projetoExistente && canChangeResponsibles(currentUser, projetoExistente));

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);

    if (projetoExistente) {
      setNome(projetoExistente.nome || '');
      setDescricaoProblema(projetoExistente.descricaoProblema || '');
      setObjetivo(projetoExistente.objetivo || '');
      setArea(projetoExistente.area || SETORES_HOMOLOGADOS[0]);
      setPrioridade(projetoExistente.prioridade || 'Média');
      setResponsavelId(projetoExistente.responsavelId || currentUser.id);
      setDataInicio(projetoExistente.dataInicio || hojeStr);
      setPrazoFinal(projetoExistente.prazoFinal || '');
    } else {
      // Novo Projeto
      setNome('');
      setDescricaoProblema('');
      setObjetivo('');
      setArea(SETORES_HOMOLOGADOS[0]);
      setPrioridade('Média');
      setResponsavelId(currentUser.id);
      setDataInicio(hojeStr);
      setPrazoFinal('');

      // Indicador
      setIndNome('');
      setIndUnidade('%');
      setIndSentido('Menor é melhor');
      setIndLinhaBase('');
      setIndMeta('');
      setIndFrequencia('Semanal');
      setIndOrientacoes('');
    }
  }, [isOpen, projetoExistente, currentUser, hojeStr]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!nome.trim()) {
      setFormError('O nome do projeto é obrigatório.');
      return;
    }
    if (!descricaoProblema.trim()) {
      setFormError('A descrição do problema ou oportunidade é obrigatória.');
      return;
    }
    if (!objetivo.trim()) {
      setFormError('O objetivo do projeto é obrigatório.');
      return;
    }
    if (!prazoFinal) {
      setFormError('O prazo final do projeto é obrigatório.');
      return;
    }
    if (prazoFinal < dataInicio) {
      setFormError('O prazo final não pode ser anterior à data de início.');
      return;
    }

    // Validações do 1º Indicador (obrigatório na criação)
    if (!isEditing) {
      if (!indNome.trim()) {
        setFormError('Todo projeto deve ter pelo menos um indicador de resultado cadastrado.');
        return;
      }
      const bNum = Number(indLinhaBase);
      const mNum = Number(indMeta);
      if (isNaN(bNum) || isNaN(mNum)) {
        setFormError('Linha de base e meta devem ser números válidos.');
        return;
      }
      if (bNum === mNum) {
        setFormError('A meta não pode ser igual à linha de base (o cálculo do progresso ficaria indefinido).');
        return;
      }
    }

    const selectedUser = users.find(u => u.id === responsavelId);
    const respNome = selectedUser ? (selectedUser.name || selectedUser.username) : currentUser.name;
    const respEmail = selectedUser?.email || currentUser.email;

    setSaving(true);
    try {
      const res = await salvarProjetoPdca({
        projeto: {
          nome: nome.trim(),
          descricaoProblema: descricaoProblema.trim(),
          objetivo: objetivo.trim(),
          area,
          prioridade,
          responsavelId,
          responsavelNome: respNome,
          responsavelEmail: respEmail,
          dataInicio,
          prazoFinal
        },
        currentUser,
        isNew: !isEditing,
        projetoExistente: projetoExistente || undefined,
        primeiroIndicador: !isEditing ? {
          nome: indNome.trim(),
          unidade: indUnidade.trim(),
          sentido: indSentido,
          linhaDeBase: Number(indLinhaBase),
          meta: Number(indMeta),
          frequencia: indFrequencia,
          orientacoes: indOrientacoes.trim()
        } : undefined
      });

      if (!res.success) {
        setFormError(res.error || 'Falha ao salvar projeto.');
        setSaving(false);
        return;
      }

      onSuccess(res.projetoId);
      onClose();
    } catch (err: any) {
      setFormError(err?.message || 'Erro inesperado ao salvar projeto.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-6">
        {/* Cabeçalho do Modal */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <FolderKanban size={20} />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                {isEditing ? `Editar Projeto [${projetoExistente?.codigo}]` : 'Novo Projeto PDCA'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEditing ? 'Atualize as diretrizes do projeto' : 'Defina o objetivo, responsáveis e o primeiro indicador de meta'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 font-bold flex items-center gap-2">
              <AlertTriangle size={16} className="shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Nome do Projeto */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Nome do Projeto *
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Otimização do Tempo de Setup da Linha de Rebenefício"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          {/* Área / Setor e Prioridade */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Área / Setor *
              </label>
              <select
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-hidden"
              >
                {SETORES_HOMOLOGADOS.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Prioridade *
              </label>
              <select
                value={prioridade}
                onChange={(e) => setPrioridade(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-hidden"
              >
                <option value="Baixa">Baixa</option>
                <option value="Média">Média</option>
                <option value="Alta">Alta</option>
                <option value="Urgente">Urgente</option>
              </select>
            </div>
          </div>

          {/* Responsável Principal */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block font-bold text-slate-700 dark:text-slate-300">
                Responsável Principal *
              </label>
              {!podeTrocarResponsavel && (
                <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold flex items-center gap-1">
                  <Lock size={11} /> Somente o criador pode trocar o responsável
                </span>
              )}
            </div>

            <select
              value={responsavelId}
              disabled={!podeTrocarResponsavel}
              onChange={(e) => setResponsavelId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 disabled:opacity-60 disabled:cursor-not-allowed focus:outline-hidden"
            >
              {users.map(u => (
                <option key={u.id} value={u.id}>
                  {u.name || u.username} ({u.email || u.role})
                </option>
              ))}
            </select>
          </div>

          {/* Datas: Início e Prazo Final */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Data de Início *
              </label>
              <input
                type="date"
                required
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Prazo Final Previsto *
              </label>
              <input
                type="date"
                required
                value={prazoFinal}
                onChange={(e) => setPrazoFinal(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-hidden"
              />
            </div>
          </div>

          {/* Descrição do Problema ou Oportunidade */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Descrição do Problema ou Oportunidade *
            </label>
            <textarea
              required
              rows={3}
              placeholder="Descreva o contexto operacional, perdas observadas ou oportunidade de ganho..."
              value={descricaoProblema}
              onChange={(e) => setDescricaoProblema(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-hidden"
            />
          </div>

          {/* Objetivo */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Objetivo do Projeto *
            </label>
            <textarea
              required
              rows={2}
              placeholder="Qual o resultado esperado e impacto para a empresa..."
              value={objetivo}
              onChange={(e) => setObjetivo(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-hidden"
            />
          </div>

          {/* SEÇÃO INTEGRADA: 1º INDICADOR OBRIGATÓRIO (SOMENTE NA CRIAÇÃO) */}
          {!isEditing && (
            <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-50/30 dark:bg-emerald-950/20 space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-black text-xs uppercase tracking-wider">
                <Target size={16} />
                <span>1º Indicador de Resultado Obrigatório</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Todo projeto real necessita de pelo menos um indicador numérico com linha de base e meta definidas.
              </p>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nome do Indicador *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Tempo de Parada de Linha ou Índice de Avarias"
                  value={indNome}
                  onChange={(e) => setIndNome(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Unidade *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="%, kg, horas, sacas, R$"
                    value={indUnidade}
                    onChange={(e) => setIndUnidade(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Sentido *
                  </label>
                  <select
                    value={indSentido}
                    onChange={(e) => setIndSentido(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-hidden"
                  >
                    <option value="Menor é melhor">Menor é melhor (perdas, custos, tempo)</option>
                    <option value="Maior é melhor">Maior é melhor (produção, eficiência)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Frequência *
                  </label>
                  <select
                    value={indFrequencia}
                    onChange={(e) => setIndFrequencia(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-hidden"
                  >
                    <option value="Diária">Diária</option>
                    <option value="Semanal">Semanal</option>
                    <option value="Quinzenal">Quinzenal</option>
                    <option value="Mensal">Mensal</option>
                    <option value="Trimestral">Trimestral</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Linha de Base (Valor Inicial) *
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="Valor antes das melhorias"
                    value={indLinhaBase}
                    onChange={(e) => setIndLinhaBase(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Meta Alvo (Diferente da Base) *
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="Valor a ser atingido"
                    value={indMeta}
                    onChange={(e) => setIndMeta(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-hidden"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Botões do Rodapé */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold transition cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black uppercase tracking-wider shadow-md shadow-emerald-600/20 active:scale-95 transition cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Gravando...' : (isEditing ? 'Atualizar Projeto' : 'Criar Projeto e Salvar')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};


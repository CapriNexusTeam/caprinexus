// src/components/controleGoteiras/tabs/GoteirasSugestoesTab.tsx
// Aba Oficial de Sugestões e Melhorias do Módulo de Pluviometria e Goteiras

import React, { useState, useMemo } from 'react';
import { 
  Lightbulb, 
  Send, 
  Clock, 
  CheckCircle2, 
  Edit2, 
  Trash2, 
  Search, 
  Filter, 
  AlertCircle,
  Sparkles,
  Check,
  X,
  User,
  MapPin,
  Calendar,
  Layers,
  ShieldCheck,
  ChevronDown
} from 'lucide-react';
import { GoteiraSugestao, SugestaoStatus, GoteiraLogAcao } from '../types';
import { GoteirasSenhaModal, SENHA_MESTRE_GOTEIRAS } from '../components/GoteirasSenhaModal';
import { useNotify } from '../../../context/NotificationContext';
import { useAuth } from '../../../context/AuthContext';

interface GoteirasSugestoesTabProps {
  sugestoes: GoteiraSugestao[];
  onAddSugestao: (sugestao: Omit<GoteiraSugestao, 'id'> & { id?: string }) => Promise<void>;
  onUpdateSugestao: (id: string, updates: Partial<GoteiraSugestao>) => Promise<void>;
  onDeleteSugestao: (id: string) => Promise<void>;
  onBatchDeleteSugestoes: (ids: string[]) => Promise<void>;
  isLoading?: boolean;
  onRegistrarLog?: (acao: GoteiraLogAcao, titulo: string, id?: string, detalhes?: any) => Promise<void>;
}

// Sugestões de locais/áreas rápidas para o campo "Onde se aplica"
const ONDE_SE_APLICA_PRESETS = [
  'Aba Registro',
  'Painel de Análise',
  'Tela de Goteiras',
  'Pluviometria e Clima',
  'Histórico de Logs',
  'Exportação / Relatórios'
];

export const GoteirasSugestoesTab: React.FC<GoteirasSugestoesTabProps> = ({
  sugestoes,
  onAddSugestao,
  onUpdateSugestao,
  onDeleteSugestao,
  onBatchDeleteSugestoes,
  isLoading = false,
  onRegistrarLog
}) => {
  const { notify } = useNotify();
  const { user } = useAuth();
  const currentUserName = user?.username || user?.email || 'Operador';

  // Formulário de Nova Sugestão (No máximo 2 campos)
  const [sugestaoTexto, setSugestaoTexto] = useState('');
  const [ondeSeAplica, setOndeSeAplica] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Estados de Filtro e Pesquisa
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | SugestaoStatus>('TODOS');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modal de Edição (Somente para o próprio criador ou com senha mestre)
  const [editingSugestao, setEditingSugestao] = useState<GoteiraSugestao | null>(null);
  const [editTexto, setEditTexto] = useState('');
  const [editOndeSeAplica, setEditOndeSeAplica] = useState('');

  // Modal de Confirmação de Exclusão
  const [deleteConfirmModal, setDeleteConfirmModal] = useState<{
    isOpen: boolean;
    tipo: 'single' | 'batch' | 'limpar_aplicadas';
    targetId?: string;
    targetTitle?: string;
  }>({
    isOpen: false,
    tipo: 'single'
  });

  // Modal de Senha Mestre de Autorização
  const [senhaModalConfig, setSenhaModalConfig] = useState<{
    isOpen: boolean;
    acaoNome: string;
    descricao?: string;
    onSuccess: () => void | Promise<void>;
  }>({
    isOpen: false,
    acaoNome: '',
    onSuccess: () => {}
  });

  // Verifica se o usuário logado tem permissão para editar (próprio criador ou supervisor autorizado)
  const podeEditar = (item: GoteiraSugestao): boolean => {
    if (!item.criadoPor) return true;
    const itemAuthor = item.criadoPor.trim().toLowerCase();
    const cur = currentUserName.trim().toLowerCase();
    return itemAuthor === cur;
  };

  // Envio de Nova Sugestão
  const handleCriarSugestao = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!sugestaoTexto.trim()) {
      notify.warning('Por favor, escreva a sugestão ou melhoria.');
      return;
    }

    try {
      setIsSubmitting(true);
      const now = new Date();
      const dia = String(now.getDate()).padStart(2, '0');
      const mes = String(now.getMonth() + 1).padStart(2, '0');
      const ano = now.getFullYear();
      const horas = String(now.getHours()).padStart(2, '0');
      const minutos = String(now.getMinutes()).padStart(2, '0');

      const dataFormatada = `${dia}/${mes}/${ano}`;
      const horaFormatada = `${horas}:${minutos}`;
      const dataHoraIso = now.toISOString();

      const novaSugestao: Omit<GoteiraSugestao, 'id'> & { id?: string } = {
        sugestao: sugestaoTexto.trim(),
        ondeSeAplica: ondeSeAplica.trim() || 'Geral do Módulo',
        status: 'PENDENTE',
        criadoPor: currentUserName,
        data: dataFormatada,
        hora: horaFormatada,
        dataHoraIso
      };

      await onAddSugestao(novaSugestao);

      if (onRegistrarLog) {
        await onRegistrarLog(
          'SUGESTAO',
          `Nova sugestão registrada por ${currentUserName}: "${sugestaoTexto.trim().substring(0, 45)}..."`,
          undefined,
          { sugestao: sugestaoTexto.trim(), ondeSeAplica: novaSugestao.ondeSeAplica }
        );
      }

      setSugestaoTexto('');
      setOndeSeAplica('');
      notify.success('Sugestão enviada com sucesso!');
    } catch (err: any) {
      console.error('Erro ao enviar sugestão:', err);
      notify.error(`Erro ao registrar sugestão: ${err.message || 'Falha de conexão'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Abrir Modal de Edição com Verificação de Autoria
  const handleAbrirEdicao = (item: GoteiraSugestao) => {
    if (podeEditar(item)) {
      setEditingSugestao(item);
      setEditTexto(item.sugestao);
      setEditOndeSeAplica(item.ondeSeAplica);
    } else {
      // Usuário não é o criador -> solicita senha mestre
      setSenhaModalConfig({
        isOpen: true,
        acaoNome: `Editar Sugestão #${item.id} (Criada por ${item.criadoPor})`,
        descricao: 'Cada usuário pode editar somente a própria sugestão. Para editar a de outro colaborador, informe a senha de autorização do módulo.',
        onSuccess: () => {
          setEditingSugestao(item);
          setEditTexto(item.sugestao);
          setEditOndeSeAplica(item.ondeSeAplica);
        }
      });
    }
  };

  // Salvar Edição
  const handleSalvarEdicao = async () => {
    if (!editingSugestao) return;
    if (!editTexto.trim()) {
      notify.warning('O texto da sugestão não pode ficar em branco.');
      return;
    }

    try {
      await onUpdateSugestao(editingSugestao.id, {
        sugestao: editTexto.trim(),
        ondeSeAplica: editOndeSeAplica.trim() || 'Geral do Módulo',
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      });

      if (onRegistrarLog) {
        await onRegistrarLog(
          'SUGESTAO',
          `Sugestão #${editingSugestao.id} editada por ${currentUserName}`,
          editingSugestao.id,
          { antes: editingSugestao.sugestao, agora: editTexto.trim() }
        );
      }

      notify.success('Sugestão atualizada com sucesso!');
      setEditingSugestao(null);
    } catch (err: any) {
      notify.error(`Erro ao atualizar sugestão: ${err.message}`);
    }
  };

  // Alterar Status (PENDENTE ↔ APLICADO)
  const handleToggleStatus = async (item: GoteiraSugestao) => {
    const novoStatus: SugestaoStatus = item.status === 'PENDENTE' ? 'APLICADO' : 'PENDENTE';
    try {
      await onUpdateSugestao(item.id, {
        status: novoStatus,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      });

      if (onRegistrarLog) {
        await onRegistrarLog(
          'SUGESTAO',
          `Status da sugestão #${item.id} alterado para "${novoStatus}" por ${currentUserName}`,
          item.id,
          { de: item.status, para: novoStatus }
        );
      }

      notify.success(`Sugestão marcada como ${novoStatus === 'APLICADO' ? 'APLICADA ✓' : 'PENDENTE ⏳'}`);
    } catch (err: any) {
      notify.error(`Erro ao alterar status: ${err.message}`);
    }
  };

  // Confirmar Exclusão Individual
  const handleConfirmarExcluirIndividual = async () => {
    if (!deleteConfirmModal.targetId) return;
    const id = deleteConfirmModal.targetId;
    const item = sugestoes.find(s => s.id === id);

    try {
      await onDeleteSugestao(id);
      if (onRegistrarLog) {
        await onRegistrarLog(
          'SUGESTAO',
          `Sugestão #${id} excluída por ${currentUserName}`,
          id,
          { autorOriginal: item?.criadoPor, texto: item?.sugestao }
        );
      }
      setSelectedIds(prev => prev.filter(x => x !== id));
      notify.success('Sugestão excluída com sucesso!');
    } catch (err: any) {
      notify.error(`Erro ao excluir: ${err.message}`);
    } finally {
      setDeleteConfirmModal({ isOpen: false, tipo: 'single' });
    }
  };

  // Confirmar Exclusão em Lote
  const handleConfirmarExcluirLote = async () => {
    if (selectedIds.length === 0) return;
    try {
      await onBatchDeleteSugestoes(selectedIds);
      if (onRegistrarLog) {
        await onRegistrarLog(
          'SUGESTAO',
          `Exclusão em lote de ${selectedIds.length} sugestões por ${currentUserName}`,
          undefined,
          { totalExcluidas: selectedIds.length, ids: selectedIds }
        );
      }
      notify.success(`${selectedIds.length} sugestões foram excluídas.`);
      setSelectedIds([]);
    } catch (err: any) {
      notify.error(`Erro ao excluir em lote: ${err.message}`);
    } finally {
      setDeleteConfirmModal({ isOpen: false, tipo: 'batch' });
    }
  };

  // Limpar Todas as Sugestões Aplicadas
  const handleConfirmarLimparAplicadas = async () => {
    const aplicadasIds = sugestoes.filter(s => s.status === 'APLICADO').map(s => s.id);
    if (aplicadasIds.length === 0) {
      notify.info('Nenhuma sugestão com status APLICADO para limpar.');
      setDeleteConfirmModal({ isOpen: false, tipo: 'limpar_aplicadas' });
      return;
    }

    try {
      await onBatchDeleteSugestoes(aplicadasIds);
      if (onRegistrarLog) {
        await onRegistrarLog(
          'SUGESTAO',
          `Limpeza de sugestões tratadas: ${aplicadasIds.length} sugestões aplicadas foram removidas por ${currentUserName}`,
          undefined,
          { ids: aplicadasIds }
        );
      }
      setSelectedIds(prev => prev.filter(x => !aplicadasIds.includes(x)));
      notify.success(`${aplicadasIds.length} sugestões aplicadas foram limpas com sucesso!`);
    } catch (err: any) {
      notify.error(`Erro ao limpar sugestões: ${err.message}`);
    } finally {
      setDeleteConfirmModal({ isOpen: false, tipo: 'limpar_aplicadas' });
    }
  };

  // Filtragem e Busca
  const sugestoesFiltradas = useMemo(() => {
    return sugestoes.filter(s => {
      // Filtro de status
      if (statusFilter !== 'TODOS' && s.status !== statusFilter) {
        return false;
      }
      // Busca por texto livre, usuário ou onde se aplica
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const textoMatch = (s.sugestao || '').toLowerCase().includes(term);
        const ondeMatch = (s.ondeSeAplica || '').toLowerCase().includes(term);
        const autorMatch = (s.criadoPor || '').toLowerCase().includes(term);
        const dataMatch = (s.data || '').toLowerCase().includes(term);
        if (!textoMatch && !ondeMatch && !autorMatch && !dataMatch) {
          return false;
        }
      }
      return true;
    });
  }, [sugestoes, statusFilter, searchTerm]);

  // Contagens
  const totalPendentes = useMemo(() => sugestoes.filter(s => s.status === 'PENDENTE').length, [sugestoes]);
  const totalAplicadas = useMemo(() => sugestoes.filter(s => s.status === 'APLICADO').length, [sugestoes]);

  // Selecionar todos os visíveis
  const toggleSelectAll = () => {
    if (selectedIds.length === sugestoesFiltradas.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(sugestoesFiltradas.map(s => s.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6">
      {/* ========================================================================= */}
      {/* 1. FORMULÁRIO DE NOVA SUGESTÃO (Super Rápido & Sem Burocracia - Max 2 Campos) */}
      {/* ========================================================================= */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-sm relative overflow-hidden">
        {/* Glow de fundo */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-600 to-blue-600 text-white flex items-center justify-center shadow-md shadow-cyan-500/20 shrink-0">
              <Lightbulb size={20} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                Registrar Nova Sugestão ou Melhoria
                <span className="px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 text-[10px] font-bold">
                  Canal Direto
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Preencha sua ideia de forma simples e rápida. Usuário, data e hora são registrados automaticamente.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 rounded-xl border border-slate-200/70 dark:border-slate-700/60 text-xs">
            <User size={13} className="text-cyan-500" />
            <span className="text-slate-500 dark:text-slate-400">Registrando como:</span>
            <span className="font-extrabold text-slate-800 dark:text-slate-200 truncate max-w-[150px]">
              {currentUserName}
            </span>
          </div>
        </div>

        <form onSubmit={handleCriarSugestao} className="space-y-4">
          {/* Campo 1: Sugestão (Texto Livre) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between">
              <span>1. Sugestão / Ideia / Melhoria <span className="text-rose-500">*</span></span>
              <span className="text-[11px] font-normal text-slate-400">Texto livre e objetivo</span>
            </label>
            <textarea
              rows={3}
              value={sugestaoTexto}
              onChange={(e) => setSugestaoTexto(e.target.value)}
              placeholder="Ex: Preciso que seja adicionada uma opção para registrar o tipo de telha na aba Registro..."
              required
              className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-500 transition resize-y min-h-[80px]"
            />
          </div>

          {/* Campo 2: Onde se Aplica (Texto com Seletores Rápidos em Pílulas) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between">
              <span>2. Onde se Aplica</span>
              <span className="text-[11px] font-normal text-slate-400">Clique em um atalho ou digite livremente</span>
            </label>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={ondeSeAplica}
                onChange={(e) => setOndeSeAplica(e.target.value)}
                placeholder="Ex: Aba Registro, Painel de Pluviometria, Tela de Goteiras..."
                className="flex-1 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs sm:text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-500 transition"
              />

              <button
                type="submit"
                disabled={isSubmitting || !sugestaoTexto.trim()}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-extrabold text-xs sm:text-sm shadow-md shadow-cyan-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
              >
                <Send size={15} />
                <span>{isSubmitting ? 'Enviando...' : 'Enviar Sugestão'}</span>
              </button>
            </div>

            {/* Pílulas de Seleção Rápida */}
            <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">
                Atalhos rápidos:
              </span>
              {ONDE_SE_APLICA_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setOndeSeAplica(preset)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer border ${
                    ondeSeAplica === preset
                      ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border-cyan-500/40 ring-1 ring-cyan-500/30 font-bold'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </form>
      </div>

      {/* ========================================================================= */}
      {/* 2. BARRA DE CARDS DE RESUMO & FILTROS */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        {/* Card 1: Total */}
        <div 
          onClick={() => setStatusFilter('TODOS')}
          className={`p-4 rounded-2xl border transition cursor-pointer ${
            statusFilter === 'TODOS'
              ? 'bg-white dark:bg-slate-900 border-cyan-500/50 shadow-md ring-2 ring-cyan-500/20'
              : 'bg-white/80 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Total de Sugestões</span>
            <div className="w-7 h-7 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
              <Lightbulb size={14} />
            </div>
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
            {sugestoes.length}
          </div>
          <span className="text-[11px] text-slate-400">Registradas no módulo</span>
        </div>

        {/* Card 2: Pendentes (DESTAQUE VISUAL ÂMBAR) */}
        <div 
          onClick={() => setStatusFilter('PENDENTE')}
          className={`p-4 rounded-2xl border transition cursor-pointer relative overflow-hidden ${
            statusFilter === 'PENDENTE'
              ? 'bg-amber-500/10 border-amber-500 shadow-md ring-2 ring-amber-500/30'
              : 'bg-white/80 dark:bg-slate-900/60 border-amber-200/80 dark:border-amber-500/30 hover:border-amber-400'
          }`}
        >
          {totalPendentes > 0 && (
            <div className="absolute top-0 right-0 w-2 h-full bg-amber-500 animate-pulse" />
          )}
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
              <Clock size={14} className={totalPendentes > 0 ? 'animate-pulse' : ''} />
              Pendentes
            </span>
            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px] font-black">
              Aguardando
            </span>
          </div>
          <div className="mt-2 text-2xl font-black text-amber-600 dark:text-amber-400">
            {totalPendentes}
          </div>
          <span className="text-[11px] text-amber-700/70 dark:text-amber-400/70 font-medium">
            {totalPendentes === 1 ? '1 ideia aguardando aplicação' : `${totalPendentes} ideias aguardando aplicação`}
          </span>
        </div>

        {/* Card 3: Aplicadas */}
        <div 
          onClick={() => setStatusFilter('APLICADO')}
          className={`p-4 rounded-2xl border transition cursor-pointer ${
            statusFilter === 'APLICADO'
              ? 'bg-emerald-500/10 border-emerald-500 shadow-md ring-2 ring-emerald-500/30'
              : 'bg-white/80 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 size={14} />
              Aplicadas
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-[10px] font-black">
              Concluídas
            </span>
          </div>
          <div className="mt-2 text-2xl font-black text-emerald-600 dark:text-emerald-400">
            {totalAplicadas}
          </div>
          <span className="text-[11px] text-emerald-700/70 dark:text-emerald-400/70 font-medium">
            Implementadas com sucesso
          </span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. BARRA DE BUSCA E AÇÕES EM LOTE */}
      {/* ========================================================================= */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Campo de Busca */}
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Pesquisar por texto, onde se aplica, autor ou data..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-500"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Botões de Ações do Responsável */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {/* Botão de Excluir Selecionadas */}
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setDeleteConfirmModal({
                  isOpen: true,
                  tipo: 'batch',
                  targetTitle: `${selectedIds.length} sugestões selecionadas`
                });
              }}
              className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Trash2 size={14} />
              <span>Excluir ({selectedIds.length})</span>
            </button>
          )}

          {/* Botão para Limpar Sugestões Aplicadas */}
          {totalAplicadas > 0 && (
            <button
              type="button"
              onClick={() => {
                setDeleteConfirmModal({
                  isOpen: true,
                  tipo: 'limpar_aplicadas',
                  targetTitle: `todas as ${totalAplicadas} sugestões aplicadas`
                });
              }}
              className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
              title="Limpar sugestões que já foram implementadas"
            >
              <Trash2 size={14} className="text-slate-400" />
              <span>Limpar Tratadas</span>
            </button>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4. LISTA DE SUGESTÕES (Estilo Tabela Excel Dinâmica + Cards Mobile) */}
      {/* ========================================================================= */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm overflow-hidden">
        
        {/* Visualização em Tabela para Desktop e Tablets */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100/90 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 text-[11px] font-black uppercase text-slate-600 dark:text-slate-300 tracking-wider">
                <th className="p-3.5 w-10 text-center border-r border-slate-200 dark:border-slate-700">
                  <input
                    type="checkbox"
                    checked={sugestoesFiltradas.length > 0 && selectedIds.length === sugestoesFiltradas.length}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 rounded text-cyan-600 focus:ring-cyan-500 cursor-pointer"
                    aria-label="Selecionar todas"
                  />
                </th>
                <th className="p-3.5 w-32 border-r border-slate-200 dark:border-slate-700">
                  Data / Hora
                </th>
                <th className="p-3.5 w-36 border-r border-slate-200 dark:border-slate-700">
                  Usuário
                </th>
                <th className="p-3.5 border-r border-slate-200 dark:border-slate-700">
                  Sugestão
                </th>
                <th className="p-3.5 w-44 border-r border-slate-200 dark:border-slate-700">
                  Onde se Aplica
                </th>
                <th className="p-3.5 w-32 text-center border-r border-slate-200 dark:border-slate-700">
                  Status
                </th>
                <th className="p-3.5 w-24 text-center">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {sugestoesFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 mx-auto flex items-center justify-center mb-2">
                      <Lightbulb size={24} />
                    </div>
                    <p className="font-bold text-slate-600 dark:text-slate-300">
                      Nenhuma sugestão encontrada
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {searchTerm || statusFilter !== 'TODOS'
                        ? 'Tente ajustar os filtros ou a busca acima.'
                        : 'Utilize o formulário acima para registrar a primeira sugestão!'}
                    </p>
                  </td>
                </tr>
              ) : (
                sugestoesFiltradas.map((s) => {
                  const isPendente = s.status === 'PENDENTE';
                  const isSelected = selectedIds.includes(s.id);
                  const isCriador = podeEditar(s);

                  return (
                    <tr
                      key={s.id}
                      className={`transition-colors border-b border-slate-100 dark:border-slate-800/80 ${
                        isSelected
                          ? 'bg-cyan-500/10 dark:bg-cyan-500/15'
                          : isPendente
                          ? 'bg-amber-500/5 hover:bg-amber-500/10 dark:bg-amber-500/5 dark:hover:bg-amber-500/10'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      {/* Checkbox de Seleção */}
                      <td className="p-3 text-center border-r border-slate-200 dark:border-slate-800">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(s.id)}
                          className="w-4 h-4 rounded text-cyan-600 focus:ring-cyan-500 cursor-pointer"
                        />
                      </td>

                      {/* Data / Hora Automática */}
                      <td className="p-3 font-mono text-[11px] text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                        <div className="font-bold text-slate-800 dark:text-slate-100">{s.data}</div>
                        <div className="text-[10px] text-slate-400">{s.hora}</div>
                      </td>

                      {/* Usuário Criador Automático */}
                      <td className="p-3 border-r border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-1.5">
                          <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-black text-[10px] flex items-center justify-center shrink-0 uppercase">
                            {s.criadoPor?.charAt(0) || 'U'}
                          </div>
                          <span className="font-extrabold text-slate-800 dark:text-slate-200 truncate max-w-[120px]" title={s.criadoPor}>
                            {s.criadoPor}
                          </span>
                        </div>
                      </td>

                      {/* Sugestão (Texto Livre) */}
                      <td className="p-3 border-r border-slate-200 dark:border-slate-800 font-medium text-slate-900 dark:text-slate-100">
                        <div className="whitespace-pre-wrap leading-relaxed">
                          {s.sugestao}
                        </div>
                        {s.atualizadoEm && (
                          <div className="text-[10px] text-slate-400 mt-1 italic">
                            (Editado por {s.atualizadoPor || 'usuário'})
                          </div>
                        )}
                      </td>

                      {/* Onde se Aplica */}
                      <td className="p-3 border-r border-slate-200 dark:border-slate-800">
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-mono text-[11px] font-bold">
                          {s.ondeSeAplica || 'Geral'}
                        </span>
                      </td>

                      {/* Status com Destaque Visual */}
                      <td className="p-3 text-center border-r border-slate-200 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(s)}
                          title="Clique para alternar o status (Pendente ↔ Aplicado)"
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-black text-[11px] transition-all shadow-xs cursor-pointer active:scale-95 ${
                            isPendente
                              ? 'bg-amber-500 text-slate-950 ring-2 ring-amber-400/50 hover:bg-amber-400'
                              : 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 hover:bg-emerald-500'
                          }`}
                        >
                          {isPendente ? (
                            <>
                              <Clock size={12} className="animate-spin" />
                              <span>PENDENTE</span>
                            </>
                          ) : (
                            <>
                              <Check size={12} />
                              <span>APLICADO</span>
                            </>
                          )}
                        </button>
                      </td>

                      {/* Ações (Editar se for o criador ou senha / Excluir individual) */}
                      <td className="p-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {/* Botão de Edição */}
                          <button
                            type="button"
                            onClick={() => handleAbrirEdicao(s)}
                            title={isCriador ? 'Editar sua sugestão' : 'Editar sugestão (requer autorização)'}
                            className={`p-1.5 rounded-lg transition cursor-pointer ${
                              isCriador
                                ? 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-cyan-600'
                                : 'text-slate-400 hover:bg-amber-500/10 hover:text-amber-500'
                            }`}
                          >
                            <Edit2 size={14} />
                          </button>

                          {/* Botão de Excluir */}
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteConfirmModal({
                                isOpen: true,
                                tipo: 'single',
                                targetId: s.id,
                                targetTitle: `sugestão de ${s.criadoPor}`
                              });
                            }}
                            title="Excluir sugestão"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Visualização em Cards para Mobile */}
        <div className="sm:hidden divide-y divide-slate-100 dark:divide-slate-800">
          {sugestoesFiltradas.length === 0 ? (
            <div className="p-6 text-center text-slate-400">
              <Lightbulb size={24} className="mx-auto mb-2 text-cyan-500" />
              <p className="font-bold text-sm text-slate-600 dark:text-slate-300">
                Nenhuma sugestão encontrada
              </p>
            </div>
          ) : (
            sugestoesFiltradas.map((s) => {
              const isPendente = s.status === 'PENDENTE';
              const isCriador = podeEditar(s);

              return (
                <div
                  key={s.id}
                  className={`p-4 space-y-3 ${
                    isPendente ? 'bg-amber-500/5' : ''
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-[10px] flex items-center justify-center uppercase">
                        {s.criadoPor?.charAt(0) || 'U'}
                      </div>
                      <span className="font-extrabold text-slate-900 dark:text-white">
                        {s.criadoPor}
                      </span>
                    </div>

                    <div className="text-[11px] font-mono text-slate-400">
                      {s.data} às {s.hora}
                    </div>
                  </div>

                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                    {s.sugestao}
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-600 dark:text-slate-300 font-bold">
                      {s.ondeSeAplica || 'Geral'}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleToggleStatus(s)}
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-black ${
                        isPendente
                          ? 'bg-amber-500 text-slate-950 ring-1 ring-amber-400'
                          : 'bg-emerald-600 text-white'
                      }`}
                    >
                      {isPendente ? 'PENDENTE' : 'APLICADO'}
                    </button>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleAbrirEdicao(s)}
                      className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center gap-1"
                    >
                      <Edit2 size={12} />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteConfirmModal({
                          isOpen: true,
                          tipo: 'single',
                          targetId: s.id,
                          targetTitle: `sugestão de ${s.criadoPor}`
                        });
                      }}
                      className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center gap-1"
                    >
                      <Trash2 size={12} />
                      Excluir
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 5. MODAL DE EDIÇÃO DE SUGESTÃO */}
      {/* ========================================================================= */}
      {editingSugestao && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden my-auto p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Edit2 size={18} className="text-cyan-500" />
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Editar Sugestão
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingSugestao(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  1. Sugestão
                </label>
                <textarea
                  rows={4}
                  value={editTexto}
                  onChange={(e) => setEditTexto(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  2. Onde se Aplica
                </label>
                <input
                  type="text"
                  value={editOndeSeAplica}
                  onChange={(e) => setEditOndeSeAplica(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditingSugestao(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSalvarEdicao}
                className="px-5 py-2 rounded-xl text-xs font-extrabold bg-cyan-600 hover:bg-cyan-500 text-white shadow-md cursor-pointer"
              >
                Salvar Alterações
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. MODAL DE CONFIRMAÇÃO DE EXCLUSÃO DEFINITIVA */}
      {/* ========================================================================= */}
      {deleteConfirmModal.isOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 mx-auto flex items-center justify-center">
              <AlertCircle size={28} />
            </div>

            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Confirmar Exclusão
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Deseja realmente excluir definitivamente {deleteConfirmModal.targetTitle || 'esta sugestão'}?
              </p>
              <p className="text-[11px] text-rose-600 dark:text-rose-400 font-bold mt-2">
                Esta ação não poderá ser desfeita.
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmModal({ isOpen: false, tipo: 'single' })}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (deleteConfirmModal.tipo === 'single') {
                    handleConfirmarExcluirIndividual();
                  } else if (deleteConfirmModal.tipo === 'batch') {
                    handleConfirmarExcluirLote();
                  } else if (deleteConfirmModal.tipo === 'limpar_aplicadas') {
                    handleConfirmarLimparAplicadas();
                  }
                }}
                className="px-5 py-2 rounded-xl text-xs font-extrabold bg-rose-600 hover:bg-rose-500 text-white shadow-md shadow-rose-500/20 cursor-pointer"
              >
                Sim, Excluir Definitivamente
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 7. MODAL DE SENHA MESTRE DE AUTORIZAÇÃO */}
      {/* ========================================================================= */}
      <GoteirasSenhaModal
        isOpen={senhaModalConfig.isOpen}
        onClose={() => setSenhaModalConfig(prev => ({ ...prev, isOpen: false }))}
        onSuccess={senhaModalConfig.onSuccess}
        acaoNome={senhaModalConfig.acaoNome}
        descricao={senhaModalConfig.descricao}
        onLogTentativa={async (sucesso, acaoNome) => {
          if (onRegistrarLog) {
            await onRegistrarLog(
              'SEGURANCA',
              `Autenticação por senha mestre para "${acaoNome}": ${sucesso ? 'AUTORIZADO' : 'NEGADO'}`,
              undefined,
              { usuario: currentUserName, sucesso }
            );
          }
        }}
      />
    </div>
  );
};

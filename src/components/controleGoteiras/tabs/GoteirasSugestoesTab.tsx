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
  Plus,
  Check,
  X,
  User,
  AlertCircle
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
  isNovaModalOpen?: boolean;
  onOpenNovaModal?: () => void;
  onCloseNovaModal?: () => void;
}

// Áreas reais do módulo para o campo "Onde se Aplica" (Item 11)
const ONDE_SE_APLICA_PRESETS = [
  'Painel de Análise',
  'Registro de Goteiras',
  'Pluviometria e Clima',
  'Histórico de Logs',
  'Exportação e Relatórios'
];

// Helper oficial para formatação brasileira de Data e Hora: DD/MM/AAAA — HH:mm (Item 21)
export const formatarDataHoraBR = (data?: string, hora?: string): string => {
  if (!data && !hora) return '-';
  
  let dataFormatada = data || '';
  // Se estiver no formato americano YYYY-MM-DD
  if (dataFormatada.includes('-')) {
    const parts = dataFormatada.split('-');
    if (parts.length === 3 && parts[0].length === 4) {
      dataFormatada = `${parts[2].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[0]}`;
    }
  }

  // Se veio como ISO string tipo 2026-10-02T12:30:00...
  if (data && data.includes('T')) {
    try {
      const d = new Date(data);
      if (!isNaN(d.getTime())) {
        const dia = String(d.getDate()).padStart(2, '0');
        const mes = String(d.getMonth() + 1).padStart(2, '0');
        const ano = d.getFullYear();
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        return `${dia}/${mes}/${ano} — ${hh}:${mm}`;
      }
    } catch {}
  }

  const horaFormatada = hora ? (hora.length > 5 ? hora.slice(0, 5) : hora) : '';
  if (dataFormatada && horaFormatada) {
    return `${dataFormatada} — ${horaFormatada}`;
  }
  return dataFormatada || horaFormatada || '-';
};

export const GoteirasSugestoesTab: React.FC<GoteirasSugestoesTabProps> = ({
  sugestoes,
  onAddSugestao,
  onUpdateSugestao,
  onDeleteSugestao,
  onBatchDeleteSugestoes,
  isLoading = false,
  onRegistrarLog,
  isNovaModalOpen,
  onOpenNovaModal,
  onCloseNovaModal
}) => {
  const { notify } = useNotify();
  const { user } = useAuth();
  const currentUserName = user?.username || user?.email || 'Operador';

  // Controle de abertura do Modal de Nova Sugestão (Item 7 e Item 11)
  const [internalNovaModalOpen, setInternalNovaModalOpen] = useState(false);
  const isModalOpen = isNovaModalOpen !== undefined ? isNovaModalOpen : internalNovaModalOpen;

  const handleOpenModal = () => {
    if (onOpenNovaModal) onOpenNovaModal();
    setInternalNovaModalOpen(true);
  };

  const handleCloseModal = () => {
    if (onCloseNovaModal) onCloseNovaModal();
    setInternalNovaModalOpen(false);
  };

  // Formulário de Nova Sugestão
  const [sugestaoTexto, setSugestaoTexto] = useState('');
  const [ondeSeAplica, setOndeSeAplica] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Estados de Filtro e Pesquisa (Item 9)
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

  // Verifica se o usuário logado tem permissão para editar
  const podeEditar = (item: GoteiraSugestao): boolean => {
    if (!item.criadoPor) return true;
    const itemAuthor = item.criadoPor.trim().toLowerCase();
    const cur = currentUserName.trim().toLowerCase();
    return itemAuthor === cur;
  };

  // Envio de Nova Sugestão no Pop-up (Item 7 e 11)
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
          'Sugestão criada',
          undefined,
          `Sugestão: "${sugestaoTexto.trim().substring(0, 50)}..." | Onde: ${novaSugestao.ondeSeAplica}`
        );
      }

      setSugestaoTexto('');
      setOndeSeAplica('');
      handleCloseModal();
      notify.success('Sugestão registrada com sucesso!');
    } catch (err: any) {
      console.error('Erro ao enviar sugestão:', err);
      notify.error(`Erro ao registrar sugestão: ${err.message || 'Falha de conexão'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Abrir Modal de Edição
  const handleAbrirEdicao = (item: GoteiraSugestao) => {
    if (podeEditar(item)) {
      setEditingSugestao(item);
      setEditTexto(item.sugestao);
      setEditOndeSeAplica(item.ondeSeAplica);
    } else {
      setSenhaModalConfig({
        isOpen: true,
        acaoNome: `Editar Sugestão #${item.id}`,
        descricao: 'Cada usuário pode editar sua própria sugestão. Para editar a de outro colaborador, informe a senha do módulo.',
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
          'Sugestão editada',
          editingSugestao.id,
          `Sugestão #${editingSugestao.id} alterada: "${editTexto.trim().substring(0, 45)}..."`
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
          novoStatus === 'APLICADO' ? 'Sugestão marcada como aplicada' : 'Sugestão marcada como pendente',
          item.id,
          `Sugestão #${item.id} agora está ${novoStatus}`
        );
      }

      notify.success(`Sugestão marcada como ${novoStatus === 'APLICADO' ? 'APLICADA ✓' : 'PENDENTE'}`);
    } catch (err: any) {
      notify.error(`Erro ao alterar status: ${err.message}`);
    }
  };

  // Confirmar Exclusão Individual
  const handleConfirmarExcluirIndividual = async () => {
    if (!deleteConfirmModal.targetId) return;
    const id = deleteConfirmModal.targetId;

    try {
      await onDeleteSugestao(id);
      if (onRegistrarLog) {
        await onRegistrarLog(
          'SUGESTAO',
          'Registro excluído',
          id,
          `Sugestão #${id} removida do sistema`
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
          'Registro excluído',
          undefined,
          `Exclusão em lote de ${selectedIds.length} sugestões`
        );
      }
      notify.success(`${selectedIds.length} sugestões excluídas.`);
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
          'Registro excluído',
          undefined,
          `${aplicadasIds.length} sugestões aplicadas foram limpas`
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

  // Filtragem e Busca (Item 9: texto, onde se aplica, autor, data)
  const sugestoesFiltradas = useMemo(() => {
    return sugestoes.filter(s => {
      if (statusFilter !== 'TODOS' && s.status !== statusFilter) {
        return false;
      }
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
    <div className="space-y-4">
      {/* ========================================================================= */}
      {/* 1. CARDS DE RESUMO: TODAS | PENDENTES | APLICADAS (Item 8 e 12: Fundo Sólido/Opaco, Sem Destaque Amarelo) */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Card 1: Todas */}
        <div 
          onClick={() => setStatusFilter('TODOS')}
          className={`p-3.5 rounded-2xl border transition cursor-pointer select-none bg-white dark:bg-slate-900 ${
            statusFilter === 'TODOS'
              ? 'border-cyan-500 shadow-sm ring-1 ring-cyan-500/30'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Todas</span>
            <div className="w-6 h-6 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
              <Lightbulb size={13} />
            </div>
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-slate-900 dark:text-white">
            {sugestoes.length}
          </div>
          <span className="text-[10px] text-slate-400 block mt-0.5">Total registrado</span>
        </div>

        {/* Card 2: Pendentes (Fundo sólido/opaco, sem borda/animação amarela na lateral - Item 8 e Item 12) */}
        <div 
          onClick={() => setStatusFilter('PENDENTE')}
          className={`p-3.5 rounded-2xl border transition cursor-pointer select-none bg-white dark:bg-slate-900 ${
            statusFilter === 'PENDENTE'
              ? 'border-amber-500 shadow-sm ring-1 ring-amber-500/30'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
              <Clock size={13} />
              Pendentes
            </span>
            <span className="px-1.5 py-0.2 rounded-md bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
              {totalPendentes}
            </span>
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-amber-600 dark:text-amber-400">
            {totalPendentes}
          </div>
          <span className="text-[10px] text-slate-400 block mt-0.5">Aguardando aplicação</span>
        </div>

        {/* Card 3: Aplicadas */}
        <div 
          onClick={() => setStatusFilter('APLICADO')}
          className={`p-3.5 rounded-2xl border transition cursor-pointer select-none bg-white dark:bg-slate-900 ${
            statusFilter === 'APLICADO'
              ? 'border-emerald-500 shadow-sm ring-1 ring-emerald-500/30'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 size={13} />
              Aplicadas
            </span>
            <span className="px-1.5 py-0.2 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">
              {totalAplicadas}
            </span>
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {totalAplicadas}
          </div>
          <span className="text-[10px] text-slate-400 block mt-0.5">Implementadas</span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. BARRA DE PESQUISA, BOTÃO NOVA SUGESTÃO E AÇÕES (Item 7, 9) */}
      {/* ========================================================================= */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2.5 sm:p-3 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        {/* Campo de Pesquisa: texto | onde se aplica | autor | data (Item 9) */}
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Pesquisar por texto, onde se aplica, autor ou data..."
            className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {/* Botão Nova Sugestão (+) e Ações */}
        <div className="flex items-center gap-2 shrink-0 justify-end">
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
              className="px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 hover:bg-rose-100 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
            >
              <Trash2 size={13} />
              <span>Excluir ({selectedIds.length})</span>
            </button>
          )}

          {/* Botão Limpar Tratadas */}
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
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
              title="Limpar sugestões já implementadas"
            >
              <Trash2 size={13} className="text-slate-400" />
              <span>Limpar Tratadas</span>
            </button>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. TABELA DE SUGESTÕES (Item 10: Cabeçalhos Centralizados, Menores e com Divisórias) */}
      {/* ========================================================================= */}
      <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-xs overflow-hidden">
        {/* Desktop / Tablet Table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse border border-slate-300 dark:border-slate-700">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700 text-[10px] font-black uppercase text-slate-600 dark:text-slate-300 tracking-wider">
                <th className="p-2.5 w-10 text-center border-r border-slate-300 dark:border-slate-700">
                  <input
                    type="checkbox"
                    checked={sugestoesFiltradas.length > 0 && selectedIds.length === sugestoesFiltradas.length}
                    onChange={toggleSelectAll}
                    className="w-3.5 h-3.5 rounded text-cyan-600 focus:ring-cyan-500 cursor-pointer"
                    aria-label="Selecionar todas"
                  />
                </th>
                <th className="p-2.5 w-32 text-center border-r border-slate-300 dark:border-slate-700">
                  Data
                </th>
                <th className="p-2.5 w-36 text-center border-r border-slate-300 dark:border-slate-700">
                  Usuário
                </th>
                <th className="p-2.5 text-center border-r border-slate-300 dark:border-slate-700">
                  Sugestão
                </th>
                <th className="p-2.5 w-44 text-center border-r border-slate-300 dark:border-slate-700">
                  Onde se Aplica
                </th>
                <th className="p-2.5 w-32 text-center border-r border-slate-300 dark:border-slate-700">
                  Status
                </th>
                <th className="p-2.5 w-24 text-center">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    <div className="w-6 h-6 rounded-full border-2 border-cyan-500 border-t-transparent animate-spin mx-auto mb-2" />
                    <span>Carregando sugestões...</span>
                  </td>
                </tr>
              ) : sugestoesFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 mx-auto flex items-center justify-center mb-2">
                      <Lightbulb size={20} />
                    </div>
                    <p className="font-bold text-slate-600 dark:text-slate-300">
                      Nenhuma sugestão encontrada
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {searchTerm || statusFilter !== 'TODOS'
                        ? 'Tente ajustar os filtros ou a busca acima.'
                        : 'Clique no botão "+" para registrar a primeira!'}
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
                      className={`transition-colors border-b border-slate-200 dark:border-slate-800 ${
                        isSelected
                          ? 'bg-cyan-500/10 dark:bg-cyan-500/15'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="p-2 text-center border-r border-slate-200 dark:border-slate-800">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(s.id)}
                          className="w-3.5 h-3.5 rounded text-cyan-600 focus:ring-cyan-500 cursor-pointer"
                        />
                      </td>

                      {/* Data (Item 21: DD/MM/AAAA — HH:mm) */}
                      <td className="p-2 font-mono text-[11px] text-slate-600 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800 text-center whitespace-nowrap">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {formatarDataHoraBR(s.data, s.hora)}
                        </span>
                      </td>

                      {/* Usuário (Item 18: Somente nome, sem avatar/inicial) */}
                      <td className="p-2 border-r border-slate-200 dark:border-slate-800 text-center">
                        <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs truncate max-w-[120px] block mx-auto" title={s.criadoPor}>
                          {s.criadoPor}
                        </span>
                      </td>

                      {/* Sugestão */}
                      <td className="p-2.5 border-r border-slate-200 dark:border-slate-800 font-medium text-slate-900 dark:text-slate-100 text-xs leading-relaxed break-words">
                        <div className="whitespace-pre-wrap">{s.sugestao}</div>
                        {s.atualizadoEm && (
                          <div className="text-[9px] text-slate-400 mt-0.5 italic">
                            (Editado por {s.atualizadoPor || 'usuário'})
                          </div>
                        )}
                      </td>

                      {/* Onde se Aplica (Item 19: Mesma hierarquia visual dos demais campos, sem destaque exagerado) */}
                      <td className="p-2 border-r border-slate-200 dark:border-slate-800 text-center text-xs text-slate-700 dark:text-slate-300">
                        {s.ondeSeAplica || 'Geral'}
                      </td>

                      {/* Status */}
                      <td className="p-2 text-center border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(s)}
                          title="Clique para alternar status (Pendente ↔ Aplicado)"
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold text-[10px] transition-all cursor-pointer ${
                            isPendente
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${isPendente ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                          <span>{isPendente ? 'Pendente' : 'Aplicada'}</span>
                        </button>
                      </td>

                      {/* Ações */}
                      <td className="p-2 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleAbrirEdicao(s)}
                            title={isCriador ? 'Editar sua sugestão' : 'Editar sugestão (requer autorização)'}
                            className="p-1 rounded-lg text-slate-500 hover:text-cyan-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                          >
                            <Edit2 size={13} />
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
                            title="Excluir sugestão"
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                          >
                            <Trash2 size={13} />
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

        {/* Mobile View: Cards Compactos com Divisórias Claras */}
        <div className="sm:hidden divide-y divide-slate-200 dark:divide-slate-800">
          {sugestoesFiltradas.length === 0 ? (
            <div className="p-6 text-center text-slate-400">
              <Lightbulb size={20} className="mx-auto mb-1.5 text-cyan-500" />
              <p className="font-bold text-xs text-slate-600 dark:text-slate-300">
                Nenhuma sugestão encontrada
              </p>
            </div>
          ) : (
            sugestoesFiltradas.map((s) => {
              const isPendente = s.status === 'PENDENTE';

              return (
                <div key={s.id} className="p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    {/* Usuário (Item 18: Somente nome, sem avatar/inicial) */}
                    <span className="font-bold text-slate-900 dark:text-white text-xs">
                      {s.criadoPor}
                    </span>
                    {/* Data (Item 21: DD/MM/AAAA — HH:mm) */}
                    <div className="text-[10px] font-mono text-slate-400">
                      {formatarDataHoraBR(s.data, s.hora)}
                    </div>
                  </div>

                  <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                    {s.sugestao}
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800 text-xs">
                    {/* Onde se Aplica (Item 19: Mesma hierarquia visual dos demais campos) */}
                    <span className="text-xs text-slate-600 dark:text-slate-400">
                      {s.ondeSeAplica || 'Geral'}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleToggleStatus(s)}
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        isPendente
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${isPendente ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                      <span>{isPendente ? 'Pendente' : 'Aplicada'}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleAbrirEdicao(s)}
                      className="px-2 py-0.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center gap-1"
                    >
                      <Edit2 size={11} />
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
                      className="px-2 py-0.5 rounded-lg text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center gap-1"
                    >
                      <Trash2 size={11} />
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
      {/* 4. POP-UP DE NOVA SUGESTÃO (Item 7 e Item 11) */}
      {/* ========================================================================= */}
      {isModalOpen && (
        <div 
          className="fixed inset-0 z-[100000] flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseModal();
          }}
          role="dialog"
          aria-modal="true"
        >
          <div 
            className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabeçalho do Pop-up (Item 11: REGISTRE NOVA SUGESTÃO OU MELHORIA, sem canal direto, sem registrado como) */}
            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
                  <Lightbulb size={20} />
                </div>
                <h3 className="text-sm sm:text-base font-black tracking-wide text-slate-900 dark:text-white uppercase">
                  REGISTRE NOVA SUGESTÃO OU MELHORIA
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Formulário no Pop-up (Item 11) */}
            <form onSubmit={handleCriarSugestao} className="p-5 sm:p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1">
              {/* Campo 1: Sugestão / Ideia / Melhoria (com exemplo de preenchimento mantido) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Sugestão / Ideia / Melhoria <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={4}
                  value={sugestaoTexto}
                  onChange={(e) => setSugestaoTexto(e.target.value)}
                  placeholder="Ex: Preciso que seja adicionada uma opção para registrar o tipo de telha na aba Registro..."
                  required
                  autoFocus
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs sm:text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-500 transition resize-y min-h-[90px]"
                />
              </div>

              {/* Campo 2: Onde se Aplica (com atalhos rápidos das áreas reais) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Onde se Aplica
                </label>
                <input
                  type="text"
                  value={ondeSeAplica}
                  onChange={(e) => setOndeSeAplica(e.target.value)}
                  placeholder="Ex: Painel de Análise, Registro de Goteiras, Pluviometria e Clima..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs sm:text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-500 transition"
                />

                {/* Atalhos Rápidos das Áreas Reais do Módulo (Item 11) */}
                <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-0.5">
                    Atalhos:
                  </span>
                  {ONDE_SE_APLICA_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setOndeSeAplica(preset)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer border ${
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

              {/* Botões de Ação do Pop-up */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !sugestaoTexto.trim()}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-black text-xs shadow-md shadow-cyan-600/20 active:scale-95 transition-all flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Send size={13} />
                  <span>{isSubmitting ? 'Enviando...' : 'Enviar Sugestão'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. MODAL DE EDIÇÃO DE SUGESTÃO */}
      {/* ========================================================================= */}
      {editingSugestao && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden my-auto p-5 sm:p-6 space-y-4">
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
      {/* 6. MODAL DE CONFIRMAÇÃO DE EXCLUSÃO */}
      {/* ========================================================================= */}
      {deleteConfirmModal.isOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-2xl text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-500 mx-auto flex items-center justify-center">
              <AlertCircle size={24} />
            </div>
            <h3 className="text-base font-black text-slate-900 dark:text-white">
              Confirmar Exclusão
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Deseja realmente excluir {deleteConfirmModal.targetTitle || 'este registro'}? Esta ação não pode ser desfeita.
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmModal({ isOpen: false, tipo: 'single' })}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (deleteConfirmModal.tipo === 'single') handleConfirmarExcluirIndividual();
                  else if (deleteConfirmModal.tipo === 'batch') handleConfirmarExcluirLote();
                  else if (deleteConfirmModal.tipo === 'limpar_aplicadas') handleConfirmarLimparAplicadas();
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-md cursor-pointer"
              >
                Sim, Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Senha Mestre de Autorização */}
      <GoteirasSenhaModal
        isOpen={senhaModalConfig.isOpen}
        onClose={() => setSenhaModalConfig(prev => ({ ...prev, isOpen: false }))}
        onSuccess={senhaModalConfig.onSuccess}
        acaoNome={senhaModalConfig.acaoNome}
        descricao={senhaModalConfig.descricao}
      />
    </div>
  );
};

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
  Copy,
  X, 
  User, 
  AlertCircle,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { GoteiraSugestao, SugestaoStatus, GoteiraLogAcao } from '../types';
import { GoteirasSenhaModal, SENHA_MESTRE_GOTEIRAS } from '../components/GoteirasSenhaModal';
import { useNotify } from '../../../context/NotificationContext';
import { useAuth } from '../../../context/AuthContext';
import { isMasterAdmin } from '../../../rbac';

interface GoteirasSugestoesTabProps {
  sugestoes: GoteiraSugestao[];
  onAddSugestao: (sugestao: Omit<GoteiraSugestao, 'id'> & { id?: string }) => Promise<void>;
  onUpdateSugestao: (id: string, updates: Partial<GoteiraSugestao>) => Promise<void>;
  onDeleteSugestao: (id: string) => Promise<void>;
  onBatchDeleteSugestoes: (ids: string[]) => Promise<void>;
  isLoading?: boolean;
  onRegistrarLog?: (acao: GoteiraLogAcao, titulo: string, id?: string, detalhes?: any) => Promise<void>;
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
  onRegistrarLog
}) => {
  const { notify } = useNotify();
  const { user } = useAuth();
  const currentUserName = user?.username || user?.email || 'Operador';

  // Estados de Filtro e Pesquisa (Item 9)
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | SugestaoStatus>('TODOS');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modal de Edição (Somente para o próprio criador ou com senha mestre)
  const [editingSugestao, setEditingSugestao] = useState<GoteiraSugestao | null>(null);
  const [editTexto, setEditTexto] = useState('');
  const [editOndeSeAplica, setEditOndeSeAplica] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopiarSugestao = async (texto: string, id: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2500);
      notify.success('Sugestão copiada para a área de transferência!');
    } catch (err) {
      console.error('Falha ao copiar:', err);
      notify.error('Não foi possível copiar o texto da sugestão.');
    }
  };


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


  // Abrir Modal de Edição (Exigir obrigatoriamente a senha mestra para editar)
  const handleAbrirEdicao = (item: GoteiraSugestao) => {
    setSenhaModalConfig({
      isOpen: true,
      acaoNome: `Editar Sugestão #${item.id}`,
      descricao: 'Informe a senha de autorização do módulo para editar os dados desta sugestão.',
      onSuccess: () => {
        setEditingSugestao(item);
        setEditTexto(item.sugestao);
        setEditOndeSeAplica(item.ondeSeAplica);
      }
    });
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

  // Alterar Status (PENDENTE ↔ APLICADO) (EXCLUSIVO ADM MASTER)
  const handleToggleStatus = async (item: GoteiraSugestao) => {
    if (!isMasterAdmin(user)) {
      notify.warning('Apenas o usuário Wilianjcr tem permissão para alterar o status das sugestões.');
      return;
    }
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

  // Exclusão Individual com Senha Obrigatória
  const handleSolicitarExcluirIndividual = (item: GoteiraSugestao) => {
    setSenhaModalConfig({
      isOpen: true,
      acaoNome: `Excluir Sugestão #${item.id}`,
      descricao: 'Informe a senha de autorização do módulo para excluir esta sugestão.',
      onSuccess: async () => {
        try {
          await onDeleteSugestao(item.id);
          if (onRegistrarLog) {
            await onRegistrarLog(
              'SUGESTAO',
              'Registro excluído',
              item.id,
              `Sugestão #${item.id} removida do sistema`
            );
          }
          setSelectedIds(prev => prev.filter(x => x !== item.id));
          notify.success('Sugestão excluída com sucesso!');
        } catch (err: any) {
          notify.error(`Erro ao excluir: ${err.message}`);
        }
      }
    });
  };

  // Exclusão em Lote com Senha Obrigatória
  const handleSolicitarExcluirLote = () => {
    if (selectedIds.length === 0) return;
    setSenhaModalConfig({
      isOpen: true,
      acaoNome: `Excluir ${selectedIds.length} sugestões`,
      descricao: `Informe a senha de autorização do módulo para excluir as ${selectedIds.length} sugestões selecionadas.`,
      onSuccess: async () => {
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
        }
      }
    });
  };

  // Limpar Todas as Sugestões Aplicadas com Senha Obrigatória
  const handleSolicitarLimparAplicadas = () => {
    const aplicadasIds = sugestoes.filter(s => s.status === 'APLICADO').map(s => s.id);
    if (aplicadasIds.length === 0) {
      notify.info('Nenhuma sugestão com status APLICADO para limpar.');
      return;
    }

    setSenhaModalConfig({
      isOpen: true,
      acaoNome: `Limpar ${aplicadasIds.length} sugestões aplicadas`,
      descricao: 'Informe a senha de autorização do módulo para excluir definitivamente as sugestões aplicadas.',
      onSuccess: async () => {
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
        }
      }
    });
  };

  // Paginação da lista de sugestões (Item 5: até 10 registros por página)
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Filtragem e Busca (Item 9: texto, onde se aplica, autor, data) com ordenação estrita mais recente primeiro (Item 5)
  const sugestoesFiltradas = useMemo(() => {
    const list = sugestoes.filter(s => {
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

    const toTimestamp = (s: GoteiraSugestao): number => {
      if (s.dataHoraIso) {
        const t = new Date(s.dataHoraIso).getTime();
        if (!isNaN(t)) return t;
      }
      if (s.data) {
        if (s.data.includes('T')) {
          const t = new Date(s.data).getTime();
          if (!isNaN(t)) return t;
        }
        if (s.data.includes('-')) {
          const dStr = `${s.data}T${s.hora ? (s.hora.length === 5 ? s.hora + ':00' : s.hora) : '00:00:00'}`;
          const t = new Date(dStr).getTime();
          if (!isNaN(t)) return t;
        }
        if (s.data.includes('/')) {
          const parts = s.data.split('/');
          if (parts.length === 3) {
            const [d, m, y] = parts;
            const dStr = `${y}-${m}-${d}T${s.hora ? (s.hora.length === 5 ? s.hora + ':00' : s.hora) : '00:00:00'}`;
            const t = new Date(dStr).getTime();
            if (!isNaN(t)) return t;
          }
        }
      }
      return 0;
    };

    return list.sort((a, b) => {
      const diff = toTimestamp(b) - toTimestamp(a);
      if (diff !== 0) return diff;
      return (b.id || '').localeCompare(a.id || '', undefined, { numeric: true });
    });
  }, [sugestoes, statusFilter, searchTerm]);

  // Total de páginas e registros paginados
  const totalPages = Math.max(1, Math.ceil(sugestoesFiltradas.length / itemsPerPage));
  const paginatedSugestoes = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sugestoesFiltradas.slice(start, start + itemsPerPage);
  }, [sugestoesFiltradas, currentPage]);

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
      {/* 1. CARDS DE RESUMO / FILTROS DINÂMICOS: TODAS | PENDENTES | APLICADAS (Item 9) */}
      {/* ========================================================================= */}
      {/* 1. CARDS DE RESUMO E FILTROS RÁPIDOS (Item 5: Fundo Sólido e Opaco, Sem Transparências) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {/* Card 1: Todas */}
        <div 
          onClick={() => setStatusFilter('TODOS')}
          className={`p-4 rounded-xl border transition-all duration-200 cursor-pointer select-none relative overflow-hidden group shadow-xs ${
            statusFilter === 'TODOS'
              ? 'bg-cyan-50 dark:bg-slate-800 border-2 border-cyan-600 dark:border-cyan-400 ring-2 ring-cyan-500/25 shadow-md -translate-y-0.5'
              : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-cyan-400 dark:hover:border-cyan-600 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              Todas as Sugestões
            </span>
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
              statusFilter === 'TODOS'
                ? 'bg-cyan-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 group-hover:bg-cyan-100 dark:group-hover:bg-slate-700'
            }`}>
              <Lightbulb size={15} />
            </div>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {sugestoes.length}
            </div>
            {statusFilter === 'TODOS' ? (
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-cyan-600 text-white">
                Filtro Ativo
              </span>
            ) : (
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Total registrado</span>
            )}
          </div>
        </div>

        {/* Card 2: Pendentes */}
        <div 
          onClick={() => setStatusFilter('PENDENTE')}
          className={`p-4 rounded-xl border transition-all duration-200 cursor-pointer select-none relative overflow-hidden group shadow-xs ${
            statusFilter === 'PENDENTE'
              ? 'bg-amber-50 dark:bg-slate-800 border-2 border-amber-600 dark:border-amber-400 ring-2 ring-amber-500/25 shadow-md -translate-y-0.5'
              : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-amber-400 dark:hover:border-amber-600 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-amber-800 dark:text-amber-400 flex items-center gap-1.5">
              <Clock size={14} />
              Pendentes
            </span>
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
              statusFilter === 'PENDENTE'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 group-hover:bg-amber-100 dark:group-hover:bg-slate-700'
            }`}>
              <Clock size={15} />
            </div>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <div className="text-2xl font-black text-amber-700 dark:text-amber-400">
              {totalPendentes}
            </div>
            {statusFilter === 'PENDENTE' ? (
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-600 text-white">
                Filtro Ativo
              </span>
            ) : (
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Aguardando aplicação</span>
            )}
          </div>
        </div>

        {/* Card 3: Aplicadas */}
        <div 
          onClick={() => setStatusFilter('APLICADO')}
          className={`p-4 rounded-xl border transition-all duration-200 cursor-pointer select-none relative overflow-hidden group shadow-xs ${
            statusFilter === 'APLICADO'
              ? 'bg-emerald-50 dark:bg-slate-800 border-2 border-emerald-600 dark:border-emerald-400 ring-2 ring-emerald-500/25 shadow-md -translate-y-0.5'
              : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-emerald-400 dark:hover:border-emerald-600 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 size={14} />
              Aplicadas
            </span>
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
              statusFilter === 'APLICADO'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 group-hover:bg-emerald-100 dark:group-hover:bg-slate-700'
            }`}>
              <CheckCircle2 size={15} />
            </div>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <div className="text-2xl font-black text-emerald-700 dark:text-emerald-400">
              {totalAplicadas}
            </div>
            {statusFilter === 'APLICADO' ? (
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-600 text-white">
                Filtro Ativo
              </span>
            ) : (
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Implementadas</span>
            )}
          </div>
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
              onClick={handleSolicitarExcluirLote}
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
              onClick={handleSolicitarLimparAplicadas}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
              title="Limpar sugestões já implementadas (Requer Senha)"
            >
              <Trash2 size={13} className="text-slate-400" />
              <span>Limpar Tratadas</span>
            </button>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. TABELA DE SUGESTÕES (Item 9: ~6 Visíveis Inicialmente, Cabeçalho Fixo, Scroll Isolado) */}
      {/* ========================================================================= */}
      <div className="bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-none shadow-xs overflow-hidden">
        {/* Desktop / Tablet: Tabela Nativamente Estruturada em Modo Tabela (Excel Grid) */}
        <div className="hidden sm:block">
          <div 
            className="overflow-x-auto max-h-[380px] overflow-y-auto [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.5)_transparent] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:bg-slate-100 dark:[&::-webkit-scrollbar-track]:bg-slate-800/80 [&::-webkit-scrollbar-thumb]:bg-slate-400/50 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400/80 [&::-webkit-scrollbar-thumb]:rounded-none"
            style={{ overscrollBehavior: 'contain' }}
          >
            <table className="min-w-[900px] w-full border-separate border-spacing-0 text-left text-xs bg-white dark:bg-slate-900">
              <thead className="sticky top-0 z-30 select-none text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 bg-slate-200 dark:bg-slate-800">
                <tr>
                  <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 p-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[44px]">
                    <input
                      type="checkbox"
                      checked={paginatedSugestoes.length > 0 && paginatedSugestoes.every(s => selectedIds.includes(s.id))}
                      onChange={toggleSelectAll}
                      className="w-3.5 h-3.5 rounded text-cyan-600 focus:ring-cyan-500 cursor-pointer"
                      aria-label="Selecionar todas"
                    />
                  </th>
                  <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 p-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[140px]">Data</th>
                  <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 p-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[140px]">Usuário</th>
                  <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 p-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600">Sugestão</th>
                  <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 p-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[150px]">Onde se Aplica</th>
                  <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 p-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[120px]">Status</th>
                  <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 p-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[90px]">Ações</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      <div className="w-6 h-6 rounded-full border-2 border-cyan-500 border-t-transparent animate-spin mx-auto mb-2" />
                      <span>Carregando sugestões...</span>
                    </td>
                  </tr>
                ) : paginatedSugestoes.length === 0 ? (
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
                  paginatedSugestoes.map((s) => {
                    const isPendente = s.status === 'PENDENTE';
                    const isSelected = selectedIds.includes(s.id);
                    const isCriador = podeEditar(s);

                    return (
                      <tr
                        key={s.id}
                        className={`text-xs transition-colors odd:bg-white even:bg-slate-50/70 dark:odd:bg-slate-900 dark:even:bg-slate-850/50 ${
                          isSelected
                            ? 'bg-cyan-500/15 dark:bg-cyan-500/20'
                            : 'hover:bg-cyan-50/50 dark:hover:bg-cyan-950/30'
                        }`}
                      >
                        {/* Checkbox */}
                        <td className="p-2 text-center border-b border-r border-slate-300 dark:border-slate-700/80">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectOne(s.id)}
                            className="w-3.5 h-3.5 rounded text-cyan-600 focus:ring-cyan-500 cursor-pointer"
                          />
                        </td>

                        {/* Data (Item 21: DD/MM/AAAA — HH:mm) */}
                        <td className="p-2 font-mono text-[11px] text-slate-600 dark:text-slate-400 border-b border-r border-slate-300 dark:border-slate-700/80 text-center whitespace-nowrap">
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {formatarDataHoraBR(s.data, s.hora)}
                          </span>
                        </td>

                        {/* Usuário (Item 18: Somente nome, sem avatar/inicial) */}
                        <td className="p-2 border-b border-r border-slate-300 dark:border-slate-700/80 text-center">
                          <span className="font-bold text-slate-800 dark:text-slate-200 text-xs truncate max-w-[120px] block mx-auto" title={s.criadoPor}>
                            {s.criadoPor}
                          </span>
                        </td>

                        {/* Sugestão com Botão de Copiar */}
                        <td className="p-2.5 border-b border-r border-slate-300 dark:border-slate-700/80 font-medium text-slate-900 dark:text-slate-100 text-xs leading-relaxed break-words">
                          <div className="flex items-start justify-between gap-2">
                            <div className="whitespace-pre-wrap flex-1">{s.sugestao}</div>
                            <button
                              type="button"
                              onClick={() => handleCopiarSugestao(s.sugestao, s.id)}
                              className={`p-1 rounded-lg border transition cursor-pointer shrink-0 ${
                                copiedId === s.id
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-cyan-600 dark:hover:text-cyan-400 border-slate-200/80 dark:border-slate-700 hover:border-cyan-500/30'
                              }`}
                              title="Copiar sugestão com 1 clique"
                            >
                              {copiedId === s.id ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                            </button>
                          </div>
                          {s.atualizadoEm && (
                            <div className="text-[9px] text-slate-400 mt-0.5 italic">
                              (Editado por {s.atualizadoPor || 'usuário'})
                            </div>
                          )}
                        </td>

                        {/* Onde se Aplica */}
                        <td className="p-2 border-b border-r border-slate-300 dark:border-slate-700/80 text-center text-xs text-slate-700 dark:text-slate-300 font-semibold">
                          {s.ondeSeAplica || 'Geral'}
                        </td>

                        {/* Status */}
                        <td className="p-2 text-center border-b border-r border-slate-300 dark:border-slate-700/80 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              if (!isMasterAdmin(user)) {
                                notify.warning('Apenas o usuário Wilianjcr tem permissão para alterar o status das sugestões.');
                                return;
                              }
                              handleToggleStatus(s);
                            }}
                            title={isMasterAdmin(user) ? "Clique para alternar status (Pendente ↔ Aplicado)" : "Apenas o usuário Wilianjcr tem permissão para alterar o status"}
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold text-[10px] transition-all border ${
                              isMasterAdmin(user) ? 'cursor-pointer hover:scale-105' : 'cursor-not-allowed opacity-85'
                            } ${
                              isPendente
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${isPendente ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                            <span>{isPendente ? 'Pendente' : 'Aplicada'}</span>
                          </button>
                        </td>

                        {/* Ações */}
                        <td className="p-2 text-center whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700/80">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleCopiarSugestao(s.sugestao, s.id)}
                              title="Copiar texto da sugestão"
                              className="p-1 rounded-lg text-slate-400 hover:text-cyan-600 hover:bg-cyan-50 dark:hover:bg-slate-800 transition cursor-pointer"
                            >
                              {copiedId === s.id ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                            </button>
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
                              onClick={() => handleSolicitarExcluirIndividual(s)}
                              title="Excluir sugestão (Requer Senha)"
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
        </div>

        {/* Mobile View: Cards Compactos com Divisórias Claras e Scroll Interno */}
        <div 
          className="sm:hidden divide-y divide-slate-200 dark:divide-slate-800 max-h-[355px] overflow-y-auto [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.3)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-400/30 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400/60 [&::-webkit-scrollbar-thumb]:rounded-full"
          style={{ overscrollBehavior: 'contain' }}
        >
          {paginatedSugestoes.length === 0 ? (
            <div className="p-6 text-center text-slate-400">
              <Lightbulb size={20} className="mx-auto mb-1.5 text-cyan-500" />
              <p className="font-bold text-xs text-slate-600 dark:text-slate-300">
                Nenhuma sugestão encontrada
              </p>
            </div>
          ) : (
            paginatedSugestoes.map((s) => {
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
                      onClick={() => {
                        if (!isMasterAdmin(user)) {
                          notify.warning('Apenas o usuário Wilianjcr tem permissão para alterar o status das sugestões.');
                          return;
                        }
                        handleToggleStatus(s);
                      }}
                      title={isMasterAdmin(user) ? "Clique para alternar status (Pendente ↔ Aplicado)" : "Apenas o usuário Wilianjcr tem permissão para alterar o status"}
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        isMasterAdmin(user) ? 'cursor-pointer hover:scale-105' : 'cursor-not-allowed opacity-85'
                      } ${
                        isPendente
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300 dark:border-amber-800'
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
                      onClick={() => handleCopiarSugestao(s.sugestao, s.id)}
                      className="px-2 py-0.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center gap-1 cursor-pointer"
                      title="Copiar sugestão"
                    >
                      {copiedId === s.id ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
                      Copiar
                    </button>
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
                      onClick={() => handleSolicitarExcluirIndividual(s)}
                      className="px-2 py-0.5 rounded-lg text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center gap-1 cursor-pointer"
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

        {/* Rodapé e Paginação de Sugestões (Item 5: até 10 registros por página) */}
        {totalPages > 1 && (
          <div className="p-3 bg-slate-50/80 dark:bg-slate-800/60 border-t border-slate-300 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <div className="font-medium text-[11px]">
              Página <span className="font-bold text-slate-800 dark:text-slate-200">{currentPage}</span>: sugestões <span className="font-bold text-slate-800 dark:text-slate-200">{((currentPage - 1) * itemsPerPage) + 1}–{Math.min(currentPage * itemsPerPage, sugestoesFiltradas.length)}</span> de <span className="font-bold text-slate-800 dark:text-slate-200">{sugestoesFiltradas.length}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-all"
                title="Página anterior"
              >
                <ChevronLeft size={15} />
              </button>
              <span className="text-[11px] font-mono px-2 font-bold text-slate-800 dark:text-slate-200">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-all"
                title="Próxima página"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>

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

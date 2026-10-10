// src/components/common/moduleExtras/ModuloSugestoesTab.tsx
// Aba Oficial de Sugestões e Melhorias Padronizada (MOLDE IDÊNTICO À FILA DE MAQUINAÇÃO)

import React, { useState, useMemo } from 'react';
import { 
  Lightbulb, 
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
  ChevronLeft,
  ChevronRight,
  Layers,
  Sparkles
} from 'lucide-react';
import { ModuloSugestao, SugestaoStatus, ModuloLogAcao } from './types';
import { ModuloSenhaModal } from './ModuloSenhaModal';
import { NovaModuloSugestaoModal } from './NovaModuloSugestaoModal';
import { useNotify } from '../../../context/NotificationContext';
import { useAuth } from '../../../context/AuthContext';
import { isMasterAdmin } from '../../../rbac';

interface ModuloSugestoesTabProps {
  sugestoes: ModuloSugestao[];
  onAddSugestao: (sugestao: Omit<ModuloSugestao, 'id'> & { id?: string }) => Promise<void>;
  onUpdateSugestao: (id: string, updates: Partial<ModuloSugestao>) => Promise<void>;
  onDeleteSugestao: (id: string) => Promise<void>;
  onBatchDeleteSugestoes?: (ids: string[]) => Promise<void>;
  ondeSeAplicaPresets: string[];
  areaName: string;
  themeColor?: string;
  isLoading?: boolean;
  onRegistrarLog?: (acao: ModuloLogAcao, titulo: string, detalhes?: string) => void;
}

export const ModuloSugestoesTab: React.FC<ModuloSugestoesTabProps> = ({
  sugestoes,
  onAddSugestao,
  onUpdateSugestao,
  onDeleteSugestao,
  onBatchDeleteSugestoes,
  ondeSeAplicaPresets,
  areaName,
  themeColor = 'amber',
  isLoading = false,
  onRegistrarLog
}) => {
  const { notify } = useNotify();
  const { user } = useAuth();
  const currentUserName = user?.username || user?.email?.split('@')[0] || 'Operador';

  // Estados de Filtro e Pesquisa
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | SugestaoStatus>('TODOS');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isModalNovaSugestaoOpen, setIsModalNovaSugestaoOpen] = useState(false);

  // Modal de Edição (Somente para o próprio criador ou com senha)
  const [editingSugestao, setEditingSugestao] = useState<ModuloSugestao | null>(null);
  const [editTexto, setEditTexto] = useState('');
  const [editOndeSeAplica, setEditOndeSeAplica] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Paginação
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 15;

  // Formatação de data/hora idêntica
  const formatarDataHora = (dataHoraIso?: string, horaFallback?: string) => {
    if (!dataHoraIso) return '-';
    try {
      if (dataHoraIso.includes('T')) {
        const d = new Date(dataHoraIso);
        if (!isNaN(d.getTime())) {
          const dia = String(d.getDate()).padStart(2, '0');
          const mes = String(d.getMonth() + 1).padStart(2, '0');
          const ano = d.getFullYear();
          const hora = String(d.getHours()).padStart(2, '0');
          const min = String(d.getMinutes()).padStart(2, '0');
          return `${dia}/${mes}/${ano} ${hora}:${min}`;
        }
      }
      if (horaFallback) {
        return `${dataHoraIso} ${horaFallback}`;
      }
      return dataHoraIso;
    } catch {
      return dataHoraIso;
    }
  };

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

  // Modal de Senha de Autorização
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

  // Verifica se o usuário logado tem permissão direta (criador)
  const podeEditar = (item: ModuloSugestao): boolean => {
    if (!item.criadoPor) return true;
    const itemAuthor = item.criadoPor.trim().toLowerCase();
    const cur = currentUserName.trim().toLowerCase();
    return itemAuthor === cur || isMasterAdmin(user);
  };

  // Abrir Modal de Edição
  const handleAbrirEdicao = (item: ModuloSugestao) => {
    if (podeEditar(item)) {
      setEditingSugestao(item);
      setEditTexto(item.sugestao);
      setEditOndeSeAplica(item.ondeSeAplica);
      return;
    }

    setSenhaModalConfig({
      isOpen: true,
      acaoNome: `Editar Sugestão #${item.id}`,
      descricao: `Esta sugestão foi criada por outro usuário. Informe a senha de autorização de ${areaName} para editá-la.`,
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
        ondeSeAplica: editOndeSeAplica.trim() || 'Geral',
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      });

      if (onRegistrarLog) {
        onRegistrarLog(
          'SUGESTAO',
          `Sugestão editada em ${areaName}`,
          `Sugestão #${editingSugestao.id}: "${editTexto.trim().substring(0, 45)}..."`
        );
      }

      notify.success({
        title: 'Sugestão Atualizada',
        message: 'A sugestão foi atualizada com sucesso!'
      });
      setEditingSugestao(null);
    } catch (err: any) {
      notify.error(`Erro ao atualizar sugestão: ${err.message}`);
    }
  };

  // Alternar Status (PENDENTE ↔ APLICADO) - EXCLUSIVO ADM MASTER (Wilianjcr)
  const handleToggleStatus = async (item: ModuloSugestao) => {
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
        onRegistrarLog(
          'SUGESTAO',
          novoStatus === 'APLICADO' ? `Sugestão aplicada em ${areaName}` : `Sugestão reaberta em ${areaName}`,
          `Sugestão #${item.id} agora está ${novoStatus}`
        );
      }

      notify.success({
        title: 'Status Alterado',
        message: `Sugestão marcada como ${novoStatus === 'APLICADO' ? 'APLICADA ✓' : 'PENDENTE'}`
      });
    } catch (err: any) {
      notify.error(`Erro ao alterar status: ${err.message}`);
    }
  };

  // Exclusão Individual com Senha Obrigatória (3Amcfrenadacg)
  const handleSolicitarExcluirIndividual = (item: ModuloSugestao) => {
    setSenhaModalConfig({
      isOpen: true,
      acaoNome: `Excluir Sugestão #${item.id}`,
      descricao: `Informe a senha de autorização de ${areaName} para excluir esta sugestão.`,
      onSuccess: async () => {
        try {
          await onDeleteSugestao(item.id);
          if (onRegistrarLog) {
            onRegistrarLog(
              'SUGESTAO',
              `Sugestão excluída em ${areaName}`,
              `Sugestão #${item.id} removida do sistema`
            );
          }
          setSelectedIds(prev => prev.filter(x => x !== item.id));
          notify.success({
            title: 'Sugestão Excluída',
            message: 'A sugestão foi removida com sucesso.'
          });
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
      descricao: `Informe a senha de autorização de ${areaName} para excluir as ${selectedIds.length} sugestões selecionadas.`,
      onSuccess: async () => {
        try {
          if (onBatchDeleteSugestoes) {
            await onBatchDeleteSugestoes(selectedIds);
          } else {
            for (const id of selectedIds) {
              await onDeleteSugestao(id);
            }
          }
          if (onRegistrarLog) {
            onRegistrarLog(
              'SUGESTAO',
              `Exclusão em lote de sugestões em ${areaName}`,
              `${selectedIds.length} sugestões removidas`
            );
          }
          notify.success({
            title: 'Exclusão Concluída',
            message: `${selectedIds.length} sugestões excluídas com sucesso.`
          });
          setSelectedIds([]);
        } catch (err: any) {
          notify.error(`Erro ao excluir em lote: ${err.message}`);
        }
      }
    });
  };

  // Limpar Todas as Sugestões Aplicadas com Senha Obrigatória
  const handleSolicitarLimparAplicadas = () => {
    const aplicadas = sugestoes.filter(s => s.status === 'APLICADO');
    if (aplicadas.length === 0) {
      notify.info('Não há sugestões com status "APLICADO" para limpar.');
      return;
    }

    setSenhaModalConfig({
      isOpen: true,
      acaoNome: `Limpar ${aplicadas.length} sugestões aplicadas`,
      descricao: `Esta ação excluirá definitivamente todas as ${aplicadas.length} sugestões já aplicadas. Informe a senha de autorização.`,
      onSuccess: async () => {
        try {
          const ids = aplicadas.map(a => a.id);
          if (onBatchDeleteSugestoes) {
            await onBatchDeleteSugestoes(ids);
          } else {
            for (const id of ids) {
              await onDeleteSugestao(id);
            }
          }
          if (onRegistrarLog) {
            onRegistrarLog(
              'SUGESTAO',
              `Limpeza de sugestões aplicadas em ${areaName}`,
              `${aplicadas.length} sugestões aplicadas foram limpas`
            );
          }
          notify.success({
            title: 'Limpeza Realizada',
            message: `${aplicadas.length} sugestões aplicadas foram removidas com sucesso!`
          });
          setSelectedIds(prev => prev.filter(x => !ids.includes(x)));
        } catch (err: any) {
          notify.error(`Erro ao limpar sugestões aplicadas: ${err.message}`);
        }
      }
    });
  };

  // Filtragem e Ordenação das Sugestões
  const filteredSugestoes = useMemo(() => {
    return sugestoes
      .filter(item => {
        const matchesStatus = statusFilter === 'TODOS' || item.status === statusFilter;
        const matchesSearch = 
          !searchTerm ||
          (item.sugestao || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
          (item.ondeSeAplica || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
          (item.criadoPor && item.criadoPor.toLowerCase().includes(searchTerm.toLowerCase()));
        return matchesStatus && matchesSearch;
      })
      .sort((a, b) => {
        const timeA = a.dataHoraIso || `${a.data} ${a.hora}` || '';
        const timeB = b.dataHoraIso || `${b.data} ${b.hora}` || '';
        return timeB.localeCompare(timeA);
      });
  }, [sugestoes, statusFilter, searchTerm]);

  // Paginação
  const totalPages = Math.ceil(filteredSugestoes.length / pageSize) || 1;
  const paginatedSugestoes = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredSugestoes.slice(start, start + pageSize);
  }, [filteredSugestoes, currentPage, pageSize]);

  // Estatísticas
  const stats = useMemo(() => {
    const total = sugestoes.length;
    const pendentes = sugestoes.filter(s => s.status === 'PENDENTE').length;
    const aplicadas = sugestoes.filter(s => s.status === 'APLICADO').length;
    const taxaAplicacao = total > 0 ? Math.round((aplicadas / total) * 100) : 0;
    return { total, pendentes, aplicadas, taxaAplicacao };
  }, [sugestoes]);

  const toggleSelectAll = () => {
    if (selectedIds.length === paginatedSugestoes.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(paginatedSugestoes.map(s => s.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Cards de Métricas e Ações Rápidas (Padrão Oficial Fila de Maquinação) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {/* Total */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total de Ideias</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{stats.total}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center justify-center">
            <Lightbulb size={20} />
          </div>
        </div>

        {/* Pendentes */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Pendentes</p>
            <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-0.5">{stats.pendentes}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center justify-center">
            <Clock size={20} />
          </div>
        </div>

        {/* Aplicadas */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Aplicadas</p>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">{stats.aplicadas}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
            <CheckCircle2 size={20} />
          </div>
        </div>

        {/* Taxa de Aplicação */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Taxa de Aplicação</p>
            <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-0.5">{stats.taxaAplicacao}%</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30 flex items-center justify-center">
            <Sparkles size={20} />
          </div>
        </div>
      </div>

      {/* Barra de Filtros e Ações */}
      <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-3 sm:p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Busca e Filtros de Status */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 min-w-0">
          {/* Campo de Busca */}
          <div className="relative flex-1 min-w-[200px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder={`Buscar por sugestão, onde se aplica, autor em ${areaName}...`}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-amber-500 outline-none"
            />
          </div>

          {/* Abas / Botões de Status */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-xl border border-slate-200 dark:border-slate-700/80 shrink-0">
            {(['TODOS', 'PENDENTE', 'APLICADO'] as const).map(st => {
              const count = st === 'TODOS' ? stats.total : st === 'PENDENTE' ? stats.pendentes : stats.aplicadas;
              const isSelected = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st);
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer select-none ${
                    isSelected
                      ? 'bg-amber-600 text-white shadow-xs font-black'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>{st === 'TODOS' ? 'Todas' : st === 'PENDENTE' ? 'Pendentes' : 'Aplicadas'}</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                    isSelected ? 'bg-white/25 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Botões de Ação (+ Nova Sugestão, Limpar Aplicadas, Ações em Lote) */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={handleSolicitarExcluirLote}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 transition flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={14} />
              <span>Excluir Selecionadas ({selectedIds.length})</span>
            </button>
          )}

          {stats.aplicadas > 0 && (
            <button
              type="button"
              onClick={handleSolicitarLimparAplicadas}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition flex items-center gap-1.5 cursor-pointer"
              title="Excluir todas as sugestões já marcadas como Aplicadas"
            >
              <Trash2 size={13} className="text-slate-500" />
              <span>Limpar Aplicadas</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsModalNovaSugestaoOpen(true)}
            className="px-4 py-2 rounded-xl text-xs font-black text-white bg-amber-600 hover:bg-amber-500 shadow-md shadow-amber-600/30 transition flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={16} />
            <span>Nova Sugestão</span>
          </button>
        </div>
      </div>

      {/* Tabela de Sugestões (MOLDE OFICIAL EXATO DA FILA DE MAQUINAÇÃO) */}
      <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        {filteredSugestoes.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto mb-3">
              <Lightbulb size={28} />
            </div>
            <h4 className="text-base font-bold text-slate-800 dark:text-slate-200">
              Nenhuma sugestão encontrada
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              {searchTerm || statusFilter !== 'TODOS'
                ? 'Nenhum resultado corresponde aos filtros aplicados.'
                : `Ainda não há sugestões registradas para ${areaName}. Clique em "Nova Sugestão" para contribuir!`}
            </p>
            <div className="mt-4">
              <button
                type="button"
                onClick={() => setIsModalNovaSugestaoOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black text-white bg-amber-600 hover:bg-amber-500 shadow-md shadow-amber-600/30 transition cursor-pointer"
              >
                <Plus size={15} />
                <span>Registrar Primeira Sugestão</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-850 text-slate-600 dark:text-slate-300 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-3 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={selectedIds.length > 0 && selectedIds.length === paginatedSugestoes.length}
                      onChange={toggleSelectAll}
                      className="rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3 w-32">Data / Hora</th>
                  <th className="py-3 px-3 w-44">Onde se Aplica</th>
                  <th className="py-3 px-4">Sugestão / Ideia / Melhoria</th>
                  <th className="py-3 px-3 w-36">Autor</th>
                  <th className="py-3 px-3 w-32 text-center">Status</th>
                  <th className="py-3 px-3 w-24 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginatedSugestoes.map((item) => {
                  const isSelected = selectedIds.includes(item.id);
                  const isAplicada = item.status === 'APLICADO';
                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${
                        isSelected ? 'bg-amber-50/50 dark:bg-amber-950/20' : ''
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="py-3 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(item.id)}
                          className="rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                        />
                      </td>

                      {/* Data / Hora */}
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {formatarDataHora(item.dataHoraIso || item.data, item.hora)}
                      </td>

                      {/* Onde se Aplica */}
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[11px] border border-slate-200/80 dark:border-slate-700">
                          <Layers size={11} className="text-amber-500 shrink-0" />
                          <span className="truncate max-w-[150px]">{item.ondeSeAplica || areaName}</span>
                        </span>
                      </td>

                      {/* Texto da Sugestão com Botão Copiar */}
                      <td className="py-3 px-4">
                        <div className="flex items-start justify-between gap-2">
                          <p className={`text-slate-800 dark:text-slate-100 font-medium leading-relaxed whitespace-pre-wrap flex-1 ${
                            isAplicada ? 'line-through text-slate-400 dark:text-slate-500' : ''
                          }`}>
                            {item.sugestao}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleCopiarSugestao(item.sugestao, item.id)}
                            className={`p-1.5 rounded-lg border transition cursor-pointer shrink-0 ${
                              copiedId === item.id
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-amber-600 dark:hover:text-amber-400 border-slate-200/80 dark:border-slate-700 hover:border-amber-500/30'
                            }`}
                            title="Copiar sugestão com 1 clique"
                          >
                            {copiedId === item.id ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                          </button>
                        </div>
                        {item.atualizadoEm && (
                          <span className="text-[10px] text-slate-400 dark:text-slate-500 block mt-1">
                            Editado em {formatarDataHora(item.atualizadoEm)} {item.atualizadoPor ? `por ${item.atualizadoPor}` : ''}
                          </span>
                        )}
                      </td>

                      {/* Autor */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-semibold">
                          <User size={13} className="text-slate-400" />
                          <span>{item.criadoPor || 'Operador'}</span>
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            if (!isMasterAdmin(user)) {
                              notify.warning('Apenas o usuário Wilianjcr tem permissão para alterar o status das sugestões.');
                              return;
                            }
                            handleToggleStatus(item);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider transition-all border ${
                            isMasterAdmin(user)
                              ? 'cursor-pointer hover:scale-105'
                              : 'cursor-not-allowed opacity-85'
                          } ${
                            isAplicada
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/25'
                          }`}
                          title={isMasterAdmin(user) ? "Clique para alternar entre Pendente e Aplicado" : "Apenas o usuário Wilianjcr tem permissão para alterar o status"}
                        >
                          {isAplicada ? (
                            <>
                              <CheckCircle2 size={13} />
                              <span>Aplicado</span>
                            </>
                          ) : (
                            <>
                              <Clock size={13} />
                              <span>Pendente</span>
                            </>
                          )}
                        </button>
                      </td>

                      {/* Ações */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleCopiarSugestao(item.sugestao, item.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition cursor-pointer"
                            title="Copiar texto da sugestão"
                          >
                            {copiedId === item.id ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAbrirEdicao(item)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition cursor-pointer"
                            title="Editar esta sugestão"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSolicitarExcluirIndividual(item)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                            title="Excluir esta sugestão (requer senha)"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Rodapé e Paginação */}
        {filteredSugestoes.length > 0 && (
          <div className="p-3 sm:p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-850/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
            <div>
              Mostrando <strong className="text-slate-900 dark:text-white">{Math.min(filteredSugestoes.length, (currentPage - 1) * pageSize + 1)}</strong> até <strong className="text-slate-900 dark:text-white">{Math.min(filteredSugestoes.length, currentPage * pageSize)}</strong> de <strong className="text-slate-900 dark:text-white">{filteredSugestoes.length}</strong> sugestões
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={16} />
                </button>
                <span className="px-3 py-1 font-mono font-bold text-slate-700 dark:text-slate-300">
                  {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal de Criação de Nova Sugestão */}
      <NovaModuloSugestaoModal
        isOpen={isModalNovaSugestaoOpen}
        onClose={() => setIsModalNovaSugestaoOpen(false)}
        onSave={onAddSugestao}
        ondeSeAplicaPresets={ondeSeAplicaPresets}
        areaName={areaName}
        onRegistrarLog={onRegistrarLog}
      />

      {/* Modal de Edição de Sugestão */}
      {editingSugestao && (
        <div 
          className="fixed inset-0 z-[100000] flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingSugestao(null);
          }}
        >
          <div 
            className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                  <Edit2 size={20} />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black tracking-wide text-slate-900 dark:text-white uppercase">
                    EDITAR SUGESTÃO #{editingSugestao.id}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {areaName} &bull; Criada por: {editingSugestao.criadoPor}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingSugestao(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Sugestão / Ideia / Melhoria <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={4}
                  value={editTexto}
                  onChange={(e) => setEditTexto(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs sm:text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition resize-y min-h-[90px]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Onde se Aplica
                </label>
                <input
                  type="text"
                  value={editOndeSeAplica}
                  onChange={(e) => setEditOndeSeAplica(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs sm:text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition"
                />

                <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-0.5">
                    Atalhos:
                  </span>
                  {ondeSeAplicaPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setEditOndeSeAplica(preset)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer select-none ${
                        editOndeSeAplica === preset
                          ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400 hover:text-amber-600 dark:hover:text-amber-400'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingSugestao(null)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSalvarEdicao}
                  className="px-5 py-2.5 rounded-xl text-xs font-black text-white bg-amber-600 hover:bg-amber-500 shadow-md shadow-amber-600/25 transition cursor-pointer"
                >
                  Salvar Alterações
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Senha Mestre de Autorização */}
      <ModuloSenhaModal
        isOpen={senhaModalConfig.isOpen}
        onClose={() => setSenhaModalConfig(prev => ({ ...prev, isOpen: false }))}
        onSuccess={senhaModalConfig.onSuccess}
        acaoNome={senhaModalConfig.acaoNome}
        descricao={senhaModalConfig.descricao}
      />
    </div>
  );
};

// src/components/common/moduleExtras/ModuloSugestoesTab.tsx
// Aba Oficial de Sugestões e Melhorias Padronizada (Padrão Fila de Maquinação)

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
  AlertCircle,
  Filter,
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
  themeColor = 'indigo',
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

  // Modal de Edição
  const [editingSugestao, setEditingSugestao] = useState<ModuloSugestao | null>(null);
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

  // Filtragem Dinâmica
  const filteredSugestoes = useMemo(() => {
    return sugestoes.filter(item => {
      if (statusFilter !== 'TODOS' && item.status !== statusFilter) return false;
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const texto = (item.sugestao || '').toLowerCase();
        const onde = (item.ondeSeAplica || '').toLowerCase();
        const autor = (item.criadoPor || '').toLowerCase();
        return texto.includes(term) || onde.includes(term) || autor.includes(term);
      }
      return true;
    });
  }, [sugestoes, statusFilter, searchTerm]);

  // Contadores
  const totalPendentes = useMemo(() => sugestoes.filter(s => s.status === 'PENDENTE').length, [sugestoes]);
  const totalAplicadas = useMemo(() => sugestoes.filter(s => s.status === 'APLICADO').length, [sugestoes]);

  // Handlers de Edição
  const handleOpenEditar = (item: ModuloSugestao) => {
    const isAutor = (item.criadoPor || '').toLowerCase() === currentUserName.toLowerCase();
    const canEdit = isAutor || isMasterAdmin(user);
    if (!canEdit) {
      notify.warning('Você só pode editar sugestões de sua própria autoria.');
      return;
    }
    setEditingSugestao(item);
    setEditTexto(item.sugestao);
    setEditOndeSeAplica(item.ondeSeAplica);
  };

  const handleSalvarEdicao = async () => {
    if (!editingSugestao) return;
    if (!editTexto.trim()) {
      notify.warning('Informe o texto da sugestão.');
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
          `Sugestão #${editingSugestao.id} alterada: "${editTexto.trim().substring(0, 45)}..."`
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

  // Alterar Status (PENDENTE ↔ APLICADO) - EXCLUSIVO ADM MASTER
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
          setSelectedIds([]);
          notify.success({
            title: 'Exclusão Concluída',
            message: `${selectedIds.length} sugestões foram excluídas.`
          });
        } catch (err: any) {
          notify.error(`Erro na exclusão em lote: ${err.message}`);
        }
      }
    });
  };

  // Exclusão de Todas as Aplicadas com Senha Obrigatória
  const handleSolicitarExcluirAplicadas = () => {
    const aplicadas = sugestoes.filter(s => s.status === 'APLICADO');
    if (aplicadas.length === 0) {
      notify.info('Não há sugestões aplicadas para excluir.');
      return;
    }
    setSenhaModalConfig({
      isOpen: true,
      acaoNome: `Limpar ${aplicadas.length} sugestões aplicadas`,
      descricao: `Informe a senha de autorização de ${areaName} para expurgar permanentemente todas as sugestões já concluídas.`,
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
              `${aplicadas.length} sugestões concluídas foram expurgadas`
            );
          }
          setSelectedIds(prev => prev.filter(x => !ids.includes(x)));
          notify.success({
            title: 'Limpeza Realizada',
            message: `${aplicadas.length} sugestões aplicadas foram removidas.`
          });
        } catch (err: any) {
          notify.error(`Erro ao limpar aplicadas: ${err.message}`);
        }
      }
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Banner Informativo e de Estatísticas */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 dark:from-slate-950 dark:to-slate-900 border border-slate-800 rounded-3xl p-6 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 text-xs font-bold uppercase tracking-wider">
              <Lightbulb size={14} className="text-amber-400" />
              Melhoria Contínua · {areaName}
            </div>
            <h2 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
              Sugestões e Melhorias
              <Sparkles size={20} className="text-amber-400 shrink-0" />
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Canal oficial para envio de ideias, ajustes operacionais e solicitações de melhoria técnica para {areaName}.
            </p>
          </div>

          {/* Cards de Métricas Rápidas */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-center shrink-0 min-w-[95px]">
              <span className="block text-xl font-black text-white">{sugestoes.length}</span>
              <span className="text-[11px] text-slate-400 font-medium">Total Geral</span>
            </div>
            <div className="px-4 py-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-center shrink-0 min-w-[95px]">
              <span className="block text-xl font-black text-amber-400">{totalPendentes}</span>
              <span className="text-[11px] text-amber-300 font-medium">Pendentes</span>
            </div>
            <div className="px-4 py-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center shrink-0 min-w-[95px]">
              <span className="block text-xl font-black text-emerald-400">{totalAplicadas}</span>
              <span className="text-[11px] text-emerald-300 font-medium">Aplicadas</span>
            </div>
          </div>
        </div>
      </div>

      {/* Barra de Ações, Filtros e Nova Sugestão */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-xs">
        {/* Busca e Filtros */}
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Pesquisar por texto, setor ou autor..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500/30"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {(['TODOS', 'PENDENTE', 'APLICADO'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {st === 'TODOS' ? 'Todas' : st === 'PENDENTE' ? 'Pendentes' : 'Aplicadas'}
              </button>
            ))}
          </div>
        </div>

        {/* Botões de Ação */}
        <div className="flex items-center gap-2 shrink-0">
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={handleSolicitarExcluirLote}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60 transition flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={13} />
              <span>Excluir Selecionadas ({selectedIds.length})</span>
            </button>
          )}

          {totalAplicadas > 0 && (
            <button
              type="button"
              onClick={handleSolicitarExcluirAplicadas}
              className="px-3 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 size={13} className="text-emerald-500" />
              <span>Limpar Aplicadas</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsModalNovaSugestaoOpen(true)}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 transition shadow-md shadow-amber-500/20 flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={15} />
            <span>Nova Sugestão</span>
          </button>
        </div>
      </div>

      {/* Lista de Sugestões */}
      {filteredSugestoes.length === 0 ? (
        <div className="p-12 text-center rounded-3xl border border-dashed border-slate-300 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
            <Lightbulb size={26} />
          </div>
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
            Nenhuma sugestão encontrada
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
            {searchTerm || statusFilter !== 'TODOS'
              ? 'Tente ajustar os filtros ou o termo de pesquisa.'
              : `Seja o primeiro a enviar uma ideia ou sugestão de melhoria operacional para ${areaName}!`}
          </p>
          <button
            type="button"
            onClick={() => setIsModalNovaSugestaoOpen(true)}
            className="mt-4 px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 transition cursor-pointer"
          >
            Enviar Primeira Sugestão
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredSugestoes.map((item) => {
            const isAplicada = item.status === 'APLICADO';
            const isSelected = selectedIds.includes(item.id);
            const isAutor = (item.criadoPor || '').toLowerCase() === currentUserName.toLowerCase();
            const canEdit = isAutor || isMasterAdmin(user);

            return (
              <div
                key={item.id}
                className={`p-5 rounded-2xl border transition-all relative flex flex-col justify-between ${
                  isAplicada
                    ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-xs hover:border-amber-400/50'
                }`}
              >
                {/* Topo do Card */}
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedIds(prev => [...prev, item.id]);
                          } else {
                            setSelectedIds(prev => prev.filter(x => x !== item.id));
                          }
                        }}
                        className="rounded border-slate-300 dark:border-slate-700 text-amber-500 focus:ring-amber-500/20 cursor-pointer"
                      />
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        {item.ondeSeAplica || 'Geral'}
                      </span>
                    </div>

                    {/* Status Badge clicável exclusivo para ADM MASTER */}
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(item)}
                      title={
                        isMasterAdmin(user)
                          ? `Clique para alternar para ${isAplicada ? 'Pendente' : 'Aplicado'}`
                          : 'Apenas o usuário Wilianjcr pode alterar o status'
                      }
                      className={`px-2.5 py-1 rounded-full text-[11px] font-black tracking-wide flex items-center gap-1.5 transition ${
                        isAplicada
                          ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700'
                          : 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700'
                      } ${isMasterAdmin(user) ? 'cursor-pointer hover:scale-105' : 'cursor-default opacity-90'}`}
                    >
                      {isAplicada ? (
                        <>
                          <CheckCircle2 size={12} className="text-emerald-600 dark:text-emerald-400" />
                          <span>APLICADA ✓</span>
                        </>
                      ) : (
                        <>
                          <Clock size={12} className="text-amber-600 dark:text-amber-400" />
                          <span>PENDENTE</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Texto da Sugestão */}
                  <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 font-medium leading-relaxed whitespace-pre-wrap mb-4">
                    {item.sugestao}
                  </p>
                </div>

                {/* Rodapé do Card */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-300 font-mono">
                      {item.criadoPor}
                    </span>
                    <span>•</span>
                    <span>{item.data} às {item.hora}</span>
                  </div>

                  {/* Ações do Card */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleCopiarSugestao(item.sugestao, item.id)}
                      title="Copiar sugestão"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                    >
                      {copiedId === item.id ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                    </button>

                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleOpenEditar(item)}
                        title="Editar sugestão"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                      >
                        <Edit2 size={14} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleSolicitarExcluirIndividual(item)}
                      title="Excluir sugestão (exige senha)"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de Nova Sugestão */}
      <NovaModuloSugestaoModal
        isOpen={isModalNovaSugestaoOpen}
        onClose={() => setIsModalNovaSugestaoOpen(false)}
        onSave={onAddSugestao}
        ondeSeAplicaPresets={ondeSeAplicaPresets}
        areaName={areaName}
      />

      {/* Modal de Edição de Sugestão */}
      {editingSugestao && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in"
          onClick={() => setEditingSugestao(null)}
        >
          <div
            className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 my-auto animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                Editar Sugestão #{editingSugestao.id}
              </h3>
              <button
                type="button"
                onClick={() => setEditingSugestao(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Onde se Aplica
                </label>
                <input
                  type="text"
                  value={editOndeSeAplica}
                  onChange={(e) => setEditOndeSeAplica(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Texto da Sugestão
                </label>
                <textarea
                  rows={4}
                  value={editTexto}
                  onChange={(e) => setEditTexto(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingSugestao(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSalvarEdicao}
                  className="px-5 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl"
                >
                  Salvar Alterações
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Senha Master */}
      <ModuloSenhaModal
        isOpen={senhaModalConfig.isOpen}
        onClose={() => setSenhaModalConfig(prev => ({ ...prev, isOpen: false }))}
        onSuccess={senhaModalConfig.onSuccess}
        acaoNome={senhaModalConfig.acaoNome}
        descricao={senhaModalConfig.descricao}
        areaName={areaName}
      />
    </div>
  );
};

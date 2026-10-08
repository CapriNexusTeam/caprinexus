// src/components/classificacao/tabs/QualilabSugestoesTab.tsx
// Aba Oficial de Sugestões e Melhorias do Registro Operacional (QUALILAB)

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
  ChevronRight,
  Filter,
  Sparkles
} from 'lucide-react';
import { QualilabSugestao, QualilabSugestaoStatus, QualilabLogAcao, QUALILAB_ONDE_SE_APLICA_PRESETS } from '../qualilabTypes';
import { FilaSenhaModal } from '../components/FilaSenhaModal';
import { NovaQualilabSugestaoModal } from '../components/NovaQualilabSugestaoModal';
import { useNotify } from '../../../context/NotificationContext';
import { useAuth } from '../../../context/AuthContext';
import { isMasterAdmin } from '../../../rbac';

interface QualilabSugestoesTabProps {
  sugestoes: QualilabSugestao[];
  onAddSugestao: (sugestao: Omit<QualilabSugestao, 'id'> & { id?: string }) => Promise<void>;
  onUpdateSugestao: (id: string, updates: Partial<QualilabSugestao>) => Promise<void>;
  onDeleteSugestao: (id: string) => Promise<void>;
  onBatchDeleteSugestoes?: (ids: string[]) => Promise<void>;
  isLoading?: boolean;
  onRegistrarLog?: (acao: QualilabLogAcao, titulo: string, detalhes?: string) => void;
}

export const QualilabSugestoesTab: React.FC<QualilabSugestoesTabProps> = ({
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
  const currentUserName = user?.username || user?.email?.split('@')[0] || 'Operador';

  // Estados de Filtro e Pesquisa
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | QualilabSugestaoStatus>('TODOS');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isModalNovaSugestaoOpen, setIsModalNovaSugestaoOpen] = useState(false);

  // Modal de Edição (Somente para o próprio criador ou com senha)
  const [editingSugestao, setEditingSugestao] = useState<QualilabSugestao | null>(null);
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

  // Paginação
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 15;

  // Verifica se o usuário logado tem permissão direta (criador)
  const podeEditar = (item: QualilabSugestao): boolean => {
    if (!item.criadoPor) return true;
    const itemAuthor = item.criadoPor.trim().toLowerCase();
    const cur = currentUserName.trim().toLowerCase();
    return itemAuthor === cur;
  };

  // Abrir Modal de Edição
  const handleAbrirEdicao = (item: QualilabSugestao) => {
    const executarAbertura = () => {
      setEditingSugestao(item);
      setEditTexto(item.sugestao);
      setEditOndeSeAplica(item.ondeSeAplica);
    };

    if (podeEditar(item)) {
      executarAbertura();
    } else {
      setSenhaModalConfig({
        isOpen: true,
        acaoNome: 'Editar Sugestão de Outro Colaborador',
        descricao: `A sugestão selecionada pertence a "${item.criadoPor}". Insira a senha autorizada para editar.`,
        onSuccess: executarAbertura
      });
    }
  };

  // Salvar Edição
  const handleSalvarEdicao = async () => {
    if (!editingSugestao) return;
    if (!editTexto.trim()) {
      notify.error({ title: 'Atenção', message: 'A sugestão não pode ficar vazia.' });
      return;
    }

    try {
      await onUpdateSugestao(editingSugestao.id, {
        sugestao: editTexto.trim(),
        ondeSeAplica: editOndeSeAplica.trim() || 'Geral do Registro Operacional',
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      });

      if (onRegistrarLog) {
        onRegistrarLog(
          'EDICAO',
          'Sugestão de Registro Operacional Atualizada',
          `Autor original: ${editingSugestao.criadoPor} | Editado por: ${currentUserName} | Id: ${editingSugestao.id}`
        );
      }

      notify.success({ title: 'Atualizado', message: 'Sugestão editada com sucesso!' });
      setEditingSugestao(null);
    } catch (_) {
      notify.error({ title: 'Erro', message: 'Não foi possível salvar as alterações.' });
    }
  };

  // Alternar Status: PENDENTE <-> APLICADO (EXCLUSIVO ADM MASTER)
  const handleToggleStatus = async (item: QualilabSugestao) => {
    if (!isMasterAdmin(user)) {
      notify.warning('Apenas o Administrador Master tem autorização para alterar o status das sugestões.');
      return;
    }
    const novoStatus: QualilabSugestaoStatus = item.status === 'PENDENTE' ? 'APLICADO' : 'PENDENTE';

    try {
      await onUpdateSugestao(item.id, {
        status: novoStatus,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      });

      if (onRegistrarLog) {
        onRegistrarLog(
          'STATUS',
          `Sugestão Marcada como ${novoStatus}`,
          `Sugestão: "${item.sugestao.slice(0, 50)}..." | Usuário: ${currentUserName}`
        );
      }

      notify.success({
        title: novoStatus === 'APLICADO' ? 'Sugestão Aplicada!' : 'Status Revertido',
        message: `A sugestão foi marcada como ${novoStatus.toLowerCase()}.`
      });
    } catch (_) {
      notify.error({ title: 'Erro', message: 'Não foi possível alterar o status da sugestão.' });
    }
  };

  // Solicitar Exclusão Individual (Sempre protegida por senha)
  const handleSolicitarExclusao = (item: QualilabSugestao) => {
    setSenhaModalConfig({
      isOpen: true,
      acaoNome: 'Excluir Sugestão do Registro Operacional',
      descricao: `Tem certeza que deseja excluir permanentemente a sugestão criada por "${item.criadoPor}"?`,
      onSuccess: async () => {
        try {
          await onDeleteSugestao(item.id);
          if (onRegistrarLog) {
            onRegistrarLog(
              'EXCLUSAO',
              'Sugestão Excluída do Registro Operacional',
              `Sugestão: "${item.sugestao.slice(0, 50)}..." | Autor: ${item.criadoPor} | Excluído por: ${currentUserName}`
            );
          }
          notify.success({ title: 'Excluída', message: 'Sugestão removida com sucesso!' });
        } catch (_) {
          notify.error({ title: 'Erro', message: 'Falha ao excluir sugestão.' });
        }
      }
    });
  };

  // Exclusão em Lote (Protegida por senha)
  const handleExcluirSelecionados = () => {
    if (selectedIds.length === 0) return;

    setSenhaModalConfig({
      isOpen: true,
      acaoNome: `Excluir ${selectedIds.length} Sugestões Selecionadas`,
      descricao: `Deseja realmente excluir ${selectedIds.length} sugestões do Registro Operacional de forma definitiva?`,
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
              'EXCLUSAO',
              'Exclusão em Lote de Sugestões',
              `Quantidade: ${selectedIds.length} | Usuário: ${currentUserName}`
            );
          }

          notify.success({ title: 'Excluídas', message: `${selectedIds.length} sugestões removidas!` });
          setSelectedIds([]);
        } catch (_) {
          notify.error({ title: 'Erro', message: 'Falha na exclusão em lote.' });
        }
      }
    });
  };

  // Filtragem
  const sugestoesFiltradas = useMemo(() => {
    return sugestoes.filter(s => {
      // Filtro de Status
      if (statusFilter !== 'TODOS' && s.status !== statusFilter) {
        return false;
      }
      // Busca por texto
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchSugestao = s.sugestao.toLowerCase().includes(term);
        const matchOnde = s.ondeSeAplica.toLowerCase().includes(term);
        const matchAutor = (s.criadoPor || '').toLowerCase().includes(term);
        const matchData = (s.data || '').toLowerCase().includes(term);
        return matchSugestao || matchOnde || matchAutor || matchData;
      }
      return true;
    });
  }, [sugestoes, statusFilter, searchTerm]);

  // Contadores
  const totalCount = sugestoes.length;
  const pendentesCount = useMemo(() => sugestoes.filter(s => s.status === 'PENDENTE').length, [sugestoes]);
  const aplicadasCount = useMemo(() => sugestoes.filter(s => s.status === 'APLICADO').length, [sugestoes]);

  // Paginação
  const totalPages = Math.max(1, Math.ceil(sugestoesFiltradas.length / pageSize));
  const paginatedSugestoes = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sugestoesFiltradas.slice(start, start + pageSize);
  }, [sugestoesFiltradas, currentPage, pageSize]);

  return (
    <div className="space-y-4">
      {/* Top Banner de Resumo e Ações Rápidas */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Lightbulb size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Sugestões & Melhorias do Registro Operacional
              </h3>
              <span className="text-[11px] px-2 py-0.5 rounded-full font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300">
                {pendentesCount} Pendente{pendentesCount !== 1 ? 's' : ''}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Propostas de otimização para classificação física, sensoriais, apontamentos e cadastros
            </p>
          </div>
        </div>

        {/* Botão + contextual de Nova Sugestão */}
        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={handleExcluirSelecionados}
              className="px-3 py-2 text-xs font-bold rounded-xl bg-red-100 hover:bg-red-200 text-red-700 dark:bg-red-950/60 dark:hover:bg-red-900 dark:text-red-300 transition flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={14} />
              <span>Excluir ({selectedIds.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsModalNovaSugestaoOpen(true)}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 hover:from-amber-400 hover:to-amber-600 text-slate-950 shadow-md shadow-amber-500/20 active:scale-[0.98] transition flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Plus size={16} />
            <span>Nova Sugestão</span>
          </button>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md p-2.5 rounded-2xl border border-slate-200/80 dark:border-slate-800">
        {/* Campo de Pesquisa */}
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Pesquisar por sugestão, onde se aplica, autor, data..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-8 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 transition"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Filtros de Status */}
        <div className="flex items-center gap-1.5 shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              setStatusFilter('TODOS');
              setCurrentPage(1);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              statusFilter === 'TODOS'
                ? 'bg-slate-900 text-white dark:bg-amber-600 dark:text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Todas ({totalCount})
          </button>

          <button
            type="button"
            onClick={() => {
              setStatusFilter('PENDENTE');
              setCurrentPage(1);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              statusFilter === 'PENDENTE'
                ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Clock size={12} />
            <span>Pendentes ({pendentesCount})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setStatusFilter('APLICADO');
              setCurrentPage(1);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              statusFilter === 'APLICADO'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <CheckCircle2 size={12} />
            <span>Aplicadas ({aplicadasCount})</span>
          </button>
        </div>
      </div>

      {/* Tabela / Lista com Scroll Interno */}
      <div className="bg-white/90 dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto max-h-[620px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/80 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800 select-none">
              <tr className="text-slate-500 dark:text-slate-400 font-bold uppercase text-[11px]">
                <th className="py-3 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={paginatedSugestoes.length > 0 && paginatedSugestoes.every(s => selectedIds.includes(s.id))}
                    onChange={(e) => {
                      if (e.target.checked) {
                        const newIds = Array.from(new Set([...selectedIds, ...paginatedSugestoes.map(s => s.id)]));
                        setSelectedIds(newIds);
                      } else {
                        setSelectedIds(selectedIds.filter(id => !paginatedSugestoes.some(s => s.id === id)));
                      }
                    }}
                    className="rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                  />
                </th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4">Sugestão / Melhoria</th>
                <th className="py-3 px-3">Onde se Aplica</th>
                <th className="py-3 px-3">Autor</th>
                <th className="py-3 px-3">Data & Hora</th>
                <th className="py-3 px-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
              {paginatedSugestoes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 dark:text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Lightbulb size={32} className="text-slate-300 dark:text-slate-700" />
                      <p className="text-xs">Nenhuma sugestão encontrada no Registro Operacional.</p>
                      <button
                        type="button"
                        onClick={() => setIsModalNovaSugestaoOpen(true)}
                        className="text-amber-600 dark:text-amber-400 font-bold hover:underline text-xs mt-1"
                      >
                        Clique aqui para adicionar a primeira
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedSugestoes.map((item) => {
                  const isSelected = selectedIds.includes(item.id);
                  const isAplicada = item.status === 'APLICADO';

                  return (
                    <tr 
                      key={item.id}
                      className={`hover:bg-amber-50/40 dark:hover:bg-slate-800/40 transition group ${
                        isSelected ? 'bg-amber-50/60 dark:bg-amber-950/20' : ''
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="py-3 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedIds([...selectedIds, item.id]);
                            } else {
                              setSelectedIds(selectedIds.filter(id => id !== item.id));
                            }
                          }}
                          className="rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                        />
                      </td>

                      {/* Status com Botão de Toggle */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            if (!isMasterAdmin(user)) {
                              notify.warning('Apenas o Administrador Master tem autorização para alterar o status das sugestões.');
                              return;
                            }
                            handleToggleStatus(item);
                          }}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold transition select-none border ${
                            isMasterAdmin(user)
                              ? 'cursor-pointer hover:scale-105'
                              : 'cursor-not-allowed opacity-85'
                          } ${
                            isAplicada
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-200'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800/60 hover:bg-amber-200'
                          }`}
                          title={isMasterAdmin(user) ? `Clique para marcar como ${isAplicada ? 'Pendente' : 'Aplicado'}` : 'Apenas o Administrador Master pode alterar o status da sugestão'}
                        >
                          {isAplicada ? (
                            <>
                              <CheckCircle2 size={12} className="text-emerald-600 dark:text-emerald-400" />
                              <span>Aplicado</span>
                            </>
                          ) : (
                            <>
                              <Clock size={12} className="text-amber-600 dark:text-amber-400" />
                              <span>Pendente</span>
                            </>
                          )}
                        </button>
                      </td>

                      {/* Sugestão com Botão de Copiar */}
                      <td className="py-3 px-4 max-w-md">
                        <div className="flex items-start justify-between gap-2">
                          <p className={`font-medium leading-relaxed flex-1 ${isAplicada ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-800 dark:text-slate-200'}`}>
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
                      </td>

                      {/* Onde se Aplica */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="inline-block px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-[11px] border border-slate-200/60 dark:border-slate-700/60">
                          {item.ondeSeAplica}
                        </span>
                      </td>

                      {/* Autor */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <User size={12} className="text-slate-400" />
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {item.criadoPor}
                          </span>
                        </div>
                      </td>

                      {/* Data & Hora */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="text-[11px] text-slate-600 dark:text-slate-400">
                          <span className="font-medium">{item.data}</span>
                          {item.hora && <span className="opacity-70 ml-1">às {item.hora}</span>}
                        </div>
                      </td>

                      {/* Ações */}
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleCopiarSugestao(item.sugestao, item.id)}
                            className="p-1.5 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
                            title="Copiar texto da sugestão"
                          >
                            {copiedId === item.id ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleAbrirEdicao(item)}
                            className="p-1.5 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
                            title={podeEditar(item) ? "Editar sua sugestão" : "Editar (requer senha de autorização)"}
                          >
                            <Edit2 size={14} />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSolicitarExclusao(item)}
                            className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
                            title="Excluir (protegido por senha)"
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

        {/* Rodapé com Paginação */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between p-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 text-xs text-slate-500">
            <span>
              Exibindo {(currentPage - 1) * pageSize + 1} a {Math.min(currentPage * pageSize, sugestoesFiltradas.length)} de {sugestoesFiltradas.length} sugestões
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft size={14} />
              </button>

              <span className="px-2 font-bold text-slate-700 dark:text-slate-300">
                {currentPage} / {totalPages}
              </span>

              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal de Nova Sugestão */}
      <NovaQualilabSugestaoModal
        isOpen={isModalNovaSugestaoOpen}
        onClose={() => setIsModalNovaSugestaoOpen(false)}
        onSave={onAddSugestao}
        onRegistrarLog={onRegistrarLog}
      />

      {/* Modal de Edição */}
      {editingSugestao && (
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs select-none animate-in fade-in duration-200"
          onClick={() => setEditingSugestao(null)}
        >
          <div 
            className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-5 sm:p-6 text-slate-800 dark:text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Edit2 size={16} className="text-amber-500" />
                <span>Editar Sugestão</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingSugestao(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1">Onde se Aplica:</label>
                <input
                  type="text"
                  value={editOndeSeAplica}
                  onChange={(e) => setEditOndeSeAplica(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Descrição da Sugestão:</label>
                <textarea
                  rows={4}
                  value={editTexto}
                  onChange={(e) => setEditTexto(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingSugestao(null)}
                  className="px-4 py-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSalvarEdicao}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold shadow-md shadow-amber-500/20"
                >
                  Salvar Alterações
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Senha para Edição de Terceiros ou Exclusão */}
      <FilaSenhaModal
        isOpen={senhaModalConfig.isOpen}
        acaoNome={senhaModalConfig.acaoNome}
        descricao={senhaModalConfig.descricao}
        onClose={() => setSenhaModalConfig(prev => ({ ...prev, isOpen: false }))}
        onSuccess={senhaModalConfig.onSuccess}
      />
    </div>
  );
};

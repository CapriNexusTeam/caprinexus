// src/components/nc_ac2/tabs/NcAc2SugestoesTab.tsx
// Aba Oficial de Sugestões da NCAC 2 Integrada (Padrão Fila de Maquinação com restrição para Wilianjcr)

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
  ShieldCheck,
  Building2,
  Lock,
  List,
  LayoutGrid
} from 'lucide-react';
import { NcAc2Sugestao } from '../../../types/ncAc2Types';
import { FilaSenhaModal } from '../../classificacao/components/FilaSenhaModal';
import { useNotify } from '../../../context/NotificationContext';
import { useAuth } from '../../../context/AuthContext';
import { isMasterAdmin } from '../../../rbac';
import { addNcAc2Log } from '../../../services/ncAc2Data';

interface NcAc2SugestoesTabProps {
  sugestoes: NcAc2Sugestao[];
  onAddSugestao: (sugestao: Omit<NcAc2Sugestao, 'id'>) => Promise<void> | void;
  onUpdateSugestao: (id: string, updates: Partial<NcAc2Sugestao>) => Promise<void> | void;
  onDeleteSugestao: (id: string) => Promise<void> | void;
  isNovaModalExternalOpen?: boolean;
  onSetIsNovaModalExternalOpen?: (open: boolean) => void;
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
}

export const NcAc2SugestoesTab: React.FC<NcAc2SugestoesTabProps> = ({
  sugestoes,
  onAddSugestao,
  onUpdateSugestao,
  onDeleteSugestao,
  isNovaModalExternalOpen,
  onSetIsNovaModalExternalOpen,
  currentUser
}) => {
  const { notify } = useNotify();
  const { user } = useAuth();
  const currentUserName = user?.username || currentUser?.name || currentUser?.email?.split('@')[0] || 'Operador';

  // Modo de visualização: Lista (tabela) ou Cards (Item 11)
  const [viewMode, setViewMode] = useState<'lista' | 'cards'>('lista');

  // Sincronização do modal disparado externamente pelo botão flutuante azul
  React.useEffect(() => {
    if (isNovaModalExternalOpen) {
      setIsModalNovaSugestaoOpen(true);
      onSetIsNovaModalExternalOpen?.(false);
    }
  }, [isNovaModalExternalOpen, onSetIsNovaModalExternalOpen]);

  // Estados de Filtro e Pesquisa
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | 'PENDENTE' | 'APLICADO'>('TODOS');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modal Nova Sugestão
  const [isModalNovaSugestaoOpen, setIsModalNovaSugestaoOpen] = useState(false);
  const [novoSugestaoTexto, setNovoSugestaoTexto] = useState('');
  const [novoOndeSeAplica, setNovoOndeSeAplica] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal Edição
  const [editingSugestao, setEditingSugestao] = useState<NcAc2Sugestao | null>(null);
  const [editTexto, setEditTexto] = useState('');
  const [editOndeSeAplica, setEditOndeSeAplica] = useState('');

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
  const pageSize = 12;

  // Verifica se o usuário é o criador
  const podeEditarDireto = (item: NcAc2Sugestao): boolean => {
    if (!item.criadoPor) return true;
    const itemAuthor = item.criadoPor.trim().toLowerCase();
    const cur = currentUserName.trim().toLowerCase();
    return itemAuthor === cur;
  };

  // Copiar sugestão
  const handleCopiarSugestao = async (texto: string, id: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2500);
      notify.success('Sugestão copiada para a área de transferência!');
    } catch (_) {
      notify.error('Não foi possível copiar o texto da sugestão.');
    }
  };

  // Abertura do Modal de Edição (com senha se não for criador)
  const handleAbrirEdicao = (item: NcAc2Sugestao) => {
    const executar = () => {
      setEditingSugestao(item);
      setEditTexto(item.sugestao);
      setEditOndeSeAplica(item.ondeSeAplica);
    };

    if (podeEditarDireto(item)) {
      executar();
    } else {
      setSenhaModalConfig({
        isOpen: true,
        acaoNome: 'Editar Sugestão de Outro Usuário',
        descricao: `A sugestão selecionada pertence a "${item.criadoPor}". Insira a senha autorizada para prosseguir.`,
        onSuccess: executar
      });
    }
  };

  // Salvar Edição
  const handleSalvarEdicao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSugestao || !editTexto.trim()) return;

    await onUpdateSugestao(editingSugestao.id, {
      sugestao: editTexto.trim(),
      ondeSeAplica: editOndeSeAplica.trim() || 'Geral NCAC 2',
      atualizadoPor: currentUserName,
      atualizadoEm: new Date().toISOString()
    });

    addNcAc2Log(
      'Edição de Sugestão',
      `Sugestão atualizada por ${currentUserName}`,
      `Texto: "${editTexto.trim().slice(0, 60)}..."`,
      currentUserName
    );

    notify.success('Sugestão editada com sucesso!');
    setEditingSugestao(null);
  };

  // Modal homologado de confirmação de exclusão de sugestão
  const [modalDeleteConfirm, setModalDeleteConfirm] = useState<{
    isOpen: boolean;
    item: NcAc2Sugestao | null;
  }>({
    isOpen: false,
    item: null
  });

  // Exclusão com Senha se não for criador
  const handleSolicitarExclusao = (item: NcAc2Sugestao) => {
    const executar = async () => {
      await onDeleteSugestao(item.id);
      addNcAc2Log(
        'Exclusão de Sugestão',
        `Sugestão excluída definitivamente`,
        `Autor original: ${item.criadoPor}. Resumo: "${item.sugestao.slice(0, 50)}..."`,
        currentUserName
      );
      notify.success('Sugestão excluída com sucesso!');
    };

    if (podeEditarDireto(item)) {
      setModalDeleteConfirm({ isOpen: true, item });
    } else {
      setSenhaModalConfig({
        isOpen: true,
        acaoNome: 'Excluir Sugestão de Outro Usuário',
        descricao: `A sugestão selecionada pertence a "${item.criadoPor}". Insira a senha autorizada para confirmar a exclusão.`,
        onSuccess: executar
      });
    }
  };

  const handleConfirmarExclusaoDireta = async () => {
    const item = modalDeleteConfirm.item;
    if (!item) return;

    await onDeleteSugestao(item.id);
    addNcAc2Log(
      'Exclusão de Sugestão',
      `Sugestão excluída definitivamente`,
      `Autor original: ${item.criadoPor}. Resumo: "${item.sugestao.slice(0, 50)}..."`,
      currentUserName
    );
    notify.success('Sugestão excluída com sucesso!');
    setModalDeleteConfirm({ isOpen: false, item: null });
  };

  // ALTERAÇÃO DE STATUS (PENDENTE ↔ APLICADO) - EXCLUSIVO WILIANJCR
  const handleToggleStatus = async (item: NcAc2Sugestao) => {
    if (!isMasterAdmin(user)) {
      notify.warning('Apenas o usuário Wilianjcr tem permissão para alterar o status das sugestões.');
      return;
    }

    const novoStatus = item.status === 'APLICADO' ? 'PENDENTE' : 'APLICADO';
    await onUpdateSugestao(item.id, {
      status: novoStatus,
      atualizadoPor: currentUserName,
      atualizadoEm: new Date().toISOString()
    });

    addNcAc2Log(
      'Status de Sugestão',
      `Status da sugestão alterado para ${novoStatus}`,
      `Autor: ${item.criadoPor}. Alterado por Master Admin ${currentUserName}.`,
      currentUserName
    );

    notify.success(`Sugestão marcada como ${novoStatus === 'APLICADO' ? 'Aplicada' : 'Pendente'}!`);
  };

  // Salvar Nova Sugestão
  const handleSalvarNova = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoSugestaoTexto.trim()) {
      notify.error('Informe a descrição da sugestão.');
      return;
    }

    setIsSubmitting(true);
    const agora = new Date();
    const dataStr = agora.toLocaleDateString('pt-BR');
    const horaStr = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    await onAddSugestao({
      sugestao: novoSugestaoTexto.trim(),
      ondeSeAplica: novoOndeSeAplica.trim() || 'Processo Geral NCAC 2',
      criadoPor: currentUserName,
      criadoEm: agora.toISOString(),
      data: dataStr,
      hora: horaStr,
      status: 'PENDENTE'
    });

    addNcAc2Log(
      'Nova Sugestão',
      `Sugestão registrada por ${currentUserName}`,
      `Onde se aplica: ${novoOndeSeAplica || 'Geral'}. Resumo: "${novoSugestaoTexto.trim().slice(0, 60)}..."`,
      currentUserName
    );

    notify.success('Sugestão registrada com sucesso!');
    setNovoSugestaoTexto('');
    setNovoOndeSeAplica('');
    setIsModalNovaSugestaoOpen(false);
    setIsSubmitting(false);
  };

  // Filtros aplicados
  const sugestoesFiltradas = useMemo(() => {
    return sugestoes.filter(s => {
      const matchStatus = statusFilter === 'TODOS' || s.status === statusFilter;
      const term = searchTerm.toLowerCase();
      const matchSearch = !term ||
        s.sugestao.toLowerCase().includes(term) ||
        (s.ondeSeAplica || '').toLowerCase().includes(term) ||
        (s.criadoPor || '').toLowerCase().includes(term);

      return matchStatus && matchSearch;
    });
  }, [sugestoes, statusFilter, searchTerm]);

  // Paginação
  const totalPages = Math.max(1, Math.ceil(sugestoesFiltradas.length / pageSize));
  const displayedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sugestoesFiltradas.slice(start, start + pageSize);
  }, [sugestoesFiltradas, currentPage, pageSize]);

  return (
    <div className="space-y-6">
      
      {/* BARRA SUPERIOR: PESQUISA, FILTROS E BOTÃO DE NOVA SUGESTÃO */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        
        {/* Pesquisa */}
        <div className="relative flex-1 w-full md:w-auto">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Buscar sugestão, autor ou onde se aplica..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-emerald-500 text-xs"
          />
        </div>

        {/* Filtro Status + Seletor Lista/Cards */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
          <div className="flex items-center space-x-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
            <button
              type="button"
              onClick={() => { setStatusFilter('TODOS'); setCurrentPage(1); }}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                statusFilter === 'TODOS' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
              }`}
            >
              Todos ({sugestoes.length})
            </button>
            <button
              type="button"
              onClick={() => { setStatusFilter('PENDENTE'); setCurrentPage(1); }}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                statusFilter === 'PENDENTE' ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-500'
              }`}
            >
              Pendentes ({sugestoes.filter(s => s.status === 'PENDENTE').length})
            </button>
            <button
              type="button"
              onClick={() => { setStatusFilter('APLICADO'); setCurrentPage(1); }}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                statusFilter === 'APLICADO' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500'
              }`}
            >
              Aplicados ({sugestoes.filter(s => s.status === 'APLICADO').length})
            </button>
          </div>

          {/* Seletor Lista / Cards (Item 11) */}
          <div className="flex items-center space-x-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setViewMode('lista')}
              className={`p-1.5 rounded-lg font-bold text-xs flex items-center gap-1 transition-colors ${
                viewMode === 'lista'
                  ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
              title="Visualização em Lista (Tabela)"
            >
              <List className="w-4 h-4" />
              <span className="hidden sm:inline">Lista</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`p-1.5 rounded-lg font-bold text-xs flex items-center gap-1 transition-colors ${
                viewMode === 'cards'
                  ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
              title="Visualização em Cards"
            >
              <LayoutGrid className="w-4 h-4" />
              <span className="hidden sm:inline">Cards</span>
            </button>
          </div>
        </div>
      </div>

      {/* RENDERIZAÇÃO: TABELA (LISTA) OU CARDS */}
      {viewMode === 'lista' ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="overflow-x-auto overscroll-contain">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-950 text-white font-bold border-b border-slate-800">
                  <th className="p-3 text-center w-28 border-r border-slate-800">Data / Hora</th>
                  <th className="p-3 border-r border-slate-800 w-44">Onde se Aplica</th>
                  <th className="p-3 border-r border-slate-800">Sugestão / Ideia</th>
                  <th className="p-3 border-r border-slate-800 w-36">Autor</th>
                  <th className="p-3 text-center border-r border-slate-800 w-28">Status</th>
                  <th className="p-3 text-center w-36">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {displayedItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-slate-400 italic">
                      Nenhuma sugestão encontrada com os filtros selecionados.
                    </td>
                  </tr>
                ) : (
                  displayedItems.map(item => {
                    const isAplicado = item.status === 'APLICADO';
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="p-3 text-center font-mono text-[11px] text-slate-500 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                          {item.data}<br /><span className="text-[10px] text-slate-400">{item.hora}</span>
                        </td>
                        <td className="p-3 font-semibold text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800">
                          {item.ondeSeAplica || 'Geral'}
                        </td>
                        <td className="p-3 text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800 max-w-md">
                          <p className="whitespace-pre-wrap">{item.sugestao}</p>
                        </td>
                        <td className="p-3 text-slate-600 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                          <span className="flex items-center gap-1">
                            <User className="w-3 h-3 text-slate-400" />
                            {item.criadoPor || 'Anônimo'}
                          </span>
                        </td>
                        <td className="p-3 text-center border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            isAplicado
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                              : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                          }`}>
                            {isAplicado ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                            {isAplicado ? 'Aplicado' : 'Pendente'}
                          </span>
                        </td>
                        <td className="p-3 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center space-x-1">
                            <button
                              type="button"
                              onClick={() => handleCopiarSugestao(item.sugestao, item.id)}
                              className={`p-1.5 rounded-lg border transition-colors ${
                                copiedId === item.id 
                                  ? 'bg-emerald-500 text-white border-emerald-500' 
                                  : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                              }`}
                              title="Copiar Sugestão"
                            >
                              {copiedId === item.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(item)}
                              className={`p-1.5 rounded-lg border transition-colors ${
                                isAplicado 
                                  ? 'border-emerald-500/40 text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40' 
                                  : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-emerald-600'
                              }`}
                              title={isAplicado ? "Reabrir para Pendente" : "Marcar como Aplicado"}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAbrirEdicao(item)}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-sky-600 transition-colors"
                              title="Editar Sugestão"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSolicitarExclusao(item)}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 hover:border-rose-300 transition-colors"
                              title="Excluir Sugestão"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
      ) : (
        /* GRID DE CARDS */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {displayedItems.length === 0 ? (
          <div className="col-span-full p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
            <Lightbulb className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
              Nenhuma sugestão encontrada com os filtros selecionados.
            </p>
          </div>
        ) : (
          displayedItems.map(item => {
            const isAplicado = item.status === 'APLICADO';

            return (
              <div 
                key={item.id}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between space-y-4 hover:border-emerald-500/40 transition-all"
              >
                <div className="space-y-3">
                  {/* Cabeçalho do Card */}
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-400 flex items-center space-x-1">
                      <Clock className="w-3 h-3" />
                      <span>{item.data} às {item.hora}</span>
                    </span>

                    {/* Botão de Status (Exclusivo Wilianjcr) */}
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(item)}
                      title={isMasterAdmin(user) ? "Clique para alternar entre Pendente e Aplicado" : "Apenas o usuário Wilianjcr tem permissão para alterar o status"}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold flex items-center space-x-1 transition-all ${
                        isAplicado 
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 hover:bg-emerald-200' 
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 hover:bg-amber-200'
                      }`}
                    >
                      {isAplicado ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      <span>{item.status}</span>
                    </button>
                  </div>

                  {/* Texto da Sugestão */}
                  <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed font-medium">
                    {item.sugestao}
                  </p>

                  {/* Onde se aplica & Autor */}
                  <div className="space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
                    <div className="flex items-center space-x-1">
                      <Building2 className="w-3 h-3 text-slate-400" />
                      <span>Onde se aplica: <strong>{item.ondeSeAplica}</strong></span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <User className="w-3 h-3 text-slate-400" />
                      <span>Autor: <strong>{item.criadoPor}</strong></span>
                    </div>
                  </div>
                </div>

                {/* Rodapé de Ações do Card */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <button
                    type="button"
                    onClick={() => handleCopiarSugestao(item.sugestao, item.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors flex items-center space-x-1"
                    title="Copiar texto"
                  >
                    {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span className="text-[10px]">{copiedId === item.id ? 'Copiado!' : 'Copiar'}</span>
                  </button>

                  <div className="flex items-center space-x-1">
                    <button
                      type="button"
                      onClick={() => handleAbrirEdicao(item)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                      title="Editar Sugestão"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSolicitarExclusao(item)}
                      className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors"
                      title="Excluir Sugestão"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    )}

      {/* PAGINAÇÃO */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center space-x-2 pt-4">
          <button
            type="button"
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs text-slate-500 font-semibold px-2">
            Página {currentPage} de {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* MODAL: NOVA SUGESTÃO */}
      {isModalNovaSugestaoOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-sky-600 to-blue-600 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Lightbulb className="w-5 h-5" />
                <h4 className="font-bold text-base">Nova Sugestão</h4>
              </div>
              <button
                type="button"
                onClick={() => setIsModalNovaSugestaoOpen(false)}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSalvarNova} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Descrição da Ideia / Melhoria *
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="Descreva claramente qual problema foi identificado e qual a sua proposta de melhoria..."
                  value={novoSugestaoTexto}
                  onChange={(e) => setNovoSugestaoTexto(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-emerald-500 text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Onde se Aplica? (Setor / Processo / Máquina)
                </label>
                <input
                  type="text"
                  placeholder="Ex: Armazém Central / Linha 2 de Rebenefício / FMEA..."
                  value={novoOndeSeAplica}
                  onChange={(e) => setNovoOndeSeAplica(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-emerald-500 text-xs"
                />
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-[11px] text-slate-500">
                <span>Autor: <strong>{currentUserName}</strong></span>
                <span>Registro automático com data e hora atual</span>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalNovaSugestaoOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold shadow-md shadow-sky-600/20 flex items-center space-x-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Salvando...' : 'Enviar Sugestão'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDITAR SUGESTÃO */}
      {editingSugestao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-800 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Edit2 className="w-4 h-4 text-emerald-400" />
                <h4 className="font-bold text-sm">Editar Sugestão</h4>
              </div>
              <button
                type="button"
                onClick={() => setEditingSugestao(null)}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSalvarEdicao} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Texto da Sugestão
                </label>
                <textarea
                  required
                  rows={4}
                  value={editTexto}
                  onChange={(e) => setEditTexto(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-emerald-500 text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Onde se Aplica?
                </label>
                <input
                  type="text"
                  value={editOndeSeAplica}
                  onChange={(e) => setEditOndeSeAplica(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-emerald-500 text-xs"
                />
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingSugestao(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                >
                  Salvar Alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE SENHA DE SEGURANÇA */}
      <FilaSenhaModal
        isOpen={senhaModalConfig.isOpen}
        onClose={() => setSenhaModalConfig(prev => ({ ...prev, isOpen: false }))}
        onSuccess={senhaModalConfig.onSuccess}
        acaoNome={senhaModalConfig.acaoNome}
        descricao={senhaModalConfig.descricao}
      />

      {/* Botão Flutuante + Nova Sugestão Azul (Item 6) */}
      <div className="fixed bottom-24 sm:bottom-8 right-5 sm:right-7 z-50 flex flex-col items-end gap-2 print:hidden">
        <button
          type="button"
          onClick={() => {
            setNovoSugestaoTexto('');
            setNovoOndeSeAplica('');
            setIsModalNovaSugestaoOpen(true);
          }}
          aria-label="Nova sugestão"
          className="w-14 h-14 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 active:scale-90 cursor-pointer text-white ring-4 ring-sky-500/20 hover:scale-105 z-50 bg-sky-600 hover:bg-sky-500 shadow-sky-500/30 group focus:outline-hidden focus:ring-4 focus:ring-sky-500/40"
          title="Nova sugestão"
        >
          <Plus size={30} className="stroke-[2.5]" />
        </button>
      </div>

      {/* MODAL HOMOLOGADO: EXCLUSÃO DE SUGESTÃO */}
      {modalDeleteConfirm.isOpen && modalDeleteConfirm.item && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
          onClick={() => setModalDeleteConfirm({ isOpen: false, item: null })}
        >
          <div 
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-md w-full shadow-2xl space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-rose-100 dark:bg-rose-950/50 text-rose-600">
                <Trash2 size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Excluir Sugestão de Melhoria
                </h3>
                <p className="text-xs text-slate-500">
                  {modalDeleteConfirm.item.ondeSeAplica || `Autor: ${modalDeleteConfirm.item.criadoPor}`}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-1.5 text-xs">
              <span className="text-slate-500 dark:text-slate-400 block font-medium">Sugestão:</span>
              <p className="font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-3">
                "{modalDeleteConfirm.item.sugestao}"
              </p>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Deseja realmente excluir esta sugestão? Esta ação removerá o registro definitivamente.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setModalDeleteConfirm({ isOpen: false, item: null })}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarExclusaoDireta}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Trash2 size={14} /> Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

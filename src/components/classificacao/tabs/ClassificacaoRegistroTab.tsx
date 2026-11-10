import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  QualilabApontamento, 
  QualilabCategoria, 
  QualilabStatus,
  QualilabSubTab,
  QualilabSugestao,
  QualilabLog,
  QualilabLogAcao,
  QualilabNotificacaoItem
} from '../qualilabTypes';
import { 
  loadStoredQualilabApontamentos, 
  saveStoredQualilabApontamentos,
  loadStoredQualilabSubtipos,
  saveStoredQualilabSubtipos,
  loadStoredQualilabResponsaveis,
  saveStoredQualilabResponsaveis,
  loadStoredQualilabSugestoes,
  saveStoredQualilabSugestoes,
  loadStoredQualilabLogs,
  saveStoredQualilabLogs,
  loadStoredQualilabNotificacoes,
  saveStoredQualilabNotificacoes,
  SETORES_PADRAO_INICIAIS
} from '../qualilabData';
import { QualilabDashboardTab } from './QualilabDashboardTab';
import { QualilabColetaApontamentoTab } from './QualilabColetaApontamentoTab';
import { QualilabApontamentoTab } from './QualilabApontamentoTab';
import { QualilabCadastrosTab } from './QualilabCadastrosTab';
import { QualilabSugestoesTab } from './QualilabSugestoesTab';
import { QualilabLogsTab } from './QualilabLogsTab';
import { QualilabNotificacoesPopover } from '../components/QualilabNotificacoesPopover';
import { NovaQualilabSugestaoModal } from '../components/NovaQualilabSugestaoModal';
import { ApontamentoModal } from '../components/ApontamentoModal';
import { useFirestoreCollection } from '../../../hooks/useFirestoreCollection';
import { useNotify } from '../../../context/NotificationContext';
import { useAuth } from '../../../context/AuthContext';
import { 
  LayoutDashboard, 
  PlusCircle, 
  TableProperties, 
  Settings2, 
  Lightbulb, 
  FileText, 
  Coffee, 
  Plus, 
  ChevronDown,
  Sparkles
} from 'lucide-react';

export const ClassificacaoRegistroTab: React.FC = () => {
  const { notify } = useNotify();
  const { user } = useAuth();
  const currentUserName = user?.username || user?.email?.split('@')[0] || 'Operador';

  // Sub-aba ativa (recuperada do cache local para não perder ao atualizar a página)
  const [subTab, setSubTab] = useState<QualilabSubTab>(() => {
    try {
      const saved = localStorage.getItem('talos_qualilab_subtab');
      if (saved && ['dashboard', 'novo', 'cadastros', 'sugestoes', 'logs'].includes(saved)) {
        return saved as QualilabSubTab;
      }
    } catch {}
    return 'dashboard';
  });

  useEffect(() => {
    try {
      localStorage.setItem('talos_qualilab_subtab', subTab);
    } catch {}
  }, [subTab]);

  // Modais de Ação Rápida disparados pelo botão + Contextual
  const [isModalNovaSugestaoOpen, setIsModalNovaSugestaoOpen] = useState(false);
  const [isModalNovoApontamentoOpen, setIsModalNovoApontamentoOpen] = useState(false);
  const [isPlusMenuOpen, setIsPlusMenuOpen] = useState(false);
  const plusMenuRef = useRef<HTMLDivElement>(null);

  // Fecha o menu de escolha ao clicar fora
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (plusMenuRef.current && !plusMenuRef.current.contains(e.target as Node)) {
        setIsPlusMenuOpen(false);
      }
    };
    if (isPlusMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isPlusMenuOpen]);

  // 1. Conexão Firestore: Apontamentos
  const {
    data: firestoreApontamentos,
    loading: loadingApontamentos,
    error: errorApontamentos,
    addDoc: firestoreAddDoc,
    updateDoc: firestoreUpdateDoc,
    deleteDoc: firestoreDeleteDoc,
    batchAdd: firestoreBatchAdd,
  } = useFirestoreCollection<QualilabApontamento>('qualilab_apontamentos', {
    orderByField: 'dataEntrada',
    orderDirection: 'desc'
  });

  const [localApontamentos, setLocalApontamentos] = useState<QualilabApontamento[]>(() => 
    loadStoredQualilabApontamentos()
  );

  const apontamentos = useMemo<QualilabApontamento[]>(() => {
    if (!loadingApontamentos && !errorApontamentos) {
      return firestoreApontamentos;
    }
    if (firestoreApontamentos && firestoreApontamentos.length > 0) {
      return firestoreApontamentos;
    }
    return localApontamentos;
  }, [firestoreApontamentos, loadingApontamentos, errorApontamentos, localApontamentos]);

  useEffect(() => {
    if (!loadingApontamentos && !errorApontamentos) {
      setLocalApontamentos(firestoreApontamentos);
      saveStoredQualilabApontamentos(firestoreApontamentos);
    }
  }, [firestoreApontamentos, loadingApontamentos, errorApontamentos]);

  // 2. Conexão Firestore: Sugestões Exclusivas
  const {
    data: firestoreSugestoes,
    loading: loadingSugestoes,
    error: errorSugestoes,
    addDoc: firestoreAddSugestao,
    updateDoc: firestoreUpdateSugestaoDoc,
    deleteDoc: firestoreDeleteSugestaoDoc
  } = useFirestoreCollection<QualilabSugestao>('qualilab_sugestoes', {
    orderByField: 'dataHoraIso',
    orderDirection: 'desc'
  });

  const [localSugestoes, setLocalSugestoes] = useState<QualilabSugestao[]>(() => 
    loadStoredQualilabSugestoes()
  );

  const sugestoes = useMemo<QualilabSugestao[]>(() => {
    if (!loadingSugestoes && !errorSugestoes) {
      return firestoreSugestoes;
    }
    if (firestoreSugestoes && firestoreSugestoes.length > 0) {
      return firestoreSugestoes;
    }
    return localSugestoes;
  }, [firestoreSugestoes, loadingSugestoes, errorSugestoes, localSugestoes]);

  useEffect(() => {
    saveStoredQualilabSugestoes(sugestoes);
  }, [sugestoes]);

  // 3. Conexão Firestore: Logs Exclusivos
  const {
    data: firestoreLogs,
    addDoc: firestoreAddLog,
    batchAdd: firestoreBatchAddLogs
  } = useFirestoreCollection<QualilabLog>('qualilab_logs', {
    orderByField: 'dataHora',
    orderDirection: 'desc'
  });

  const [localLogs, setLocalLogs] = useState<QualilabLog[]>(() => 
    loadStoredQualilabLogs()
  );

  const logs = useMemo<QualilabLog[]>(() => {
    if (firestoreLogs && firestoreLogs.length > 0) {
      return firestoreLogs;
    }
    return localLogs;
  }, [firestoreLogs, localLogs]);

  useEffect(() => {
    saveStoredQualilabLogs(logs);
  }, [logs]);

  // 4. Conexão Firestore: Notificações Exclusivas
  const {
    data: firestoreNotificacoes,
    addDoc: firestoreAddNotificacao,
    deleteDoc: firestoreDeleteNotificacao
  } = useFirestoreCollection<QualilabNotificacaoItem>('qualilab_notificacoes', {
    orderByField: 'dataHora',
    orderDirection: 'desc'
  });

  const [localNotificacoes, setLocalNotificacoes] = useState<QualilabNotificacaoItem[]>(() => 
    loadStoredQualilabNotificacoes()
  );

  const notificacoes = useMemo<QualilabNotificacaoItem[]>(() => {
    if (firestoreNotificacoes && firestoreNotificacoes.length > 0) {
      return firestoreNotificacoes;
    }
    return localNotificacoes;
  }, [firestoreNotificacoes, localNotificacoes]);

  useEffect(() => {
    saveStoredQualilabNotificacoes(notificacoes);
  }, [notificacoes]);

  // Subtipos e Responsáveis
  const [subtipos, setSubtipos] = useState<string[]>(() => loadStoredQualilabSubtipos());
  useEffect(() => {
    saveStoredQualilabSubtipos(subtipos);
  }, [subtipos]);

  const [responsaveis, setResponsaveis] = useState<string[]>(() => loadStoredQualilabResponsaveis());
  useEffect(() => {
    saveStoredQualilabResponsaveis(responsaveis);
  }, [responsaveis]);

  // REGISTRADOR DE LOG CENTRAL DO MÓDULO
  const handleRegistrarLog = (acao: QualilabLogAcao, titulo: string, detalhes?: string) => {
    const id = `log-ql-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const novoLog: QualilabLog = {
      id,
      dataHora: new Date().toISOString(),
      usuario: currentUserName,
      acao,
      titulo,
      detalhes
    };

    setLocalLogs(prev => [novoLog, ...prev]);
    firestoreAddLog(novoLog, id).catch(console.warn);
  };

  const handleClearLogs = () => {
    setLocalLogs([]);
    saveStoredQualilabLogs([]);
    notify.success('Histórico de logs do Registro Operacional limpo com sucesso.');
  };

  // HANDLERS DE APONTAMENTO
  const handleAddApontamento = async (item: Omit<QualilabApontamento, 'id'>) => {
    const id = `apt-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const novo: QualilabApontamento = {
      ...item,
      id,
      criadoEm: new Date().toISOString()
    };

    const previous = localApontamentos;
    setLocalApontamentos(prev => [novo, ...prev]);
    try {
      await firestoreAddDoc(novo, id);
    } catch (err: any) {
      setLocalApontamentos(previous);
      notify.error({
        title: 'Erro ao Registrar',
        message: err?.message || 'Não foi possível salvar o apontamento no servidor.'
      });
      return;
    }

    // Registra Log
    handleRegistrarLog(
      'CRIACAO',
      `Novo Lote/Amostra Apontado: ${novo.loteRef}`,
      `Categoria: ${novo.categoria} (${novo.subtipo}) • Resp: ${novo.responsavel} • Setor: ${novo.setor}`
    );

    notify.success({
      title: 'Tarefa Registrada',
      message: `Apontamento de ${novo.categoria} para lote ${novo.loteRef} inserido com sucesso!`
    });
  };

  const handleUpdateApontamento = async (item: QualilabApontamento) => {
    const previous = localApontamentos;
    setLocalApontamentos(prev => prev.map(a => a.id === item.id ? item : a));
    try {
      await firestoreUpdateDoc(item.id, item);
    } catch (err: any) {
      setLocalApontamentos(previous);
      notify.error({
        title: 'Erro ao Atualizar',
        message: err?.message || 'Não foi possível atualizar o apontamento no servidor.'
      });
      return;
    }

    handleRegistrarLog(
      'EDICAO',
      `Apontamento Atualizado: ${item.loteRef}`,
      `Status: ${item.status} • Resp: ${item.responsavel}`
    );

    notify.success({
      title: 'Apontamento Atualizado',
      message: `Lote ${item.loteRef} atualizado (${item.status}).`
    });
  };

  const handleDeleteApontamento = async (id: string) => {
    const itemTarget = apontamentos.find(a => a.id === id);
    const previous = localApontamentos;
    setLocalApontamentos(prev => prev.filter(a => a.id !== id));
    try {
      await firestoreDeleteDoc(id);
    } catch (err: any) {
      setLocalApontamentos(previous);
      notify.error({
        title: 'Erro ao Excluir',
        message: err?.message || 'Não foi possível excluir o apontamento do servidor.'
      });
      return;
    }

    if (itemTarget) {
      handleRegistrarLog(
        'EXCLUSAO',
        `Apontamento Excluído: ${itemTarget.loteRef}`,
        `Categoria: ${itemTarget.categoria} • Fornecedor: ${itemTarget.fornecedorCliente}`
      );
    }

    notify.info({
      title: 'Apontamento Removido',
      message: 'O registro foi excluído com sucesso.'
    });
  };

  const handleBatchAddApontamentos = async (items: Omit<QualilabApontamento, 'id'>[]) => {
    const comId: QualilabApontamento[] = items.map(item => ({
      ...item,
      id: `apt-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      criadoEm: new Date().toISOString()
    }));

    setLocalApontamentos(prev => [...comId, ...prev]);
    try {
      if (firestoreBatchAdd) {
        await firestoreBatchAdd(comId);
      } else {
        for (const item of comId) {
          await firestoreAddDoc(item, item.id);
        }
      }
    } catch (_) {}

    handleRegistrarLog(
      'IMPORTACAO',
      `Importação em Lote Concluída`,
      `${comId.length} apontamentos importados via planilha`
    );

    notify.success({
      title: 'Importação Concluída',
      message: `${comId.length} apontamentos importados para o QUALILAB!`
    });
  };

  // HANDLERS DE SUGESTÕES
  const handleAddSugestao = async (nova: Omit<QualilabSugestao, 'id'> & { id?: string }) => {
    const id = nova.id || `sug-ql-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const sugestaoItem: QualilabSugestao = {
      ...nova,
      id
    };

    setLocalSugestoes(prev => [sugestaoItem, ...prev]);
    try {
      await firestoreAddSugestao(sugestaoItem, id);
    } catch (_) {}
  };

  const handleUpdateSugestao = async (id: string, updates: Partial<QualilabSugestao>) => {
    setLocalSugestoes(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
    try {
      await firestoreUpdateSugestaoDoc(id, updates);
    } catch (_) {}
  };

  const handleDeleteSugestao = async (id: string) => {
    setLocalSugestoes(prev => prev.filter(s => s.id !== id));
    try {
      await firestoreDeleteSugestaoDoc(id);
    } catch (_) {}
  };

  const handleBatchDeleteSugestoes = async (ids: string[]) => {
    const setIds = new Set(ids);
    setLocalSugestoes(prev => prev.filter(s => !setIds.has(s.id)));
    for (const id of ids) {
      try {
        await firestoreDeleteSugestaoDoc(id);
      } catch (_) {}
    }
  };

  // HANDLERS DE NOTIFICAÇÕES
  const handleDeleteNotificacao = async (id: string) => {
    setLocalNotificacoes(prev => prev.filter(n => n.id !== id));
    try {
      await firestoreDeleteNotificacao(id);
    } catch (_) {}
  };

  const handleClearNotificacoes = async () => {
    setLocalNotificacoes([]);
    saveStoredQualilabNotificacoes([]);
    for (const n of notificacoes) {
      try {
        await firestoreDeleteNotificacao(n.id);
      } catch (_) {}
    }
  };

  // HANDLERS DE CADASTROS (Subtipos e Responsáveis)
  const handleAddSubtipo = (novo: string) => {
    setSubtipos(prev => [...prev, novo]);
    handleRegistrarLog('CADASTRO', 'Novo Subtipo Adicionado', `Subtipo: "${novo}"`);
    notify.success({
      title: 'Subtipo Adicionado',
      message: `Subtipo "${novo}" disponível para seleção.`
    });
  };

  const handleRemoveSubtipo = (nome: string) => {
    setSubtipos(prev => prev.filter(s => s !== nome));
    handleRegistrarLog('CADASTRO', 'Subtipo Removido', `Subtipo: "${nome}"`);
    notify.info({
      title: 'Subtipo Removido',
      message: `Subtipo "${nome}" removido dos cadastros.`
    });
  };

  const handleAddResponsavel = (novo: string) => {
    setResponsaveis(prev => [...prev, novo]);
    handleRegistrarLog('CADASTRO', 'Novo Responsável Cadastrado', `Colaborador: "${novo}"`);
    notify.success({
      title: 'Colaborador Cadastrado',
      message: `${novo} integrado à equipe do laboratório.`
    });
  };

  const handleRemoveResponsavel = (nome: string) => {
    setResponsaveis(prev => prev.filter(r => r !== nome));
    handleRegistrarLog('CADASTRO', 'Responsável Removido', `Colaborador: "${nome}"`);
    notify.info({
      title: 'Colaborador Removido',
      message: `${nome} removido da lista ativa.`
    });
  };

  // Contadores para os badges das sub-abas
  const totalPendentes = useMemo(() => {
    return apontamentos.filter(a => a.status !== 'Concluído').length;
  }, [apontamentos]);

  const totalSugestoesPendentes = useMemo(() => {
    return sugestoes.filter(s => s.status === 'PENDENTE').length;
  }, [sugestoes]);

  // Disparo contextual do botão +
  const handleContextualPlusClick = () => {
    switch (subTab) {
      case 'dashboard':
        setIsPlusMenuOpen(prev => !prev);
        break;
      case 'apontamento':
        // No formulário de apontamento, foca ou abre modal
        setIsModalNovoApontamentoOpen(true);
        break;
      case 'registro':
        setIsModalNovoApontamentoOpen(true);
        break;
      case 'cadastros':
        // Rola até o formulário de cadastro ou notifica
        notify.info('Utilize os campos abaixo para cadastrar novos subtipos ou responsáveis.');
        break;
      case 'sugestoes':
        setIsModalNovaSugestaoOpen(true);
        break;
      case 'logs':
        notify.info('Os registros de log são gerados automaticamente pelas ações do sistema.');
        break;
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-Navegação Oficial com 6 Abas + Botão Contextual + Notificações */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md p-2.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        {/* Menu das 6 Abas */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full lg:w-auto pb-1 lg:pb-0">
          {/* Aba 1: Dashboard */}
          <button
            type="button"
            onClick={() => setSubTab('dashboard')}
            className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer select-none ${
              subTab === 'dashboard'
                ? 'bg-[#0b2545] text-white shadow-md shadow-blue-900/30 font-black'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <LayoutDashboard size={15} />
            <span>Dashboard</span>
          </button>

          {/* Aba 2: Apontamento (Coleta Rápida) */}
          <button
            type="button"
            onClick={() => setSubTab('apontamento')}
            className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer select-none ${
              subTab === 'apontamento'
                ? 'bg-[#0b2545] text-white shadow-md shadow-blue-900/30 font-black'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <PlusCircle size={15} />
            <span>Apontamento</span>
          </button>

          {/* Aba 3: Registro (Tabela Geral de Registros) */}
          <button
            type="button"
            onClick={() => setSubTab('registro')}
            className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer select-none ${
              subTab === 'registro'
                ? 'bg-[#0b2545] text-white shadow-md shadow-blue-900/30 font-black'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <TableProperties size={15} />
            <span>Registro</span>
            {totalPendentes > 0 && (
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-bold ${
                subTab === 'registro' ? 'bg-amber-400 text-slate-950' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
              }`}>
                {totalPendentes}
              </span>
            )}
          </button>

          {/* Aba 4: Central de Apoio (Cadastros) */}
          <button
            type="button"
            onClick={() => setSubTab('cadastros')}
            className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer select-none ${
              subTab === 'cadastros'
                ? 'bg-[#0b2545] text-white shadow-md shadow-blue-900/30 font-black'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Settings2 size={15} />
            <span>Central de Apoio</span>
          </button>

          {/* Aba 5: Sugestões */}
          <button
            type="button"
            onClick={() => setSubTab('sugestoes')}
            className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer select-none ${
              subTab === 'sugestoes'
                ? 'bg-[#0b2545] text-white shadow-md shadow-blue-900/30 font-black btn-sugestoes-pulse-active'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 btn-sugestoes-pulse'
            }`}
          >
            <Lightbulb size={15} />
            <span>Sugestões</span>
            {totalSugestoesPendentes > 0 && (
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-bold ${
                subTab === 'sugestoes' ? 'bg-amber-400 text-slate-950' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
              }`}>
                {totalSugestoesPendentes}
              </span>
            )}
          </button>

          {/* Aba 6: Log */}
          <button
            type="button"
            onClick={() => setSubTab('logs')}
            className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer select-none ${
              subTab === 'logs'
                ? 'bg-[#0b2545] text-white shadow-md shadow-blue-900/30 font-black'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <FileText size={15} />
            <span>Log</span>
            {logs.length > 0 && (
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-bold ${
                subTab === 'logs' ? 'bg-blue-300 text-slate-950' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
              }`}>
                {logs.length}
              </span>
            )}
          </button>
        </div>

        {/* Lado Direito: Botão + Contextual & Notificações Exclusivas */}
        <div className="flex items-center justify-end gap-2 shrink-0">
          {/* Botão + Contextual */}
          <div className="relative" ref={plusMenuRef}>
            <button
              type="button"
              onClick={handleContextualPlusClick}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-md shadow-amber-500/20 transition-all cursor-pointer select-none"
              title={
                subTab === 'dashboard'
                  ? 'Escolher o que deseja cadastrar'
                  : subTab === 'sugestoes'
                  ? 'Nova Sugestão de Melhoria'
                  : 'Novo Apontamento / Lote'
              }
            >
              <Plus size={16} />
              <span className="hidden sm:inline">
                {subTab === 'sugestoes' ? 'Nova Sugestão' : 'Novo Registro'}
              </span>
              {subTab === 'dashboard' && <ChevronDown size={13} className="opacity-80" />}
            </button>

            {/* Menu Suspenso de Escolha no Dashboard */}
            {isPlusMenuOpen && subTab === 'dashboard' && (
              <div className="absolute right-0 top-full mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-2 z-50 text-xs animate-in fade-in zoom-in-95 select-none">
                <div className="text-[10px] font-bold uppercase text-slate-400 px-2 py-1">
                  O que deseja registrar?
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsPlusMenuOpen(false);
                    setSubTab('apontamento');
                  }}
                  className="w-full text-left p-2 rounded-xl hover:bg-amber-50 dark:hover:bg-slate-800 flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200 transition"
                >
                  <Coffee size={14} className="text-amber-500" />
                  <span>Novo Apontamento / Amostra</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsPlusMenuOpen(false);
                    setIsModalNovaSugestaoOpen(true);
                  }}
                  className="w-full text-left p-2 rounded-xl hover:bg-amber-50 dark:hover:bg-slate-800 flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200 transition"
                >
                  <Lightbulb size={14} className="text-purple-500" />
                  <span>Nova Sugestão de Melhoria</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsPlusMenuOpen(false);
                    setSubTab('cadastros');
                  }}
                  className="w-full text-left p-2 rounded-xl hover:bg-amber-50 dark:hover:bg-slate-800 flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200 transition"
                >
                  <Settings2 size={14} className="text-blue-500" />
                  <span>Novo Cadastro de Apoio</span>
                </button>
              </div>
            )}
          </div>

          {/* Sino de Notificações Exclusivo do Registro Operacional */}
          <QualilabNotificacoesPopover
            notificacoesDb={localNotificacoes}
            sugestoes={localSugestoes}
            apontamentos={apontamentos}
            logs={localLogs}
            onDeleteNotificacao={handleDeleteNotificacao}
            onClearNotificacoes={handleClearNotificacoes}
            onNavigateToTab={(tab) => setSubTab(tab)}
          />
        </div>
      </div>

      {/* Renderização da Sub-Aba Selecionada */}
      <div>
        {/* Aba 1: Dashboard */}
        {subTab === 'dashboard' && (
          <QualilabDashboardTab
            apontamentos={apontamentos}
            subtipos={subtipos}
            responsaveis={responsaveis}
            onNavigateToApontamento={() => setSubTab('registro')}
          />
        )}

        {/* Aba 2: Apontamento (Coleta Rápida) */}
        {subTab === 'apontamento' && (
          <QualilabColetaApontamentoTab
            apontamentos={apontamentos}
            subtipos={subtipos}
            responsaveis={responsaveis}
            onAddApontamento={handleAddApontamento}
            onNavigateToRegistro={() => setSubTab('registro')}
          />
        )}

        {/* Aba 3: Registro (Tabela Geral de Registros com Filtros e Exportação) */}
        {subTab === 'registro' && (
          <QualilabApontamentoTab
            apontamentos={apontamentos}
            subtipos={subtipos}
            responsaveis={responsaveis}
            onAddApontamento={handleAddApontamento}
            onUpdateApontamento={handleUpdateApontamento}
            onDeleteApontamento={handleDeleteApontamento}
            onBatchAddApontamentos={handleBatchAddApontamentos}
          />
        )}

        {/* Aba 4: Central de Apoio (Cadastros) */}
        {subTab === 'cadastros' && (
          <QualilabCadastrosTab
            subtipos={subtipos}
            responsaveis={responsaveis}
            setores={SETORES_PADRAO_INICIAIS}
            apontamentos={apontamentos}
            onAddSubtipo={handleAddSubtipo}
            onRemoveSubtipo={handleRemoveSubtipo}
            onAddResponsavel={handleAddResponsavel}
            onRemoveResponsavel={handleRemoveResponsavel}
          />
        )}

        {/* Aba 5: Sugestões */}
        {subTab === 'sugestoes' && (
          <QualilabSugestoesTab
            sugestoes={sugestoes}
            onAddSugestao={handleAddSugestao}
            onUpdateSugestao={handleUpdateSugestao}
            onDeleteSugestao={handleDeleteSugestao}
            onBatchDeleteSugestoes={handleBatchDeleteSugestoes}
            onRegistrarLog={handleRegistrarLog}
          />
        )}

        {/* Aba 6: Log */}
        {subTab === 'logs' && (
          <QualilabLogsTab
            logs={logs}
            onClearLogs={handleClearLogs}
          />
        )}
      </div>

      {/* Modal de Nova Sugestão */}
      <NovaQualilabSugestaoModal
        isOpen={isModalNovaSugestaoOpen}
        onClose={() => setIsModalNovaSugestaoOpen(false)}
        onSave={handleAddSugestao}
        onRegistrarLog={handleRegistrarLog}
      />

      {/* Modal de Novo Apontamento */}
      <ApontamentoModal
        isOpen={isModalNovoApontamentoOpen}
        onClose={() => setIsModalNovoApontamentoOpen(false)}
        onSave={(data) => {
          handleAddApontamento(data);
          setIsModalNovoApontamentoOpen(false);
        }}
        subtiposDisponiveis={subtipos}
        responsaveisDisponiveis={responsaveis}
      />
    </div>
  );
};

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ModuleContainer } from '../../ModuleContainer';
import { ModuleBanner } from '../../ModuleBanner';
import { 
  GuiaRebeneficio, 
  GuiaStatus, 
  ProducaoApontamento, 
  FilaLog, 
  FilaLogAcao, 
  ReorderDetalhe,
  FilaSugestao,
  FilaNotificacaoItem,
  FilaNotificacaoTipo,
  FilaSubTab
} from '../types';
import { normalizarNomeCliente, getHojeStr } from '../calculations';
import { FilaMaquinacaoTab } from '../tabs/FilaMaquinacaoTab';
import { FilaNotificacoesPopover } from '../components/FilaNotificacoesPopover';
import { ApresentacaoFilaModal } from '../components/ApresentacaoFilaModal';
import { useFirestoreCollection } from '../../../hooks/useFirestoreCollection';
import { useNotify } from '../../../context/NotificationContext';
import { useAuth } from '../../../context/AuthContext';
import { Truck, Ship, PackageCheck, ArrowLeft, Tv, ChevronRight } from 'lucide-react';

export type SubTipoExpedicao = 'MERCADO_INTERNO' | 'EXPORTACAO';

export interface FilaOperacaoGenericModuleViewProps {
  operacaoTipo: 'RECEBIMENTO' | 'EXPEDICAO';
  subTipo?: SubTipoExpedicao;
  onVoltar: () => void;
  onVoltarParaMaquinacao?: () => void;
}

export const FilaOperacaoGenericModuleView: React.FC<FilaOperacaoGenericModuleViewProps> = ({
  operacaoTipo,
  subTipo,
  onVoltar,
  onVoltarParaMaquinacao
}) => {
  const { notify } = useNotify();
  const { user } = useAuth();
  const isReorderingRef = useRef(false);

  const isRecebimento = operacaoTipo === 'RECEBIMENTO';
  const isMercadoInterno = operacaoTipo === 'EXPEDICAO' && subTipo === 'MERCADO_INTERNO';
  const isExportacao = operacaoTipo === 'EXPEDICAO' && subTipo === 'EXPORTACAO';

  // Chaves de armazenamento isoladas
  const STORAGE_KEY_GUIAS = isRecebimento 
    ? 'capri_recebimento_guias_v1' 
    : isMercadoInterno 
      ? 'capri_expedicao_mi_guias_v1' 
      : isExportacao 
        ? 'capri_expedicao_exp_guias_v1' 
        : 'capri_expedicao_guias_v1';

  const STORAGE_KEY_APONTAMENTOS = isRecebimento 
    ? 'capri_recebimento_apontamentos_v1' 
    : isMercadoInterno 
      ? 'capri_expedicao_mi_apontamentos_v1' 
      : isExportacao 
        ? 'capri_expedicao_exp_apontamentos_v1' 
        : 'capri_expedicao_apontamentos_v1';

  const STORAGE_KEY_LOGS = isRecebimento 
    ? 'capri_recebimento_logs_v1' 
    : isMercadoInterno 
      ? 'capri_expedicao_mi_logs_v1' 
      : isExportacao 
        ? 'capri_expedicao_exp_logs_v1' 
        : 'capri_expedicao_logs_v1';

  const STORAGE_KEY_SUGESTOES = isRecebimento 
    ? 'capri_recebimento_sugestoes_v1' 
    : isMercadoInterno 
      ? 'capri_expedicao_mi_sugestoes_v1' 
      : isExportacao 
        ? 'capri_expedicao_exp_sugestoes_v1' 
        : 'capri_expedicao_sugestoes_v1';

  const STORAGE_KEY_NOTIFICACOES = isRecebimento 
    ? 'capri_recebimento_notificacoes_v1' 
    : isMercadoInterno 
      ? 'capri_expedicao_mi_notificacoes_v1' 
      : isExportacao 
        ? 'capri_expedicao_exp_notificacoes_v1' 
        : 'capri_expedicao_notificacoes_v1';

  const STORAGE_KEY_SUBTAB = isRecebimento 
    ? 'talos_fila_recebimento_subtab' 
    : isMercadoInterno 
      ? 'talos_fila_expedicao_mi_subtab' 
      : isExportacao 
        ? 'talos_fila_expedicao_exp_subtab' 
        : 'talos_fila_expedicao_subtab';

  // Nomes de Coleções do Firestore estritamente isoladas
  const COLLECTION_GUIAS = isRecebimento 
    ? 'recebimento_guias' 
    : isMercadoInterno 
      ? 'expedicao_mi_guias' 
      : isExportacao 
        ? 'expedicao_exp_guias' 
        : 'expedicao_guias';

  const COLLECTION_PRODUCAO = isRecebimento 
    ? 'recebimento_producao' 
    : isMercadoInterno 
      ? 'expedicao_mi_producao' 
      : isExportacao 
        ? 'expedicao_exp_producao' 
        : 'expedicao_producao';

  const COLLECTION_LOGS = isRecebimento 
    ? 'recebimento_logs' 
    : isMercadoInterno 
      ? 'expedicao_mi_logs' 
      : isExportacao 
        ? 'expedicao_exp_logs' 
        : 'expedicao_logs';

  const COLLECTION_SUGESTOES = isRecebimento 
    ? 'recebimento_sugestoes' 
    : isMercadoInterno 
      ? 'expedicao_mi_sugestoes' 
      : isExportacao 
        ? 'expedicao_exp_sugestoes' 
        : 'expedicao_sugestoes';

  const COLLECTION_NOTIFICACOES = isRecebimento 
    ? 'recebimento_notificacoes' 
    : isMercadoInterno 
      ? 'expedicao_mi_notificacoes' 
      : isExportacao 
        ? 'expedicao_exp_notificacoes' 
        : 'expedicao_notificacoes';

  const currentUserName = useMemo(() => {
    return user?.username || user?.email?.split('@')[0] || 'Operador';
  }, [user]);

  const nomeFilaDescritivo = useMemo(() => {
    if (isRecebimento) return 'Fila de Recebimento';
    if (isMercadoInterno) return 'Fila de Expedição — Mercado Interno';
    if (isExportacao) return 'Fila de Expedição — Exportação';
    return 'Fila de Expedição';
  }, [isRecebimento, isMercadoInterno, isExportacao]);

  // 1. Conexao Firestore: Guias
  const {
    data: firestoreGuias,
    loading: loadingGuias,
    error: errorGuias,
    addDoc: firestoreAddDoc,
    updateDoc: firestoreUpdateDoc,
    deleteDoc: firestoreDeleteDoc,
    batchAdd: firestoreBatchAdd,
  } = useFirestoreCollection<GuiaRebeneficio>(COLLECTION_GUIAS, {
    orderByField: 'ordem',
    orderDirection: 'asc'
  });

  // 2. Conexao Firestore: Apontamentos de Producao
  const {
    data: firestoreApontamentos,
    loading: loadingApontamentos,
    error: errorApontamentos,
    addDoc: firestoreAddApontamento,
    updateDoc: firestoreUpdateApontamento,
    deleteDoc: firestoreDeleteApontamento
  } = useFirestoreCollection<ProducaoApontamento>(COLLECTION_PRODUCAO, {
    orderByField: 'data',
    orderDirection: 'desc'
  });

  // 3. Conexao Firestore: Logs de Auditoria
  const {
    data: firestoreLogs,
    loading: loadingLogs,
    error: errorLogs,
    addDoc: firestoreAddLog
  } = useFirestoreCollection<FilaLog>(COLLECTION_LOGS, {
    orderByField: 'dataHora',
    orderDirection: 'desc'
  });

  // 4. Conexao Firestore: Sugestoes
  const {
    data: firestoreSugestoes,
    loading: loadingSugestoes,
    error: errorSugestoes,
    addDoc: firestoreAddSugestao,
    updateDoc: firestoreUpdateSugestao,
    deleteDoc: firestoreDeleteSugestao
  } = useFirestoreCollection<FilaSugestao>(COLLECTION_SUGESTOES, {
    orderByField: 'dataHoraIso',
    orderDirection: 'desc'
  });

  // 5. Conexao Firestore: Notificacoes
  const {
    data: firestoreNotificacoes,
    loading: loadingNotificacoes,
    error: errorNotificacoes,
    addDoc: firestoreAddNotificacao,
    deleteDoc: firestoreDeleteNotificacao
  } = useFirestoreCollection<FilaNotificacaoItem>(COLLECTION_NOTIFICACOES, {
    orderByField: 'timestamp',
    orderDirection: 'desc'
  });

  // Bases Locais (sem dados ficticios inventados)
  const [localGuias, setLocalGuias] = useState<GuiaRebeneficio[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_GUIAS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [localApontamentos, setLocalApontamentos] = useState<ProducaoApontamento[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_APONTAMENTOS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [localLogs, setLocalLogs] = useState<FilaLog[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_LOGS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [localSugestoes, setLocalSugestoes] = useState<FilaSugestao[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SUGESTOES);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [localNotificacoes, setLocalNotificacoes] = useState<FilaNotificacaoItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_NOTIFICACOES);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Sub-aba ativa
  const [currentSubTab, setCurrentSubTab] = useState<FilaSubTab>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SUBTAB);
      if (saved && ['pcp_dashboard', 'sequencia_fila', 'produtividade', 'sugestoes', 'logs'].includes(saved)) {
        return saved as FilaSubTab;
      }
    } catch {}
    return isMercadoInterno ? 'sequencia_fila' : 'pcp_dashboard';
  });

  // Estado para Modal de Apresentacao TV independente
  const [isApresentacaoOpen, setIsApresentacaoOpen] = useState(false);

  // Recarrega dados ao alternar de rota/contexto operacional para evitar qualquer vazamento de cache ou state
  useEffect(() => {
    try {
      const savedG = localStorage.getItem(STORAGE_KEY_GUIAS);
      setLocalGuias(savedG ? JSON.parse(savedG) : []);
      const savedA = localStorage.getItem(STORAGE_KEY_APONTAMENTOS);
      setLocalApontamentos(savedA ? JSON.parse(savedA) : []);
      const savedL = localStorage.getItem(STORAGE_KEY_LOGS);
      setLocalLogs(savedL ? JSON.parse(savedL) : []);
      const savedS = localStorage.getItem(STORAGE_KEY_SUGESTOES);
      setLocalSugestoes(savedS ? JSON.parse(savedS) : []);
      const savedN = localStorage.getItem(STORAGE_KEY_NOTIFICACOES);
      setLocalNotificacoes(savedN ? JSON.parse(savedN) : []);
    } catch {}
  }, [STORAGE_KEY_GUIAS, STORAGE_KEY_APONTAMENTOS, STORAGE_KEY_LOGS, STORAGE_KEY_SUGESTOES, STORAGE_KEY_NOTIFICACOES]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SUBTAB, currentSubTab);
    } catch {}
  }, [currentSubTab, STORAGE_KEY_SUBTAB]);

  // Sincronizacao do Firestore para Local (respeita lista vazia real quando servidor confirma 0 itens)
  useEffect(() => {
    if (isReorderingRef.current) return;
    if (!loadingGuias && !errorGuias) {
      setLocalGuias(firestoreGuias);
      try {
        localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(firestoreGuias));
      } catch (_) {}
    }
  }, [firestoreGuias, loadingGuias, errorGuias, STORAGE_KEY_GUIAS]);

  useEffect(() => {
    if (!loadingApontamentos && !errorApontamentos) {
      setLocalApontamentos(firestoreApontamentos);
      try {
        localStorage.setItem(STORAGE_KEY_APONTAMENTOS, JSON.stringify(firestoreApontamentos));
      } catch (_) {}
    }
  }, [firestoreApontamentos, loadingApontamentos, errorApontamentos, STORAGE_KEY_APONTAMENTOS]);

  useEffect(() => {
    if (!loadingLogs && !errorLogs) {
      setLocalLogs(firestoreLogs);
      try {
        localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(firestoreLogs));
      } catch (_) {}
    }
  }, [firestoreLogs, loadingLogs, errorLogs, STORAGE_KEY_LOGS]);

  useEffect(() => {
    if (!loadingSugestoes && !errorSugestoes) {
      setLocalSugestoes(firestoreSugestoes);
      try {
        localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(firestoreSugestoes));
      } catch (_) {}
    }
  }, [firestoreSugestoes, loadingSugestoes, errorSugestoes, STORAGE_KEY_SUGESTOES]);

  useEffect(() => {
    if (!loadingNotificacoes && !errorNotificacoes) {
      setLocalNotificacoes(firestoreNotificacoes);
      try {
        localStorage.setItem(STORAGE_KEY_NOTIFICACOES, JSON.stringify(firestoreNotificacoes));
      } catch (_) {}
    }
  }, [firestoreNotificacoes, loadingNotificacoes, errorNotificacoes, STORAGE_KEY_NOTIFICACOES]);

  // Dados consolidados
  const guias = useMemo(() => {
    if (!loadingGuias && !errorGuias) return firestoreGuias;
    return localGuias;
  }, [firestoreGuias, loadingGuias, errorGuias, localGuias]);

  const apontamentos = useMemo(() => {
    if (!loadingApontamentos && !errorApontamentos) return firestoreApontamentos;
    return localApontamentos;
  }, [firestoreApontamentos, loadingApontamentos, errorApontamentos, localApontamentos]);

  const logs = useMemo(() => {
    if (!loadingLogs && !errorLogs) return firestoreLogs;
    return localLogs;
  }, [firestoreLogs, loadingLogs, errorLogs, localLogs]);

  // Handlers de Logs e Notificacoes
  const registrarLog = (acao: FilaLogAcao, titulo: string, detalhes?: string) => {
    const novoLog: FilaLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      dataHora: new Date().toISOString(),
      usuario: currentUserName,
      acao,
      titulo,
      detalhes
    };
    setLocalLogs(prev => {
      const atualizados = [novoLog, ...prev].slice(0, 500);
      try { localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(atualizados)); } catch (_) {}
      return atualizados;
    });
    firestoreAddLog(novoLog).catch(() => {});
  };

  const criarNotificacao = (tipo: FilaNotificacaoTipo, titulo: string, detalhes: string) => {
    const now = new Date();
    const dia = String(now.getDate()).padStart(2, '0');
    const mes = String(now.getMonth() + 1).padStart(2, '0');
    const ano = now.getFullYear();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');

    const item: FilaNotificacaoItem = {
      id: `notif-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      tipo,
      titulo,
      detalhes,
      dataHora: `${dia}/${mes}/${ano} — ${hh}:${mm}`,
      timestamp: Date.now(),
      lida: false
    };
    setLocalNotificacoes(prev => {
      const atualizadas = [item, ...prev].slice(0, 100);
      try { localStorage.setItem(STORAGE_KEY_NOTIFICACOES, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });
    firestoreAddNotificacao(item).catch(() => {});
  };

  const handleDeleteNotificacao = async (id: string) => {
    setLocalNotificacoes(prev => {
      const filtradas = prev.filter(n => n.id !== id);
      try { localStorage.setItem(STORAGE_KEY_NOTIFICACOES, JSON.stringify(filtradas)); } catch (_) {}
      return filtradas;
    });
    try { await firestoreDeleteNotificacao(id); } catch (_) {}
  };

  const handleClearNotificacoes = async () => {
    setLocalNotificacoes([]);
    try { localStorage.removeItem(STORAGE_KEY_NOTIFICACOES); } catch (_) {}
  };

  const handleClearLogs = async () => {
    setLocalLogs([]);
    try { localStorage.removeItem(STORAGE_KEY_LOGS); } catch (_) {}
  };

  // Handlers de Guias
  const handleAddGuia = async (guiaData: Omit<GuiaRebeneficio, 'id'>) => {
    const id = `guia-${operacaoTipo.toLowerCase()}-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
    const depPadrao = normalizarNomeCliente(guiaData.depositante);
    const novaGuia: GuiaRebeneficio = {
      ...guiaData,
      depositante: depPadrao,
      id,
      criadoEm: new Date().toISOString(),
      atualizadoEm: new Date().toISOString()
    };

    const previousGuias = localGuias;
    setLocalGuias(prev => {
      const atualizadas = [...prev, novaGuia];
      try { localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });

    try {
      await firestoreAddDoc(novaGuia);
    } catch (err: any) {
      setLocalGuias(previousGuias);
      try { localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(previousGuias)); } catch (_) {}
      notify.error({
        title: 'Erro ao Salvar Guia',
        message: err?.message || 'Não foi possível gravar a guia no servidor. Operação revertida.'
      });
      return;
    }

    registrarLog('CRIACAO', `Guia [${novaGuia.numeroGuia}] cadastrada na ${nomeFilaDescritivo}`);
    criarNotificacao('FILA', 'Nova Guia Cadastrada', `Guia [${novaGuia.numeroGuia}] inserida na programação.`);

    notify.success({
      title: 'Guia Cadastrada',
      message: `A guia [${novaGuia.numeroGuia}] foi inserida com sucesso.`
    });
  };

  const handleBatchAddGuias = async (guiasData: Omit<GuiaRebeneficio, 'id'>[]) => {
    if (guiasData.length === 0) return;
    const novasGuias: GuiaRebeneficio[] = guiasData.map((g, idx) => ({
      ...g,
      depositante: normalizarNomeCliente(g.depositante),
      id: `guia-${operacaoTipo.toLowerCase()}-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
      criadoEm: new Date().toISOString(),
      atualizadoEm: new Date().toISOString()
    }));

    const previousGuias = localGuias;
    setLocalGuias(prev => {
      const atualizadas = [...prev, ...novasGuias];
      try { localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });

    try {
      await firestoreBatchAdd(novasGuias);
    } catch (err: any) {
      setLocalGuias(previousGuias);
      try { localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(previousGuias)); } catch (_) {}
      notify.error({
        title: 'Erro na Importação',
        message: err?.message || 'Falha ao salvar lote de guias no servidor. Operação revertida.'
      });
      return;
    }

    registrarLog('IMPORTACAO', `Importação de ${novasGuias.length} guias na fila.`);
    notify.success({
      title: 'Guias Importadas',
      message: `${novasGuias.length} guias foram adicionadas com sucesso.`
    });
  };

  const handleUpdateGuia = async (guiaAtualizada: GuiaRebeneficio) => {
    const depPadrao = normalizarNomeCliente(guiaAtualizada.depositante);
    const atualizada: GuiaRebeneficio = {
      ...guiaAtualizada,
      depositante: depPadrao,
      atualizadoEm: new Date().toISOString()
    };

    const previousGuias = localGuias;
    setLocalGuias(prev => {
      const atualizadas = prev.map(g => g.id === atualizada.id ? atualizada : g);
      try { localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });

    try {
      await firestoreUpdateDoc(atualizada.id, atualizada);
    } catch (err: any) {
      setLocalGuias(previousGuias);
      try { localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(previousGuias)); } catch (_) {}
      notify.error({
        title: 'Erro ao Atualizar Guia',
        message: err?.message || 'Não foi possível salvar a alteração no servidor.'
      });
      return;
    }

    registrarLog('EDICAO', `Guia [${atualizada.numeroGuia}] atualizada`);
  };

  const handleDeleteGuia = async (id: string) => {
    const guiaAlvo = guias.find(g => g.id === id);
    const previousGuias = localGuias;
    setLocalGuias(prev => {
      const atualizadas = prev.filter(g => g.id !== id);
      try { localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });

    try {
      await firestoreDeleteDoc(id);
    } catch (err: any) {
      setLocalGuias(previousGuias);
      try { localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(previousGuias)); } catch (_) {}
      notify.error({
        title: 'Erro ao Excluir Guia',
        message: err?.message || 'Não foi possível excluir a guia no servidor. Operação revertida.'
      });
      return;
    }

    registrarLog('EXCLUSAO', `Guia [${guiaAlvo?.numeroGuia || id}] removida da fila`);
    notify.info({
      title: 'Guia Removida',
      message: 'A guia foi excluída da programação.'
    });
  };

  const handleStatusChange = async (id: string, newStatus: GuiaStatus) => {
    const guiaAlvo = guias.find(g => g.id === id);
    if (!guiaAlvo) return;

    let updatedDataInicio = guiaAlvo.dataInicioProcessamento;
    let updatedDataTermino = guiaAlvo.dataTermino;
    let updatedConcluidaEm = guiaAlvo.concluidaEm;

    if (newStatus === 'Em execução') {
      if (!updatedDataInicio) {
        updatedDataInicio = getHojeStr();
      }
    } else if (newStatus === 'Concluído') {
      if (!updatedDataTermino) {
        updatedDataTermino = getHojeStr();
      }
      if (!updatedConcluidaEm) {
        updatedConcluidaEm = new Date().toISOString();
      }
    }

    const updates: Partial<GuiaRebeneficio> = {
      status: newStatus,
      dataInicioProcessamento: updatedDataInicio,
      dataTermino: updatedDataTermino,
      concluidaEm: updatedConcluidaEm,
      atualizadoEm: new Date().toISOString()
    };

    const previousGuias = localGuias;
    setLocalGuias(prev => {
      const atualizadas = prev.map(g => g.id === id ? { ...g, ...updates } : g);
      try { localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });

    try {
      await firestoreUpdateDoc(id, updates);
    } catch (err: any) {
      setLocalGuias(previousGuias);
      try { localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(previousGuias)); } catch (_) {}
      notify.error({
        title: 'Erro ao Alterar Status',
        message: err?.message || 'Não foi possível atualizar o status no servidor.'
      });
      return;
    }

    registrarLog('STATUS', `Guia [${guiaAlvo.numeroGuia}] alterada para ${newStatus}`);
  };

  const handleReorderGuias = async (guiasReordenadas: GuiaRebeneficio[], detalheMovimento?: ReorderDetalhe) => {
    isReorderingRef.current = true;
    const previousGuias = localGuias;
    setLocalGuias(guiasReordenadas);
    try {
      localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(guiasReordenadas));
    } catch (_) {}

    try {
      await Promise.all(
        guiasReordenadas.map(g => firestoreUpdateDoc(g.id, { ordem: g.ordem, atualizadoEm: new Date().toISOString() }))
      );
    } catch (err: any) {
      setLocalGuias(previousGuias);
      try { localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(previousGuias)); } catch (_) {}
      notify.error({
        title: 'Erro ao Reordenar Fila',
        message: err?.message || 'Falha ao persistir nova ordem no servidor.'
      });
      return;
    } finally {
      setTimeout(() => { isReorderingRef.current = false; }, 400);
    }

    if (detalheMovimento) {
      registrarLog('ORDEM', `Guia [${detalheMovimento.guiaNumero}] movida da posição #${detalheMovimento.fromPos} para #${detalheMovimento.toPos}`);
    }
  };

  // Handlers de Produtividade / Apontamento
  const handleAddApontamento = async (apontamentoData: Omit<ProducaoApontamento, 'id'>) => {
    const id = `apontamento-${operacaoTipo.toLowerCase()}-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
    const novoApontamento: ProducaoApontamento = {
      ...apontamentoData,
      id,
      criadoEm: new Date().toISOString(),
      atualizadoEm: new Date().toISOString()
    };

    const previousApts = localApontamentos;
    setLocalApontamentos(prev => {
      const atualizados = [novoApontamento, ...prev];
      try { localStorage.setItem(STORAGE_KEY_APONTAMENTOS, JSON.stringify(atualizados)); } catch (_) {}
      return atualizados;
    });

    try {
      await firestoreAddApontamento(novoApontamento);
    } catch (err: any) {
      setLocalApontamentos(previousApts);
      try { localStorage.setItem(STORAGE_KEY_APONTAMENTOS, JSON.stringify(previousApts)); } catch (_) {}
      notify.error({
        title: 'Erro ao Salvar Produtividade',
        message: err?.message || 'Falha ao gravar apontamento no servidor.'
      });
      return;
    }

    registrarLog('PRODUCAO', `Apontamento de ${novoApontamento.sacasProduzidas} sacas no dia ${novoApontamento.data}`);
    notify.success({
      title: 'Produtividade Registrada',
      message: `${novoApontamento.sacasProduzidas} sacas apontadas no dia ${novoApontamento.data}.`
    });
  };

  const handleUpdateApontamento = async (updated: ProducaoApontamento) => {
    const previousApts = localApontamentos;
    setLocalApontamentos(prev => {
      const atualizados = prev.map(a => a.id === updated.id ? updated : a);
      try { localStorage.setItem(STORAGE_KEY_APONTAMENTOS, JSON.stringify(atualizados)); } catch (_) {}
      return atualizados;
    });

    try {
      await firestoreUpdateApontamento(updated.id, updated);
    } catch (err: any) {
      setLocalApontamentos(previousApts);
      try { localStorage.setItem(STORAGE_KEY_APONTAMENTOS, JSON.stringify(previousApts)); } catch (_) {}
      notify.error({
        title: 'Erro ao Atualizar Apontamento',
        message: err?.message || 'Não foi possível salvar no servidor.'
      });
      return;
    }

    registrarLog('PRODUCAO', `Apontamento do dia ${updated.data} atualizado para ${updated.sacasProduzidas} sacas`);
  };

  const handleDeleteApontamento = async (id: string) => {
    const itemAlvo = apontamentos.find(a => a.id === id);
    const previousApts = localApontamentos;
    setLocalApontamentos(prev => {
      const atualizados = prev.filter(a => a.id !== id);
      try { localStorage.setItem(STORAGE_KEY_APONTAMENTOS, JSON.stringify(atualizados)); } catch (_) {}
      return atualizados;
    });

    try {
      await firestoreDeleteApontamento(id);
    } catch (err: any) {
      setLocalApontamentos(previousApts);
      try { localStorage.setItem(STORAGE_KEY_APONTAMENTOS, JSON.stringify(previousApts)); } catch (_) {}
      notify.error({
        title: 'Erro ao Excluir Apontamento',
        message: err?.message || 'Não foi possível excluir do servidor. Operação revertida.'
      });
      return;
    }

    registrarLog('EXCLUSAO', `Apontamento de ${itemAlvo?.sacasProduzidas || 0} sacas removido`);
  };

  // Handlers de Sugestoes
  const handleAddSugestao = async (sugestaoData: Omit<FilaSugestao, 'id'> & { id?: string }) => {
    const id = sugestaoData.id || `sug-${operacaoTipo.toLowerCase()}-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
    const now = new Date();
    const dia = String(now.getDate()).padStart(2, '0');
    const mes = String(now.getMonth() + 1).padStart(2, '0');
    const ano = now.getFullYear();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');

    const novaSugestao: FilaSugestao = {
      ...sugestaoData,
      id,
      data: `${dia}/${mes}/${ano}`,
      hora: `${hh}:${mm}`,
      dataHoraIso: now.toISOString(),
      criadoPor: currentUserName
    };

    setLocalSugestoes(prev => {
      const atualizadas = [novaSugestao, ...prev];
      try { localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });

    try { await firestoreAddSugestao(novaSugestao); } catch (_) {}
    registrarLog('SUGESTAO', `Sugestão "${novaSugestao.sugestao.slice(0, 30)}..." enviada.`);
  };

  const handleUpdateSugestao = async (id: string, updates: Partial<FilaSugestao>) => {
    setLocalSugestoes(prev => {
      const atualizadas = prev.map(s => s.id === id ? { ...s, ...updates } : s);
      try { localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });
    try { await firestoreUpdateSugestao(id, updates); } catch (_) {}
  };

  const handleDeleteSugestao = async (id: string) => {
    setLocalSugestoes(prev => {
      const atualizadas = prev.filter(s => s.id !== id);
      try { localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });
    try { await firestoreDeleteSugestao(id); } catch (_) {}
  };

  const handleBatchDeleteSugestoes = async (ids: string[]) => {
    setLocalSugestoes(prev => {
      const atualizadas = prev.filter(s => !ids.includes(s.id));
      try { localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });
    try {
      await Promise.all(ids.map(id => firestoreDeleteSugestao(id)));
    } catch (_) {}
  };

  const tituloOperacao = isRecebimento 
    ? 'FILA DE RECEBIMENTO' 
    : isMercadoInterno 
      ? 'FILA DE EXPEDIÇÃO — MERCADO INTERNO' 
      : isExportacao 
        ? 'FILA DE EXPEDIÇÃO — EXPORTAÇÃO' 
        : 'FILA DE EXPEDIÇÃO';

  const subtituloOperacao = isRecebimento 
    ? 'Sequenciamento de descarga, agendamento de lotes de entrada e simulação de capacidade para o próximo dia operacional.'
    : isMercadoInterno 
      ? 'Programação de saída, carregamento rodoviário e expedição de café para o mercado doméstico.'
      : isExportacao 
        ? 'Programação de embarque internacional, contêineres, estufagem para portos e despacho de café.'
        : 'Programação de saída e carregamento, controle de caminhões para embarque e expedição de sacas.';

  const themeColor = isRecebimento ? 'cyan' : isMercadoInterno ? 'teal' : 'emerald';
  const themeColorFila = isRecebimento ? 'cyan' : 'emerald';

  const tvLabel = isRecebimento 
    ? 'Modo Apresentação — Recebimento' 
    : isMercadoInterno 
      ? 'Modo Apresentação — Mercado Interno' 
      : isExportacao 
        ? 'Modo Apresentação — Exportação' 
        : 'Modo Apresentação — Expedição';

  const modalTvLabel = isRecebimento 
    ? 'MODO APRESENTAÇÃO RECEBIMENTO' 
    : isMercadoInterno 
      ? 'MODO APRESENTAÇÃO MERCADO INTERNO' 
      : isExportacao 
        ? 'MODO APRESENTAÇÃO EXPORTAÇÃO' 
        : 'MODO APRESENTAÇÃO EXPEDIÇÃO';

  const tituloPainel = isRecebimento 
    ? 'PAINEL OPERACIONAL DE RECEBIMENTO' 
    : isMercadoInterno 
      ? 'PAINEL OPERACIONAL DE EXPEDIÇÃO — MERCADO INTERNO' 
      : isExportacao 
        ? 'PAINEL OPERACIONAL DE EXPEDIÇÃO — EXPORTAÇÃO' 
        : 'PAINEL OPERACIONAL DE EXPEDIÇÃO';

  const operacaoNome = isRecebimento 
    ? 'Recebimento' 
    : isMercadoInterno 
      ? 'Mercado Interno' 
      : isExportacao 
        ? 'Exportação' 
        : 'Expedição';

  const iconOperacao = isRecebimento 
    ? <Truck size={24} className="text-white" /> 
    : isMercadoInterno 
      ? <Truck size={24} className="text-white" /> 
      : isExportacao 
        ? <Ship size={24} className="text-white" /> 
        : <PackageCheck size={24} className="text-white" />;

  const textoBotaoVoltar = isRecebimento 
    ? 'Voltar às Operações' 
    : 'Voltar para Fila de Expedição';

  const backgroundImageSrc = isRecebimento ? '/recebimento_bg.jpg?v=1' : '/expedicao_bg.jpg?v=1';

  return (
    <div className="relative min-h-screen">
      {/* Background Tematico Homologado TALOS (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src={backgroundImageSrc} 
          alt="" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className={`absolute inset-0 bg-radial ${isRecebimento ? 'from-cyan-500/5' : isMercadoInterno ? 'from-teal-500/5' : 'from-emerald-500/5'} via-transparent to-slate-950/70`}></div>
      </div>

      <ModuleContainer className="relative z-10 p-3 sm:p-5 lg:p-7 space-y-6 max-w-[1600px] mx-auto min-h-screen text-slate-800 dark:text-slate-200">
        {/* Breadcrumb de Contexto Visual */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-semibold text-slate-300">
          <button 
            type="button" 
            onClick={onVoltarParaMaquinacao || onVoltar} 
            className="hover:text-emerald-400 transition-colors cursor-pointer"
          >
            Fila de Maquinação
          </button>
          {operacaoTipo === 'EXPEDICAO' && (
            <>
              <ChevronRight size={14} className="text-slate-500" />
              <button 
                type="button" 
                onClick={onVoltar} 
                className="hover:text-emerald-400 transition-colors cursor-pointer"
              >
                Fila de Expedição
              </button>
            </>
          )}
          <ChevronRight size={14} className="text-slate-500" />
          <span className={`inline-flex items-center gap-1.5 font-bold ${themeColor === 'cyan' ? 'text-cyan-400' : themeColor === 'teal' ? 'text-teal-400' : 'text-emerald-400'}`}>
            {isRecebimento && <Truck size={14} />}
            {isMercadoInterno && <Truck size={14} />}
            {isExportacao && <Ship size={14} />}
            <span>{operacaoNome}</span>
          </span>
        </nav>

        {/* Chip de Identificação Visual Imediata — Nome + Ícone Inequívoco (Responsivo Desktop e Mobile) */}
        <div className="flex items-center gap-2">
          <div className={`inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 rounded-xl border text-xs sm:text-sm font-black tracking-wide shadow-xs ${
            isRecebimento 
              ? 'bg-cyan-950/80 text-cyan-300 border-cyan-500/40' 
              : isMercadoInterno 
                ? 'bg-teal-950/80 text-teal-300 border-teal-500/40' 
                : 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40'
          }`}>
            {isRecebimento && <Truck size={18} className="text-cyan-400 shrink-0" />}
            {isMercadoInterno && <Truck size={18} className="text-teal-400 shrink-0" />}
            {isExportacao && <Ship size={18} className="text-emerald-400 shrink-0" />}
            <span>
              {isRecebimento 
                ? 'RECEBIMENTO — DESCARGA DE CAFÉ' 
                : isMercadoInterno 
                  ? 'MERCADO INTERNO — TRANSPORTE RODOVIÁRIO (CAMINHÃO)' 
                  : 'EXPORTAÇÃO — EMBARQUE MARÍTIMO (NAVIO)'}
            </span>
          </div>
        </div>

        {/* Banner Oficial do Modulo com Botao Voltar */}
        <ModuleBanner
          title={tituloOperacao}
          subtitle={subtituloOperacao}
          icon={iconOperacao}
          themeColor={themeColor}
          backgroundImage={backgroundImageSrc}
          actions={
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap justify-end">
              {/* Botao de Retorno */}
              <button
                type="button"
                onClick={onVoltar}
                className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs backdrop-blur-md border border-white/20 transition-all cursor-pointer shadow-xs active:scale-95"
                title={textoBotaoVoltar}
              >
                <ArrowLeft size={14} />
                <span>{textoBotaoVoltar}</span>
              </button>

              {/* Popover de Notificacoes */}
              <FilaNotificacoesPopover
                notificacoesDb={localNotificacoes}
                sugestoes={localSugestoes}
                guias={guias}
                logs={logs}
                onDeleteNotificacao={handleDeleteNotificacao}
                onClearNotificacoes={handleClearNotificacoes}
                onNavigateToTab={(tab) => setCurrentSubTab(tab)}
              />
            </div>
          }
        />

        {/* Visualizacao das Abas Operacionais */}
        <div className="w-full">
          <FilaMaquinacaoTab
            guias={guias}
            apontamentos={apontamentos}
            logs={logs}
            sugestoes={localSugestoes}
            operacaoNome={operacaoNome}
            operacaoTipo={operacaoTipo}
            subTipo={subTipo}
            themeColor={themeColorFila}
            onAddGuia={handleAddGuia}
            onBatchAddGuias={handleBatchAddGuias}
            onUpdateGuia={handleUpdateGuia}
            onDeleteGuia={handleDeleteGuia}
            onStatusChange={handleStatusChange}
            onReorderGuias={handleReorderGuias}
            onAddApontamento={handleAddApontamento}
            onUpdateApontamento={handleUpdateApontamento}
            onDeleteApontamento={handleDeleteApontamento}
            onAddSugestao={handleAddSugestao}
            onUpdateSugestao={handleUpdateSugestao}
            onDeleteSugestao={handleDeleteSugestao}
            onBatchDeleteSugestoes={handleBatchDeleteSugestoes}
            onRegistrarLog={registrarLog}
            onClearLogs={handleClearLogs}
            currentUser={currentUserName}
            activeSubTab={currentSubTab}
            onSubTabChange={setCurrentSubTab}
          />
        </div>
      </ModuleContainer>

      {/* Modal Apresentacao TV independente para a Operacao */}
      <ApresentacaoFilaModal
        isOpen={isApresentacaoOpen}
        onClose={() => setIsApresentacaoOpen(false)}
        guias={guias}
        apontamentos={apontamentos}
        tituloPainel={tituloPainel}
        tvLabel={modalTvLabel}
        themeColor={themeColorFila}
      />
    </div>
  );
};

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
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
} from './types';
import { loadStoredGuias, saveStoredGuias, isMockGuia } from './mockData';
import { FilaMaquinacaoTab } from './tabs/FilaMaquinacaoTab';
import { FilaNotificacoesPopover } from './components/FilaNotificacoesPopover';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { useNotify } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../services/firebaseConfig';
import { batchSaveCollectionDocsToTurso } from '../../services/tursoService';
import { getHojeStr, calcularPrevisaoTerminoAutomatica, calcularMetricasApontamentos, calcularMediaProducao30DiasOficial, sincronizarConclusaoGuia, normalizarDataParaIso, normalizarNomeCliente } from './calculations';
import { useSearchParams } from 'react-router-dom';
import { Layers, ArrowLeft } from 'lucide-react';
import { FilaSelecaoOperacoesView, OperacaoFilaTipo } from './operacoes/FilaSelecaoOperacoesView';
import { FilaExpedicaoSelecaoView } from './operacoes/FilaExpedicaoSelecaoView';
import { FilaOperacaoGenericModuleView } from './operacoes/FilaOperacaoGenericModuleView';
import { 
  ItemCadastroFila, 
  loadStoredDepositantes, 
  saveStoredDepositantes, 
  loadStoredAspectos, 
  saveStoredAspectos,
  subscribeCadastros
} from './cadastrosData';

const STORAGE_KEY_PRODUCAO = 'talos_rebeneficio_producao_v2';
const STORAGE_KEY_LOGS = 'talos_rebeneficio_logs_v1';
const STORAGE_KEY_SUGESTOES = 'talos_rebeneficio_sugestoes_v1';
const STORAGE_KEY_NOTIFICACOES = 'talos_rebeneficio_notificacoes_v1';
const STORAGE_KEY_SUBTAB = 'talos_fila_maquinacao_subtab';

function loadStoredApontamentos(): ProducaoApontamento[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PRODUCAO);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (_) {}
  return [];
}

function saveStoredApontamentos(apontamentos: ProducaoApontamento[]) {
  try {
    localStorage.setItem(STORAGE_KEY_PRODUCAO, JSON.stringify(apontamentos));
  } catch (_) {}
}

function loadStoredSugestoes(): FilaSugestao[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SUGESTOES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  return [];
}

function saveStoredSugestoes(sugestoes: FilaSugestao[]) {
  try {
    localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(sugestoes));
  } catch (_) {}
}

function loadStoredNotificacoes(): FilaNotificacaoItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NOTIFICACOES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  return [];
}

function saveStoredNotificacoes(notifs: FilaNotificacaoItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY_NOTIFICACOES, JSON.stringify(notifs));
  } catch (_) {}
}

export const FilaMaquinacaoModuleView: React.FC = () => {
  const { notify } = useNotify();
  const { user } = useAuth();
  const isReorderingRef = useRef(false);

  // Usuário ativo no sistema com identificação precisa do login
  const currentUserName = useMemo(() => {
    return user?.username || user?.email?.split('@')[0] || 'Wilianjcr';
  }, [user]);

  // Tipagem hierárquica e previsível dos estados da Fila de Maquinação
  type OperacaoAtiva = 'SELECAO' | 'RECEBIMENTO' | 'REBENEFICIO' | 'EXPEDICAO_SELECAO' | 'EXPEDICAO_MERCADO_INTERNO' | 'EXPEDICAO_EXPORTACAO';

  const [searchParams, setSearchParams] = useSearchParams();

  const getInitialOperacao = (): OperacaoAtiva => {
    const op = searchParams.get('operacao')?.toLowerCase();
    const tipo = searchParams.get('tipo')?.toLowerCase();
    if (op === 'recebimento') return 'RECEBIMENTO';
    if (op === 'rebeneficio') return 'REBENEFICIO';
    if (op === 'expedicao') {
      if (tipo === 'mercado_interno' || tipo === 'mi') return 'EXPEDICAO_MERCADO_INTERNO';
      if (tipo === 'exportacao' || tipo === 'exp') return 'EXPEDICAO_EXPORTACAO';
      return 'EXPEDICAO_SELECAO';
    }
    return 'SELECAO';
  };

  const [operacaoAtiva, setOperacaoAtiva] = useState<OperacaoAtiva>(getInitialOperacao);

  useEffect(() => {
    const fromUrl = getInitialOperacao();
    if (fromUrl !== operacaoAtiva) {
      setOperacaoAtiva(fromUrl);
    }
  }, [searchParams]);

  const handleSetOperacaoAtiva = (novaOp: OperacaoAtiva) => {
    setOperacaoAtiva(novaOp);
    const newParams = new URLSearchParams(searchParams);
    if (novaOp === 'SELECAO') {
      newParams.delete('operacao');
      newParams.delete('tipo');
    } else if (novaOp === 'RECEBIMENTO') {
      newParams.set('operacao', 'recebimento');
      newParams.delete('tipo');
    } else if (novaOp === 'REBENEFICIO') {
      newParams.set('operacao', 'rebeneficio');
      newParams.delete('tipo');
    } else if (novaOp === 'EXPEDICAO_SELECAO') {
      newParams.set('operacao', 'expedicao');
      newParams.delete('tipo');
    } else if (novaOp === 'EXPEDICAO_MERCADO_INTERNO') {
      newParams.set('operacao', 'expedicao');
      newParams.set('tipo', 'mercado_interno');
    } else if (novaOp === 'EXPEDICAO_EXPORTACAO') {
      newParams.set('operacao', 'expedicao');
      newParams.set('tipo', 'exportacao');
    }
    setSearchParams(newParams, { replace: false });
  };

  // 1. Conexão Firestore: Guias (consulta integral sem descartar documentos sem ordem)
  const {
    data: firestoreGuias,
    addDoc: firestoreAddDoc,
    updateDoc: firestoreUpdateDoc,
    deleteDoc: firestoreDeleteDoc,
    batchAdd: firestoreBatchAdd,
    refreshFromServer: refreshGuiasFromServer,
  } = useFirestoreCollection<GuiaRebeneficio>('rebeneficio_guias');

  // 2. Conexão Firestore: Apontamentos de Produção
  const {
    data: firestoreApontamentos,
    addDoc: firestoreAddApontamento,
    updateDoc: firestoreUpdateApontamento,
    deleteDoc: firestoreDeleteApontamento,
    refreshFromServer: refreshApontamentosFromServer
  } = useFirestoreCollection<ProducaoApontamento>('rebeneficio_producao', {
    orderByField: 'data',
    orderDirection: 'desc'
  });

  const refreshRebeneficioFromTurso = useCallback(async () => {
    await Promise.all([
      refreshGuiasFromServer(),
      refreshApontamentosFromServer()
    ]);
  }, [refreshGuiasFromServer, refreshApontamentosFromServer]);

  // 3. Conexão Firestore: Logs de Auditoria
  const {
    data: firestoreLogs,
    addDoc: firestoreAddLog
  } = useFirestoreCollection<FilaLog>('rebeneficio_logs', {
    orderByField: 'dataHora',
    orderDirection: 'desc'
  });

  // 4. Conexão Firestore: Sugestões Exclusivas da Fila
  const {
    data: firestoreSugestoes,
    addDoc: firestoreAddSugestao,
    updateDoc: firestoreUpdateSugestao,
    deleteDoc: firestoreDeleteSugestao
  } = useFirestoreCollection<FilaSugestao>('rebeneficio_sugestoes', {
    orderByField: 'dataHoraIso',
    orderDirection: 'desc'
  });

  // 5. Conexão Firestore: Notificações Exclusivas da Fila
  const {
    data: firestoreNotificacoes,
    addDoc: firestoreAddNotificacao,
    deleteDoc: firestoreDeleteNotificacao
  } = useFirestoreCollection<FilaNotificacaoItem>('rebeneficio_notificacoes', {
    orderByField: 'timestamp',
    orderDirection: 'desc'
  });

  // Base local de guias (sem dados de demonstração fictícios)
  const [localGuias, setLocalGuias] = useState<GuiaRebeneficio[]>(() => loadStoredGuias());

  // Base local oficial de apontamentos da aba Produtividade do Dia
  const [localApontamentos, setLocalApontamentos] = useState<ProducaoApontamento[]>(() => loadStoredApontamentos());

  // Base local de logs
  const [localLogs, setLocalLogs] = useState<FilaLog[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_LOGS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Base local de sugestões exclusivas da Fila
  const [localSugestoes, setLocalSugestoes] = useState<FilaSugestao[]>(() => loadStoredSugestoes());

  // Base local de notificações exclusivas da Fila
  const [localNotificacoes, setLocalNotificacoes] = useState<FilaNotificacaoItem[]>(() => loadStoredNotificacoes());

  // Cadastros Centralizados: Depositantes e Aspectos com sincronização em tempo real
  const [depositantes, setDepositantes] = useState<ItemCadastroFila[]>(() => loadStoredDepositantes());
  const [aspectos, setAspectos] = useState<ItemCadastroFila[]>(() => loadStoredAspectos());

  useEffect(() => {
    const unsubDep = subscribeCadastros('depositantes', (items) => {
      setDepositantes(items);
    });
    const unsubAsp = subscribeCadastros('aspectos', (items) => {
      setAspectos(items);
    });
    return () => {
      unsubDep();
      unsubAsp();
    };
  }, []);

  // Handlers Depositantes
  const handleAddDepositante = (nome: string) => {
    const limpo = nome.trim().toUpperCase();
    if (!limpo) return;
    if (depositantes.some(d => d.nome.toUpperCase() === limpo)) {
      notify.warning('Este depositante já está cadastrado.');
      return;
    }
    const novo: ItemCadastroFila = {
      id: `dep-${Date.now()}`,
      nome: limpo,
      ativo: true,
      criadoEm: new Date().toISOString()
    };
    const listaAtualizada = [...depositantes, novo];
    setDepositantes(listaAtualizada);
    saveStoredDepositantes(listaAtualizada);
    notify.success(`Depositante "${limpo}" cadastrado com sucesso!`);
  };

  const handleEditDepositante = (id: string, novoNome: string) => {
    const limpo = novoNome.trim().toUpperCase();
    if (!limpo) return;
    const listaAtualizada = depositantes.map(d => d.id === id ? { ...d, nome: limpo, atualizadoEm: new Date().toISOString() } : d);
    setDepositantes(listaAtualizada);
    saveStoredDepositantes(listaAtualizada);
    notify.success(`Depositante renomeado para "${limpo}"!`);
  };

  const handleToggleDepositante = (id: string) => {
    const listaAtualizada = depositantes.map(d => d.id === id ? { ...d, ativo: !d.ativo, atualizadoEm: new Date().toISOString() } : d);
    setDepositantes(listaAtualizada);
    saveStoredDepositantes(listaAtualizada);
  };

  const handleDeleteDepositante = (id: string) => {
    const dep = depositantes.find(d => d.id === id);
    const listaAtualizada = depositantes.filter(d => d.id !== id);
    setDepositantes(listaAtualizada);
    saveStoredDepositantes(listaAtualizada);
    notify.info(`Depositante "${dep?.nome || ''}" excluído.`);
  };

  // Handlers Aspectos
  const handleAddAspecto = (nome: string) => {
    const limpo = nome.trim();
    if (!limpo) return;
    if (aspectos.some(a => a.nome.toLowerCase() === limpo.toLowerCase())) {
      notify.warning('Este aspecto já está cadastrado.');
      return;
    }
    const novo: ItemCadastroFila = {
      id: `asp-${Date.now()}`,
      nome: limpo,
      ativo: true,
      criadoEm: new Date().toISOString()
    };
    const listaAtualizada = [...aspectos, novo];
    setAspectos(listaAtualizada);
    saveStoredAspectos(listaAtualizada);
    notify.success(`Aspecto "${limpo}" cadastrado com sucesso!`);
  };

  const handleEditAspecto = (id: string, novoNome: string) => {
    const limpo = novoNome.trim();
    if (!limpo) return;
    const listaAtualizada = aspectos.map(a => a.id === id ? { ...a, nome: limpo, atualizadoEm: new Date().toISOString() } : a);
    setAspectos(listaAtualizada);
    saveStoredAspectos(listaAtualizada);
    notify.success(`Aspecto renomeado para "${limpo}"!`);
  };

  const handleToggleAspecto = (id: string) => {
    const listaAtualizada = aspectos.map(a => a.id === id ? { ...a, ativo: !a.ativo, atualizadoEm: new Date().toISOString() } : a);
    setAspectos(listaAtualizada);
    saveStoredAspectos(listaAtualizada);
  };

  const handleDeleteAspecto = (id: string) => {
    const asp = aspectos.find(a => a.id === id);
    const listaAtualizada = aspectos.filter(a => a.id !== id);
    setAspectos(listaAtualizada);
    saveStoredAspectos(listaAtualizada);
    notify.info(`Aspecto "${asp?.nome || ''}" excluído.`);
  };

  const VALID_SUBTABS: FilaSubTab[] = ['pcp_dashboard', 'sequencia_fila', 'produtividade', 'sugestoes', 'logs', 'cadastros'];

  const normalizeSubTab = (raw: string | null): FilaSubTab | null => {
    if (!raw) return null;
    const normalized = raw.trim().toLowerCase();
    if (normalized === 'sequencia' || normalized === 'sequencia_fila') return 'sequencia_fila';
    if ((VALID_SUBTABS as string[]).includes(normalized)) return normalized as FilaSubTab;
    return null;
  };

  // Sub-aba ativa na Fila de Maquinação (prioriza URL ?tab= / ?subtab= e faz fallback para cache local)
  const [currentSubTab, setCurrentSubTab] = useState<FilaSubTab>(() => {
    try {
      const fromUrl = normalizeSubTab(searchParams.get('tab')) || normalizeSubTab(searchParams.get('subtab'));
      if (fromUrl) return fromUrl;

      const saved = normalizeSubTab(localStorage.getItem(STORAGE_KEY_SUBTAB));
      if (saved) return saved;
    } catch {}
    return 'pcp_dashboard';
  });

  useEffect(() => {
    const fromUrl = normalizeSubTab(searchParams.get('tab')) || normalizeSubTab(searchParams.get('subtab'));
    if (fromUrl && fromUrl !== currentSubTab) {
      setCurrentSubTab(fromUrl);
    }
  }, [searchParams]);

  const handleSetSubTab = (novaTab: FilaSubTab) => {
    setCurrentSubTab(novaTab);
    const newParams = new URLSearchParams(searchParams);
    newParams.set('tab', novaTab);
    setSearchParams(newParams, { replace: true });
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SUBTAB, currentSubTab);
    } catch {}
  }, [currentSubTab]);

  // Limpeza proativa de mocks na inicialização local
  useEffect(() => {
    setLocalGuias(prev => {
      const limpo = prev.filter(g => !isMockGuia(g));
      if (limpo.length !== prev.length) {
        saveStoredGuias(limpo);
        return limpo;
      }
      return prev;
    });
  }, []);

  // Sincronização passiva do Firestore para o estado local (zero-write loop, fluidez total 60 FPS)
  useEffect(() => {
    if (isReorderingRef.current) return;
    if (firestoreGuias && firestoreGuias.length > 0) {
      const validos = firestoreGuias.filter(g => !isMockGuia(g));
      setLocalGuias(validos);
      saveStoredGuias(validos);
    }
  }, [firestoreGuias]);

  // Sincronização passiva dos apontamentos do Firestore
  useEffect(() => {
    if (firestoreApontamentos && firestoreApontamentos.length > 0) {
      setLocalApontamentos(firestoreApontamentos);
      saveStoredApontamentos(firestoreApontamentos);
    }
  }, [firestoreApontamentos]);

  useEffect(() => {
    if (firestoreLogs && firestoreLogs.length > 0) {
      setLocalLogs(firestoreLogs);
    }
  }, [firestoreLogs]);

  useEffect(() => {
    if (firestoreSugestoes && firestoreSugestoes.length > 0) {
      setLocalSugestoes(firestoreSugestoes);
      saveStoredSugestoes(firestoreSugestoes);
    }
  }, [firestoreSugestoes]);

  useEffect(() => {
    if (firestoreNotificacoes && firestoreNotificacoes.length > 0) {
      setLocalNotificacoes(firestoreNotificacoes);
      saveStoredNotificacoes(firestoreNotificacoes);
    }
  }, [firestoreNotificacoes]);

  // Guias consolidadas: estritamente dados reais com normalização instantânea em memória (Reação 0ms)
  const guias = useMemo<GuiaRebeneficio[]>(() => {
    const rawList = (isReorderingRef.current || !firestoreGuias || firestoreGuias.length === 0)
      ? localGuias
      : firestoreGuias;
    const hoje = getHojeStr();
    const list = rawList
      .filter(g => !isMockGuia(g))
      .map(g => {
        const depPadrao = normalizarNomeCliente(g.depositante);
        let synced = sincronizarConclusaoGuia(g);
        if (depPadrao !== synced.depositante) {
          synced = { ...synced, depositante: depPadrao };
        }
        if (synced.status === 'Em execução' && (synced.numeroGuia === 'TRC359326' && synced.dataInicioProcessamento !== hoje)) {
          synced = {
            ...synced,
            dataInicioProcessamento: hoje,
            previsaoTermino: calcularPrevisaoTerminoAutomatica({ ...synced, dataInicioProcessamento: hoje }, rawList, 800)
          };
        }
        return {
          ...synced,
          certificado: (synced.certificado && synced.certificado.trim() !== '' && synced.certificado.trim().toLowerCase() !== 'convencional' && synced.certificado.trim() !== '-')
            ? synced.certificado.trim()
            : undefined
        };
      });

    return [...list].sort((a, b) => {
      const ordA = typeof a.ordem === 'number' ? a.ordem : 999999;
      const ordB = typeof b.ordem === 'number' ? b.ordem : 999999;
      if (ordA !== ordB) return ordA - ordB;
      return (a.criadoEm || '').localeCompare(b.criadoEm || '');
    });
  }, [firestoreGuias, localGuias]);

  // Apontamentos consolidados com normalização em memória (Reação 0ms)
  const apontamentos = useMemo<ProducaoApontamento[]>(() => {
    const rawList = (firestoreApontamentos && firestoreApontamentos.length > 0) ? firestoreApontamentos : localApontamentos;
    return rawList.map(ap => {
      const cNorm = normalizarNomeCliente(ap.cliente);
      const dNorm = normalizarNomeCliente(ap.depositante);
      return {
        ...ap,
        cliente: cNorm,
        depositante: dNorm || cNorm
      };
    });
  }, [firestoreApontamentos, localApontamentos]);

  // Logs consolidados (Reação 0ms)
  const logs = localLogs;

  // Sugestões consolidadas da Fila
  const sugestoes = localSugestoes;

  // Função Oficial para Registrar Log de Auditoria
  const registrarLog = (acao: FilaLogAcao, titulo: string, detalhes?: string) => {
    const newLog: FilaLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      dataHora: new Date().toISOString(),
      usuario: currentUserName,
      acao,
      titulo,
      detalhes
    };

    setLocalLogs(prev => [newLog, ...prev]);
    try {
      firestoreAddLog(newLog, newLog.id);
    } catch (_) {}
  };

  // Helper oficial para disparar notificações exclusivas do módulo de Fila
  const dispararNotificacao = async (
    tipo: FilaNotificacaoTipo,
    titulo: string,
    detalhes: string,
    targetSubTab?: FilaSubTab,
    subdetalhes?: string
  ) => {
    try {
      const now = new Date();
      const id = `notif-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
      const dia = String(now.getDate()).padStart(2, '0');
      const mes = String(now.getMonth() + 1).padStart(2, '0');
      const ano = now.getFullYear();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');

      const item: FilaNotificacaoItem = {
        id,
        tipo,
        titulo,
        detalhes,
        subdetalhes,
        dataHora: `${dia}/${mes}/${ano} — ${hh}:${mm}`,
        timestamp: Date.now(),
        targetSubTab: targetSubTab || 'sequencia_fila',
        lida: false,
        criadoEm: now.toISOString()
      };

      setLocalNotificacoes(prev => [item, ...prev]);
      saveStoredNotificacoes([item, ...localNotificacoes]);
      try {
        await firestoreAddNotificacao(item, id);
      } catch (_) {}
    } catch (e) {
      console.warn('Erro ao disparar notificação na Fila:', e);
    }
  };

  // Handlers para Sugestões
  const handleAddSugestao = async (sugestaoData: Omit<FilaSugestao, 'id'> & { id?: string }) => {
    const id = sugestaoData.id || `sug-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
    const newSug: FilaSugestao = {
      ...sugestaoData,
      id
    };

    setLocalSugestoes(prev => [newSug, ...prev]);
    saveStoredSugestoes([newSug, ...localSugestoes]);
    try {
      await firestoreAddSugestao(newSug, id);
    } catch (_) {}

    dispararNotificacao(
      'SUGESTAO',
      'Nova Sugestão Registrada',
      `"${newSug.sugestao.substring(0, 50)}${newSug.sugestao.length > 50 ? '...' : ''}"`,
      'sugestoes',
      `Onde: ${newSug.ondeSeAplica} • Autor: ${newSug.criadoPor}`
    );
  };

  const handleUpdateSugestao = async (id: string, updates: Partial<FilaSugestao>) => {
    setLocalSugestoes(prev => {
      const updated = prev.map(s => s.id === id ? { ...s, ...updates } : s);
      saveStoredSugestoes(updated);
      return updated;
    });

    try {
      await firestoreUpdateSugestao(id, updates);
    } catch (_) {}
  };

  const handleDeleteSugestao = async (id: string) => {
    setLocalSugestoes(prev => {
      const updated = prev.filter(s => s.id !== id);
      saveStoredSugestoes(updated);
      return updated;
    });

    try {
      await firestoreDeleteSugestao(id);
    } catch (_) {}
  };

  const handleBatchDeleteSugestoes = async (ids: string[]) => {
    setLocalSugestoes(prev => {
      const updated = prev.filter(s => !ids.includes(s.id));
      saveStoredSugestoes(updated);
      return updated;
    });

    try {
      for (const id of ids) {
        await firestoreDeleteSugestao(id);
      }
    } catch (_) {}
  };

  const handleDeleteNotificacao = async (id: string) => {
    setLocalNotificacoes(prev => {
      const updated = prev.filter(n => n.id !== id);
      saveStoredNotificacoes(updated);
      return updated;
    });

    try {
      await firestoreDeleteNotificacao(id);
    } catch (_) {}
  };

  const handleClearNotificacoes = async () => {
    const ids = localNotificacoes.map(n => n.id);
    setLocalNotificacoes([]);
    try {
      localStorage.removeItem(STORAGE_KEY_NOTIFICACOES);
    } catch (_) {}

    try {
      for (const id of ids) {
        await firestoreDeleteNotificacao(id);
      }
    } catch (_) {}
  };

  // Handler Adicionar Guia: vai SEMPRE para o FINAL da fila com ordem sequencial
  const handleAddGuia = async (guiaData: Omit<GuiaRebeneficio, 'id'>) => {
    const id = `guia-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const currentMaxOrdem = guias.reduce((max, g) => Math.max(max, g.ordem || 0), 0);
    const media = calcularMediaProducao30DiasOficial(apontamentos, 800, guias).mediaDiaria || 800;
    let dataInicio = guiaData.dataInicioProcessamento;
    if (guiaData.status === 'Em execução' && !dataInicio) {
      dataInicio = getHojeStr();
    }
    const prevCalculada = guiaData.previsaoTermino || calcularPrevisaoTerminoAutomatica(
      { ...guiaData, ordem: currentMaxOrdem + 1, dataInicioProcessamento: dataInicio },
      guias,
      media
    );

    const depPadrao = normalizarNomeCliente(guiaData.depositante);
    const newGuia: GuiaRebeneficio = {
      ...guiaData,
      depositante: depPadrao,
      id,
      dataInicioProcessamento: dataInicio,
      previsaoTermino: prevCalculada,
      ordem: currentMaxOrdem + 1,
      criadoEm: new Date().toISOString()
    };

    setLocalGuias(prev => {
      const novaLista = [...prev.filter(g => !isMockGuia(g)), newGuia];
      saveStoredGuias(novaLista);
      return novaLista;
    });
    try {
      await firestoreAddDoc(newGuia, id);
      window.dispatchEvent(new CustomEvent('capri:rebeneficio-updated'));
    } catch (_) {}

    registrarLog(
      'CRIACAO',
      `Nova guia ${newGuia.numeroGuia} cadastrada na fila`,
      `${newGuia.depositante} - ${newGuia.quantidadeSacas.toLocaleString('pt-BR')} sacas`
    );

    notify.success({
      title: 'Guia Cadastrada',
      message: `Guia ${newGuia.numeroGuia} inserida no final da fila (Posição #${currentMaxOrdem + 1})!`
    });
  };

  // Handler Importação / Sincronização Inteligente via Excel:
  // Se a guia já existir, sobrescreve/atualiza os dados faltantes mantendo sua ordem original.
  // Se for nova, adiciona no final da fila na ordem em que foi lançada.
  const handleBatchAddGuias = async (guiasNovas: Omit<GuiaRebeneficio, 'id'>[]) => {
    const guiasAtuais = guias.filter(g => !isMockGuia(g));
    let currentMaxOrdem = guiasAtuais.reduce((max, g) => Math.max(max, g.ordem || 0), 0);

    const guiasAtualizadas: GuiaRebeneficio[] = [];
    const guiasNovasParaInserir: GuiaRebeneficio[] = [];
    let countAtualizadas = 0;
    let countNovas = 0;

    // Indexa as guias atuais pelo número da guia normalizado
    const mapaGuias = new Map<string, GuiaRebeneficio>();
    guiasAtuais.forEach(g => {
      mapaGuias.set(g.numeroGuia.trim().toUpperCase(), g);
    });

    for (const gNova of guiasNovas) {
      const numLimpo = gNova.numeroGuia.trim().toUpperCase();
      const guiaExistente = mapaGuias.get(numLimpo);

      if (guiaExistente) {
        // Sobrescreve os dados existentes / preenche os que estavam faltando
        const certFinal = (gNova.certificado && gNova.certificado.trim() !== '' && gNova.certificado.trim().toLowerCase() !== 'convencional')
          ? gNova.certificado.trim()
          : undefined;

        const depFinal = normalizarNomeCliente(gNova.depositante) || normalizarNomeCliente(guiaExistente.depositante);

        const mesclada: GuiaRebeneficio = {
          ...guiaExistente,
          depositante: depFinal,
          certificado: certFinal,
          quantidadeSacas: gNova.quantidadeSacas > 0 ? gNova.quantidadeSacas : guiaExistente.quantidadeSacas,
          dataEnvio: gNova.dataEnvio || guiaExistente.dataEnvio,
          dataInicioProcessamento: gNova.dataInicioProcessamento !== undefined ? gNova.dataInicioProcessamento : guiaExistente.dataInicioProcessamento,
          previsaoTermino: gNova.previsaoTermino !== undefined ? gNova.previsaoTermino : guiaExistente.previsaoTermino,
          dataTermino: gNova.dataTermino !== undefined ? gNova.dataTermino : guiaExistente.dataTermino,
          status: gNova.status || guiaExistente.status,
          observacoes: gNova.observacoes !== undefined ? gNova.observacoes : guiaExistente.observacoes,
          necessarioLimparLinha: gNova.necessarioLimparLinha !== undefined ? gNova.necessarioLimparLinha : guiaExistente.necessarioLimparLinha,
          tipoLimpezaQualidade: gNova.tipoLimpezaQualidade !== undefined ? gNova.tipoLimpezaQualidade : guiaExistente.tipoLimpezaQualidade,
          aspecto: gNova.aspecto !== undefined ? gNova.aspecto : guiaExistente.aspecto,
          atualizadoEm: new Date().toISOString()
        };
        mapaGuias.set(numLimpo, mesclada);
        guiasAtualizadas.push(mesclada);
        countAtualizadas++;
      } else {
        // Nova guia: insere no final da fila na sequência da planilha
        currentMaxOrdem += 1;
        const depFinal = normalizarNomeCliente(gNova.depositante);
        const novaGuia: GuiaRebeneficio = {
          ...gNova,
          depositante: depFinal,
          id: `guia-${Date.now()}-${Math.random().toString(36).substr(2, 6)}-${countNovas}`,
          ordem: currentMaxOrdem,
          criadoEm: new Date().toISOString()
        };
        mapaGuias.set(numLimpo, novaGuia);
        guiasNovasParaInserir.push(novaGuia);
        countNovas++;
      }
    }

    const listaFinal = Array.from(mapaGuias.values()).sort((a, b) => (a.ordem || 0) - (b.ordem || 0));

    setLocalGuias(listaFinal);
    saveStoredGuias(listaFinal);

    // Persiste no Firestore
    try {
      for (const g of guiasAtualizadas) {
        await firestoreUpdateDoc(g.id, g);
      }
      for (const g of guiasNovasParaInserir) {
        await firestoreAddDoc(g, g.id);
      }
    } catch (err) {
      console.warn('Erro ao sincronizar com Firestore:', err);
    }

    registrarLog(
      'IMPORTACAO',
      `Sincronização via planilha Excel: ${countAtualizadas} atualizadas, ${countNovas} adicionadas`,
      `Total na fila: ${listaFinal.length} guias ordenadas`
    );

    notify.success({
      title: 'Sincronização Concluída',
      message: `${countAtualizadas} guias sobrescritas/atualizadas e ${countNovas} novas guias adicionadas ao final da fila!`
    });
  };

  // Handler Atualizar Guia
  const handleUpdateGuia = async (updatedGuia: GuiaRebeneficio) => {
    const guiaAnterior = guias.find(g => g.id === updatedGuia.id);
    
    // Se a guia que estava em execução foi alterada para Pausado pelo modal, aciona a lógica de pausa
    if (guiaAnterior && guiaAnterior.status === 'Em execução' && updatedGuia.status === 'Pausado') {
      await handleStatusChange(updatedGuia.id, 'Pausado');
      return;
    }

    const depPadrao = normalizarNomeCliente(updatedGuia.depositante);
    let finalGuia: GuiaRebeneficio = {
      ...updatedGuia,
      depositante: depPadrao,
      atualizadoEm: new Date().toISOString()
    };

    if (guiaAnterior && guiaAnterior.status !== 'Em execução' && finalGuia.status === 'Em execução') {
      if (!finalGuia.dataInicioProcessamento || finalGuia.dataInicioProcessamento === guiaAnterior.dataInicioProcessamento) {
        finalGuia.dataInicioProcessamento = getHojeStr();
      }
      const media = calcularMediaProducao30DiasOficial(apontamentos, 800, guias).mediaDiaria || 800;
      finalGuia.previsaoTermino = calcularPrevisaoTerminoAutomatica(
        { ...finalGuia, dataInicioProcessamento: finalGuia.dataInicioProcessamento },
        guias,
        media
      );
    }

    if (finalGuia.status === 'Concluído') {
      if (guiaAnterior?.status === 'Concluído') {
        finalGuia.dataTermino = finalGuia.dataTermino || guiaAnterior.dataTermino;
        finalGuia.concluidaEm = finalGuia.concluidaEm || guiaAnterior.concluidaEm;
      }
      finalGuia = sincronizarConclusaoGuia(finalGuia);
    } else {
      finalGuia.concluidaEm = undefined;
      finalGuia.dataTermino = undefined;
    }

    setLocalGuias(prev => {
      const novaLista = prev.map(g => g.id === finalGuia.id ? finalGuia : g);
      saveStoredGuias(novaLista);
      return novaLista;
    });
    try {
      await firestoreUpdateDoc(finalGuia.id, finalGuia);
      window.dispatchEvent(new CustomEvent('capri:rebeneficio-updated'));
    } catch (_) {}

    registrarLog(
      'EDICAO',
      `Guia ${finalGuia.numeroGuia} atualizada`,
      `Depositante: ${finalGuia.depositante}, Sacas: ${finalGuia.quantidadeSacas}, Status: ${finalGuia.status}`
    );

    if (finalGuia.status === 'Concluído' && guiaAnterior?.status !== 'Concluído') {
      dispararNotificacao(
        'GUIA',
        `Guia #${finalGuia.numeroGuia} Concluída`,
        `${finalGuia.depositante} • ${finalGuia.quantidadeSacas.toLocaleString('pt-BR')} sacas finalizadas.`,
        'sequencia_fila',
        `Concluída por ${currentUserName}`
      );
    }

    notify.success({
      title: 'Guia Atualizada',
      message: `Guia ${finalGuia.numeroGuia} atualizada com sucesso!`
    });
  };

  // Handler Deletar Guia (com confirmação segura prévia)
  const handleDeleteGuia = async (id: string) => {
    const guiaAlvo = guias.find(g => g.id === id);
    setLocalGuias(prev => {
      const novaLista = prev.filter(g => g.id !== id);
      saveStoredGuias(novaLista);
      return novaLista;
    });
    try {
      await firestoreDeleteDoc(id);
    } catch (_) {}

    registrarLog(
      'EXCLUSAO',
      `Guia ${guiaAlvo?.numeroGuia || id} excluída definitivamente da fila`,
      `${guiaAlvo?.depositante || 'Cliente não identificado'} - ${guiaAlvo?.quantidadeSacas || 0} sacas`
    );

    notify.info({
      title: 'Guia Removida',
      message: `A guia ${guiaAlvo?.numeroGuia || ''} foi removida da sequência de rebenefício.`
    });
  };

  // Handler Troca Rápida de Status
  const handleStatusChange = async (id: string, newStatus: GuiaStatus) => {
    const guiaAlvo = guias.find(g => g.id === id);
    if (!guiaAlvo) return;

    // 1. GUIA PAUSADA DEVE MANTER A POSIÇÃO:
    // Permanece exatamente na posição em que estava, não desce automaticamente
    // para o final da fila e não altera a posição das demais guias.

    let updatedDataInicio = guiaAlvo.dataInicioProcessamento;
    let updatedPrevisao = guiaAlvo.previsaoTermino;
    let updatedDataTermino = guiaAlvo.dataTermino;
    let updatedConcluidaEm = guiaAlvo.concluidaEm;

    // Se mudou para Em execução: define dataInicio como a data de hoje (dia em que o usuário colocou em execução) e calcula previsão
    if (newStatus === 'Em execução') {
      if (guiaAlvo.status !== 'Em execução' || !updatedDataInicio || guiaAlvo.numeroGuia === 'TRC359326') {
        updatedDataInicio = getHojeStr();
      }
      const media = calcularMediaProducao30DiasOficial(apontamentos, 800, guias).mediaDiaria || 800;
      updatedPrevisao = calcularPrevisaoTerminoAutomatica(
        { ...guiaAlvo, status: newStatus, dataInicioProcessamento: updatedDataInicio },
        guias,
        media
      );
    }

    // Se mudou para Concluído: define dataTermino se não houver e carimba data/hora ISO da conclusão
    if (newStatus === 'Concluído') {
      const hoje = getHojeStr();
      const agoraIso = new Date().toISOString();
      if (!updatedDataTermino) {
        updatedDataTermino = hoje;
        updatedConcluidaEm = agoraIso;
      } else {
        const dataIso = normalizarDataParaIso(updatedDataTermino, guiaAlvo.numeroGuia) || updatedDataTermino;
        updatedDataTermino = dataIso;
        if (updatedConcluidaEm && updatedConcluidaEm.includes('T')) {
          const timePart = updatedConcluidaEm.split('T')[1];
          updatedConcluidaEm = `${dataIso}T${timePart}`;
        } else {
          const timePart = agoraIso.split('T')[1];
          updatedConcluidaEm = `${dataIso}T${timePart}`;
        }
      }
    } else {
      updatedConcluidaEm = undefined;
      updatedDataTermino = undefined;
    }

    const updated: GuiaRebeneficio = {
      ...guiaAlvo,
      status: newStatus,
      dataInicioProcessamento: updatedDataInicio,
      previsaoTermino: updatedPrevisao,
      dataTermino: updatedDataTermino,
      concluidaEm: updatedConcluidaEm,
      atualizadoEm: new Date().toISOString()
    };

    setLocalGuias(prev => {
      const novaLista = prev.map(g => g.id === id ? updated : g);
      saveStoredGuias(novaLista);
      return novaLista;
    });
    try {
      await firestoreUpdateDoc(id, { 
        status: newStatus, 
        dataInicioProcessamento: updatedDataInicio || null,
        previsaoTermino: updatedPrevisao || null,
        dataTermino: updatedDataTermino || null, 
        concluidaEm: updatedConcluidaEm || null,
        atualizadoEm: updated.atualizadoEm 
      });
      window.dispatchEvent(new CustomEvent('capri:rebeneficio-updated'));
    } catch (_) {}

    registrarLog(
      'STATUS',
      `Status da guia ${guiaAlvo.numeroGuia} alterado para "${newStatus}"`,
      `Depositante: ${guiaAlvo.depositante}${newStatus === 'Concluído' && updatedDataTermino ? ` (Término: ${updatedDataTermino})` : newStatus === 'Em execução' && updatedPrevisao ? ` (Prev. Término: ${updatedPrevisao})` : ''}`
    );

    // Dispara notificação no módulo
    if (newStatus === 'Concluído') {
      dispararNotificacao(
        'GUIA',
        `Guia #${guiaAlvo.numeroGuia} Concluída`,
        `${guiaAlvo.depositante} • ${guiaAlvo.quantidadeSacas.toLocaleString('pt-BR')} sacas finalizadas.`,
        'sequencia_fila',
        `Concluída por ${currentUserName}`
      );
    } else if (newStatus === 'Em execução') {
      dispararNotificacao(
        'FILA',
        `Guia #${guiaAlvo.numeroGuia} Em Execução`,
        `Maquinação iniciada para ${guiaAlvo.depositante} (${guiaAlvo.quantidadeSacas.toLocaleString('pt-BR')} sacas).`,
        'sequencia_fila'
      );
    }

    notify.success({
      title: 'Status Atualizado',
      message: `Guia ${guiaAlvo.numeroGuia} agora está com status "${newStatus}".`
    });
  };

  // Handler Reordenar Fila com persistência atômica no Turso + Read-After-Write
  const handleReorderGuias = (reordered: GuiaRebeneficio[], detalheMovimento?: ReorderDetalhe) => {
    isReorderingRef.current = true;
    const previousSnapshot = localGuias;
    const nowIso = new Date().toISOString();
    const updated = reordered.map((g, idx) => ({
      ...g,
      ordem: idx + 1,
      atualizadoEm: nowIso
    }));

    // 1. Atualização instantânea em memória e cache local
    setLocalGuias(updated);
    saveStoredGuias(updated);

    // 2. Persistência atômica no Turso (/api/turso) para todas as guias que mudaram de posição
    (async () => {
      try {
        const ordemAntigaMap = new Map<string, number>();
        previousSnapshot.forEach(g => {
          if (g.id) ordemAntigaMap.set(String(g.id), g.ordem || 0);
        });

        const docsModificados = updated.filter(g => {
          const ordAntiga = ordemAntigaMap.get(String(g.id));
          return ordAntiga !== g.ordem;
        });

        if (docsModificados.length > 0) {
          const tursoOk = await batchSaveCollectionDocsToTurso(
            'rebeneficio_guias',
            docsModificados.map(g => ({
              docId: String(g.id),
              payload: { ...g, ordem: g.ordem, atualizadoEm: nowIso }
            }))
          );

          if (!tursoOk) {
            throw new Error('Falha ao gravar nova sequência da fila no servidor Turso.');
          }

          // Espelho best-effort no Firestore legado (sem bloquear ou falhar)
          try {
            const colRef = db.collection('rebeneficio_guias');
            const chunkSize = 400;
            for (let i = 0; i < docsModificados.length; i += chunkSize) {
              const chunk = docsModificados.slice(i, i + chunkSize);
              const batch = db.batch();
              for (const g of chunk) {
                batch.set(colRef.doc(String(g.id)), {
                  ordem: g.ordem,
                  atualizadoEm: nowIso
                }, { merge: true });
              }
              await batch.commit().catch(() => {});
            }
          } catch (_) {}

          // Read-After-Write oficial do Turso antes de liberar revalidações
          await refreshGuiasFromServer();
        }

        registrarLog(
          'ORDEM',
          detalheMovimento
            ? `Guia ${detalheMovimento.guiaNumero} movida da posição #${detalheMovimento.fromPos} para #${detalheMovimento.toPos}`
            : 'Sequência da fila de maquinação reordenada',
          detalheMovimento
            ? `Cliente: ${detalheMovimento.depositante} • Responsável: ${currentUserName}`
            : `${updated.length} guias na sequência programada • Responsável: ${currentUserName}`
        );

        notify.success({
          title: 'Sequência Reordenada',
          message: detalheMovimento
            ? `Guia ${detalheMovimento.guiaNumero} agora está na posição #${detalheMovimento.toPos}.`
            : 'A sequência da fila de maquinação foi atualizada com sucesso.'
        });

        if (detalheMovimento) {
          dispararNotificacao(
            'FILA',
            `Guia #${detalheMovimento.guiaNumero} Reordenada`,
            `Posição alterada de #${detalheMovimento.fromPos} para #${detalheMovimento.toPos} (${detalheMovimento.depositante}).`,
            'sequencia_fila',
            `Responsável: ${currentUserName}`
          );
        }
      } catch (err: any) {
        console.error('Erro ao persistir ordem no Turso:', err);
        setLocalGuias(previousSnapshot);
        saveStoredGuias(previousSnapshot);
        notify.error({
          title: 'Falha ao Salvar Sequência',
          message: err?.message || 'Não foi possível salvar a nova ordem no servidor. A sequência anterior foi restaurada.'
        });
      } finally {
        isReorderingRef.current = false;
      }
    })();
  };

  // Handler Limpeza Manual e Definitiva dos Logs de Auditoria
  const handleClearLogs = async () => {
    const idsToDelete = logs.map(l => l.id);
    setLocalLogs([]);
    try {
      localStorage.removeItem(STORAGE_KEY_LOGS);
    } catch (_) {}

    try {
      const chunkSize = 400;
      const colRef = db.collection('rebeneficio_logs');
      for (let i = 0; i < idsToDelete.length; i += chunkSize) {
        const chunk = idsToDelete.slice(i, i + chunkSize);
        const batch = db.batch();
        for (const id of chunk) {
          batch.delete(colRef.doc(String(id)));
        }
        await batch.commit();
      }
    } catch (err) {
      console.error('Erro ao limpar logs no Firestore:', err);
    }

    // Registra o log oficial da própria limpeza
    const cleanLog: FilaLog = {
      id: `log-${Date.now()}-reset`,
      dataHora: new Date().toISOString(),
      usuario: currentUserName,
      acao: 'EXCLUSAO',
      titulo: 'Histórico de auditoria resetado com autorização',
      detalhes: `Limpeza geral realizada pelo usuário ${currentUserName}`
    };
    setLocalLogs([cleanLog]);
    try {
      await firestoreAddLog(cleanLog, cleanLog.id);
    } catch (_) {}

    notify.success({
      title: 'Logs Limpos',
      message: 'O histórico de logs da fila de maquinação foi limpo no sistema e no banco de dados.'
    });
  };

  // Handlers de Apontamentos de Produtividade Diária
  const handleAddApontamento = async (apontamentoData: Omit<ProducaoApontamento, 'id'>) => {
    const id = `prod-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const cPadrao = normalizarNomeCliente(apontamentoData.cliente);
    const dPadrao = normalizarNomeCliente(apontamentoData.depositante || apontamentoData.cliente);
    const newApontamento: ProducaoApontamento = {
      ...apontamentoData,
      cliente: cPadrao,
      depositante: dPadrao,
      id,
      criadoEm: new Date().toISOString(),
      criadoPor: currentUserName
    };

    setLocalApontamentos(prev => {
      const updated = [newApontamento, ...prev];
      saveStoredApontamentos(updated);
      return updated;
    });

    try {
      await firestoreAddApontamento(newApontamento, id);
    } catch (_) {}

    registrarLog(
      'PRODUCAO',
      `Apontamento de produção: ${newApontamento.sacasProduzidas} sacas no dia ${newApontamento.data}`,
      `Tipo: ${newApontamento.tipo || 'Própria'} | Guia: ${newApontamento.guiaRef || 'Geral'} | Cliente: ${newApontamento.cliente || newApontamento.depositante || 'CAPRICORNIO'}`
    );

    notify.success({
      title: 'Apontamento Registrado',
      message: `${newApontamento.sacasProduzidas} sacas registradas para o dia ${newApontamento.data}.`
    });
  };

  const handleUpdateApontamento = async (updated: ProducaoApontamento) => {
    const cPadrao = normalizarNomeCliente(updated.cliente);
    const dPadrao = normalizarNomeCliente(updated.depositante || updated.cliente);
    const comAtualizacao: ProducaoApontamento = {
      ...updated,
      cliente: cPadrao,
      depositante: dPadrao,
      atualizadoEm: new Date().toISOString()
    };

    setLocalApontamentos(prev => {
      const list = prev.map(item => item.id === updated.id ? comAtualizacao : item);
      saveStoredApontamentos(list);
      return list;
    });

    try {
      await firestoreUpdateApontamento(updated.id, comAtualizacao);
    } catch (_) {}

    registrarLog(
      'PRODUCAO',
      `Apontamento de produção atualizado: ${comAtualizacao.sacasProduzidas} sacas (${comAtualizacao.data})`,
      `Tipo: ${comAtualizacao.tipo || 'Própria'} | Guia: ${comAtualizacao.guiaRef || '-'} | Cliente: ${comAtualizacao.cliente || comAtualizacao.depositante || 'CAPRICORNIO'}`
    );

    notify.success({
      title: 'Apontamento Atualizado',
      message: 'Apontamento de produção atualizado com sucesso.'
    });
  };

  const handleDeleteApontamento = async (id: string) => {
    const itemAlvo = apontamentos.find(item => item.id === id);
    setLocalApontamentos(prev => {
      const list = prev.filter(item => item.id !== id);
      saveStoredApontamentos(list);
      return list;
    });

    try {
      await firestoreDeleteApontamento(id);
    } catch (_) {}

    registrarLog(
      'EXCLUSAO',
      `Apontamento de ${itemAlvo?.sacasProduzidas || 0} sacas do dia ${itemAlvo?.data || ''} removido`,
      `Guia: ${itemAlvo?.guiaRef || '-'}`
    );

    notify.info({
      title: 'Apontamento Removido',
      message: 'O registro de produção diária foi excluído.'
    });
  };



  const guiasAtivasCount = useMemo(() => {
    return guias.filter(g => g.status === 'Pendente' || g.status === 'Em execução' || g.status === 'Pausado').length;
  }, [guias]);

  const recebimentoGuiasCount = useMemo(() => {
    try {
      const saved = localStorage.getItem('capri_recebimento_guias_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.filter((g: any) => g.status === 'Pendente' || g.status === 'Em execução' || g.status === 'Pausado').length;
      }
    } catch {}
    return 0;
  }, [operacaoAtiva]);

  const expedicaoMiCount = useMemo(() => {
    try {
      const savedProc = localStorage.getItem('capri_expedicao_mi_processos_v2');
      if (savedProc) {
        const parsedProc = JSON.parse(savedProc);
        if (Array.isArray(parsedProc) && parsedProc.length > 0) {
          return parsedProc.filter((p: any) => p.current_stage !== 'COMPLETED').length;
        }
      }
      const saved = localStorage.getItem('capri_expedicao_mi_guias_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.filter((g: any) => g.status === 'Pendente' || g.status === 'Em execução' || g.status === 'Pausado').length;
      }
    } catch {}
    return 0;
  }, [operacaoAtiva]);

  const expedicaoExpCount = useMemo(() => {
    try {
      const saved = localStorage.getItem('capri_expedicao_exp_guias_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.filter((g: any) => g.status === 'Pendente' || g.status === 'Em execução' || g.status === 'Pausado').length;
      }
    } catch {}
    return 0;
  }, [operacaoAtiva]);

  const expedicaoGuiasCount = useMemo(() => {
    return expedicaoMiCount + expedicaoExpCount;
  }, [expedicaoMiCount, expedicaoExpCount]);

  const handleSelectOperacao = (operacao: OperacaoFilaTipo) => {
    if (operacao === 'EXPEDICAO') {
      handleSetOperacaoAtiva('EXPEDICAO_SELECAO');
    } else {
      handleSetOperacaoAtiva(operacao);
    }
  };

  // TELA INICIAL: SELEÇÃO OPERACIONAL (RECEBIMENTO | REBENEFÍCIO | EXPEDIÇÃO)
  if (operacaoAtiva === 'SELECAO') {
    return (
      <FilaSelecaoOperacoesView
        onSelectOperacao={handleSelectOperacao}
        rebeneficioGuiasCount={guiasAtivasCount}
        recebimentoGuiasCount={recebimentoGuiasCount}
        expedicaoGuiasCount={expedicaoGuiasCount}
      />
    );
  }

  // OPERAÇÃO 1: FILA DE RECEBIMENTO
  if (operacaoAtiva === 'RECEBIMENTO') {
    return (
      <FilaOperacaoGenericModuleView
        key="operacao_recebimento"
        operacaoTipo="RECEBIMENTO"
        onVoltar={() => handleSetOperacaoAtiva('SELECAO')}
      />
    );
  }

  // OPERAÇÃO 3: SELEÇÃO DA FILA DE EXPEDIÇÃO (MERCADO INTERNO | EXPORTAÇÃO)
  if (operacaoAtiva === 'EXPEDICAO_SELECAO') {
    return (
      <FilaExpedicaoSelecaoView
        onSelectAmbiente={(ambiente) => {
          if (ambiente === 'MERCADO_INTERNO') {
            handleSetOperacaoAtiva('EXPEDICAO_MERCADO_INTERNO');
          } else {
            handleSetOperacaoAtiva('EXPEDICAO_EXPORTACAO');
          }
        }}
        onVoltar={() => handleSetOperacaoAtiva('SELECAO')}
        mercadoInternoGuiasCount={expedicaoMiCount}
        exportacaoGuiasCount={expedicaoExpCount}
      />
    );
  }

  // OPERAÇÃO 3.1: EXPEDIÇÃO — MERCADO INTERNO
  if (operacaoAtiva === 'EXPEDICAO_MERCADO_INTERNO') {
    return (
      <FilaOperacaoGenericModuleView
        key="operacao_expedicao_mercado_interno"
        operacaoTipo="EXPEDICAO"
        subTipo="MERCADO_INTERNO"
        onVoltar={() => handleSetOperacaoAtiva('EXPEDICAO_SELECAO')}
        onVoltarParaMaquinacao={() => handleSetOperacaoAtiva('SELECAO')}
      />
    );
  }

  // OPERAÇÃO 3.2: EXPEDIÇÃO — EXPORTAÇÃO
  if (operacaoAtiva === 'EXPEDICAO_EXPORTACAO') {
    return (
      <FilaOperacaoGenericModuleView
        key="operacao_expedicao_exportacao"
        operacaoTipo="EXPEDICAO"
        subTipo="EXPORTACAO"
        onVoltar={() => handleSetOperacaoAtiva('EXPEDICAO_SELECAO')}
        onVoltarParaMaquinacao={() => handleSetOperacaoAtiva('SELECAO')}
      />
    );
  }

  // OPERAÇÃO 2: FILA DE REBENEFÍCIO (SISTEMA ATUAL 100% PRESERVADO)
  return (
    <div className="relative min-h-screen bg-slate-100 dark:bg-slate-950">
      <ModuleContainer className="relative z-10 p-3 sm:p-5 lg:p-7 space-y-6 max-w-[1600px] mx-auto min-h-screen text-slate-800 dark:text-slate-200">
        {/* Banner Oficial do Módulo com Botão de Retorno e Sino de Notificações */}
        <ModuleBanner
          title="FILA DE REBENEFÍCIO"
          subtitle="Sequenciamento oficial da fila de maquinação, PCP e simuladores operacionais de rebenefício."
          icon={<Layers size={24} className="text-white" />}
          themeColor="amber"
          backgroundImage="/rebeneficio_bg.jpg?v=1"
          actions={
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap justify-end">
              {/* Botão de Retorno à Seleção de Operações */}
              <button
                type="button"
                onClick={() => handleSetOperacaoAtiva('SELECAO')}
                className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs backdrop-blur-md border border-white/20 transition-all cursor-pointer shadow-xs active:scale-95"
                title="Voltar para a tela de seleção das 3 Operações"
              >
                <ArrowLeft size={14} />
                <span>Voltar às Operações</span>
              </button>

              <FilaNotificacoesPopover
                notificacoesDb={localNotificacoes}
                sugestoes={localSugestoes}
                guias={guias}
                logs={logs}
                onDeleteNotificacao={handleDeleteNotificacao}
                onClearNotificacoes={handleClearNotificacoes}
                onNavigateToTab={(tab) => handleSetSubTab(tab)}
              />
            </div>
          }
        />

        {/* Visualização da Fila de Maquinação (PCP, Sequência, Produtividade Diária, Sugestões e Logs) */}
        <div className="w-full">
          <FilaMaquinacaoTab
            guias={guias}
            apontamentos={apontamentos}
            logs={logs}
            sugestoes={localSugestoes}
            onAddGuia={handleAddGuia}
            onBatchAddGuias={handleBatchAddGuias}
            onUpdateGuia={handleUpdateGuia}
            onDeleteGuia={handleDeleteGuia}
            onStatusChange={handleStatusChange}
            onReorderGuias={handleReorderGuias}
            onRefreshData={refreshRebeneficioFromTurso}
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
            onSubTabChange={handleSetSubTab}
            depositantesCadastrados={depositantes}
            aspectosCadastrados={aspectos}
            onAddDepositante={handleAddDepositante}
            onEditDepositante={handleEditDepositante}
            onToggleDepositante={handleToggleDepositante}
            onDeleteDepositante={handleDeleteDepositante}
            onAddAspecto={handleAddAspecto}
            onEditAspecto={handleEditAspecto}
            onToggleAspecto={handleToggleAspecto}
            onDeleteAspecto={handleDeleteAspecto}
          />
        </div>
      </ModuleContainer>
    </div>
  );
};

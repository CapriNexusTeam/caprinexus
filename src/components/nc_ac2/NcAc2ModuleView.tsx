// src/components/nc_ac2/NcAc2ModuleView.tsx
// Módulo Oficial Reestruturado: NCAC 2 Integrada (Gestão Completa de Não Conformidades)

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { systemSyncService } from '../../services/systemSyncService';
import { notificationService } from '../../services/notificationService';
import { useAuth } from '../../context/AuthContext';
import { canReopenOrEditAnyNc } from '../../rbac';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import ModuleTabNav, { TabItem, resetModuleScroll, getInitialTabFromUrl } from '../ModuleTabNav';
import { NcStatusGiroflex, summarizeNcPendencies } from './components/NcStatusGiroflex';
import {
  NcAc2Record,
  NcAc2SubTab,
  NcAc2Sugestao,
  NcAc2Setor,
  NcAc2Local,
  NcAc2OrigemItem,
  NcAc2Reuniao,
  NcAc2FiltrosState,
  NcAc2Type,
  NcAc2DisposicaoItem,
  NcAc2TipoFalhaItem
} from '../../types/ncAc2Types';
import {
  loadStoredNcAc2Records,
  saveStoredNcAc2Records,
  fetchNcAc2FromFirestoreDetailed,
  syncNcAc2ToFirestore,
  deleteNcAc2FromFirestore,
  recalculateNcAc2SeqCursor,
  getMaxActiveNcAc2Seq,
  setStoredNcAc2SeqCursor,
  getPendingSyncRecordIds,
  removePendingSyncRecordId,
  flushPendingSyncQueue,
  getNcAc2Tombstones,
  isNcAc2TestRecord,
  loadStoredNcAc2Sugestoes,
  saveStoredNcAc2Sugestoes,
  loadStoredNcAc2Logs,
  clearStoredNcAc2Logs,
  addNcAc2Log,
  loadStoredNcAc2Setores,
  saveStoredNcAc2Setores,
  loadStoredNcAc2Locais,
  saveStoredNcAc2Locais,
  loadStoredNcAc2Origens,
  saveStoredNcAc2Origens,
  loadStoredNcAc2Disposicoes,
  saveStoredNcAc2Disposicoes,
  loadStoredNcAc2TiposFalha,
  saveStoredNcAc2TiposFalha,
  loadStoredNcAc2Reunioes,
  fetchNcAc2ReunioesFromFirestore,
  fetchNcAc2CadastrosFromFirestore,
  subscribeNcAc2Cadastros,
  validateAndEnsureUniqueNcAc2NumRegistro,
  repairAndDeduplicateNcAc2Records,
  validarEncerramentoNc,
  extractNcAc2Seq,
  updateStoredNcAc2SeqCursor,
  reconcileNcAc2SeqCursor
} from '../../services/ncAc2Data';

// 5 Abas Oficiais Reestruturadas
import { NcAc2VisaoGeralTab } from './tabs/NcAc2VisaoGeralTab';
import { NcAc2ListaMestreTab } from './tabs/NcAc2ListaMestreTab';
import { NcAc2TratamentoView } from './tabs/NcAc2TratamentoView';
import { NcAc2SugestoesTab } from './tabs/NcAc2SugestoesTab';
import { NcAc2CadastrosTab } from './tabs/NcAc2CadastrosTab';
import { NcAc2ReunioesTab } from './tabs/NcAc2ReunioesTab';
import { NcAc2LogTab } from './tabs/NcAc2LogTab';

// Componentes Auxiliares
import { NcAc2NovaOcorrenciaModal } from './components/NcAc2NovaOcorrenciaModal';
import { NcAc2NotificacoesPopover } from './components/NcAc2NotificacoesPopover';
import { NcAc2DossieModal } from './components/NcAc2DossieModal';
import { NcAc2RelatorioDiretoriaModal } from './components/NcAc2RelatorioDiretoriaModal';

import {
  LayoutDashboard,
  FileSpreadsheet,
  Lightbulb,
  FileText,
  Building2,
  Calendar,
  ClipboardCheck,
  Plus,
  TrendingUp,
  ShieldAlert,
  X
} from 'lucide-react';

interface NcAc2ModuleViewProps {
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
}

export const NcAc2ModuleView: React.FC<NcAc2ModuleViewProps> = ({ currentUser }) => {
  const { user: authUser } = useAuth();
  const resolvedUser = authUser || (currentUser as any);
  const currentUserName = currentUser?.name || currentUser?.email?.split('@')[0] || 'Gestor da Qualidade';

  // Base central única de registros da NCAC 2 (Zero mock, dados 100% reais)
  const [records, setRecords] = useState<NcAc2Record[]>(() => loadStoredNcAc2Records());
  const [sugestoes, setSugestoes] = useState<NcAc2Sugestao[]>(() => loadStoredNcAc2Sugestoes());
  const [logs, setLogs] = useState(() => loadStoredNcAc2Logs());
  const [setores, setSetores] = useState<NcAc2Setor[]>(() => loadStoredNcAc2Setores());
  const [locais, setLocais] = useState<NcAc2Local[]>(() => loadStoredNcAc2Locais());
  const [origens, setOrigens] = useState<NcAc2OrigemItem[]>(() => loadStoredNcAc2Origens());
  const [disposicoes, setDisposicoes] = useState<NcAc2DisposicaoItem[]>(() => loadStoredNcAc2Disposicoes());
  const [tiposFalha, setTiposFalha] = useState<NcAc2TipoFalhaItem[]>(() => loadStoredNcAc2TiposFalha());
  const [reunioes, setReunioes] = useState<NcAc2Reuniao[]>(() => loadStoredNcAc2Reunioes());

  // Aba ativa: visao_geral | registros | sugestoes | cadastros | log
  const [activeTab, setActiveTab] = useState<NcAc2SubTab>(() => {
    try {
      const fromUrl = getInitialTabFromUrl<NcAc2SubTab>('' as NcAc2SubTab, 'tab', [
        'visao_geral',
        'registros',
        'reunioes',
        'cadastros',
        'cadastro',
        'sugestoes',
        'log'
      ] as const);
      if (fromUrl) {
        return (fromUrl === 'cadastro' ? 'cadastros' : fromUrl) as NcAc2SubTab;
      }
      const savedTab = sessionStorage.getItem('capri_ncac2_active_tab');
      if (savedTab && ['visao_geral', 'registros', 'reunioes', 'cadastros', 'cadastro', 'sugestoes', 'log'].includes(savedTab)) {
        return (savedTab === 'cadastro' ? 'cadastros' : savedTab) as NcAc2SubTab;
      }
      // Compatibilidade se estava em lista_mestre, analises ou plano_5w2h
      if (savedTab && ['lista_mestre', 'analises', 'plano_5w2h'].includes(savedTab)) {
        return 'registros';
      }
    } catch (_) { }
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    return isMobile ? 'registros' : 'visao_geral';
  });

  // NC/OM em tratamento individual (Página Única da NC/OM) - persistência contínua entre abas e sessões
  const [tratamentoRecordId, setTratamentoRecordId] = useState<string | null>(() => {
    try {
      const savedTratamentoId =
        sessionStorage.getItem('capri_ncac2_tratamento_record_id') ||
        localStorage.getItem('capri_ncac2_tratamento_record_id');
      if (savedTratamentoId) {
        const initial = loadStoredNcAc2Records();
        if (initial.some(r => r.id === savedTratamentoId)) return savedTratamentoId;
      }
    } catch (_) { }
    return null;
  });

  // Sincronizar persistência do registro em tratamento ativo no sessionStorage e localStorage
  useEffect(() => {
    try {
      if (tratamentoRecordId) {
        sessionStorage.setItem('capri_ncac2_tratamento_record_id', tratamentoRecordId);
        localStorage.setItem('capri_ncac2_tratamento_record_id', tratamentoRecordId);
      } else {
        sessionStorage.removeItem('capri_ncac2_tratamento_record_id');
        localStorage.removeItem('capri_ncac2_tratamento_record_id');
      }
    } catch (_) { }
  }, [tratamentoRecordId]);

  // Se o registro em tratamento for excluído ou não existir mais na base, resetar com segurança
  useEffect(() => {
    if (tratamentoRecordId && records.length > 0) {
      const exists = records.some(r => r.id === tratamentoRecordId);
      if (!exists) {
        setTratamentoRecordId(null);
        try {
          sessionStorage.removeItem('capri_ncac2_tratamento_record_id');
          localStorage.removeItem('capri_ncac2_tratamento_record_id');
        } catch (_) { }
      }
    }
  }, [records, tratamentoRecordId]);

  // NC selecionada no contexto: restaurar do sessionStorage se disponível
  const [activeRecordId, setActiveRecordId] = useState<string | null>(() => {
    try {
      const savedId = sessionStorage.getItem('capri_ncac2_active_record_id');
      if (savedId) {
        const initial = loadStoredNcAc2Records();
        if (initial.some(r => r.id === savedId)) return savedId;
      }
    } catch (_) { }
    const initial = loadStoredNcAc2Records();
    return initial[0]?.id || null;
  });

  // Estado centralizado e persistente dos filtros da Lista Mestre / Registros
  const [activeFiltrosLista, setActiveFiltrosLista] = useState<NcAc2FiltrosState>(() => {
    try {
      const saved = sessionStorage.getItem('capri_ncac2_filtros_lista');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (_) { }
    return {
      searchTerm: '',
      statusFilter: 'TODOS',
      origemFilter: 'TODAS',
      deptoFilter: 'TODOS',
      gravidadeFilter: 'TODAS',
      periodoFilter: 'TODOS',
      periodoDataInicio: '',
      periodoDataFim: '',
      planoFilter: null,
      setorEmitenteFilter: 'TODOS',
      setorDestinoFilter: 'TODOS',
      causaFilter: null
    };
  });

  // Gatilho de navegação one-shot vindo da Visão Geral (consumido uma única vez ao abrir a lista)
  const [kpiNavigationIntent, setKpiNavigationIntent] = useState<Partial<NcAc2FiltrosState> | null>(null);

  const handleFiltrosChange = React.useCallback((novosFiltros: NcAc2FiltrosState) => {
    setActiveFiltrosLista(novosFiltros);
    try {
      sessionStorage.setItem('capri_ncac2_filtros_lista', JSON.stringify(novosFiltros));
    } catch (_) { }
  }, []);

  const handleConsumeKpiNavigationIntent = React.useCallback(() => {
    setKpiNavigationIntent(null);
  }, []);


  // Sincronização em tempo real de cadastros oficiais (Setores, Locais, Origens, Disposições, Tipos de Falha)
  useEffect(() => {
    fetchNcAc2CadastrosFromFirestore().then((res) => {
      if (res.locais) setLocais(res.locais);
      if (res.setores) setSetores(res.setores);
      if (res.origens) setOrigens(res.origens);
      if (res.disposicoes) setDisposicoes(res.disposicoes);
      if (res.tiposFalha) setTiposFalha(res.tiposFalha);
    });

    const unsub = subscribeNcAc2Cadastros({
      onLocais: (l) => setLocais(l),
      onSetores: (s) => setSetores(s),
      onOrigens: (o) => setOrigens(o),
      onDisposicoes: (d) => setDisposicoes(d),
      onTiposFalha: (t) => setTiposFalha(t),
    });

    const handleCadastrosUpdated = () => {
      setSetores(loadStoredNcAc2Setores());
      setLocais(loadStoredNcAc2Locais());
      setOrigens(loadStoredNcAc2Origens());
      setDisposicoes(loadStoredNcAc2Disposicoes());
      setTiposFalha(loadStoredNcAc2TiposFalha());
    };
    window.addEventListener('capri_ncac2_cadastros_updated', handleCadastrosUpdated);
    return () => {
      unsub();
      window.removeEventListener('capri_ncac2_cadastros_updated', handleCadastrosUpdated);
    };
  }, []);

  // Deep Link: Abrir ocorrência direta a partir de link compartilhado (?ncId=... ou #/nc_ac2?ncId=...)
  // Executado estritamente uma única vez na inicialização, limpando o hash para evitar reaberturas forçadas
  const deepLinkHandledRef = useRef(false);

  useEffect(() => {
    if (deepLinkHandledRef.current) return;
    if (records.length === 0) return;

    try {
      const hash = window.location.hash || '';
      const search = window.location.search || '';
      let targetId: string | null = null;
      if (search) {
        const sp = new URLSearchParams(search);
        targetId = sp.get('ncId') || sp.get('id') || sp.get('registroId');
      }
      if (!targetId && hash.includes('?')) {
        const queryPart = hash.split('?')[1];
        if (queryPart) {
          const sp = new URLSearchParams(queryPart);
          targetId = sp.get('ncId') || sp.get('id') || sp.get('registroId');
        }
      }

      if (targetId) {
        deepLinkHandledRef.current = true;
        const found = records.find(r => r.id === targetId || r.numRegistro === targetId);
        if (found) {
          setActiveRecordId(found.id);
          setActiveTab('registros');
          setTratamentoRecordId(found.id);
        }
        // Remove ncId, id e registroId da barra de endereço imediatamente
        if (typeof window !== 'undefined') {
          const [pathPart, queryPart = ''] = hash.split('?');
          const sp = new URLSearchParams(queryPart);
          sp.delete('ncId');
          sp.delete('id');
          sp.delete('registroId');
          const newQs = sp.toString();
          const cleanHash = newQs ? `${pathPart}?${newQs}` : pathPart;
          if (cleanHash !== hash) {
            window.history.replaceState(null, '', cleanHash);
          }
        }
      } else {
        deepLinkHandledRef.current = true;
      }
    } catch (_) { }
  }, [records]);

  // Modal de Nova Ocorrência
  const [isNovaOcorrenciaModalOpen, setIsNovaOcorrenciaModalOpen] = useState(false);

  // Modal Relatório Diretoria (PDF 1 Página)
  const [isRelatorioDiretoriaOpen, setIsRelatorioDiretoriaOpen] = useState(false);

  // Modal do Dossiê 8D
  const [isDossieModalOpen, setIsDossieModalOpen] = useState(false);
  const [dossieRecord, setDossieRecord] = useState<NcAc2Record | null>(null);

  // Estado de sincronização e fila com a nuvem
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'saved_cloud' | 'saved_local' | 'error_cloud'>('saved_local');
  const [syncErrorMessage, setSyncErrorMessage] = useState<string | null>(null);
  const [, setPendingSyncCount] = useState<number>(() => getPendingSyncRecordIds().length);

  // Controle do menu popover do botão flutuante unificado (+ Nova Ocorrência / Oportunidade)
  const [isCreateMenuOpen, setIsCreateMenuOpen] = useState(false);
  const [modalTipoInicial, setModalTipoInicial] = useState<NcAc2Type>('NC');
  const [isNovaSugestaoModalOpen, setIsNovaSugestaoModalOpen] = useState(false);
  const createMenuRef = React.useRef<HTMLDivElement>(null);

  // Fechar o menu popover ao clicar fora ou apertar Escape
  useEffect(() => {
    if (!isCreateMenuOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsCreateMenuOpen(false);
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (createMenuRef.current && !createMenuRef.current.contains(e.target as Node)) {
        setIsCreateMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isCreateMenuOpen]);

  // Reconciliação e sincronização inicial com Firestore (sem sobrescrita destrutiva e sem ressuscitar exclusões)
  const carregarDadosCloud = useCallback(async () => {
    setSyncState('syncing');
    setSyncErrorMessage(null);
    try {
      const res = await fetchNcAc2FromFirestoreDetailed();
      if (res.success && res.data) {
        const cloudDocs = res.data;
        const tombstones = new Set(getNcAc2Tombstones());
        const pendingIds = new Set(getPendingSyncRecordIds());

        setRecords(prev => {
          const map = new Map<string, NcAc2Record>();
          // 1. Registros que já estão no Turso (ignorando tombstones de registros excluídos)
          const closedCloudIds = new Set<string>();
          cloudDocs.forEach(r => {
            if (!tombstones.has(r.id)) {
              map.set(r.id, r);
              if (r.status === 'ENCERRADA' || r.workflowStage === 'encerrada') {
                closedCloudIds.add(r.id);
                if (pendingIds.has(r.id)) {
                  removePendingSyncRecordId(r.id);
                }
              }
            }
          });

          // 2. Tratar registros locais de forma explícita
          const orphans: NcAc2Record[] = [];
          prev.forEach(r => {
            // Se foi excluído (tombstone), descartar da cópia local
            if (tombstones.has(r.id)) {
              return;
            }

            // Blindagem: se o Turso já registrou ENCERRADA, nunca sobrescrever com cópia local ABERTA
            if (closedCloudIds.has(r.id)) {
              return;
            }

            // Se tem criação/edição offline pendente de envio, preservar local para publicação
            if (pendingIds.has(r.id)) {
              map.set(r.id, r);
              return;
            }

            // Se o registro não está no Firestore e não tem pendência ativa, é um legado local não publicado
            if (!map.has(r.id)) {
              orphans.push(r);
              return;
            }

            // Se o registro já existe no Turso/nuvem e no local (sem pendência), comparar timestamps e proteger ENCERRADA
            const cloudRec = map.get(r.id)!;
            const isCloudClosed = cloudRec.status === 'ENCERRADA' || cloudRec.workflowStage === 'encerrada';
            if (isCloudClosed) {
              return;
            }
            const cloudTime = new Date(cloudRec.atualizadoEm || cloudRec.criadoEm || 0).getTime();
            const localTime = new Date(r.atualizadoEm || r.criadoEm || 0).getTime();
            const isLocalAuthor = r.updatedBy === currentUserName || r.atualizadoPor === currentUserName;
            if (localTime > cloudTime && isLocalAuthor) {
              // Modificação local recente não enviada
              map.set(r.id, r);
            }
          });

          if (orphans.length > 0) {
            // PRESERVAÇÃO ADMINISTRATIVA DE REGISTROS LEGADOS (ITEM 2):
            // Registros legados encontrados no LocalStorage deste navegador que não estão no Firestore
            // são salvos com segurança em chave de contingência dedicada (talos_ncac2_legacy_archive_v1).
            // Não são apagados do navegador, não são publicados na nuvem sem autorização e o banner
            // de migração é retirado da rotina operacional do usuário.
            try {
              const archiveKey = 'talos_ncac2_legacy_archive_v1';
              const existingArchiveRaw = localStorage.getItem(archiveKey);
              const existingArchive: NcAc2Record[] = existingArchiveRaw ? JSON.parse(existingArchiveRaw) : [];
              const archiveMap = new Map<string, NcAc2Record>();
              existingArchive.forEach(a => archiveMap.set(a.id, a));
              orphans.forEach(o => archiveMap.set(o.id, o));
              localStorage.setItem(archiveKey, JSON.stringify(Array.from(archiveMap.values())));
            } catch (_) { }
          }

          const merged = Array.from(map.values());
          const { repairedRecords, correctionsCount } = repairAndDeduplicateNcAc2Records(merged, currentUserName);
          saveStoredNcAc2Records(repairedRecords);
          if (correctionsCount > 0) {
            refreshLogs();
          }
          // Sincroniza o cursor anual com os registros ativos reais (garante início em 001 se base limpa
          // e devolve sequência se a NC da vez tiver sido excluída)
          reconcileNcAc2SeqCursor(repairedRecords, new Date().getFullYear());
          return repairedRecords;
        });

        // Tentar descarregar fila pendente legítima após reconexão bem-sucedida
        const pendingIdsAtivos = getPendingSyncRecordIds();
        if (pendingIdsAtivos.length > 0) {
          const flushRes = await flushPendingSyncQueue(loadStoredNcAc2Records());
          const remaining = getPendingSyncRecordIds().length;
          setPendingSyncCount(remaining);
          if (remaining === 0) {
            setSyncState('saved_cloud');
          } else {
            setSyncState('error_cloud');
            setSyncErrorMessage(flushRes.errors[0] || `${remaining} registro(s) pendente(s) de envio`);
          }
        } else {
          setPendingSyncCount(0);
          setSyncState('saved_cloud');
        }
      } else {
        setSyncState('error_cloud');
        setSyncErrorMessage(res.error || 'Falha ao consultar Firestore');
      }
    } catch (err: any) {
      setSyncState('error_cloud');
      setSyncErrorMessage(err?.message || 'Erro na conexão remota');
    }
  }, [currentUserName]);

  const isInitialCloudSnapshotRef = useRef(true);
  const lastRemoteSyncAtRef = useRef(0);

  useEffect(() => {
    carregarDadosCloud();
    fetchNcAc2ReunioesFromFirestore().then(res => {
      if (res.success && res.list) setReunioes(res.list);
    }).catch(() => { });

    const unsubRecords = () => { };

    const handleRevalidate = () => {
      const now = Date.now();
      if (now - lastRemoteSyncAtRef.current < 3000) return;
      lastRemoteSyncAtRef.current = now;
      carregarDadosCloud();
    };
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        handleRevalidate();
      }
    };
    window.addEventListener('focus', handleRevalidate);
    window.addEventListener('online', handleRevalidate);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }
    const unsubSync = systemSyncService.subscribe((msg) => {
      if (msg.scope === 'nc_ac2' || msg.scope === 'nc_ac2_cadastros') {
        handleRevalidate();
      }
    });

    return () => {
      unsubRecords();
      unsubSync();
      window.removeEventListener('focus', handleRevalidate);
      window.removeEventListener('online', handleRevalidate);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, [carregarDadosCloud]);

  // Sincronização Automática e 100% Silenciosa em Background (Auto-Retry com Listener Online e Intervalo)
  useEffect(() => {
    let isFlushing = false;

    const runSilentSync = async () => {
      if (isFlushing) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      isFlushing = true;
      try {
        const localRecords = loadStoredNcAc2Records();
        await flushPendingSyncQueue(localRecords);
      } catch (_) { }
      finally {
        isFlushing = false;
      }
    };

    // Retry periódico silencioso a cada 10 segundos em background
    const timer = setInterval(runSilentSync, 10000);

    const handleOnline = () => {
      runSilentSync();
    };

    window.addEventListener('online', handleOnline);

    return () => {
      clearInterval(timer);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  // Recarregar logs quando alterados
  const refreshLogs = () => {
    setLogs(loadStoredNcAc2Logs());
  };

  // Troca de aba com reset de scroll e fechamento de modais
  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId as NcAc2SubTab);
    try {
      sessionStorage.setItem('capri_ncac2_active_tab', tabId);
    } catch (_) { }
    setIsNovaOcorrenciaModalOpen(false);
    // Preserva o scroll caso esteja retornando para a aba de registros com tratamento ativo
    if (tabId !== 'registros' || !tratamentoRecordId) {
      resetModuleScroll();
    }
    refreshLogs();
  };

  // Salvar/Atualizar Registro na base central
  const handleSaveRecord = async (savedRecord: NcAc2Record, isAuthorizedOverride?: boolean) => {
    let finalRecord = savedRecord;

    // 1. Obter registro prévio existente para validação pré-efeitos-colaterais
    const existing = records.find(r => r.id === savedRecord.id);
    const previousStatus = existing?.status;

    // 2. BLOQUEIO DE SEGURANÇA SGQ ANTES DE QUALQUER EFEITO COLATERAL (CRÍTICO - ITEM 1):
    // Impede alterações diretas silenciosas em ocorrências já ENCERRADAS a menos que seja
    // uma retificação auditada (aditivo no histórico) ou reabertura formal autorizada
    const isRecordEncerrado = existing && (
      existing.status === 'ENCERRADA' ||
      existing.workflowStage === 'encerrada' ||
      existing.statusGeral === 'Concluído'
    );

    const hasMasterNcPermission = canReopenOrEditAnyNc(resolvedUser);
    const effectiveOverride = Boolean(isAuthorizedOverride || hasMasterNcPermission);

    if (isRecordEncerrado && !effectiveOverride) {
      const isOnlyAddingRetificacao =
        (savedRecord.retificacoesPosEncerramento?.length || 0) > (existing?.retificacoesPosEncerramento?.length || 0);

      if (!isOnlyAddingRetificacao) {
        console.warn(`[SGQ Proteção F01] Tentativa bloqueada de alteração em NC encerrada: ${savedRecord.numRegistro}`);
        const errorMsg = `Bloqueio de Segurança SGQ: A ocorrência ${savedRecord.numRegistro} está encerrada e protegida contra alterações. Para registrar ajustes, utilize o fluxo formal de Aditivo de Retificação ou Reabertura Formal.`;
        setSyncState('error_cloud');
        setSyncErrorMessage(errorMsg);
        return {
          success: false,
          isRemoteConfirmed: false,
          error: errorMsg
        };
      }
    }

    // 3. BLOQUEIO DE SEGURANÇA SGQ NA TRANSIÇÃO PARA ENCERRADA (CRITÉRIO 1):
    // Impede que qualquer camada grave a NC como ENCERRADA sem atender às regras homologadas
    if (savedRecord.status === 'ENCERRADA' && (!existing || existing.status !== 'ENCERRADA') && !effectiveOverride) {
      const validacao = validarEncerramentoNc(savedRecord);
      if (!validacao.podeEncerrar) {
        console.warn(`[SGQ Proteção] Tentativa bloqueada de encerramento sem atendimento integral aos critérios: ${savedRecord.numRegistro}`);
        const errorMsg = `Bloqueio de Segurança SGQ — Encerramento Rejeitado para ${savedRecord.numRegistro}: ${validacao.bloqueios.join('; ')}. Próxima ação requerida: ${validacao.proximaAcao}`;
        setSyncState('error_cloud');
        setSyncErrorMessage(errorMsg);
        return {
          success: false,
          isRemoteConfirmed: false,
          error: errorMsg
        };
      }
    }

    // Garante marcação de autoria local para proteger edições em andamento contra sync em segundo plano
    finalRecord = {
      ...finalRecord,
      updatedBy: finalRecord.updatedBy || finalRecord.atualizadoPor || currentUserName
    };

    // Preservação estrita da data de abertura e SLA em alterações administrativas de autoria ("Aberto por")
    if (existing && (savedRecord.opened_by_user_id !== existing.opened_by_user_id || savedRecord.opened_by_name !== existing.opened_by_name)) {
      finalRecord = {
        ...finalRecord,
        opened_at: existing.opened_at,
        criadoEm: existing.criadoEm,
        dataAbertura: existing.dataAbertura,
        prazoEtapaAtual: existing.prazoEtapaAtual
      };
      if (isRecordEncerrado) {
        finalRecord.status = existing.status;
        finalRecord.workflowStage = existing.workflowStage;
        finalRecord.statusGeral = existing.statusGeral;
        finalRecord.closed_at = existing.closed_at;
        finalRecord.closed_by_name = existing.closed_by_name;
        finalRecord.closed_by_user_id = existing.closed_by_user_id;
      }
    }

    // 4. Se a validação passou, persiste localmente
    setRecords(prev => {
      let updated: NcAc2Record[];
      if (existing) {
        updated = prev.map(r => (r.id === savedRecord.id ? finalRecord : r));
      } else {
        // Validação estrita de unicidade atômica para novos registros (Item 1)
        const outros = prev.filter(r => r.id !== savedRecord.id);
        const { numRegistro, wasCollided } = validateAndEnsureUniqueNcAc2NumRegistro(savedRecord.numRegistro, outros, savedRecord.tipo);
        if (wasCollided) {
          finalRecord = {
            ...savedRecord,
            numRegistro
          };
          addNcAc2Log(
            'Ajuste Automático de Numeração',
            `Número colidido corrigido para identificador único: ${numRegistro}`,
            `O identificador "${savedRecord.numRegistro}" já existia na base. Foi gerado o próximo consecutivo único: "${numRegistro}".`,
            currentUserName,
            finalRecord.id
          );
        }
        updated = [finalRecord, ...prev];
      }
      saveStoredNcAc2Records(updated);
      return updated;
    });

    setActiveRecordId(finalRecord.id);
    try {
      sessionStorage.setItem('capri_ncac2_active_record_id', finalRecord.id);
    } catch (_) { }

    // 5. Persistência Remota real com feedback e tratamento de erros
    setSyncState('syncing');
    setSyncErrorMessage(null);
    let isRemoteConfirmed = false;
    let syncError: string | undefined;

    try {
      const syncRes = await syncNcAc2ToFirestore(finalRecord, previousStatus, effectiveOverride);
      setPendingSyncCount(getPendingSyncRecordIds().length);
      if (syncRes.success) {
        setSyncState('saved_cloud');
        isRemoteConfirmed = true;
        if (finalRecord.status === 'ENCERRADA' || finalRecord.workflowStage === 'encerrada') {
          notificationService.emit('success', {
            message: 'NC encerrada e sincronizada com o servidor!',
            title: 'Encerramento Confirmado',
            eventId: `nc-closed:${finalRecord.id}`
          });
          void carregarDadosCloud();
        }
      } else {
        setSyncState('error_cloud');
        setSyncErrorMessage(syncRes.error || 'Erro ao sincronizar com nuvem');
        syncError = syncRes.error;
      }
    } catch (e: any) {
      setSyncState('error_cloud');
      setSyncErrorMessage(e?.message || 'Falha de rede na sincronização');
      syncError = e?.message;
    }

    refreshLogs();
    return { success: !syncError, isRemoteConfirmed, error: syncError };
  };

  // Excluir Registro definitivamente com sincronização remota e recálculo seguro do cursor da ponta
  const handleDeleteRecord = async (id: string) => {
    const currentYear = new Date().getFullYear();
    const targetRecord = records.find(r => r.id === id);
    const normTipo: 'NC' | 'OM' = (targetRecord?.tipo === 'OM' || targetRecord?.numRegistro?.startsWith('OM')) ? 'OM' : 'NC';
    let remainingAfterDelete: NcAc2Record[] = [];

    setRecords(prev => {
      const updated = prev.filter(r => r.id !== id);
      remainingAfterDelete = updated;
      saveStoredNcAc2Records(updated);

      const remainingMax = getMaxActiveNcAc2Seq(updated, currentYear, normTipo);
      setStoredNcAc2SeqCursor(currentYear, remainingMax, normTipo);

      if (activeRecordId === id) {
        const nextId = updated[0]?.id || null;
        setActiveRecordId(nextId);
        try {
          if (nextId) sessionStorage.setItem('capri_ncac2_active_record_id', nextId);
          else sessionStorage.removeItem('capri_ncac2_active_record_id');
        } catch (_) { }
      }

      if (tratamentoRecordId === id) {
        setTratamentoRecordId(null);
        try {
          sessionStorage.removeItem('capri_ncac2_tratamento_record_id');
          sessionStorage.removeItem('capri_ncac2_tratamento_etapa');
          sessionStorage.removeItem(`capri_ncac2_etapa_${id}`);
          sessionStorage.removeItem(`capri_ncac2_accordion_${id}`);
          sessionStorage.removeItem(`capri_ncac2_scroll_${id}`);
        } catch (_) { }
      }
      return updated;
    });

    // Dispara exclusão remota silenciosa em segundo plano e recalcula o cursor oficial no Turso
    deleteNcAc2FromFirestore(id).then(delRes => {
      if (delRes.success) {
        void recalculateNcAc2SeqCursor(remainingAfterDelete, currentYear, normTipo, true);
        systemSyncService.publishSystemUpdate('CONFIG', 'nc_ac2', { deletedId: id }).catch(() => { });
      }
    }).catch(() => { });

    refreshLogs();
  };

  // Selecionar NC e navegar para aba alvo
  const handleSelectRecord = (recordId: string, targetTab?: NcAc2SubTab) => {
    setActiveRecordId(recordId);
    setTratamentoRecordId(recordId);
    try {
      sessionStorage.setItem('capri_ncac2_active_record_id', recordId);
    } catch (_) { }
    if (targetTab) {
      const finalTab = (targetTab as string) === 'lista_mestre' || (targetTab as string) === 'analises' || (targetTab as string) === 'plano_5w2h' ? 'registros' : targetTab;
      setActiveTab(finalTab);
      try {
        sessionStorage.setItem('capri_ncac2_active_tab', finalTab);
      } catch (_) { }
      resetModuleScroll();
    }
  };

  // Filtro disparado por clique nos KPIs da Visão Geral (base unificada oficial)
  const handleFilterNavigateFromKpi = (
    filterKey: string,
    filterValue: string
  ) => {
    setTratamentoRecordId(null);
    try {
      sessionStorage.removeItem('capri_ncac2_tratamento_record_id');
    } catch (_) { }

    const newIntent: Partial<NcAc2FiltrosState> = {
      searchTerm: '',
      statusFilter: 'TODOS',
      tipoFilter: 'TODOS',
      origemFilter: 'TODAS',
      deptoFilter: 'TODOS',
      setorEmitenteFilter: 'TODOS',
      setorDestinoFilter: 'TODOS',
      gravidadeFilter: 'TODAS',
      periodoFilter: 'TODOS',
      periodoDataInicio: '',
      periodoDataFim: '',
      slaFilter: 'TODOS',
      planoFilter: null
    };

    if (filterKey === 'tipo') {
      newIntent.tipoFilter = filterValue as 'NC' | 'OM';
    } else if (filterKey === 'status') {
      newIntent.statusFilter = filterValue;
    } else if (filterKey === 'departamento') {
      newIntent.deptoFilter = filterValue;
      newIntent.setorDestinoFilter = filterValue;
    } else if (filterKey === 'origem') {
      newIntent.origemFilter = filterValue;
    } else if (filterKey === 'gravidade') {
      newIntent.gravidadeFilter = filterValue;
    } else if (filterKey === 'causa_raiz') {
      newIntent.causaFilter = filterValue;
      newIntent.searchTerm = '';
    } else if (filterKey === 'planoStatus') {
      newIntent.planoFilter = 'em_andamento';
    } else if (filterKey === 'planoAtrasado') {
      newIntent.planoFilter = 'atrasadas';
    } else if (filterKey === 'planoProximo') {
      newIntent.planoFilter = 'proximos';
    }

    setKpiNavigationIntent(newIntent);
    setActiveFiltrosLista(newIntent as NcAc2FiltrosState);
    try {
      sessionStorage.setItem('capri_ncac2_filtros_lista', JSON.stringify(newIntent));
    } catch (_) { }

    setActiveTab('registros');
    resetModuleScroll();
  };

  // Handlers de Sugestões
  const handleAddSugestao = (nova: Omit<NcAc2Sugestao, 'id'>) => {
    const item: NcAc2Sugestao = {
      ...nova,
      id: `sug-nc2-${Date.now()}`
    };
    const updated = [item, ...sugestoes];
    setSugestoes(updated);
    saveStoredNcAc2Sugestoes(updated);
    refreshLogs();
  };

  const handleUpdateSugestao = (id: string, updates: Partial<NcAc2Sugestao>) => {
    const updated = sugestoes.map(s => s.id === id ? { ...s, ...updates } : s);
    setSugestoes(updated);
    saveStoredNcAc2Sugestoes(updated);
    refreshLogs();
  };

  const handleDeleteSugestao = (id: string) => {
    const updated = sugestoes.filter(s => s.id !== id);
    setSugestoes(updated);
    saveStoredNcAc2Sugestoes(updated);
    refreshLogs();
  };

  // Handlers de Cadastros de Setores
  const handleSaveSetores = (novosSetores: NcAc2Setor[]) => {
    setSetores(novosSetores);
    saveStoredNcAc2Setores(novosSetores);
    refreshLogs();
  };

  // Handlers de Cadastros de Locais
  const handleSaveLocais = (novosLocais: NcAc2Local[]) => {
    setLocais(novosLocais);
    saveStoredNcAc2Locais(novosLocais);
    refreshLogs();
  };


  // Handlers de Cadastros de Origens
  const handleSaveOrigens = (novasOrigens: NcAc2OrigemItem[]) => {
    setOrigens(novasOrigens);
    saveStoredNcAc2Origens(novasOrigens);
    refreshLogs();
  };

  // Handlers de Cadastros de Disposições
  const handleSaveDisposicoes = (novasDisposicoes: NcAc2DisposicaoItem[]) => {
    setDisposicoes(novasDisposicoes);
    saveStoredNcAc2Disposicoes(novasDisposicoes);
    refreshLogs();
  };

  // Handlers de Cadastros de Tipos de Falha
  const handleSaveTiposFalha = (novosTiposFalha: NcAc2TipoFalhaItem[]) => {
    setTiposFalha(novosTiposFalha);
    saveStoredNcAc2TiposFalha(novosTiposFalha);
    refreshLogs();
  };

  // Handler de Limpeza de Logs (Protegido por senha)
  const handleClearLogs = () => {
    clearStoredNcAc2Logs();
    setLogs([]);
  };

  // Contagem de ocorrências em aberto (NC e OM) para exibição do indicador na aba Registros
  const totalEmAberto = useMemo(() => {
    return records.filter(r => r.status !== 'ENCERRADA' && r.status !== 'CANCELADA' && r.workflowStage !== 'encerrada').length;
  }, [records]);

  // Definição das 6 Abas Oficiais na ordem homologada (Item 38 dos Requisitos)
  const tabs: TabItem[] = [
    {
      id: 'visao_geral',
      label: 'Visão Geral',
      icon: LayoutDashboard
    },
    {
      id: 'registros',
      label: 'Registros',
      icon: FileSpreadsheet,
      badge: totalEmAberto > 0 ? totalEmAberto : undefined
    },
    {
      id: 'reunioes',
      label: 'Reuniões',
      icon: Calendar
    },
    {
      id: 'cadastros',
      label: 'Cadastro',
      icon: Building2
    },
    {
      id: 'sugestoes',
      label: 'Sugestões',
      icon: Lightbulb
    },
    {
      id: 'log',
      label: 'Log',
      icon: FileText
    }
  ];

  return (
    <div className="relative min-h-screen bg-slate-100 dark:bg-slate-950">
      <ModuleContainer className="relative z-10">
        {/* Banner Temático Oficial */}
        <ModuleBanner
          title="NC/AC E OM"
          subtitle="Não Conformidade e Oportunidades de Melhoria: Registro, análise, planejamento, execução, verificação de eficácia e encerramento."
          themeColor="emerald"
          icon={<ClipboardCheck className="w-8 h-8 text-white" />}
          backgroundImage="/nc_ac_bg.jpg?v=1"
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsRelatorioDiretoriaOpen(true)}
                className="h-9 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer backdrop-blur-sm"
              >
                <FileText className="w-4 h-4" />
                <span>Relatório Diretoria (PDF 1 Página)</span>
              </button>
              {/* Popover de Notificações Específicas */}
              <NcAc2NotificacoesPopover
                records={records}
                sugestoes={sugestoes}
                onNavigateToTab={(tab, recId) => {
                  const finalTab = (tab as string) === 'lista_mestre' || (tab as string) === 'analises' || (tab as string) === 'plano_5w2h' ? 'registros' : tab;
                  setActiveTab(finalTab as NcAc2SubTab);
                  if (recId) {
                    setActiveRecordId(recId);
                    const found = records.find(r => r.id === recId);
                    if (found) setTratamentoRecordId(found.id);
                  }
                  resetModuleScroll();
                }}
              />
            </div>
          }
        />

        {/* Faixa de Alerta de Pendências por SLA Útil */}
        {(() => {
          const ncPendencySummary = summarizeNcPendencies(records);
          if (ncPendencySummary.total === 0) return null;
          return (
            <div className={`mb-4 rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs ${
              ncPendencySummary.worstColor === 'red'
                ? 'bg-red-50/90 dark:bg-red-950/35 border-red-300 dark:border-red-800/70 text-red-900 dark:text-red-100'
                : ncPendencySummary.worstColor === 'orange'
                  ? 'bg-orange-50/90 dark:bg-orange-950/35 border-orange-300 dark:border-orange-800/70 text-orange-900 dark:text-orange-100'
                  : 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800/60 text-amber-900 dark:text-amber-100'
            }`}>
              <div className="flex flex-wrap items-center gap-2.5">
                <NcStatusGiroflex forceColor={ncPendencySummary.worstColor || 'emerald'} compact />
                <span className="font-bold">
                  {ncPendencySummary.total} ocorrência(s) em aberto
                </span>
                {ncPendencySummary.vencidas > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-500/20 text-red-800 dark:text-red-200 border border-red-500/40">
                    {ncPendencySummary.vencidas} com SLA ou prazo vencido
                  </span>
                )}
                {ncPendencySummary.proximas > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-orange-500/20 text-orange-800 dark:text-orange-200 border border-orange-500/40">
                    {ncPendencySummary.proximas} próxima(s) do SLA
                  </span>
                )}
                {ncPendencySummary.emAndamento > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/40">
                    {ncPendencySummary.emAndamento} em andamento
                  </span>
                )}
                {ncPendencySummary.abertas > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-500/40">
                    {ncPendencySummary.abertas} no prazo
                  </span>
                )}
              </div>
              {ncPendencySummary.vencidas > 0 && (
                <button
                  type="button"
                  onClick={() => handleFilterNavigateFromKpi('planoAtrasado', 'true')}
                  className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold transition cursor-pointer shrink-0"
                >
                  Filtrar Atrasadas
                </button>
              )}
            </div>
          );
        })()}

        {/* Navegação Entre as 5 Abas Oficiais */}
        <ModuleTabNav
          tabs={tabs}
          activeTab={activeTab === 'lista_mestre' as any ? 'registros' : activeTab}
          onChange={(tabId) => {
            // Preserva o estado da ocorrência em tratamento ao alternar entre as abas do sistema
            handleTabChange(tabId);
          }}
          themeColor="emerald"
        />

        {/* Conteúdo Dinâmico Conforme a Aba Selecionada */}
        <div className="mt-6">
          {activeTab === 'visao_geral' && (
            <NcAc2VisaoGeralTab
              records={records}
              onOpenNewModal={() => setIsNovaOcorrenciaModalOpen(true)}
              onFilterNavigate={handleFilterNavigateFromKpi}
              onSelectRecord={(recId) => {
                setActiveRecordId(recId);
                const found = records.find(r => r.id === recId);
                if (found) {
                  setTratamentoRecordId(found.id);
                  setActiveTab('registros');
                }
              }}
              onSaveRecord={handleSaveRecord}
              currentUser={currentUser}
            />
          )}

          {(activeTab === 'registros' || (activeTab as string) === 'lista_mestre') && (
            <>
              {/* Se o usuário clicou em uma NC específica, exibe a Página Única de Tratamento */}
              {tratamentoRecordId ? (
                (() => {
                  const recEmTratamento = records.find(r => r.id === tratamentoRecordId) || records[0];
                  if (!recEmTratamento) return null;
                  return (
                    <NcAc2TratamentoView
                      key={recEmTratamento.id}
                      record={recEmTratamento}
                      records={records}
                      setores={setores}
                      locais={locais}
                      origens={origens}
                      disposicoes={disposicoes}
                      tiposFalha={tiposFalha}
                      onBack={() => {
                        setTratamentoRecordId(null);
                        try {
                          sessionStorage.removeItem('capri_ncac2_tratamento_record_id');
                          sessionStorage.removeItem('capri_ncac2_tratamento_etapa');
                          sessionStorage.removeItem(`capri_ncac2_etapa_${recEmTratamento.id}`);
                          sessionStorage.removeItem(`capri_ncac2_accordion_${recEmTratamento.id}`);
                          sessionStorage.removeItem(`capri_ncac2_scroll_${recEmTratamento.id}`);
                        } catch (_) { }
                        resetModuleScroll();
                      }}
                      onSaveRecord={handleSaveRecord}
                      onOpenDossieModal={(rec) => {
                        setDossieRecord(rec);
                        setIsDossieModalOpen(true);
                      }}
                      reunioes={reunioes}
                      onNavigateToReunioes={(recId) => {
                        setActiveRecordId(recId);
                        setActiveTab('reunioes');
                        resetModuleScroll();
                      }}
                      currentUser={currentUser}
                    />
                  );
                })()
              ) : (
                /* Caso contrário, exibe a base central de Registros (Tabela | Cards | Kanban) */
                <NcAc2ListaMestreTab
                  records={records}
                  activeRecordId={activeRecordId}
                  syncState={syncState}
                  syncErrorMessage={syncErrorMessage}
                  onRetrySync={carregarDadosCloud}
                  onSelectRecord={(id) => {
                    handleSelectRecord(id);
                    const rec = records.find(r => r.id === id);
                    if (rec) setTratamentoRecordId(rec.id);
                  }}
                  onOpenTratamento={(rec) => {
                    setActiveRecordId(rec.id);
                    setTratamentoRecordId(rec.id);
                  }}
                  onSaveRecord={handleSaveRecord}
                  onDeleteRecord={handleDeleteRecord}
                  onOpenNewModal={() => setIsNovaOcorrenciaModalOpen(true)}
                  onNavigateTab={(tab) => {
                    const finalTab = (tab as string) === 'lista_mestre' || (tab as string) === 'analises' || (tab as string) === 'plano_5w2h' ? 'registros' : tab;
                    setActiveTab(finalTab);
                    resetModuleScroll();
                  }}
                  onOpenDossieModal={(rec) => {
                    setDossieRecord(rec);
                    setIsDossieModalOpen(true);
                  }}
                  filtrosAtivos={activeFiltrosLista}
                  onFiltrosChange={handleFiltrosChange}
                  kpiNavigationIntent={kpiNavigationIntent}
                  onConsumeKpiNavigationIntent={handleConsumeKpiNavigationIntent}
                  initialFilterStatus={activeFiltrosLista.statusFilter}
                  initialFilterOrigem={activeFiltrosLista.origemFilter}
                  initialFilterDepto={activeFiltrosLista.deptoFilter}
                  currentUser={currentUser}
                />
              )}
            </>
          )}

          {activeTab === 'reunioes' && (
            <NcAc2ReunioesTab
              records={records}
              currentUser={currentUser}
              initialSelectedRecordId={activeRecordId}
              onOpenTratamento={(rec) => {
                setActiveRecordId(rec.id);
                setTratamentoRecordId(rec.id);
                setActiveTab('registros');
                resetModuleScroll();
              }}
            />
          )}

          {activeTab === 'sugestoes' && (
            <NcAc2SugestoesTab
              sugestoes={sugestoes}
              onAddSugestao={handleAddSugestao}
              onUpdateSugestao={handleUpdateSugestao}
              onDeleteSugestao={handleDeleteSugestao}
              isNovaModalExternalOpen={isNovaSugestaoModalOpen}
              onSetIsNovaModalExternalOpen={setIsNovaSugestaoModalOpen}
              currentUser={currentUser}
            />
          )}

          {(activeTab === 'cadastros' || (activeTab as string) === 'cadastro') && (
            <NcAc2CadastrosTab
              setores={setores}
              locais={locais}
              onSaveLocais={handleSaveLocais}
              origens={origens}
              onSaveOrigens={handleSaveOrigens}
              disposicoes={disposicoes}
              onSaveDisposicoes={handleSaveDisposicoes}
              tiposFalha={tiposFalha}
              onSaveTiposFalha={handleSaveTiposFalha}
              records={records}
              onSaveSetores={handleSaveSetores}
              currentUser={currentUser}
            />
          )}

          {activeTab === 'log' && (
            <NcAc2LogTab
              logs={logs}
              onClearLogs={handleClearLogs}
            />
          )}
        </div>

        {/* Modal Relatório Executivo Diretoria (PDF 1 Página) */}
        <NcAc2RelatorioDiretoriaModal
          isOpen={isRelatorioDiretoriaOpen}
          onClose={() => setIsRelatorioDiretoriaOpen(false)}
          records={records}
        />

        {/* Modal de Abertura de Nova Ocorrência */}
        <NcAc2NovaOcorrenciaModal
          isOpen={isNovaOcorrenciaModalOpen}
          onClose={() => setIsNovaOcorrenciaModalOpen(false)}
          initialTipo={modalTipoInicial}
          setores={setores}
          locais={locais}
          origens={origens}
          disposicoes={disposicoes}
          tiposFalha={tiposFalha}
          records={records}
          currentUser={currentUser}
          onSave={async (novaNC) => {
            const res = await handleSaveRecord(novaNC);
            addNcAc2Log(
              'Abertura de NC',
              `Ocorrência ${novaNC.numRegistro} registrada com sucesso`,
              `Título: "${novaNC.titulo}". Setor: ${novaNC.departamento}. Gravidade: ${novaNC.gravidade}.`,
              currentUserName,
              novaNC.id
            );
            return res;
          }}
          onNavigateAfterSave={(tab, recordId) => {
            // Garantir que a nova ocorrência não seja ocultada por filtros anteriores
            const newRec = records.find(r => r.id === recordId);
            const isTest = newRec ? isNcAc2TestRecord(newRec) : false;

            const isLocalOrQa =
              typeof window !== 'undefined' &&
              (window.location.hostname === 'localhost' ||
                window.location.hostname === '127.0.0.1' ||
                window.location.hash.includes('qaTest=1'));

            const resetFiltros: NcAc2FiltrosState = {
              searchTerm: '',
              statusFilter: 'TODOS',
              origemFilter: 'TODAS',
              deptoFilter: 'TODOS',
              gravidadeFilter: 'TODAS',
              periodoFilter: 'TODOS',
              periodoDataInicio: '',
              periodoDataFim: '',
              tipoDadoFilter: (activeFiltrosLista.tipoDadoFilter === 'OPERACIONAIS' && isTest && isLocalOrQa) ? 'TESTES' : activeFiltrosLista.tipoDadoFilter,
              planoFilter: null
            };
            setActiveFiltrosLista(resetFiltros);
            try {
              sessionStorage.setItem('capri_ncac2_filtros_lista', JSON.stringify(resetFiltros));
            } catch (_) { }

            setActiveRecordId(recordId);
            if ((tab as string) === 'lista_mestre' || (tab as string) === 'registros') {
              setTratamentoRecordId(null);
              setActiveTab('registros');
            } else {
              handleSelectRecord(recordId, 'registros');
            }
          }}
        />

        {/* Modal do Dossiê Completo 8D para Visualização e Impressão */}
        <NcAc2DossieModal
          isOpen={isDossieModalOpen}
          onClose={() => {
            setIsDossieModalOpen(false);
            setDossieRecord(null);
          }}
          record={dossieRecord}
          onNavigateTab={(tab) => {
            setActiveTab(tab);
            setIsDossieModalOpen(false);
            resetModuleScroll();
          }}
        />

        {/* =================================================================== */}
        {/* BOTÃO FLUTUANTE DE CRIAÇÃO UNIFICADO (VISÃO GERAL E REGISTROS)     */}
        {/* Mobile: Pill "+ NOVO REGISTRO" e Bottom Sheet                      */}
        {/* Desktop: Botão circular com Popover                                 */}
        {/* =================================================================== */}
        {(activeTab === 'visao_geral' || activeTab === 'registros') && !tratamentoRecordId && (
          <div
            ref={createMenuRef}
            className="fixed bottom-24 sm:bottom-8 right-5 sm:right-7 z-50 flex flex-col items-end gap-2 print:hidden"
          >
            {/* Popover Desktop de Seleção de Tipo */}
            {isCreateMenuOpen && (
              <div
                role="menu"
                aria-orientation="vertical"
                className="hidden sm:block w-72 sm:w-80 p-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-1.5 animate-fadeIn mb-1 backdrop-blur-md"
              >
                <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Iniciar Novo Registro
                  </span>
                </div>

                {/* Opção 1: Não Conformidade */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setModalTipoInicial('NC');
                    setIsCreateMenuOpen(false);
                    setIsNovaOcorrenciaModalOpen(true);
                  }}
                  className="w-full p-3 rounded-xl border border-transparent hover:border-amber-500/30 hover:bg-amber-500/10 text-left transition flex items-start gap-3 cursor-pointer group focus:outline-hidden focus:ring-2 focus:ring-amber-500/50"
                >
                  <div className="p-2 rounded-xl bg-gradient-to-br from-amber-600 to-orange-600 text-white shadow-md shadow-amber-600/20 shrink-0">
                    <ShieldAlert className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <strong className="block text-xs font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                      Não Conformidade
                    </strong>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5 leading-tight">
                      O que você encontrou de errado?
                    </span>
                  </div>
                </button>

                {/* Opção 2: Oportunidade de Melhoria */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setModalTipoInicial('OM');
                    setIsCreateMenuOpen(false);
                    setIsNovaOcorrenciaModalOpen(true);
                  }}
                  className="w-full p-3 rounded-xl border border-transparent hover:border-emerald-500/30 hover:bg-emerald-500/10 text-left transition flex items-start gap-3 cursor-pointer group focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50"
                >
                  <div className="p-2 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/20 shrink-0">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <strong className="block text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                      Oportunidade de Melhoria
                    </strong>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5 leading-tight">
                      O que pode ser melhorado?
                    </span>
                  </div>
                </button>
              </div>
            )}

            {/* Bottom Sheet Mobile para Iniciar Registro */}
            {isCreateMenuOpen && (
              <>
                <div
                  className="sm:hidden fixed inset-0 z-[60] bg-slate-950/70 backdrop-blur-xs animate-fadeIn"
                  onClick={() => setIsCreateMenuOpen(false)}
                />
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Selecionar tipo de registro"
                  className="sm:hidden fixed inset-x-0 bottom-0 z-[70] bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl shadow-2xl p-5 space-y-4 animate-slideUp max-h-[85vh] overflow-y-auto"
                >
                  <div className="w-12 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />

                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                        Novo Registro
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Selecione a modalidade do registro
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsCreateMenuOpen(false)}
                      className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      aria-label="Fechar"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setModalTipoInicial('NC');
                        setIsCreateMenuOpen(false);
                        setIsNovaOcorrenciaModalOpen(true);
                      }}
                      className="w-full p-4 rounded-2xl border-2 border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/15 text-left transition flex items-center gap-3.5 cursor-pointer active:scale-98"
                    >
                      <div className="p-3 rounded-2xl bg-gradient-to-br from-amber-600 to-orange-600 text-white shadow-lg shadow-amber-600/30 shrink-0">
                        <ShieldAlert className="w-6 h-6" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <strong className="block text-sm font-black text-slate-900 dark:text-white">
                          NÃO CONFORMIDADE
                        </strong>
                        <span className="text-xs text-slate-600 dark:text-slate-300 block mt-0.5 font-medium">
                          O que você encontrou de errado?
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setModalTipoInicial('OM');
                        setIsCreateMenuOpen(false);
                        setIsNovaOcorrenciaModalOpen(true);
                      }}
                      className="w-full p-4 rounded-2xl border-2 border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/15 text-left transition flex items-center gap-3.5 cursor-pointer active:scale-98"
                    >
                      <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-600/30 shrink-0">
                        <TrendingUp className="w-6 h-6" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <strong className="block text-sm font-black text-slate-900 dark:text-white">
                          OPORTUNIDADE DE MELHORIA
                        </strong>
                        <span className="text-xs text-slate-600 dark:text-slate-300 block mt-0.5 font-medium">
                          O que pode ser melhorado?
                        </span>
                      </div>
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* Mobile: Botão em formato Pill "+ NOVO REGISTRO" com alto contraste e área de toque */}
            <button
              type="button"
              onClick={() => setIsCreateMenuOpen(prev => !prev)}
              aria-haspopup="dialog"
              aria-expanded={isCreateMenuOpen}
              aria-label="Novo registro"
              title="Novo Registro"
              className="sm:hidden px-4 py-3 min-h-[48px] rounded-full flex items-center gap-2 shadow-2xl transition-all duration-300 active:scale-95 cursor-pointer text-white ring-4 bg-emerald-600 hover:bg-emerald-500 ring-emerald-500/30 shadow-emerald-600/40 text-xs font-black tracking-wider uppercase z-50 focus:outline-hidden"
            >
              <Plus size={18} className="stroke-[3]" />
              <span>+ NOVO REGISTRO</span>
            </button>

            {/* Desktop: Botão Flutuante Verde Circular de Ação */}
            <button
              type="button"
              onClick={() => setIsCreateMenuOpen(prev => !prev)}
              aria-haspopup="true"
              aria-expanded={isCreateMenuOpen}
              aria-label="Nova ocorrência ou melhoria"
              title="Nova Ocorrência ou Oportunidade de Melhoria"
              className={`hidden sm:flex w-14 h-14 rounded-full items-center justify-center shadow-2xl transition-all duration-300 active:scale-90 cursor-pointer text-white ring-4 hover:scale-105 z-50 ${isCreateMenuOpen
                ? 'bg-emerald-700 ring-emerald-500/40 rotate-45 shadow-emerald-600/50'
                : 'bg-emerald-600 hover:bg-emerald-500 ring-emerald-500/20 shadow-emerald-500/30'
                } focus:outline-hidden focus:ring-4 focus:ring-emerald-500/50`}
            >
              <Plus size={30} className="stroke-[2.5] transition-transform duration-300" />
            </button>
          </div>
        )}

        {/* Botão Flutuante Contextual Azul de Nova Sugestão (Item 11) */}
        {activeTab === 'sugestoes' && !tratamentoRecordId && (
          <div className="fixed bottom-24 sm:bottom-8 right-5 sm:right-7 z-50 print:hidden">
            <button
              type="button"
              onClick={() => setIsNovaSugestaoModalOpen(true)}
              aria-label="Nova sugestão de melhoria"
              title="Nova Sugestão"
              className="w-14 h-14 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 active:scale-90 cursor-pointer text-white ring-4 ring-blue-500/20 bg-blue-600 hover:bg-blue-500 hover:scale-105 z-50 shadow-blue-500/30 focus:outline-hidden focus:ring-4 focus:ring-blue-500/50"
            >
              <Plus size={30} className="stroke-[2.5]" />
            </button>
          </div>
        )}
      </ModuleContainer>
    </div>
  );
};

export default NcAc2ModuleView;

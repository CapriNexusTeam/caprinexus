// src/components/nc_ac2/NcAc2ModuleView.tsx
// Módulo Oficial Reestruturado: NCAC 2 Integrada (Gestão Completa de Não Conformidades)

import React, { useState, useEffect } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import ModuleTabNav, { TabItem, resetModuleScroll } from '../ModuleTabNav';
import { 
  NcAc2Record, 
  NcAc2SubTab, 
  NcAc2Sugestao,
  NcAc2Setor,
  NcAc2FiltrosState
} from '../../types/ncAc2Types';
import { 
  loadStoredNcAc2Records, 
  saveStoredNcAc2Records, 
  fetchNcAc2FromFirestore, 
  fetchNcAc2FromFirestoreDetailed,
  syncNcAc2ToFirestore, 
  deleteNcAc2FromFirestore,
  getPendingSyncRecordIds,
  addPendingSyncRecordId,
  flushPendingSyncQueue,
  getNcAc2Tombstones,
  addNcAc2Tombstone,
  isNcAc2Tombstone,
  isNcAc2TestRecord,
  loadStoredNcAc2Sugestoes,
  saveStoredNcAc2Sugestoes,
  loadStoredNcAc2Logs,
  clearStoredNcAc2Logs,
  addNcAc2Log,
  loadStoredNcAc2Setores,
  saveStoredNcAc2Setores,
  validateAndEnsureUniqueNcAc2NumRegistro,
  repairAndDeduplicateNcAc2Records,
  validarEncerramentoNc
} from '../../services/ncAc2Data';

// 5 Abas Oficiais Reestruturadas
import { NcAc2VisaoGeralTab } from './tabs/NcAc2VisaoGeralTab';
import { NcAc2ListaMestreTab } from './tabs/NcAc2ListaMestreTab';
import { NcAc2TratamentoView } from './tabs/NcAc2TratamentoView';
import { NcAc2SugestoesTab } from './tabs/NcAc2SugestoesTab';
import { NcAc2CadastrosTab } from './tabs/NcAc2CadastrosTab';
import { NcAc2LogTab } from './tabs/NcAc2LogTab';

// Componentes Auxiliares
import { NcAc2NovaOcorrenciaModal } from './components/NcAc2NovaOcorrenciaModal';
import { NcAc2PrepararInicioOperacionalModal } from './components/NcAc2PrepararInicioOperacionalModal';
import { isWilianUser } from '../../context/UIContext';
import { NcAc2NotificacoesPopover } from './components/NcAc2NotificacoesPopover';
import { NcAc2ActiveContextBar } from './components/NcAc2ActiveContextBar';
import { NcAc2DossieModal } from './components/NcAc2DossieModal';

import { 
  LayoutDashboard, 
  FileSpreadsheet, 
  Lightbulb, 
  FileText, 
  ShieldCheck, 
  Building2,
  Cloud,
  CloudOff,
  RotateCw,
  CheckCircle2,
  AlertTriangle,
  Trash2
} from 'lucide-react';

interface NcAc2ModuleViewProps {
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
}

export const NcAc2ModuleView: React.FC<NcAc2ModuleViewProps> = ({ currentUser }) => {
  const currentUserName = currentUser?.name || currentUser?.email?.split('@')[0] || 'Gestor da Qualidade';

  // Base central única de registros da NCAC 2 (Zero mock, dados 100% reais)
  const [records, setRecords] = useState<NcAc2Record[]>(() => loadStoredNcAc2Records());
  const [sugestoes, setSugestoes] = useState<NcAc2Sugestao[]>(() => loadStoredNcAc2Sugestoes());
  const [logs, setLogs] = useState(() => loadStoredNcAc2Logs());
  const [setores, setSetores] = useState<NcAc2Setor[]>(() => loadStoredNcAc2Setores());

  // Aba ativa: visao_geral | registros | sugestoes | cadastros | log
  const [activeTab, setActiveTab] = useState<NcAc2SubTab>(() => {
    try {
      const savedTab = sessionStorage.getItem('capri_ncac2_active_tab');
      if (savedTab && ['visao_geral', 'registros', 'sugestoes', 'cadastros', 'log'].includes(savedTab)) {
        return savedTab as NcAc2SubTab;
      }
      // Compatibilidade se estava em lista_mestre, analises ou plano_5w2h
      if (savedTab && ['lista_mestre', 'analises', 'plano_5w2h'].includes(savedTab)) {
        return 'registros';
      }
    } catch (_) {}
    return 'visao_geral';
  });

  // NC em tratamento individual (Página Única da NC)
  const [tratamentoRecordId, setTratamentoRecordId] = useState<string | null>(null);

  // NC selecionada no contexto: restaurar do sessionStorage se disponível
  const [activeRecordId, setActiveRecordId] = useState<string | null>(() => {
    try {
      const savedId = sessionStorage.getItem('capri_ncac2_active_record_id');
      if (savedId) {
        const initial = loadStoredNcAc2Records();
        if (initial.some(r => r.id === savedId)) return savedId;
      }
    } catch (_) {}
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
    } catch (_) {}
    return {
      searchTerm: '',
      statusFilter: 'TODOS',
      origemFilter: 'TODAS',
      deptoFilter: 'TODOS',
      gravidadeFilter: 'TODAS',
      periodoFilter: 'TODOS',
      planoFilter: null
    };
  });

  // Gatilho de navegação one-shot vindo da Visão Geral (consumido uma única vez ao abrir a lista)
  const [kpiNavigationIntent, setKpiNavigationIntent] = useState<Partial<NcAc2FiltrosState> | null>(null);

  const handleFiltrosChange = React.useCallback((novosFiltros: NcAc2FiltrosState) => {
    setActiveFiltrosLista(novosFiltros);
    try {
      sessionStorage.setItem('capri_ncac2_filtros_lista', JSON.stringify(novosFiltros));
    } catch (_) {}
  }, []);

  const handleConsumeKpiNavigationIntent = React.useCallback(() => {
    setKpiNavigationIntent(null);
  }, []);

  // Modal de Nova Ocorrência
  const [isNovaOcorrenciaModalOpen, setIsNovaOcorrenciaModalOpen] = useState(false);

  // Modal do Dossiê 8D
  const [isDossieModalOpen, setIsDossieModalOpen] = useState(false);
  const [isPrepararOperacionalModalOpen, setIsPrepararOperacionalModalOpen] = useState(false);
  const [dossieRecord, setDossieRecord] = useState<NcAc2Record | null>(null);

  // Registro atualmente em foco
  const activeRecord = records.find(r => r.id === activeRecordId) || records[0] || null;

  // Estado de sincronização e fila com a nuvem
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'saved_cloud' | 'saved_local' | 'error_cloud'>('saved_local');
  const [syncErrorMessage, setSyncErrorMessage] = useState<string | null>(null);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() => getPendingSyncRecordIds().length);



  // Registros legados locais detectados que não existem no Firestore e não foram apagados
  const [orphanLegacyRecords, setOrphanLegacyRecords] = useState<NcAc2Record[]>([]);

  // Reconciliação e sincronização inicial com Firestore (sem sobrescrita destrutiva e sem ressuscitar exclusões)
  useEffect(() => {
    async function carregarDadosCloud() {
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
            // 1. Registros que já estão no Firestore (ignorando tombstones de registros excluídos)
            cloudDocs.forEach(r => {
              if (!tombstones.has(r.id)) {
                map.set(r.id, r);
              }
            });

            // 2. Tratar registros locais de forma explícita
            const orphans: NcAc2Record[] = [];
            prev.forEach(r => {
              // Se foi excluído (tombstone), descartar da cópia local
              if (tombstones.has(r.id)) {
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

              // Se o registro já existe no Firestore e no local (sem pendência), comparar timestamps para evitar sobrescrita cega
              const cloudRec = map.get(r.id)!;
              const cloudTime = new Date(cloudRec.atualizadoEm || cloudRec.criadoEm || 0).getTime();
              const localTime = new Date(r.atualizadoEm || r.criadoEm || 0).getTime();
              if (localTime > cloudTime && r.updatedBy === currentUserName) {
                // Modificação local recente não enviada
                map.set(r.id, r);
              }
            });

            if (orphans.length > 0) {
              setOrphanLegacyRecords(orphans);
            } else {
              setOrphanLegacyRecords([]);
            }

            const merged = Array.from(map.values());
            const { repairedRecords, correctionsCount } = repairAndDeduplicateNcAc2Records(merged, currentUserName);
            saveStoredNcAc2Records(repairedRecords);
            if (correctionsCount > 0) {
              refreshLogs();
            }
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
    }
    carregarDadosCloud();
  }, [currentUserName]);

  // Ações de resolução explícita para registros legados locais
  const handleImportOrphansToCloud = async () => {
    orphanLegacyRecords.forEach(r => addPendingSyncRecordId(r.id));
    setRecords(prev => {
      const updated = [...prev, ...orphanLegacyRecords];
      saveStoredNcAc2Records(updated);
      return updated;
    });
    setOrphanLegacyRecords([]);
    await handleRetrySync();
  };

  const handleDiscardOrphans = () => {
    orphanLegacyRecords.forEach(r => addNcAc2Tombstone(r.id));
    setOrphanLegacyRecords([]);
  };

  // Reenvio manual da fila de sincronização
  const handleRetrySync = async () => {
    setSyncState('syncing');
    setSyncErrorMessage(null);
    const flushRes = await flushPendingSyncQueue(records);
    const remaining = getPendingSyncRecordIds().length;
    setPendingSyncCount(remaining);
    if (remaining === 0) {
      setSyncState('saved_cloud');
    } else {
      setSyncState('error_cloud');
      setSyncErrorMessage(flushRes.errors[0] || `${remaining} registro(s) ainda pendente(s)`);
    }
  };

  // Recarregar logs quando alterados
  const refreshLogs = () => {
    setLogs(loadStoredNcAc2Logs());
  };

  // Troca de aba com reset de scroll e fechamento de modais
  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId as NcAc2SubTab);
    try {
      sessionStorage.setItem('capri_ncac2_active_tab', tabId);
    } catch (_) {}
    setIsNovaOcorrenciaModalOpen(false);
    resetModuleScroll();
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

    if (isRecordEncerrado && !isAuthorizedOverride) {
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
    if (savedRecord.status === 'ENCERRADA' && (!existing || existing.status !== 'ENCERRADA') && !isAuthorizedOverride) {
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

    // 4. Se a validação passou, persiste localmente
    setRecords(prev => {
      let updated: NcAc2Record[];
      if (existing) {
        updated = prev.map(r => (r.id === savedRecord.id ? finalRecord : r));
      } else {
        // Validação estrita de unicidade atômica para novos registros (Item 1)
        const outros = prev.filter(r => r.id !== savedRecord.id);
        const { numRegistro, wasCollided } = validateAndEnsureUniqueNcAc2NumRegistro(savedRecord.numRegistro, outros);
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
    } catch (_) {}

    // 5. Persistência Remota real com feedback e tratamento de erros
    setSyncState('syncing');
    setSyncErrorMessage(null);
    let isRemoteConfirmed = false;
    let syncError: string | undefined;

    try {
      const syncRes = await syncNcAc2ToFirestore(finalRecord, previousStatus, isAuthorizedOverride);
      setPendingSyncCount(getPendingSyncRecordIds().length);
      if (syncRes.success) {
        setSyncState('saved_cloud');
        isRemoteConfirmed = true;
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

  // Excluir Registro definitivamente com sincronização remota
  const handleDeleteRecord = async (id: string) => {
    setRecords(prev => {
      const updated = prev.filter(r => r.id !== id);
      saveStoredNcAc2Records(updated);
      if (activeRecordId === id) {
        const nextId = updated[0]?.id || null;
        setActiveRecordId(nextId);
        try {
          if (nextId) sessionStorage.setItem('capri_ncac2_active_record_id', nextId);
          else sessionStorage.removeItem('capri_ncac2_active_record_id');
        } catch (_) {}
      }
      return updated;
    });

    setSyncState('syncing');
    try {
      const delRes = await deleteNcAc2FromFirestore(id);
      setPendingSyncCount(getPendingSyncRecordIds().length);
      if (delRes.success) {
        setSyncState('saved_cloud');
      } else {
        setSyncState('error_cloud');
        setSyncErrorMessage(delRes.error || 'Erro ao excluir da nuvem');
      }
    } catch (e: any) {
      setSyncState('error_cloud');
      setSyncErrorMessage(e?.message || 'Falha de conexão ao excluir');
    }

    refreshLogs();
  };

  // Selecionar NC e navegar para aba alvo
  const handleSelectRecord = (recordId: string, targetTab?: NcAc2SubTab) => {
    setActiveRecordId(recordId);
    setTratamentoRecordId(recordId);
    try {
      sessionStorage.setItem('capri_ncac2_active_record_id', recordId);
    } catch (_) {}
    if (targetTab) {
      const finalTab = (targetTab as string) === 'lista_mestre' || (targetTab as string) === 'analises' || (targetTab as string) === 'plano_5w2h' ? 'registros' : targetTab;
      setActiveTab(finalTab);
      try {
        sessionStorage.setItem('capri_ncac2_active_tab', finalTab);
      } catch (_) {}
      resetModuleScroll();
    }
  };

  // Filtro disparado por clique nos KPIs da Visão Geral (base unificada oficial)
  const handleFilterNavigateFromKpi = (
    filterKey: string, 
    filterValue: string
  ) => {
    setTratamentoRecordId(null);
    const newIntent: Partial<NcAc2FiltrosState> = {
      searchTerm: '',
      origemFilter: 'TODAS',
      deptoFilter: 'TODOS',
      gravidadeFilter: 'TODAS',
      periodoFilter: 'TODOS',
      planoFilter: null
    };

    if (filterKey === 'status') {
      newIntent.statusFilter = filterValue;
    } else if (filterKey === 'departamento') {
      newIntent.deptoFilter = filterValue;
      newIntent.statusFilter = 'TODOS';
    } else if (filterKey === 'origem') {
      newIntent.origemFilter = filterValue;
      newIntent.statusFilter = 'TODOS';
    } else if (filterKey === 'gravidade') {
      newIntent.gravidadeFilter = filterValue;
      newIntent.statusFilter = 'TODOS';
    } else if (filterKey === 'planoStatus') {
      newIntent.planoFilter = 'em_andamento';
      newIntent.statusFilter = 'TODOS';
    } else if (filterKey === 'planoAtrasado') {
      newIntent.planoFilter = 'atrasadas';
      newIntent.statusFilter = 'TODOS';
    } else if (filterKey === 'planoProximo') {
      newIntent.planoFilter = 'proximos';
      newIntent.statusFilter = 'TODOS';
    } else {
      newIntent.statusFilter = 'TODOS';
    }

    setKpiNavigationIntent(newIntent);
    setActiveFiltrosLista(prev => {
      const merged = { ...prev, ...newIntent };
      try {
        sessionStorage.setItem('capri_ncac2_filtros_lista', JSON.stringify(merged));
      } catch (_) {}
      return merged;
    });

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

  // Handler de Limpeza de Logs (Protegido por senha)
  const handleClearLogs = () => {
    clearStoredNcAc2Logs();
    setLogs([]);
  };

  // Definição das 5 Abas Oficiais na ordem homologada (Item 1 dos Requisitos)
  const tabs: TabItem[] = [
    {
      id: 'visao_geral',
      label: 'Visão Geral',
      icon: LayoutDashboard
    },
    {
      id: 'registros',
      label: 'Registros',
      icon: FileSpreadsheet
    },
    {
      id: 'sugestoes',
      label: 'Sugestões',
      icon: Lightbulb
    },
    {
      id: 'cadastros',
      label: 'Cadastros',
      icon: Building2
    },
    {
      id: 'log',
      label: 'Log',
      icon: FileText
    }
  ];

  return (
    <div className="relative min-h-screen">
      {/* Background Homologado Exclusivo do Módulo (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/nc_ac_bg.jpg?v=1" 
          alt="Identificação Visual da NCAC 2" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-emerald-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Banner Temático Oficial */}
        <ModuleBanner
          title="NC/AC 2 Integrada"
          subtitle="Fluxo Unificado de Gestão de Não Conformidades: Ocorrência, Investigação, Plano de Ação, Eficácia e Encerramento"
          themeColor="emerald"
          icon={<ShieldCheck className="w-8 h-8 text-white" />}
          backgroundImage="/nc_ac_bg.jpg?v=1"
          actions={
            <div className="flex items-center space-x-2.5 sm:space-x-3">
              {/* Indicador de Status de Sincronização em Andamento */}
              {syncState === 'syncing' && (
                <div 
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-sky-500/20 text-sky-200 border border-sky-400/30 animate-pulse backdrop-blur-md"
                  title="Sincronizando registros com o Cloud Firestore..."
                >
                  <RotateCw className="w-3.5 h-3.5 animate-spin text-sky-400" />
                  <span className="hidden sm:inline">Sincronizando...</span>
                </div>
              )}

              {(syncState === 'error_cloud' || pendingSyncCount > 0) && (
                <button
                  type="button"
                  onClick={handleRetrySync}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-amber-500/25 hover:bg-amber-500/35 text-amber-200 border border-amber-400/40 backdrop-blur-md cursor-pointer transition-colors shadow-xs"
                  title={syncErrorMessage || 'Clique para reenviar registros pendentes para o Firestore'}
                >
                  <CloudOff className="w-3.5 h-3.5 text-amber-300" />
                  <span>
                    {pendingSyncCount > 0 ? `${pendingSyncCount} Pendente(s) • Sincronizar` : 'Falha na Sincronização • Reenviar'}
                  </span>
                </button>
              )}

              {/* Botão de Preparação da Base para Início Operacional (Restrito a Administradores) */}
              {(currentUser?.role === 'admin' || isWilianUser(currentUser?.name || currentUser?.email || '')) && records.some(r => {
                if (r.isTestRecord || r.isSimulacao) return true;
                const num = r.numRegistro || '';
                const t = (r.titulo || '').toUpperCase();
                const d = (r.descricaoDesvio || '').toUpperCase();
                return t.includes('TESTE AUDITORIA') || d.includes('TESTE AUDITORIA') || /NC(?:\/AC)?-2026-0(1[7-9]|2[0-9]|3[0-4])/.test(num);
              }) && (
                <button
                  type="button"
                  onClick={() => setIsPrepararOperacionalModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/30 backdrop-blur-md cursor-pointer transition-colors shadow-xs"
                  title="Preparar base para início operacional (limpar lote de homologação e iniciar sequência em 001)"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-300" />
                  <span className="hidden sm:inline">Preparar Início Operacional</span>
                </button>
              )}

              {/* Popover de Notificações Específicas da NCAC 2 */}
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

        {/* Banner de Inventário de Registros Legados Locais (Item 2) */}
        {orphanLegacyRecords.length > 0 && (
          <div className="mb-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-amber-800 dark:text-amber-200">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <span>
                Identificado(s) <strong>{orphanLegacyRecords.length}</strong> registro(s) legado(s) salvos apenas neste navegador. Deseja publicá-los no Cloud Firestore ou descartar da cópia local?
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleImportOrphansToCloud}
                className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] transition cursor-pointer"
              >
                Importar para a Nuvem
              </button>
              <button
                type="button"
                onClick={handleDiscardOrphans}
                className="px-3 py-1.5 rounded-xl border border-amber-500/30 hover:bg-amber-500/20 font-bold text-[11px] transition cursor-pointer"
              >
                Descartar Cópia Local
              </button>
            </div>
          </div>
        )}

        {/* Navegação Entre as 5 Abas Oficiais */}
        <ModuleTabNav
          tabs={tabs}
          activeTab={activeTab === 'lista_mestre' as any ? 'registros' : activeTab}
          onChange={(tabId) => {
            setTratamentoRecordId(null);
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
                      record={recEmTratamento}
                      records={records}
                      onBack={() => setTratamentoRecordId(null)}
                      onSaveRecord={handleSaveRecord}
                      onOpenDossieModal={(rec) => {
                        setDossieRecord(rec);
                        setIsDossieModalOpen(true);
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

          {activeTab === 'sugestoes' && (
            <NcAc2SugestoesTab
              sugestoes={sugestoes}
              onAddSugestao={handleAddSugestao}
              onUpdateSugestao={handleUpdateSugestao}
              onDeleteSugestao={handleDeleteSugestao}
              currentUser={currentUser}
            />
          )}

          {activeTab === 'cadastros' && (
            <NcAc2CadastrosTab
              setores={setores}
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

        {/* Modal de Abertura de Nova Ocorrência */}
        <NcAc2NovaOcorrenciaModal
          isOpen={isNovaOcorrenciaModalOpen}
          onClose={() => setIsNovaOcorrenciaModalOpen(false)}
          setores={setores}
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

            const resetFiltros: NcAc2FiltrosState = {
              searchTerm: '',
              statusFilter: 'TODOS',
              origemFilter: 'TODAS',
              deptoFilter: 'TODOS',
              gravidadeFilter: 'TODAS',
              periodoFilter: 'TODOS',
              tipoDadoFilter: (activeFiltrosLista.tipoDadoFilter === 'OPERACIONAIS' && isTest) ? 'TODOS' : activeFiltrosLista.tipoDadoFilter,
              planoFilter: null
            };
            setActiveFiltrosLista(resetFiltros);
            try {
              sessionStorage.setItem('capri_ncac2_filtros_lista', JSON.stringify(resetFiltros));
            } catch (_) {}

            setActiveRecordId(recordId);
            if ((tab as string) === 'lista_mestre' || (tab as string) === 'registros') {
              setTratamentoRecordId(null);
              setActiveTab('registros');
            } else {
              handleSelectRecord(recordId, 'registros');
            }
          }}
          currentUser={currentUser}
          records={records}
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

        {/* Modal de Preparação da Base para Início Operacional */}
        <NcAc2PrepararInicioOperacionalModal
          isOpen={isPrepararOperacionalModalOpen}
          onClose={() => setIsPrepararOperacionalModalOpen(false)}
          records={records}
          currentUser={currentUser}
          onSuccess={(remainingRecords) => {
            setRecords(remainingRecords);
            setIsPrepararOperacionalModalOpen(false);
            if (activeRecordId && !remainingRecords.some(r => r.id === activeRecordId)) {
              setActiveRecordId(remainingRecords[0]?.id || null);
              setTratamentoRecordId(null);
            }
          }}
        />
      </ModuleContainer>
    </div>
  );
};

export default NcAc2ModuleView;

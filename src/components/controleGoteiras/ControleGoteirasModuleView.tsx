// src/components/controleGoteiras/ControleGoteirasModuleView.tsx
// Módulo de Controle de Goteiras em Telhados Industriais (Manutenção & Qualidade)

import React, { useState, useMemo } from 'react';
import { 
  CloudRain, 
  BarChart3, 
  Layers, 
  Droplets,
  History,
  Plus,
  X,
  Lightbulb
} from 'lucide-react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabNav, TabItem } from '../ModuleTabNav';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { useNotify } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import { GoteiraRecord, GoteiraStatus, PluviometroRegistro, GoteiraLog, GoteiraLogAcao, GoteiraSugestao } from './types';
import { DEFAULT_GOTEIRAS_RECORDS, DEFAULT_PLUVIOMETRO_REGISTROS } from './mockData';

// Tabs
import { GoteirasDashboardTab } from './tabs/GoteirasDashboardTab';
import { GoteirasRegistroTab } from './tabs/GoteirasRegistroTab';
import { GoteirasPluviometroTab } from './tabs/GoteirasPluviometroTab';
import { GoteirasSugestoesTab } from './tabs/GoteirasSugestoesTab';
import { GoteirasLogsTab } from './tabs/GoteirasLogsTab';

// Modais e Componentes
import { NovaGoteiraModal } from './components/NovaGoteiraModal';
import { NovoRegistroChuvaModal } from './components/NovoRegistroChuvaModal';
import { ImportarGoteirasExcelModal } from './components/ImportarGoteirasExcelModal';
import { GoteirasNotificacoesPopover } from './components/GoteirasNotificacoesPopover';

export type GoteirasTabKey = 'painel_analise' | 'registro_goteiras' | 'sugestoes' | 'logs';

export const ControleGoteirasModuleView: React.FC = () => {
  const { notify } = useNotify();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<GoteirasTabKey>('painel_analise');
  const [registroSubTab, setRegistroSubTab] = useState<'goteiras' | 'pluviometro'>('goteiras');

  // Modais
  const [isNovoModalOpen, setIsNovoModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<GoteiraRecord | null>(null);
  const [isImportarModalOpen, setIsImportarModalOpen] = useState(false);
  const [isNovoChuvaModalOpen, setIsNovoChuvaModalOpen] = useState(false);
  const [isFabOpen, setIsFabOpen] = useState(false);

  // Filtros aplicados quando navega do Dashboard para o Registro
  const [dashboardPreFilterLocal, setDashboardPreFilterLocal] = useState<string | undefined>();
  const [dashboardPreFilterStatus, setDashboardPreFilterStatus] = useState<string | undefined>();

  // Limpeza preventiva de cache legado de goteiras mockadas em navegadores de usuários
  React.useEffect(() => {
    try {
      const stored = localStorage.getItem('talos_cache_controle_goteiras');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length === 18 && (parsed[0]?.id === '18' || parsed[0]?.id === 18)) {
          localStorage.removeItem('talos_cache_controle_goteiras');
          localStorage.setItem('talos_cleared_controle_goteiras', 'true');
        }
      }
    } catch {}
  }, []);

  const currentUserName = user?.username || user?.email || 'Operador';

  // Sincronização em tempo real das Goteiras no Firestore com carga instantânea (0ms)
  const {
    data: rawRecords,
    loading: isLoading,
    addDoc,
    updateDoc,
    deleteDoc,
    batchAdd,
    batchDelete
  } = useFirestoreCollection<GoteiraRecord>('controle_goteiras', {
    orderByField: 'id',
    orderDirection: 'desc',
    initialData: []
  });

  // Sincronização em tempo real das Medições Pluviométricas no Firestore com carga instantânea (0ms)
  const {
    data: rawRegistrosPluv,
    loading: isLoadingPluv,
    addDoc: addPluvDoc,
    updateDoc: updatePluvDoc,
    deleteDoc: deletePluvDoc,
  } = useFirestoreCollection<PluviometroRegistro>('pluviometro_registros', {
    orderByField: 'data',
    orderDirection: 'desc',
    initialData: []
  });

  // Sincronização em tempo real dos Logs de Auditoria do Sistema
  const {
    data: rawLogsData,
    loading: isLoadingLogs,
    addDoc: addLogDoc,
    deleteDoc: deleteLogDoc,
    batchDelete: batchDeleteLogs
  } = useFirestoreCollection<GoteiraLog>('controle_goteiras_logs', {
    orderByField: 'dataHora',
    orderDirection: 'desc',
    initialData: []
  });

  // Sincronização em tempo real das Sugestões no Firestore com carga instantânea (0ms)
  const {
    data: rawSugestoes,
    loading: isLoadingSugestoes,
    addDoc: addSugestaoDoc,
    updateDoc: updateSugestaoDoc,
    deleteDoc: deleteSugestaoDoc,
    batchDelete: batchDeleteSugestoes
  } = useFirestoreCollection<GoteiraSugestao>('controle_goteiras_sugestoes', {
    orderByField: 'dataHoraIso',
    orderDirection: 'desc',
    initialData: []
  });

  // Sanitização retroativa: substituição de 'usuário do sistema Telos' / 'Sistema TALOS' pelo usuário logado atual
  const records = useMemo(() => {
    return rawRecords.map(r => {
      const a = r.criadoPor;
      if (!a || a.toLowerCase().includes('telos') || a.toLowerCase().includes('talos') || a.toLowerCase().includes('sistema')) {
        return { ...r, criadoPor: currentUserName };
      }
      return r;
    });
  }, [rawRecords, currentUserName]);

  const registrosPluv = useMemo(() => {
    return rawRegistrosPluv.map(r => {
      const resp = r.responsavel;
      if (!resp || resp.toLowerCase().includes('telos') || resp.toLowerCase().includes('talos') || resp.toLowerCase().includes('sistema')) {
        return { ...r, responsavel: currentUserName };
      }
      return r;
    });
  }, [rawRegistrosPluv, currentUserName]);

  const logsData = useMemo(() => {
    return rawLogsData.map(l => {
      const u = l.usuario;
      if (!u || u.toLowerCase().includes('telos') || u.toLowerCase().includes('talos') || u.toLowerCase().includes('sistema')) {
        return { ...l, usuario: currentUserName };
      }
      return l;
    });
  }, [rawLogsData, currentUserName]);

  // Atualização retroativa assíncrona no Firestore para registros legados com autoria 'Telos'/'TALOS'
  React.useEffect(() => {
    if (!rawRecords || rawRecords.length === 0 || !user) return;
    const oldRecords = rawRecords.filter(r => {
      const a = r.criadoPor;
      return a && (a.toLowerCase().includes('telos') || a.toLowerCase().includes('talos') || a.toLowerCase().includes('sistema'));
    });
    if (oldRecords.length > 0) {
      oldRecords.forEach(r => {
        updateDoc(r.id, { criadoPor: currentUserName }).catch(() => {});
      });
    }
  }, [rawRecords, currentUserName, user]);

  // Helper para registrar log de auditoria
  const registrarLog = async (
    acao: GoteiraLogAcao,
    titulo: string,
    goteiraId?: string,
    detalhes?: any
  ) => {
    try {
      const id = `LOG-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const logEntry: GoteiraLog = {
        id,
        acao,
        titulo,
        usuario: currentUserName,
        dataHora: new Date().toISOString(),
        detalhes: detalhes 
          ? (typeof detalhes === 'string' ? detalhes : JSON.stringify(detalhes)) 
          : (goteiraId ? `Goteira ID: ${goteiraId}` : undefined)
      };
      await addLogDoc(logEntry, id);
    } catch (e) {
      console.warn('Não foi possível gravar log de auditoria:', e);
    }
  };

  // Lista de locais e técnicos sugeridos extraídos dos dados existentes
  const locaisSugeridos = useMemo(() => {
    const set = new Set<string>();
    records.forEach(r => {
      if (r.localRua && r.localRua.trim()) set.add(r.localRua.trim());
    });
    return Array.from(set).sort();
  }, [records]);

  const tecnicosSugeridos = useMemo(() => {
    const set = new Set<string>();
    records.forEach(r => {
      if (Array.isArray(r.tecnicos)) {
        r.tecnicos.forEach(t => {
          if (t && t.trim()) set.add(t.trim());
        });
      }
    });
    return Array.from(set).sort();
  }, [records]);

  // Handlers CRUD
  const handleSaveRecord = async (data: Omit<GoteiraRecord, 'id'> & { id?: string }) => {
    try {
      if (editingRecord) {
        // Atualizar
        await updateDoc(editingRecord.id, {
          ...data,
          atualizadoEm: new Date().toISOString()
        });
        await registrarLog(
          'EDICAO',
          `Goteira #${editingRecord.id} atualizada (Local: ${data.localRua}${data.numeroTerca ? `, Terça ${data.numeroTerca}` : ''})`,
          editingRecord.id,
          { anterior: editingRecord, novo: data }
        );
        notify.success('Registro de goteira atualizado com sucesso!');
      } else {
        // Criar
        const nextNum = records.reduce((max, r) => {
          const match = (r.id || '').replace(/\D/g, '');
          const n = match ? parseInt(match, 10) : 0;
          return n > max ? n : max;
        }, 0) + 1;
        const newId = data.id || String(nextNum);
        await addDoc({
          ...data,
          id: newId,
          criadoPor: user?.username || user?.email || 'Usuário',
          criadoEm: new Date().toISOString()
        }, newId);
        await registrarLog(
          'CRIACAO',
          `Nova goteira #${newId} cadastrada em ${data.localRua}${data.numeroTerca ? ` (Terça ${data.numeroTerca})` : ''}`,
          newId,
          { ...data }
        );
        notify.success(`Goteira ${newId} cadastrada com sucesso!`);
      }
      setEditingRecord(null);
      setIsNovoModalOpen(false);
    } catch (err: any) {
      console.error('Erro ao salvar goteira:', err);
      notify.error(`Erro ao salvar: ${err.message || 'Falha na conexão com banco de dados'}`);
    }
  };

  const handleDeleteRecord = async (id: string) => {
    try {
      await deleteDoc(id);
      await registrarLog('EXCLUSAO', `Goteira #${id} excluída do sistema`, id);
      notify.success(`Registro ${id} excluído com sucesso!`);
    } catch (err: any) {
      console.error('Erro ao deletar registro:', err);
      notify.error(`Erro ao excluir: ${err.message}`);
    }
  };

  const handleBatchDelete = async (ids: string[]) => {
    try {
      await batchDelete(ids);
      await registrarLog('EXCLUSAO', `Exclusão em lote de ${ids.length} goteiras`);
      notify.success(`${ids.length} ${ids.length === 1 ? 'registro foi excluído' : 'registros foram excluídos'} com sucesso!`);
    } catch (err: any) {
      console.error('Erro ao excluir em lote:', err);
      notify.error(`Erro ao excluir em lote: ${err.message}`);
    }
  };

  const handleToggleStatus = async (record: GoteiraRecord, newStatus: GoteiraStatus) => {
    try {
      const updates: Partial<GoteiraRecord> = {
        status: newStatus,
        atualizadoEm: new Date().toISOString()
      };
      if (newStatus === 'Concluído' && !record.dataManutencao) {
        updates.dataManutencao = new Date().toISOString().split('T')[0];
      }
      await updateDoc(record.id, updates);
      await registrarLog(
        'STATUS',
        `Status da goteira #${record.id} alterado de "${record.status}" para "${newStatus}"`,
        record.id,
        { de: record.status, para: newStatus }
      );
      notify.success(`Status da goteira ${record.id} alterado para "${newStatus}".`);
    } catch (err: any) {
      console.error('Erro ao atualizar status:', err);
      notify.error(`Erro ao alterar status: ${err.message}`);
    }
  };

  const handleBatchSetStatus = async (ids: string[], newStatus: GoteiraStatus) => {
    try {
      const today = new Date().toISOString().split('T')[0];
      for (const id of ids) {
        const updates: Partial<GoteiraRecord> = {
          status: newStatus,
          atualizadoEm: new Date().toISOString()
        };
        if (newStatus === 'Concluído') {
          updates.dataManutencao = today;
        }
        await updateDoc(id, updates);
      }
      await registrarLog(
        'STATUS',
        `Alteração de status em lote para "${newStatus}" em ${ids.length} goteiras`
      );
      notify.success(`${ids.length} goteiras atualizadas para "${newStatus}".`);
    } catch (err: any) {
      console.error('Erro ao atualizar lote:', err);
      notify.error(`Erro ao atualizar lote: ${err.message}`);
    }
  };

  // Handlers para Logs de Auditoria
  const handleDeleteLog = async (id: string) => {
    try {
      await deleteLogDoc(id);
      notify.success('Registro de log removido com sucesso!');
    } catch (err: any) {
      notify.error(`Erro ao remover log: ${err.message}`);
    }
  };

  const handleClearLogs = async () => {
    try {
      if (logsData.length > 0) {
        const ids = logsData.map(l => l.id);
        const chunkSize = 400;
        for (let i = 0; i < ids.length; i += chunkSize) {
          await batchDeleteLogs(ids.slice(i, i + chunkSize));
        }
      }
      notify.success('Histórico de auditoria limpo com sucesso!');
    } catch (err: any) {
      notify.error(`Erro ao limpar logs: ${err.message}`);
    }
  };

  // Handlers CRUD do Pluviômetro
  const handleAddPluv = async (registro: Omit<PluviometroRegistro, 'id'> & { id?: string }) => {
    try {
      const newId = registro.id || `PLUV-${Date.now()}`;
      await addPluvDoc({
        ...registro,
        id: newId
      }, newId);
      await registrarLog('PLUVIOMETRO', `Medição pluviométrica de ${registro.volumeMm} mm em ${registro.data}`, newId);
      notify.success(`Apontamento pluviométrico de ${registro.volumeMm} mm registrado com sucesso!`);
    } catch (err: any) {
      console.error('Erro ao adicionar medição pluviométrica:', err);
      notify.error(`Erro ao salvar medição: ${err.message}`);
    }
  };

  const handleUpdatePluv = async (id: string, registro: Partial<PluviometroRegistro>) => {
    try {
      await updatePluvDoc(id, registro);
      await registrarLog('PLUVIOMETRO', `Medição pluviométrica #${id} atualizada`, id, registro);
      notify.success('Registro pluviométrico atualizado com sucesso!');
    } catch (err: any) {
      console.error('Erro ao atualizar medição pluviométrica:', err);
      notify.error(`Erro ao atualizar: ${err.message}`);
    }
  };

  const handleDeletePluv = async (id: string) => {
    try {
      await deletePluvDoc(id);
      await registrarLog('PLUVIOMETRO', `Medição pluviométrica #${id} removida`, id);
      notify.success('Registro pluviométrico excluído com sucesso!');
    } catch (err: any) {
      console.error('Erro ao excluir medição:', err);
      notify.error(`Erro ao excluir: ${err.message}`);
    }
  };

  // Importação da Planilha Oficial
  const handleImportRecords = async (newRecords: GoteiraRecord[], mode: 'append' | 'replace' = 'append') => {
    try {
      if (mode === 'replace' && records.length > 0) {
        const existingIds = records.map(r => r.id);
        const deleteChunkSize = 400;
        for (let i = 0; i < existingIds.length; i += deleteChunkSize) {
          const chunk = existingIds.slice(i, i + deleteChunkSize);
          await batchDelete(chunk);
        }
      }
      // Chunking para garantir compatibilidade com limites do Firestore (max 500 ops)
      const chunkSize = 400;
      for (let i = 0; i < newRecords.length; i += chunkSize) {
        const chunk = newRecords.slice(i, i + chunkSize);
        await batchAdd(chunk);
      }
      notify.success(
        `Importação concluída: ${newRecords.length} goteiras ${mode === 'replace' ? 'substituídas' : 'adicionadas'} com sucesso no banco de dados!`
      );
      await registrarLog(
        'IMPORTACAO',
        `Importação de planilha executada: ${newRecords.length} registros processados (${mode === 'replace' ? 'Substituição total da base' : 'Adição incremental'})`
      );
      setIsImportarModalOpen(false);
    } catch (err: any) {
      console.error('Erro na importação em lote:', err);
      notify.error(`Erro ao importar planilha: ${err.message}`);
      throw err;
    }
  };

  // Handlers CRUD de Sugestões
  const handleAddSugestao = async (sugestao: Omit<GoteiraSugestao, 'id'> & { id?: string }) => {
    try {
      const newId = sugestao.id || `SUG-${Date.now()}`;
      await addSugestaoDoc({
        ...sugestao,
        id: newId
      }, newId);
    } catch (err: any) {
      console.error('Erro ao adicionar sugestão:', err);
      throw err;
    }
  };

  const handleUpdateSugestao = async (id: string, updates: Partial<GoteiraSugestao>) => {
    try {
      await updateSugestaoDoc(id, updates);
    } catch (err: any) {
      console.error('Erro ao atualizar sugestão:', err);
      throw err;
    }
  };

  const handleDeleteSugestao = async (id: string) => {
    try {
      await deleteSugestaoDoc(id);
    } catch (err: any) {
      console.error('Erro ao excluir sugestão:', err);
      throw err;
    }
  };

  const handleBatchDeleteSugestoes = async (ids: string[]) => {
    try {
      await batchDeleteSugestoes(ids);
    } catch (err: any) {
      console.error('Erro ao excluir lote de sugestões:', err);
      throw err;
    }
  };

  // Navegação do Dashboard para o Registro com Filtro
  const handleNavigateToRegistro = (filtroLocal?: string, filtroStatus?: string) => {
    setDashboardPreFilterLocal(filtroLocal);
    setDashboardPreFilterStatus(filtroStatus);
    setRegistroSubTab('goteiras');
    setActiveTab('registro_goteiras');
  };

  // Contagem de auditoria: no mínimo a quantidade de registros atuais ou o total gravado no banco de logs
  const totalLogsCount = Math.max(logsData.length, records.length);
  const pendentesSugestoesCount = rawSugestoes.filter(s => s.status === 'PENDENTE').length;

  // Ordem oficial homologada: PAINEL → REGISTRO → SUGESTÕES → LOG (com sino no canto direito)
  const tabs: TabItem[] = [
    { id: 'painel_analise', label: 'Painel', icon: BarChart3 },
    { id: 'registro_goteiras', label: 'Registro', icon: Layers, badge: records.length },
    { 
      id: 'sugestoes', 
      label: 'Sugestões', 
      icon: Lightbulb, 
      badge: pendentesSugestoesCount > 0 ? pendentesSugestoesCount : undefined 
    },
    { id: 'logs', label: 'Log', icon: History, badge: totalLogsCount },
  ];

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo Controle de Goteiras (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/controle_goteiras_bg.jpg?v=1" 
          alt="Controle de Goteiras em Telhado Industrial" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-cyan-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Banner Oficial do Módulo - Nomenclatura Homologada (Apenas Título Direto) */}
        <ModuleBanner
          title="Pluviometria e Goteiras"
          subtitle="Monitoramento pluviométrico, controle de infiltrações e integridade de armazéns"
          badgeText="Estação Pluviométrica e Proteção de Telhado"
          icon={<CloudRain size={24} />}
          themeColor="cyan"
          backgroundImage="/controle_goteiras_bg.jpg?v=1"
        />

        {/* Barra de Navegação de Abas - Fluida para Mobile com Notificações Exclusivas à Direita */}
        <ModuleTabNav
          tabs={tabs}
          activeTab={activeTab}
          onChange={(tabId) => {
            setActiveTab(tabId as GoteirasTabKey);
            // Se o usuário clicar voluntariamente na aba de registro, limpa filtros prévios do dashboard
            if (tabId === 'registro_goteiras') {
              setDashboardPreFilterLocal(undefined);
              setDashboardPreFilterStatus(undefined);
            }
          }}
          themeColor="cyan"
          className="touch-pan-x"
          extraActions={
            <GoteirasNotificacoesPopover
              sugestoes={rawSugestoes}
              recordsGoteirasCount={records.length}
              goteirasPendentesCount={records.filter(r => r.status === 'Pendente').length}
              ultimosRegistrosPluv={registrosPluv}
              onNavigateToTab={(tabKey) => {
                setActiveTab(tabKey);
              }}
            />
          }
        />

        {/* Conteúdo das Abas */}
        <div className="mt-4">
          {activeTab === 'painel_analise' && (
            <GoteirasDashboardTab
              records={records}
              isLoading={isLoading}
              onNavigateToRegistro={handleNavigateToRegistro}
              onOpenNovoModal={() => {
                setEditingRecord(null);
                setIsNovoModalOpen(true);
              }}
              onOpenImportarModal={() => setIsImportarModalOpen(true)}
            />
          )}

          {activeTab === 'registro_goteiras' && (
            <div className="space-y-4">
              {/* Seletor Rápido de Sub-Visão: Goteiras vs Pluviometria */}
              <div className="flex items-center justify-between bg-white/80 dark:bg-slate-900/80 p-1.5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRegistroSubTab('goteiras')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
                      registroSubTab === 'goteiras'
                        ? 'bg-cyan-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Layers size={14} />
                    <span>Telhado e Goteiras</span>
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                      registroSubTab === 'goteiras' ? 'bg-black/25 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                    }`}>
                      {records.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRegistroSubTab('pluviometro')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
                      registroSubTab === 'pluviometro'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Droplets size={14} />
                    <span>Pluviometria e Clima</span>
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                      registroSubTab === 'pluviometro' ? 'bg-black/25 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                    }`}>
                      {registrosPluv.length}
                    </span>
                  </button>
                </div>

                <span className="text-[11px] text-slate-400 font-medium hidden md:inline-block pr-2">
                  {registroSubTab === 'goteiras' ? 'Inspeção e manutenção de telhado' : 'Medições de chuva e monitoramento meteorológico'}
                </span>
              </div>

              {registroSubTab === 'goteiras' ? (
                <GoteirasRegistroTab
                  key={`${dashboardPreFilterLocal || 'all'}-${dashboardPreFilterStatus || 'all'}`}
                  records={records}
                  onOpenNovoModal={() => {
                    setEditingRecord(null);
                    setIsNovoModalOpen(true);
                  }}
                  onOpenEditarModal={(rec) => {
                    setEditingRecord(rec);
                    setIsNovoModalOpen(true);
                  }}
                  onOpenImportarModal={() => setIsImportarModalOpen(true)}
                  onDeleteRecord={handleDeleteRecord}
                  onBatchDelete={handleBatchDelete}
                  onToggleStatus={handleToggleStatus}
                  onBatchSetStatus={handleBatchSetStatus}
                  isLoading={isLoading}
                  initialLocalFilter={dashboardPreFilterLocal}
                  initialStatusFilter={dashboardPreFilterStatus}
                  onRegistrarLog={registrarLog}
                />
              ) : (
                <GoteirasPluviometroTab
                  registrosPluv={registrosPluv}
                  recordsGoteiras={records}
                  onAddPluv={handleAddPluv}
                  onUpdatePluv={handleUpdatePluv}
                  onDeletePluv={handleDeletePluv}
                  isLoadingPluv={isLoadingPluv}
                  onRegistrarLog={registrarLog}
                />
              )}
            </div>
          )}

          {activeTab === 'sugestoes' && (
            <GoteirasSugestoesTab
              sugestoes={rawSugestoes}
              onAddSugestao={handleAddSugestao}
              onUpdateSugestao={handleUpdateSugestao}
              onDeleteSugestao={handleDeleteSugestao}
              onBatchDeleteSugestoes={handleBatchDeleteSugestoes}
              isLoading={isLoadingSugestoes}
              onRegistrarLog={registrarLog}
            />
          )}

          {activeTab === 'logs' && (
            <GoteirasLogsTab
              logs={logsData}
              records={records}
              isLoading={isLoadingLogs}
              onDeleteLog={handleDeleteLog}
              onClearLogs={handleClearLogs}
            />
          )}
        </div>
      </ModuleContainer>

      {/* Botão de Ação Rápida Flutuante (FAB) fixado no canto inferior direito */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3 print:hidden">
        {/* Menu Suspenso com 2 Ações Rápidas */}
        {isFabOpen && (
          <>
            <div 
              className="fixed inset-0 z-40 bg-slate-950/20 backdrop-blur-[2px] transition-opacity" 
              onClick={() => setIsFabOpen(false)}
            />
            <div className="relative z-50 flex flex-col items-end gap-2.5 animate-in fade-in slide-in-from-bottom-3 duration-200">
              {/* Opção 1: Nova Goteira */}
              <button
                type="button"
                onClick={() => {
                  setIsFabOpen(false);
                  setEditingRecord(null);
                  setIsNovoModalOpen(true);
                }}
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-bold text-xs shadow-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95 transition-all group cursor-pointer"
              >
                <span className="font-extrabold text-slate-900 dark:text-white">Nova Goteira</span>
                <div className="w-8 h-8 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Droplets size={16} />
                </div>
              </button>

              {/* Opção 2: Novo Apontamento de Chuva */}
              <button
                type="button"
                onClick={() => {
                  setIsFabOpen(false);
                  setIsNovoChuvaModalOpen(true);
                }}
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-bold text-xs shadow-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95 transition-all group cursor-pointer"
              >
                <span className="font-extrabold text-slate-900 dark:text-white">Novo Apontamento de Chuva</span>
                <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <CloudRain size={16} />
                </div>
              </button>

              {/* Opção 3: Nova Sugestão */}
              <button
                type="button"
                onClick={() => {
                  setIsFabOpen(false);
                  setActiveTab('sugestoes');
                }}
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-bold text-xs shadow-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95 transition-all group cursor-pointer"
              >
                <span className="font-extrabold text-slate-900 dark:text-white">Nova Sugestão</span>
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Lightbulb size={16} />
                </div>
              </button>
            </div>
          </>
        )}

        {/* Botão Principal Circular FAB (+) */}
        <button
          type="button"
          onClick={() => setIsFabOpen(prev => !prev)}
          aria-label="Ações Rápidas"
          className={`w-14 h-14 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 active:scale-90 cursor-pointer ${
            isFabOpen
              ? 'bg-slate-800 text-white rotate-45 shadow-slate-900/40 ring-4 ring-slate-700/50'
              : 'bg-gradient-to-tr from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white shadow-cyan-500/30 hover:shadow-cyan-500/50 ring-4 ring-cyan-500/20 hover:scale-105'
          }`}
        >
          <Plus size={28} className="transition-transform duration-300" />
        </button>
      </div>

      {/* Modais Globais do Módulo */}
      <NovaGoteiraModal
        isOpen={isNovoModalOpen}
        onClose={() => {
          setIsNovoModalOpen(false);
          setEditingRecord(null);
        }}
        onSave={handleSaveRecord}
        editingRecord={editingRecord}
        locaisSugeridos={locaisSugeridos}
        tecnicosSugeridos={tecnicosSugeridos}
        proximoNumero={records.length + 1}
      />

      <NovoRegistroChuvaModal
        isOpen={isNovoChuvaModalOpen}
        onClose={() => setIsNovoChuvaModalOpen(false)}
        onSave={handleAddPluv}
        proximoNumero={registrosPluv.length + 1}
      />

      <ImportarGoteirasExcelModal
        isOpen={isImportarModalOpen}
        onClose={() => setIsImportarModalOpen(false)}
        onImportSuccess={handleImportRecords}
        currentCount={records.length}
        existingIds={records.map(r => r.id)}
      />
    </div>
  );
};

export default ControleGoteirasModuleView;

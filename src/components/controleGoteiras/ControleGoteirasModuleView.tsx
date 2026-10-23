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
  Lightbulb,
  Lock,
  ChevronRight
} from 'lucide-react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabNav, TabItem } from '../ModuleTabNav';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { useNotify } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import { GoteiraRecord, GoteiraStatus, PluviometroRegistro, GoteiraLog, GoteiraLogAcao, GoteiraSugestao, GoteiraNotificacaoItem } from './types';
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
import { NovaSugestaoModal } from './components/NovaSugestaoModal';
import { ImportarGoteirasExcelModal } from './components/ImportarGoteirasExcelModal';
import { GoteirasNotificacoesPopover } from './components/GoteirasNotificacoesPopover';
import { GoteirasSenhaModal } from './components/GoteirasSenhaModal';
import { ContextualCreateButton } from '../common';

export type GoteirasTabKey = 'painel_analise' | 'registro_goteiras' | 'sugestoes' | 'logs';

export const ControleGoteirasModuleView: React.FC = () => {
  const { notify } = useNotify();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<GoteirasTabKey>(() => {
    try {
      const saved = localStorage.getItem('talos_goteiras_subtab');
      if (saved && ['painel_analise', 'registro_goteiras', 'sugestoes', 'logs'].includes(saved)) {
        return saved as GoteirasTabKey;
      }
    } catch {}
    return 'painel_analise';
  });

  React.useEffect(() => {
    try {
      localStorage.setItem('talos_goteiras_subtab', activeTab);
    } catch {}
  }, [activeTab]);
  const [registroSubTab, setRegistroSubTab] = useState<'goteiras' | 'pluviometro'>('goteiras');

  // Controle de Acesso por Senha para a Aba Log (Item 4)
  const [isLogsUnlocked, setIsLogsUnlocked] = useState(false);
  const [isAuthModalOpenForLogs, setIsAuthModalOpenForLogs] = useState(false);

  // Sub-visão ativa de Pluviometria e Clima para o Breadcrumb (Item 8)
  const [subVisaoPluvBreadcrumb, setSubVisaoPluvBreadcrumb] = useState<'registros' | 'previsao' | 'cruzamento'>('registros');

  // Modais
  const [isNovoModalOpen, setIsNovoModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<GoteiraRecord | null>(null);
  const [isImportarModalOpen, setIsImportarModalOpen] = useState(false);
  const [isNovoChuvaModalOpen, setIsNovoChuvaModalOpen] = useState(false);
  const [isNovaSugestaoModalOpen, setIsNovaSugestaoModalOpen] = useState(false);
  const [isPainelMenuOpen, setIsPainelMenuOpen] = useState(false);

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

  // Sincronização em tempo real das Notificações do Módulo no Firestore
  const {
    data: notificacoesDb,
    addDoc: addNotificacaoDoc,
    deleteDoc: deleteNotificacaoDoc,
    batchDelete: batchDeleteNotificacoes
  } = useFirestoreCollection<GoteiraNotificacaoItem>('controle_goteiras_notificacoes', {
    orderByField: 'timestamp',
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

  // Helper para disparar notificações no Firestore (independente do Log) com suporte opcional a Desktop
  const dispararNotificacao = async (
    tipo: 'SUGESTAO' | 'GOTEIRA' | 'CHUVA' | 'EVENTO',
    titulo: string,
    detalhes: string,
    targetTab?: GoteirasTabKey,
    subdetalhes?: string
  ) => {
    try {
      const now = new Date();
      const id = `NOTIF-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const notifItem: GoteiraNotificacaoItem = {
        id,
        tipo,
        titulo,
        detalhes,
        subdetalhes,
        dataHora: `${now.toLocaleDateString('pt-BR')} — ${now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`,
        timestamp: Date.now(),
        targetTab: targetTab || 'painel_analise',
        lida: false,
        criadoEm: now.toISOString()
      };
      await addNotificacaoDoc(notifItem, id);

      // Disparar notificação nativa do Desktop se habilitada pelo usuário no menu de configurações
      try {
        const configRaw = localStorage.getItem('capri_nexus_notif_config_goteiras');
        let desktopPermitido = false;
        if (configRaw) {
          try {
            desktopPermitido = JSON.parse(configRaw)?.permitirDesktop === true;
          } catch {}
        }
        if (desktopPermitido && typeof window !== 'undefined' && 'Notification' in window) {
          if (Notification.permission === 'granted') {
            new Notification(`[Capri Nexus] ${titulo}`, {
              body: detalhes,
              icon: '/favicon.ico'
            });
          }
        }
      } catch (errDesktop) {
        console.warn('Erro ao disparar notificação desktop:', errDesktop);
      }
    } catch (e) {
      console.warn('Não foi possível gravar notificação no Firestore:', e);
    }
  };

  // Lista de locais e técnicos sugeridos extraídos dos dados existentes (Peixinho sempre por último - Item 1)
  const locaisSugeridos = useMemo(() => {
    const set = new Set<string>();
    records.forEach(r => {
      if (r.localRua && r.localRua.trim()) set.add(r.localRua.trim());
    });
    const list = Array.from(set);
    const normais = list.filter(l => !l.toLowerCase().includes('peixinho')).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const peixinhos = list.filter(l => l.toLowerCase().includes('peixinho')).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    return [...normais, ...peixinhos];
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
        setEditingRecord(null);
        setIsNovoModalOpen(false);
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
        await dispararNotificacao(
          'GOTEIRA',
          'Nova Goteira Cadastrada',
          `Goteira #${newId} em ${data.localRua}${data.numeroTerca ? ` (Terça ${data.numeroTerca})` : ''}`,
          'registro_goteiras',
          data.quadradoPosicao ? `Posição: ${data.quadradoPosicao}` : undefined
        );
        notify.success(`Goteira ${newId} cadastrada com sucesso!`);
        // NÃO fechar o modal aqui. NovaGoteiraModal exibe o prompt de cadastro sequencial:
        // "Goteira salva com sucesso." -> "Deseja adicionar outra goteira?" [SIM | NÃO]
      }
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
      await dispararNotificacao(
        'CHUVA',
        'Novo Registro Pluviométrico',
        `Medição de ${registro.volumeMm} mm apontada em ${registro.data}`,
        'registro_goteiras'
      );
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
      await dispararNotificacao(
        'SUGESTAO',
        'Nova Sugestão Registrada',
        sugestao.sugestao ? `"${sugestao.sugestao.substring(0, 45)}..."` : 'Nova melhoria cadastrada',
        'sugestoes',
        sugestao.ondeSeAplica ? `Onde: ${sugestao.ondeSeAplica}` : undefined
      );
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

  // Handlers para Notificações do Módulo (Remoção individual e Limpeza total)
  const handleDeleteNotificacao = async (id: string) => {
    try {
      await deleteNotificacaoDoc(id);
      notify.success('Notificação removida com sucesso!');
    } catch (err: any) {
      notify.error(`Erro ao remover notificação: ${err.message}`);
    }
  };

  const handleClearNotificacoes = async () => {
    try {
      if (notificacoesDb.length > 0) {
        const ids = notificacoesDb.map(n => n.id);
        const chunkSize = 400;
        for (let i = 0; i < ids.length; i += chunkSize) {
          await batchDeleteNotificacoes(ids.slice(i, i + chunkSize));
        }
      }
      notify.success('Histórico de notificações limpo com sucesso!');
    } catch (err: any) {
      notify.error(`Erro ao limpar notificações: ${err.message}`);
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

  // Renderizador seguro de ícones (compatível com Lucide forwardRef e JSX elements)
  const renderTabIcon = (icon?: any) => {
    if (!icon) return null;
    if (React.isValidElement(icon)) return icon;
    const IconComponent = icon;
    return <IconComponent size={15} />;
  };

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

        {/* Navegação Mobile Exclusiva (Grid de 4 Abas sem scroll horizontal - Item 20) */}
        <div className="sm:hidden bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl border border-slate-200/90 dark:border-slate-800 p-2 shadow-xs">
          <div className="flex items-center justify-between gap-1 mb-1.5 pb-1.5 border-b border-slate-100 dark:border-slate-800">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 pl-1">
              Navegação
            </span>
            <GoteirasNotificacoesPopover
              notificacoesDb={notificacoesDb}
              sugestoes={rawSugestoes}
              recordsGoteiras={records}
              ultimosRegistrosPluv={registrosPluv}
              logs={logsData}
              onDeleteNotificacao={handleDeleteNotificacao}
              onClearNotificacoes={handleClearNotificacoes}
              onNavigateToTab={(tabKey) => {
                setActiveTab(tabKey);
              }}
            />
          </div>
          <div className="grid grid-cols-4 gap-1">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    if (tab.id === 'logs') {
                      if (!isLogsUnlocked) {
                        setIsAuthModalOpenForLogs(true);
                      }
                      setActiveTab('logs');
                    } else {
                      setIsLogsUnlocked(false);
                      setActiveTab(tab.id as GoteirasTabKey);
                      if (tab.id === 'registro_goteiras') {
                        setDashboardPreFilterLocal(undefined);
                        setDashboardPreFilterStatus(undefined);
                      }
                    }
                  }}
                  className={`py-2 px-1 rounded-xl text-[11px] font-bold transition-all flex flex-col items-center justify-center gap-1 cursor-pointer select-none text-center relative border ${
                    isActive
                      ? 'bg-cyan-600 text-white border-cyan-600 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {renderTabIcon(tab.icon)}
                  <span className="truncate w-full leading-tight font-extrabold text-[10px]">{tab.label}</span>
                  {typeof tab.badge !== 'undefined' && tab.badge !== null && (
                    <span className={`absolute -top-1 -right-1 px-1 min-w-[15px] h-3.5 rounded-full text-[8px] font-black flex items-center justify-center ${
                      isActive ? 'bg-amber-400 text-slate-950' : 'bg-cyan-700 text-white'
                    }`}>
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Navegação Desktop (ModuleTabNav com sino à direita) */}
        <div className="hidden sm:block">
          <ModuleTabNav
            tabs={tabs}
            activeTab={activeTab}
            onChange={(tabId) => {
              if (tabId === 'logs') {
                if (!isLogsUnlocked) {
                  setIsAuthModalOpenForLogs(true);
                }
                setActiveTab('logs');
              } else {
                setIsLogsUnlocked(false);
                setActiveTab(tabId as GoteirasTabKey);
                if (tabId === 'registro_goteiras') {
                  setDashboardPreFilterLocal(undefined);
                  setDashboardPreFilterStatus(undefined);
                }
              }
            }}
            themeColor="cyan"
            extraActions={
              <GoteirasNotificacoesPopover
                notificacoesDb={notificacoesDb}
                sugestoes={rawSugestoes}
                recordsGoteiras={records}
                ultimosRegistrosPluv={registrosPluv}
                logs={logsData}
                onDeleteNotificacao={handleDeleteNotificacao}
                onClearNotificacoes={handleClearNotificacoes}
                onNavigateToTab={(tabKey) => {
                  if (tabKey === 'logs') {
                    if (!isLogsUnlocked) {
                      setIsAuthModalOpenForLogs(true);
                    }
                    setActiveTab('logs');
                  } else {
                    setIsLogsUnlocked(false);
                    setActiveTab(tabKey);
                  }
                }}
              />
            }
          />
        </div>

        {/* Trilha de Navegação (Breadcrumb) + Botão Contextual Global de Criação (+) - Seção 1 e 5 */}
        <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="px-3 py-1.5 bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 rounded-xl flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-semibold shadow-2xs flex-1 min-w-0 overflow-x-auto">
            <span className="text-slate-400 dark:text-slate-500 shrink-0">Módulo</span>
            <ChevronRight size={13} className="text-slate-400 shrink-0" />
            <span className="text-slate-700 dark:text-slate-300 font-bold shrink-0">Pluviometria e Goteiras</span>
            <ChevronRight size={13} className="text-slate-400 shrink-0" />
            {activeTab === 'painel_analise' && (
              <span className="text-cyan-700 dark:text-cyan-400 font-black shrink-0">Painel de Análise</span>
            )}
            {activeTab === 'registro_goteiras' && (
              <>
                <span className="text-slate-700 dark:text-slate-300 font-bold shrink-0">Registro</span>
                <ChevronRight size={13} className="text-slate-400 shrink-0" />
                {registroSubTab === 'goteiras' ? (
                  <span className="text-cyan-700 dark:text-cyan-400 font-black shrink-0">Telhados e Goteiras</span>
                ) : (
                  <>
                    <span className="text-blue-700 dark:text-blue-400 font-bold shrink-0">Pluviometria e Clima</span>
                    <ChevronRight size={13} className="text-slate-400 shrink-0" />
                    <span className="text-blue-700 dark:text-blue-400 font-black shrink-0">
                      {subVisaoPluvBreadcrumb === 'registros' ? 'Medições' : subVisaoPluvBreadcrumb === 'previsao' ? 'Previsão do Tempo' : 'Chuva × Goteiras'}
                    </span>
                  </>
                )}
              </>
            )}
            {activeTab === 'sugestoes' && (
              <span className="text-amber-700 dark:text-amber-400 font-black shrink-0">Sugestões de Melhoria</span>
            )}
            {activeTab === 'logs' && (
              <span className="text-rose-700 dark:text-rose-400 font-black shrink-0">Histórico de Auditoria e Log</span>
            )}
          </div>

          <div className="shrink-0 flex items-center justify-end">
            <ContextualCreateButton
              label={
                activeTab === 'sugestoes'
                  ? 'Nova Sugestão'
                  : activeTab === 'registro_goteiras'
                  ? (registroSubTab === 'goteiras' ? 'Nova Goteira' : 'Nova Medição')
                  : 'Novo Registro'
              }
              themeColor="blue"
              options={
                activeTab === 'painel_analise'
                  ? [
                      {
                        id: 'nova_goteira',
                        label: 'Nova Goteira',
                        description: 'Registrar infiltração ou goteira em telhado',
                        onClick: () => {
                          setEditingRecord(null);
                          setIsNovoModalOpen(true);
                        }
                      },
                      {
                        id: 'nova_chuva',
                        label: 'Nova Medição Pluviométrica',
                        description: 'Lançar volume de chuva registrado',
                        onClick: () => setIsNovoChuvaModalOpen(true)
                      }
                    ]
                  : undefined
              }
              onClick={() => {
                if (activeTab === 'sugestoes') {
                  setIsNovaSugestaoModalOpen(true);
                } else if (activeTab === 'registro_goteiras') {
                  if (registroSubTab === 'goteiras') {
                    setEditingRecord(null);
                    setIsNovoModalOpen(true);
                  } else {
                    setIsNovoChuvaModalOpen(true);
                  }
                } else {
                  setEditingRecord(null);
                  setIsNovoModalOpen(true);
                }
              }}
            />
          </div>
        </div>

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
              {/* Seletor de Sub-Seção: Telhados e Goteiras vs Pluviometria e Clima com Fundo Sólido e Alto Contraste (Item 1) */}
              <div className="bg-slate-100 dark:bg-slate-800/90 p-2 rounded-2xl border border-slate-300 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRegistroSubTab('goteiras')}
                    className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2.5 cursor-pointer select-none ${
                      registroSubTab === 'goteiras'
                        ? 'bg-cyan-700 text-white shadow-md border-2 border-cyan-800 dark:bg-cyan-600 dark:border-cyan-500 ring-2 ring-cyan-500/30'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Layers size={16} className={registroSubTab === 'goteiras' ? 'text-white' : 'text-cyan-600 dark:text-cyan-400'} />
                    <span className="text-xs uppercase tracking-wide">Telhados e Goteiras</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      registroSubTab === 'goteiras' ? 'bg-cyan-900/60 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
                    }`}>
                      {records.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRegistroSubTab('pluviometro')}
                    className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2.5 cursor-pointer select-none ${
                      registroSubTab === 'pluviometro'
                        ? 'bg-blue-700 text-white shadow-md border-2 border-blue-800 dark:bg-blue-600 dark:border-blue-500 ring-2 ring-blue-500/30'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Droplets size={16} className={registroSubTab === 'pluviometro' ? 'text-white' : 'text-blue-600 dark:text-blue-400'} />
                    <span className="text-xs uppercase tracking-wide">Pluviometria e Clima</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      registroSubTab === 'pluviometro' ? 'bg-blue-900/60 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
                    }`}>
                      {registrosPluv.length}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-2 px-2 text-[11px] text-slate-500 dark:text-slate-400 font-bold">
                  <span className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse" />
                  <span>
                    {registroSubTab === 'goteiras' ? 'Inspeção e manutenção de telhado industrial' : 'Medições de chuva, previsão e matriz de impacto'}
                  </span>
                </div>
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
                  onSubVisaoChange={(visao) => setSubVisaoPluvBreadcrumb(visao)}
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
            isLogsUnlocked ? (
              <GoteirasLogsTab
                logs={logsData}
                records={records}
                isLoading={isLoadingLogs}
                onDeleteLog={handleDeleteLog}
                onClearLogs={handleClearLogs}
              />
            ) : (
              <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-none p-8 sm:p-12 shadow-md text-center max-w-lg mx-auto space-y-4 my-8">
                <div className="w-16 h-16 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 mx-auto flex items-center justify-center shadow-xs">
                  <Lock size={32} />
                </div>
                <div>
                  <h3 className="text-lg font-black uppercase text-slate-900 dark:text-white tracking-tight">
                    Histórico de Auditoria Protegido
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
                    O acesso aos registros de auditoria e auditoria do módulo exige autenticação pela senha de autorização de segurança.
                  </p>
                </div>
                <div className="pt-2 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('painel_analise')}
                    className="px-4 py-2 rounded-none border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Voltar ao Painel
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAuthModalOpenForLogs(true)}
                    className="px-5 py-2 rounded-none bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-black shadow-md cursor-pointer flex items-center gap-2"
                  >
                    <Lock size={14} />
                    <span>Digitar Senha de Autorização</span>
                  </button>
                </div>
              </div>
            )
          )}
        </div>

        {/* Modal de Senha para Acesso à Aba Log (Item 4) */}
        <GoteirasSenhaModal
          isOpen={isAuthModalOpenForLogs}
          onClose={() => setIsAuthModalOpenForLogs(false)}
          onSuccess={() => {
            setIsLogsUnlocked(true);
            setIsAuthModalOpenForLogs(false);
            notify.success('Acesso ao Histórico de Auditoria e Log autorizado com sucesso.');
          }}
          acaoNome="Acesso à Aba Log"
          descricao="Digite a senha de autorização do módulo para liberar a visualização do histórico de auditoria."
        />
      </ModuleContainer>

      {/* Botão de Ação Rápida Flutuante (+) Contextual e Direto (Itens 3, 6, 14, 19 e 21) */}
      {activeTab !== 'logs' && (
        <div className="fixed bottom-24 sm:bottom-8 right-5 sm:right-7 z-50 flex flex-col items-end gap-2 print:hidden">
          {/* Menu Flutuante Contextual do Painel de Análise */}
          {isPainelMenuOpen && activeTab === 'painel_analise' && (
            <>
              <div 
                className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-xs" 
                onClick={() => setIsPainelMenuOpen(false)} 
              />
              <div className="relative z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-2 mb-2 w-56 flex flex-col gap-1.5 animate-scale-in">
                <div className="px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800">
                  Criar Registro
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsPainelMenuOpen(false);
                    setEditingRecord(null);
                    setIsNovoModalOpen(true);
                  }}
                  className="w-full px-3 py-2 text-left rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-cyan-50 dark:hover:bg-cyan-950/40 hover:text-cyan-600 dark:hover:text-cyan-400 transition flex items-center gap-2 cursor-pointer"
                >
                  <div className="w-6 h-6 rounded-lg bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                    <CloudRain size={13} />
                  </div>
                  <span>Nova Goteira</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsPainelMenuOpen(false);
                    setIsNovoChuvaModalOpen(true);
                  }}
                  className="w-full px-3 py-2 text-left rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-600 dark:hover:text-blue-400 transition flex items-center gap-2 cursor-pointer"
                >
                  <div className="w-6 h-6 rounded-lg bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                    <Droplets size={13} />
                  </div>
                  <span>Novo Apontamento de Chuva</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsPainelMenuOpen(false);
                    setIsNovaSugestaoModalOpen(true);
                  }}
                  className="w-full px-3 py-2 text-left rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-amber-950/40 hover:text-amber-600 dark:hover:text-amber-400 transition flex items-center gap-2 cursor-pointer"
                >
                  <div className="w-6 h-6 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <Lightbulb size={13} />
                  </div>
                  <span>Nova Sugestão</span>
                </button>
              </div>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              if (activeTab === 'painel_analise') {
                setIsPainelMenuOpen(prev => !prev);
              } else if (activeTab === 'registro_goteiras') {
                if (registroSubTab === 'pluviometro') {
                  setIsNovoChuvaModalOpen(true);
                } else {
                  setEditingRecord(null);
                  setIsNovoModalOpen(true);
                }
              } else if (activeTab === 'sugestoes') {
                setIsNovaSugestaoModalOpen(true);
              }
            }}
            aria-label="Ação rápida"
            className={`w-14 h-14 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 active:scale-90 cursor-pointer text-white ring-4 hover:scale-105 z-50 ${
              activeTab === 'registro_goteiras' && registroSubTab === 'pluviometro'
                ? 'bg-blue-600 hover:bg-blue-500 shadow-blue-500/30 ring-blue-500/20'
                : activeTab === 'sugestoes'
                ? 'bg-amber-600 hover:bg-amber-500 shadow-amber-500/30 ring-amber-500/20'
                : activeTab === 'painel_analise' && isPainelMenuOpen
                ? 'bg-slate-800 hover:bg-slate-700 rotate-45 shadow-slate-900/30 ring-slate-700/20'
                : 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-500/30 ring-emerald-500/20'
            }`}
            title={
              activeTab === 'painel_analise'
                ? 'Criar (Goteira, Chuva ou Sugestão)'
                : activeTab === 'registro_goteiras' && registroSubTab === 'pluviometro'
                ? 'Novo Apontamento de Chuva'
                : activeTab === 'sugestoes'
                ? 'Nova Sugestão'
                : 'Nova Goteira'
            }
          >
            <Plus size={30} className="stroke-[2.5]" />
          </button>
        </div>
      )}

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

      <NovaSugestaoModal
        isOpen={isNovaSugestaoModalOpen}
        onClose={() => setIsNovaSugestaoModalOpen(false)}
        onSave={handleAddSugestao}
        onRegistrarLog={registrarLog}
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

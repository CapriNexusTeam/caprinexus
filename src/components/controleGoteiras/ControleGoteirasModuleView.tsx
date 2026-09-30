// src/components/controleGoteiras/ControleGoteirasModuleView.tsx
// Módulo de Controle de Goteiras em Telhados Industriais (Manutenção & Qualidade)

import React, { useState, useMemo } from 'react';
import { 
  CloudRain, 
  BarChart3, 
  Layers, 
  Droplets,
  FileSpreadsheet,
  History
} from 'lucide-react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabNav, TabItem } from '../ModuleTabNav';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { useNotify } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import { GoteiraRecord, GoteiraStatus, PluviometroRegistro, GoteiraLog, GoteiraLogAcao } from './types';
import { DEFAULT_GOTEIRAS_RECORDS, DEFAULT_PLUVIOMETRO_REGISTROS } from './mockData';

// Tabs
import { GoteirasDashboardTab } from './tabs/GoteirasDashboardTab';
import { GoteirasRegistroTab } from './tabs/GoteirasRegistroTab';
import { GoteirasPluviometroTab } from './tabs/GoteirasPluviometroTab';
import { GoteirasPlanilhaTab } from './tabs/GoteirasPlanilhaTab';
import { GoteirasLogsTab } from './tabs/GoteirasLogsTab';

// Modais
import { NovaGoteiraModal } from './components/NovaGoteiraModal';
import { ImportarGoteirasExcelModal } from './components/ImportarGoteirasExcelModal';
import { GoteirasRelatorioModal } from './components/GoteirasRelatorioModal';

export type GoteirasTabKey = 'painel_analise' | 'registro_goteiras' | 'pluviometro' | 'planilha' | 'logs';

export const ControleGoteirasModuleView: React.FC = () => {
  const { notify } = useNotify();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<GoteirasTabKey>('painel_analise');

  // Modais
  const [isNovoModalOpen, setIsNovoModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<GoteiraRecord | null>(null);
  const [isImportarModalOpen, setIsImportarModalOpen] = useState(false);
  const [isRelatorioModalOpen, setIsRelatorioModalOpen] = useState(false);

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

  // Sincronização em tempo real das Goteiras no Firestore com carga instantânea (0ms)
  const {
    data: records,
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
    data: registrosPluv,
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
    data: logsData,
    loading: isLoadingLogs,
    addDoc: addLogDoc,
    deleteDoc: deleteLogDoc,
    batchDelete: batchDeleteLogs
  } = useFirestoreCollection<GoteiraLog>('controle_goteiras_logs', {
    orderByField: 'dataHora',
    orderDirection: 'desc',
    initialData: []
  });

  // Helper para registrar log de auditoria
  const registrarLog = async (
    acao: GoteiraLogAcao,
    titulo: string,
    goteiraId?: string,
    detalhes?: any
  ) => {
    try {
      const id = `LOG-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const usuarioNome = user?.username || user?.email || 'Operador';
      const logEntry: GoteiraLog = {
        id,
        acao,
        titulo,
        usuario: usuarioNome,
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

  // Navegação do Dashboard para o Registro com Filtro
  const handleNavigateToRegistro = (filtroLocal?: string, filtroStatus?: string) => {
    setDashboardPreFilterLocal(filtroLocal);
    setDashboardPreFilterStatus(filtroStatus);
    setActiveTab('registro_goteiras');
  };

  // Contagem de auditoria: no mínimo a quantidade de registros atuais ou o total gravado no banco de logs
  const totalLogsCount = Math.max(logsData.length, records.length);

  const tabs: TabItem[] = [
    { id: 'painel_analise', label: '1. Painel de Análise', icon: BarChart3 },
    { id: 'registro_goteiras', label: '2. Registro de Goteiras', icon: Layers, badge: records.length },
    { id: 'pluviometro', label: '3. Pluviômetro e Clima', icon: Droplets, badge: registrosPluv.length },
    { id: 'planilha', label: '4. Planilha', icon: FileSpreadsheet, badge: records.length },
    { id: 'logs', label: '5. Logs do Sistema', icon: History, badge: totalLogsCount },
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

        {/* Barra de Navegação de Abas */}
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
              onDeleteRecord={handleDeleteRecord}
              onBatchDelete={handleBatchDelete}
              onToggleStatus={handleToggleStatus}
              onBatchSetStatus={handleBatchSetStatus}
              isLoading={isLoading}
              initialLocalFilter={dashboardPreFilterLocal}
              initialStatusFilter={dashboardPreFilterStatus}
            />
          )}

          {activeTab === 'pluviometro' && (
            <GoteirasPluviometroTab
              registrosPluv={registrosPluv}
              recordsGoteiras={records}
              onAddPluv={handleAddPluv}
              onUpdatePluv={handleUpdatePluv}
              onDeletePluv={handleDeletePluv}
              isLoadingPluv={isLoadingPluv}
            />
          )}

          {activeTab === 'planilha' && (
            <GoteirasPlanilhaTab
              records={records}
              onOpenImportarModal={() => setIsImportarModalOpen(true)}
              onOpenRelatorioModal={() => setIsRelatorioModalOpen(true)}
              onRegistrarLog={(acao, titulo, detalhes) => {
                registrarLog(acao, titulo, undefined, detalhes);
              }}
              isLoading={isLoading}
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

      <ImportarGoteirasExcelModal
        isOpen={isImportarModalOpen}
        onClose={() => setIsImportarModalOpen(false)}
        onImportSuccess={handleImportRecords}
        currentCount={records.length}
        existingIds={records.map(r => r.id)}
      />

      <GoteirasRelatorioModal
        isOpen={isRelatorioModalOpen}
        onClose={() => setIsRelatorioModalOpen(false)}
        records={records}
      />
    </div>
  );
};

export default ControleGoteirasModuleView;

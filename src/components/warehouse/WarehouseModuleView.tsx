import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabNav, TabItem, resetModuleScroll } from '../ModuleTabNav';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ProductionEntry, WarehouseSugestao, WarehouseLog, WarehouseLogAcao } from '../../types';
import * as firebaseService from '../../services/firebaseService';
import { 
  loadStoredProductionEntries, 
  saveStoredProductionEntries,
  sanitizeProductionEntries
} from '../../services/warehouseData';
import { WarehouseDailyEntryTab } from './WarehouseDailyEntryTab';
import { WarehouseDashboardTab } from './WarehouseDashboardTab';
import { WarehouseGlpIntegrationTab } from './WarehouseGlpIntegrationTab';
import { WarehouseSugestoesTab } from './tabs/WarehouseSugestoesTab';
import { WarehouseLogsTab } from './tabs/WarehouseLogsTab';
import { WarehouseFechamentoDiarioModal } from './WarehouseFechamentoDiarioModal';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { useAuth } from '../../context/AuthContext';
import { GlpExchangeRecord } from '../glp/types';
import { AssetRecord } from '../inventarioPatrimonial/types';
import { GlpEquipmentInfo, DEFAULT_EQUIPMENTS } from './utils/glpIntegrationUtils';
import { 
  ClipboardList, 
  LayoutDashboard, 
  FileSpreadsheet,
  Plus,
  PlusCircle,
  Calculator,
  Clock,
  Flame,
  Lightbulb,
  History,
  CalendarCheck
} from 'lucide-react';

interface WarehouseModuleViewProps {
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

export type WarehouseSubTab = 'dashboard' | 'daily_entry' | 'indicadores_glp' | 'sugestoes' | 'logs';

export const WarehouseModuleView: React.FC<WarehouseModuleViewProps> = ({ addNotification }) => {
  // Get today's local date YYYY-MM-DD
  const getTodayStr = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Active Tab - Always starts on 'dashboard' (Dashboard de Produção) upon entering
  const [activeSubTab, setActiveSubTab] = useState<WarehouseSubTab>('dashboard');

  // Purge any legacy session key on mount
  useEffect(() => {
    try {
      sessionStorage.removeItem('talos_warehouse_active_subtab');
    } catch (_) {}
  }, []);

  const handleSubTabChange = (tab: WarehouseSubTab) => {
    setActiveSubTab(tab);
  };

  // Shared Global Filters
  const [selectedDate, setSelectedDate] = useState<string>(getTodayStr());
  const selectedDateRef = useRef<string>(selectedDate);
  selectedDateRef.current = selectedDate;
  const hasUserPickedDateRef = useRef<boolean>(false);

  const handleSelectedDateChange = (nextDate: string) => {
    hasUserPickedDateRef.current = true;
    setSelectedDate(nextDate);
  };

  // Central Production Entries State - Loaded from LocalStorage or empty by default
  const [entries, setEntries] = useState<ProductionEntry[]>(() => {
    return loadStoredProductionEntries();
  });

  useEffect(() => {
    if (entries.length === 0 || hasUserPickedDateRef.current) return;
    if (entries.some(e => e.data === selectedDateRef.current)) return;
    const maxDate = entries.reduce((max, e) => (e.data && e.data > max ? e.data : max), '');
    if (maxDate) {
      setSelectedDate(maxDate);
    }
  }, [entries]);

  // Dados de GLP sincronizados em tempo real no Cloud Firestore
  const { data: glpRecords } = useFirestoreCollection<GlpExchangeRecord>('consumo_glp', {
    orderByField: 'data',
    orderDirection: 'desc',
  });

  // Equipamentos de GLP salvos localmente
  const [glpEquipments] = useState<GlpEquipmentInfo[]>(() => {
    try {
      const saved = localStorage.getItem('talos_glp_equipments');
      if (saved) return JSON.parse(saved);
    } catch {}
    return DEFAULT_EQUIPMENTS;
  });

  // Ativos de Patrimônio sincronizados do Firestore (busca de empilhadeiras sem duplicidade de cadastro)
  const { data: patrimonioAssets } = useFirestoreCollection<AssetRecord>('inventario_patrimonial');

  // Guard: prevents subscription from overwriting data right after an in-flight local mutation
  const localWriteGuardRef = useRef<number>(0);
  const setLocalWriteGuard = () => { localWriteGuardRef.current = Date.now(); };
  const entriesRef = useRef<ProductionEntry[]>(entries);
  entriesRef.current = entries;

  // Real-time cloud sync across all browsers and devices
  useEffect(() => {
    const unsub = firebaseService.getProductionEntriesSubscription((cloudEntries) => {
      // Skip subscription updates briefly after a confirmed write to avoid transient race
      if (Date.now() - localWriteGuardRef.current < 3000) return;

      if (Array.isArray(cloudEntries)) {
        // Servidor é a fonte única da verdade (inclusive quando vazio -> 0 registros, sem ressuscitar cache antigo)
        const sanitizedCloud = cloudEntries.length > 0 ? sanitizeProductionEntries(cloudEntries) : [];
        setEntries(sanitizedCloud);
        saveStoredProductionEntries(sanitizedCloud);

        if (cloudEntries.length > 0) {
          const misclassified = sanitizedCloud.filter((item, idx) => {
            const raw = cloudEntries[idx];
            return raw && (raw.tipoOperacao !== item.tipoOperacao || raw.clienteTerceiro !== item.clienteTerceiro);
          });
          if (misclassified.length > 0) {
            firebaseService.batchSaveProductionEntriesToCloud(misclassified).catch(console.warn);
          }
        }
      }
    });

    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  // Listen to cross-module data updates (e.g. restoration from Recycle Bin)
  useEffect(() => {
    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (!customEvent.detail || customEvent.detail.module === 'warehouse') {
        const stored = loadStoredProductionEntries();
        if (Array.isArray(stored)) {
          setEntries(stored);
        }
      }
    };
    window.addEventListener('talos_data_updated', handleUpdate);
    return () => window.removeEventListener('talos_data_updated', handleUpdate);
  }, []);

  // Auth context for logging user identity
  const { user } = useAuth();

  // Modal open state for New Production Entry & Daily Closing
  const [isNewEntryModalOpen, setIsNewEntryModalOpen] = useState<boolean>(false);
  const [isFechamentoModalOpen, setIsFechamentoModalOpen] = useState<boolean>(false);
  const [isFloatingMenuOpen, setIsFloatingMenuOpen] = useState<boolean>(false);
  const [newEntryModalInitialTab, setNewEntryModalInitialTab] = useState<'form' | 'calculator' | 'meta' | 'jornada'>('form');

  // Sincronização em tempo real das Sugestões no Firestore (com cache local)
  const {
    data: rawSugestoes,
    loading: isLoadingSugestoes,
    addDoc: addSugestaoDoc,
    updateDoc: updateSugestaoDoc,
    deleteDoc: deleteSugestaoDoc,
  } = useFirestoreCollection<WarehouseSugestao>('warehouse_sugestoes', {
    orderByField: 'dataHoraIso',
    orderDirection: 'desc',
    initialData: []
  });

  const [localSugestoes, setLocalSugestoes] = useState<WarehouseSugestao[]>(() => {
    try {
      const saved = localStorage.getItem('talos_warehouse_sugestoes_v1');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const sugestoes = useMemo(() => {
    if (rawSugestoes && rawSugestoes.length > 0) return rawSugestoes;
    return localSugestoes;
  }, [rawSugestoes, localSugestoes]);

  useEffect(() => {
    if (rawSugestoes && rawSugestoes.length > 0) {
      localStorage.setItem('talos_warehouse_sugestoes_v1', JSON.stringify(rawSugestoes));
    }
  }, [rawSugestoes]);

  // Sincronização em tempo real dos Logs de Auditoria no Firestore (com cache local)
  const {
    data: rawLogsData,
    loading: isLoadingLogs,
    addDoc: addLogDoc,
    deleteDoc: deleteLogDoc,
    batchDelete: batchDeleteLogs
  } = useFirestoreCollection<WarehouseLog>('warehouse_logs', {
    orderByField: 'dataHora',
    orderDirection: 'desc',
    initialData: []
  });

  const [localLogs, setLocalLogs] = useState<WarehouseLog[]>(() => {
    try {
      const saved = localStorage.getItem('talos_warehouse_logs_v1');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const logs = useMemo(() => {
    if (rawLogsData && rawLogsData.length > 0) return rawLogsData;
    return localLogs;
  }, [rawLogsData, localLogs]);

  useEffect(() => {
    if (rawLogsData && rawLogsData.length > 0) {
      localStorage.setItem('talos_warehouse_logs_v1', JSON.stringify(rawLogsData));
    }
  }, [rawLogsData]);

  // Helper centralizado para registrar log de auditoria operacional
  const registrarLog = async (
    acao: WarehouseLogAcao,
    titulo: string,
    detalhes?: string,
    entidade?: string,
    entidadeId?: string
  ) => {
    try {
      const id = `LOG-ARM-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const logEntry: WarehouseLog = {
        id,
        dataHora: new Date().toISOString(),
        usuario: user?.username || user?.email?.split('@')[0] || 'Wilian',
        acao,
        titulo,
        detalhes,
        entidade,
        entidadeId
      };

      setLocalLogs(prev => {
        const next = [logEntry, ...prev].slice(0, 500);
        try {
          localStorage.setItem('talos_warehouse_logs_v1', JSON.stringify(next));
        } catch {}
        return next;
      });

      if (addLogDoc) {
        await addLogDoc(logEntry, id);
      }
    } catch (e) {
      console.warn('Erro ao registrar log de auditoria do armazém:', e);
    }
  };

  // Handlers para Sugestões de Chão de Fábrica
  const handleAddSugestao = async (sugestaoData: Omit<WarehouseSugestao, 'id'> & { id?: string }) => {
    const id = sugestaoData.id || `SUG-ARM-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const fullSugestao: WarehouseSugestao = {
      ...sugestaoData,
      id
    };
    setLocalSugestoes(prev => {
      const updated = [fullSugestao, ...prev];
      localStorage.setItem('talos_warehouse_sugestoes_v1', JSON.stringify(updated));
      return updated;
    });
    if (addSugestaoDoc) {
      await addSugestaoDoc(fullSugestao, id);
    }
    await registrarLog(
      'SUGESTAO',
      `Nova sugestão registrada: "${fullSugestao.titulo}"`,
      `Setor: ${fullSugestao.setor} | Autor: ${fullSugestao.autorNome}`,
      'warehouse_sugestao',
      id
    );
  };

  const handleUpdateSugestao = async (id: string, updates: Partial<WarehouseSugestao>) => {
    setLocalSugestoes(prev => {
      const updated = prev.map(s => s.id === id ? { ...s, ...updates } : s);
      localStorage.setItem('talos_warehouse_sugestoes_v1', JSON.stringify(updated));
      return updated;
    });
    if (updateSugestaoDoc) {
      await updateSugestaoDoc(id, updates);
    }
    await registrarLog(
      'SUGESTAO',
      `Sugestão atualizada (#${id})`,
      `Status: ${updates.status || 'Modificada'}${updates.respostaAdmin ? ` | Resposta registrada` : ''}`,
      'warehouse_sugestao',
      id
    );
  };

  const handleDeleteSugestao = async (id: string) => {
    const item = sugestoes.find(s => s.id === id);
    setLocalSugestoes(prev => {
      const updated = prev.filter(s => s.id !== id);
      localStorage.setItem('talos_warehouse_sugestoes_v1', JSON.stringify(updated));
      return updated;
    });
    if (deleteSugestaoDoc) {
      await deleteSugestaoDoc(id);
    }
    await registrarLog(
      'EXCLUSAO',
      `Sugestão excluída: "${item?.titulo || id}"`,
      `Setor: ${item?.setor || '-'}`,
      'warehouse_sugestao',
      id
    );
  };

  // Handlers para Logs de Auditoria
  const handleDeleteLog = async (id: string) => {
    setLocalLogs(prev => {
      const updated = prev.filter(l => l.id !== id);
      localStorage.setItem('talos_warehouse_logs_v1', JSON.stringify(updated));
      return updated;
    });
    if (deleteLogDoc) {
      await deleteLogDoc(id);
    }
  };

  const handleClearLogs = async () => {
    if (batchDeleteLogs && logs.length > 0) {
      await batchDeleteLogs(logs.map(l => l.id));
    }
    setLocalLogs([]);
    localStorage.removeItem('talos_warehouse_logs_v1');
  };

  // Sync to LocalStorage on changes
  useEffect(() => {
    saveStoredProductionEntries(entries);
  }, [entries]);

  const handleAddEntry = async (entryData: Omit<ProductionEntry, 'id'>) => {
    setLocalWriteGuard();
    const previous = entriesRef.current;
    const newEntry: ProductionEntry = {
      ...entryData,
      id: `prod-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    };
    const updated = [newEntry, ...previous];
    setEntries(updated);
    saveStoredProductionEntries(updated);

    try {
      await firebaseService.saveProductionEntryToCloud(newEntry);
      registrarLog(
        'CRIACAO',
        `Novo apontamento: ${newEntry.setor || 'Armazém'} (${newEntry.qtddSacas || 0} sacas)`,
        `Tipo: ${newEntry.tipoOperacao || 'Normal'} | Data: ${newEntry.data}`,
        'production_entry',
        newEntry.id
      );
      try {
        window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'warehouse' } }));
      } catch (_) {}
      if (addNotification) {
        addNotification('Apontamento de produção registrado com sucesso!', 'success');
      }
    } catch (err: any) {
      setEntries(previous);
      saveStoredProductionEntries(previous);
      if (addNotification) {
        addNotification(`Erro ao salvar apontamento no servidor: ${err?.message || 'verifique sua conexão'}.`, 'error');
      }
    }
  };

  const handleUpdateEntry = async (updatedEntry: ProductionEntry) => {
    setLocalWriteGuard();
    const previous = entriesRef.current;
    const updated = previous.map(e => e.id === updatedEntry.id ? updatedEntry : e);
    setEntries(updated);
    saveStoredProductionEntries(updated);

    try {
      await firebaseService.saveProductionEntryToCloud(updatedEntry);
      registrarLog(
        'EDICAO',
        `Apontamento atualizado: ${updatedEntry.setor || 'Armazém'} (${updatedEntry.qtddSacas || 0} sacas)`,
        `ID: ${updatedEntry.id} | Data: ${updatedEntry.data}`,
        'production_entry',
        updatedEntry.id
      );
      try {
        window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'warehouse' } }));
      } catch (_) {}
      if (addNotification) {
        addNotification('Apontamento atualizado com sucesso!', 'success');
      }
    } catch (err: any) {
      setEntries(previous);
      saveStoredProductionEntries(previous);
      if (addNotification) {
        addNotification(`Erro ao atualizar apontamento no servidor: ${err?.message || 'verifique sua conexão'}.`, 'error');
      }
    }
  };

  const handleDeleteEntry = async (id: string) => {
    setLocalWriteGuard();
    const previous = entriesRef.current;
    const itemToDelete = previous.find(e => e.id === id);
    const updated = previous.filter(e => e.id !== id);
    setEntries(updated);
    saveStoredProductionEntries(updated);

    try {
      await firebaseService.deleteProductionEntryFromCloud(id, itemToDelete);
      registrarLog(
        'EXCLUSAO',
        `Apontamento excluído: ${itemToDelete?.setor || 'Armazém'} (${itemToDelete?.qtddSacas || 0} sacas)`,
        `ID: ${id} | Data: ${itemToDelete?.data || '-'}`,
        'production_entry',
        id
      );
      try {
        window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'warehouse' } }));
      } catch (_) {}
    } catch (err: any) {
      setEntries(previous);
      saveStoredProductionEntries(previous);
      if (addNotification) {
        addNotification(`Falha ao excluir apontamento no servidor: ${err?.message || 'operação revertida'}.`, 'error');
      }
    }
  };

  const handleBatchSaveEntries = async (newOrUpdated: ProductionEntry[], deletedIds: string[] = []) => {
    setLocalWriteGuard();
    const previous = entriesRef.current;
    let copy = [...previous];
    const deletedItems: ProductionEntry[] = [];
    if (deletedIds.length > 0) {
      deletedIds.forEach(id => {
        const found = copy.find(e => e.id === id);
        if (found) deletedItems.push(found);
      });
      copy = copy.filter(e => !deletedIds.includes(e.id));
    }
    for (const item of newOrUpdated) {
      const idx = copy.findIndex(e => e.id === item.id);
      if (idx >= 0) {
        copy[idx] = item;
      } else {
        copy.unshift(item);
      }
    }
    setEntries(copy);
    saveStoredProductionEntries(copy);

    try {
      if (deletedItems.length > 0) {
        await firebaseService.batchDeleteProductionEntriesFromCloud(deletedItems);
      }
      if (newOrUpdated.length > 0) {
        await firebaseService.batchSaveProductionEntriesToCloud(newOrUpdated);
      }
      registrarLog(
        'EDICAO',
        `Lote de produção atualizado (${newOrUpdated.length} salvos, ${deletedIds.length} removidos)`,
        `Mutações em lote salvas no banco de dados.`
      );
      try {
        window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'warehouse' } }));
      } catch (_) {}
    } catch (err: any) {
      setEntries(previous);
      saveStoredProductionEntries(previous);
      if (addNotification) {
        addNotification(`Erro ao salvar lote no servidor: ${err?.message || 'operação revertida'}.`, 'error');
      }
    }
  };

  const handleBatchDeleteEntries = async (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    setLocalWriteGuard();
    const previous = entriesRef.current;
    const toDelete = previous.filter(e => ids.includes(e.id));
    const updated = previous.filter(e => !ids.includes(e.id));
    setEntries(updated);
    saveStoredProductionEntries(updated);

    try {
      await firebaseService.batchDeleteProductionEntriesFromCloud(toDelete);
      registrarLog(
        'EXCLUSAO',
        `Exclusão em lote (${ids.length} apontamentos removidos)`,
        `IDs excluídos definitivamente do armazém.`
      );
      try {
        window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'warehouse' } }));
      } catch (_) {}
      if (addNotification) {
        addNotification(`${ids.length} apontamentos excluídos definitivamente!`, 'info');
      }
    } catch (err: any) {
      setEntries(previous);
      saveStoredProductionEntries(previous);
      if (addNotification) {
        addNotification(`Falha na exclusão em lote no servidor: ${err?.message || 'operação revertida'}.`, 'error');
      }
    }
  };

  // Zerar Registros Operacionais de Teste (Limpeza para Início de Produção Oficial)
  const handleResetAllEntries = async () => {
    setLocalWriteGuard();
    try {
      if (entries.length > 0) {
        const chunkSize = 400;
        for (let i = 0; i < entries.length; i += chunkSize) {
          const chunk = entries.slice(i, i + chunkSize);
          await firebaseService.batchDeleteProductionEntriesFromCloud(chunk);
        }
      }
      setEntries([]);
      saveStoredProductionEntries([]);
      await registrarLog(
        'EXCLUSAO',
        'Banco operacional zerado',
        'Todos os registros de produção foram limpos para início de operação oficial.'
      );
      try {
        window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'warehouse' } }));
      } catch (_) {}
      if (addNotification) {
        addNotification('Banco operacional zerado com sucesso! Todos os registros de teste foram removidos para início oficial.', 'success');
      }
    } catch (err: any) {
      console.error('Erro ao zerar registros operacionais:', err);
      if (addNotification) {
        addNotification(`Erro ao zerar registros: ${err?.message || 'Falha de comunicação'}`, 'error');
      }
      throw err;
    }
  };

  // Importação Especializada da Planilha Oficial de Produção
  const handleImportEntries = async (newEntries: ProductionEntry[], mode: 'append' | 'replace' = 'append') => {
    setLocalWriteGuard();
    try {
      if (mode === 'replace' && entries.length > 0) {
        const chunkSize = 400;
        for (let i = 0; i < entries.length; i += chunkSize) {
          const chunk = entries.slice(i, i + chunkSize);
          await firebaseService.batchDeleteProductionEntriesFromCloud(chunk);
        }
        setEntries(newEntries);
        saveStoredProductionEntries(newEntries);
      } else {
        setEntries(prev => {
          let copy = [...prev];
          for (const item of newEntries) {
            const idx = copy.findIndex(e => e.id === item.id);
            if (idx >= 0) {
              copy[idx] = item;
            } else {
              copy.unshift(item);
            }
          }
          saveStoredProductionEntries(copy);
          return copy;
        });
      }

      // Salva no Firestore em lotes de até 400 itens
      const chunkSize = 400;
      for (let i = 0; i < newEntries.length; i += chunkSize) {
        const chunk = newEntries.slice(i, i + chunkSize);
        await firebaseService.batchSaveProductionEntriesToCloud(chunk);
      }

      await registrarLog(
        'IMPORTACAO',
        `Planilha de produção importada (${newEntries.length} itens)`,
        `Modo: ${mode === 'replace' ? 'Substituição total' : 'Acréscimo'}`
      );

      try {
        window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'warehouse' } }));
      } catch (_) {}

      if (addNotification) {
        addNotification(
          `Importação concluída: ${newEntries.length} apontamentos ${mode === 'replace' ? 'substituídos' : 'adicionados'} com sucesso no banco de dados!`,
          'success'
        );
      }
    } catch (err: any) {
      console.error('Erro na importação em lote de produção:', err);
      if (addNotification) {
        addNotification(`Erro ao importar planilha: ${err?.message || 'Falha ao salvar no banco'}`, 'error');
      }
      throw err;
    }
  };

  const tabs: TabItem[] = [
    { id: 'dashboard', label: 'Dashboard de Produção', icon: LayoutDashboard },
    { id: 'daily_entry', label: 'Registros Diários', icon: ClipboardList, badge: entries.length },
    { id: 'indicadores_glp', label: 'Produtividade e GLP', icon: Flame },
    { id: 'sugestoes', label: 'Sugestões', icon: Lightbulb, badge: sugestoes.filter(s => s.status === 'PENDENTE' || s.status === 'Pendente').length || undefined },
    { id: 'logs', label: 'Logs', icon: History, badge: logs.length || undefined },
  ];

  return (
    <div className="relative min-h-screen bg-slate-100 dark:bg-slate-950">
      <ModuleContainer className="relative z-10">
        <ModuleBanner
          title="Boletim Diário"
          subtitle="Registros operacionais diários, consolidação de sacas, produtividade por equipe e relatórios executivos."
          badgeText={`${entries.length} Registros`}
          icon={<FileSpreadsheet size={24} />}
          themeColor="emerald"
          backgroundImage="/boletim_producao_bg.jpg?v=1"
        />

      <ModuleTabNav
        tabs={tabs}
        activeTab={activeSubTab}
        onChange={handleSubTabChange}
        themeColor="emerald"
      />

      {/* Active SubTab Component */}
      {activeSubTab === 'daily_entry' && (
        <WarehouseDailyEntryTab
          entries={entries}
          glpRecords={glpRecords || []}
          glpEquipments={glpEquipments}
          patrimonioAssets={patrimonioAssets || []}
          onAddEntry={handleAddEntry}
          onUpdateEntry={handleUpdateEntry}
          onDeleteEntry={handleDeleteEntry}
          onBatchSaveEntries={handleBatchSaveEntries}
          onBatchDeleteEntries={handleBatchDeleteEntries}
          onImportEntries={handleImportEntries}
          onResetAllEntries={handleResetAllEntries}
          selectedDate={selectedDate}
          setSelectedDate={handleSelectedDateChange}
          addNotification={addNotification}
          isNewEntryModalOpen={isNewEntryModalOpen}
          setIsNewEntryModalOpen={setIsNewEntryModalOpen}
          initialModalTab={newEntryModalInitialTab}
        />
      )}

      {activeSubTab === 'indicadores_glp' && (
        <WarehouseGlpIntegrationTab
          entries={entries}
          glpRecords={glpRecords || []}
          glpEquipments={glpEquipments}
          patrimonioAssets={patrimonioAssets || []}
          selectedDate={selectedDate}
          onDateChange={handleSelectedDateChange}
        />
      )}

      {activeSubTab === 'dashboard' && (
        <WarehouseDashboardTab
          entries={entries}
          selectedDate={selectedDate}
          onDateChange={handleSelectedDateChange}
          onOpenFechamentoModal={() => setIsFechamentoModalOpen(true)}
        />
      )}

      {activeSubTab === 'sugestoes' && (
        <WarehouseSugestoesTab
          sugestoes={sugestoes}
          onAddSugestao={handleAddSugestao}
          onUpdateSugestao={handleUpdateSugestao}
          onDeleteSugestao={handleDeleteSugestao}
          isLoading={isLoadingSugestoes}
          onRegistrarLog={registrarLog}
        />
      )}

      {activeSubTab === 'logs' && (
        <WarehouseLogsTab
          logs={logs}
          isLoading={isLoadingLogs}
          onDeleteLog={handleDeleteLog}
          onClearLogs={handleClearLogs}
          onRegistrarLog={(log) => registrarLog(log.acao, log.titulo, log.detalhes, log.entidade, log.entidadeId)}
        />
      )}

      {/* Modal Executivo de Fechamento Diário em 1 Clique (WhatsApp / PDF / Excel) */}
      <WarehouseFechamentoDiarioModal
        isOpen={isFechamentoModalOpen}
        onClose={() => setIsFechamentoModalOpen(false)}
        selectedDate={selectedDate}
        onDateChange={setSelectedDate}
        entries={entries}
        glpRecords={glpRecords || []}
        onRegistrarLog={(acao, titulo, detalhes) => registrarLog(acao, titulo, detalhes, 'warehouse_fechamento', selectedDate)}
      />

      {/* Botão Flutuante + Novo Registro (CA-01) */}
      <div className="fixed bottom-24 sm:bottom-8 right-5 sm:right-7 z-50 flex flex-col items-end gap-2 print:hidden">
        {/* Menu Flutuante Contextual de Novo Registro */}
        {isFloatingMenuOpen && (
          <>
            <div 
              className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-xs" 
              onClick={() => setIsFloatingMenuOpen(false)} 
            />
            <div className="relative z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-2 mb-2 w-64 flex flex-col gap-1.5 animate-scale-in">
              <div className="px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800">
                Novo Boletim Diário
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsFloatingMenuOpen(false);
                  setNewEntryModalInitialTab('form');
                  setActiveSubTab('daily_entry');
                  setIsNewEntryModalOpen(true);
                  resetModuleScroll();
                }}
                className="w-full px-3 py-2 text-left rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-600 dark:hover:text-emerald-400 transition flex items-center gap-2.5 cursor-pointer"
              >
                <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <ClipboardList size={15} />
                </div>
                <div className="flex flex-col">
                  <span className="font-bold">Formulário</span>
                  <span className="text-[10px] text-slate-400 font-normal">Apontamento de lotes e sacas</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsFloatingMenuOpen(false);
                  setNewEntryModalInitialTab('calculator');
                  setActiveSubTab('daily_entry');
                  setIsNewEntryModalOpen(true);
                  resetModuleScroll();
                }}
                className="w-full px-3 py-2 text-left rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-teal-50 dark:hover:bg-teal-950/40 hover:text-teal-600 dark:hover:text-teal-400 transition flex items-center gap-2.5 cursor-pointer"
              >
                <div className="w-7 h-7 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                  <Calculator size={15} />
                </div>
                <div className="flex flex-col">
                  <span className="font-bold">Calculadora</span>
                  <span className="text-[10px] text-slate-400 font-normal">Cálculo de horas e sacas/h</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsFloatingMenuOpen(false);
                  setNewEntryModalInitialTab('jornada');
                  setActiveSubTab('daily_entry');
                  setIsNewEntryModalOpen(true);
                  resetModuleScroll();
                }}
                className="w-full px-3 py-2 text-left rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-purple-50 dark:hover:bg-purple-950/40 hover:text-purple-600 dark:hover:text-purple-400 transition flex items-center gap-2.5 cursor-pointer"
              >
                <div className="w-7 h-7 rounded-lg bg-purple-500/15 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                  <Clock size={15} />
                </div>
                <div className="flex flex-col">
                  <span className="font-bold">Jornada</span>
                  <span className="text-[10px] text-slate-400 font-normal">Turnos, horários e equipe</span>
                </div>
              </button>
            </div>
          </>
        )}

        <button
          type="button"
          onClick={() => setIsFloatingMenuOpen(prev => !prev)}
          aria-label="Novo Registro"
          className={`w-14 h-14 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 active:scale-90 cursor-pointer text-white ring-4 hover:scale-105 z-50 ${
            isFloatingMenuOpen
              ? 'bg-slate-800 hover:bg-slate-700 rotate-45 shadow-slate-900/30 ring-slate-700/20'
              : 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-500/30 ring-emerald-500/20'
          }`}
          title="Novo Registro (+)"
        >
          <Plus size={30} className="stroke-[2.5]" />
        </button>
      </div>
      </ModuleContainer>
    </div>
  );
};

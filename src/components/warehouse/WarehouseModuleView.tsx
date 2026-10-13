import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabNav, TabItem, resetModuleScroll } from '../ModuleTabNav';
import React, { useState, useEffect, useRef } from 'react';
import { ProductionEntry } from '../../types';
import * as firebaseService from '../../services/firebaseService';
import { 
  loadStoredProductionEntries, 
  saveStoredProductionEntries,
  sanitizeProductionEntries
} from '../../services/warehouseData';
import { WarehouseDailyEntryTab } from './WarehouseDailyEntryTab';
import { WarehouseDashboardTab } from './WarehouseDashboardTab';
import { WarehouseResumoZeroTab } from './WarehouseResumoZeroTab';
import { WarehouseReportsTab } from './WarehouseReportsTab';
import { WarehouseGlpIntegrationTab } from './WarehouseGlpIntegrationTab';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { GlpExchangeRecord } from '../glp/types';
import { AssetRecord } from '../inventarioPatrimonial/types';
import { GlpEquipmentInfo, DEFAULT_EQUIPMENTS } from './utils/glpIntegrationUtils';
import { 
  ClipboardList, 
  LayoutDashboard, 
  TableProperties, 
  FileText,
  FileSpreadsheet,
  PlusCircle,
  Flame
} from 'lucide-react';

interface WarehouseModuleViewProps {
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

export type WarehouseSubTab = 'dashboard' | 'daily_entry' | 'indicadores_glp' | 'resumo_zero' | 'reports';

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

  // Central Production Entries State - Loaded from LocalStorage or empty by default
  const [entries, setEntries] = useState<ProductionEntry[]>(() => {
    return loadStoredProductionEntries();
  });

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

  // Guard: prevents Firestore subscription from overwriting data right after a local mutation
  const localWriteGuardRef = useRef<number>(0);
  const setLocalWriteGuard = () => { localWriteGuardRef.current = Date.now(); };

  // Real-time Firestore sync across all browsers and devices
  useEffect(() => {
    const unsub = firebaseService.getProductionEntriesSubscription((cloudEntries) => {
      // Skip Firestore updates for 3s after a local write to avoid data resurrection
      if (Date.now() - localWriteGuardRef.current < 3000) return;

      if (Array.isArray(cloudEntries)) {
        if (cloudEntries.length > 0) {
          // Cloud Firestore é a única fonte da verdade oficial do TALOS (com sanitização inteligente de operação)
          const sanitizedCloud = sanitizeProductionEntries(cloudEntries);
          setEntries(sanitizedCloud);
          saveStoredProductionEntries(sanitizedCloud);

          // Auto-correção no banco para registros pré-existentes que foram marcados incorretamente como Terceiro
          const misclassified = sanitizedCloud.filter((item, idx) => {
            const raw = cloudEntries[idx];
            return raw && (raw.tipoOperacao !== item.tipoOperacao || raw.clienteTerceiro !== item.clienteTerceiro);
          });
          if (misclassified.length > 0) {
            firebaseService.batchSaveProductionEntriesToCloud(misclassified).catch(console.warn);
          }
        } else {
          // Se o Firestore estiver vazio mas o usuário possuir dados locais válidos, sobe para o Firestore para persistência global
          const local = loadStoredProductionEntries();
          if (local && local.length > 0) {
            const sanitizedLocal = sanitizeProductionEntries(local);
            firebaseService.batchSaveProductionEntriesToCloud(sanitizedLocal).catch(console.warn);
          } else {
            setEntries([]);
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

  // Modal open state for New Production Entry
  const [isNewEntryModalOpen, setIsNewEntryModalOpen] = useState<boolean>(false);

  // Sync to LocalStorage on changes
  useEffect(() => {
    saveStoredProductionEntries(entries);
  }, [entries]);

  const handleAddEntry = (entryData: Omit<ProductionEntry, 'id'>) => {
    setLocalWriteGuard();
    const newEntry: ProductionEntry = {
      ...entryData,
      id: `prod-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    };
    setEntries(prev => {
      const updated = [newEntry, ...prev];
      saveStoredProductionEntries(updated);
      return updated;
    });
    firebaseService.saveProductionEntryToCloud(newEntry);
    try {
      window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'warehouse' } }));
    } catch (_) {}
    if (addNotification) {
      addNotification('Apontamento de produção registrado com sucesso!', 'success');
    }
  };

  const handleUpdateEntry = (updatedEntry: ProductionEntry) => {
    setLocalWriteGuard();
    setEntries(prev => {
      const updated = prev.map(e => e.id === updatedEntry.id ? updatedEntry : e);
      saveStoredProductionEntries(updated);
      return updated;
    });
    firebaseService.saveProductionEntryToCloud(updatedEntry);
    try {
      window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'warehouse' } }));
    } catch (_) {}
    if (addNotification) {
      addNotification('Apontamento atualizado com sucesso!', 'success');
    }
  };

  const handleDeleteEntry = (id: string) => {
    setLocalWriteGuard();
    setEntries(prev => {
      const itemToDelete = prev.find(e => e.id === id);
      const updated = prev.filter(e => e.id !== id);
      saveStoredProductionEntries(updated);
      firebaseService.deleteProductionEntryFromCloud(id, itemToDelete);
      try {
        window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'warehouse' } }));
      } catch (_) {}
      return updated;
    });
  };

  const handleBatchSaveEntries = (newOrUpdated: ProductionEntry[], deletedIds: string[] = []) => {
    setLocalWriteGuard();
    setEntries(prev => {
      let copy = [...prev];
      if (deletedIds.length > 0) {
        deletedIds.forEach(id => {
          const itemToDelete = copy.find(e => e.id === id);
          firebaseService.deleteProductionEntryFromCloud(id, itemToDelete);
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
      saveStoredProductionEntries(copy);
      firebaseService.batchSaveProductionEntriesToCloud(newOrUpdated);
      try {
        window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'warehouse' } }));
      } catch (_) {}
      return copy;
    });
  };

  const handleBatchDeleteEntries = (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    setLocalWriteGuard();
    setEntries(prev => {
      const toDelete = prev.filter(e => ids.includes(e.id));
      const updated = prev.filter(e => !ids.includes(e.id));
      saveStoredProductionEntries(updated);
      firebaseService.batchDeleteProductionEntriesFromCloud(toDelete);
      try {
        window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'warehouse' } }));
      } catch (_) {}
      return updated;
    });
    if (addNotification) {
      addNotification(`${ids.length} apontamentos excluídos definitivamente!`, 'info');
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
    { id: 'indicadores_glp', label: 'Produtividade & GLP', icon: Flame },
    { id: 'resumo_zero', label: 'Resumo Semanal', icon: TableProperties },
    { id: 'reports', label: 'Relatórios', icon: FileText },
  ];

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo da aba Registro Operacional (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/boletim_producao_bg.jpg?v=1" 
          alt="Registro Operacional e Rebenefício de Café" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-emerald-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        <ModuleBanner
          title="Registro Operacional"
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
        extraActions={
          <button
            type="button"
            onClick={() => {
              setActiveSubTab('daily_entry');
              setIsNewEntryModalOpen(true);
              resetModuleScroll();
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold uppercase tracking-wide shadow-sm shadow-emerald-600/20 transition-all cursor-pointer"
          >
            <PlusCircle size={15} />
            <span>Novo Registro</span>
          </button>
        }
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
          setSelectedDate={setSelectedDate}
          addNotification={addNotification}
          isNewEntryModalOpen={isNewEntryModalOpen}
          setIsNewEntryModalOpen={setIsNewEntryModalOpen}
        />
      )}

      {activeSubTab === 'indicadores_glp' && (
        <WarehouseGlpIntegrationTab
          entries={entries}
          glpRecords={glpRecords || []}
          glpEquipments={glpEquipments}
          patrimonioAssets={patrimonioAssets || []}
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
        />
      )}

      {activeSubTab === 'dashboard' && (
        <WarehouseDashboardTab
          entries={entries}
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
        />
      )}

      {activeSubTab === 'resumo_zero' && (
        <WarehouseResumoZeroTab
          entries={entries}
          selectedDate={selectedDate}
        />
      )}

      {activeSubTab === 'reports' && (
        <WarehouseReportsTab
          entries={entries}
          selectedDate={selectedDate}
          addNotification={addNotification}
        />
      )}
      </ModuleContainer>
    </div>
  );
};

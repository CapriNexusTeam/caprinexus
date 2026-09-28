import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabNav, TabItem } from '../ModuleTabNav';
import React, { useState, useEffect } from 'react';
import { 
  NcAcRecord, 
  NcAcSubTab, 
  NcAcKanbanStage 
} from '../../types/ncAcTypes';
import { 
  loadStoredNcAcRecords, 
  saveStoredNcAcRecords 
} from '../../services/ncAcData';
import * as firebaseService from '../../services/firebaseService';

import { NcAcDashboardTab } from './tabs/NcAcDashboardTab';
import { NcAcFormTab } from './tabs/NcAcFormTab';
import { NcAcMasterListTab } from './tabs/NcAcMasterListTab';
import { NcAcReportPrintTab } from './tabs/NcAcReportPrintTab';
import { NcAcAuxParamsTab } from './tabs/NcAcAuxParamsTab';
import { NcAcKanbanTab } from './tabs/NcAcKanbanTab';

import { 
  LayoutDashboard, 
  FileText, 
  Table, 
  Printer, 
  Settings2, 
  Kanban,
  ShieldAlert,
  Plus
} from 'lucide-react';
import { useData } from '../../context/DataContext';

interface NcAcModuleViewProps {
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

export const NcAcModuleView: React.FC<NcAcModuleViewProps> = ({ addNotification }) => {
  const { users } = useData();
  // Always defaults to 'dashboard'
  const [activeTab, setActiveTab] = useState<NcAcSubTab>('dashboard');

  const [records, setRecords] = useState<NcAcRecord[]>(() => loadStoredNcAcRecords());
  
  // Real-time Firestore sync across all devices
  useEffect(() => {
    const unsub = firebaseService.getNcAcRecordsSubscription((cloudRecords) => {
      if (Array.isArray(cloudRecords)) {
        setRecords(cloudRecords);
        saveStoredNcAcRecords(cloudRecords);
      }
    });

    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  // Cross-tab interaction states
  const [selectedRecordForForm, setSelectedRecordForForm] = useState<NcAcRecord | null>(null);
  const [selectedRecordForReportId, setSelectedRecordForReportId] = useState<string | null>(null);

  // Save to persistence whenever records change
  useEffect(() => {
    saveStoredNcAcRecords(records);
  }, [records]);

  // Handler to add or update a record
  const handleSaveRecord = (record: NcAcRecord) => {
    setRecords(prev => {
      const existsIndex = prev.findIndex(r => r.id === record.id);
      let updated: NcAcRecord[];
      if (existsIndex >= 0) {
        updated = [...prev];
        updated[existsIndex] = record;
      } else {
        updated = [record, ...prev];
      }
      saveStoredNcAcRecords(updated);
      return updated;
    });
    firebaseService.saveNcAcRecordToCloud(record);
    if (addNotification) {
      addNotification('Ocorrência de NC/AC salva com sucesso!', 'success');
    }
  };

  // Handler to delete a record
  const handleDeleteRecord = (id: string) => {
    setRecords(prev => {
      const itemToDelete = prev.find(r => r.id === id);
      const updated = prev.filter(r => r.id !== id);
      saveStoredNcAcRecords(updated);
      firebaseService.deleteNcAcRecordFromCloud(id, itemToDelete);
      return updated;
    });
    if (addNotification) {
      addNotification('Ocorrência excluída definitivamente com sucesso.', 'info');
    }
  };

  // Handler for batch deletion
  const handleBatchDeleteRecords = (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    setRecords(prev => {
      const toDelete = prev.filter(r => ids.includes(r.id));
      const updated = prev.filter(r => !ids.includes(r.id));
      saveStoredNcAcRecords(updated);
      firebaseService.batchDeleteNcAcRecordsFromCloud(toDelete);
      return updated;
    });
    if (addNotification) {
      addNotification(`${ids.length} ocorrências excluídas definitivamente com sucesso.`, 'info');
    }
  };

  // Handler for batch update (e.g. status/stage change in batch)
  const handleBatchUpdateRecords = (updatedRecords: NcAcRecord[]) => {
    if (!updatedRecords || updatedRecords.length === 0) return;
    setRecords(prev => {
      const updatedMap = new Map(updatedRecords.map(r => [r.id, r]));
      const copy = prev.map(r => updatedMap.get(r.id) || r);
      saveStoredNcAcRecords(copy);
      return copy;
    });
    firebaseService.batchSaveNcAcRecordsToCloud(updatedRecords);
    if (addNotification) {
      addNotification(`${updatedRecords.length} ocorrências atualizadas com sucesso.`, 'success');
    }
  };

  // Handler to update stage via Kanban
  const handleUpdateRecordStage = (id: string, newStage: NcAcKanbanStage) => {
    setRecords(prev => {
      const updated = prev.map(r => {
        if (r.id === id) {
          const mod: NcAcRecord = {
            ...r,
            etapaStatus: newStage,
            updatedAt: new Date().toISOString(),
            dataEncerramento: newStage === 'encerradas' || newStage === 'concluidas' 
              ? (r.dataEncerramento || new Date().toISOString().split('T')[0]) 
              : r.dataEncerramento,
          };
          firebaseService.saveNcAcRecordToCloud(mod);
          return mod;
        }
        return r;
      });
      saveStoredNcAcRecords(updated);
      return updated;
    });
  };

  // Navigation helpers
  const handleSelectRecordToEdit = (record: NcAcRecord) => {
    setSelectedRecordForForm(record);
    setActiveTab('formulario');
  };

  const handleSelectRecordToReport = (record: NcAcRecord) => {
    setSelectedRecordForReportId(record.id);
    setActiveTab('relatorio');
  };

  const handleNewRecord = () => {
    setSelectedRecordForForm(null);
    setActiveTab('formulario');
  };

  const tabs: TabItem[] = [
    { id: 'dashboard', label: '1. Dashboard Indicadores', icon: LayoutDashboard },
    { id: 'formulario', label: '2. Formulário de Registro', icon: FileText },
    { id: 'lista_mestre', label: '3. Lista Mestre', icon: Table, badge: records.length },
    { id: 'kanban', label: '4. Quadro Kanban', icon: Kanban },
    { id: 'relatorio', label: '5. Relatório de Impressão', icon: Printer },
    { id: 'parametros', label: '6. Parâmetros Auxiliares', icon: Settings2 },
  ];

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo da aba NC/AC (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/nc_ac_bg.jpg?v=1" 
          alt="Gestão de Não Conformidades e Ações Corretivas" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-rose-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Module Banner with Action */}
        <ModuleBanner
          title="NC/AC"
          subtitle="Sistema integrado de apontamento, tratativa de causa-raiz, plano de ação e verificação de eficácia de desvios operacionais."
          badgeText={`${records.length} Ocorrências`}
          icon={<ShieldAlert size={24} />}
          themeColor="rose"
          backgroundImage="/nc_ac_bg.jpg?v=1"
          actions={
            <button
              type="button"
              onClick={handleNewRecord}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm shadow-rose-600/20 transition-all cursor-pointer"
            >
              <Plus size={15} />
              <span>Nova Ocorrência</span>
            </button>
          }
        />

        {/* Tab Navigation */}
        <ModuleTabNav
          tabs={tabs}
          activeTab={activeTab}
          onChange={(id) => setActiveTab(id as NcAcSubTab)}
          themeColor="rose"
        />

        {/* Tab Contents */}
        {activeTab === 'dashboard' && (
          <NcAcDashboardTab records={records} />
        )}

        {activeTab === 'formulario' && (
          <NcAcFormTab 
            records={records}
            initialRecord={selectedRecordForForm}
            onClearInitialRecord={() => setSelectedRecordForForm(null)}
            onSaveRecord={handleSaveRecord}
            addNotification={addNotification}
            users={users}
          />
        )}

        {activeTab === 'lista_mestre' && (
          <NcAcMasterListTab 
            records={records}
            onSelectRecordToEdit={handleSelectRecordToEdit}
            onSelectRecordToReport={handleSelectRecordToReport}
            onDeleteRecord={handleDeleteRecord}
            onBatchDeleteRecords={handleBatchDeleteRecords}
            onBatchUpdateRecords={handleBatchUpdateRecords}
            onNewRecord={handleNewRecord}
          />
        )}

        {activeTab === 'kanban' && (
          <NcAcKanbanTab 
            records={records}
            onUpdateRecordStage={handleUpdateRecordStage}
            onSelectRecordToEdit={handleSelectRecordToEdit}
            onSelectRecordToReport={handleSelectRecordToReport}
            onDeleteRecord={handleDeleteRecord}
            onNewRecord={handleNewRecord}
          />
        )}

        {activeTab === 'relatorio' && (
          <NcAcReportPrintTab 
            records={records}
            selectedRecordId={selectedRecordForReportId}
          />
        )}

        {activeTab === 'parametros' && (
          <NcAcAuxParamsTab />
        )}
      </ModuleContainer>
    </div>
  );
};

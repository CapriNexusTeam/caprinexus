import React, { useState, useEffect, useMemo } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import ModuleTabNav, { TabItem, resetModuleScroll } from '../ModuleTabNav';
import { 
  NcAc2Record, 
  NcAc2SubTab, 
  NcAc2WorkflowStage 
} from '../../types/ncAc2Types';
import { 
  loadStoredNcAc2Records, 
  saveStoredNcAc2Records, 
  fetchNcAc2FromFirestore, 
  syncNcAc2ToFirestore, 
  deleteNcAc2FromFirestore 
} from '../../services/ncAc2Data';

// SubTabs Components
import { NcAc2DashboardTab } from './tabs/NcAc2DashboardTab';
import { NcAc2RegistroTab } from './tabs/NcAc2RegistroTab';
import { NcAc2IshikawaTab } from './tabs/NcAc2IshikawaTab';
import { NcAc2ParetoTab } from './tabs/NcAc2ParetoTab';
import { NcAc2FmeaTab } from './tabs/NcAc2FmeaTab';
import { NcAc2Plano5W2HTab } from './tabs/NcAc2Plano5W2HTab';
import { NcAc2MasterListTab } from './tabs/NcAc2MasterListTab';
import { NcAc2KanbanTab } from './tabs/NcAc2KanbanTab';
import { NcAc2ReportPrintTab } from './tabs/NcAc2ReportPrintTab';

import { 
  LayoutDashboard, 
  FileText, 
  GitBranch, 
  BarChart3, 
  ShieldAlert, 
  ListTodo, 
  FileSpreadsheet, 
  Columns3, 
  Printer, 
  Plus, 
  ShieldCheck 
} from 'lucide-react';

interface NcAc2ModuleViewProps {
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
}

export const NcAc2ModuleView: React.FC<NcAc2ModuleViewProps> = ({ currentUser }) => {
  const currentUserName = currentUser?.name || 'Gestor da Qualidade';

  // Master records state
  const [records, setRecords] = useState<NcAc2Record[]>(() => loadStoredNcAc2Records());
  const [activeTab, setActiveTab] = useState<NcAc2SubTab>('dashboard');
  const [activeRecordId, setActiveRecordId] = useState<string | null>(() => {
    const initial = loadStoredNcAc2Records();
    return initial[0]?.id || null;
  });

  // Active Record object
  const activeRecord = useMemo(() => {
    return records.find(r => r.id === activeRecordId) || records[0] || null;
  }, [records, activeRecordId]);

  // Load from Firestore on mount
  useEffect(() => {
    async function loadFirestore() {
      try {
        const cloudDocs = await fetchNcAc2FromFirestore();
        if (cloudDocs && cloudDocs.length > 0) {
          setRecords(prev => {
            // merge or replace
            const map = new Map<string, NcAc2Record>();
            prev.forEach(r => map.set(r.id, r));
            cloudDocs.forEach(r => map.set(r.id, r));
            const merged = Array.from(map.values());
            saveStoredNcAc2Records(merged);
            return merged;
          });
        }
      } catch (err) {
        console.warn('Falha ao sincronizar com Firestore:', err);
      }
    }
    loadFirestore();
  }, []);

  // Tab change handler with scroll reset
  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId as NcAc2SubTab);
    resetModuleScroll();
  };

  // Select Record
  const handleSelectRecord = (idOrRecord: string | NcAc2Record, targetTab?: string) => {
    const id = typeof idOrRecord === 'string' ? idOrRecord : idOrRecord.id;
    setActiveRecordId(id);
    if (targetTab) {
      setActiveTab(targetTab as NcAc2SubTab);
      resetModuleScroll();
    }
  };

  // Save Record
  const handleSaveRecord = (savedRecord: NcAc2Record) => {
    setRecords(prev => {
      const exists = prev.some(r => r.id === savedRecord.id);
      let updated: NcAc2Record[];
      if (exists) {
        updated = prev.map(r => (r.id === savedRecord.id ? savedRecord : r));
      } else {
        updated = [savedRecord, ...prev];
      }
      saveStoredNcAc2Records(updated);
      return updated;
    });

    setActiveRecordId(savedRecord.id);
    syncNcAc2ToFirestore(savedRecord);
  };

  // Delete Record
  const handleDeleteRecord = (id: string) => {
    setRecords(prev => {
      const updated = prev.filter(r => r.id !== id);
      saveStoredNcAc2Records(updated);
      if (activeRecordId === id) {
        setActiveRecordId(updated[0]?.id || null);
      }
      return updated;
    });
    deleteNcAc2FromFirestore(id);
  };

  // Create New Record
  const handleNewRecord = () => {
    setActiveRecordId('new');
    setActiveTab('registro');
    resetModuleScroll();
  };

  // Update stage from Kanban or workflow
  const handleUpdateRecordStage = (recordId: string, newStage: NcAc2WorkflowStage) => {
    const target = records.find(r => r.id === recordId);
    if (!target) return;

    const updated: NcAc2Record = {
      ...target,
      workflowStage: newStage,
      statusGeral: newStage === 'encerrada' ? 'Concluído' : 'Em Andamento',
      atualizadoEm: new Date().toISOString(),
      atualizadoPor: currentUserName
    };

    handleSaveRecord(updated);
  };

  // Tab list definitions with badge counters
  const totalOpen = useMemo(() => {
    return records.filter(r => r.statusGeral !== 'Concluído' && r.statusGeral !== 'Cancelado').length;
  }, [records]);

  const total5W2HCount = useMemo(() => {
    return records.reduce((acc, r) => acc + (r.planos5W2H?.length || 0), 0);
  }, [records]);

  const tabs: TabItem[] = [
    {
      id: 'dashboard',
      label: 'Visão Geral / KPIs',
      icon: LayoutDashboard
    },
    {
      id: 'registro',
      label: 'Registro de Ocorrência',
      icon: FileText
    },
    {
      id: 'ishikawa',
      label: 'Ishikawa 6Ms',
      icon: GitBranch
    },
    {
      id: 'pareto',
      label: 'Pareto 80/20',
      icon: BarChart3
    },
    {
      id: 'fmea',
      label: 'Matriz FMEA',
      icon: ShieldAlert
    },
    {
      id: 'plano5w2h',
      label: 'Plano de Ação 5W2H',
      icon: ListTodo,
      badge: total5W2HCount > 0 ? total5W2HCount : undefined
    },
    {
      id: 'master_list',
      label: 'Lista Mestra',
      icon: FileSpreadsheet,
      badge: records.length
    },
    {
      id: 'kanban',
      label: 'Quadro Kanban',
      icon: Columns3,
      badge: totalOpen > 0 ? totalOpen : undefined
    },
    {
      id: 'relatorio',
      label: 'Laudo / Impressão',
      icon: Printer
    }
  ];

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo (35% Opacidade) conforme AGENTS.md */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/nc_ac_bg.jpg?v=1" 
          alt="Gestão de Não Conformidades Integrada NCAC 2" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-rose-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Module Banner with Action */}
        <ModuleBanner
          title="NC/AC 2 (Integrado)"
          subtitle="Ciclo Completo de Qualidade: Desvios, Ishikawa 6Ms, Pareto 80/20, Matriz FMEA e Plano de Ação 5W2H"
          badgeText={`${records.length} Ocorrências`}
          icon={<ShieldCheck size={24} />}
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
          onChange={handleTabChange}
          themeColor="rose"
        />

        {/* Active Tab Content */}
        {activeTab === 'dashboard' && (
          <NcAc2DashboardTab 
            records={records}
            onSelectRecord={(recId, tab) => handleSelectRecord(recId, tab)}
            onNavigateTab={(tab) => handleTabChange(tab)}
          />
        )}

        {activeTab === 'registro' && (
          <NcAc2RegistroTab 
            records={records}
            activeRecordId={activeRecordId}
            onSelectRecord={(id) => handleSelectRecord(id)}
            onSaveRecord={handleSaveRecord}
            onNavigateTab={(tab) => handleTabChange(tab)}
            currentUserName={currentUserName}
          />
        )}

        {activeTab === 'ishikawa' && (
          <NcAc2IshikawaTab 
            records={records}
            activeRecordId={activeRecordId}
            onSelectRecord={(id) => handleSelectRecord(id)}
            onSaveRecord={handleSaveRecord}
            onNavigateTab={(tab) => handleTabChange(tab)}
          />
        )}

        {activeTab === 'pareto' && (
          <NcAc2ParetoTab 
            records={records}
            onNavigateTab={(tab) => handleTabChange(tab)}
          />
        )}

        {activeTab === 'fmea' && (
          <NcAc2FmeaTab 
            records={records}
            activeRecordId={activeRecordId}
            onSelectRecord={(id) => handleSelectRecord(id)}
            onSaveRecord={handleSaveRecord}
            onNavigateTab={(tab) => handleTabChange(tab)}
          />
        )}

        {activeTab === 'plano5w2h' && (
          <NcAc2Plano5W2HTab 
            records={records}
            activeRecordId={activeRecordId}
            onSelectRecord={(id) => handleSelectRecord(id)}
            onSaveRecord={handleSaveRecord}
            onNavigateTab={(tab) => handleTabChange(tab)}
            currentUserName={currentUserName}
          />
        )}

        {activeTab === 'master_list' && (
          <NcAc2MasterListTab 
            records={records}
            activeRecord={activeRecord}
            onSelectRecord={(rec) => handleSelectRecord(rec.id)}
            onDeleteRecord={handleDeleteRecord}
            onNewRecord={handleNewRecord}
            onSwitchTab={(tab) => handleTabChange(tab)}
          />
        )}

        {activeTab === 'kanban' && (
          <NcAc2KanbanTab 
            records={records}
            activeRecord={activeRecord}
            onSelectRecord={(rec) => handleSelectRecord(rec.id)}
            onUpdateRecordStage={handleUpdateRecordStage}
            onSwitchTab={(tab) => handleTabChange(tab)}
          />
        )}

        {activeTab === 'relatorio' && (
          <NcAc2ReportPrintTab 
            activeRecord={activeRecord}
            records={records}
            onSelectRecord={(rec) => handleSelectRecord(rec.id)}
            onSwitchTab={(tab) => handleTabChange(tab)}
          />
        )}
      </ModuleContainer>
    </div>
  );
};

export default NcAc2ModuleView;

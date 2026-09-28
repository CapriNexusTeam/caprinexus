import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabNav, TabItem } from '../ModuleTabNav';
import React, { useState, useEffect, useMemo } from 'react';
import {
  LayoutDashboard,
  Layers,
  Users,
  Lock,
  Target,
  Sparkles,
  Plus
} from 'lucide-react';
import { ActionItem } from './types';
import { INITIAL_ACTION_ITEMS } from './mockData';
import { useData } from '../../context/DataContext';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';

// Tabs
import { PlanoDashboardTab } from './tabs/PlanoDashboardTab';
import { Plano5W2HTab } from './tabs/Plano5W2HTab';
import { PlanoApontamentoTab } from './tabs/PlanoApontamentoTab';
import { PlanoCadastrosTab } from './tabs/PlanoCadastrosTab';
import { PlanoSenhaTab } from './tabs/PlanoSenhaTab';

export type PlanoTabKey = 'dashboard' | 'painel_5w2h' | 'apontamento' | 'cadastros' | 'senha';

const STORAGE_KEY_PLANO_COLLABS = 'capricornio_plano_acao_collabs_v2';

export const PlanoAcaoModuleView: React.FC = () => {
  // Always default to 'dashboard'
  const [activeTab, setActiveTab] = useState<PlanoTabKey>('dashboard');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);

  // Actions State sincronizado com Cloud Firestore em tempo real
  const {
    data: actions,
    addDoc: addActionDoc,
    updateDoc: updateActionDoc,
    deleteDoc: deleteActionDoc,
    batchDelete: batchDeleteActions,
  } = useFirestoreCollection<ActionItem>('plano_acao', {
    orderByField: 'id',
    orderDirection: 'desc',
    initialData: INITIAL_ACTION_ITEMS
  });

  const { users } = useData();

  // Custom collaborators list state
  const [customCollaborators, setCustomCollaborators] = useState<string[]>(() => {
    try {
      localStorage.removeItem('capricornio_plano_collaborators_v1');
      const saved = localStorage.getItem(STORAGE_KEY_PLANO_COLLABS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const isLegacyMock = parsed.some(n => n === 'Filipe/Wilian' || n === 'Filipe/Marcos/Wilian');
          if (!isLegacyMock) return parsed;
        }
      }
    } catch (e) {
      console.error('Error loading collabs from storage', e);
    }
    return [];
  });

  // Colaboradores oficiais derivados dinamicamente de DataContext (usuários reais)
  const collaboratorsList = useMemo<string[]>(() => {
    const fromUsers = (users || []).map(u => u.username || u.email).filter(Boolean);
    const userNames = new Set(fromUsers.map(n => n.toLowerCase().trim()));
    const extra = customCollaborators.filter(c => !userNames.has(c.toLowerCase().trim()));
    return [...fromUsers, ...extra];
  }, [users, customCollaborators]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PLANO_COLLABS, JSON.stringify(customCollaborators));
    } catch (e) {
      console.error('Error saving collabs to storage', e);
    }
  }, [customCollaborators]);

  // Action handlers sincronizados com Firestore
  const handleAddAction = async (newAction: ActionItem) => {
    await addActionDoc(newAction, String(newAction.id));
  };

  const handleUpdateAction = async (updatedAction: ActionItem) => {
    await updateActionDoc(updatedAction.id, updatedAction);
  };

  const handleDeleteAction = async (id: number) => {
    await deleteActionDoc(id);
  };

  const handleBatchDeleteActions = async (ids: number[]) => {
    await batchDeleteActions(ids);
  };

  const handleAddCollaborator = (name: string) => {
    if (!collaboratorsList.includes(name)) {
      setCustomCollaborators(prev => [...prev, name]);
    }
  };

  const handleRemoveCollaborator = (name: string) => {
    setCustomCollaborators(prev => prev.filter(c => c !== name));
  };

  // Quick stats
  const concluidosCount = actions.filter(a => a.status === 'Concluído').length;
  const emAndamentoCount = actions.filter(a => a.status === 'Em Andamento').length;

  const tabs: TabItem[] = [
    { id: 'dashboard', label: '1. Dashboard Indicadores', icon: LayoutDashboard },
    { id: 'painel_5w2h', label: '2. Painel 5W2H', icon: Sparkles },
    { id: 'apontamento', label: '3. Apontamento (Tabela)', icon: Layers, badge: actions.length },
    { id: 'cadastros', label: '4. Cadastros e Listas', icon: Users },
    { id: 'senha', label: '5. SENHA e Governança', icon: Lock },
  ];

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo da aba Plano de Ação (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/plano_acao_bg.jpg?v=1" 
          alt="Plano de Ação 5W2H e Melhoria Contínua" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-indigo-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Top Banner */}
        <ModuleBanner
          title="Plano de Ação e Melhoria Contínua"
          subtitle="Gestão integrada de pendências operacionais, metodologia 5W2H, responsáveis e prazos de resolução."
          badgeText="5W Action Tracker"
          icon={<Target size={24} />}
          themeColor="indigo"
          backgroundImage="/plano_acao_bg.jpg?v=1"
        />

      {/* Standard Tab Navigation */}
      <ModuleTabNav
        tabs={tabs}
        activeTab={activeTab}
        onChange={(tabId) => setActiveTab(tabId as PlanoTabKey)}
        themeColor="indigo"
        extraActions={
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
              <span>{concluidosCount} Concluídas</span>
              <span>•</span>
              <span>{emAndamentoCount} Em Andamento</span>
            </div>
            <button
              onClick={() => setActiveTab('apontamento')}
              className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm shadow-indigo-600/20 transition-all cursor-pointer"
            >
              <Plus size={15} />
              <span>Nova Ação</span>
            </button>
          </div>
        }
      />

      {/* Render Active Tab */}
      <div>
        {activeTab === 'dashboard' && (
          <PlanoDashboardTab
            actions={actions}
            onOpenActionTable={() => setActiveTab('apontamento')}
            onNewAction={() => {
              setActiveTab('painel_5w2h');
            }}
          />
        )}

        {activeTab === 'painel_5w2h' && (
          <Plano5W2HTab
            actions={actions}
            collaboratorsList={collaboratorsList}
            onAddAction={handleAddAction}
            onUpdateAction={handleUpdateAction}
            onDeleteAction={handleDeleteAction}
          />
        )}

        {activeTab === 'apontamento' && (
          <PlanoApontamentoTab
            actions={actions}
            collaboratorsList={collaboratorsList}
            onAddAction={handleAddAction}
            onUpdateAction={handleUpdateAction}
            onDeleteAction={handleDeleteAction}
            onBatchDeleteActions={handleBatchDeleteActions}
            isNewModalOpen={isNewModalOpen}
            setIsNewModalOpen={setIsNewModalOpen}
          />
        )}

        {activeTab === 'cadastros' && (
          <PlanoCadastrosTab
            collaboratorsList={collaboratorsList}
            onAddCollaborator={handleAddCollaborator}
            onRemoveCollaborator={handleRemoveCollaborator}
          />
        )}

        {activeTab === 'senha' && <PlanoSenhaTab />}
      </div>
      </ModuleContainer>
    </div>
  );
};

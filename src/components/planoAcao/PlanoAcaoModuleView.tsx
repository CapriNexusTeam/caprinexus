import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabNav, TabItem } from '../ModuleTabNav';
import React, { useState, useEffect, useMemo } from 'react';
import {
  LayoutDashboard,
  Layers,
  Target,
  Sparkles,
  Plus,
  Settings
} from 'lucide-react';
import { ActionItem, PlanoCadastrosConfig } from './types';
import { INITIAL_ACTION_ITEMS, DEFAULT_CADASTROS_CONFIG } from './mockData';
import { useData } from '../../context/DataContext';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { db } from '../../services/firebaseConfig';

// Tabs
import { PlanoDashboardTab } from './tabs/PlanoDashboardTab';
import { Plano5W2HTab } from './tabs/Plano5W2HTab';
import { PlanoApontamentoTab } from './tabs/PlanoApontamentoTab';
import { PlanoCadastrosTab } from './tabs/PlanoCadastrosTab';

export type PlanoTabKey = 'dashboard' | 'painel_5w2h' | 'apontamento' | 'cadastros';

const STORAGE_KEY_PLANO_CADASTROS = 'capricornio_plano_cadastros_v1';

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

  // Cadastros Mestres (Setores, Colaboradores, Categorias, Prioridades, Status)
  const [cadastrosConfig, setCadastrosConfig] = useState<PlanoCadastrosConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PLANO_CADASTROS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (
          parsed &&
          Array.isArray(parsed.setores) &&
          Array.isArray(parsed.colaboradores) &&
          Array.isArray(parsed.categorias) &&
          Array.isArray(parsed.prioridades) &&
          Array.isArray(parsed.status)
        ) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Error loading cadastros config from localStorage', e);
    }
    return DEFAULT_CADASTROS_CONFIG;
  });

  // Carregar do Firestore na inicialização (se disponível)
  useEffect(() => {
    let isMounted = true;
    const fetchRemote = async () => {
      try {
        const snap = await db.collection('configuracoes_modulos').doc('plano_acao_cadastros').get();
        if (snap.exists && isMounted) {
          const remoteData = snap.data() as PlanoCadastrosConfig;
          if (
            remoteData &&
            Array.isArray(remoteData.setores) &&
            Array.isArray(remoteData.colaboradores) &&
            Array.isArray(remoteData.categorias) &&
            Array.isArray(remoteData.prioridades) &&
            Array.isArray(remoteData.status)
          ) {
            setCadastrosConfig(remoteData);
            try {
              localStorage.setItem(STORAGE_KEY_PLANO_CADASTROS, JSON.stringify(remoteData));
            } catch {}
          }
        }
      } catch (err) {
        console.warn('Could not sync plano_acao_cadastros from Firestore, using LocalStorage', err);
      }
    };
    fetchRemote();
    return () => {
      isMounted = false;
    };
  }, []);

  // Helper para persistir alterações local e remotamente
  const saveCadastros = (newCfg: PlanoCadastrosConfig) => {
    setCadastrosConfig(newCfg);
    try {
      localStorage.setItem(STORAGE_KEY_PLANO_CADASTROS, JSON.stringify(newCfg));
    } catch (e) {
      console.error('Error saving cadastros to localStorage', e);
    }
    try {
      db.collection('configuracoes_modulos')
        .doc('plano_acao_cadastros')
        .set(newCfg, { merge: true })
        .catch(err => console.warn('Failed to save cadastros to Firestore', err));
    } catch (e) {
      console.warn('Firestore set error', e);
    }
  };

  const handleAddOption = (type: keyof PlanoCadastrosConfig, value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    if (cadastrosConfig[type].some(i => i.toLowerCase() === trimmed.toLowerCase())) return;
    const updated = {
      ...cadastrosConfig,
      [type]: [...cadastrosConfig[type], trimmed]
    };
    saveCadastros(updated);
  };

  const handleEditOption = (type: keyof PlanoCadastrosConfig, index: number, newValue: string) => {
    const trimmed = newValue.trim();
    if (!trimmed) return;
    const list = [...cadastrosConfig[type]];
    if (index >= 0 && index < list.length) {
      list[index] = trimmed;
      const updated = {
        ...cadastrosConfig,
        [type]: list
      };
      saveCadastros(updated);
    }
  };

  const handleDeleteOption = (type: keyof PlanoCadastrosConfig, index: number) => {
    const list = [...cadastrosConfig[type]];
    if (index >= 0 && index < list.length) {
      list.splice(index, 1);
      const updated = {
        ...cadastrosConfig,
        [type]: list
      };
      saveCadastros(updated);
    }
  };

  const handleResetDefaults = (type?: keyof PlanoCadastrosConfig) => {
    if (type) {
      const updated = {
        ...cadastrosConfig,
        [type]: [...DEFAULT_CADASTROS_CONFIG[type]]
      };
      saveCadastros(updated);
    } else {
      const updated = {
        setores: [...DEFAULT_CADASTROS_CONFIG.setores],
        colaboradores: [...DEFAULT_CADASTROS_CONFIG.colaboradores],
        categorias: [...DEFAULT_CADASTROS_CONFIG.categorias],
        prioridades: [...DEFAULT_CADASTROS_CONFIG.prioridades],
        status: [...DEFAULT_CADASTROS_CONFIG.status]
      };
      saveCadastros(updated);
    }
  };

  // Colaboradores derived from cadastrosConfig + users from DataContext
  const collaboratorsList = useMemo<string[]>(() => {
    const fromCadastros = cadastrosConfig.colaboradores || [];
    const fromUsers = (users || []).map(u => u.username || u.email).filter(Boolean);
    const existing = new Set(fromCadastros.map(n => n.toLowerCase().trim()));
    const extraUsers = fromUsers.filter(u => !existing.has(u.toLowerCase().trim()));
    return [...fromCadastros, ...extraUsers];
  }, [cadastrosConfig.colaboradores, users]);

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

  // Quick stats
  const concluidosCount = actions.filter(a => a.status === 'Concluído').length;
  const emAndamentoCount = actions.filter(a => a.status === 'Em Andamento').length;

  const tabs: TabItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'painel_5w2h', label: 'Painel 5W2H', icon: Sparkles },
    { id: 'apontamento', label: 'Apontamento e Tabela', icon: Layers, badge: actions.length },
    { id: 'cadastros', label: 'Cadastros', icon: Settings },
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
            cadastrosConfig={cadastrosConfig}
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
            cadastrosConfig={cadastrosConfig}
            onAddAction={handleAddAction}
            onUpdateAction={handleUpdateAction}
            onDeleteAction={handleDeleteAction}
          />
        )}

        {activeTab === 'apontamento' && (
          <PlanoApontamentoTab
            actions={actions}
            collaboratorsList={collaboratorsList}
            cadastrosConfig={cadastrosConfig}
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
            cadastrosConfig={cadastrosConfig}
            onAddOption={handleAddOption}
            onEditOption={handleEditOption}
            onDeleteOption={handleDeleteOption}
            onResetDefaults={handleResetDefaults}
          />
        )}
      </div>
      </ModuleContainer>
    </div>
  );
};

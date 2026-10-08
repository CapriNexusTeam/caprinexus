import React, { useState, useEffect, useMemo } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs } from '../ModuleTabs';
import { NuvemIdeiaItem } from '../../types';
import { NuvemTab, DOCUMENT_CODE, DOCUMENT_REV } from './types';
import { loadStoredIdeias, saveStoredIdeias } from './mockData';
import { NuvemDashboardTab } from './tabs/NuvemDashboardTab';
import { NuvemBancoIdeiasTab } from './tabs/NuvemBancoIdeiasTab';
import { NuvemNovaIdeiaTab } from './tabs/NuvemNovaIdeiaTab';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useNotify } from '../../context/NotificationContext';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { Lightbulb, LayoutDashboard, PlusCircle, Sparkles } from 'lucide-react';
import { isMasterAdmin } from '../../rbac';

export const NuvemIdeiasModuleView: React.FC = () => {
  const { user } = useAuth();
  const { users, logAction } = useData();
  const { notify } = useNotify();

  // Sub-aba ativa (recuperada do cache local para não perder ao atualizar a página)
  const [activeTab, setActiveTab] = useState<NuvemTab>(() => {
    try {
      const saved = localStorage.getItem('talos_nuvem_ideias_subtab');
      if (saved && ['dashboard', 'banco', 'nova'].includes(saved)) {
        return saved as NuvemTab;
      }
    } catch {}
    return 'dashboard';
  });

  useEffect(() => {
    try {
      localStorage.setItem('talos_nuvem_ideias_subtab', activeTab);
    } catch {}
  }, [activeTab]);

  // Coleção Firestore em tempo real com fallback
  const {
    data: firestoreData,
    addDoc: firestoreAddDoc,
    updateDoc: firestoreUpdateDoc,
    deleteDoc: firestoreDeleteDoc,
    loading
  } = useFirestoreCollection<NuvemIdeiaItem>('nuvem_ideias', {
    orderByField: 'data',
    orderDirection: 'desc'
  });

  // Lista consolidada (combina dados Firestore ou seed local inicial)
  const [localFallbackData, setLocalFallbackData] = useState<NuvemIdeiaItem[]>(() => loadStoredIdeias());

  const ideias = useMemo(() => {
    if (!loading && firestoreData) {
      return firestoreData;
    }
    if (firestoreData && firestoreData.length > 0) {
      return firestoreData;
    }
    return localFallbackData;
  }, [loading, firestoreData, localFallbackData]);

  // Persistir em cache local sempre que atualizar
  useEffect(() => {
    if (!loading && firestoreData) {
      saveStoredIdeias(firestoreData);
    } else if (ideias.length > 0) {
      saveStoredIdeias(ideias);
    }
  }, [loading, firestoreData, ideias]);

  // Permissão de gestão (avaliação gerencial e exclusão) - Exclusivo Administrador Master
  const canManage = isMasterAdmin(user);

  // Handler: Submeter Nova Ideia
  const handleCreateIdeia = async (novaIdeia: Omit<NuvemIdeiaItem, 'id' | 'createdAt'>) => {
    const id = `ideia-${Date.now()}`;
    const itemCompleto: NuvemIdeiaItem = {
      ...novaIdeia,
      id,
      createdAt: new Date().toISOString()
    };

    try {
      await firestoreAddDoc(itemCompleto);
    } catch (err) {
      console.warn('[NuvemIdeias] Gravando offline/localmente:', err);
      const updated = [itemCompleto, ...localFallbackData];
      setLocalFallbackData(updated);
      saveStoredIdeias(updated);
    }

    logAction('Submissão de Nova Ideia', {
      ideiaId: id,
      setor: novaIdeia.setor,
      colaborador: novaIdeia.colaborador,
      modulo: 'nuvem_ideias'
    });

    notify.success(`A sugestão de ${novaIdeia.colaborador} foi adicionada ao banco para avaliação.`, 'Ideia Registrada!');
  };

  // Handler: Atualizar Ideia (Avaliação gerencial / Ação tomada)
  const handleUpdateIdeia = async (id: string, fields: Partial<NuvemIdeiaItem>) => {
    if (fields.status && fields.status === 'APLICADA' && !isMasterAdmin(user)) {
      notify.warning('Apenas o usuário Wilianjcr tem permissão para marcar sugestões como aplicadas.');
      return;
    }
    try {
      await firestoreUpdateDoc(id, fields);
    } catch (err) {
      console.warn('[NuvemIdeias] Atualizando offline/localmente:', err);
      const updated = localFallbackData.map(i => i.id === id ? { ...i, ...fields, updatedAt: new Date().toISOString() } : i);
      setLocalFallbackData(updated);
      saveStoredIdeias(updated);
    }

    logAction('Avaliação de Ideia Registrada', {
      ideiaId: id,
      novoStatus: fields.status,
      acaoTomada: fields.acaoTomada,
      modulo: 'nuvem_ideias'
    });

    notify.success('A avaliação e o plano de ação foram salvos com sucesso.', 'Ideia Atualizada!');
  };

  // Handler: Excluir Ideia
  const handleDeleteIdeia = async (id: string) => {
    try {
      await firestoreDeleteDoc(id);
    } catch (err) {
      console.warn('[NuvemIdeias] Excluindo offline/localmente:', err);
      const updated = localFallbackData.filter(i => i.id !== id);
      setLocalFallbackData(updated);
      saveStoredIdeias(updated);
    }

    logAction('Exclusão de Ideia', {
      ideiaId: id,
      modulo: 'nuvem_ideias'
    });

    notify.info('O registro foi excluído do banco de ideias.', 'Ideia Removida');
  };

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo (35% Opacidade conforme AGENTS.md) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/nuvem_ideias_bg.jpg?v=1" 
          alt="Nuvem de Ideias e Melhoria Contínua" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        
        {/* Banner Superior Padrão TALOS */}
        <ModuleBanner
          title="Nuvem de Ideias e Melhoria Contínua"
          subtitle="Inovação participativa: problemas identificados, soluções propostas e ações gerenciais na fábrica e no armazém."
          badgeText={`${DOCUMENT_CODE} • ${DOCUMENT_REV}`}
          icon={<Lightbulb size={24} />}
          themeColor="amber"
          backgroundImage="/nuvem_ideias_bg.jpg?v=1"
        />

        {/* Barra Padrão de Navegação entre Sub-Abas */}
        <ModuleTabs
          tabs={[
            { id: 'dashboard', label: 'Dashboard e Indicadores', icon: LayoutDashboard },
            { id: 'mural_ideias', label: 'Mural e Banco de Ideias', icon: Lightbulb, badge: ideias.length },
            { id: 'nova_ideia', label: 'Registrar Nova Ideia', icon: PlusCircle }
          ]}
          activeTab={activeTab}
          onChange={(tabId) => setActiveTab(tabId as NuvemTab)}
          themeColor="amber"
        />

        {/* Conteúdo Dinâmico da Sub-Aba Ativa */}
        <div className="w-full">
          {activeTab === 'dashboard' && (
            <NuvemDashboardTab
              ideias={ideias}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'mural_ideias' && (
            <NuvemBancoIdeiasTab
              ideias={ideias}
              onUpdateIdeia={handleUpdateIdeia}
              onDeleteIdeia={handleDeleteIdeia}
              onNavigateToNova={() => setActiveTab('nova_ideia')}
              canManage={canManage}
              currentUserName={user?.username || 'Gestão TALOS'}
            />
          )}

          {activeTab === 'nova_ideia' && (
            <NuvemNovaIdeiaTab
              onSubmitIdeia={handleCreateIdeia}
              currentUser={user}
              users={users}
              onSuccessNavigate={() => setActiveTab('mural_ideias')}
            />
          )}
        </div>

      </ModuleContainer>
    </div>
  );
};

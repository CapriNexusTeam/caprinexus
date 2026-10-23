import React, { useState, useEffect, useMemo } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs } from '../ModuleTabs';
import { ContextualCreateButton } from '../common';
import { AvaliacaoDesempenhoItem } from '../../types';
import { AvaliacaoTab, DOCUMENT_CODE, DOCUMENT_REV } from './types';
import { loadStoredAvaliacoes, saveStoredAvaliacoes } from './mockData';
import { AvaliacaoDashboardTab } from './tabs/AvaliacaoDashboardTab';
import { AvaliacaoHistoricoTab } from './tabs/AvaliacaoHistoricoTab';
import { AvaliacaoNovaTab } from './tabs/AvaliacaoNovaTab';
import { AvaliacaoCriteriosTab } from './tabs/AvaliacaoCriteriosTab';
import { AvaliacaoFichaModal } from './components/AvaliacaoFichaModal';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useNotify } from '../../context/NotificationContext';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { Award, LayoutDashboard, ClipboardCheck, UserCheck, Sliders } from 'lucide-react';

export const AvaliacaoDesempenhoModuleView: React.FC = () => {
  const { user } = useAuth();
  const { users, logAction } = useData();
  const { notify } = useNotify();

  // Sub-aba ativa (Inicia sempre na primeira aba padrão 'dashboard')
  const [activeTab, setActiveTab] = useState<AvaliacaoTab>('dashboard');

  // Expurgar qualquer preferência legada de sub-aba
  useEffect(() => {
    try {
      localStorage.removeItem('talos_avaliacao_desempenho_subtab');
    } catch {}
  }, []);

  // Modal para exibir ficha individual
  const [modalFicha, setModalFicha] = useState<AvaliacaoDesempenhoItem | null>(null);

  // Coleção Firestore em tempo real
  const {
    data: firestoreData,
    addDoc: firestoreAddDoc,
    updateDoc: firestoreUpdateDoc,
    deleteDoc: firestoreDeleteDoc,
    loading
  } = useFirestoreCollection<AvaliacaoDesempenhoItem>('avaliacao_desempenho', {
    orderByField: 'dataAvaliacao',
    orderDirection: 'desc'
  });

  // Fallback e cache local
  const [localFallbackData, setLocalFallbackData] = useState<AvaliacaoDesempenhoItem[]>(() => loadStoredAvaliacoes());

  const avaliacoes = useMemo(() => {
    if (!loading && firestoreData) {
      return firestoreData;
    }
    if (firestoreData && firestoreData.length > 0) {
      return firestoreData;
    }
    return localFallbackData;
  }, [loading, firestoreData, localFallbackData]);

  // Persistir em cache local
  useEffect(() => {
    if (!loading && firestoreData) {
      saveStoredAvaliacoes(firestoreData);
    } else if (avaliacoes.length > 0) {
      saveStoredAvaliacoes(avaliacoes);
    }
  }, [loading, firestoreData, avaliacoes]);

  const canManage = user?.role === 'admin' || user?.role === 'control' || user?.role === 'manutencao';

  // Handler: Submeter Nova Avaliação
  const handleCreateAvaliacao = async (nova: Omit<AvaliacaoDesempenhoItem, 'id' | 'createdAt'>) => {
    const id = `aval-${Date.now()}`;
    const itemCompleto: AvaliacaoDesempenhoItem = {
      ...nova,
      id,
      createdAt: new Date().toISOString()
    };

    try {
      await firestoreAddDoc(itemCompleto);
    } catch (err) {
      console.warn('[AvaliacaoDesempenho] Gravando offline/localmente:', err);
      const updated = [itemCompleto, ...localFallbackData];
      setLocalFallbackData(updated);
      saveStoredAvaliacoes(updated);
    }

    logAction('Nova Avaliação de Desempenho Registrada', {
      avaliacaoId: id,
      colaborador: nova.colaboradorNome,
      cargo: nova.cargo,
      notaFinal: nova.notaFinal,
      classificacao: nova.classificacao,
      modulo: 'avaliacao_desempenho'
    });

    notify.success(`A avaliação de ${nova.colaboradorNome} foi registrada com nota final ${nova.notaFinal}%.`, 'Avaliação Concluída!');
  };

  // Handler: Excluir Avaliação
  const handleDeleteAvaliacao = async (id: string) => {
    try {
      await firestoreDeleteDoc(id);
    } catch (err) {
      console.warn('[AvaliacaoDesempenho] Excluindo offline/localmente:', err);
      const updated = localFallbackData.filter(a => a.id !== id);
      setLocalFallbackData(updated);
      saveStoredAvaliacoes(updated);
    }

    logAction('Exclusão de Avaliação de Desempenho', {
      avaliacaoId: id,
      modulo: 'avaliacao_desempenho'
    });

    notify.info('O registro foi removido do histórico.', 'Avaliação Excluída');
  };

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo (35% Opacidade conforme AGENTS.md) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/avaliacao_desempenho_bg.jpg?v=1" 
          alt="Avaliação de Desempenho e Metas" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-indigo-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        
        {/* Breadcrumb Oficial */}
        <nav className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
          <span>Recursos Humanos e Gestão</span>
          <span>/</span>
          <span className="font-semibold text-slate-800 dark:text-slate-200">Avaliação de Desempenho</span>
        </nav>

        {/* Banner Superior Padrão */}
        <ModuleBanner
          title="Avaliação de Desempenho e Metas Operacionais"
          subtitle="Acompanhamento de metas quantitativas, avaliação de competências e plano de desenvolvimento para Armazém, Empilhadeiras e Manutenção."
          badgeText={`${DOCUMENT_CODE} • ${DOCUMENT_REV}`}
          icon={<Award size={24} />}
          themeColor="indigo"
          backgroundImage="/avaliacao_desempenho_bg.jpg?v=1"
        />

        {/* Barra Padrão de Navegação entre Sub-Abas */}
        <ModuleTabs
          tabs={[
            { id: 'dashboard', label: 'Dashboard e Indicadores', icon: LayoutDashboard },
            { id: 'historico', label: 'Quadro de Avaliações', icon: ClipboardCheck, badge: avaliacoes.length },
            { id: 'nova_avaliacao', label: 'Nova Avaliação', icon: UserCheck },
            { id: 'matriz_criterios', label: 'Matriz por Cargo', icon: Sliders }
          ]}
          activeTab={activeTab}
          onChange={(tabId) => setActiveTab(tabId as AvaliacaoTab)}
          themeColor="indigo"
        />

        {/* Conteúdo Dinâmico da Sub-Aba Ativa */}
        <div className="w-full">
          {activeTab === 'dashboard' && (
            <AvaliacaoDashboardTab
              avaliacoes={avaliacoes}
              onNavigateTab={(tab) => setActiveTab(tab)}
              onViewFicha={(item) => setModalFicha(item)}
            />
          )}

          {activeTab === 'historico' && (
            <AvaliacaoHistoricoTab
              avaliacoes={avaliacoes}
              onDeleteAvaliacao={handleDeleteAvaliacao}
              onNavigateToNova={() => setActiveTab('nova_avaliacao')}
              canManage={canManage}
            />
          )}

          {activeTab === 'nova_avaliacao' && (
            <AvaliacaoNovaTab
              onSubmitAvaliacao={handleCreateAvaliacao}
              currentUser={user}
              users={users}
              onSuccessNavigate={() => setActiveTab('historico')}
            />
          )}

          {activeTab === 'matriz_criterios' && (
            <AvaliacaoCriteriosTab />
          )}
        </div>

        {/* FAB Contextual de Criação */}
        <ContextualCreateButton
          label="Nova Avaliação"
          onClick={() => setActiveTab('nova_avaliacao')}
          options={[
            {
              id: 'nova-avaliacao-fab',
              label: 'Cadastrar Avaliação de Desempenho',
              icon: <Award size={16} />,
              onClick: () => setActiveTab('nova_avaliacao')
            }
          ]}
          themeColor="indigo"
        />

      </ModuleContainer>

      {/* Modal Ficha Individual */}
      {modalFicha && (
        <AvaliacaoFichaModal
          isOpen={!!modalFicha}
          onClose={() => setModalFicha(null)}
          avaliacao={modalFicha}
        />
      )}
    </div>
  );
};

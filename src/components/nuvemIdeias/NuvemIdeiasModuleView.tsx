import React, { useState, useEffect, useMemo } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs } from '../ModuleTabs';
import { NuvemIdeiaItem } from '../../types';
import { NuvemTab, DOCUMENT_CODE, DOCUMENT_REV, normalizarStatusIdeia, SETORES_PADRAO, BENEFICIOS_PADRAO } from './types';
import { loadStoredIdeias, saveStoredIdeias } from './mockData';
import { NuvemDashboardTab } from './tabs/NuvemDashboardTab';
import { NuvemBancoIdeiasTab } from './tabs/NuvemBancoIdeiasTab';
import { NuvemNovaIdeiaModal } from './components/NuvemNovaIdeiaModal';
import { NuvemIdeiasNotificacoesPopover } from './components/NuvemIdeiasNotificacoesPopover';
import { ModuloSugestoesTab } from '../common/moduleExtras/ModuloSugestoesTab';
import { ModuloLogsTab } from '../common/moduleExtras/ModuloLogsTab';
import { ModuloSugestao, ModuloLog, ModuloLogAcao } from '../common/moduleExtras/types';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useNotify } from '../../context/NotificationContext';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { Lightbulb, LayoutDashboard, Sparkles, MessageSquare, History, Plus } from 'lucide-react';
import { isMasterAdmin } from '../../rbac';
import { Collaborator } from '../horasExtras/types';

const STORAGE_KEY_SUGESTOES = 'talos_nuvem_ideias_sugestoes';
const STORAGE_KEY_LOGS = 'talos_nuvem_ideias_logs';
const STORAGE_KEY_SETORES = 'talos_nuvem_ideias_custom_setores';
const STORAGE_KEY_BENEFICIOS = 'talos_nuvem_ideias_custom_beneficios';

const ONDE_SE_APLICA_PRESETS = [
  'Dashboard e Indicadores',
  'Banco de Ideias',
  'Cadastro de Nova Ideia',
  'Triagem e Avaliação de Ideias',
  'Filtros e Relatórios',
  'Geral do Módulo'
];

export const NuvemIdeiasModuleView: React.FC = () => {
  const { user } = useAuth();
  const { users } = useData();
  const { notify } = useNotify();

  // Sub-aba ativa (recuperada do cache local)
  const [activeTab, setActiveTab] = useState<NuvemTab>(() => {
    try {
      const saved = localStorage.getItem('talos_nuvem_ideias_subtab');
      if (saved && ['dashboard', 'banco_ideias', 'sugestoes', 'logs'].includes(saved)) {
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

  // Coleção Firestore de Ideias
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

  // Base fallback local de Ideias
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

  // Persistir ideias localmente
  useEffect(() => {
    if (!loading && firestoreData) {
      saveStoredIdeias(firestoreData);
    } else if (ideias.length > 0) {
      saveStoredIdeias(ideias);
    }
  }, [loading, firestoreData, ideias]);

  // Base Oficial de Colaboradores (Gestão -> Cadastro -> Colaboradores)
  const { data: firestoreColabs } = useFirestoreCollection<Collaborator>('horas_extras_colaboradores', {
    orderByField: 'name',
    orderDirection: 'asc'
  });

  const collaborators = useMemo<Collaborator[]>(() => {
    if (firestoreColabs && firestoreColabs.length > 0) {
      return firestoreColabs;
    }
    if (users && users.length > 0) {
      return users.map(u => ({
        id: u.id,
        name: u.username,
        role: u.cargo || u.specialty || 'Colaborador',
        status: 'Ativo',
        department: 'Operações / Armazém',
        email: u.email
      }));
    }
    return [];
  }, [firestoreColabs, users]);

  // Setores flexíveis (combina padrão com customizados criados pelo usuário)
  const [customSetores, setCustomSetores] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_SETORES);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const availableSetores = useMemo(() => {
    const set = new Set([...SETORES_PADRAO, ...customSetores]);
    ideias.forEach(i => { if (i.setor) set.add(i.setor); });
    return Array.from(set);
  }, [customSetores, ideias]);

  // Benefícios flexíveis
  const [customBeneficios, setCustomBeneficios] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_BENEFICIOS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const availableBeneficios = useMemo(() => {
    const set = new Set([...BENEFICIOS_PADRAO, ...customBeneficios]);
    ideias.forEach(i => { if (i.beneficioEsperado) set.add(i.beneficioEsperado); });
    return Array.from(set);
  }, [customBeneficios, ideias]);

  const handleAddNewSetor = (novo: string) => {
    if (!customSetores.includes(novo)) {
      const updated = [...customSetores, novo];
      setCustomSetores(updated);
      try { localStorage.setItem(STORAGE_KEY_SETORES, JSON.stringify(updated)); } catch {}
    }
  };

  const handleAddNewBeneficio = (novo: string) => {
    if (!customBeneficios.includes(novo)) {
      const updated = [...customBeneficios, novo];
      setCustomBeneficios(updated);
      try { localStorage.setItem(STORAGE_KEY_BENEFICIOS, JSON.stringify(updated)); } catch {}
    }
  };

  // 1. Sincronização de Sugestões do Módulo
  const {
    data: firestoreSugestoes,
    addDoc: addSugestaoFirestore,
    updateDoc: updateSugestaoFirestore,
    deleteDoc: deleteSugestaoFirestore
  } = useFirestoreCollection<ModuloSugestao>('nuvem_ideias_sugestoes', {
    orderByField: 'dataHoraIso',
    orderDirection: 'desc'
  });

  const [localSugestoes, setLocalSugestoes] = useState<ModuloSugestao[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_SUGESTOES);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (firestoreSugestoes && firestoreSugestoes.length > 0) {
      setLocalSugestoes(firestoreSugestoes);
      try { localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(firestoreSugestoes)); } catch {}
    }
  }, [firestoreSugestoes]);

  // 2. Sincronização de Logs de Auditoria do Módulo
  const {
    data: firestoreLogs,
    addDoc: addLogFirestore,
    deleteDoc: deleteLogFirestore
  } = useFirestoreCollection<ModuloLog>('nuvem_ideias_logs', {
    orderByField: 'dataHora',
    orderDirection: 'desc'
  });

  const [localLogs, setLocalLogs] = useState<ModuloLog[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_LOGS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (firestoreLogs && firestoreLogs.length > 0) {
      setLocalLogs(firestoreLogs);
      try { localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(firestoreLogs)); } catch {}
    }
  }, [firestoreLogs]);

  const currentUserName = user?.username || user?.email?.split('@')[0] || 'Gestão TALOS';

  // Registrar Log Automático (Item 24 e 31)
  const registrarLog = async (acao: ModuloLogAcao, titulo: string, detalhes?: string) => {
    const id = `log-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`;
    const newLog: ModuloLog = {
      id,
      dataHora: new Date().toISOString(),
      usuario: currentUserName,
      acao,
      titulo,
      detalhes
    };

    setLocalLogs(prev => {
      const updated = [newLog, ...prev].slice(0, 500);
      try { localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(updated)); } catch {}
      return updated;
    });

    try { await addLogFirestore(newLog, id); } catch (_) {}
  };

  // Handlers de Sugestões do Módulo
  const handleAddSugestao = async (sugestao: Omit<ModuloSugestao, 'id'> & { id?: string }) => {
    const id = sugestao.id || `sug-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`;
    const nova: ModuloSugestao = { ...sugestao, id };

    setLocalSugestoes(prev => {
      const updated = [nova, ...prev];
      try { localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(updated)); } catch {}
      return updated;
    });

    try { await addSugestaoFirestore(nova, id); } catch (_) {}
    await registrarLog('SUGESTAO', `Nova sugestão para a Nuvem de Ideias`, `Sugestão: "${sugestao.sugestao}" | Onde: ${sugestao.ondeSeAplica}`);
    notify.success('Sua sugestão de melhoria do módulo foi enviada com sucesso!', 'Sugestão Registrada');
  };

  const handleUpdateSugestao = async (id: string, updates: Partial<ModuloSugestao>) => {
    setLocalSugestoes(prev => {
      const updated = prev.map(s => s.id === id ? { ...s, ...updates } : s);
      try { localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(updated)); } catch {}
      return updated;
    });
    try { await updateSugestaoFirestore(id, updates); } catch (_) {}
  };

  const handleDeleteSugestao = async (id: string) => {
    setLocalSugestoes(prev => {
      const updated = prev.filter(s => s.id !== id);
      try { localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(updated)); } catch {}
      return updated;
    });
    try { await deleteSugestaoFirestore(id); } catch (_) {}
  };

  const handleBatchDeleteSugestoes = async (ids: string[]) => {
    const idsSet = new Set(ids);
    setLocalSugestoes(prev => {
      const updated = prev.filter(s => !idsSet.has(s.id));
      try { localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(updated)); } catch {}
      return updated;
    });
    for (const id of ids) {
      try { await deleteSugestaoFirestore(id); } catch (_) {}
    }
  };

  const handleClearLogs = async () => {
    const count = localLogs.length;
    setLocalLogs([]);
    try { localStorage.removeItem(STORAGE_KEY_LOGS); } catch {}
    for (const log of localLogs) {
      try { await deleteLogFirestore(log.id); } catch (_) {}
    }
    await registrarLog('LIMPEZA', `Limpeza de logs de auditoria`, `${count} logs expurgados`);
  };

  // Permissão de gestão
  const canManage = isMasterAdmin(user);

  // Modal de Nova Ideia
  const [isNovaIdeiaModalOpen, setIsNovaIdeiaModalOpen] = useState(false);

  // Handler: Submeter Nova Ideia
  const handleCreateIdeia = async (novaIdeia: Omit<NuvemIdeiaItem, 'id' | 'createdAt'>) => {
    const id = `ideia-${Date.now()}`;
    const itemCompleto: NuvemIdeiaItem = {
      ...novaIdeia,
      id,
      createdAt: new Date().toISOString()
    };

    try {
      await firestoreAddDoc(itemCompleto, id);
    } catch (err) {
      console.warn('[NuvemIdeias] Gravando offline/localmente:', err);
      const updated = [itemCompleto, ...localFallbackData];
      setLocalFallbackData(updated);
      saveStoredIdeias(updated);
    }

    // Registrar no Log de Auditoria
    await registrarLog(
      'CRIACAO',
      `Nova ideia registrada: ${novaIdeia.colaborador}`,
      `Autor: ${novaIdeia.colaborador} | Setor: ${novaIdeia.setor} | Benefício: ${novaIdeia.beneficioEsperado} | Ideia: "${novaIdeia.ideia}"`
    );

    notify.success(`A sugestão de ${novaIdeia.colaborador} foi cadastrada no Banco de Ideias!`, 'Ideia Registrada!');
  };

  // Handler: Atualizar Ideia (Mudança de status ou ações)
  const handleUpdateIdeia = async (id: string, fields: Partial<NuvemIdeiaItem>) => {
    const target = ideias.find(i => i.id === id);
    const statusAnterior = target ? normalizarStatusIdeia(target.status) : 'INDEFINIDO';
    const novoStatus = fields.status ? normalizarStatusIdeia(fields.status) : statusAnterior;

    try {
      await firestoreUpdateDoc(id, fields);
    } catch (err) {
      console.warn('[NuvemIdeias] Atualizando offline/localmente:', err);
      const updated = localFallbackData.map(i => i.id === id ? { ...i, ...fields, updatedAt: new Date().toISOString() } : i);
      setLocalFallbackData(updated);
      saveStoredIdeias(updated);
    }

    // Registrar no Log de Auditoria
    await registrarLog(
      'STATUS',
      `Atualização da ideia de ${target?.colaborador || 'Colaborador'}`,
      `Status anterior: ${statusAnterior} | Novo status: ${novoStatus} | Observações: ${fields.acaoTomada || 'Nenhuma'}`
    );

    notify.success('A avaliação e o status da ideia foram salvos com sucesso.', 'Ideia Atualizada!');
  };

  // Handler: Excluir Ideia
  const handleDeleteIdeia = async (id: string) => {
    const target = ideias.find(i => i.id === id);
    try {
      await firestoreDeleteDoc(id);
    } catch (err) {
      console.warn('[NuvemIdeias] Excluindo offline/localmente:', err);
      const updated = localFallbackData.filter(i => i.id !== id);
      setLocalFallbackData(updated);
      saveStoredIdeias(updated);
    }

    await registrarLog(
      'EXCLUSAO',
      `Ideia excluída: ${target?.colaborador || id}`,
      `Registro excluído por ${currentUserName}. Setor: ${target?.setor || 'N/A'}`
    );

    notify.info('O registro foi excluído do banco de ideias.', 'Ideia Removida');
  };

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo (35% Opacidade conforme AGENTS.md) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/nuvem_ideias_bg.jpg?v=1" 
          alt="Identificação Visual da Nuvem de Ideias" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        
        {/* Banner Superior Padrão */}
        <ModuleBanner
          title="Nuvem de Ideias e Melhoria Contínua"
          subtitle="Inovação participativa: problemas identificados, soluções propostas e ações gerenciais na fábrica e no armazém."
          badgeText={`${DOCUMENT_CODE} • ${DOCUMENT_REV}`}
          icon={<Lightbulb size={24} />}
          themeColor="amber"
          backgroundImage="/nuvem_ideias_bg.jpg?v=1"
        />

        {/* Barra Padrão de Navegação entre Sub-Abas com Popover de Notificações */}
        <ModuleTabs
          tabs={[
            { id: 'dashboard', label: 'Dashboard e Indicadores', icon: LayoutDashboard },
            { id: 'banco_ideias', label: 'Banco de Ideias', icon: Lightbulb, badge: ideias.length },
            { id: 'sugestoes', label: 'Sugestões', icon: MessageSquare, badge: localSugestoes.length },
            { id: 'logs', label: 'Log', icon: History }
          ]}
          activeTab={activeTab}
          onChange={(tabId) => setActiveTab(tabId as NuvemTab)}
          themeColor="amber"
          extraActions={
            <NuvemIdeiasNotificacoesPopover
              ideias={ideias}
              onNavigateToTab={(tab) => setActiveTab(tab as NuvemTab)}
            />
          }
        />

        {/* Conteúdo Dinâmico da Sub-Aba Ativa */}
        <div className="w-full">
          {activeTab === 'dashboard' && (
            <NuvemDashboardTab
              ideias={ideias}
              onNavigateTab={(tab) => setActiveTab(tab)}
              onOpenNovaModal={() => setIsNovaIdeiaModalOpen(true)}
            />
          )}

          {activeTab === 'banco_ideias' && (
            <NuvemBancoIdeiasTab
              ideias={ideias}
              onUpdateIdeia={handleUpdateIdeia}
              onDeleteIdeia={handleDeleteIdeia}
              onOpenNovaModal={() => setIsNovaIdeiaModalOpen(true)}
              canManage={canManage}
              currentUserName={currentUserName}
            />
          )}

          {activeTab === 'sugestoes' && (
            <ModuloSugestoesTab
              sugestoes={localSugestoes}
              onAddSugestao={handleAddSugestao}
              onUpdateSugestao={handleUpdateSugestao}
              onDeleteSugestao={handleDeleteSugestao}
              onBatchDeleteSugestoes={handleBatchDeleteSugestoes}
              ondeSeAplicaPresets={ONDE_SE_APLICA_PRESETS}
              areaName="Nuvem de Ideias"
              themeColor="amber"
              onRegistrarLog={registrarLog}
            />
          )}

          {activeTab === 'logs' && (
            <ModuloLogsTab
              logs={localLogs}
              onClearLogs={handleClearLogs}
              areaName="Nuvem de Ideias"
              themeColor="amber"
            />
          )}
        </div>

      </ModuleContainer>

      {/* Botão Flutuante no Canto Inferior Direito: Lâmpada + Símbolo de + (Item 15) */}
      <div className="fixed bottom-24 sm:bottom-8 right-5 sm:right-7 z-50 flex flex-col items-end gap-2 print:hidden group">
        <button
          type="button"
          onClick={() => setIsNovaIdeiaModalOpen(true)}
          aria-label="Nova Ideia"
          className="h-14 px-5 rounded-full flex items-center justify-center gap-2.5 shadow-2xl transition-all duration-300 active:scale-95 cursor-pointer text-slate-950 font-black text-xs uppercase tracking-wider ring-4 ring-amber-300/50 dark:ring-amber-900/60 bg-amber-500 hover:bg-amber-400 hover:scale-105 shadow-amber-500/40"
          title="Nova Ideia de Melhoria"
        >
          <div className="relative flex items-center justify-center">
            <Lightbulb size={22} className="stroke-[2.5]" />
            <Plus size={12} className="absolute -top-1.5 -right-2 stroke-[3] text-slate-950 bg-amber-400 rounded-full p-0.5" />
          </div>
          <span className="hidden sm:inline font-black tracking-wide">Nova Ideia</span>
        </button>
      </div>

      {/* Modal Centralizado de Cadastro de Nova Ideia */}
      {isNovaIdeiaModalOpen && (
        <NuvemNovaIdeiaModal
          isOpen={isNovaIdeiaModalOpen}
          onClose={() => setIsNovaIdeiaModalOpen(false)}
          onSubmit={handleCreateIdeia}
          collaborators={collaborators}
          availableSetores={availableSetores}
          availableBeneficios={availableBeneficios}
          onAddNewSetor={handleAddNewSetor}
          onAddNewBeneficio={handleAddNewBeneficio}
        />
      )}
    </div>
  );
};

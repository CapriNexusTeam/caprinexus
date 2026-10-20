import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs } from '../ModuleTabs';
import React, { useState, useEffect, useMemo } from 'react';
import { useUI } from '../../context/UIContext';
import { useNotify } from '../../context/NotificationContext';
import { 
  Clock, 
  LayoutDashboard, 
  TableProperties,
  Plus
} from 'lucide-react';
import { HeTab, Collaborator, OvertimeRecord, DOCUMENT_CODE, DOCUMENT_REV, isRhUser } from './types';
import { 
  loadStoredOvertimeRecords, 
  saveStoredOvertimeRecords,
  sanitizeOvertimeRecord,
} from './mockData';
import { HeDashboardTab } from './tabs/HeDashboardTab';
import { HeRegistroTab } from './tabs/HeRegistroTab';
import { HeLancamentoModal } from './components/HeLancamentoModal';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { notificationEngine } from '../../services/notificationEngine';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';

export const HorasExtrasModuleView: React.FC = () => {
  const { user } = useAuth();
  const { users, logAction } = useData();
  const { notify } = useNotify();

  // Sub-aba ativa (Inicia sempre na primeira aba padrão 'dashboard')
  const [activeTab, setActiveTab] = useState<HeTab>('dashboard');

  // Modal Unificado de Novo Lançamento de Hora Extra acionado pelo Botão Flutuante (+)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Expurgar qualquer preferência legada de sub-aba
  useEffect(() => {
    try {
      localStorage.removeItem('talos_horas_extras_subtab');
    } catch {}
  }, []);

  // Cadastro Central de Colaboradores sincronizado no Firestore
  const {
    data: localCollaborators,
  } = useFirestoreCollection<Collaborator>('horas_extras_colaboradores', {
    orderByField: 'name',
    orderDirection: 'asc'
  });

  // Base fallback caso o cadastro exclusivo ainda não possua registros inseridos
  const fallbackCollaborators = useMemo<Collaborator[]>(() => {
    if (users && users.length > 0) {
      return users.map(u => ({
        id: u.id,
        name: u.username,
        role: u.cargo || u.specialty || 'Colaborador',
        status: 'Ativo',
        department: 'Operações / Armazém',
        email: u.email,
        dataAdmissao: u.dataAdmissao
      }));
    }
    return [];
  }, [users]);

  // Colaboradores efetivos utilizados nos lançamentos de Horas Extras (prioriza os cadastrados localmente)
  const effectiveCollaborators = useMemo<Collaborator[]>(() => {
    if (localCollaborators && localCollaborators.length > 0) {
      return localCollaborators;
    }
    return fallbackCollaborators;
  }, [localCollaborators, fallbackCollaborators]);

  // Registros de horas extras sincronizados em tempo real no Cloud Firestore
  const {
    data: rawRecords,
    addDoc: firestoreAddDoc,
    updateDoc: firestoreUpdateDoc,
    deleteDoc: firestoreDeleteDoc,
    batchAdd: firestoreBatchAdd,
    batchDelete: firestoreBatchDelete,
  } = useFirestoreCollection<OvertimeRecord>('horas_extras', {
    orderByField: 'data',
    orderDirection: 'desc'
  });

  // Base local persistente com fallback automático
  const [localRecords, setLocalRecords] = useState<OvertimeRecord[]>(() => loadStoredOvertimeRecords());

  // Registros de horas extras efetivos: prioriza os sincronizados do Firestore; caso vazio, utiliza os registros locais
  const records = useMemo(() => {
    const source = (rawRecords && rawRecords.length > 0) ? rawRecords : localRecords;
    return source.map(sanitizeOvertimeRecord);
  }, [rawRecords, localRecords]);

  // Sempre sincroniza com localStorage para contingência offline
  useEffect(() => {
    if (records.length > 0) {
      saveStoredOvertimeRecords(records);
    }
  }, [records]);

  // Auto-recuperação/persistência: se o Firestore estiver vazio mas existirem registros locais válidos, faz upload para o Firestore
  useEffect(() => {
    if ((!rawRecords || rawRecords.length === 0) && localRecords.length > 0) {
      if (firestoreBatchAdd) {
        firestoreBatchAdd(localRecords).catch(console.warn);
      }
    }
  }, [rawRecords, localRecords, firestoreBatchAdd]);

  // Contagem de pendências para badge
  const pendingCount = useMemo(() => {
    return records.filter(r => !r.validadoRh).length;
  }, [records]);

  // Sincronizar Notificação Central de Horas Extras Pendentes via NotificationEngine
  useEffect(() => {
    if (pendingCount > 0) {
      notificationEngine.emitEvent({
        deduplicationKey: 'he-pending-batch-global',
        tipo: 'hora_extra',
        prioridade: 'ATENÇÃO',
        titulo: `${pendingCount} hora(s) extra(s) aguardando validação`,
        mensagem: `Existem ${pendingCount} apontamento(s) de horas extras pendentes de validação pelo RH.`,
        modulo: 'horas_extras',
        moduloLabel: 'Horas Extras',
        entityType: 'he',
        entityId: 'he-batch-pending',
        destinatarios: ['admin', 'control'],
        targetView: 'horas_extras',
        targetTab: 'dashboard'
      });
    } else {
      // Se não há pendentes, descarta/remove a notificação do painel
      notificationEngine.dismissNotification('he-pending-batch-global', user?.email || 'system');
    }
  }, [pendingCount, user?.email]);

  const showToast = (msg: string, type: 'success' | 'info' | 'warning' | 'error' = 'success', title?: string) => {
    notify[type]({
      title: title || (type === 'success' ? 'Sucesso' : type === 'error' ? 'Atenção' : type === 'warning' ? 'Aviso' : 'Informação'),
      message: msg
    });
    try {
      window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'horas_extras' } }));
    } catch (_) {}
  };

  // Handlers para Registros de HE no Firestore
  const handleAddRecord = async (recordData: Omit<OvertimeRecord, 'id'>) => {
    const id = `he-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const newRecord: OvertimeRecord = {
      ...recordData,
      id,
    };
    setLocalRecords(prev => [newRecord, ...prev]);
    saveStoredOvertimeRecords([newRecord, ...records]);
    await firestoreAddDoc(newRecord, id);
    showToast(`Hora extra registrada para ${newRecord.colaborador}!`, 'success', 'Hora Extra Registrada');
  };

  const handleUpdateRecord = async (updatedRecord: OvertimeRecord) => {
    setLocalRecords(prev => prev.map(r => r.id === updatedRecord.id ? updatedRecord : r));
    saveStoredOvertimeRecords(records.map(r => r.id === updatedRecord.id ? updatedRecord : r));
    await firestoreUpdateDoc(updatedRecord.id, updatedRecord);
    showToast('Lançamento atualizado com sucesso!');
  };

  const handleDeleteRecord = async (id: string) => {
    try {
      setLocalRecords(prev => prev.filter(r => r.id !== id));
      saveStoredOvertimeRecords(records.filter(r => r.id !== id));
      await firestoreDeleteDoc(id);
      showToast('Lançamento excluído definitivamente!', 'info');
    } catch (err) {
      console.error('Erro ao excluir lançamento de horas extras:', err);
      showToast('Erro ao excluir o lançamento.', 'error');
    }
  };

  const handleToggleValidate = async (id: string) => {
    // Permissão restrita exclusivamente a colaboradoras/colaboradores do setor de RH ou Administrador
    if (!isRhUser(user)) {
      showToast('Apenas colaboradoras/colaboradores do setor de Recursos Humanos (RH) possuem permissão para validar horas extras.', 'error');
      return;
    }

    const target = records.find(r => r.id === id);
    if (!target) return;
    const nextVal = !target.validadoRh;
    const validatorName = user?.username || user?.email || 'RH Corporativo';

    await firestoreUpdateDoc(id, {
      validadoRh: nextVal,
      dataValidacao: nextVal ? new Date().toISOString().split('T')[0] : undefined,
      validadoPor: nextVal ? validatorName : undefined,
    });

    showToast(nextVal ? 'Lançamento validado pelo RH!' : 'Lançamento marcado como pendente.', nextVal ? 'success' : 'info');
    logAction(nextVal ? 'Validação de Horas Extras pelo RH' : 'Revogação de Validação de HE pelo RH', {
      id,
      colaborador: target.colaborador,
      validador: validatorName,
      modulo: 'horas_extras'
    });
  };

  const handleBatchValidate = async (ids: string[], validate: boolean) => {
    // Permissão restrita exclusivamente a colaboradoras/colaboradores do setor de RH ou Administrador
    if (!isRhUser(user)) {
      showToast('Apenas colaboradoras/colaboradores do setor de Recursos Humanos (RH) possuem permissão para validar horas extras.', 'error');
      return;
    }

    const validatorName = user?.username || user?.email || 'RH Corporativo';
    const todayStr = new Date().toISOString().split('T')[0];

    for (const id of ids) {
      await firestoreUpdateDoc(id, {
        validadoRh: validate,
        dataValidacao: validate ? todayStr : undefined,
        validadoPor: validate ? validatorName : undefined,
      });
    }

    logAction(validate ? 'Validação em Lote de HE pelo RH' : 'Revogação em Lote de HE pelo RH', {
      ids,
      quantidade: ids.length,
      validador: validatorName,
      modulo: 'horas_extras'
    });

    showToast(`${ids.length} registro(s) ${validate ? 'validados pelo RH' : 'retornados a pendentes'} com sucesso!`);
  };

  const handleBatchDelete = async (ids: string[]) => {
    try {
      const idsSet = new Set(ids);
      setLocalRecords(prev => prev.filter(r => !idsSet.has(r.id)));
      saveStoredOvertimeRecords(records.filter(r => !idsSet.has(r.id)));
      await firestoreBatchDelete(ids);
      showToast(`${ids.length} registros excluídos definitivamente!`, 'info');
    } catch (err) {
      console.error('Erro na exclusão em lote de horas extras:', err);
      showToast('Erro ao excluir registros em lote.', 'error');
    }
  };

  const handleBatchDateChange = async (ids: string[], newDate: string) => {
    for (const id of ids) {
      await firestoreUpdateDoc(id, { data: newDate });
    }
    showToast(`Data de ${ids.length} registros atualizada para ${newDate.split('-').reverse().join('/')}!`);
  };

  const handleBatchAddRecords = async (newRecords: Omit<OvertimeRecord, 'id'>[]) => {
    const formattedWithIds: OvertimeRecord[] = newRecords.map((r, idx) => ({
      ...r,
      id: `he-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
    }));

    setLocalRecords(prev => [...formattedWithIds, ...prev]);
    saveStoredOvertimeRecords([...formattedWithIds, ...records]);

    if (firestoreBatchAdd) {
      await firestoreBatchAdd(formattedWithIds);
    } else {
      for (const r of formattedWithIds) {
        await firestoreAddDoc(r, r.id);
      }
    }
    showToast(`${newRecords.length} lançamentos de Horas Extras adicionados com sucesso!`, 'success');
  };

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo da aba Horas Extras (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/horas_extras_bg.jpg?v=1" 
          alt="Controle de Horas Extras e Turno Estendido" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-indigo-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Standard Top Banner */}
        <ModuleBanner
          title="Controle e Aprovação de Horas Extras"
          subtitle="Gestão de apontamentos e validação de horas extras."
          badgeText={`${DOCUMENT_CODE} • ${DOCUMENT_REV}`}
          icon={<Clock size={24} />}
          themeColor="indigo"
          backgroundImage="/horas_extras_bg.jpg?v=1"
        />

        {/* ModuleTabs Standard Navigation Bar */}
        <ModuleTabs
          tabs={[
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, badge: pendingCount > 0 ? pendingCount : undefined },
            { id: 'registro_he', label: 'Registro de Horas Extras', icon: TableProperties, badge: records.length },
          ]}
          activeTab={activeTab}
          onChange={(tabId) => setActiveTab(tabId as HeTab)}
          themeColor="indigo"
        />

        {/* Render Active Tab Content */}
        <div className="w-full">
          {activeTab === 'dashboard' && (
            <HeDashboardTab
              records={records}
              onNavigateToTab={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'registro_he' && (
            <HeRegistroTab
              records={records}
              collaborators={effectiveCollaborators}
              onAddRecord={handleAddRecord}
              onBatchAddRecords={handleBatchAddRecords}
              onUpdateRecord={handleUpdateRecord}
              onDeleteRecord={handleDeleteRecord}
              onToggleValidate={handleToggleValidate}
              onBatchValidate={handleBatchValidate}
              onBatchDelete={handleBatchDelete}
              onBatchDateChange={handleBatchDateChange}
              onOpenCreateModal={() => setIsCreateModalOpen(true)}
              showToast={showToast}
            />
          )}
        </div>
      </ModuleContainer>

      {/* Botão de Ação Rápida Flutuante (+) Contextual e Padronizado (Dashboard e Registros) */}
      <div className="fixed bottom-24 sm:bottom-8 right-5 sm:right-7 z-50 flex flex-col items-end gap-2 print:hidden">
        <button
          type="button"
          onClick={() => setIsCreateModalOpen(true)}
          aria-label="Novo Lançamento de Hora Extra"
          className="w-14 h-14 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 active:scale-90 cursor-pointer text-white ring-4 ring-indigo-300 dark:ring-indigo-900 bg-indigo-600 hover:bg-indigo-700 hover:scale-105 z-50 shadow-indigo-600/40"
          title="Novo Lançamento de Hora Extra"
        >
          <Plus size={26} className="stroke-[2.5]" />
        </button>
      </div>

      {/* Modal Unificado de Novo Lançamento de Hora Extra */}
      <HeLancamentoModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSave={(data) => {
          if (Array.isArray(data)) {
            handleBatchAddRecords(data);
          } else {
            handleAddRecord(data);
          }
        }}
        collaborators={effectiveCollaborators}
        existingRecords={records}
      />
    </div>
  );
};

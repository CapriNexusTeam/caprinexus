import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { 
  Car, 
  LayoutDashboard, 
  TableProperties, 
  Lightbulb, 
  History, 
  Plus, 
  AlertCircle,
  CheckCircle2,
  X
} from 'lucide-react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs, TabItem } from '../ModuleTabs';
import { useAuth } from '../../context/AuthContext';
import { useNotify } from '../../context/NotificationContext';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { Collaborator } from '../horasExtras/types';

import { 
  RdvRecord, 
  RdvFilterState, 
  RdvLogItem, 
  RdvSugestaoItem,
  DEFAULT_FLEET_VEHICLES 
} from './types/rdv';
import { 
  loadLocalRdvRecords, 
  saveLocalRdvRecords, 
  loadLocalRdvLogs, 
  saveLocalRdvLogs, 
  loadLocalRdvSugestoes, 
  saveLocalRdvSugestoes, 
  generateNextNumRdv, 
  isUserAuthorizedForPayment, 
  filterRdvRecords, 
  calculateRdvMetrics,
  appendRdvLog,
  syncRdvRecordToFirestore,
  deleteRdvRecordFromFirestore,
  syncRdvSugestaoToFirestore,
  deleteRdvSugestaoFromFirestore,
  updateCollaboratorPixInFirestore
} from './services/rdvService';

import { RdvDashboardTab } from './tabs/RdvDashboardTab';
import { RdvRegistrosTab } from './tabs/RdvRegistrosTab';
import { RdvSugestoesTab } from './tabs/RdvSugestoesTab';
import { RdvLogTab } from './tabs/RdvLogTab';

import { RdvFormModal } from './modals/RdvFormModal';
import { RdvDetalhesModal } from './modals/RdvDetalhesModal';

export const RdvModuleView: React.FC = () => {
  const { user } = useAuth();
  const { notify } = useNotify();

  // Permissão administrativa oficial para pagamentos e exclusões
  const isAuthorizedAdmin = useMemo(() => isUserAuthorizedForPayment(user), [user]);
  const currentUserName = user?.username || user?.email || 'Colaborador';

  // 1. Base Oficial de Colaboradores (horas_extras_colaboradores)
  const { data: firestoreCollaborators } = useFirestoreCollection<Collaborator>('horas_extras_colaboradores', {
    orderByField: 'name',
    orderDirection: 'asc'
  });

  const collaborators = useMemo(() => {
    if (firestoreCollaborators && firestoreCollaborators.length > 0) {
      return firestoreCollaborators;
    }
    try {
      const saved = localStorage.getItem('talos_collaborators_v1');
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    return [];
  }, [firestoreCollaborators]);

  // 2. Base de Registros de Viagem (rdv_records)
  const { 
    data: firestoreRdvs,
    deleteDoc: firestoreDeleteRdv 
  } = useFirestoreCollection<RdvRecord>('rdv_records', {
    orderByField: 'date',
    orderDirection: 'desc'
  });

  const [localRecords, setLocalRecords] = useState<RdvRecord[]>(() => loadLocalRdvRecords());

  // Sincroniza estado com Firestore em tempo real
  useEffect(() => {
    if (firestoreRdvs && firestoreRdvs.length > 0) {
      setLocalRecords(firestoreRdvs);
      saveLocalRdvRecords(firestoreRdvs);
    }
  }, [firestoreRdvs]);

  // 3. Base de Logs de Auditoria (rdv_logs)
  const { data: firestoreLogs } = useFirestoreCollection<RdvLogItem>('rdv_logs', {
    orderByField: 'timestamp',
    orderDirection: 'desc'
  });

  const [localLogs, setLocalLogs] = useState<RdvLogItem[]>(() => loadLocalRdvLogs());

  useEffect(() => {
    if (firestoreLogs && firestoreLogs.length > 0) {
      setLocalLogs(firestoreLogs);
      saveLocalRdvLogs(firestoreLogs);
    }
  }, [firestoreLogs]);

  // 4. Base de Sugestões de Melhoria (rdv_sugestoes)
  const { 
    data: firestoreSugestoes,
    deleteDoc: firestoreDeleteSugestao 
  } = useFirestoreCollection<RdvSugestaoItem>('rdv_sugestoes', {
    orderByField: 'createdAt',
    orderDirection: 'desc'
  });

  const [localSugestoes, setLocalSugestoes] = useState<RdvSugestaoItem[]>(() => loadLocalRdvSugestoes());

  useEffect(() => {
    if (firestoreSugestoes && firestoreSugestoes.length > 0) {
      setLocalSugestoes(firestoreSugestoes);
      saveLocalRdvSugestoes(firestoreSugestoes);
    }
  }, [firestoreSugestoes]);

  // Lista de veículos disponíveis consolidada (frota oficial + cadastrados em registros)
  const availableVehicles = useMemo(() => {
    const set = new Set<string>(DEFAULT_FLEET_VEHICLES);
    localRecords.forEach(r => {
      if (r.vehicle && r.vehicle.trim()) {
        set.add(r.vehicle.trim());
      }
    });
    return Array.from(set).sort();
  }, [localRecords]);

  // Navegação por abas
  const [activeTab, setActiveTab] = useState<'dashboard' | 'registros' | 'sugestoes' | 'logs'>('dashboard');

  // Estado dos filtros reativos (fonte única da verdade)
  const [filterState, setFilterState] = useState<RdvFilterState>({
    period: 'month',
    paymentStatus: 'ALL',
    searchTerm: ''
  });

  const handleFilterChange = useCallback((updates: Partial<RdvFilterState>) => {
    setFilterState(prev => ({ ...prev, ...updates }));
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilterState({
      period: 'all',
      paymentStatus: 'ALL',
      collaboratorId: '',
      vehicle: '',
      startDate: '',
      endDate: '',
      searchTerm: ''
    });
  }, []);

  // Registros filtrados e métricas calculadas em tempo real
  const filteredRecords = useMemo(() => {
    return filterRdvRecords(localRecords, filterState);
  }, [localRecords, filterState]);

  const metrics = useMemo(() => {
    return calculateRdvMetrics(filteredRecords);
  }, [filteredRecords]);

  // Modais
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<RdvRecord | null>(null);

  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<RdvRecord | null>(null);

  const [deletingRecord, setDeletingRecord] = useState<RdvRecord | null>(null);
  const [isProcessingDelete, setIsProcessingDelete] = useState(false);

  // Registro de Log auxiliar
  const logAction = useCallback(async (action: RdvLogItem['action'], description: string, rdv?: RdvRecord) => {
    try {
      const newLog = await appendRdvLog({
        user: currentUserName,
        action,
        description,
        rdvId: rdv?.id,
        numRdv: rdv?.numRdv
      });
      setLocalLogs(prev => [newLog, ...prev.filter(l => l.id !== newLog.id)]);
    } catch (_) {}
  }, [currentUserName]);

  // Salvamento de RDV (Novo ou Edição)
  const handleSaveRdv = async (data: Omit<RdvRecord, 'id' | 'createdAt' | 'createdBy' | 'numRdv'>, savePixToCollaborator: boolean) => {
    try {
      let finalRecord: RdvRecord;
      const isEditing = Boolean(editingRecord);

      if (isEditing && editingRecord) {
        finalRecord = {
          ...editingRecord,
          ...data,
          updatedAt: new Date().toISOString(),
          updatedBy: currentUserName
        };
      } else {
        const nextNum = generateNextNumRdv(localRecords);
        finalRecord = {
          ...data,
          id: `rdv-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          numRdv: nextNum,
          createdAt: new Date().toISOString(),
          createdBy: currentUserName
        };
      }

      // Persistência local e nuvem
      setLocalRecords(prev => {
        const updated = isEditing
          ? prev.map(r => r.id === finalRecord.id ? finalRecord : r)
          : [finalRecord, ...prev];
        saveLocalRdvRecords(updated);
        return updated;
      });

      await syncRdvRecordToFirestore(finalRecord);

      // Atualiza PIX no cadastro do colaborador se solicitado
      if (savePixToCollaborator && finalRecord.collaboratorId && finalRecord.pixKey && finalRecord.pixType) {
        await updateCollaboratorPixInFirestore(
          finalRecord.collaboratorId,
          finalRecord.pixType,
          finalRecord.pixKey
        );
      }

      // Trilha de auditoria
      await logAction(
        isEditing ? 'Edição' : 'Criação',
        `${isEditing ? 'Atualização dos dados do' : 'Novo lançamento do'} ${finalRecord.numRdv} (${finalRecord.collaboratorName}, ${finalRecord.distanceKm} km)`,
        finalRecord
      );

      notify.success({
        title: isEditing ? 'RDV Atualizado' : 'RDV Lançado com Sucesso',
        message: `${finalRecord.numRdv} para ${finalRecord.collaboratorName} foi registrado no sistema.`
      });

      setIsFormModalOpen(false);
      setEditingRecord(null);
    } catch (err: any) {
      notify.error({
        title: 'Erro ao Salvar RDV',
        message: err?.message || 'Falha na gravação do registro. Tente novamente.'
      });
      throw err;
    }
  };

  // Alterar Status Financeiro para PAGO (Apenas Administrador)
  const handleMarkAsPaid = async (record: RdvRecord) => {
    if (!isAuthorizedAdmin) {
      notify.error({
        title: 'Acesso Restrito',
        message: 'Somente administradores autorizados podem marcar pagamentos no RDV.'
      });
      return;
    }

    try {
      const updated: RdvRecord = {
        ...record,
        paymentStatus: 'PAID',
        paidAt: new Date().toISOString(),
        paidBy: currentUserName,
        updatedAt: new Date().toISOString(),
        updatedBy: currentUserName
      };

      setLocalRecords(prev => {
        const next = prev.map(r => r.id === updated.id ? updated : r);
        saveLocalRdvRecords(next);
        return next;
      });

      await syncRdvRecordToFirestore(updated);

      await logAction(
        'Pagamento',
        `Pagamento confirmado para o ${updated.numRdv} (${updated.collaboratorName}, ${updated.distanceKm} km) por ${currentUserName}`,
        updated
      );

      notify.success({
        title: 'Pagamento Confirmado',
        message: `O status do ${updated.numRdv} foi atualizado para "Pago".`
      });

      if (selectedRecord?.id === updated.id) {
        setSelectedRecord(updated);
      }
    } catch (err: any) {
      notify.error({
        title: 'Erro ao Confirmar Pagamento',
        message: err?.message || 'Não foi possível atualizar o pagamento.'
      });
    }
  };

  // Retornar Status Financeiro para PENDENTE (Apenas Administrador)
  const handleReturnToPending = async (record: RdvRecord, reason: string) => {
    if (!isAuthorizedAdmin) {
      notify.error({
        title: 'Acesso Restrito',
        message: 'Somente administradores autorizados podem alterar o status financeiro.'
      });
      return;
    }

    try {
      const updated: RdvRecord = {
        ...record,
        paymentStatus: 'PENDING_PAYMENT',
        returnToPendingAt: new Date().toISOString(),
        returnToPendingBy: currentUserName,
        returnToPendingReason: reason || 'Retorno solicitado pela administração',
        updatedAt: new Date().toISOString(),
        updatedBy: currentUserName
      };

      setLocalRecords(prev => {
        const next = prev.map(r => r.id === updated.id ? updated : r);
        saveLocalRdvRecords(next);
        return next;
      });

      await syncRdvRecordToFirestore(updated);

      await logAction(
        'Estorno',
        `Retorno para "Pendente para pagamento" do ${updated.numRdv} por ${currentUserName}. Motivo: ${reason || 'Não informado'}`,
        updated
      );

      notify.success({
        title: 'Status Retornado',
        message: `O ${updated.numRdv} retornou para o status "Pendente para pagamento".`
      });

      if (selectedRecord?.id === updated.id) {
        setSelectedRecord(updated);
      }
    } catch (err: any) {
      notify.error({
        title: 'Erro ao Retornar Status',
        message: err?.message || 'Não foi possível atualizar o status.'
      });
    }
  };

  // Exclusão de Registro (Apenas Administrador)
  const handleConfirmDelete = async () => {
    if (!deletingRecord) return;
    if (!isAuthorizedAdmin) {
      notify.error({
        title: 'Acesso Restrito',
        message: 'Somente administradores autorizados podem excluir relatórios de viagem.'
      });
      setDeletingRecord(null);
      return;
    }

    try {
      setIsProcessingDelete(true);
      const target = deletingRecord;

      setLocalRecords(prev => {
        const next = prev.filter(r => r.id !== target.id);
        saveLocalRdvRecords(next);
        return next;
      });

      try {
        if (firestoreDeleteRdv) {
          await firestoreDeleteRdv(target.id);
        } else {
          await deleteRdvRecordFromFirestore(target.id);
        }
      } catch (_) {}

      await logAction(
        'Exclusão',
        `Exclusão do registro ${target.numRdv} (${target.collaboratorName}, ${target.distanceKm} km) por ${currentUserName}`,
        target
      );

      notify.success({
        title: 'Registro Excluído',
        message: `O registro ${target.numRdv} foi removido com sucesso.`
      });

      setDeletingRecord(null);
      if (selectedRecord?.id === target.id) {
        setIsDetailsModalOpen(false);
        setSelectedRecord(null);
      }
    } catch (err: any) {
      notify.error({
        title: 'Erro ao Excluir RDV',
        message: err?.message || 'Falha ao remover o registro.'
      });
    } finally {
      setIsProcessingDelete(false);
    }
  };

  // Adicionar Sugestão
  const handleAddSugestao = async (sugestao: Omit<RdvSugestaoItem, 'id' | 'createdAt'>) => {
    try {
      const item: RdvSugestaoItem = {
        ...sugestao,
        id: `sug-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        createdAt: new Date().toISOString()
      };

      setLocalSugestoes(prev => {
        const next = [item, ...prev];
        saveLocalRdvSugestoes(next);
        return next;
      });

      await syncRdvSugestaoToFirestore(item);

      await logAction(
        'Sugestão',
        `Nova sugestão registrada por ${item.author}: "${item.title}"`
      );

      notify.success({
        title: 'Sugestão Registrada',
        message: 'Sua sugestão de melhoria para o RDV foi enviada com sucesso.'
      });
    } catch (err: any) {
      notify.error({
        title: 'Erro ao Registrar Sugestão',
        message: err?.message || 'Falha no envio da sugestão.'
      });
    }
  };

  // Atualizar Status da Sugestão (Admin)
  const handleUpdateSugestaoStatus = async (id: string, newStatus: RdvSugestaoItem['status']) => {
    if (!isAuthorizedAdmin) return;
    try {
      setLocalSugestoes(prev => {
        const next = prev.map(s => s.id === id ? { ...s, status: newStatus } : s);
        saveLocalRdvSugestoes(next);
        return next;
      });

      const found = localSugestoes.find(s => s.id === id);
      if (found) {
        await syncRdvSugestaoToFirestore({ ...found, status: newStatus });
      }

      notify.success({
        title: 'Status da Sugestão Atualizado',
        message: `Status alterado para "${newStatus}".`
      });
    } catch (_) {}
  };

  // Excluir Sugestão (Admin)
  const handleDeleteSugestao = async (id: string) => {
    if (!isAuthorizedAdmin) return;
    try {
      setLocalSugestoes(prev => {
        const next = prev.filter(s => s.id !== id);
        saveLocalRdvSugestoes(next);
        return next;
      });

      if (firestoreDeleteSugestao) {
        await firestoreDeleteSugestao(id);
      } else {
        await deleteRdvSugestaoFromFirestore(id);
      }

      notify.success({
        title: 'Sugestão Excluída',
        message: 'A sugestão foi removida do sistema.'
      });
    } catch (_) {}
  };

  // Tabs do Módulo
  const tabs: TabItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard
    },
    {
      id: 'registros',
      label: 'Registros',
      icon: TableProperties,
      badge: localRecords.length > 0 ? localRecords.length : undefined
    },
    {
      id: 'sugestoes',
      label: 'Sugestões',
      icon: Lightbulb,
      badge: localSugestoes.length > 0 ? localSugestoes.length : undefined
    },
    {
      id: 'logs',
      label: 'Log',
      icon: History
    }
  ];

  return (
    <div className="relative min-h-screen text-slate-800 dark:text-slate-200">
      <ModuleContainer className="p-3 sm:p-5 lg:p-7 space-y-6 max-w-[1600px] mx-auto min-h-screen">
        
        {/* Banner Oficial do Módulo RDV */}
        <ModuleBanner
          title="RDV — Relatório de Viagem"
          subtitle="Operações Manutenção • Controle Operacional de Deslocamentos e Quilometragem"
          icon={<Car size={26} className="text-white" />}
          themeColor="teal"
          actions={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingRecord(null);
                  setIsFormModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 active:scale-95 text-white text-xs font-semibold shadow-md shadow-teal-600/30 transition-all flex items-center gap-1.5"
              >
                <Plus size={16} />
                <span>Novo RDV</span>
              </button>
            </div>
          }
        />

        {/* Abas Oficiais do Módulo */}
        <ModuleTabs
          tabs={tabs}
          activeTab={activeTab}
          onChange={(tabId) => setActiveTab(tabId as any)}
          themeColor="teal"
        />

        {/* Conteúdo das Abas */}
        <div className="pt-2">
          
          {/* Aba 1: Dashboard */}
          {activeTab === 'dashboard' && (
            <RdvDashboardTab
              metrics={metrics}
              filterState={filterState}
              onFilterChange={handleFilterChange}
              onResetFilters={handleResetFilters}
              collaborators={collaborators}
              availableVehicles={availableVehicles}
              filteredRecords={filteredRecords}
              onOpenNewRdv={() => {
                setEditingRecord(null);
                setIsFormModalOpen(true);
              }}
            />
          )}

          {/* Aba 2: Registros */}
          {activeTab === 'registros' && (
            <RdvRegistrosTab
              records={filteredRecords}
              filterState={filterState}
              onFilterChange={handleFilterChange}
              onResetFilters={handleResetFilters}
              collaborators={collaborators}
              availableVehicles={availableVehicles}
              onOpenDetails={(record) => {
                setSelectedRecord(record);
                setIsDetailsModalOpen(true);
              }}
              onOpenEdit={(record) => {
                setEditingRecord(record);
                setIsFormModalOpen(true);
              }}
              onDeleteRecord={(record) => setDeletingRecord(record)}
              onQuickTogglePayment={
                isAuthorizedAdmin
                  ? (record) => {
                      if (record.paymentStatus === 'PAID') {
                        setSelectedRecord(record);
                        setIsDetailsModalOpen(true);
                      } else {
                        handleMarkAsPaid(record);
                      }
                    }
                  : undefined
              }
              onOpenNewRdv={() => {
                setEditingRecord(null);
                setIsFormModalOpen(true);
              }}
              isAuthorizedAdmin={isAuthorizedAdmin}
            />
          )}

          {/* Aba 3: Sugestões */}
          {activeTab === 'sugestoes' && (
            <RdvSugestoesTab
              sugestoes={localSugestoes}
              onAddSugestao={handleAddSugestao}
              onUpdateStatus={isAuthorizedAdmin ? handleUpdateSugestaoStatus : undefined}
              onDeleteSugestao={isAuthorizedAdmin ? handleDeleteSugestao : undefined}
              currentUserName={currentUserName}
              isAuthorizedAdmin={isAuthorizedAdmin}
            />
          )}

          {/* Aba 4: Log */}
          {activeTab === 'logs' && (
            <RdvLogTab logs={localLogs} />
          )}

        </div>

      </ModuleContainer>

      {/* Botão Flutuante "+" para Lançamento Rápido de RDV */}
      {(activeTab === 'dashboard' || activeTab === 'registros') && (
        <button
          type="button"
          onClick={() => {
            setEditingRecord(null);
            setIsFormModalOpen(true);
          }}
          className="fixed bottom-6 right-6 z-40 flex items-center gap-2 px-4 py-3.5 rounded-full bg-teal-600 hover:bg-teal-700 active:scale-95 text-white font-bold text-sm shadow-xl shadow-teal-600/30 ring-4 ring-white dark:ring-slate-900 transition-all duration-200 group focus:outline-none focus:ring-2 focus:ring-teal-500"
          aria-label="Lançar Novo RDV"
          title="Lançar Novo RDV"
        >
          <Plus size={20} className="transition-transform group-hover:rotate-90 duration-200" />
          <span className="hidden sm:inline">Novo RDV</span>
        </button>
      )}

      {/* Modal de Formulário (Novo / Edição) */}
      <RdvFormModal
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false);
          setEditingRecord(null);
        }}
        onSave={handleSaveRdv}
        collaborators={collaborators}
        initialData={editingRecord || undefined}
        currentUserName={currentUserName}
        availableVehicles={availableVehicles}
      />

      {/* Modal de Detalhes da Viagem */}
      <RdvDetalhesModal
        isOpen={isDetailsModalOpen}
        onClose={() => {
          setIsDetailsModalOpen(false);
          setSelectedRecord(null);
        }}
        record={selectedRecord}
        onEdit={(record) => {
          setEditingRecord(record);
          setIsFormModalOpen(true);
        }}
        onDelete={(record) => setDeletingRecord(record)}
        onMarkAsPaid={handleMarkAsPaid}
        onReturnToPending={handleReturnToPending}
        isAuthorizedAdmin={isAuthorizedAdmin}
        currentUserName={currentUserName}
      />

      {/* Modal de Confirmação de Exclusão */}
      {deletingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
          <div 
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-5 shadow-2xl space-y-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <AlertCircle size={24} />
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                  Excluir Relatório de Viagem
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Tem certeza que deseja excluir o registro <strong>{deletingRecord.numRdv}</strong> ({deletingRecord.collaboratorName}, {deletingRecord.distanceKm} km)? Esta ação será auditada no log do sistema.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDeletingRecord(null)}
                disabled={isProcessingDelete}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isProcessingDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-md shadow-rose-600/20 transition-all flex items-center gap-1.5"
              >
                {isProcessingDelete ? 'Excluindo...' : 'Sim, Excluir'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default RdvModuleView;

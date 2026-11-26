// src/components/rdv/RdvModuleView.tsx
// Módulo Oficial RDV (Relatório de Viagem) do CAPRI NEXUS - Operações Manutenção

import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { 
  Car, 
  LayoutDashboard, 
  TableProperties, 
  Lightbulb, 
  History, 
  Plus, 
  AlertCircle,
  CloudUpload,
  RefreshCw,
  Loader2,
  Database,
  Search
} from 'lucide-react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs, TabItem } from '../ModuleTabs';
import { useAuth } from '../../context/AuthContext';
import { useNotify } from '../../context/NotificationContext';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { Collaborator } from '../horasExtras/types';
import { hasPermission, canValidateRdvPayment, canViewAllRdvs } from '../../rbac';
import { auth } from '../../services/firebaseConfig';

import { 
  RdvRecord, 
  RdvFilterState, 
  RdvLogItem, 
  RdvSugestaoItem, 
  RdvPaymentStatus 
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
  findCollaboratorForUser, 
  filterRdvRecords, 
  calculateRdvMetrics,
  sortRdvRecordsDesc,
  appendRdvLog,
  syncRdvRecordToFirestore,
  deleteRdvRecordFromFirestore,
  syncRdvSugestaoToFirestore,
  deleteRdvSugestaoFromFirestore,
  updateCollaboratorPixInFirestore,
  syncRdvRecordToTurso,
  deleteRdvRecordFromTurso,
  updateCollaboratorPixInTurso,
  fetchRdvsFromTurso,
  syncLocalRdvsToRemote,
  fetchRdvLogs,
  fetchRdvSugestoes,
  createInitialAuditEntry,
  createFieldEditAuditEntries,
  createPaymentStatusAuditEntry,
  verifyRdvDeletionPassword,
  scanAllBrowserStorageForRdvs
} from './services/rdvService';

import { RdvDashboardTab } from './tabs/RdvDashboardTab';
import { RdvRegistrosTab } from './tabs/RdvRegistrosTab';
import { RdvSugestoesTab } from './tabs/RdvSugestoesTab';
import { RdvLogTab } from './tabs/RdvLogTab';

import { RdvFormModal } from './modals/RdvFormModal';
import { RdvActionModal } from './modals/RdvActionModal';
import { RdvDiagnosticModal } from './modals/RdvDiagnosticModal';

export const RdvModuleView: React.FC = () => {
  const { user } = useAuth();
  const { notify } = useNotify();

  // Permissões RBAC oficiais e separadas
  const isAuthorizedAdmin = useMemo(() => isUserAuthorizedForPayment(user), [user]);
  const canValidatePayment = useMemo(() => canValidateRdvPayment(user), [user]);
  const isControl = useMemo(() => {
    if (!user) return true;
    return canViewAllRdvs(user);
  }, [user]);
  const canRegister = useMemo(() => hasPermission(user, 'rdv', 'create') || hasPermission(user, 'rdv', 'view') || isAuthorizedAdmin, [user, isAuthorizedAdmin]);
  const canEdit = useMemo(() => hasPermission(user, 'rdv', 'edit') || isAuthorizedAdmin, [user, isAuthorizedAdmin]);
  const canDelete = useMemo(() => hasPermission(user, 'rdv', 'delete') || isAuthorizedAdmin, [user, isAuthorizedAdmin]);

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

  // 2. Base de Registros de Viagem (Persistência Oficial: Turso libSQL + Vercel API)
  const [localRecords, setLocalRecords] = useState<RdvRecord[]>(() => loadLocalRdvRecords());
  const [loadingRdvs, setLoadingRdvs] = useState(false);
  const hasAutoSyncedRef = useRef(false);

  const refreshRdvs = useCallback(async () => {
    setLoadingRdvs(true);
    try {
      let remoteRecords = await fetchRdvsFromTurso();
      const local = loadLocalRdvRecords();

      // Sincronização automática na inicialização: envia lançamentos do localStorage que ainda não estão no Turso
      if (!hasAutoSyncedRef.current && local.length > 0) {
        hasAutoSyncedRef.current = true;
        const missingInRemote = local.filter(loc => loc?.id && !remoteRecords.some(rem => rem.id === loc.id));
        if (missingInRemote.length > 0) {
          const syncResult = await syncLocalRdvsToRemote(local, remoteRecords, user);
          if (syncResult.syncedCount > 0) {
            notify.info({
              title: 'Sincronização com o Servidor',
              message: `${syncResult.syncedCount} lançamento(s) local(is) sincronizado(s) com o servidor.`
            });
            // Recarrega lista oficial atualizada do Turso
            remoteRecords = await fetchRdvsFromTurso();
          }
        }
      }

      if (Array.isArray(remoteRecords)) {
        if (remoteRecords.length > 0) {
          setLocalRecords(remoteRecords);
          saveLocalRdvRecords(remoteRecords);
        } else {
          if (local.length > 0) {
            setLocalRecords(local);
          } else {
            setLocalRecords([]);
          }
        }
      }
    } catch (err) {
      console.warn('[RDV] Aviso ao consultar registros remotos no Turso:', err);
    } finally {
      setLoadingRdvs(false);
    }
  }, [user, notify]);

  const [unsyncedCount, setUnsyncedCount] = useState<number>(0);
  const [isSyncingManual, setIsSyncingManual] = useState<boolean>(false);
  const [isDiagnosticModalOpen, setIsDiagnosticModalOpen] = useState<boolean>(false);

  const checkUnsyncedRecords = useCallback(async () => {
    try {
      const local = loadLocalRdvRecords();
      let allDetected = [...local];
      try {
        const scan = await scanAllBrowserStorageForRdvs();
        if (scan.records.length > 0) {
          const map = new Map<string, RdvRecord>();
          allDetected.forEach(r => map.set(r.id, r));
          scan.records.forEach(r => map.set(r.id, r));
          allDetected = Array.from(map.values());
        }
      } catch (_) {}

      if (allDetected.length === 0) {
        setUnsyncedCount(0);
        return [];
      }
      const missing = allDetected.filter(loc => loc?.id && !localRecords.some(rem => rem.id === loc.id));
      setUnsyncedCount(missing.length);
      return missing;
    } catch (_) {
      setUnsyncedCount(0);
      return [];
    }
  }, [localRecords]);

  useEffect(() => {
    checkUnsyncedRecords();
  }, [checkUnsyncedRecords]);

  const handleManualSync = async () => {
    if (isSyncingManual) return;
    setIsSyncingManual(true);
    try {
      const scan = await scanAllBrowserStorageForRdvs();
      const local = scan.records.length > 0 ? scan.records : loadLocalRdvRecords();
      const syncResult = await syncLocalRdvsToRemote(local, localRecords, user);
      if (syncResult.syncedCount > 0) {
        notify.success({
          title: 'Sincronização Concluída',
          message: `${syncResult.syncedCount} lançamento(s) recuperado(s) e sincronizado(s) com sucesso!`
        });
        await refreshRdvs();
      } else {
        notify.info({
          title: 'Sincronização',
          message: 'Todos os lançamentos locais já estão sincronizados com o servidor.'
        });
        checkUnsyncedRecords();
      }
    } catch (err: any) {
      notify.error({
        title: 'Erro na Sincronização',
        message: err?.message || 'Falha ao sincronizar dados com o servidor.'
      });
    } finally {
      setIsSyncingManual(false);
    }
  };

  useEffect(() => {
    refreshRdvs();
  }, [refreshRdvs]);

  // 3. Base de Logs de Auditoria (Turso libSQL)
  const [localLogs, setLocalLogs] = useState<RdvLogItem[]>(() => loadLocalRdvLogs());

  const refreshLogs = useCallback(async () => {
    try {
      const remoteLogs = await fetchRdvLogs();
      if (Array.isArray(remoteLogs) && remoteLogs.length > 0) {
        setLocalLogs(remoteLogs);
        saveLocalRdvLogs(remoteLogs);
      }
    } catch (err) {
      console.warn('[RDV] Aviso ao consultar logs no Turso:', err);
    }
  }, []);

  useEffect(() => {
    refreshLogs();
  }, [refreshLogs]);

  // 4. Base de Sugestões de Melhoria (Turso libSQL)
  const [localSugestoes, setLocalSugestoes] = useState<RdvSugestaoItem[]>(() => loadLocalRdvSugestoes());

  const refreshSugestoes = useCallback(async () => {
    try {
      const remoteSugestoes = await fetchRdvSugestoes();
      if (Array.isArray(remoteSugestoes) && remoteSugestoes.length > 0) {
        setLocalSugestoes(remoteSugestoes);
        saveLocalRdvSugestoes(remoteSugestoes);
      }
    } catch (err) {
      console.warn('[RDV] Aviso ao consultar sugestões no Turso:', err);
    }
  }, []);

  useEffect(() => {
    refreshSugestoes();
  }, [refreshSugestoes]);

  // Lista de veículos disponíveis consolidada (veículo próprio: Carro e Moto)
  const availableVehicles = useMemo(() => {
    const set = new Set<string>(['Carro', 'Moto']);
    localRecords.forEach(r => {
      if (r.vehicleType) set.add(r.vehicleType);
      else if (r.vehicle) set.add(r.vehicle);
    });
    return Array.from(set).sort();
  }, [localRecords]);

  // Navegação por abas
  const [activeTab, setActiveTab] = useState<'dashboard' | 'registros' | 'sugestoes' | 'logs'>('dashboard');

  // Estado dos filtros reativos (padrão oficial: "Todos" carregando todo o histórico)
  const [filterState, setFilterState] = useState<RdvFilterState>({
    period: 'all',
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

  // Vínculo do usuário logado para governança estrita de escopo
  const userColab = useMemo(() => findCollaboratorForUser(user, collaborators), [user, collaborators]);
  const userColabId = user?.collaboratorId || userColab?.id;
  const userEmail = (user?.email || '').toLowerCase().trim();
  const userUsername = (user?.username || '').toLowerCase().trim();

  // Escopo de registros: Controladoria visualiza tudo; Colaborador comum somente seus próprios registros
  const scopedLocalRecords = useMemo(() => {
    // Administradores, Controladoria, Manutenção e visualizadores gerais de RDV têm acesso total
    if (isControl || canRegister || canEdit || canDelete || isAuthorizedAdmin || canViewAllRdvs(user)) {
      return localRecords;
    }
    return localRecords.filter(r => {
      if (!user) return true;
      if (userColabId && r.collaboratorId === userColabId) return true;
      if (r.createdBy && (r.createdBy.toLowerCase() === userEmail || r.createdBy.toLowerCase() === userUsername)) return true;
      if (r.criadoPorUsuarioId && (r.criadoPorUsuarioId === user?.id || r.criadoPorUsuarioId === (user as any)?.uid)) return true;
      if (r.createdByUserId && (r.createdByUserId === user?.id || r.createdByUserId === (user as any)?.uid)) return true;
      if ((r as any).collaboratorEmail && (r as any).collaboratorEmail.toLowerCase() === userEmail) return true;
      if (userColab && r.collaboratorName && r.collaboratorName.toLowerCase() === userColab.name.toLowerCase()) return true;
      return false;
    });
  }, [localRecords, isControl, user, userColabId, userColab, userEmail, userUsername, canRegister, canEdit, canDelete, isAuthorizedAdmin]);

  // Registros filtrados e métricas calculadas sobre fonte única da verdade
  const filteredRecords = useMemo(() => {
    const raw = filterRdvRecords(scopedLocalRecords, filterState);
    return sortRdvRecordsDesc(raw);
  }, [scopedLocalRecords, filterState]);

  const metrics = useMemo(() => {
    return calculateRdvMetrics(filteredRecords);
  }, [filteredRecords]);

  // Modais
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<RdvRecord | null>(null);

  const [isActionModalOpen, setIsActionModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<RdvRecord | null>(null);

  // Registro de Log auxiliar
  const logAction = useCallback(async (action: string, description: string, rdv?: RdvRecord) => {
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

  // Salvamento de RDV (Novo ou Edição com Confirmação e Justificativa)
  const handleSaveRdv = async (
    record: RdvRecord, 
    updateColabPix?: { collaboratorId: string; pixType: string; pixKey: string },
    editReason?: string
  ) => {
    try {
      let finalRecord: RdvRecord;
      const isEditing = Boolean(editingRecord);

      if (isEditing && editingRecord) {
        const fieldEdits = createFieldEditAuditEntries(
          editingRecord,
          record,
          currentUserName,
          editReason || 'Retificação de dados da viagem'
        );

        finalRecord = {
          ...record,
          numRdv: editingRecord.numRdv,
          createdAt: editingRecord.createdAt,
          createdBy: editingRecord.createdBy,
          criadoPorUsuarioId: editingRecord.criadoPorUsuarioId || record.criadoPorUsuarioId,
          createdByUserId: editingRecord.createdByUserId || record.createdByUserId,
          updatedAt: new Date().toISOString(),
          updatedBy: currentUserName,
          auditTrail: [...(editingRecord.auditTrail || []), ...fieldEdits]
        };
      } else {
        const nextNum = generateNextNumRdv(localRecords);
        const authUid = auth.currentUser?.uid;
        const currentUserId = authUid || user?.id || (user as any)?.uid || user?.username || currentUserName;
        finalRecord = {
          ...record,
          numRdv: nextNum,
          createdAt: new Date().toISOString(),
          createdBy: currentUserName,
          criadoPorUsuarioId: record.criadoPorUsuarioId || currentUserId,
          createdByUserId: record.createdByUserId || currentUserId,
          auditTrail: []
        };
        finalRecord.auditTrail = [createInitialAuditEntry(finalRecord, currentUserName)];
      }

      // Persistência oficial no Turso DB com validação administrativa
      const syncRes = await syncRdvRecordToTurso(finalRecord, user, updateColabPix);
      if (!syncRes.success) {
        throw new Error(syncRes.error || 'Falha ao persistir RDV no servidor.');
      }

      setLocalRecords(prev => {
        const updated = isEditing
          ? prev.map(r => r.id === finalRecord.id ? finalRecord : r)
          : [finalRecord, ...prev];
        saveLocalRdvRecords(updated);
        return updated;
      });

      // Atualiza PIX no cadastro do colaborador se solicitado
      if (updateColabPix) {
        await updateCollaboratorPixInTurso(
          updateColabPix.collaboratorId,
          updateColabPix.pixType,
          updateColabPix.pixKey,
          user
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
      refreshRdvs().catch(() => {});
    } catch (err: any) {
      notify.error({
        title: 'Erro ao Salvar RDV',
        message: err?.message || 'Falha na gravação do registro. Tente novamente.'
      });
      throw err;
    }
  };

  // Alterar Status Financeiro (Apenas Validador Autorizado)
  const handleTogglePayment = async (
    record: RdvRecord, 
    newStatus: RdvPaymentStatus, 
    justification?: string
  ) => {
    if (!canValidatePayment) {
      notify.error({
        title: 'Acesso Restrito',
        message: 'Somente validadores autorizados podem alterar o status financeiro no RDV.'
      });
      return;
    }

    try {
      const isPaid = newStatus === 'PAID';
      const nowIso = new Date().toISOString();
      const auditEntry = createPaymentStatusAuditEntry(record, newStatus, currentUserName, justification);

      const updated: RdvRecord = {
        ...record,
        paymentStatus: newStatus,
        paidAt: isPaid ? nowIso : undefined,
        paidBy: isPaid ? currentUserName : undefined,
        returnToPendingAt: !isPaid ? nowIso : undefined,
        returnToPendingBy: !isPaid ? currentUserName : undefined,
        returnToPendingReason: !isPaid ? justification : undefined,
        updatedAt: nowIso,
        updatedBy: currentUserName,
        auditTrail: [...(record.auditTrail || []), auditEntry]
      };

      const syncRes = await syncRdvRecordToTurso(updated, user);
      if (!syncRes.success) {
        throw new Error(syncRes.error || 'Falha ao atualizar status financeiro no servidor.');
      }

      setLocalRecords(prev => {
        const next = prev.map(r => r.id === updated.id ? updated : r);
        saveLocalRdvRecords(next);
        return next;
      });

      await logAction(
        isPaid ? 'Pagamento' : 'Estorno',
        `${isPaid ? 'Pagamento confirmado' : 'Retorno para pendente'} para o ${updated.numRdv} (${updated.collaboratorName}) por ${currentUserName}`,
        updated
      );

      notify.success({
        title: isPaid ? 'Pagamento Validado' : 'Status Retornado',
        message: `O status do ${updated.numRdv} foi atualizado para "${isPaid ? 'Pago' : 'Pendente para pagamento'}".`
      });

      if (selectedRecord?.id === updated.id) {
        setSelectedRecord(updated);
      }
      refreshRdvs().catch(() => {});
    } catch (err: any) {
      notify.error({
        title: 'Erro na Operação',
        message: err?.message || 'Não foi possível atualizar o status financeiro.'
      });
      throw err;
    }
  };

  // Exclusão Protegida por Senha (Apenas Administrador / Autorizado)
  const handleDeleteRdvWithPassword = async (record: RdvRecord, password: string) => {
    if (!canDelete) {
      notify.error({
        title: 'Acesso Restrito',
        message: 'Somente administradores autorizados podem excluir relatórios de viagem.'
      });
      return;
    }

    if (!verifyRdvDeletionPassword(password)) {
      throw new Error('Senha de autorização incorreta!');
    }

    try {
      const delRes = await deleteRdvRecordFromTurso(record.id, user);
      if (!delRes.success) {
        throw new Error(delRes.error || 'Falha ao excluir RDV no servidor.');
      }

      setLocalRecords(prev => {
        const next = prev.filter(r => r.id !== record.id);
        saveLocalRdvRecords(next);
        return next;
      });

      await logAction(
        'Exclusão',
        `Relatório de viagem ${record.numRdv} (${record.collaboratorName}, ${record.distanceKm} km) excluído por ${currentUserName} com validação de senha.`,
        record
      );

      notify.success({
        title: 'RDV Excluído',
        message: `O registro ${record.numRdv} foi removido com sucesso.`
      });

      setIsActionModalOpen(false);
      setSelectedRecord(null);
      refreshRdvs().catch(() => {});
    } catch (err: any) {
      notify.error({
        title: 'Erro ao Excluir RDV',
        message: err?.message || 'Falha ao remover o registro.'
      });
      throw err;
    }
  };

  // Handlers para aba de sugestões
  const handleAddSugestao = async (nova: Omit<RdvSugestaoItem, 'id' | 'createdAt'>) => {
    try {
      const item: RdvSugestaoItem = {
        ...nova,
        id: `sug-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        createdAt: new Date().toISOString()
      };

      setLocalSugestoes(prev => {
        const next = [item, ...prev];
        saveLocalRdvSugestoes(next);
        return next;
      });

      await syncRdvSugestaoToFirestore(item);

      notify.success({
        title: 'Sugestão Registrada',
        message: 'Sua sugestão de melhoria foi encaminhada para a administração.'
      });
    } catch (err: any) {
      notify.error({
        title: 'Erro ao Salvar Sugestão',
        message: err?.message || 'Não foi possível registrar a sugestão.'
      });
    }
  };

  const handleUpdateSugestaoStatus = async (id: string, status: RdvSugestaoItem['status']) => {
    try {
      const current = localSugestoes.find(s => s.id === id);
      if (!current) return;

      const updated = { ...current, status };

      setLocalSugestoes(prev => {
        const next = prev.map(s => s.id === id ? updated : s);
        saveLocalRdvSugestoes(next);
        return next;
      });

      await syncRdvSugestaoToFirestore(updated);

      notify.success({
        title: 'Status da Sugestão Atualizado',
        message: `A sugestão agora está com o status "${status}".`
      });
    } catch (err: any) {
      notify.error({
        title: 'Erro ao Atualizar',
        message: err?.message || 'Falha na atualização do status.'
      });
    }
  };

  const handleDeleteSugestao = async (id: string) => {
    try {
      setLocalSugestoes(prev => {
        const next = prev.filter(s => s.id !== id);
        saveLocalRdvSugestoes(next);
        return next;
      });

      await deleteRdvSugestaoFromFirestore(id);

      notify.success({
        title: 'Sugestão Excluída',
        message: 'A sugestão foi removida do sistema.'
      });
    } catch (err: any) {
      notify.error({
        title: 'Erro ao Excluir',
        message: err?.message || 'Não foi possível remover a sugestão.'
      });
    }
  };

  const tabs: TabItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: <LayoutDashboard size={18} />
    },
    {
      id: 'registros',
      label: 'Registros',
      icon: <TableProperties size={18} />,
      badge: filteredRecords.length
    },
    {
      id: 'sugestoes',
      label: 'Sugestões',
      icon: <Lightbulb size={18} />,
      badge: localSugestoes.length
    },
    {
      id: 'logs',
      label: 'Log',
      icon: <History size={18} />
    }
  ];

  return (
    <div className="relative min-h-screen">
      
      {/* Background visual temático homologado com opacidade 35% */}
      <div 
        className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" 
        aria-hidden="true"
      >
        <img 
          src="/manutencao_bg.jpg?v=1" 
          alt="" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]" 
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65" />
        <div className="absolute inset-0 bg-radial from-teal-500/5 via-transparent to-slate-950/70" />
      </div>

      <ModuleContainer className="relative z-10">
        
        {/* Banner do Módulo Homologado */}
        <ModuleBanner
          title="RDV — Relatório de Viagem"
          subtitle="Operações Manutenção • Controle de deslocamentos com veículo próprio, quilometragem e validação financeira"
          themeColor="teal"
          icon={<Car size={26} className="text-white" />}
          backgroundImage="/manutencao_bg.jpg?v=1"
        />

        {/* Banner de Sincronização Manual de Lançamentos Locais (quando houver dados pendentes) */}
        {unsyncedCount > 0 && (
          <div className="mt-4 p-4 rounded-2xl bg-teal-950/80 border border-teal-500/40 text-teal-100 backdrop-blur-md shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center text-teal-400 shrink-0 mt-0.5">
                <CloudUpload className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>Lançamentos locais pendentes de envio</span>
                  <span className="px-2 py-0.5 text-[11px] font-mono font-black bg-teal-500 text-slate-950 rounded-full">
                    {unsyncedCount}
                  </span>
                </h4>
                <p className="text-xs text-teal-200/80 mt-0.5">
                  Detectamos {unsyncedCount} relatório(s) de viagem salvo(s) na memória deste navegador que ainda não estão gravados no servidor Turso.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsDiagnosticModalOpen(true)}
                className="px-3.5 py-2.5 rounded-xl bg-teal-900/80 hover:bg-teal-800 border border-teal-400/30 text-teal-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Ver Diagnóstico</span>
              </button>

              <button
                type="button"
                onClick={handleManualSync}
                disabled={isSyncingManual}
                className="px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:bg-teal-700/50 text-slate-950 font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
              >
                {isSyncingManual ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sincronizando com o Servidor...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    <span>Sincronizar {unsyncedCount} Lançamento(s) com o Servidor</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Barra de Abas do Módulo e Ferramentas */}
        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex-1">
            <ModuleTabs
              tabs={tabs}
              activeTab={activeTab}
              onChange={(tabId) => setActiveTab(tabId as any)}
              themeColor="teal"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsDiagnosticModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-teal-950/90 hover:bg-teal-900 border border-teal-500/50 text-teal-200 hover:text-white text-xs font-bold flex items-center gap-2 shadow-sm transition-all cursor-pointer animate-in fade-in"
              title="Escanear e resgatar lançamentos locais do Wilian para o Turso"
            >
              <Database className="w-3.5 h-3.5 text-teal-400" />
              <span>Escanear Lançamentos Locais (Resgate Wilian)</span>
            </button>
          </div>
        </div>

        {/* Conteúdo Dinâmico das Abas */}
        <div className="pt-4 pb-12">
          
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

          {/* Aba 2: Registros (Tabela Oficial com Botão de Exclamação Amarelo) */}
          {activeTab === 'registros' && (
            <RdvRegistrosTab
              records={filteredRecords}
              filterState={filterState}
              onFilterChange={handleFilterChange}
              onResetFilters={handleResetFilters}
              collaborators={collaborators}
              availableVehicles={availableVehicles}
              onOpenActionModal={(record) => {
                setSelectedRecord(record);
                setIsActionModalOpen(true);
              }}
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
      {canRegister && (
        <button
          type="button"
          onClick={() => {
            setEditingRecord(null);
            setIsFormModalOpen(true);
          }}
          className="fixed bottom-6 right-6 z-40 flex items-center gap-2 px-4 py-3.5 rounded-full bg-teal-600 hover:bg-teal-700 active:scale-95 text-white font-bold text-sm shadow-xl shadow-teal-600/30 ring-4 ring-white dark:ring-slate-900 transition-all duration-200 group focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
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
        initialRecord={editingRecord}
        currentUser={user}
        existingRecords={localRecords}
      />

      {/* Modal Consolidado de Ações, Detalhes e Auditoria (Botão de Exclamação Amarelo) */}
      <RdvActionModal
        isOpen={isActionModalOpen}
        onClose={() => {
          setIsActionModalOpen(false);
          setSelectedRecord(null);
        }}
        record={selectedRecord}
        currentUser={user}
        canValidatePayment={canValidatePayment}
        canEdit={canEdit}
        canDelete={canDelete}
        onOpenEdit={(record) => {
          setEditingRecord(record);
          setIsFormModalOpen(true);
        }}
        onTogglePayment={handleTogglePayment}
        onDelete={handleDeleteRdvWithPassword}
      />

      {/* Modal de Diagnóstico de Armazenamento e Resgate Local */}
      <RdvDiagnosticModal
        isOpen={isDiagnosticModalOpen}
        onClose={() => setIsDiagnosticModalOpen(false)}
        currentUser={user}
        onSyncCompleted={refreshRdvs}
      />

    </div>
  );
};

export default RdvModuleView;

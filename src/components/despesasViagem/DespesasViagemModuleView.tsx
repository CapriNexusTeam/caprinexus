import React, { useState, useEffect, useMemo } from 'react';
import { ToastProvider, useToast } from './components/Toast';
import { DashboardView } from './views/DashboardView';
import { RDVListView } from './views/RDVListView';
import { RDVDetailView } from './views/RDVDetailView';
import { AllExpensesView } from './views/AllExpensesView';
import { ApprovalsView } from './views/ApprovalsView';
import { SettingsView } from './views/SettingsView';
import { AdminView } from './views/AdminView';
import { ReembolsosAdiantamentosView } from './views/ReembolsosAdiantamentosView';
import { ConciliacaoCartoesView } from './views/ConciliacaoCartoesView';

import { ReceiptScannerModal } from './components/ReceiptScannerModal';
import { RDVFormModal } from './components/RDVFormModal';
import { ExpenseFormModal } from './components/ExpenseFormModal';
import { MileageModal } from './components/MileageModal';
import { RDVPrintView } from './components/RDVPrintView';
import { ApprovalActionModal } from './components/ApprovalActionModal';
import { FinanceAuditModal } from './components/FinanceAuditModal';

import { RDVReport, Expense, MileageRecord } from './types/rdv';
import { StorageService, ActiveUser, DEFAULT_USER, RdvTab } from './services/storage';
import { useAuth } from '../../context/AuthContext';
import { logSystemEvent } from '../../services/systemLogService';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs, TabItem } from '../ModuleTabs';
import {
  Sparkles,
  Search,
  Plus,
  ArrowLeft,
  ChevronRight,
  ShieldCheck,
  LayoutDashboard,
  Plane,
  Receipt,
  CheckSquare,
  CheckCircle2,
  Sliders,
  Users,
  Wallet,
  CreditCard
} from 'lucide-react';

export interface DespesasViagemModuleViewProps {
  initialTab?: RdvTab;
  initialRdvId?: string;
}

export type { RdvTab };

export function hasDespesasConferenciaAccess(user: any): boolean {
  if (!user) return false;
  if (user.isMaster === true) return true;
  const roleStr = String(user.role || '').toLowerCase().trim();
  if (['admin', 'administrador', 'adm', 'control', 'controladoria', 'financeiro'].includes(roleStr)) {
    return true;
  }
  const caps = Array.isArray(user.specialCapabilities) ? (user.specialCapabilities as string[]) : [];
  if (caps.includes('despesas_aprovar') || caps.includes('rdv_validar_pagamento')) {
    return true;
  }
  const perms = user.permissions?.despesas_viagem;
  if (Array.isArray(perms) && (perms.includes('approve') || perms.includes('validate'))) {
    return true;
  }
  const approvals = Array.isArray(user.approvals) ? (user.approvals as string[]) : [];
  if (approvals.includes('despesas_aprovar') || approvals.includes('despesas_viagem')) {
    return true;
  }
  const allowedMods = Array.isArray(user.allowedModules) ? (user.allowedModules as string[]) : [];
  if (allowedMods.includes('despesas_aprovar') || allowedMods.includes('conferencia_despesas')) {
    return true;
  }
  if (user.rdvAccess?.financeiro === true) {
    return true;
  }
  return false;
}

function buildActiveUserFromCapri(capriUser: any): ActiveUser {
  const roleStr = String(capriUser.role || '').toLowerCase().trim();
  const isAdmin = roleStr === 'admin' || roleStr === 'administrador' || roleStr === 'adm' || capriUser.isMaster === true;
  const caps = Array.isArray(capriUser.specialCapabilities)
    ? (capriUser.specialCapabilities as string[])
    : [];
  const hasTravCap = caps.includes('despesas_viagem_viajante');
  const hasRdvAccess = capriUser.rdvAccess;
  const isFin = isAdmin || hasDespesasConferenciaAccess(capriUser);
  const isTrav = isAdmin || hasTravCap || (hasRdvAccess?.viajante !== undefined
    ? Boolean(hasRdvAccess.viajante)
    : (!isFin));

  const resolvedRole: ActiveUser['role'] = isAdmin
    ? 'Administrador'
    : isFin && !isTrav
    ? 'Financeiro'
    : 'Viajante';

  return {
    id: capriUser.id || 'usr-capri',
    name: capriUser.username || capriUser.email || 'Colaborador Capri',
    email: capriUser.email || 'usuario@capricornio.com.br',
    role: resolvedRole,
    department: capriUser.departamento || 'Operações e Logística',
    status: 'Ativo',
    rdvAccess: {
      viajante: isTrav,
      financeiro: isFin
    }
  };
}

const RdvModuleInner: React.FC<DespesasViagemModuleViewProps> = ({ initialTab, initialRdvId }) => {
  const { user: capriUser } = useAuth();
  const { toast } = useToast();

  // Active User State - sincronizado com o usuário do CapriNexus ou memória local
  const [activeUser, setActiveUser] = useState<ActiveUser>(() => {
    if (capriUser) {
      const initial = buildActiveUserFromCapri(capriUser);
      StorageService.saveActiveUser(initial);
      return initial;
    }

    const saved = StorageService.getCurrentUser();
    if (saved && !saved.email?.endsWith('@empresa.com.br')) return saved;

    return DEFAULT_USER;
  });

  useEffect(() => {
    if (!capriUser) return;
    const synced = buildActiveUserFromCapri(capriUser);
    StorageService.saveActiveUser(synced);
    setActiveUser(synced);
  }, [capriUser]);

  // Global domain state
  const [rdvs, setRdvs] = useState<RDVReport[]>(() => StorageService.getRDVs());
  const [expenses, setExpenses] = useState<Expense[]>(() => StorageService.getExpenses());
  const [mileage, setMileage] = useState<MileageRecord[]>(() => StorageService.getMileage());
  const [isLoadingCloud, setIsLoadingCloud] = useState<boolean>(true);
  const [isSavingCloud, setIsSavingCloud] = useState<boolean>(false);

  // Navigation State - Inicia respeitando rotas específicas (/conferencia, /reembolsos, etc.) ou aba inicial
  const [currentTab, setCurrentTab] = useState<RdvTab>(() => {
    if (initialTab && StorageService.canAccessTab(initialTab, activeUser)) {
      return initialTab;
    }
    const hash = typeof window !== 'undefined' ? window.location.hash.toLowerCase() : '';
    const path = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
    if (hash.includes('conferencia') || path.includes('/conferencia') || hash.includes('aprovacoes') || path.includes('/aprovacoes')) {
      if (StorageService.canAccessTab('approvals', activeUser)) return 'approvals';
    }
    if (hash.includes('reembolsos') || path.includes('/reembolsos')) {
      if (StorageService.canAccessTab('reembolsos', activeUser)) return 'reembolsos';
    }
    if (hash.includes('cartoes') || path.includes('/cartoes')) {
      if (StorageService.canAccessTab('cartoes', activeUser)) return 'cartoes';
    }
    if (hash.includes('viagens') || path.includes('/viagens')) {
      if (StorageService.canAccessTab('rdvs', activeUser)) return 'rdvs';
    }
    if (hash.includes('spec') || path.includes('/spec')) {
      if (StorageService.canAccessTab('settings', activeUser)) return 'settings';
    }
    if (hash.includes('cadastros') || path.includes('/cadastros') || hash.includes('acessos') || path.includes('/acessos')) {
      if (StorageService.canAccessTab('admin', activeUser)) return 'admin';
    }
    const allowed = StorageService.getAllowedTabsForUser(activeUser);
    return allowed[0] || 'expenses';
  });

  const [selectedRdvId, setSelectedRdvId] = useState<string | null>(initialRdvId || null);
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Modals state
  const [isScannerOpen, setIsScannerOpen] = useState<boolean>(false);
  const [scannerTargetRdvId, setScannerTargetRdvId] = useState<string | undefined>(undefined);

  const [isRdvModalOpen, setIsRdvModalOpen] = useState<boolean>(false);
  const [editingRdv, setEditingRdv] = useState<RDVReport | null>(null);

  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState<boolean>(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [expenseTargetRdvId, setExpenseTargetRdvId] = useState<string | undefined>(undefined);

  const [isMileageModalOpen, setIsMileageModalOpen] = useState<boolean>(false);
  const [editingMileage, setEditingMileage] = useState<MileageRecord | null>(null);
  const [mileageTargetRdvId, setMileageTargetRdvId] = useState<string>('');

  const [isPrintViewOpen, setIsPrintViewOpen] = useState<boolean>(false);
  const [printingRdv, setPrintingRdv] = useState<RDVReport | null>(null);

  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState<boolean>(false);
  const [approvingRdv, setApprovingRdv] = useState<RDVReport | null>(null);

  const [isAuditModalOpen, setIsAuditModalOpen] = useState<boolean>(false);
  const [auditingRdv, setAuditingRdv] = useState<RDVReport | null>(null);

  // Guard estrito RBAC: impede acesso a abas não autorizadas e redireciona automaticamente
  useEffect(() => {
    const allowed = StorageService.getAllowedTabsForUser(activeUser);
    if (!allowed.includes(currentTab)) {
      setCurrentTab(allowed[0] || 'expenses');
    }
  }, [activeUser.role, activeUser.rdvAccess, currentTab]);

  // Sincronização em tempo real quando o perfil for alterado na Gestão de Usuários
  useEffect(() => {
    const handlePermissionsUpdated = () => {
      const refreshedUser = StorageService.getActiveUser();
      setActiveUser(refreshedUser);
    };
    window.addEventListener('capri_permissions_updated', handlePermissionsUpdated);
    return () => window.removeEventListener('capri_permissions_updated', handlePermissionsUpdated);
  }, []);

  // Sincroniza dinamicamente o usuário do RDV com as credenciais reais do CapriNexus
  useEffect(() => {
    if (!capriUser) return;
    const roleStr = (capriUser.role || '').toLowerCase().trim();
    const isAdmin = roleStr === 'admin' || roleStr === 'administrador' || roleStr === 'adm';
    const hasRdvAccess = capriUser.rdvAccess;
    const isFin = hasRdvAccess?.financeiro !== undefined
      ? Boolean(hasRdvAccess.financeiro)
      : (isAdmin || roleStr === 'control' || roleStr === 'qualidade');
    const isTrav = hasRdvAccess?.viajante !== undefined
      ? Boolean(hasRdvAccess.viajante)
      : (isAdmin || (!isFin));

    const initialRole: ActiveUser['role'] = isAdmin
      ? 'Administrador'
      : isFin && !isTrav
      ? 'Financeiro'
      : 'Viajante';

    const synced: ActiveUser = {
      id: capriUser.id || 'usr-capri',
      name: capriUser.username || capriUser.email || 'Colaborador Capri',
      email: capriUser.email || 'usuario@capricornio.com.br',
      role: initialRole,
      department: capriUser.departamento || 'Operações e Logística',
      status: 'Ativo',
      rdvAccess: {
        viajante: isTrav,
        financeiro: isFin
      }
    };
    setActiveUser(synced);
    StorageService.saveActiveUser(synced);
  }, [capriUser]);

  const refreshFromStorage = () => {
    setRdvs(StorageService.getRDVs());
    setExpenses(StorageService.getExpenses());
    setMileage(StorageService.getMileage());
    setActiveUser(StorageService.getActiveUser());
  };

  // Sincronização automática com o Turso (/api/despesas-viagem) ao carregar o módulo
  useEffect(() => {
    let isMounted = true;
    setIsLoadingCloud(true);
    StorageService.syncWithCloud()
      .then(result => {
        if (!isMounted) return;
        if (result.rdvs && result.rdvs.length > 0) setRdvs(result.rdvs);
        if (result.expenses && result.expenses.length > 0) setExpenses(result.expenses);
        if (result.mileage && result.mileage.length > 0) setMileage(result.mileage);
        if (result.syncedLocalCount > 0) {
          toast({
            type: 'info',
            title: 'Relatórios Sincronizados',
            description: `${result.syncedLocalCount} relatório(s) local(is) sincronizado(s) com o servidor.`
          });
        }
      })
      .catch(err => {
        console.warn('[DespesasViagem] Sincronização em nuvem indisponível:', err);
      })
      .finally(() => {
        if (isMounted) setIsLoadingCloud(false);
      });
    return () => { isMounted = false; };
  }, []);

  // Sincroniza automaticamente a fila de auditoria caso relatórios/despesas sejam alterados em outra aba
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (!e.key || e.key.startsWith('rdv_')) {
        refreshFromStorage();
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const handleOpenNewRDV = () => {
    if (!StorageService.canCreateRDV(activeUser)) {
      toast({
        type: 'warning',
        title: 'Acesso Proibido',
        description: 'O perfil Financeiro ou Administrador não pode cadastrar novas viagens.'
      });
      return;
    }
    setEditingRdv(null);
    setIsRdvModalOpen(true);
  };

  const handleOpenScanner = (targetRdvId?: string) => {
    if (!StorageService.canManageExpenses(activeUser)) {
      toast({
        type: 'warning',
        title: 'Acesso Restrito',
        description: 'O escaneamento e lançamento de notas é restrito aos Viajantes, Financeiro e Administradores.'
      });
      return;
    }
    setScannerTargetRdvId(targetRdvId);
    setIsScannerOpen(true);
  };

  const handleSaveRDV = (savedRdv: RDVReport) => {
    const exists = rdvs.some(r => r.id === savedRdv.id);
    if (!exists && !StorageService.canCreateRDV(activeUser)) {
      toast({
        type: 'warning',
        title: 'Acesso Proibido',
        description: 'O perfil Financeiro ou Administrador não pode cadastrar novas viagens.'
      });
      return;
    }
    const financialStatuses: Array<RDVReport['status']> = [
      'Aprovado',
      'Aprovado pelo gestor',
      'Rejeitado',
      'Reembolsado',
      'Finalizado',
      'Devolvido para correção',
      'Devolvido para Correção'
    ];
    const previous = rdvs.find(r => r.id === savedRdv.id);
    const isChangingToFinancialStatus =
      financialStatuses.includes(savedRdv.status) && previous?.status !== savedRdv.status;
    if (isChangingToFinancialStatus && !StorageService.canApproveRDV(activeUser)) {
      toast({
        type: 'warning',
        title: 'Acesso Restrito',
        description: 'Apenas a Conferência Financeira ou Administradores podem aprovar, reprovar, devolver ou pagar relatórios.'
      });
      return;
    }
    if (isSavingCloud) return;
    const updated = exists
      ? rdvs.map(r => (r.id === savedRdv.id ? savedRdv : r))
      : [savedRdv, ...rdvs];

    setRdvs(updated);
    StorageService.saveRDVs(updated, true);
    setIsSavingCloud(true);
    void StorageService.persistRdvToCloud(
      savedRdv,
      exists,
      isChangingToFinancialStatus ? 'conferir' : undefined
    )
      .catch((err: any) => {
        toast({
          type: 'error',
          title: err?.status === 403 ? 'Acesso Negado (403)' : 'Erro ao Salvar',
          description: err?.message || 'Não foi possível salvar o relatório no servidor.'
        });
      })
      .finally(() => {
        setIsSavingCloud(false);
      });
    try {
      if (!exists || previous?.status !== savedRdv.status) {
        void logSystemEvent({
          action: isChangingToFinancialStatus ? 'rdv_conferencia_financeira' : exists ? 'rdv_atualizado' : 'rdv_criado',
          category: 'ASSET',
          details: {
            summary: `${savedRdv.code || savedRdv.id} (${savedRdv.status})`,
            rdvId: savedRdv.id,
            code: savedRdv.code,
            status: savedRdv.status,
            employeeName: savedRdv.employeeName
          }
        });
      }
    } catch (_) {}
  };

  const handleDeleteRDVs = (idsToDelete: string[]) => {
    idsToDelete.forEach(id => {
      StorageService.deleteRDV(id, activeUser);
    });
    refreshFromStorage();
    if (selectedRdvId && idsToDelete.includes(selectedRdvId)) {
      setSelectedRdvId(null);
    }
  };

  const handleDeleteSingleRDV = (idToDelete: string) => {
    const res = StorageService.deleteRDV(idToDelete, activeUser);
    refreshFromStorage();
    if (selectedRdvId === idToDelete) {
      setSelectedRdvId(null);
    }
    return res;
  };

  const handleSaveExpense = (savedExpense: Expense) => {
    if (isSavingCloud) return;
    const exists = expenses.some(e => e.id === savedExpense.id);
    const updated = exists
      ? expenses.map(e => (e.id === savedExpense.id ? savedExpense : e))
      : [savedExpense, ...expenses];

    setExpenses(updated);
    StorageService.saveExpenses(updated, true);
    setIsSavingCloud(true);
    void StorageService.persistExpenseToCloud(savedExpense, exists)
      .catch((err: any) => {
        toast({
          type: 'error',
          title: err?.status === 403 ? 'Acesso Negado (403)' : 'Erro ao Salvar',
          description: err?.message || 'Não foi possível salvar a despesa no servidor.'
        });
      })
      .finally(() => {
        setIsSavingCloud(false);
      });
  };

  const handleDeleteExpense = (idToDelete: string) => {
    if (isSavingCloud) return;
    const updated = expenses.filter(e => e.id !== idToDelete);
    setExpenses(updated);
    StorageService.saveExpenses(updated, true);
    setIsSavingCloud(true);
    void StorageService.deleteFromCloud(idToDelete, 'expense')
      .catch((err: any) => {
        toast({
          type: 'error',
          title: err?.status === 403 ? 'Acesso Negado (403)' : 'Erro ao Excluir',
          description: err?.message || 'Não foi possível excluir a despesa no servidor.'
        });
      })
      .finally(() => {
        setIsSavingCloud(false);
      });
  };

  const handleDeleteExpensesBulk = (ids: string[]) => {
    if (isSavingCloud) return;
    const updated = expenses.filter(e => !ids.includes(e.id));
    setExpenses(updated);
    StorageService.saveExpenses(updated, true);
    setIsSavingCloud(true);
    void Promise.all(ids.map(id => StorageService.deleteFromCloud(id, 'expense')))
      .catch((err: any) => {
        toast({
          type: 'error',
          title: err?.status === 403 ? 'Acesso Negado (403)' : 'Erro ao Excluir',
          description: err?.message || 'Não foi possível excluir as despesas no servidor.'
        });
      })
      .finally(() => {
        setIsSavingCloud(false);
      });
  };

  const handleSaveMileage = (savedRecord: MileageRecord) => {
    if (isSavingCloud) return;
    const exists = mileage.some(m => m.id === savedRecord.id);
    const updated = exists
      ? mileage.map(m => (m.id === savedRecord.id ? savedRecord : m))
      : [savedRecord, ...mileage];

    setMileage(updated);
    StorageService.saveMileage(updated, true);
    setIsSavingCloud(true);
    void StorageService.persistMileageToCloud(savedRecord, exists)
      .catch((err: any) => {
        toast({
          type: 'error',
          title: err?.status === 403 ? 'Acesso Negado (403)' : 'Erro ao Salvar',
          description: err?.message || 'Não foi possível salvar a quilometragem no servidor.'
        });
      })
      .finally(() => {
        setIsSavingCloud(false);
      });
  };

  const handleDeleteMileage = (idToDelete: string) => {
    if (isSavingCloud) return;
    const updated = mileage.filter(m => m.id !== idToDelete);
    setMileage(updated);
    StorageService.saveMileage(updated, true);
    setIsSavingCloud(true);
    void StorageService.deleteFromCloud(idToDelete, 'mileage')
      .catch((err: any) => {
        toast({
          type: 'error',
          title: err?.status === 403 ? 'Acesso Negado (403)' : 'Erro ao Excluir',
          description: err?.message || 'Não foi possível excluir o registro no servidor.'
        });
      })
      .finally(() => {
        setIsSavingCloud(false);
      });
  };

  // Isolamento estrito de dados para Viajantes (visualizam apenas suas próprias viagens e despesas)
  const isTravelerRestricted = StorageService.isOnlyTraveler(activeUser);

  const visibleRdvs = useMemo(() => {
    if (!isTravelerRestricted) return rdvs;
    const norm = (val?: string | null) =>
      String(val || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
    const userIdentifiers = new Set(
      [
        activeUser.id,
        activeUser.email,
        activeUser.name,
        capriUser?.id,
        capriUser?.email,
        capriUser?.username,
        capriUser?.name,
        capriUser?.displayName
      ]
        .map(norm)
        .filter(Boolean)
    );
    return rdvs.filter(rdv => {
      const rdvAny = rdv as any;
      const ownerCandidates = [
        rdv.employeeEmail,
        rdv.employeeName,
        rdvAny.userId,
        rdvAny.createdByUserId,
        rdvAny.criadoPorUsuarioId,
        rdvAny.createdBy
      ]
        .map(norm)
        .filter(Boolean);
      if (ownerCandidates.some(c => userIdentifiers.has(c))) return true;
      if (Array.isArray(rdv.participants)) {
        return rdv.participants.some(p => {
          const pEmail = norm(p.email);
          const pName = norm(p.name);
          return (pEmail && userIdentifiers.has(pEmail)) || (pName && userIdentifiers.has(pName));
        });
      }
      return false;
    });
  }, [rdvs, isTravelerRestricted, activeUser, capriUser]);

  const visibleRdvIds = useMemo(() => new Set(visibleRdvs.map(r => r.id)), [visibleRdvs]);

  const visibleExpenses = useMemo(() => {
    if (!isTravelerRestricted) return expenses;
    return expenses.filter(e => {
      if (e.rdvId) return visibleRdvIds.has(e.rdvId);
      const expAny = e as any;
      if (expAny.userId && capriUser?.id) return String(expAny.userId) === String(capriUser.id);
      return true;
    });
  }, [expenses, isTravelerRestricted, visibleRdvIds, capriUser]);

  const visibleMileage = useMemo(() => {
    if (!isTravelerRestricted) return mileage;
    return mileage.filter(m => !m.rdvId || visibleRdvIds.has(m.rdvId));
  }, [mileage, isTravelerRestricted, visibleRdvIds]);

  // Contagens para badges oficiais
  const inProgressRdvsCount = visibleRdvs.filter(r => StorageService.isRDVInProgress(r)).length;
  const completedRdvsCount = visibleRdvs.filter(r => StorageService.isRDVCompleted(r)).length;
  const pendingApprovalsCount = visibleRdvs.filter(r => r.status === 'Em Análise').length;
  const currentSelectedRdv = selectedRdvId ? visibleRdvs.find(r => r.id === selectedRdvId) : null;

  // Define as abas oficiais rigorosamente de acordo com o perfil estrito do usuário
  const moduleTabs: TabItem[] = useMemo(() => {
    const allowed = StorageService.getAllowedTabsForUser(activeUser);

    const tabsMap: Record<RdvTab, TabItem> = {
      dashboard: { id: 'dashboard', label: 'Painel Geral', icon: LayoutDashboard },
      rdvs: { id: 'rdvs', label: 'Viagens e Relatórios', icon: Plane, badge: inProgressRdvsCount },
      expenses: { id: 'expenses', label: 'Notas e Comprovantes', icon: Receipt, badge: visibleExpenses.length },
      approvals: {
        id: 'approvals',
        label: 'Mesa de Conferência',
        icon: CheckSquare,
        badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined,
        highlightPulse: pendingApprovalsCount > 0,
      },
      conferencia: {
        id: 'conferencia',
        label: 'Mesa de Conferência',
        icon: CheckSquare
      },
      reembolsos: {
        id: 'reembolsos',
        label: 'Reembolsos e Adiantamentos',
        icon: Wallet
      },
      cartoes: {
        id: 'cartoes',
        label: 'Conciliação de Cartões',
        icon: CreditCard
      },
      aprovacoes: {
        id: 'aprovacoes',
        label: 'Aprovações Gerenciais',
        icon: ShieldCheck
      },
      completed: {
        id: 'completed',
        label: 'Finalizados',
        icon: CheckCircle2,
        badge: completedRdvsCount > 0 ? completedRdvsCount : undefined,
        highlightPulse: completedRdvsCount > 0,
        pulseTone: 'emerald',
      },
      admin: {
        id: 'admin',
        label: 'Gestão de Usuários',
        icon: Users,
      },
      cadastros: {
        id: 'cadastros',
        label: 'Cadastros',
        icon: Users
      },
      acessos: {
        id: 'acessos',
        label: 'Acessos e Permissões',
        icon: ShieldCheck
      },
      settings: {
        id: 'settings',
        label: 'Políticas Financeiras',
        icon: Sliders,
      },
    };

    return allowed.map(tabId => tabsMap[tabId]).filter(Boolean);
  }, [inProgressRdvsCount, completedRdvsCount, visibleExpenses.length, activeUser, pendingApprovalsCount]);

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* 1. Banner Oficial do Módulo - Padrão CapriNexus com Identidade Visual de Viagem */}
      <ModuleBanner
        title="Despesas de Viagem"
        subtitle="Gestão corporativa de viagens, prestação de contas, auditoria fiscal e aprovação financeira"
        badgeText="Caprinexus • Gestão Financeira"
        icon={<Plane size={24} />}
        themeColor="rose"
        backgroundImage="/despesas_viagem_bg.svg?v=1"
        className="!min-h-[85px] sm:!min-h-[95px] !p-3 sm:!p-3.5 !mb-2"
        actions={
          selectedRdvId && currentSelectedRdv ? (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedRdvId(null)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700 transition cursor-pointer shadow-sm"
              >
                <ArrowLeft size={14} />
                <span>Voltar ({currentSelectedRdv.code})</span>
              </button>
            </div>
          ) : undefined
        }
      />

      {/* 2. Barra de Abas do CapriNexus */}
      <ModuleTabs
        tabs={moduleTabs}
        activeTab={selectedRdvId ? 'rdvs' : currentTab}
        onChange={tabId => {
          setSelectedRdvId(null);
          setCurrentTab(tabId as RdvTab);
        }}
        themeColor="rose"
        extraActions={
          <div className="flex items-center gap-2">
            {(isLoadingCloud || isSavingCloud) && (
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 whitespace-nowrap">
                {isSavingCloud ? 'Salvando...' : 'Carregando relatórios...'}
              </span>
            )}
            <div className="relative min-w-[200px] sm:min-w-[260px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Pesquisar viagem, nota ou CNPJ..."
                className="w-full text-xs pl-8 pr-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500 placeholder:text-slate-400"
              />
            </div>
          </div>
        }
      />

      {/* Conteúdo Principal com barreira de segurança estrita por perfil */}
      <main className="w-full">
        {currentSelectedRdv ? (
          <RDVDetailView
            rdv={currentSelectedRdv}
            expenses={visibleExpenses}
            mileage={visibleMileage}
            activeUser={activeUser}
            onBack={() => setSelectedRdvId(null)}
            onOpenScannerForRDV={rdvId => {
              setScannerTargetRdvId(rdvId);
              setIsScannerOpen(true);
            }}
            onOpenManualExpenseForRDV={rdvId => {
              setEditingExpense(null);
              setExpenseTargetRdvId(rdvId);
              setIsExpenseModalOpen(true);
            }}
            onOpenMileageForRDV={rdvId => {
              setEditingMileage(null);
              setMileageTargetRdvId(rdvId);
              setIsMileageModalOpen(true);
            }}
            onEditExpense={exp => {
              setEditingExpense(exp);
              setExpenseTargetRdvId(exp.rdvId);
              setIsExpenseModalOpen(true);
            }}
            onDeleteExpense={handleDeleteExpense}
            onDeleteMileage={handleDeleteMileage}
            onUpdateRDV={handleSaveRDV}
            onOpenPrintView={rdv => {
              setPrintingRdv(rdv);
              setIsPrintViewOpen(true);
            }}
            onOpenApprovalModal={rdv => {
              if (!StorageService.canAuditRDV(activeUser)) {
                toast({
                  type: 'warning',
                  title: 'Acesso Restrito',
                  description: 'A conferência e auditoria financeira é exclusiva para Conferência Financeira ou Administrador.'
                });
                return;
              }
              setAuditingRdv(rdv);
              setIsAuditModalOpen(true);
            }}
            onDeleteRDV={handleDeleteSingleRDV}
          />
        ) : !StorageService.canAccessTab(currentTab, activeUser) ? (
          <div className="p-8 text-center bg-slate-900/60 rounded-2xl border border-rose-500/20 text-slate-300">
            <p className="font-semibold text-rose-400">Acesso Restrito</p>
            <p className="text-sm text-slate-400 mt-1">Seu perfil não possui autorização para acessar esta área.</p>
          </div>
        ) : currentTab === 'dashboard' ? (
          <DashboardView
            rdvs={visibleRdvs}
            expenses={visibleExpenses}
            mileage={visibleMileage}
            activeUser={activeUser}
            onOpenScanner={() => handleOpenScanner(undefined)}
            onOpenNewRDV={handleOpenNewRDV}
            onSelectRDV={id => setSelectedRdvId(id)}
            onNavigateTab={tab => {
              if (StorageService.canAccessTab(tab as RdvTab, activeUser)) {
                setCurrentTab(tab as RdvTab);
              }
            }}
          />
        ) : currentTab === 'rdvs' ? (
          <RDVListView
            rdvs={visibleRdvs}
            expenses={visibleExpenses}
            mileage={visibleMileage}
            onSelectRDV={id => setSelectedRdvId(id)}
            onOpenNewRDV={handleOpenNewRDV}
            onDeleteRDVs={handleDeleteRDVs}
            onDeleteSingleRDV={handleDeleteSingleRDV}
            searchTerm={searchTerm}
            activeUser={activeUser}
            mode="in_progress"
          />
        ) : currentTab === 'completed' && StorageService.canAccessTab('completed', activeUser) ? (
          <RDVListView
            rdvs={visibleRdvs}
            expenses={visibleExpenses}
            mileage={visibleMileage}
            onSelectRDV={id => setSelectedRdvId(id)}
            onOpenNewRDV={handleOpenNewRDV}
            onDeleteRDVs={handleDeleteRDVs}
            onDeleteSingleRDV={handleDeleteSingleRDV}
            searchTerm={searchTerm}
            activeUser={activeUser}
            mode="completed"
          />
        ) : currentTab === 'expenses' ? (
          <AllExpensesView
            expenses={visibleExpenses}
            rdvs={visibleRdvs}
            activeUser={activeUser}
            onOpenScanner={() => {
              setScannerTargetRdvId(undefined);
              setIsScannerOpen(true);
            }}
            onOpenManualExpense={() => {
              setEditingExpense(null);
              setExpenseTargetRdvId(undefined);
              setIsExpenseModalOpen(true);
            }}
            onEditExpense={exp => {
              setEditingExpense(exp);
              setExpenseTargetRdvId(exp.rdvId);
              setIsExpenseModalOpen(true);
            }}
            onDeleteExpenses={handleDeleteExpensesBulk}
            onSelectRDV={id => setSelectedRdvId(id)}
            searchTerm={searchTerm}
          />
        ) : (currentTab === 'approvals' || currentTab === 'conferencia' || currentTab === 'aprovacoes') && StorageService.canAccessTab('approvals', activeUser) ? (
          <ApprovalsView
            rdvs={rdvs}
            expenses={expenses}
            mileage={mileage}
            activeUser={activeUser}
            onSelectRDV={id => setSelectedRdvId(id)}
            onOpenAuditCockpit={rdv => {
              if (!StorageService.canAuditRDV(activeUser)) {
                toast({
                  type: 'warning',
                  title: 'Acesso Restrito',
                  description: 'A conferência e auditoria financeira é exclusiva para Conferência Financeira ou Administrador.'
                });
                return;
              }
              setAuditingRdv(rdv);
              setIsAuditModalOpen(true);
            }}
          />
        ) : currentTab === 'reembolsos' && StorageService.canAccessTab('reembolsos', activeUser) ? (
          <ReembolsosAdiantamentosView
            rdvs={visibleRdvs}
            expenses={visibleExpenses}
            mileage={visibleMileage}
            activeUser={activeUser}
            onSelectRDV={id => setSelectedRdvId(id)}
            onUpdateRDV={handleSaveRDV}
          />
        ) : currentTab === 'cartoes' && StorageService.canAccessTab('cartoes', activeUser) ? (
          <ConciliacaoCartoesView
            rdvs={rdvs}
            expenses={expenses}
            activeUser={activeUser}
            onUpdateExpense={handleSaveExpense}
            onSelectRDV={id => setSelectedRdvId(id)}
          />
        ) : (currentTab === 'admin' || currentTab === 'cadastros' || currentTab === 'acessos') && StorageService.canAccessTab('admin', activeUser) ? (
          <AdminView
            activeUser={activeUser}
            rdvs={rdvs}
            expenses={expenses}
            onRefreshData={refreshFromStorage}
          />
        ) : currentTab === 'settings' && StorageService.canAccessTab('settings', activeUser) ? (
          <SettingsView onDataReset={refreshFromStorage} />
        ) : null}
      </main>

      {/* Modais Globais do RDV */}
      <ReceiptScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onSaveExpense={handleSaveExpense}
        targetRdvId={scannerTargetRdvId}
        availableRdvs={visibleRdvs}
        existingExpenses={visibleExpenses}
      />

      <RDVFormModal
        isOpen={isRdvModalOpen}
        onClose={() => {
          setIsRdvModalOpen(false);
          setEditingRdv(null);
        }}
        onSave={handleSaveRDV}
        editingRdv={editingRdv}
      />

      <ExpenseFormModal
        isOpen={isExpenseModalOpen}
        onClose={() => {
          setIsExpenseModalOpen(false);
          setEditingExpense(null);
          setExpenseTargetRdvId(undefined);
        }}
        onSave={handleSaveExpense}
        editingExpense={editingExpense}
        targetRdvId={expenseTargetRdvId}
        availableRdvs={visibleRdvs}
      />

      <MileageModal
        isOpen={isMileageModalOpen}
        onClose={() => {
          setIsMileageModalOpen(false);
          setEditingMileage(null);
        }}
        onSave={handleSaveMileage}
        editingRecord={editingMileage}
        rdvId={mileageTargetRdvId}
      />

      {printingRdv && (
        <RDVPrintView
          isOpen={isPrintViewOpen}
          onClose={() => {
            setIsPrintViewOpen(false);
            setPrintingRdv(null);
          }}
          rdv={printingRdv}
          expenses={visibleExpenses}
          mileage={visibleMileage}
        />
      )}

      {approvingRdv && StorageService.canApproveRDV(activeUser) && (
        <ApprovalActionModal
          isOpen={isApprovalModalOpen}
          onClose={() => {
            setIsApprovalModalOpen(false);
            setApprovingRdv(null);
          }}
          rdv={approvingRdv}
          onUpdateRDV={handleSaveRDV}
        />
      )}

      {auditingRdv && StorageService.canAuditRDV(activeUser) && (
        <FinanceAuditModal
          isOpen={isAuditModalOpen}
          onClose={() => {
            setIsAuditModalOpen(false);
            setAuditingRdv(null);
          }}
          rdv={auditingRdv}
          expenses={visibleExpenses}
          onUpdateRDV={handleSaveRDV}
          onUpdateExpense={handleSaveExpense}
        />
      )}
    </div>
  );
};

export const DespesasViagemModuleView: React.FC<DespesasViagemModuleViewProps> = (props) => {
  return (
    <ToastProvider>
      <ModuleContainer>
        <RdvModuleInner {...props} />
      </ModuleContainer>
    </ToastProvider>
  );
};

export default DespesasViagemModuleView;

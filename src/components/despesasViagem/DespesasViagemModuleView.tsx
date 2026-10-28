import React, { useState, useEffect, useMemo } from 'react';
import { ToastProvider } from './components/Toast';
import { DashboardView } from './views/DashboardView';
import { RDVListView } from './views/RDVListView';
import { RDVDetailView } from './views/RDVDetailView';
import { AllExpensesView } from './views/AllExpensesView';
import { ApprovalsView } from './views/ApprovalsView';
import { SettingsView } from './views/SettingsView';
import { AdminView } from './views/AdminView';

import { ReceiptScannerModal } from './components/ReceiptScannerModal';
import { RDVFormModal } from './components/RDVFormModal';
import { ExpenseFormModal } from './components/ExpenseFormModal';
import { MileageModal } from './components/MileageModal';
import { RDVPrintView } from './components/RDVPrintView';
import { ApprovalActionModal } from './components/ApprovalActionModal';
import { FinanceAuditModal } from './components/FinanceAuditModal';

import { RDVReport, Expense, MileageRecord } from './types/rdv';
import { StorageService, ActiveUser, DEFAULT_USER } from './services/storage';
import { useAuth } from '../../context/AuthContext';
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
  Sliders,
  Users
} from 'lucide-react';

export type RdvTab = 'dashboard' | 'rdvs' | 'expenses' | 'approvals' | 'settings' | 'admin';

const RdvModuleInner: React.FC = () => {
  const { user: capriUser } = useAuth();

  // Active User State - sincronizado com o usuário do CapriNexus ou memória local
  const [activeUser, setActiveUser] = useState<ActiveUser>(() => {
    if (capriUser) {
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

      const initial: ActiveUser = {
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
      StorageService.saveActiveUser(initial);
      return initial;
    }

    const saved = StorageService.getCurrentUser();
    if (saved && !saved.email?.endsWith('@empresa.com.br')) return saved;

    return DEFAULT_USER;
  });

  // Global domain state
  const [rdvs, setRdvs] = useState<RDVReport[]>(() => StorageService.getRDVs());
  const [expenses, setExpenses] = useState<Expense[]>(() => StorageService.getExpenses());
  const [mileage, setMileage] = useState<MileageRecord[]>(() => StorageService.getMileage());

  // Navigation State
  const [currentTab, setCurrentTab] = useState<RdvTab>(() => {
    if (activeUser.role === 'Administrador') return 'dashboard';
    if (StorageService.isFinanceUser(activeUser)) return 'approvals';
    return 'dashboard';
  });

  const [selectedRdvId, setSelectedRdvId] = useState<string | null>(null);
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

  // Guard RBAC para abas restritas
  useEffect(() => {
    const isFinOrAdmin = StorageService.canAuditRDV(activeUser);
    const isAdm = StorageService.isAdminUser(activeUser);

    if (!isFinOrAdmin && (currentTab === 'approvals' || currentTab === 'admin')) {
      setCurrentTab('dashboard');
    }
    if (isFinOrAdmin && !isAdm && currentTab === 'admin') {
      setCurrentTab('approvals');
    }
  }, [activeUser.role, activeUser.rdvAccess, currentTab]);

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

  const handleOpenNewRDV = () => {
    if (!StorageService.canCreateRDV(activeUser)) {
      alert('Acesso Proibido: O perfil Financeiro ou Administrador não pode cadastrar novas viagens.');
      return;
    }
    setEditingRdv(null);
    setIsRdvModalOpen(true);
  };

  const handleOpenScanner = (targetRdvId?: string) => {
    if (!StorageService.canManageExpenses(activeUser)) {
      alert('Acesso Restrito: O escaneamento e lançamento de notas é restrito aos Viajantes.');
      return;
    }
    setScannerTargetRdvId(targetRdvId);
    setIsScannerOpen(true);
  };

  const handleSaveRDV = (savedRdv: RDVReport) => {
    const exists = rdvs.some(r => r.id === savedRdv.id);
    if (!exists && !StorageService.canCreateRDV(activeUser)) {
      alert('Acesso Proibido: O perfil Financeiro ou Administrador não pode cadastrar novas viagens.');
      return;
    }
    const updated = exists
      ? rdvs.map(r => (r.id === savedRdv.id ? savedRdv : r))
      : [savedRdv, ...rdvs];

    setRdvs(updated);
    StorageService.saveRDVs(updated);
  };

  const handleDeleteRDVs = (idsToDelete: string[]) => {
    const updatedRdvs = rdvs.filter(r => !idsToDelete.includes(r.id));
    const updatedExpenses = expenses.map(e =>
      e.rdvId && idsToDelete.includes(e.rdvId) ? { ...e, rdvId: undefined } : e
    );
    const updatedMileage = mileage.filter(m => !idsToDelete.includes(m.rdvId));

    setRdvs(updatedRdvs);
    setExpenses(updatedExpenses);
    setMileage(updatedMileage);

    StorageService.saveRDVs(updatedRdvs);
    StorageService.saveExpenses(updatedExpenses);
    StorageService.saveMileage(updatedMileage);

    if (selectedRdvId && idsToDelete.includes(selectedRdvId)) {
      setSelectedRdvId(null);
    }
  };

  const handleSaveExpense = (savedExpense: Expense) => {
    const exists = expenses.some(e => e.id === savedExpense.id);
    const updated = exists
      ? expenses.map(e => (e.id === savedExpense.id ? savedExpense : e))
      : [savedExpense, ...expenses];

    setExpenses(updated);
    StorageService.saveExpenses(updated);
  };

  const handleDeleteExpense = (idToDelete: string) => {
    const updated = expenses.filter(e => e.id !== idToDelete);
    setExpenses(updated);
    StorageService.saveExpenses(updated);
  };

  const handleDeleteExpensesBulk = (ids: string[]) => {
    const updated = expenses.filter(e => !ids.includes(e.id));
    setExpenses(updated);
    StorageService.saveExpenses(updated);
  };

  const handleSaveMileage = (savedRecord: MileageRecord) => {
    const exists = mileage.some(m => m.id === savedRecord.id);
    const updated = exists
      ? mileage.map(m => (m.id === savedRecord.id ? savedRecord : m))
      : [savedRecord, ...mileage];

    setMileage(updated);
    StorageService.saveMileage(updated);
  };

  const handleDeleteMileage = (idToDelete: string) => {
    const updated = mileage.filter(m => m.id !== idToDelete);
    setMileage(updated);
    StorageService.saveMileage(updated);
  };

  // Pending approvals counter for badge
  const pendingApprovalsCount = rdvs.filter(r => r.status === 'Em Análise').length;
  const currentSelectedRdv = selectedRdvId ? rdvs.find(r => r.id === selectedRdvId) : null;

    // Define standard CapriNexus tabs with badges
  const moduleTabs: TabItem[] = useMemo(() => {
    const list: TabItem[] = [
      { id: 'dashboard', label: 'Painel Geral', icon: LayoutDashboard },
      { id: 'rdvs', label: 'Viagens e Relatórios', icon: Plane, badge: rdvs.length },
      { id: 'expenses', label: 'Notas e Comprovantes', icon: Receipt, badge: expenses.length },
    ];
    if (StorageService.isFinanceUser(activeUser) || StorageService.isAdminUser(activeUser)) {
      list.push({
        id: 'approvals',
        label: 'Fila de Auditoria',
        icon: CheckSquare,
        badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined,
      });
    }
    if (StorageService.isAdminUser(activeUser)) {
      list.push({
        id: 'admin',
        label: 'Gestão de Usuários',
        icon: Users,
      });
    }
    list.push({
      id: 'settings',
      label: 'Políticas e Tetos',
      icon: Sliders,
    });
    return list;
  }, [rdvs.length, expenses.length, activeUser.role, pendingApprovalsCount]);

  return (
    <div className="space-y-6">
      {/* 1. Banner Oficial do Módulo - Padrão CapriNexus */}
      <ModuleBanner
        title="Despesas de Viagem"
        subtitle="Gestão corporativa de viagens, prestação de contas, auditoria fiscal e aprovação financeira"
        badgeText="Caprinexus • Gestão Financeira"
        icon={<Receipt size={24} />}
        themeColor="rose"
        actions={
          <div className="flex items-center gap-2.5 flex-wrap">
            {selectedRdvId && currentSelectedRdv && (
              <button
                type="button"
                onClick={() => setSelectedRdvId(null)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700 transition cursor-pointer shadow-sm"
              >
                <ArrowLeft size={14} />
                <span>Voltar ({currentSelectedRdv.code})</span>
              </button>
            )}

            {StorageService.canCreateRDV(activeUser) && (
              <button
                type="button"
                onClick={handleOpenNewRDV}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/20 transition cursor-pointer shadow-sm"
              >
                <Plus size={15} />
                <span>Nova Viagem</span>
              </button>
            )}

            {StorageService.canManageExpenses(activeUser) && (
              <button
                type="button"
                onClick={() => handleOpenScanner(selectedRdvId || undefined)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition cursor-pointer shadow-md"
              >
                <Sparkles size={15} className="text-amber-300 animate-pulse" />
                <span>Escanear Nota</span>
              </button>
            )}

            {/* Badge de Perfil Oficial Autenticado */}
            <div className="flex items-center gap-1.5 bg-slate-900/80 border border-slate-700/80 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 select-none shadow-xs">
              <ShieldCheck size={14} className={
                StorageService.isAdminUser(activeUser)
                  ? 'text-purple-400 shrink-0'
                  : StorageService.isFinanceUser(activeUser)
                  ? 'text-blue-400 shrink-0'
                  : 'text-emerald-400 shrink-0'
              } />
              <span className="text-[11px] font-bold text-slate-300">
                Perfil: <strong className="text-white font-extrabold">{activeUser.role}</strong>
              </span>
            </div>
          </div>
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
        }
      />

      {/* Conteúdo Principal */}
      <main className="w-full">
        {currentSelectedRdv ? (
          <RDVDetailView
            rdv={currentSelectedRdv}
            expenses={expenses}
            mileage={mileage}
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
              setAuditingRdv(rdv);
              setIsAuditModalOpen(true);
            }}
          />
        ) : currentTab === 'dashboard' ? (
          <DashboardView
            rdvs={rdvs}
            expenses={expenses}
            mileage={mileage}
            activeUser={activeUser}
            onOpenScanner={() => handleOpenScanner(undefined)}
            onOpenNewRDV={handleOpenNewRDV}
            onSelectRDV={id => setSelectedRdvId(id)}
            onNavigateTab={tab => setCurrentTab(tab as RdvTab)}
          />
        ) : currentTab === 'rdvs' ? (
          <RDVListView
            rdvs={rdvs}
            expenses={expenses}
            mileage={mileage}
            onSelectRDV={id => setSelectedRdvId(id)}
            onOpenNewRDV={handleOpenNewRDV}
            onDeleteRDVs={handleDeleteRDVs}
            searchTerm={searchTerm}
            activeUser={activeUser}
          />
        ) : currentTab === 'expenses' ? (
          <AllExpensesView
            expenses={expenses}
            rdvs={rdvs}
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
        ) : currentTab === 'approvals' && (StorageService.isFinanceUser(activeUser) || StorageService.isAdminUser(activeUser)) ? (
          <ApprovalsView
            rdvs={rdvs}
            expenses={expenses}
            mileage={mileage}
            activeUser={activeUser}
            onSelectRDV={id => setSelectedRdvId(id)}
            onOpenAuditCockpit={rdv => {
              setAuditingRdv(rdv);
              setIsAuditModalOpen(true);
            }}
          />
        ) : currentTab === 'admin' && activeUser.role === 'Administrador' ? (
          <AdminView
            activeUser={activeUser}
            rdvs={rdvs}
            expenses={expenses}
            onRefreshData={refreshFromStorage}
          />
        ) : (
          <SettingsView onDataReset={refreshFromStorage} />
        )}
      </main>

      {/* Modais Globais do RDV */}
      <ReceiptScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onSaveExpense={handleSaveExpense}
        targetRdvId={scannerTargetRdvId}
        availableRdvs={rdvs}
        existingExpenses={expenses}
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
        availableRdvs={rdvs}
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
          expenses={expenses}
          mileage={mileage}
        />
      )}

      {approvingRdv && (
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

      {auditingRdv && (
        <FinanceAuditModal
          isOpen={isAuditModalOpen}
          onClose={() => {
            setIsAuditModalOpen(false);
            setAuditingRdv(null);
          }}
          rdv={auditingRdv}
          expenses={expenses}
          onUpdateRDV={handleSaveRDV}
          onUpdateExpense={handleSaveExpense}
        />
      )}
    </div>
  );
};

export const DespesasViagemModuleView: React.FC = () => {
  return (
    <ToastProvider>
      <ModuleContainer>
        <RdvModuleInner />
      </ModuleContainer>
    </ToastProvider>
  );
};

export default DespesasViagemModuleView;

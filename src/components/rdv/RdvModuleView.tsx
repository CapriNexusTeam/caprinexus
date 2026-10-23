import React, { useState, useEffect } from 'react';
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
    const saved = StorageService.getCurrentUser();
    if (saved) return saved;

    if (capriUser) {
      const isAdmin = capriUser.role === 'admin';
      const isFin = capriUser.role === 'control' || capriUser.role === 'qualidade';
      const initialRole: ActiveUser['role'] = isAdmin
        ? 'Administrador'
        : isFin
        ? 'Auditor Financeiro'
        : 'Colaborador';

      const initial: ActiveUser = {
        id: capriUser.id || 'usr-capri',
        name: capriUser.username || capriUser.email || 'Colaborador Capri',
        email: capriUser.email || 'usuario@capricornio.com.br',
        role: initialRole,
        department: 'Operações e Logística',
        status: 'Ativo'
      };
      StorageService.saveActiveUser(initial);
      return initial;
    }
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
    if (activeUser.role === 'Colaborador' && (currentTab === 'approvals' || currentTab === 'admin')) {
      setCurrentTab('dashboard');
    }
    if ((activeUser.role === 'Auditor Financeiro' || activeUser.role === 'Gestor Aprovador') && currentTab === 'admin') {
      setCurrentTab('approvals');
    }
  }, [activeUser.role, currentTab]);

  const refreshFromStorage = () => {
    setRdvs(StorageService.getRDVs());
    setExpenses(StorageService.getExpenses());
    setMileage(StorageService.getMileage());
    setActiveUser(StorageService.getActiveUser());
  };

  const handleChangeUserRole = (newRole: ActiveUser['role']) => {
    const updated: ActiveUser = {
      ...activeUser,
      role: newRole,
      name:
        newRole === 'Gestor Aprovador'
          ? (activeUser.name.includes('(Gerência)') ? activeUser.name : `${activeUser.name} (Gerência)`)
          : newRole === 'Auditor Financeiro'
          ? (activeUser.name.includes('(Controladoria)') ? activeUser.name : `${activeUser.name} (Controladoria)`)
          : activeUser.name.replace(/\s\((Gerência|Controladoria)\)/, '')
    };
    setActiveUser(updated);
    StorageService.saveActiveUser(updated);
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

  return (
    <div className="min-h-screen bg-[#14080e] text-slate-100 flex flex-col rounded-2xl overflow-hidden border border-[#3b1226] shadow-2xl">
      {/* Sub-Header Integrado do RDV / CapriGo */}
      <header className="sticky top-0 z-30 bg-[#190913]/95 backdrop-blur-md border-b border-[#3b1226] px-4 sm:px-6 py-3 shadow-md">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 sm:gap-4">
          {/* Logo CapriGo e Informação / Breadcrumb */}
          <div className="flex items-center gap-3">
            <div className="flex items-center shrink-0">
              <img
                src="/assets/caprigo_logo.jpg"
                alt="CapriGo"
                className="h-8 sm:h-9 w-auto object-contain rounded-lg drop-shadow-sm select-none"
                onError={(e) => {
                  // Fallback elegante caso a imagem falhe
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase tracking-wider font-bold text-[#f4728f]">CapriGo</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#341123] border border-[#541a38] text-slate-300 font-semibold">
                  Módulo RDV
                </span>
              </div>
              <h1 className="text-sm sm:text-base font-black text-white tracking-tight">
                Relatório de Despesas de Viagem
              </h1>
            </div>

            {selectedRdvId && currentSelectedRdv && (
              <div className="flex items-center gap-2 text-xs truncate pl-2 border-l border-[#3b1226]">
                <button
                  type="button"
                  onClick={() => setSelectedRdvId(null)}
                  className="inline-flex items-center gap-1 text-slate-400 hover:text-white font-medium hover:bg-[#2c0f20] px-2 py-1 rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Voltar</span>
                </button>
                <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                <span className="font-mono font-bold text-[#f4728f] px-2 py-0.5 rounded bg-[#2b0f1e] border border-[#48152e] shrink-0">
                  {currentSelectedRdv.code}
                </span>
              </div>
            )}
          </div>

          {/* Barra de Pesquisa e Ações Rápidas */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 flex-1 justify-end">
            <div className="relative min-w-[200px] sm:min-w-[260px] max-w-sm flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Pesquisar por viagem, cidade, nota ou CNPJ..."
                className="w-full text-xs sm:text-sm pl-9 pr-4 py-1.5 sm:py-2 rounded-xl bg-[#230c19] border border-[#44152e] text-slate-100 focus:bg-[#2c0f20] focus:outline-none focus:ring-2 focus:ring-[#9b1f41] transition-all placeholder:text-slate-500"
              />
            </div>

            {/* Ações Rápidas de Criação e Scanner */}
            {StorageService.canCreateRDV(activeUser) && (
              <button
                type="button"
                onClick={handleOpenNewRDV}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-xl border border-[#44152e] hover:border-[#631e42] bg-[#230c19] hover:bg-[#2f1022] text-slate-200 text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#f4728f]" />
                <span className="hidden sm:inline">Nova Viagem</span>
              </button>
            )}

            {StorageService.canManageExpenses(activeUser) && (
              <button
                type="button"
                onClick={() => handleOpenScanner(selectedRdvId || undefined)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 sm:py-2 rounded-xl bg-gradient-to-r from-[#9b1f41] to-[#e11d48] hover:from-[#b0234a] hover:to-[#f43f5e] text-white text-xs font-bold shadow-md shadow-[#9b1f41]/25 transition-all cursor-pointer active:scale-95"
              >
                <Sparkles className="w-4 h-4 text-amber-200 animate-pulse" />
                <span>Escanear Cupom</span>
              </button>
            )}

            {/* Seletor de Perfil Ativo para testes e aprovação */}
            <div className="flex items-center gap-1.5 pl-2 border-l border-[#3b1226]">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <select
                aria-label="Perfil de Acesso no RDV"
                value={activeUser.role}
                onChange={e => handleChangeUserRole(e.target.value as ActiveUser['role'])}
                className="text-xs bg-[#240c1a] border border-[#48152e] text-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-[#9b1f41] cursor-pointer"
              >
                <option value="Colaborador">Viajante (Colaborador)</option>
                <option value="Gestor Aprovador">Gestor Aprovador</option>
                <option value="Auditor Financeiro">Auditor Financeiro</option>
                <option value="Administrador">Administrador</option>
              </select>
            </div>
          </div>
        </div>

        {/* Abas de Navegação Interna do RDV */}
        <div className="flex items-center gap-1 sm:gap-2 mt-3 pt-2.5 border-t border-[#2d0e20] overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => {
              setCurrentTab('dashboard');
              setSelectedRdvId(null);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 cursor-pointer transition-all shrink-0 ${
              currentTab === 'dashboard' && !selectedRdvId
                ? 'bg-gradient-to-r from-[#9b1f41] to-[#e11d48] text-white shadow-md shadow-[#9b1f41]/30'
                : 'text-slate-400 hover:text-white hover:bg-[#2b0e20]'
            }`}
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span>Painel</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCurrentTab('rdvs');
              setSelectedRdvId(null);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 cursor-pointer transition-all shrink-0 ${
              currentTab === 'rdvs' && !selectedRdvId
                ? 'bg-gradient-to-r from-[#9b1f41] to-[#e11d48] text-white shadow-md shadow-[#9b1f41]/30'
                : 'text-slate-400 hover:text-white hover:bg-[#2b0e20]'
            }`}
          >
            <Plane className="w-3.5 h-3.5" />
            <span>Viagens e Relatórios</span>
          </button>

          {activeUser.role !== 'Colaborador' || true ? (
            <button
              type="button"
              onClick={() => {
                setCurrentTab('expenses');
                setSelectedRdvId(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 cursor-pointer transition-all shrink-0 ${
                currentTab === 'expenses' && !selectedRdvId
                  ? 'bg-gradient-to-r from-[#9b1f41] to-[#e11d48] text-white shadow-md shadow-[#9b1f41]/30'
                  : 'text-slate-400 hover:text-white hover:bg-[#2b0e20]'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Notas Fiscais</span>
            </button>
          ) : null}

          {activeUser.role !== 'Colaborador' && (
            <button
              type="button"
              onClick={() => {
                setCurrentTab('approvals');
                setSelectedRdvId(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 cursor-pointer transition-all shrink-0 ${
                currentTab === 'approvals' && !selectedRdvId
                  ? 'bg-gradient-to-r from-[#9b1f41] to-[#e11d48] text-white shadow-md shadow-[#9b1f41]/30'
                  : 'text-slate-400 hover:text-white hover:bg-[#2b0e20]'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Fila de Auditoria</span>
              {pendingApprovalsCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-slate-950">
                  {pendingApprovalsCount}
                </span>
              )}
            </button>
          )}

          {activeUser.role === 'Administrador' && (
            <button
              type="button"
              onClick={() => {
                setCurrentTab('admin');
                setSelectedRdvId(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 cursor-pointer transition-all shrink-0 ${
                currentTab === 'admin' && !selectedRdvId
                  ? 'bg-gradient-to-r from-[#9b1f41] to-[#e11d48] text-white shadow-md shadow-[#9b1f41]/30'
                  : 'text-slate-400 hover:text-white hover:bg-[#2b0e20]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Gestão de Usuários</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setCurrentTab('settings');
              setSelectedRdvId(null);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 cursor-pointer transition-all shrink-0 ${
              currentTab === 'settings' && !selectedRdvId
                ? 'bg-gradient-to-r from-[#9b1f41] to-[#e11d48] text-white shadow-md shadow-[#9b1f41]/30'
                : 'text-slate-400 hover:text-white hover:bg-[#2b0e20]'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Políticas e Tetos</span>
          </button>
        </div>
      </header>

      {/* Conteúdo Principal da Aba Selecionada */}
      <main className="flex-1 p-3 sm:p-5 lg:p-6 w-full mx-auto">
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
        ) : currentTab === 'approvals' && activeUser.role !== 'Colaborador' ? (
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

export const RdvModuleView: React.FC = () => {
  return (
    <ToastProvider>
      <ModuleContainer>
        <RdvModuleInner />
      </ModuleContainer>
    </ToastProvider>
  );
};

export default RdvModuleView;

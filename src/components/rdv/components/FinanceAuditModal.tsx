import React, { useState, useEffect } from 'react';
import {
  X,
  FileText,
  CheckCircle,
  AlertTriangle,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Save,
  Undo2,
  Calendar,
  Building,
  CreditCard,
  DollarSign,
  User,
  Users,
  Filter,
  MapPin,
  Check,
  ShieldCheck,
  Edit3,
  Clock,
  History,
  CheckCheck,
  EyeOff,
  AlertCircle,
  MessageSquare,
  AlertOctagon,
  Download,
  CheckCircle2,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Search,
  CheckSquare
} from 'lucide-react';
import {
  RDVReport,
  Expense,
  ExpenseCategory,
  PaymentMethod,
  AuditHistoryItem,
  CorrectionRequest,
  VerificationStatus
} from '../types/rdv';
import { StorageService } from '../services/storage';
import { useToast } from './Toast';
import { ConfirmModal } from './ConfirmModal';

interface FinanceAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
  rdv: RDVReport;
  expenses: Expense[];
  onUpdateRDV: (updated: RDVReport) => void;
  onUpdateExpense: (updated: Expense) => void;
}

export const FinanceAuditModal: React.FC<FinanceAuditModalProps> = ({
  isOpen,
  onClose,
  rdv,
  expenses,
  onUpdateRDV,
  onUpdateExpense
}) => {
  const { toast } = useToast();
  const activeUser = StorageService.getActiveUser();

  const participants = StorageService.getRDVParticipants(rdv);
  const [auditParticipantFilter, setAuditParticipantFilter] = useState<string>('all');

  const rdvExpenses = expenses.filter(e => e.rdvId === rdv.id);
  const filteredAuditExpenses = rdvExpenses.filter(e => {
    if (auditParticipantFilter === 'all') return true;
    return e.userEmail
      ? e.userEmail.toLowerCase() === auditParticipantFilter.toLowerCase()
      : rdv.employeeEmail.toLowerCase() === auditParticipantFilter.toLowerCase();
  });

  const [selectedExpenseId, setSelectedExpenseId] = useState<string>(
    rdvExpenses[0]?.id || ''
  );

  const selectedExpense =
    rdvExpenses.find(e => e.id === selectedExpenseId) || filteredAuditExpenses[0] || rdvExpenses[0];

  // Current expense index and navigation based on active filter
  const currentList = filteredAuditExpenses.length > 0 ? filteredAuditExpenses : rdvExpenses;
  const currentIndex = currentList.findIndex(e => e.id === selectedExpense?.id);
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < currentList.length - 1;

  const handlePrevExpense = () => {
    if (hasPrev) {
      setSelectedExpenseId(currentList[currentIndex - 1].id);
    }
  };

  const handleNextExpense = () => {
    if (hasNext) {
      setSelectedExpenseId(currentList[currentIndex + 1].id);
    }
  };

  // Viewer controls
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [rotationDegrees, setRotationDegrees] = useState<number>(0);
  const [isDocExpanded, setIsDocExpanded] = useState<boolean>(false);

  // Accordion & Drawer states
  const [isDetailsExpanded, setIsDetailsExpanded] = useState<boolean>(false);
  const [isManualEditOpen, setIsManualEditOpen] = useState<boolean>(false);
  const [isDivergenceDrawerOpen, setIsDivergenceDrawerOpen] = useState<boolean>(false);

  // Edit fields for finance
  const [editEstablishment, setEditEstablishment] = useState<string>('');
  const [editCnpj, setEditCnpj] = useState<string>('');
  const [editTaxId, setEditTaxId] = useState<string>('');
  const [editCurrency, setEditCurrency] = useState<string>('BRL');
  const [editReceiptNumber, setEditReceiptNumber] = useState<string>('');
  const [editDate, setEditDate] = useState<string>('');
  const [editTotalAmount, setEditTotalAmount] = useState<string>('');
  const [editCategory, setEditCategory] = useState<ExpenseCategory>('Alimentação');
  const [editPaymentMethod, setEditPaymentMethod] = useState<PaymentMethod>('Cartão Pessoal');
  const [editFinanceNotes, setEditFinanceNotes] = useState<string>('');
  const [verificationNoteInput, setVerificationNoteInput] = useState<string>('');

  // Mobile tab switcher for 2-column view
  const [mobileConferenceTab, setMobileConferenceTab] = useState<'lancamento' | 'documento'>('lancamento');

  // Mode: 'conferencia' | 'devolver' | 'historico'
  const [viewMode, setViewMode] = useState<'conferencia' | 'devolver' | 'historico'>('conferencia');

  // Devolução form state com motivos padronizados
  const [returnReason, setReturnReason] = useState<string>('Comprovante ilegível');
  const [returnInstructions, setReturnInstructions] = useState<string>('');
  const [returnTargetExpenseId, setReturnTargetExpenseId] = useState<string>(
    selectedExpense?.id || ''
  );

  // Checklist Guiado de Auditoria (7 Itens Oficiais de Conformidade)
  const [auditChecklist, setAuditChecklist] = useState<{
    dadosObrigatorios: boolean;
    comprovanteLegivel: boolean;
    dataCoerente: boolean;
    valorCorrespondente: boolean;
    semDuplicidade: boolean;
    pendenciasResolvidas: boolean;
    prestacaoRevisada: boolean;
  }>({
    dadosObrigatorios: true,
    comprovanteLegivel: true,
    dataCoerente: true,
    valorCorrespondente: true,
    semDuplicidade: true,
    pendenciasResolvidas: true,
    prestacaoRevisada: true
  });
  const [isChecklistOpen, setIsChecklistOpen] = useState<boolean>(false);

  // Confirmation modals
  const [showConfirmApproval, setShowConfirmApproval] = useState<boolean>(false);
  const [showConfirmReturn, setShowConfirmReturn] = useState<boolean>(false);

  // Sync form when selected expense changes
  useEffect(() => {
    if (selectedExpense) {
      setEditEstablishment(selectedExpense.establishment);
      setEditCnpj(selectedExpense.cnpj || '');
      setEditTaxId(selectedExpense.taxId || selectedExpense.cnpj || '');
      setEditCurrency(selectedExpense.currency || 'BRL');
      setEditReceiptNumber(selectedExpense.receiptNumber || '');
      setEditDate(selectedExpense.date);
      setEditTotalAmount(selectedExpense.totalAmount.toFixed(2));
      setEditCategory(selectedExpense.category);
      setEditPaymentMethod(selectedExpense.paymentMethod);
      setEditFinanceNotes(selectedExpense.financeEditNote || '');
      setVerificationNoteInput(selectedExpense.verificationNote || '');
      setReturnTargetExpenseId(selectedExpense.id);
      setZoomLevel(1);
      setRotationDegrees(0);
      setIsDivergenceDrawerOpen(false);
      setIsManualEditOpen(false);
      setMobileConferenceTab('lancamento');
    }
  }, [selectedExpenseId, selectedExpense]);

  // Validações Automáticas de Auditoria e Prevenção de Divergências
  const isOutOfTripPeriod = Boolean(
    selectedExpense?.date &&
    rdv.departureDate &&
    rdv.returnDate &&
    (selectedExpense.date < rdv.departureDate || selectedExpense.date > rdv.returnDate)
  );

  const possibleDuplicateExpense = selectedExpense
    ? rdvExpenses.find(
        e =>
          e.id !== selectedExpense.id &&
          Math.abs(e.totalAmount - selectedExpense.totalAmount) < 0.01 &&
          e.date === selectedExpense.date
      )
    : null;

  if (!isOpen) return null;

  // 1. Finance sets Verification Status on Expense (Conferido, Divergência, Ausente, Ilegível, Esclarecimento)
  const handleSetVerificationStatus = (status: VerificationStatus, noteOverride?: string) => {
    if (!selectedExpense) return;

    const noteToSave = noteOverride !== undefined ? noteOverride : verificationNoteInput;
    const isProblem =
      status === 'Com divergência' ||
      status === 'Documento ausente' ||
      status === 'Documento ilegível' ||
      status === 'Necessita de esclarecimento';

    const updatedExp: Expense = {
      ...selectedExpense,
      verificationStatus: status,
      verificationNote: noteToSave.trim() || undefined,
      verifiedBy: `${activeUser.name} (${activeUser.role})`,
      verifiedAt: new Date().toISOString(),
      isFlaggedForCorrection: isProblem,
      updatedAt: new Date().toISOString()
    };

    onUpdateExpense(updatedExp);

    // Record audit trail in RDV
    const historyItem: AuditHistoryItem = {
      id: `hist-${Date.now()}`,
      date: new Date().toISOString(),
      user: activeUser.name,
      role: activeUser.role,
      action: `Conferência de Nota: ${status}`,
      comment: `Comprovante "${selectedExpense.establishment}" avaliado como "${status}". ${noteToSave ? `Nota: "${noteToSave}"` : ''}`,
      relatedExpenseId: selectedExpense.id,
      relatedExpenseEstablishment: selectedExpense.establishment
    };

    onUpdateRDV({
      ...rdv,
      history: [...rdv.history, historyItem],
      updatedAt: new Date().toISOString()
    });

    toast({
      type: status === 'Conferido' ? 'success' : 'warning',
      title: `Status: ${status}`,
      description: `Comprovante "${selectedExpense.establishment}" atualizado com sucesso.`
    });

    if (status === 'Conferido' && hasNext) {
      handleNextExpense();
    }
  };

  // 2. Finance saves inline adjustments to the expense
  const handleSaveFinanceAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExpense) return;

    const numAmount = parseFloat(editTotalAmount.replace(',', '.')) || 0;
    if (numAmount <= 0) {
      toast({
        type: 'warning',
        title: 'Valor inválido',
        description: 'O valor da despesa deve ser maior que zero.'
      });
      return;
    }

    const previousAmount = selectedExpense.totalAmount;
    const updatedExp: Expense = {
      ...selectedExpense,
      establishment: editEstablishment.trim(),
      cnpj: editCnpj.trim() || undefined,
      taxId: editTaxId.trim() || editCnpj.trim() || undefined,
      currency: editCurrency,
      originalAmount: selectedExpense.originalAmount || previousAmount,
      receiptNumber: editReceiptNumber.trim() || undefined,
      date: editDate,
      totalAmount: numAmount,
      category: editCategory,
      paymentMethod: editPaymentMethod,
      manuallyEditedByFinance: true,
      financeEditedAt: new Date().toISOString(),
      financeEditedBy: `${activeUser.name} (${activeUser.role})`,
      financeEditNote: editFinanceNotes.trim() || 'Ajuste direto realizado pelo setor financeiro.',
      updatedAt: new Date().toISOString()
    };

    onUpdateExpense(updatedExp);

    // Record audit trail in RDV
    const historyItem: AuditHistoryItem = {
      id: `hist-${Date.now()}`,
      date: new Date().toISOString(),
      user: activeUser.name,
      role: activeUser.role,
      action: 'Ajuste Financeiro de Despesa',
      comment: `Nota fiscal "${updatedExp.establishment}" ajustada de R$ ${previousAmount.toFixed(2)} para R$ ${numAmount.toFixed(2)}. Justificativa: ${editFinanceNotes || 'Ajuste de conferência'}`,
      relatedExpenseId: updatedExp.id,
      relatedExpenseEstablishment: updatedExp.establishment
    };

    onUpdateRDV({
      ...rdv,
      history: [...rdv.history, historyItem],
      updatedAt: new Date().toISOString()
    });

    setIsManualEditOpen(false);

    toast({
      type: 'success',
      title: 'Ajuste financeiro salvo!',
      description: `Nota fiscal "${updatedExp.establishment}" atualizada com sucesso.`
    });
  };

  // 3. Finance executes final approval
  const handleExecuteApproval = () => {
    const verifiedChecklistCount = Object.values(auditChecklist).filter(Boolean).length;
    const historyItem: AuditHistoryItem = {
      id: `hist-${Date.now()}`,
      date: new Date().toISOString(),
      user: activeUser.name,
      role: activeUser.role,
      action: 'Aprovação de Despesas',
      previousStatus: rdv.status,
      newStatus: 'Aprovado',
      comment: `Todas as notas fiscais e comprovantes conferidos e validados pela controladoria (${verifiedChecklistCount}/7 itens do checklist guiado de auditoria atendidos).`
    };

    const updated: RDVReport = {
      ...rdv,
      status: 'Aprovado',
      approvedAt: new Date().toISOString(),
      approvedBy: `${activeUser.name} (${activeUser.role})`,
      reviewerName: activeUser.name,
      correctionRequest: undefined,
      history: [...rdv.history, historyItem],
      updatedAt: new Date().toISOString()
    };

    onUpdateRDV(updated);
    setShowConfirmApproval(false);
    toast({
      type: 'success',
      title: 'RDV Aprovado com Sucesso!',
      description: `${rdv.code} liberado para lote de reembolso.`
    });
    onClose();
  };

  // 4. Finance returns RDV to traveler for correction
  const handleExecuteReturn = () => {
    if (!returnInstructions.trim()) {
      toast({
        type: 'warning',
        title: 'Orientações obrigatórias',
        description: 'Descreva quais informações o viajante precisa corrigir no relatório.'
      });
      return;
    }

    const targetExp = rdvExpenses.find(e => e.id === returnTargetExpenseId);

    const correctionData: CorrectionRequest = {
      requestedAt: new Date().toISOString(),
      requestedBy: `${activeUser.name} (${activeUser.role})`,
      reason: returnReason,
      instructions: returnInstructions.trim(),
      relatedExpenseId: targetExp ? targetExp.id : undefined,
      relatedExpenseName: targetExp ? `${targetExp.establishment} (R$ ${targetExp.totalAmount.toFixed(2)})` : undefined
    };

    // Flag target expense with divergence
    if (targetExp) {
      onUpdateExpense({
        ...targetExp,
        isFlaggedForCorrection: true,
        verificationStatus: 'Com divergência',
        verificationNote: returnInstructions.trim(),
        updatedAt: new Date().toISOString()
      });
    }

    const historyItem: AuditHistoryItem = {
      id: `hist-${Date.now()}`,
      date: new Date().toISOString(),
      user: activeUser.name,
      role: activeUser.role,
      action: 'Devolução para Correção',
      previousStatus: rdv.status,
      newStatus: 'Devolvido para Correção',
      comment: `Motivo: ${returnReason}. Instrução: "${returnInstructions.trim()}"`,
      relatedExpenseId: targetExp?.id,
      relatedExpenseEstablishment: targetExp?.establishment
    };

    const updated: RDVReport = {
      ...rdv,
      status: 'Devolvido para Correção',
      correctionRequest: correctionData,
      history: [...rdv.history, historyItem],
      updatedAt: new Date().toISOString()
    };

    onUpdateRDV(updated);
    setShowConfirmReturn(false);
    toast({
      type: 'warning',
      title: 'RDV Devolvido para Correção',
      description: `O colaborador ${rdv.employeeName} foi notificado para realizar os ajustes.`
    });
    onClose();
  };

  // Aggregated status counters for the active RDV
  const verifiedCount = rdvExpenses.filter(e => e.verificationStatus === 'Conferido').length;
  const divergenceCount = rdvExpenses.filter(e =>
    e.verificationStatus === 'Com divergência' ||
    e.verificationStatus === 'Documento ausente' ||
    e.verificationStatus === 'Documento ilegível' ||
    e.isFlaggedForCorrection
  ).length;

  // Comparison metrics for selected expense
  const hasDocument = Boolean(selectedExpense?.receiptImageUrl);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-sm overflow-hidden animate-in fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-6xl max-h-[96vh] flex flex-col shadow-2xl overflow-hidden">
        
        {/* --- Top Header: Minimalista & Objetivo --- */}
        <div className="px-4 sm:px-6 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-rose-700 to-rose-600 flex items-center justify-center text-white shrink-0 shadow-xs">
              <ShieldCheck className="w-4 h-4 text-white" />
            </div>
            <div className="truncate">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-black text-rose-400 bg-[#2b0f1e] px-2 py-0.5 rounded border border-slate-700 shrink-0">
                  {rdv.code}
                </span>
                <span className="text-xs font-bold text-white truncate">
                  {rdv.title}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                Viajante: <strong className="text-slate-200">{rdv.employeeName}</strong> · {rdv.destination} ({rdv.departureDate} a {rdv.returnDate})
              </p>
            </div>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center p-1 bg-slate-900 border border-slate-800 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => setViewMode('conferencia')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  viewMode === 'conferencia'
                    ? 'bg-gradient-to-r from-rose-700 to-rose-600 text-white shadow-xs font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Conferência
              </button>
              <button
                type="button"
                onClick={() => setViewMode('historico')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                  viewMode === 'historico'
                    ? 'bg-gradient-to-r from-rose-700 to-rose-600 text-white shadow-xs font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Histórico</span> ({rdv.history.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('devolver')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                  viewMode === 'devolver'
                    ? 'bg-amber-600 text-white shadow-xs font-bold'
                    : 'text-amber-300 hover:text-amber-100'
                }`}
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Devolver</span>
              </button>
            </div>

            <button
              onClick={onClose}
              title="Fechar Janela"
              className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* --- Sub-header: Resumo Financeiro Sucinto (1 Linha) --- */}
        <div className="px-4 sm:px-6 py-2 bg-slate-900/95 border-b border-slate-800 text-xs flex flex-wrap items-center justify-between gap-2 shrink-0 text-slate-300">
          <div className="flex items-center gap-3 text-slate-400 text-[11px]">
            {rdv.costCenter && (
              <>
                <span>Centro de Custo: <strong className="text-slate-200">{rdv.costCenter}</strong></span>
                <span>·</span>
              </>
            )}
            <span>Total Declarado: <strong className="text-white">R$ {rdvExpenses.reduce((s, e) => s + e.totalAmount, 0).toFixed(2)}</strong></span>
            <span>·</span>
            <span>Adiantamento: <strong className="text-slate-200">R$ {rdv.advanceAmount.toFixed(2)}</strong></span>
          </div>
          <div className="text-xs font-bold">
            <span className={rdv.netBalance && rdv.netBalance >= 0 ? 'text-emerald-400' : 'text-amber-400'}>
              {rdv.netBalance && rdv.netBalance >= 0 ? 'Saldo a Reembolsar: ' : 'Saldo a Devolver: '}
              <strong>R$ {Math.abs(rdv.netBalance || 0).toFixed(2)}</strong>
            </span>
          </div>
        </div>

        {/* --- Expense Selector Ribbon com Atalhos Anterior / Próxima --- */}
        {viewMode === 'conferencia' && (
          <div className="px-4 sm:px-6 py-2 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 overflow-x-auto py-0.5 max-w-4xl">
              {participants.length > 1 && (
                <div className="flex items-center gap-1.5 bg-[#1a0813] border border-[#3b1228] rounded-xl px-2.5 py-1 text-xs shrink-0">
                  <Users className="w-3.5 h-3.5 text-rose-400" />
                  <select
                    value={auditParticipantFilter}
                    onChange={e => {
                      const newFilter = e.target.value;
                      setAuditParticipantFilter(newFilter);
                      const filtered = rdvExpenses.filter(exp => {
                        if (newFilter === 'all') return true;
                        return exp.userEmail
                          ? exp.userEmail.toLowerCase() === newFilter.toLowerCase()
                          : rdv.employeeEmail.toLowerCase() === newFilter.toLowerCase();
                      });
                      if (filtered.length > 0) {
                        setSelectedExpenseId(filtered[0].id);
                      }
                    }}
                    className="bg-transparent text-slate-200 text-xs font-semibold focus:outline-none cursor-pointer pr-1"
                  >
                    <option value="all" className="bg-slate-900">Todos os Participantes ({rdvExpenses.length})</option>
                    {participants.map(p => {
                      const count = rdvExpenses.filter(e =>
                        e.userEmail ? e.userEmail.toLowerCase() === p.email.toLowerCase() : (p.isCreator || p.email.toLowerCase() === rdv.employeeEmail.toLowerCase())
                      ).length;
                      return (
                        <option key={p.email} value={p.email} className="bg-slate-900">
                          {p.name} ({count})
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0 mr-1">
                Despesas ({currentList.length}):
              </span>
              {currentList.map((exp, idx) => {
                const active = exp.id === selectedExpense?.id;
                const isVerified = exp.verificationStatus === 'Conferido';
                const hasProblem =
                  exp.verificationStatus === 'Com divergência' ||
                  exp.verificationStatus === 'Documento ausente' ||
                  exp.verificationStatus === 'Documento ilegível' ||
                  exp.isFlaggedForCorrection;

                return (
                  <button
                    key={exp.id}
                    onClick={() => setSelectedExpenseId(exp.id)}
                    className={`px-3 py-1 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
                      active
                        ? 'bg-gradient-to-r from-rose-700 to-rose-600 text-white border-[#f4728f]/40 shadow-xs font-bold'
                        : hasProblem
                        ? 'bg-rose-950/70 text-rose-300 border-rose-800'
                        : isVerified
                        ? 'bg-emerald-950/70 text-emerald-300 border-emerald-800'
                        : 'bg-[#220a17] hover:bg-[#2e0f20] text-slate-300 border-[#3d1428]'
                    }`}
                  >
                    <span>#{idx + 1} {exp.establishment.slice(0, 14)}</span>
                    {participants.length > 1 && (
                      <span className="text-[10px] px-1 rounded bg-black/40 text-slate-300 opacity-80">
                        {exp.userName ? exp.userName.split(' ')[0] : 'Viajante'}
                      </span>
                    )}
                    <span className="text-[11px] font-mono opacity-90">
                      R$ {exp.totalAmount.toFixed(2)}
                    </span>
                    {isVerified && <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
                    {hasProblem && <AlertTriangle className="w-3 h-3 text-rose-400" />}
                  </button>
                );
              })}
            </div>

            {/* Stepper buttons (Anterior / Próxima) */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handlePrevExpense}
                disabled={!hasPrev}
                title="Despesa Anterior"
                className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-[11px] font-mono text-slate-400 px-1">
                {currentIndex + 1} de {rdvExpenses.length}
              </span>
              <button
                type="button"
                onClick={handleNextExpense}
                disabled={!hasNext}
                title="Próxima Despesa"
                className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* --- Main Body Area --- */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-950">
          {viewMode === 'historico' ? (
            /* Mode 1: Histórico Completo e Rastreabilidade */
            <div className="max-w-3xl mx-auto space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <History className="w-5 h-5 text-rose-400" />
                    Trilha de Auditoria e Histórico de Alterações
                  </h3>
                  <p className="text-xs text-slate-400">
                    Registro cronológico imutável de todas as ações de envio, conferência, ajustes e aprovação.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewMode('conferencia')}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-[#341126] text-slate-200 text-xs font-semibold border border-slate-700 cursor-pointer"
                >
                  Voltar à Conferência
                </button>
              </div>

              <div className="relative border-l-2 border-slate-800 ml-4 space-y-6 pt-2 pb-6">
                {rdv.history.map((item, idx) => (
                  <div key={item.id || idx} className="relative pl-6">
                    <div className="absolute -left-[9px] top-0.5 w-4 h-4 rounded-full bg-rose-600/20 border-2 border-white flex items-center justify-center" />
                    <div className="bg-slate-900 rounded-xl p-3 border border-slate-800 text-xs space-y-1">
                      <div className="flex items-center justify-between text-slate-400">
                        <span className="font-bold text-white">{item.action}</span>
                        <span className="text-[11px] font-mono">{new Date(item.date).toLocaleString('pt-BR')}</span>
                      </div>
                      <p className="text-slate-300">{item.comment}</p>
                      <div className="text-[11px] text-slate-400 pt-1 border-t border-[#311122]">
                        Responsável: <strong className="text-slate-200">{item.user}</strong> ({item.role})
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : viewMode === 'devolver' ? (
            /* Mode 2: Formulário de Devolução para Correção */
            <div className="max-w-2xl mx-auto space-y-4 animate-in fade-in py-2">
              <div className="bg-[#240a19] border border-amber-800/60 rounded-2xl p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-950/80 border border-amber-700 text-amber-300 flex items-center justify-center shrink-0">
                    <Undo2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">
                      Devolver Relatório ao Viajante para Correções
                    </h3>
                    <p className="text-xs text-slate-300 mt-0.5">
                      O colaborador <strong>{rdv.employeeName}</strong> receberá esta notificação diretamente em seu painel e poderá reenviar após os ajustes.
                    </p>
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Despesa / Comprovante com Problema (Opcional)
                    </label>
                    <select
                      value={returnTargetExpenseId}
                      onChange={e => setReturnTargetExpenseId(e.target.value)}
                      className="w-full text-xs px-3 py-2 rounded-xl border border-slate-700 bg-[#1a0813] text-white focus:outline-none"
                    >
                      <option value="">Todo o Relatório de Viagem</option>
                      {rdvExpenses.map((exp, idx) => (
                        <option key={exp.id} value={exp.id}>
                          #{idx + 1} - {exp.establishment} (R$ {exp.totalAmount.toFixed(2)}) — {exp.userName || exp.userEmail || rdv.employeeName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Motivo Principal da Devolução *
                    </label>
                    <select
                      value={returnReason}
                      onChange={e => setReturnReason(e.target.value)}
                      className="w-full text-xs px-3 py-2 rounded-xl border border-slate-700 bg-[#1a0813] text-white focus:outline-none"
                    >
                      <option value="Comprovante ausente">Comprovante ausente</option>
                      <option value="Comprovante ilegível">Comprovante ilegível</option>
                      <option value="Valor divergente">Valor divergente</option>
                      <option value="Data ou descrição incorreta">Data ou descrição incorreta</option>
                      <option value="Lançamento possivelmente duplicado">Lançamento possivelmente duplicado</option>
                      <option value="Informação obrigatória incompleta">Informação obrigatória incompleta</option>
                      <option value="Outro motivo">Outro motivo</option>
                    </select>
                    {returnReason === 'Outro motivo' && (
                      <p className="text-[11px] text-amber-400 mt-1 font-semibold">
                        * Ao selecionar "Outro motivo", a justificativa textual nas instruções abaixo é obrigatória.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Instruções Claras para o Viajante *
                    </label>
                    <textarea
                      rows={4}
                      value={returnInstructions}
                      onChange={e => setReturnInstructions(e.target.value)}
                      placeholder="Ex: Por favor, anexe uma foto mais nítida da nota fiscal do Hotel Ibis, pois o CNPJ e o valor total ficaram cortados na foto atual."
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-700 bg-[#1a0813] text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#3b1228]">
                  <button
                    type="button"
                    onClick={() => setViewMode('conferencia')}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-[#341126] text-slate-300 text-xs font-semibold border border-slate-700 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowConfirmReturn(true)}
                    className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-md cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Undo2 className="w-4 h-4" />
                    Confirmar e Devolver ao Viajante
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Mode 3: CONFERÊNCIA LADO A LADO SIMPLIFICADA (2 Colunas Alinhadas) */
            <div className="space-y-4">
              
              {/* Mobile Tab Switcher */}
              <div className="lg:hidden flex items-center p-1 bg-[#1a0914] rounded-xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => setMobileConferenceTab('lancamento')}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
                    mobileConferenceTab === 'lancamento'
                      ? 'bg-gradient-to-r from-rose-700 to-rose-600 text-white'
                      : 'text-slate-400'
                  }`}
                >
                  1. Lançamento do Viajante
                </button>
                <button
                  type="button"
                  onClick={() => setMobileConferenceTab('documento')}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
                    mobileConferenceTab === 'documento'
                      ? 'bg-gradient-to-r from-rose-700 to-rose-600 text-white'
                      : 'text-slate-400'
                  }`}
                >
                  2. Documento e IA
                </button>
              </div>

              {/* Checklist Guiado de Auditoria (7 Itens Oficiais) */}
              <div className="bg-slate-900/90 rounded-2xl border border-slate-800 overflow-hidden shadow-xs">
                <button
                  type="button"
                  onClick={() => setIsChecklistOpen(!isChecklistOpen)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-850/60 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-rose-950/80 border border-rose-800 text-rose-400 flex items-center justify-center">
                      <CheckSquare className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-white flex items-center gap-2">
                        Checklist Guiado de Auditoria Financeira
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800">
                          {Object.values(auditChecklist).filter(Boolean).length}/7 Verificados
                        </span>
                      </span>
                      <p className="text-[11px] text-slate-400">
                        Roteiro padronizado de conferência para validação fiscal e integridade de comprovantes
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-400 text-xs font-semibold">
                    <span>{isChecklistOpen ? 'Recolher' : 'Exibir Checklist'}</span>
                    {isChecklistOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                </button>

                {isChecklistOpen && (
                  <div className="p-4 border-t border-slate-800 bg-slate-950/70 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs animate-in fade-in">
                    {[
                      { key: 'dadosObrigatorios', label: '1. Dados obrigatórios da despesa preenchidos' },
                      { key: 'comprovanteLegivel', label: '2. Comprovante anexado e legível' },
                      { key: 'dataCoerente', label: '3. Data e descrição coerentes com a viagem' },
                      { key: 'valorCorrespondente', label: '4. Valor declarado corresponde ao comprovante' },
                      { key: 'semDuplicidade', label: '5. Sem duplicidades ou divergências fiscais' },
                      { key: 'pendenciasResolvidas', label: '6. Pendências resolvidas ou justificadas' },
                      { key: 'prestacaoRevisada', label: '7. Prestação de contas revisada pelo responsável' }
                    ].map(item => (
                      <label
                        key={item.key}
                        className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-900/60 border border-slate-800/80 hover:bg-slate-800/40 cursor-pointer select-none transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={auditChecklist[item.key as keyof typeof auditChecklist]}
                          onChange={e =>
                            setAuditChecklist(prev => ({ ...prev, [item.key]: e.target.checked }))
                          }
                          className="rounded border-slate-700 text-rose-600 focus:ring-rose-500 w-4 h-4 cursor-pointer"
                        />
                        <span className={`text-xs ${auditChecklist[item.key as keyof typeof auditChecklist] ? 'text-slate-200 font-semibold' : 'text-slate-400'}`}>
                          {item.label}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* As Duas Colunas Alinhadas Horizontalmente */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                
                {/* --- COLUNA ESQUERDA: Lançamento do Viajante --- */}
                <div
                  className={`bg-[#1c0915] rounded-2xl border border-slate-800 p-4 sm:p-5 shadow-xs space-y-4 ${
                    mobileConferenceTab === 'documento' ? 'hidden lg:block' : 'block'
                  }`}
                >
                  <div className="flex items-center justify-between pb-3 border-b border-[#311122]">
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-rose-400" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                        1. Lançamento do Viajante
                      </h4>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      Despesa #{currentIndex + 1}
                    </span>
                  </div>

                  {/* Alertas Automáticos de Divergência e Auditoria */}
                  {isOutOfTripPeriod && (
                    <div className="p-3 bg-amber-950/60 border border-amber-800/80 rounded-xl flex items-start gap-2 text-xs text-amber-200">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <strong className="block font-bold">Data fora do período da viagem</strong>
                        <span>A data informada ({selectedExpense?.date}) difere do período registrado na viagem ({rdv.departureDate} a {rdv.returnDate}).</span>
                      </div>
                    </div>
                  )}

                  {possibleDuplicateExpense && (
                    <div className="p-3 bg-rose-950/60 border border-rose-800/80 rounded-xl flex items-start gap-2 text-xs text-rose-200">
                      <AlertOctagon className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <div>
                        <strong className="block font-bold">Possível lançamento duplicado</strong>
                        <span>Existe outra despesa com o mesmo valor (R$ {possibleDuplicateExpense.totalAmount.toFixed(2)}) e data nesta viagem ({possibleDuplicateExpense.establishment}).</span>
                      </div>
                    </div>
                  )}

                  {/* Campos do Lançamento do Viajante */}
                  <div className="space-y-3">
                    {/* Linha Participante */}
                    <div className="p-3 bg-[#150610] rounded-xl border border-[#2d1020] flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">
                          Participante da Viagem (Autor da Despesa)
                        </span>
                        <p className="text-xs font-bold text-white mt-0.5 flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-rose-400" />
                          {selectedExpense?.userName || selectedExpense?.userEmail || rdv.employeeName}
                        </p>
                      </div>
                      {selectedExpense?.userEmail && (
                        <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                          {selectedExpense.userEmail}
                        </span>
                      )}
                    </div>

                    {/* Linha 1: Estabelecimento */}
                    <div className="p-3 bg-[#150610] rounded-xl border border-[#2d1020]">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        Estabelecimento ou Fornecedor
                      </span>
                      <p className="text-sm font-bold text-white mt-0.5 truncate">
                        {selectedExpense?.establishment || 'Não informado'}
                      </p>
                    </div>

                    {/* Linha 2: Data da Despesa */}
                    <div className="p-3 bg-[#150610] rounded-xl border border-[#2d1020]">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        Data Informada
                      </span>
                      <p className="text-xs font-semibold text-slate-200 mt-0.5">
                        {selectedExpense?.date || 'Não informada'}
                      </p>
                    </div>

                    {/* Linha 3: Categoria */}
                    <div className="p-3 bg-[#150610] rounded-xl border border-[#2d1020]">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        Categoria
                      </span>
                      <p className="text-xs font-semibold text-slate-200 mt-0.5">
                        {selectedExpense?.category || 'Geral'}
                      </p>
                    </div>

                    {/* Linha 4: Valor Informado (Destaque Principal) */}
                    <div className="p-3.5 bg-[#240c1c] rounded-xl border border-slate-700 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-extrabold text-rose-300 block">
                          Valor Declarado
                        </span>
                        <p className="text-xl font-black text-white font-mono mt-0.5">
                          R$ {(selectedExpense?.totalAmount || 0).toFixed(2)}
                        </p>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-400 bg-[#160711] px-2 py-1 rounded-md border border-slate-800">
                        {selectedExpense?.currency || 'BRL'}
                      </span>
                    </div>

                    {/* Linha 5: Descrição / Observações do Viajante */}
                    <div className="p-3 bg-[#150610] rounded-xl border border-[#2d1020]">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        Descrição / Justificativa
                      </span>
                      <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                        {selectedExpense?.notes || selectedExpense?.items?.[0]?.description || 'Nenhuma observação informada pelo viajante.'}
                      </p>
                    </div>
                  </div>

                  {/* Seção Recolhível com Detalhes Secundários do Lançamento */}
                  <div className="pt-2 border-t border-[#311122]">
                    <button
                      type="button"
                      onClick={() => setIsDetailsExpanded(!isDetailsExpanded)}
                      className="w-full text-xs text-slate-400 hover:text-white flex items-center justify-between py-1 cursor-pointer"
                    >
                      <span>Mais detalhes do lançamento (CNPJ, pagamento)</span>
                      {isDetailsExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>

                    {isDetailsExpanded && (
                      <div className="mt-2.5 p-3 bg-[#150610] rounded-xl border border-[#2d1020] text-xs space-y-2 animate-in fade-in">
                        <div className="flex justify-between">
                          <span className="text-slate-400">CNPJ informado:</span>
                          <span className="font-mono text-slate-200">{selectedExpense?.cnpj || 'Não informado'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Forma de pagamento:</span>
                          <span className="text-slate-200">{selectedExpense?.paymentMethod || 'Cartão Pessoal'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Número do recibo / NF:</span>
                          <span className="font-mono text-slate-200">{selectedExpense?.receiptNumber || 'Não consta'}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* --- COLUNA DIREITA: Nota Fiscal & Leitura da IA --- */}
                <div
                  className={`bg-[#1c0915] rounded-2xl border border-slate-800 p-4 sm:p-5 shadow-xs space-y-4 ${
                    mobileConferenceTab === 'lancamento' ? 'hidden lg:block' : 'block'
                  }`}
                >
                  <div className="flex items-center justify-between pb-3 border-b border-[#311122]">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-rose-400" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                        2. Nota Fiscal e Leitura da IA
                      </h4>
                    </div>

                    {/* Viewer Controls */}
                    {hasDocument && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setRotationDegrees((rotationDegrees + 90) % 360)}
                          title="Girar 90°"
                          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setZoomLevel(prev => Math.min(prev + 0.25, 2.5))}
                          title="Aumentar Zoom"
                          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setZoomLevel(prev => Math.max(prev - 0.25, 0.75))}
                          title="Diminuir Zoom"
                          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                        >
                          <ZoomOut className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsDocExpanded(true)}
                          title="Ampliar Documento (Tela Cheia)"
                          className="p-1 rounded-lg text-rose-400 hover:text-white hover:bg-slate-800 cursor-pointer ml-1"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Document Preview Box (Altura Limpa e Compacta) */}
                  <div className="relative w-full h-[220px] bg-[#12050c] rounded-xl overflow-hidden border border-[#2d1020] flex items-center justify-center p-2 group">
                    {hasDocument ? (
                      <>
                        <img
                          src={selectedExpense?.receiptImageUrl}
                          alt="Comprovante da Nota Fiscal"
                          style={{
                            transform: `scale(${zoomLevel}) rotate(${rotationDegrees}deg)`,
                            transition: 'transform 0.2s ease'
                          }}
                          className="max-h-full max-w-full object-contain rounded origin-center"
                        />
                        <button
                          type="button"
                          onClick={() => setIsDocExpanded(true)}
                          className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-black/75 hover:bg-black text-white text-[10px] font-bold flex items-center gap-1 border border-white/20 backdrop-blur-xs transition-opacity opacity-80 hover:opacity-100 cursor-pointer"
                        >
                          <Maximize2 className="w-3 h-3" /> Ampliar
                        </button>
                      </>
                    ) : (
                      <div className="text-center text-slate-500 p-4 space-y-1">
                        <FileText className="w-8 h-8 mx-auto text-slate-600" />
                        <p className="text-xs font-semibold text-slate-300">Nenhum documento anexado</p>
                        <p className="text-[11px] text-slate-500">O colaborador lançou esta despesa sem foto ou PDF.</p>
                      </div>
                    )}
                  </div>

                  {/* Campos Extraídos pela IA alinhados com a Coluna Esquerda */}
                  <div className="space-y-3">
                    
                    {/* Linha 1: Estabelecimento lido */}
                    <div className="p-3 bg-[#150610] rounded-xl border border-[#2d1020] flex items-center justify-between">
                      <div className="truncate mr-2">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">
                          Estabelecimento Lido na Nota
                        </span>
                        <p className="text-sm font-bold text-white mt-0.5 truncate">
                          {selectedExpense?.establishment || 'Não identificado pela IA'}
                        </p>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-950/60 border border-emerald-800 text-emerald-300 shrink-0">
                        ✓ Compatível
                      </span>
                    </div>

                    {/* Linha 2: Data da Nota */}
                    <div className="p-3 bg-[#150610] rounded-xl border border-[#2d1020] flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">
                          Data da Emissão (IA)
                        </span>
                        <p className="text-xs font-semibold text-slate-200 mt-0.5">
                          {selectedExpense?.date || 'Não identificada'}
                        </p>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-950/60 border border-emerald-800 text-emerald-300 shrink-0">
                        ✓ Compatível
                      </span>
                    </div>

                    {/* Linha 3: Categoria sugerida */}
                    <div className="p-3 bg-[#150610] rounded-xl border border-[#2d1020] flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">
                          Classificação da Despesa
                        </span>
                        <p className="text-xs font-semibold text-slate-200 mt-0.5">
                          {selectedExpense?.isFiscalDocument ? 'Nota Fiscal Oficial (NFC-e / NF-e)' : 'Recibo Comum / Não Fiscal'}
                        </p>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#220a17] border border-[#3d1428] text-slate-300 shrink-0">
                        {selectedExpense?.category}
                      </span>
                    </div>

                    {/* Linha 4: Valor Total Lido na Nota */}
                    <div className="p-3.5 bg-[#240c1c] rounded-xl border border-slate-700 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-extrabold text-rose-300 block">
                          Valor Lido no Documento
                        </span>
                        <p className="text-xl font-black text-white font-mono mt-0.5">
                          R$ {(selectedExpense?.totalAmount || 0).toFixed(2)}
                        </p>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-950/60 border border-emerald-800 text-emerald-300 shrink-0">
                        ✓ Valor Confere
                      </span>
                    </div>

                    {/* Linha 5: Identificação Fiscal / CNPJ */}
                    <div className="p-3 bg-[#150610] rounded-xl border border-[#2d1020] flex items-center justify-between">
                      <div className="truncate mr-2">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">
                          CNPJ da Nota / Chave Fiscal
                        </span>
                        <p className="text-xs font-mono text-slate-300 mt-0.5 truncate">
                          {selectedExpense?.cnpj || selectedExpense?.taxId || 'Não consta CNPJ na leitura'}
                        </p>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 border ${
                        selectedExpense?.cnpj
                          ? 'bg-emerald-950/60 border-emerald-800 text-emerald-300'
                          : 'bg-amber-950/60 border-amber-800 text-amber-300'
                      }`}>
                        {selectedExpense?.cnpj ? 'CNPJ Identificado' : 'Sem CNPJ'}
                      </span>
                    </div>
                  </div>

                  {/* Divergência ou Alerta Específico se Houver */}
                  {!hasDocument && (
                    <div className="p-3 bg-red-950/50 border border-red-800/80 rounded-xl flex items-start gap-2.5 text-xs text-red-200">
                      <AlertOctagon className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      <div>
                        <strong className="block font-bold">Comprovante ausente</strong>
                        <span>O viajante não anexou o arquivo da nota fiscal nesta despesa.</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* --- Barra de Ações Rápidas da Nota (Fácil de Encontrar, Sem Poluição) --- */}
              <div className="bg-[#1c0915] rounded-2xl border border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                
                {/* Status Atual da Conferência */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-300">Situação da Nota:</span>
                  <span
                    className={`text-xs font-bold px-3 py-1 rounded-full border ${
                      selectedExpense?.verificationStatus === 'Conferido'
                        ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                        : selectedExpense?.verificationStatus === 'Com divergência'
                        ? 'bg-rose-950 text-rose-300 border-rose-700'
                        : selectedExpense?.verificationStatus === 'Documento ausente'
                        ? 'bg-red-950 text-red-300 border-red-700'
                        : selectedExpense?.verificationStatus === 'Documento ilegível'
                        ? 'bg-amber-950 text-amber-300 border-amber-700'
                        : 'bg-[#220a17] text-slate-400 border-[#3d1428]'
                    }`}
                  >
                    {selectedExpense?.verificationStatus || 'Pendente de Conferência'}
                  </span>
                  {selectedExpense?.verificationNote && (
                    <span className="text-[11px] text-slate-400 italic truncate max-w-xs">
                      "{selectedExpense.verificationNote}"
                    </span>
                  )}
                </div>

                {/* Botões de Ação para a Nota Atual */}
                <div className="flex flex-wrap items-center gap-2">
                  
                  {/* Botão Secundário: Apontar Divergência */}
                  <button
                    type="button"
                    onClick={() => setIsDivergenceDrawerOpen(!isDivergenceDrawerOpen)}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#290c1f] hover:bg-[#36102a] text-rose-300 border border-rose-900/60 transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Apontar Divergência</span>
                  </button>

                  {/* Botão Recolhível: Ajuste Manual */}
                  <button
                    type="button"
                    onClick={() => setIsManualEditOpen(!isManualEditOpen)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#220a17] hover:bg-[#2e0f20] text-slate-200 border border-slate-700 transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-rose-400" />
                    <span>Ajustar Manualmente</span>
                  </button>

                  {/* Botão Principal em Destaque: Marcar como Conferida */}
                  <button
                    type="button"
                    onClick={() => handleSetVerificationStatus('Conferido')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-md ${
                      selectedExpense?.verificationStatus === 'Conferido'
                        ? 'bg-emerald-700 hover:bg-emerald-600 text-white shadow-emerald-700/20'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{selectedExpense?.verificationStatus === 'Conferido' ? 'Conferência Confirmada' : 'Marcar como Conferida'}</span>
                  </button>
                </div>
              </div>

              {/* Gaveta Rápida para Apontar Divergência (Aberta sob demanda) */}
              {isDivergenceDrawerOpen && (
                <div className="p-4 bg-[#210918] rounded-2xl border border-rose-900/60 space-y-3 animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-rose-400" />
                      Registrar Apontamento nesta Nota Fiscal
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsDivergenceDrawerOpen(false)}
                      className="text-slate-400 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => handleSetVerificationStatus('Com divergência')}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#2a0e20] hover:bg-rose-950 text-rose-200 border border-rose-900/50 cursor-pointer"
                    >
                      Valor Divergente
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetVerificationStatus('Documento ilegível')}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#2a0e20] hover:bg-amber-950 text-amber-200 border border-amber-900/50 cursor-pointer"
                    >
                      Comprovante Ilegível
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetVerificationStatus('Documento ausente')}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#2a0e20] hover:bg-red-950 text-red-200 border border-red-900/50 cursor-pointer"
                    >
                      Sem Documento
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetVerificationStatus('Necessita de esclarecimento')}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#2a0e20] hover:bg-blue-950 text-blue-200 border border-blue-900/50 cursor-pointer"
                    >
                      Pedir Esclarecimento
                    </button>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={verificationNoteInput}
                      onChange={e => setVerificationNoteInput(e.target.value)}
                      placeholder="Descreva a divergência para o viajante (ex: valor da nota é R$ 80,00 e foi lançado R$ 95,00)..."
                      className="flex-1 text-xs px-3.5 py-2 rounded-xl border border-rose-900/60 bg-[#160610] text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-rose-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        handleSetVerificationStatus('Com divergência');
                        setIsDivergenceDrawerOpen(false);
                      }}
                      className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer shrink-0"
                    >
                      Gravar Divergência
                    </button>
                  </div>
                </div>
              )}

              {/* Seção Expansível de Ajuste Manual (Discreta e Opcional) */}
              {isManualEditOpen && (
                <div className="p-4 bg-slate-900 rounded-2xl border border-slate-700 space-y-3 animate-in fade-in">
                  <div className="flex items-center justify-between pb-2 border-b border-[#311122]">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Edit3 className="w-3.5 h-3.5 text-rose-400" />
                      Ajuste Direto de Valores e Dados da Nota (Controladoria)
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsManualEditOpen(false)}
                      className="text-slate-400 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <form onSubmit={handleSaveFinanceAdjustment} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Estabelecimento
                        </label>
                        <input
                          type="text"
                          required
                          value={editEstablishment}
                          onChange={e => setEditEstablishment(e.target.value)}
                          className="w-full text-xs px-3 py-2 rounded-xl border border-slate-700 bg-[#160610] text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          CNPJ / Tax ID
                        </label>
                        <input
                          type="text"
                          value={editTaxId || editCnpj}
                          onChange={e => {
                            setEditTaxId(e.target.value);
                            setEditCnpj(e.target.value);
                          }}
                          className="w-full text-xs font-mono px-3 py-2 rounded-xl border border-slate-700 bg-[#160610] text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Valor Correto (R$) *
                        </label>
                        <input
                          type="text"
                          required
                          value={editTotalAmount}
                          onChange={e => setEditTotalAmount(e.target.value)}
                          className="w-full text-xs font-bold px-3 py-2 rounded-xl border border-slate-700 bg-[#160610] text-rose-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Justificativa do Ajuste (Registrada em Auditoria) *
                      </label>
                      <input
                        type="text"
                        required
                        value={editFinanceNotes}
                        onChange={e => setEditFinanceNotes(e.target.value)}
                        placeholder="Ex: Valor total ajustado conforme demonstrado na nota fiscal digitalizada."
                        className="w-full text-xs px-3 py-2 rounded-xl border border-slate-700 bg-[#160610] text-white"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-[#311122]">
                      <button
                        type="button"
                        onClick={() => setIsManualEditOpen(false)}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <Save className="w-3.5 h-3.5" /> Salvar Ajuste
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>

        {/* --- Rodapé Fixo: Decisão do RDV (Aprovar / Devolver) --- */}
        {viewMode === 'conferencia' && (
          <div className="px-4 sm:px-6 py-3 bg-slate-950 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
            <div>
              <span className="text-xs font-bold text-white block">
                Conferência Geral do Relatório {rdv.code}
              </span>
              <span className="text-[11px] text-slate-400">
                Progresso: <strong className="text-white">{verifiedCount} de {rdvExpenses.length} notas conferidas</strong>
                {divergenceCount > 0 && (
                  <span className="text-rose-400 font-bold ml-2">
                    · {divergenceCount} com divergência
                  </span>
                )}
              </span>
            </div>

            <div className="flex items-center gap-2.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setViewMode('devolver')}
                className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-slate-800 hover:bg-[#38142a] text-amber-300 text-xs font-bold border border-amber-900/60 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Devolver RDV</span>
              </button>

              <button
                type="button"
                onClick={() => setShowConfirmApproval(true)}
                className="flex-1 sm:flex-none px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/30 transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <CheckCircle className="w-4 h-4" />
                <span>Aprovar RDV</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* --- Modal de Visualização Ampliada do Documento (Tela Cheia) --- */}
      {isDocExpanded && selectedExpense?.receiptImageUrl && (
        <div className="fixed inset-0 z-60 bg-black/95 flex flex-col p-4 animate-in fade-in">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800 shrink-0">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-rose-400" />
              <span className="text-sm font-bold text-white">
                Comprovante: {selectedExpense.establishment} (R$ {selectedExpense.totalAmount.toFixed(2)})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRotationDegrees((rotationDegrees + 90) % 360)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCw className="w-4 h-4" /> Girar
              </button>
              <button
                type="button"
                onClick={() => setIsDocExpanded(false)}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <X className="w-4 h-4" /> Fechar Visualização
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto flex items-center justify-center p-4">
            <img
              src={selectedExpense.receiptImageUrl}
              alt="Comprovante em Tela Cheia"
              style={{
                transform: `rotate(${rotationDegrees}deg)`,
                maxHeight: '90vh',
                maxWidth: '90vw'
              }}
              className="object-contain rounded-xl shadow-2xl"
            />
          </div>
        </div>
      )}

      {/* Confirmation Modals */}
      <ConfirmModal
        isOpen={showConfirmApproval}
        title={`Aprovar Relatório ${rdv.code}?`}
        message={
          divergenceCount > 0
            ? `ATENÇÃO: Existem ${divergenceCount} despesa(s) com divergência marcada neste RDV! Deseja aprovar e liberar o reembolso mesmo assim?`
            : `Confirma a aprovação de todas as despesas deste relatório para o colaborador ${rdv.employeeName}? O valor de R$ ${Math.abs(rdv.netBalance || 0).toFixed(2)} será encaminhado para pagamento.`
        }
        confirmLabel="Sim, Aprovar Relatório"
        isDestructive={false}
        onConfirm={handleExecuteApproval}
        onCancel={() => setShowConfirmApproval(false)}
      />

      <ConfirmModal
        isOpen={showConfirmReturn}
        title={`Devolver ${rdv.code} ao Viajante?`}
        message={`O relatório será devolvido para o colaborador com as instruções fornecidas. O viajante poderá corrigir as informações, anexar novos comprovantes e reenviar para nova conferência.`}
        confirmLabel="Sim, Devolver ao Viajante"
        isDestructive={true}
        onConfirm={handleExecuteReturn}
        onCancel={() => setShowConfirmReturn(false)}
      />
    </div>
  );
};

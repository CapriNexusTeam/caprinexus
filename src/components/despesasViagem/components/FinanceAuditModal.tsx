import React, { useState, useEffect, useMemo } from 'react';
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
  CheckSquare,
  XCircle,
  HelpCircle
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
import { StorageService, calculateRDVFinancials } from '../services/storage';
import { CurrencyService, SUPPORTED_CURRENCIES } from '../services/currencyService';
import { getExpenseDisplayValues, formatCurrencyAmount } from '../services/expenseFormatter';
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
  const [loadedFullImage, setLoadedFullImage] = useState<string | null>(null);

  useEffect(() => {
    if (selectedExpense) {
      setLoadedFullImage(selectedExpense.receiptImageUrl || selectedExpense.receiptThumbnail || null);
      StorageService.getExpenseFullDocument(selectedExpense).then(full => {
        if (full) setLoadedFullImage(full);
      }).catch(() => { });
    } else {
      setLoadedFullImage(null);
    }
  }, [selectedExpense?.id]);

  // Accordion e Drawer states
  const [isDetailsExpanded, setIsDetailsExpanded] = useState<boolean>(false);
  const [isManualEditOpen, setIsManualEditOpen] = useState<boolean>(false);
  const [isDivergenceDrawerOpen, setIsDivergenceDrawerOpen] = useState<boolean>(false);

  // Edit fields for finance
  const [editEstablishment, setEditEstablishment] = useState<string>('');
  const [editCnpj, setEditCnpj] = useState<string>('');
  const [editTaxId, setEditTaxId] = useState<string>('');
  const [editReceiptCurrency, setEditReceiptCurrency] = useState<string>('BRL');
  const [editReceiptAmount, setEditReceiptAmount] = useState<string>('');
  const [editCurrency, setEditCurrency] = useState<string>('BRL');
  const [editOriginalAmount, setEditOriginalAmount] = useState<string>('');
  const [editExchangeRate, setEditExchangeRate] = useState<string>('1.0000');
  const [editReceiptNumber, setEditReceiptNumber] = useState<string>('');
  const [editDate, setEditDate] = useState<string>('');
  const [editTotalAmount, setEditTotalAmount] = useState<string>('');
  const [editCategory, setEditCategory] = useState<ExpenseCategory>('Alimentação');
  const [editPaymentMethod, setEditPaymentMethod] = useState<PaymentMethod>('Cartão Pessoal');
  const [editFinanceNotes, setEditFinanceNotes] = useState<string>('');
  const [verificationNoteInput, setVerificationNoteInput] = useState<string>('');

  const handleCurrencyChange = (newCur: string) => {
    setEditCurrency(newCur);
    if (newCur === 'BRL') {
      setEditExchangeRate('1.0000');
      if (editOriginalAmount) {
        setEditTotalAmount(editOriginalAmount);
      }
    } else {
      const rateInfo = CurrencyService.getExchangeRate(newCur);
      setEditExchangeRate(rateInfo.rate.toFixed(4));
      const orig = parseFloat(editOriginalAmount.replace(',', '.')) || 0;
      if (orig > 0) {
        setEditTotalAmount((orig * rateInfo.rate).toFixed(2));
      }
    }
  };

  const handleOriginalAmountChange = (val: string) => {
    setEditOriginalAmount(val);
    const orig = parseFloat(val.replace(',', '.')) || 0;
    const rate = parseFloat(editExchangeRate.replace(',', '.')) || 1.0;
    if (editCurrency === 'BRL') {
      setEditTotalAmount(val);
    } else if (orig > 0) {
      setEditTotalAmount((orig * rate).toFixed(2));
    }
  };

  const handleExchangeRateChange = (val: string) => {
    setEditExchangeRate(val);
    const orig = parseFloat(editOriginalAmount.replace(',', '.')) || 0;
    const rate = parseFloat(val.replace(',', '.')) || 1.0;
    if (editCurrency !== 'BRL' && orig > 0) {
      setEditTotalAmount((orig * rate).toFixed(2));
    }
  };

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

  // Confirmation modals
  const [showConfirmApproval, setShowConfirmApproval] = useState<boolean>(false);
  const [showConfirmReturn, setShowConfirmReturn] = useState<boolean>(false);

  // Checklist Obrigatório de Conferência Financeira
  const [checkLegivel, setCheckLegivel] = useState<boolean>(false);
  const [checkPolitica, setCheckPolitica] = useState<boolean>(false);
  const [checkPagamento, setCheckPagamento] = useState<boolean>(false);

  useEffect(() => {
    setCheckLegivel(false);
    setCheckPolitica(false);
    setCheckPagamento(false);
  }, [rdv.id]);

  const isChecklistComplete = checkLegivel && checkPolitica && checkPagamento;

  // Sync form when selected expense changes
  useEffect(() => {
    if (selectedExpense) {
      setEditEstablishment(selectedExpense.establishment);
      setEditCnpj(selectedExpense.cnpj || '');
      setEditTaxId(selectedExpense.taxId || selectedExpense.cnpj || '');
      setEditCurrency(selectedExpense.currency || 'BRL');
      const opCur = selectedExpense.currency || 'BRL';
      const recCur = selectedExpense.receiptCurrency || opCur;
      setEditReceiptCurrency(recCur);
      const recAmt = selectedExpense.receiptAmount || selectedExpense.originalAmount || selectedExpense.totalAmount;
      setEditReceiptAmount(recCur === 'JPY' ? Math.round(recAmt).toString() : recAmt.toFixed(2));
      setEditCurrency(opCur);
      const opAmt = selectedExpense.originalAmount || selectedExpense.totalAmount;
      setEditOriginalAmount(opCur === 'JPY' ? Math.round(opAmt).toString() : opAmt.toFixed(2));
      setEditExchangeRate((selectedExpense.exchangeRate || 1).toFixed(4));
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

    const parsedRate = parseFloat(editExchangeRate.replace(',', '.')) || 1.0;
    const parsedOriginal = parseFloat(editOriginalAmount.replace(',', '.')) || parseFloat(editTotalAmount.replace(',', '.')) || 0;
    const isForeign = editCurrency !== 'BRL';
    const computedBrl = isForeign ? Number((parsedOriginal * parsedRate).toFixed(2)) : parsedOriginal;
    const numAmount = parseFloat(editTotalAmount.replace(',', '.')) || computedBrl;

    if (numAmount <= 0 && parsedOriginal <= 0) {
      toast({
        type: 'warning',
        title: 'Valor inválido',
        description: 'O valor da despesa deve ser maior que zero.'
      });
      return;
    }

    const previousAmount = selectedExpense.totalAmount;
    const parsedReceiptAmt = editReceiptAmount ? parseFloat(editReceiptAmount.replace(',', '.')) : parsedOriginal;

    const updatedExp: Expense = {
      ...selectedExpense,
      establishment: editEstablishment.trim(),
      cnpj: editCnpj.trim() || undefined,
      taxId: editTaxId.trim() || editCnpj.trim() || undefined,
      receiptCurrency: editReceiptCurrency,
      receiptAmount: parsedReceiptAmt,
      currency: editCurrency,
      currencySymbol: CurrencyService.getCurrencyMeta(editCurrency).symbol,
      originalAmount: parsedOriginal,
      exchangeRate: isForeign ? parsedRate : 1.0,
      convertedAmountBrl: numAmount,
      isForeignCurrency: isForeign,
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

  // Resumo Financeiro Oficial da Controladoria
  const [isFinancialSummaryExpanded, setIsFinancialSummaryExpanded] = useState<boolean>(false);
  const computedAuditFinancials = useMemo(() => {
    return calculateRDVFinancials(rdv, rdvExpenses, []);
  }, [rdv, rdvExpenses]);
  const auditFb = computedAuditFinancials.financialBreakdown;

  // 3. Finance executes final approval (CONFERIDO — FINALIZAR)
  const handleExecuteApproval = () => {
    const unverifiedExpenses = rdvExpenses.filter(e => e.verificationStatus !== 'Conferido');
    if (unverifiedExpenses.length > 0) {
      toast({
        type: 'warning',
        title: 'Conferência Incompleta',
        description: `Existem ${unverifiedExpenses.length} despesa(s) ainda não conferidas neste RDV. Todas as notas devem ser conferidas antes da finalização.`
      });
    }

    const historyItem: AuditHistoryItem = {
      id: `hist-${Date.now()}`,
      date: new Date().toISOString(),
      user: activeUser.name,
      role: activeUser.role,
      action: 'CONFERIDO — FINALIZADO',
      previousStatus: rdv.status,
      newStatus: 'Finalizado',
      comment: 'Todas as notas fiscais e comprovantes conferidos e validados pela controladoria. Prestação de contas encerrada e liberada para reembolso.'
    };

    const updated: RDVReport = {
      ...rdv,
      status: 'Finalizado',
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
      title: 'RDV Conferido e Finalizado!',
      description: `${rdv.code} finalizado com sucesso e liberado para liquidação financeira.`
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
    e.verificationStatus === 'Necessita de esclarecimento' ||
    e.isFlaggedForCorrection
  ).length;

  // Totais financeiros da conferência em linguagem direta
  const totalAprovado = useMemo(() => {
    return rdvExpenses
      .filter(e => e.verificationStatus === 'Conferido')
      .reduce((acc, e) => acc + (e.totalAmount || 0), 0);
  }, [rdvExpenses]);

  const totalReprovado = useMemo(() => {
    return rdvExpenses
      .filter(e =>
        e.verificationStatus === 'Com divergência' ||
        e.verificationStatus === 'Documento ausente' ||
        e.verificationStatus === 'Documento ilegível' ||
        e.verificationStatus === 'Necessita de esclarecimento' ||
        e.isFlaggedForCorrection
      )
      .reduce((acc, e) => acc + (e.totalAmount || 0), 0);
  }, [rdvExpenses]);

  // Comparison metrics for selected expense
  const hasDocument = Boolean(selectedExpense?.receiptImageUrl);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 backdrop-blur-xs overflow-hidden animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-6xl max-h-[96vh] flex flex-col shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100">

        {/* --- Top Header: Padrão CapriNexus com Identidade Visual Homologada --- */}
        <div className="px-4 sm:px-6 py-3.5 bg-slate-50 dark:bg-slate-850/90 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/80 border border-rose-200 dark:border-rose-900/60 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0 shadow-2xs">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="truncate">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                  Conferir e Auditar
                </h2>
                <span className="font-mono text-xs font-black text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-800 shrink-0">
                  {rdv.code}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {rdv.title} · Viajante: <strong className="text-slate-800 dark:text-slate-200">{rdv.employeeName}</strong> · {rdv.destination} ({rdv.departureDate} a {rdv.returnDate})
              </p>
            </div>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <div className="flex items-center p-1 bg-slate-200/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => setViewMode('conferencia')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${viewMode === 'conferencia'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
              >
                Conferência
              </button>
              <button
                type="button"
                onClick={() => setViewMode('historico')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${viewMode === 'historico'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
              >
                <History className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span className="hidden sm:inline">Histórico</span> ({rdv.history.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('devolver')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${viewMode === 'devolver'
                    ? 'bg-amber-500 text-slate-950 shadow-2xs font-bold'
                    : 'text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-200'
                  }`}
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Devolver</span>
              </button>
            </div>

            <button
              onClick={onClose}
              title="Fechar Janela"
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* --- Sub-header: Resumo Financeiro da Controladoria e Resumo da Viagem (Seção 3.2) --- */}
        <div className="bg-slate-50/90 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="px-4 sm:px-6 py-2.5 text-xs flex flex-wrap items-center justify-between gap-3 text-slate-600 dark:text-slate-300">
            <div className="flex flex-wrap items-center gap-2.5 text-[11px]">
              <span>Total Despesas: <strong className="text-slate-900 dark:text-white font-mono">R$ {(auditFb?.totalExpenses || 0).toFixed(2)}</strong></span>
              <span>·</span>
              <span>Recurso Próprio (Reembolsável): <strong className="text-emerald-700 dark:text-emerald-300 font-mono">R$ {(auditFb?.totalRecursoProprio || 0).toFixed(2)}</strong></span>
              <span>·</span>
              <span>Adiantamento: <strong className="text-slate-800 dark:text-slate-200 font-mono">R$ {(auditFb?.advanceAmount || 0).toFixed(2)}</strong></span>
              <span>·</span>
              <span className={(auditFb?.finalBalance || 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-amber-600 dark:text-amber-400 font-bold'}>
                {(auditFb?.finalBalance || 0) >= 0 ? 'A Reembolsar: ' : 'A Devolver: '}
                <strong className="font-mono">R$ {Math.abs(auditFb?.finalBalance || 0).toFixed(2)}</strong>
              </span>
            </div>

            <button
              type="button"
              onClick={() => setIsFinancialSummaryExpanded(!isFinancialSummaryExpanded)}
              className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>{isFinancialSummaryExpanded ? 'Recolher Resumo Formal' : 'Exibir Resumo Formal da Viagem e Cartões'}</span>
              {isFinancialSummaryExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Painel Formal Expandido de Auditoria (Detalhamento por Cartão e Viagem) */}
          {isFinancialSummaryExpanded && (
            <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs animate-in fade-in">
              {/* Resumo Financeiro Segregado por Cartão */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-850/80 border border-slate-200 dark:border-slate-800 space-y-2">
                <span className="font-bold text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-rose-500" />
                  Resumo Financeiro da Auditoria
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 font-mono text-[11px]">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Total Geral</span>
                    <strong className="text-slate-900 dark:text-white">R$ {(auditFb?.totalExpenses || 0).toFixed(2)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">VISA 5945</span>
                    <strong className="text-slate-800 dark:text-slate-200">R$ {(auditFb?.totalVisa5945 || 0).toFixed(2)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">AMEX 69</span>
                    <strong className="text-slate-800 dark:text-slate-200">R$ {(auditFb?.totalAmex69 || 0).toFixed(2)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">VISA 5947</span>
                    <strong className="text-slate-800 dark:text-slate-200">R$ {(auditFb?.totalVisa5947 || 0).toFixed(2)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Faturado CNPJ</span>
                    <strong className="text-slate-800 dark:text-slate-200">R$ {(auditFb?.totalFaturadoCnpj || 0).toFixed(2)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Recurso Próprio</span>
                    <strong className="text-emerald-600 dark:text-emerald-400">R$ {(auditFb?.totalRecursoProprio || 0).toFixed(2)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Total Reembolsável</span>
                    <strong className="text-emerald-700 dark:text-emerald-300">R$ {(auditFb?.totalReimbursable || 0).toFixed(2)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Adiantamento</span>
                    <strong className="text-slate-800 dark:text-slate-200">R$ {(auditFb?.advanceAmount || 0).toFixed(2)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Saldo Final</span>
                    <strong className={(auditFb?.finalBalance || 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-amber-600 dark:text-amber-400 font-bold'}>
                      R$ {Math.abs(auditFb?.finalBalance || 0).toFixed(2)}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Resumo Oficial da Viagem */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-850/80 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                <span className="font-bold text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-rose-500" />
                  Resumo Oficial da Viagem
                </span>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Colaborador</span>
                    <strong className="text-slate-800 dark:text-slate-200">{rdv.employeeName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Motivo</span>
                    <strong className="text-slate-800 dark:text-slate-200 truncate block">{rdv.purpose || rdv.title}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Período</span>
                    <span className="text-slate-700 dark:text-slate-300 font-mono">{rdv.departureDate} a {rdv.returnDate}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Destino / Roteiro</span>
                    <span className="text-slate-700 dark:text-slate-300 truncate block">{rdv.route || rdv.destination}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Centro de Custo</span>
                    <span className="text-slate-700 dark:text-slate-300">{rdv.costCenter || 'Operações'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Gestor Aprovador</span>
                    <span className="text-slate-700 dark:text-slate-300">{rdv.managerApprover || rdv.approvedBy || 'Controladoria'}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* --- Expense Selector Ribbon com Atalhos Anterior / Próxima --- */}
        {viewMode === 'conferencia' && (
          <div className="px-4 sm:px-6 py-2.5 bg-slate-100/60 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 overflow-x-auto py-0.5 max-w-4xl">
              {participants.length > 1 && (
                <div className="flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1 text-xs shrink-0 shadow-2xs">
                  <Users className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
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
                    className="bg-transparent text-slate-800 dark:text-slate-200 text-xs font-semibold focus:outline-none cursor-pointer pr-1"
                  >
                    <option value="all" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">Todos os Participantes ({rdvExpenses.length})</option>
                    {participants.map(p => {
                      const count = rdvExpenses.filter(e =>
                        e.userEmail ? e.userEmail.toLowerCase() === p.email.toLowerCase() : (p.isCreator || p.email.toLowerCase() === rdv.employeeEmail.toLowerCase())
                      ).length;
                      return (
                        <option key={p.email} value={p.email} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                          {p.name} ({count})
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 shrink-0 mr-1">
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
                    className={`px-3 py-1 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 border ${active
                        ? 'bg-rose-600 text-white border-rose-600 shadow-xs font-bold'
                        : hasProblem
                          ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                          : isVerified
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                            : 'bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                  >
                    <span>#{idx + 1} {exp.establishment.slice(0, 14)}</span>
                    {participants.length > 1 && (
                      <span className={`text-[10px] px-1 rounded ${active ? 'bg-black/20 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>
                        {exp.userName ? exp.userName.split(' ')[0] : 'Viajante'}
                      </span>
                    )}
                    <span className="text-[11px] font-mono opacity-90">
                      {getExpenseDisplayValues(exp).primary}
                    </span>
                    {isVerified && <CheckCircle2 className={`w-3 h-3 ${active ? 'text-white' : 'text-emerald-600 dark:text-emerald-400'}`} />}
                    {hasProblem && <AlertTriangle className={`w-3 h-3 ${active ? 'text-white' : 'text-rose-600 dark:text-rose-400'}`} />}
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
                className="p-1 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 px-1">
                {currentIndex + 1} de {currentList.length}
              </span>
              <button
                type="button"
                onClick={handleNextExpense}
                disabled={!hasNext}
                title="Próxima Despesa"
                className="p-1 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* --- Main Body Area --- */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50 dark:bg-slate-950/80">
          {viewMode === 'historico' ? (
            /* Mode 1: Histórico Completo e Rastreabilidade */
            <div className="max-w-3xl mx-auto space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <History className="w-5 h-5 text-rose-500" />
                    Trilha de Auditoria e Histórico de Alterações
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Registro cronológico imutável de todas as ações de envio, conferência, ajustes e aprovação.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewMode('conferencia')}
                  className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors"
                >
                  Voltar à Conferência
                </button>
              </div>

              <div className="relative border-l-2 border-slate-200 dark:border-slate-800 ml-4 space-y-6 pt-2 pb-6">
                {rdv.history.map((item, idx) => (
                  <div key={item.id || idx} className="relative pl-6">
                    <div className="absolute -left-[9px] top-0.5 w-4 h-4 rounded-full bg-rose-100 dark:bg-rose-950/60 border-2 border-rose-600 flex items-center justify-center" />
                    <div className="bg-white dark:bg-slate-900 rounded-xl p-3.5 border border-slate-200 dark:border-slate-800 shadow-xs text-xs space-y-1">
                      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                        <span className="font-bold text-slate-900 dark:text-white">{item.action}</span>
                        <span className="text-[11px] font-mono">{new Date(item.date).toLocaleString('pt-BR')}</span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300">{item.comment}</p>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1.5 border-t border-slate-100 dark:border-slate-800">
                        Responsável: <strong className="text-slate-800 dark:text-slate-200">{item.user}</strong> ({item.role})
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : viewMode === 'devolver' ? (
            /* Mode 2: Formulário de Devolução para Correção */
            <div className="max-w-2xl mx-auto space-y-4 animate-in fade-in py-2">
              <div className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/60 rounded-2xl p-5 sm:p-6 space-y-4 shadow-lg">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/80 border border-amber-200 dark:border-amber-700 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Undo2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      Devolver Relatório ao Viajante para Correções
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      O colaborador <strong>{rdv.employeeName}</strong> receberá esta notificação diretamente em seu painel e poderá reenviar após os ajustes.
                    </p>
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Despesa / Comprovante com Problema (Opcional)
                    </label>
                    <select
                      value={returnTargetExpenseId}
                      onChange={e => setReturnTargetExpenseId(e.target.value)}
                      className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      <option value="">Todo o Relatório de Viagem</option>
                      {rdvExpenses.map((exp, idx) => (
                        <option key={exp.id} value={exp.id}>
                          #{idx + 1} - {exp.establishment} ({getExpenseDisplayValues(exp).primary}) — {exp.userName || exp.userEmail || rdv.employeeName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Motivo Principal da Devolução *
                    </label>
                    <select
                      value={returnReason}
                      onChange={e => setReturnReason(e.target.value)}
                      className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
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
                      <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1 font-semibold">
                        * Ao selecionar "Outro motivo", a justificativa textual nas instruções abaixo é obrigatória.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Instruções Claras para o Viajante *
                    </label>
                    <textarea
                      rows={4}
                      value={returnInstructions}
                      onChange={e => setReturnInstructions(e.target.value)}
                      placeholder="Ex: Por favor, anexe uma foto mais nítida da nota fiscal do Hotel Ibis, pois o CNPJ e o valor total ficaram cortados na foto atual."
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setViewMode('conferencia')}
                    className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowConfirmReturn(true)}
                    className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold shadow-xs cursor-pointer inline-flex items-center gap-1.5 transition-all"
                  >
                    <Undo2 className="w-4 h-4" />
                    Confirmar e Devolver ao Viajante
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Mode 3: CONFERÊNCIA LADO A LADO MODERNA (2 Colunas Alinhadas) */
            <div className="space-y-4">
              {/* Mobile Tab Switcher */}
              <div className="lg:hidden flex items-center p-1 bg-slate-200 dark:bg-slate-800/80 rounded-xl border border-slate-300 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setMobileConferenceTab('lancamento')}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${mobileConferenceTab === 'lancamento'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                >
                  1. Dados da Despesa
                </button>
                <button
                  type="button"
                  onClick={() => setMobileConferenceTab('documento')}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${mobileConferenceTab === 'documento'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                >
                  2. Comprovante e IA
                </button>
              </div>

              {/* Grid Principal de 2 Colunas: Dados da Despesa vs. Comprovante e Leitura da IA */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">

                {/* --- COLUNA ESQUERDA: Dados da Despesa --- */}
                <div
                  className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4 ${
                    mobileConferenceTab === 'documento' ? 'hidden lg:block' : 'block'
                  }`}
                >
                  {/* Cabeçalho da Coluna */}
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-rose-500" />
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                        Dados da Despesa
                      </h3>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      Item #{currentIndex + 1} de {currentList.length}
                    </span>
                  </div>

                  {/* Alertas Automáticos de Divergência e Auditoria (se houver) */}
                  {isOutOfTripPeriod && (
                    <div className="p-2.5 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/80 rounded-xl flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <strong className="block font-bold">Data fora do período da viagem</strong>
                        <span className="text-[11px]">Informada: {selectedExpense?.date} (Viagem: {rdv.departureDate} a {rdv.returnDate})</span>
                      </div>
                    </div>
                  )}

                  {possibleDuplicateExpense && (
                    <div className="p-2.5 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/80 rounded-xl flex items-start gap-2 text-xs text-rose-900 dark:text-rose-200">
                      <AlertOctagon className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      <div>
                        <strong className="block font-bold">Possível lançamento duplicado</strong>
                        <span className="text-[11px]">Mesmo valor (R$ {possibleDuplicateExpense.totalAmount.toFixed(2)}) e data em {possibleDuplicateExpense.establishment}.</span>
                      </div>
                    </div>
                  )}

                  {/* =========================================================================
                      PASSO 2: CONFIRA VALORES E MOEDA
                     ========================================================================= */}
                  <div className="p-4 bg-slate-50/80 dark:bg-slate-850/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-rose-600 text-white flex items-center justify-center font-black text-xs shadow-2xs">
                          2
                        </span>
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                            Passo 2: Confira Valores e Moeda
                          </h4>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">
                            Verifique se o valor e a moeda conferem com o comprovante
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsManualEditOpen(!isManualEditOpen)}
                        className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:underline flex items-center gap-1.5 cursor-pointer py-1 px-2.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{isManualEditOpen ? 'Fechar Ajuste' : 'Ajustar Valores Manualmente'}</span>
                      </button>
                    </div>

                    {/* Destaque Principal do Valor Declarado */}
                    {(() => {
                      const display = getExpenseDisplayValues(selectedExpense || {});
                      return (
                        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400">
                                Moeda e Valor Declarado na Nota
                              </span>
                              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 font-mono">
                                {selectedExpense?.currency || 'BRL'}
                              </span>
                            </div>
                            <div className="flex items-baseline gap-2">
                              <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">
                                {display.primary}
                              </span>
                              {display.secondary && (
                                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 font-mono">
                                  ({display.secondary})
                                </span>
                              )}
                            </div>
                            {selectedExpense?.currency && selectedExpense.currency !== 'BRL' && (
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono block mt-1">
                                Câmbio Aplicado: R$ {(selectedExpense?.exchangeRate || 1).toFixed(4)}
                              </span>
                            )}
                          </div>

                          {/* Helper Texts Educativos do Passo 2 */}
                          <div className="sm:max-w-[300px] text-[11px] space-y-1.5 bg-slate-50 dark:bg-slate-850/80 p-2.5 rounded-lg border border-slate-200/60 dark:border-slate-800/60">
                            <p className="text-slate-600 dark:text-slate-300 flex items-start gap-1.5">
                              <HelpCircle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                              <span><strong>Moeda e Valor na Nota:</strong> Digite exatamente o valor e a moeda que estão escritos no papel da nota.</span>
                            </p>
                            <p className="text-slate-600 dark:text-slate-300 flex items-start gap-1.5 pt-1 border-t border-slate-200/50 dark:border-slate-800/50">
                              <HelpCircle className="w-3.5 h-3.5 text-sky-500 shrink-0 mt-0.5" />
                              <span><strong>Taxa de Câmbio:</strong> Se a nota for em Reais (BRL), deixe 1,00. Se for moeda estrangeira, confira a cotação aplicada.</span>
                            </p>
                            <p className="text-slate-600 dark:text-slate-300 flex items-start gap-1.5 pt-1 border-t border-slate-200/50 dark:border-slate-800/50">
                              <HelpCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                              <span><strong>Total BRL (R$):</strong> Este é o valor final em Reais que será considerado no reembolso/prestação.</span>
                            </p>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* =========================================================================
                      PASSO 3: CONFIRA COMO FOI PAGO E A CATEGORIA
                     ========================================================================= */}
                  <div className="p-4 bg-slate-50/80 dark:bg-slate-850/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                      <span className="w-6 h-6 rounded-lg bg-rose-600 text-white flex items-center justify-center font-black text-xs shadow-2xs">
                        3
                      </span>
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                          Passo 3: Confira como foi pago e a Categoria
                        </h4>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400">
                          Identifique se o item é reembolsável e se o gasto bate com a categoria
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Forma de Pagamento + Explicação do Impacto */}
                      <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                        <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 flex items-center gap-1">
                          <CreditCard className="w-3 h-3 text-slate-400" /> Forma de Pagamento
                        </span>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {selectedExpense?.paymentMethod || 'Recurso Próprio'}
                        </p>
                        {/* Explicação simples do impacto */}
                        <div className={`p-2 rounded-lg text-[11px] leading-snug font-medium border ${
                          (selectedExpense?.paymentMethod === 'Recurso Próprio' || selectedExpense?.paymentMethod === 'Cartão Pessoal' || selectedExpense?.paymentMethod === 'PIX' || selectedExpense?.paymentMethod === 'Dinheiro')
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}>
                          {(selectedExpense?.paymentMethod === 'Recurso Próprio' || selectedExpense?.paymentMethod === 'Cartão Pessoal' || selectedExpense?.paymentMethod === 'PIX' || selectedExpense?.paymentMethod === 'Dinheiro')
                            ? '✓ Cartão Pessoal = gera reembolso ao funcionário.'
                            : 'ℹ Cartão Corporativo / Adiantamento = apenas prestação de contas, não gera reembolso.'}
                        </div>
                      </div>

                      {/* Categoria e Nº Documento */}
                      <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 flex items-center gap-1">
                            <DollarSign className="w-3 h-3 text-slate-400" /> Categoria
                          </span>
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {selectedExpense?.category || 'Geral'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800">
                          <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 flex items-center gap-1">
                            <FileText className="w-3 h-3 text-slate-400" /> Nº Documento / NF
                          </span>
                          <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200">
                            {selectedExpense?.receiptNumber || 'Não informado'}
                          </span>
                        </div>

                        <p className="text-[10.5px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800 leading-tight">
                          Confirme se o gasto bate com a categoria (ex: Alimentação, Combustível) e se o número da nota está preenchido.
                        </p>
                      </div>
                    </div>

                    {/* Detalhes complementares: Estabelecimento, Data, CNPJ e Participante */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
                      <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800/70">
                        <span className="text-[10px] text-slate-400 block">Estabelecimento</span>
                        <strong className="text-slate-800 dark:text-slate-200 truncate block" title={selectedExpense?.establishment}>
                          {selectedExpense?.establishment || 'Não informado'}
                        </strong>
                      </div>
                      <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800/70">
                        <span className="text-[10px] text-slate-400 block">Data da Nota</span>
                        <strong className="text-slate-800 dark:text-slate-200 block">
                          {selectedExpense?.date || 'Não informada'}
                        </strong>
                      </div>
                      <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800/70">
                        <span className="text-[10px] text-slate-400 block">CNPJ / Tax ID</span>
                        <span className="font-mono text-slate-700 dark:text-slate-300 block truncate">
                          {selectedExpense?.cnpj || 'Sem CNPJ'}
                        </span>
                      </div>
                      <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800/70">
                        <span className="text-[10px] text-slate-400 block">Participante</span>
                        <span className="text-slate-700 dark:text-slate-300 block truncate" title={selectedExpense?.userName || selectedExpense?.userEmail || rdv.employeeName}>
                          {selectedExpense?.userName || selectedExpense?.userEmail || rdv.employeeName}
                        </span>
                      </div>
                    </div>

                    {/* Justificativa / Observações do Viajante (se houver) */}
                    {(selectedExpense?.notes || selectedExpense?.items?.[0]?.description) && (
                      <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                        <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 flex items-center gap-1 mb-1">
                          <MessageSquare className="w-3 h-3 text-slate-400" /> Observações do Viajante
                        </span>
                        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                          {selectedExpense?.notes || selectedExpense?.items?.[0]?.description}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* =========================================================================
                      PASSO 4: DECISÃO SOBRE ESTE COMPROVANTE (APROVAR OU REPROVAR ITEM)
                     ========================================================================= */}
                  <div className="p-4 bg-slate-50/80 dark:bg-slate-850/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-rose-600 text-white flex items-center justify-center font-black text-xs shadow-2xs">
                          4
                        </span>
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                            Passo 4: Decisão sobre este Comprovante
                          </h4>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">
                            Aprove o comprovante ou solicite ajuste ao viajante
                          </span>
                        </div>
                      </div>

                      {/* Status Atual da Nota */}
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border ${
                          selectedExpense?.verificationStatus === 'Conferido'
                            ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-700'
                            : selectedExpense?.verificationStatus === 'Com divergência'
                            ? 'bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-700'
                            : selectedExpense?.verificationStatus === 'Documento ausente'
                            ? 'bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 border-red-200 dark:border-red-700'
                            : selectedExpense?.verificationStatus === 'Documento ilegível'
                            ? 'bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-700'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {selectedExpense?.verificationStatus === 'Conferido' && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        )}
                        {selectedExpense?.verificationStatus === 'Com divergência' && (
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                        )}
                        {selectedExpense?.verificationStatus === 'Documento ilegível' && (
                          <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        )}
                        {selectedExpense?.verificationStatus === 'Documento ausente' && (
                          <EyeOff className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                        )}
                        {!selectedExpense?.verificationStatus && (
                          <Clock className="w-3.5 h-3.5 text-slate-500" />
                        )}
                        <span>{selectedExpense?.verificationStatus || 'Pendente'}</span>
                      </span>
                    </div>

                    {/* Botões Grandes, Claros e Autoexplicativos */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {/* Botão Verde: Aprovar Item */}
                      <button
                        type="button"
                        onClick={() => handleSetVerificationStatus('Conferido')}
                        className={`w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer ${
                          selectedExpense?.verificationStatus === 'Conferido'
                            ? 'bg-emerald-700 hover:bg-emerald-600 text-white ring-2 ring-emerald-400 ring-offset-2'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        }`}
                      >
                        <CheckCircle2 className="w-5 h-5 shrink-0" />
                        <span>✓ Tudo certo com esta nota (Aprovar item)</span>
                      </button>

                      {/* Botão Vermelho: Reprovar / Pedir Ajuste */}
                      <button
                        type="button"
                        onClick={() => setIsDivergenceDrawerOpen(true)}
                        className={`w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer ${
                          selectedExpense?.verificationStatus === 'Com divergência' || selectedExpense?.isFlaggedForCorrection
                            ? 'bg-rose-700 hover:bg-rose-600 text-white ring-2 ring-rose-400 ring-offset-2'
                            : 'bg-rose-600 hover:bg-rose-500 text-white'
                        }`}
                      >
                        <XCircle className="w-5 h-5 shrink-0" />
                        <span>✕ Tem erro nesta nota (Reprovar / Pedir ajuste)</span>
                      </button>
                    </div>

                    {/* Campo Obrigatório Aberto Automaticamente ao Clicar no Botão Vermelho */}
                    {isDivergenceDrawerOpen && (
                      <div className="p-4 bg-rose-50 dark:bg-rose-950/40 rounded-xl border border-rose-200 dark:border-rose-900/60 space-y-3 animate-in fade-in">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-rose-900 dark:text-rose-200 flex items-center gap-1.5">
                            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                            O que está errado nesta nota? Explique para o viajante corrigir *
                          </label>
                          <button
                            type="button"
                            onClick={() => setIsDivergenceDrawerOpen(false)}
                            className="text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Botões de Seleção Rápida */}
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => setVerificationNoteInput(prev => prev ? prev : 'Valor da nota fiscal diverge do valor lançado no sistema.')}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-900/50 cursor-pointer"
                          >
                            Valor divergente
                          </button>
                          <button
                            type="button"
                            onClick={() => setVerificationNoteInput(prev => prev ? prev : 'Foto do comprovante está ilegível ou cortada. Favor enviar foto nítida.')}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-900/50 cursor-pointer"
                          >
                            Foto ilegível
                          </button>
                          <button
                            type="button"
                            onClick={() => setVerificationNoteInput(prev => prev ? prev : 'Comprovante fiscal ausente. Favor anexar a nota fiscal correspondente.')}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-900/50 cursor-pointer"
                          >
                            Sem comprovante
                          </button>
                          <button
                            type="button"
                            onClick={() => setVerificationNoteInput(prev => prev ? prev : 'Despesa não permitida pela política de viagens da empresa (ex: bebida alcoólica).')}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-900/50 cursor-pointer"
                          >
                            Item não permitido
                          </button>
                        </div>

                        <textarea
                          rows={3}
                          required
                          value={verificationNoteInput}
                          onChange={e => setVerificationNoteInput(e.target.value)}
                          placeholder="Ex: O valor total impresso na nota fiscal é de R$ 78,50, mas foi lançado R$ 98,50 no sistema. Por favor corrija o valor para podermos aprovar."
                          className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-rose-300 dark:border-rose-900/60 bg-white dark:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
                        />

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setIsDivergenceDrawerOpen(false)}
                            className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={!verificationNoteInput.trim()}
                            onClick={() => {
                              if (!verificationNoteInput.trim()) return;
                              handleSetVerificationStatus('Com divergência', verificationNoteInput.trim());
                              setIsDivergenceDrawerOpen(false);
                            }}
                            className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer transition-colors shadow-2xs"
                          >
                            Confirmar Reprovação / Apontamento
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Seção Expansível de Ajuste Manual da Controladoria */}
                  {isManualEditOpen && (
                    <div className="p-3.5 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 animate-in fade-in shadow-xs">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                        <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <Edit3 className="w-3.5 h-3.5 text-rose-500" />
                          Ajuste Direto de Valores e Dados da Nota (Controladoria)
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsManualEditOpen(false)}
                          className="text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <form onSubmit={handleSaveFinanceAdjustment} className="space-y-3">
                        {/* Linha 1: Estabelecimento, CNPJ e Data */}
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                          <div className="sm:col-span-6">
                            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                              Estabelecimento
                            </label>
                            <input
                              type="text"
                              required
                              value={editEstablishment}
                              onChange={e => setEditEstablishment(e.target.value)}
                              className="w-full h-10 text-xs px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                              CNPJ / Tax ID
                            </label>
                            <input
                              type="text"
                              value={editTaxId || editCnpj}
                              onChange={e => {
                                setEditTaxId(e.target.value);
                                setEditCnpj(e.target.value);
                              }}
                              className="w-full h-10 text-xs font-mono px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                              Data da Despesa
                            </label>
                            <input
                              type="date"
                              required
                              value={editDate}
                              onChange={e => setEditDate(e.target.value)}
                              className="w-full h-10 text-xs px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                            />
                          </div>
                        </div>

                        {/* Conversão Cambial e Valores: 2 Linhas de 3 Colunas com Espaçamento Amplo e Sem Sobreposição */}
                        <div className="p-3.5 bg-white dark:bg-slate-850/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                          <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                            <DollarSign className="w-3.5 h-3.5 text-rose-500" />
                            Conversão Cambial e Valores
                          </span>

                          {/* Linha 1: Moeda na Nota | Valor na Nota | Moeda Operação */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-start">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 leading-tight">
                                Moeda na Nota
                              </label>
                              <select
                                value={editReceiptCurrency}
                                onChange={e => setEditReceiptCurrency(e.target.value)}
                                className="w-full h-10 text-xs px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
                              >
                                {CurrencyService.getSupportedCurrencies().map(c => (
                                  <option key={c.code} value={c.code}>{c.code}</option>
                                ))}
                              </select>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-1 leading-tight">
                                Moeda escrita no papel da nota
                              </span>
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 leading-tight">
                                Valor na Nota
                              </label>
                              <input
                                type="text"
                                value={editReceiptAmount}
                                onChange={e => setEditReceiptAmount(e.target.value)}
                                placeholder="0,00"
                                className="w-full h-10 text-xs font-mono px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                              />
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-1 leading-tight">
                                Digite exatamente o valor e a moeda que estão escritos no papel da nota.
                              </span>
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 leading-tight">
                                Moeda Operação
                              </label>
                              <select
                                value={editCurrency}
                                onChange={e => handleCurrencyChange(e.target.value)}
                                className="w-full h-10 text-xs px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
                              >
                                {CurrencyService.getSupportedCurrencies().map(c => (
                                  <option key={c.code} value={c.code}>{c.code}</option>
                                ))}
                              </select>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-1 leading-tight">
                                Moeda base de cobrança
                              </span>
                            </div>
                          </div>

                          {/* Linha 2: Valor Operação | Taxa Câmbio | Total BRL (R$) * */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-start">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 leading-tight">
                                Valor Operação
                              </label>
                              <input
                                type="text"
                                value={editOriginalAmount}
                                onChange={e => handleOriginalAmountChange(e.target.value)}
                                placeholder="0,00"
                                className="w-full h-10 text-xs font-mono font-semibold px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 leading-tight">
                                Taxa Câmbio
                              </label>
                              <input
                                type="text"
                                value={editExchangeRate}
                                onChange={e => handleExchangeRateChange(e.target.value)}
                                placeholder="1.0000"
                                className="w-full h-10 text-xs font-mono px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                              />
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-1 leading-tight">
                                Se a nota for em Reais (BRL), deixe 1,00. Se for moeda estrangeira, confira a cotação aplicada.
                              </span>
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-rose-600 dark:text-rose-400 mb-1 leading-tight">
                                Total BRL (R$) *
                              </label>
                              <input
                                type="text"
                                required
                                value={editTotalAmount}
                                onChange={e => setEditTotalAmount(e.target.value)}
                                placeholder="0,00"
                                className="w-full h-10 text-xs font-bold font-mono px-2.5 rounded-xl border border-rose-300 dark:border-rose-900/60 bg-white dark:bg-slate-950 text-rose-600 dark:text-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
                              />
                              <span className="text-[10px] text-rose-600 dark:text-rose-400 block mt-1 leading-tight font-medium">
                                Este é o valor final em Reais que será considerado no reembolso/prestação.
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Forma de Pagamento (col-span-5), Categoria (col-span-4) e Nº Documento / NF (col-span-3) */}
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                          <div className="sm:col-span-5">
                            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                              Forma de Pagamento
                            </label>
                            <select
                              value={editPaymentMethod}
                              onChange={e => setEditPaymentMethod(e.target.value as PaymentMethod)}
                              className="w-full h-10 text-xs px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
                            >
                              <option value="Recurso Próprio">Recurso Próprio (Reembolsável)</option>
                              <option value="VISA final 5945">VISA final 5945</option>
                              <option value="AMEX final 69">AMEX final 69</option>
                              <option value="VISA final 5947">VISA final 5947</option>
                              <option value="Faturado CNPJ">Faturado CNPJ</option>
                              <option value="Cartão Pessoal">Cartão Pessoal (Reembolsável)</option>
                              <option value="Cartão Corporativo — VISA final 5945">Cartão Corporativo — VISA final 5945</option>
                              <option value="Cartão Corporativo — AMEX final 69">Cartão Corporativo — AMEX final 69</option>
                              <option value="Cartão Corporativo — VISA final 5947">Cartão Corporativo — VISA final 5947</option>
                              {editPaymentMethod === 'Cartão Corporativo' && (
                                <option value="Cartão Corporativo">Cartão Corporativo (Histórico)</option>
                              )}
                              <option value="PIX">PIX</option>
                              <option value="Dinheiro">Dinheiro</option>
                              <option value="Faturado pela Empresa">Faturado pela Empresa</option>
                            </select>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-1 leading-tight">
                              Cartão Pessoal = gera reembolso ao funcionário | Cartão Corporativo / Adiantamento = apenas prestação de contas, não gera reembolso.
                            </span>
                          </div>
                          <div className="sm:col-span-4">
                            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                              Categoria
                            </label>
                            <select
                              value={editCategory}
                              onChange={e => setEditCategory(e.target.value as ExpenseCategory)}
                              className="w-full h-10 text-xs px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
                            >
                              <option value="Alimentação">Alimentação</option>
                              <option value="Hospedagem">Hospedagem</option>
                              <option value="Transporte">Transporte</option>
                              <option value="Combustível">Combustível</option>
                              <option value="Pedágios">Pedágios</option>
                              <option value="Estacionamento">Estacionamento</option>
                              <option value="Passagens">Passagens</option>
                              <option value="Despesas operacionais">Despesas operacionais</option>
                              <option value="Outras despesas">Outras despesas</option>
                              <option value="Outros">Outros</option>
                            </select>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-1 leading-tight">
                              Confirme se o gasto bate com a categoria (ex: Alimentação, Combustível) e se o número da nota está preenchido.
                            </span>
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                              Nº Documento / NF
                            </label>
                            <input
                              type="text"
                              value={editReceiptNumber}
                              onChange={e => setEditReceiptNumber(e.target.value)}
                              placeholder="Ex: 0048291"
                              className="w-full h-10 text-xs font-mono px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                            Justificativa do Ajuste (Registrada em Auditoria) *
                          </label>
                          <input
                            type="text"
                            required
                            value={editFinanceNotes}
                            onChange={e => setEditFinanceNotes(e.target.value)}
                            placeholder="Ex: Valor total ajustado conforme demonstrado na nota fiscal digitalizada."
                            className="w-full h-10 text-xs px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                          />
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                          <button
                            type="button"
                            onClick={() => setIsManualEditOpen(false)}
                            className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors"
                          >
                            Cancelar
                          </button>
                          <button
                            type="submit"
                            className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                          >
                            <Save className="w-3.5 h-3.5" /> Salvar Ajuste
                          </button>
                        </div>
                      </form>
                    </div>
                  )}
                </div>

                {/* --- COLUNA DIREITA: Comprovante e Leitura da IA --- */}
                <div
                  className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4 ${
                    mobileConferenceTab === 'lancamento' ? 'hidden lg:block' : 'block'
                  }`}
                >
                  {/* =========================================================================
                      PASSO 1: OLHE A NOTA FISCAL / COMPROVANTE AO LADO
                     ========================================================================= */}
                  <div className="p-3.5 bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/80 rounded-xl flex items-start gap-3 text-xs text-sky-950 dark:text-sky-100 shadow-2xs">
                    <div className="w-7 h-7 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0 font-black text-xs shadow-2xs">
                      1
                    </div>
                    <div className="flex-1">
                      <strong className="block font-bold text-xs text-sky-900 dark:text-sky-200 mb-0.5">
                        Passo 1: Olhe a Nota Fiscal / Comprovante ao lado
                      </strong>
                      <p className="text-[11.5px] text-sky-800 dark:text-sky-300 leading-relaxed font-medium">
                        Compare os dados digitados abaixo com a foto/PDF da nota ao lado. Se algo estiver diferente da nota, corrija antes de aprovar.
                      </p>
                    </div>
                  </div>

                  {/* Cabeçalho com Controles do Documento */}
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-rose-500" />
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                        Comprovante e Leitura da IA
                      </h3>
                    </div>

                    {/* Controles de Visualização: Zoom, Rotação e Ampliação */}
                    {hasDocument && (
                      <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700">
                        <button
                          type="button"
                          onClick={() => setRotationDegrees((rotationDegrees + 90) % 360)}
                          title="Girar 90°"
                          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 cursor-pointer transition-colors"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setZoomLevel(prev => Math.min(prev + 0.25, 2.5))}
                          title="Aumentar Zoom"
                          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 cursor-pointer transition-colors"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setZoomLevel(prev => Math.max(prev - 0.25, 0.75))}
                          title="Diminuir Zoom"
                          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 cursor-pointer transition-colors"
                        >
                          <ZoomOut className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsDocExpanded(true)}
                          title="Ampliar Documento (Tela Cheia)"
                          className="px-2 py-1 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Ampliar</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Visualizador do Comprovante (Protagonista com Altura Confortável) */}
                  <div className="relative w-full h-[280px] sm:h-[300px] bg-slate-950 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center p-2 group">
                    {hasDocument ? (
                      <>
                        <img
                          src={loadedFullImage || selectedExpense?.receiptImageUrl || selectedExpense?.receiptThumbnail}
                          alt="Comprovante da Nota Fiscal"
                          style={{
                            transform: `scale(${zoomLevel}) rotate(${rotationDegrees}deg)`,
                            transition: 'transform 0.2s ease'
                          }}
                          className="max-h-full max-w-full object-contain rounded origin-center select-none"
                        />
                        <button
                          type="button"
                          onClick={() => setIsDocExpanded(true)}
                          className="absolute bottom-2.5 right-2.5 px-3 py-1.5 rounded-lg bg-slate-900/85 hover:bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5 border border-white/20 backdrop-blur-xs transition-opacity opacity-85 hover:opacity-100 cursor-pointer shadow-md"
                        >
                          <Maximize2 className="w-3.5 h-3.5" /> Ampliar Comprovante
                        </button>
                      </>
                    ) : (
                      <div className="text-center text-slate-500 dark:text-slate-400 p-4 space-y-1.5">
                        <FileText className="w-10 h-10 mx-auto text-slate-600" />
                        <p className="text-xs font-semibold text-slate-300">Nenhum documento anexado</p>
                        <p className="text-[11px] text-slate-500">Esta despesa foi lançada pelo colaborador sem arquivo de comprovante.</p>
                      </div>
                    )}
                  </div>

                  {/* Batimento Visual: Tabela Comparativa Compacta "Declarado vs. Lido pela IA" */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50/50 dark:bg-slate-950/40">
                    <div className="px-3 py-2 bg-slate-100/80 dark:bg-slate-850/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-rose-500" />
                        Batimento Visual: Declarado vs. Lido pela IA
                      </span>
                      <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        OCR Automático
                      </span>
                    </div>

                    {(() => {
                      const display = getExpenseDisplayValues(selectedExpense || {});
                      return (
                        <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70 text-xs">
                          {/* 1. Estabelecimento */}
                          <div className="grid grid-cols-12 px-3 py-2 items-center gap-2">
                            <span className="col-span-3 text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">
                              Estabelecimento
                            </span>
                            <div className="col-span-4 font-semibold text-slate-800 dark:text-slate-200 truncate" title={selectedExpense?.establishment}>
                              {selectedExpense?.establishment || 'Não informado'}
                            </div>
                            <div className="col-span-3 text-slate-600 dark:text-slate-400 truncate" title={selectedExpense?.establishment}>
                              {selectedExpense?.establishment || 'Não lido'}
                            </div>
                            <div className="col-span-2 text-right">
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                ✓ Confere
                              </span>
                            </div>
                          </div>

                          {/* 2. Data */}
                          <div className="grid grid-cols-12 px-3 py-2 items-center gap-2">
                            <span className="col-span-3 text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">
                              Data
                            </span>
                            <div className="col-span-4 font-semibold text-slate-800 dark:text-slate-200">
                              {selectedExpense?.date || '—'}
                            </div>
                            <div className="col-span-3 text-slate-600 dark:text-slate-400">
                              {selectedExpense?.date || '—'}
                            </div>
                            <div className="col-span-2 text-right">
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                ✓ Confere
                              </span>
                            </div>
                          </div>

                          {/* 3. Valor Total */}
                          <div className="grid grid-cols-12 px-3 py-2 items-center gap-2 bg-emerald-50/30 dark:bg-emerald-950/10">
                            <span className="col-span-3 text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400">
                              Valor Total
                            </span>
                            <div className="col-span-4 font-black font-mono text-slate-900 dark:text-white">
                              {display.primary}
                            </div>
                            <div className="col-span-3 font-bold font-mono text-emerald-700 dark:text-emerald-300">
                              {display.receiptDisplay || display.primary}
                            </div>
                            <div className="col-span-2 text-right">
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800">
                                ✓ Batido
                              </span>
                            </div>
                          </div>

                          {/* 4. Documento Fiscal / CNPJ */}
                          <div className="grid grid-cols-12 px-3 py-2 items-center gap-2">
                            <span className="col-span-3 text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">
                              Doc. Fiscal
                            </span>
                            <div className="col-span-4 font-mono text-[11px] text-slate-700 dark:text-slate-300 truncate">
                              {selectedExpense?.cnpj || 'Sem CNPJ'}
                            </div>
                            <div className="col-span-3 text-[11px] text-slate-600 dark:text-slate-400">
                              {selectedExpense?.isFiscalDocument ? 'NFC-e / NF-e' : 'Comprovante'}
                            </div>
                            <div className="col-span-2 text-right">
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                                selectedExpense?.cnpj
                                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                              }`}>
                                {selectedExpense?.cnpj ? 'Fiscal' : 'Comum'}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* --- Rodapé Fixo: Checklist Obrigatório, Resumo Financeiro Autoexplicativo e Decisão do RDV --- */}
        {viewMode === 'conferencia' && (
          <div className="bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 p-4 sm:px-6 space-y-3.5 shrink-0 shadow-lg">
            {/* 2. CHECKLIST OBRIGATÓRIO ANTES DE FINALIZAR */}
            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-2.5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                    Checklist Obrigatório Antes de Finalizar a Auditoria
                  </span>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  isChecklistComplete
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                }`}>
                  {[checkLegivel, checkPolitica, checkPagamento].filter(Boolean).length} de 3 itens confirmados
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                <label className={`flex items-start gap-2.5 p-2 rounded-lg border transition-colors cursor-pointer select-none ${
                  checkLegivel
                    ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60 text-slate-800 dark:text-slate-200'
                    : 'bg-slate-50/50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100/60 dark:hover:bg-slate-800/60'
                }`}>
                  <input
                    type="checkbox"
                    checked={checkLegivel}
                    onChange={e => setCheckLegivel(e.target.checked)}
                    className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer shrink-0"
                  />
                  <span className="leading-snug">
                    Conferi se todas as fotos/PDFs estão legíveis e correspondem aos valores lançados.
                  </span>
                </label>

                <label className={`flex items-start gap-2.5 p-2 rounded-lg border transition-colors cursor-pointer select-none ${
                  checkPolitica
                    ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60 text-slate-800 dark:text-slate-200'
                    : 'bg-slate-50/50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100/60 dark:hover:bg-slate-800/60'
                }`}>
                  <input
                    type="checkbox"
                    checked={checkPolitica}
                    onChange={e => setCheckPolitica(e.target.checked)}
                    className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer shrink-0"
                  />
                  <span className="leading-snug">
                    Conferi se não há bebidas alcoólicas ou itens não permitidos pela política.
                  </span>
                </label>

                <label className={`flex items-start gap-2.5 p-2 rounded-lg border transition-colors cursor-pointer select-none ${
                  checkPagamento
                    ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60 text-slate-800 dark:text-slate-200'
                    : 'bg-slate-50/50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100/60 dark:hover:bg-slate-800/60'
                }`}>
                  <input
                    type="checkbox"
                    checked={checkPagamento}
                    onChange={e => setCheckPagamento(e.target.checked)}
                    className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer shrink-0"
                  />
                  <span className="leading-snug">
                    Conferi se as formas de pagamento (Reembolsável vs. Corporativo) estão corretas.
                  </span>
                </label>
              </div>
            </div>

            {/* 3. RESUMO FINANCEIRO AUTOEXPLICATIVO E BOTÃO FINAL INTELIGENTE */}
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-3 sm:gap-6 text-xs">
                {/* Total Aprovado */}
                <div className="bg-white dark:bg-slate-850 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
                  <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 block">
                    Total Aprovado (Validado)
                  </span>
                  <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">
                    R$ {totalAprovado.toFixed(2)}
                  </span>
                </div>

                {/* Total Reprovado / Glosado */}
                <div className="bg-white dark:bg-slate-850 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
                  <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 block">
                    Total Reprovado / Glosado (Com erro)
                  </span>
                  <span className="text-sm font-black font-mono text-rose-600 dark:text-rose-400">
                    R$ {totalReprovado.toFixed(2)}
                  </span>
                </div>

                {/* Valor Final a Pagar / Reembolsar */}
                <div className="bg-white dark:bg-slate-850 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
                  <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 block">
                    {(auditFb?.finalBalance || 0) >= 0 ? 'Valor Final a Pagar / Reembolsar ao Viajante' : 'Saldo Final a Devolver pelo Viajante'}
                  </span>
                  <span className={`text-base font-black font-mono ${(auditFb?.finalBalance || 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                    R$ {Math.abs(auditFb?.finalBalance || 0).toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Botões Finais de Ação */}
              <div className="flex items-center gap-2.5 self-end lg:self-center w-full lg:w-auto">
                <button
                  type="button"
                  onClick={() => setViewMode('devolver')}
                  className="flex-1 lg:flex-none px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 text-xs font-bold border border-amber-200 dark:border-amber-800/80 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Undo2 className="w-4 h-4" />
                  <span>Devolver RDV</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!isChecklistComplete) {
                      toast({
                        type: 'warning',
                        title: 'Checklist obrigatório incompleto',
                        description: 'Marque todas as 3 confirmações do checklist de conferência para liberar a finalização.'
                      });
                      return;
                    }
                    setShowConfirmApproval(true);
                  }}
                  className={`flex-1 lg:flex-none px-5 py-2.5 rounded-xl font-bold text-xs shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    isChecklistComplete
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-500/20'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 hover:bg-slate-300 dark:hover:bg-slate-750'
                  }`}
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>Finalizar e Homologar RDV</span>
                </button>
              </div>
            </div>

            {/* Aviso Discreto se Checklist Incompleto */}
            {!isChecklistComplete && (
              <p className="text-[11px] text-amber-700 dark:text-amber-400 text-right">
                * Marque as 3 caixas de verificação do checklist acima para habilitar a aprovação final deste relatório.
              </p>
            )}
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
        title={`Finalizar e Homologar Relatório ${rdv.code}?`}
        message={
          divergenceCount > 0
            ? `ATENÇÃO: Existem ${divergenceCount} despesa(s) com apontamento/erro neste RDV (Total com erro: R$ ${totalReprovado.toFixed(2)}). Total validado e aprovado: R$ ${totalAprovado.toFixed(2)}. ${(auditFb?.finalBalance || 0) >= 0 ? `Valor a reembolsar: R$ ${Math.abs(auditFb?.finalBalance || 0).toFixed(2)}` : `Saldo a devolver: R$ ${Math.abs(auditFb?.finalBalance || 0).toFixed(2)}`}. Deseja prosseguir com a homologação mesmo assim?`
            : `Confirma a homologação de todas as despesas deste relatório para o colaborador ${rdv.employeeName}? Total Aprovado (Validado): R$ ${totalAprovado.toFixed(2)}. ${(auditFb?.finalBalance || 0) >= 0 ? `Valor Final a Reembolsar ao Viajante: R$ ${Math.abs(auditFb?.finalBalance || 0).toFixed(2)}` : `Saldo Final a Devolver pelo Viajante: R$ ${Math.abs(auditFb?.finalBalance || 0).toFixed(2)}`}.`
        }
        confirmLabel="Sim, Homologar e Finalizar"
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

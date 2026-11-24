import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  XCircle,
  HelpCircle,
  Plus,
  Upload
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
import { CurrencyService, SUPPORTED_CURRENCIES, parseCurrencyBR, parseExchangeRate } from '../services/currencyService';
import { getExpenseDisplayValues, formatCurrencyAmount } from '../services/expenseFormatter';

export { parseCurrencyBR, parseExchangeRate };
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
  const [auditStatusFilter, setAuditStatusFilter] = useState<'all' | 'pending' | 'divergence'>('all');
  const [isExpenseDropdownOpen, setIsExpenseDropdownOpen] = useState<boolean>(false);
  const expenseDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (expenseDropdownRef.current && !expenseDropdownRef.current.contains(event.target as Node)) {
        setIsExpenseDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const rdvExpenses = expenses.filter(e => e.rdvId === rdv.id);
  const participantFilteredExpenses = rdvExpenses.filter(e => {
    if (auditParticipantFilter === 'all') return true;
    return e.userEmail
      ? e.userEmail.toLowerCase() === auditParticipantFilter.toLowerCase()
      : rdv.employeeEmail.toLowerCase() === auditParticipantFilter.toLowerCase();
  });

  const isProblemExpense = (e: Expense) =>
    e.verificationStatus === 'Com divergência' ||
    e.verificationStatus === 'Documento ausente' ||
    e.verificationStatus === 'Documento ilegível' ||
    e.verificationStatus === 'Necessita de esclarecimento' ||
    Boolean(e.isFlaggedForCorrection);

  const divergenceExpenses = participantFilteredExpenses.filter(isProblemExpense);
  const pendingExpenses = participantFilteredExpenses.filter(
    e => e.verificationStatus !== 'Conferido' && !isProblemExpense(e)
  );

  const filteredAuditExpenses = useMemo(() => {
    if (auditStatusFilter === 'pending') return pendingExpenses;
    if (auditStatusFilter === 'divergence') return divergenceExpenses;
    return participantFilteredExpenses;
  }, [auditStatusFilter, participantFilteredExpenses, pendingExpenses, divergenceExpenses]);

  const [selectedExpenseId, setSelectedExpenseId] = useState<string>(
    rdvExpenses[0]?.id || ''
  );

  const selectedExpense =
    filteredAuditExpenses.find(e => e.id === selectedExpenseId) ||
    filteredAuditExpenses[0] ||
    rdvExpenses.find(e => e.id === selectedExpenseId) ||
    rdvExpenses[0];

  // Current expense index and navigation based on active filter
  const currentList = filteredAuditExpenses;
  const currentIndex = currentList.findIndex(e => e.id === selectedExpense?.id);
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < currentList.length - 1;

  const nextPendingExpense = useMemo(() => {
    const unverified = participantFilteredExpenses.filter(
      e => e.verificationStatus !== 'Conferido' && e.id !== selectedExpense?.id
    );
    if (unverified.length === 0) return null;
    const currentAllIdx = participantFilteredExpenses.findIndex(e => e.id === selectedExpense?.id);
    const afterCurrent = participantFilteredExpenses
      .slice(currentAllIdx + 1)
      .find(e => e.verificationStatus !== 'Conferido');
    return afterCurrent || unverified[0];
  }, [participantFilteredExpenses, selectedExpense?.id]);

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

  const handleNextPending = () => {
    if (nextPendingExpense) {
      setSelectedExpenseId(nextPendingExpense.id);
      if (auditStatusFilter !== 'all' && !filteredAuditExpenses.some(e => e.id === nextPendingExpense.id)) {
        setAuditStatusFilter('all');
      }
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
  const [isNewExpenseDrawerOpen, setIsNewExpenseDrawerOpen] = useState<boolean>(false);

  // New Expense fields (Cockpit "+ Nova Nota")
  const [newEstablishment, setNewEstablishment] = useState<string>('');
  const [newDate, setNewDate] = useState<string>(rdv.departureDate || new Date().toISOString().split('T')[0]);
  const [newCategory, setNewCategory] = useState<ExpenseCategory>('Alimentação');
  const [newPaymentMethod, setNewPaymentMethod] = useState<PaymentMethod>('Cartão Pessoal');
  const [newCurrency, setNewCurrency] = useState<string>('BRL');
  const [newOriginalAmount, setNewOriginalAmount] = useState<string>('');
  const [newExchangeRate, setNewExchangeRate] = useState<string>('1.0000');
  const [newTotalAmount, setNewTotalAmount] = useState<string>('');
  const [newReceiptNumber, setNewReceiptNumber] = useState<string>('');
  const [newCnpj, setNewCnpj] = useState<string>('');
  const [newNotes, setNewNotes] = useState<string>('');
  const [newReceiptImageUrl, setNewReceiptImageUrl] = useState<string | undefined>(undefined);
  const newFileInputRef = useRef<HTMLInputElement>(null);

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
      const orig = parseCurrencyBR(editOriginalAmount);
      if (orig > 0) {
        setEditTotalAmount((orig * rateInfo.rate).toFixed(2));
      }
    }
  };

  const handleOriginalAmountChange = (val: string) => {
    setEditOriginalAmount(val);
    const orig = parseCurrencyBR(val);
    const rate = parseExchangeRate(editExchangeRate);
    if (editCurrency === 'BRL') {
      setEditTotalAmount(val);
    } else if (orig > 0) {
      setEditTotalAmount((orig * rate).toFixed(2));
    }
  };

  const handleExchangeRateChange = (val: string) => {
    setEditExchangeRate(val);
    const orig = parseCurrencyBR(editOriginalAmount);
    const rate = parseExchangeRate(val);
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

    const parsedRate = parseExchangeRate(editExchangeRate);
    const parsedOriginal = parseCurrencyBR(editOriginalAmount) || parseCurrencyBR(editTotalAmount) || 0;
    const isForeign = editCurrency !== 'BRL';
    const computedBrl = isForeign ? Number((parsedOriginal * parsedRate).toFixed(2)) : parsedOriginal;
    const numAmount = parseCurrencyBR(editTotalAmount) || computedBrl;

    if (numAmount <= 0 && parsedOriginal <= 0) {
      toast({
        type: 'warning',
        title: 'Valor inválido',
        description: 'O valor da despesa deve ser maior que zero.'
      });
      return;
    }

    const previousAmount = selectedExpense.totalAmount;
    const parsedReceiptAmt = editReceiptAmount ? parseCurrencyBR(editReceiptAmount) : parsedOriginal;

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

    // Recalcula totais consolidados do RDV com a despesa atualizada
    const updatedExpensesList = rdvExpenses.map(exp => exp.id === updatedExp.id ? updatedExp : exp);
    const updatedRdvWithFinancials = calculateRDVFinancials(rdv, updatedExpensesList, []);

    onUpdateRDV({
      ...updatedRdvWithFinancials,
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

  // 2.5 Finance creates a new expense directly from the Cockpit ("+ Nova Nota")
  const handleNewCurrencyChange = (newCur: string) => {
    setNewCurrency(newCur);
    if (newCur === 'BRL') {
      setNewExchangeRate('1.0000');
      if (newOriginalAmount) setNewTotalAmount(newOriginalAmount);
    } else {
      const rateInfo = CurrencyService.getExchangeRate(newCur);
      setNewExchangeRate(rateInfo.rate.toFixed(4));
      const orig = parseCurrencyBR(newOriginalAmount);
      if (orig > 0) setNewTotalAmount((orig * rateInfo.rate).toFixed(2));
    }
  };

  const handleNewOriginalAmountChange = (val: string) => {
    setNewOriginalAmount(val);
    const orig = parseCurrencyBR(val);
    const rate = parseExchangeRate(newExchangeRate);
    if (newCurrency === 'BRL') {
      setNewTotalAmount(val);
    } else if (orig > 0) {
      setNewTotalAmount((orig * rate).toFixed(2));
    }
  };

  const handleNewExchangeRateChange = (val: string) => {
    setNewExchangeRate(val);
    const orig = parseCurrencyBR(newOriginalAmount);
    const rate = parseExchangeRate(val);
    if (newCurrency !== 'BRL' && orig > 0) {
      setNewTotalAmount((orig * rate).toFixed(2));
    }
  };

  const handleNewReceiptFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewReceiptImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateNewExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEstablishment.trim()) {
      toast({
        type: 'warning',
        title: 'Estabelecimento obrigatório',
        description: 'Informe o nome do estabelecimento ou descrição da despesa.'
      });
      return;
    }

    const parsedRate = parseExchangeRate(newExchangeRate);
    const parsedOriginal = parseCurrencyBR(newOriginalAmount) || parseCurrencyBR(newTotalAmount) || 0;
    const isForeign = newCurrency !== 'BRL';
    const computedBrl = isForeign ? Number((parsedOriginal * parsedRate).toFixed(2)) : parsedOriginal;
    const numAmount = parseCurrencyBR(newTotalAmount) || computedBrl;

    if (numAmount <= 0) {
      toast({
        type: 'warning',
        title: 'Valor inválido',
        description: 'O valor total da despesa deve ser maior que zero.'
      });
      return;
    }

    const now = new Date().toISOString();
    const newExp: Expense = {
      id: `exp-${Date.now()}`,
      rdvId: rdv.id,
      establishment: newEstablishment.trim(),
      cnpj: newCnpj.trim() || undefined,
      taxId: newCnpj.trim() || undefined,
      receiptNumber: newReceiptNumber.trim() || undefined,
      date: newDate,
      totalAmount: numAmount,
      originalAmount: parsedOriginal || numAmount,
      currency: newCurrency,
      currencySymbol: CurrencyService.getCurrencyMeta(newCurrency).symbol,
      receiptCurrency: newCurrency,
      receiptAmount: parsedOriginal || numAmount,
      exchangeRate: isForeign ? parsedRate : 1.0,
      convertedAmountBrl: numAmount,
      isForeignCurrency: isForeign,
      category: newCategory,
      paymentMethod: newPaymentMethod,
      isFiscalDocument: true,
      items: [],
      receiptImageUrl: newReceiptImageUrl,
      receiptThumbnail: newReceiptImageUrl,
      notes: newNotes.trim() || undefined,
      verificationStatus: 'Conferido',
      verifiedBy: `${activeUser.name} (${activeUser.role})`,
      verifiedAt: now,
      manuallyEditedByFinance: true,
      financeEditedAt: now,
      financeEditedBy: `${activeUser.name} (${activeUser.role})`,
      financeEditNote: 'Nota incluída diretamente pela Controladoria durante a conferência.',
      userEmail: rdv.employeeEmail,
      userName: rdv.employeeName,
      createdAt: now,
      updatedAt: now
    };

    onUpdateExpense(newExp);

    const historyItem: AuditHistoryItem = {
      id: `hist-${Date.now()}`,
      date: now,
      user: activeUser.name,
      role: activeUser.role,
      action: 'Inclusão de Nota (Controladoria)',
      comment: `Nova despesa "${newExp.establishment}" (R$ ${numAmount.toFixed(2)}) incluída diretamente no relatório pela Controladoria.`,
      relatedExpenseId: newExp.id,
      relatedExpenseEstablishment: newExp.establishment
    };

    const updatedExpensesList = [newExp, ...rdvExpenses];
    const updatedRdvWithFinancials = calculateRDVFinancials(rdv, updatedExpensesList, []);

    onUpdateRDV({
      ...updatedRdvWithFinancials,
      history: [...rdv.history, historyItem],
      updatedAt: now
    });

    setNewEstablishment('');
    setNewOriginalAmount('');
    setNewTotalAmount('');
    setNewReceiptNumber('');
    setNewCnpj('');
    setNewNotes('');
    setNewReceiptImageUrl(undefined);
    setIsNewExpenseDrawerOpen(false);
    setAuditStatusFilter('all');
    setSelectedExpenseId(newExp.id);

    toast({
      type: 'success',
      title: 'Nova nota adicionada!',
      description: `Despesa "${newExp.establishment}" incluída e marcada como conferida.`
    });
  };

  // Resumo Financeiro Oficial da Controladoria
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

    const freshFinancials = calculateRDVFinancials(rdv, rdvExpenses, []);
    const updated: RDVReport = {
      ...freshFinancials,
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
  const isAllVerified = rdvExpenses.length > 0 ? verifiedCount === rdvExpenses.length : true;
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
  const progressPercent = rdvExpenses.length > 0 ? Math.round((verifiedCount / rdvExpenses.length) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 backdrop-blur-xs overflow-hidden animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-[95vw] max-w-[1440px] h-[92vh] flex flex-col shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100">

        {/* Barra de progresso fina (2px) no topo do modal */}
        <div
          className="w-full h-[2px] bg-slate-200 dark:bg-slate-800 shrink-0"
          title={`${verifiedCount} de ${rdvExpenses.length} notas conferidas (${progressPercent}%)`}
        >
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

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
                <span className="hidden md:inline-flex items-center text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400">
                  {verifiedCount}/{rdvExpenses.length} ({progressPercent}%)
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {rdv.title} · Viajante: <strong className="text-slate-800 dark:text-slate-200">{rdv.employeeName}</strong> · {rdv.destination} ({rdv.departureDate} a {rdv.returnDate})
              </p>
            </div>
          </div>

          {/* Mode Switcher Tabs + Botão "+ Nova Nota" */}
          <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-center">
            <button
              type="button"
              onClick={() => {
                setViewMode('conferencia');
                setIsManualEditOpen(false);
                setIsNewExpenseDrawerOpen(true);
              }}
              className="btn-nova-nota-glow px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold border border-rose-500/40 cursor-pointer flex items-center gap-1.5 shadow-2xs"
              title="Incluir uma nova despesa ou nota faltante diretamente neste RDV"
            >
              <Plus className="w-3.5 h-3.5 text-rose-400" />
              <span>Nova Nota</span>
            </button>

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

        {/* --- Seletor Compacto e Inteligente (Filtros + Paginação + Dropdown) --- */}
        {viewMode === 'conferencia' && (
          <div className="px-4 sm:px-6 py-2.5 bg-slate-100/60 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
            {/* Esquerda: Filtro por participante + Toggle de Status */}
            <div className="flex flex-wrap items-center gap-2">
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

              {/* Toggle de Filtro Rápido: Todas / Pendentes / Divergências */}
              <div className="flex items-center p-0.5 bg-slate-200/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAuditStatusFilter('all');
                    if (participantFilteredExpenses.length > 0 && !participantFilteredExpenses.some(e => e.id === selectedExpenseId)) {
                      setSelectedExpenseId(participantFilteredExpenses[0].id);
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                    auditStatusFilter === 'all'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Todas ({participantFilteredExpenses.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuditStatusFilter('pending');
                    if (pendingExpenses.length > 0 && !pendingExpenses.some(e => e.id === selectedExpenseId)) {
                      setSelectedExpenseId(pendingExpenses[0].id);
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer flex items-center gap-1 ${
                    auditStatusFilter === 'pending'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>Pendentes ({pendingExpenses.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuditStatusFilter('divergence');
                    if (divergenceExpenses.length > 0 && !divergenceExpenses.some(e => e.id === selectedExpenseId)) {
                      setSelectedExpenseId(divergenceExpenses[0].id);
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer flex items-center gap-1 ${
                    auditStatusFilter === 'divergence'
                      ? 'bg-rose-600 text-white shadow-2xs font-bold'
                      : divergenceExpenses.length > 0
                      ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span>Divergências ({divergenceExpenses.length})</span>
                </button>
              </div>
            </div>

            {/* Direita: Dropdown Inteligente + Botões Compactos Anterior / Próxima Pendente */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="relative" ref={expenseDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsExpenseDropdownOpen(prev => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 text-xs font-bold text-slate-800 dark:text-slate-200 shadow-2xs cursor-pointer transition-colors"
                >
                  <span className="font-mono">
                    Despesa {currentIndex >= 0 ? currentIndex + 1 : 0} de {currentList.length}
                  </span>
                  {selectedExpense && (
                    <span className="hidden sm:inline text-slate-400 font-normal truncate max-w-[140px]">
                      · {selectedExpense.establishment}
                    </span>
                  )}
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {isExpenseDropdownOpen && (
                  <div className="absolute right-0 mt-1.5 w-80 max-h-80 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl z-40 p-1.5 space-y-0.5 animate-in fade-in">
                    {currentList.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-400">
                        Nenhuma despesa neste filtro.
                      </div>
                    ) : (
                      currentList.map((exp, idx) => {
                        const active = exp.id === selectedExpense?.id;
                        const isVerified = exp.verificationStatus === 'Conferido';
                        const hasProblem = isProblemExpense(exp);
                        return (
                          <button
                            key={exp.id}
                            type="button"
                            onClick={() => {
                              setSelectedExpenseId(exp.id);
                              setIsExpenseDropdownOpen(false);
                            }}
                            className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              active
                                ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-bold'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  isVerified
                                    ? 'bg-emerald-500'
                                    : hasProblem
                                    ? 'bg-rose-500'
                                    : 'bg-slate-300 dark:bg-slate-600'
                                }`}
                              />
                              <span className="font-mono text-[11px] text-slate-400 shrink-0">#{idx + 1}</span>
                              <span className="truncate">{exp.establishment}</span>
                            </div>
                            <span className="font-mono text-[11px] font-semibold shrink-0">
                              {getExpenseDisplayValues(exp).primary}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePrevExpense}
                  disabled={!hasPrev}
                  title="Despesa Anterior"
                  className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-750 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer inline-flex items-center gap-1 transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Anterior</span>
                </button>
                <button
                  type="button"
                  onClick={handleNextPending}
                  disabled={!nextPendingExpense}
                  title={nextPendingExpense ? `Ir para próxima pendente: ${nextPendingExpense.establishment}` : 'Todas as despesas estão conferidas'}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white disabled:text-slate-400 dark:disabled:text-slate-500 text-xs font-bold disabled:cursor-not-allowed cursor-pointer inline-flex items-center gap-1 transition-colors shadow-2xs"
                >
                  <span>Próxima Pendente</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* --- Main Body Area (Relative container for slide-over Drawers) --- */}
        <div className="relative flex-1 flex flex-col overflow-hidden">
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
            /* Mode 3: CONFERÊNCIA LADO A LADO AMPLA E EQUILIBRADA (50% Comprovante | 50% Dados e Passos) */
            <div className="space-y-4">
              {/* Mobile Tab Switcher */}
              <div className="lg:hidden flex items-center p-1 bg-slate-200 dark:bg-slate-800/80 rounded-xl border border-slate-300 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setMobileConferenceTab('documento')}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    mobileConferenceTab === 'documento'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  1. Comprovante (Nota)
                </button>
                <button
                  type="button"
                  onClick={() => setMobileConferenceTab('lancamento')}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    mobileConferenceTab === 'lancamento'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  2. Dados e Decisão
                </button>
              </div>

              {/* Grid Principal de 2 Colunas: 50% Comprovante na Esquerda | 50% Conferência na Direita */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

                {/* =========================================================================
                    COLUNA DA ESQUERDA (50%): APENAS O COMPROVANTE (PASSO 1)
                   ========================================================================= */}
                <div
                  className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3.5 flex flex-col ${
                    mobileConferenceTab === 'lancamento' ? 'hidden lg:flex' : 'flex'
                  } lg:col-span-6`}
                >
                  {/* Cabeçalho Passo 1 */}
                  <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-md bg-sky-600 text-white flex items-center justify-center font-black text-xs shadow-2xs">
                          1
                        </span>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                          Passo 1: Olhe a Nota Fiscal / Comprovante
                        </h3>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Confira os dados da nota abaixo com o formulário ao lado.
                      </p>
                    </div>

                    {/* Controles de Visualização: Rotação, Zoom e Tela Cheia */}
                    {hasDocument && (
                      <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700">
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

                  {/* Visualizador do Comprovante ocupando toda a altura disponível da coluna esquerda */}
                  <div className="relative w-full h-[460px] sm:h-[500px] lg:h-[540px] bg-slate-950 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center p-2 group shrink-0">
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

                  {/* Batimento Visual da IA (Compacto e organizado) */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50/50 dark:bg-slate-950/40 text-[11px]">
                    <div className="px-3 py-1.5 bg-slate-100/80 dark:bg-slate-850/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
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
                          {/* Estabelecimento */}
                          <div className="grid grid-cols-12 px-3 py-1.5 items-center gap-2">
                            <span className="col-span-3 text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">
                              Estabelecimento
                            </span>
                            <div className="col-span-5 font-semibold text-slate-800 dark:text-slate-200 truncate" title={selectedExpense?.establishment}>
                              {selectedExpense?.establishment || 'Não informado'}
                            </div>
                            <div className="col-span-4 text-right">
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                ✓ Confere
                              </span>
                            </div>
                          </div>

                          {/* Data */}
                          <div className="grid grid-cols-12 px-3 py-1.5 items-center gap-2">
                            <span className="col-span-3 text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">
                              Data
                            </span>
                            <div className="col-span-5 font-semibold text-slate-800 dark:text-slate-200">
                              {selectedExpense?.date || '—'}
                            </div>
                            <div className="col-span-4 text-right">
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                ✓ Confere
                              </span>
                            </div>
                          </div>

                          {/* Valor Total */}
                          <div className="grid grid-cols-12 px-3 py-1.5 items-center gap-2 bg-emerald-50/30 dark:bg-emerald-950/10">
                            <span className="col-span-3 text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400">
                              Valor Total
                            </span>
                            <div className="col-span-5 font-black font-mono text-slate-900 dark:text-white">
                              {display.primary}
                            </div>
                            <div className="col-span-4 text-right">
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800">
                                ✓ Batido
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* =========================================================================
                    COLUNA DA DIREITA (50%): CONFERÊNCIA GUIADA EM ORDEM VERTICAL (PASSOS 2, 3 E 4)
                   ========================================================================= */}
                <div
                  className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4 ${
                    mobileConferenceTab === 'documento' ? 'hidden lg:block' : 'block'
                  } lg:col-span-6`}
                >
                  {/* Cabeçalho da Despesa Ativa */}
                  <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-rose-500" />
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                        Conferência da Despesa
                      </h3>
                    </div>
                    <span className="text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700">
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

                  {/* -------------------------------------------------------------------------
                      PASSO 2: CONFIRA VALORES E MOEDA (Grid Limpo, Sem Cartões Grandes Nem Aperto)
                     ------------------------------------------------------------------------- */}
                  <div className="p-3.5 bg-slate-50/80 dark:bg-slate-850/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between pb-1.5 border-b border-slate-200 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-md bg-rose-600 text-white flex items-center justify-center font-black text-xs">
                          2
                        </span>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                          Passo 2: Confira Valores e Moeda
                        </h4>
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsManualEditOpen(!isManualEditOpen)}
                        className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:underline flex items-center gap-1 cursor-pointer py-0.5 px-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{isManualEditOpen ? 'Fechar Ajuste' : 'Ajustar Valores Manualmente'}</span>
                      </button>
                    </div>

                    {/* Grid limpo dos 4 campos de valores sem cartões apertados */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {/* Moeda da Nota */}
                      <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 block">
                          Moeda da Nota
                        </span>
                        <span className="text-sm font-black font-mono text-slate-900 dark:text-white block mt-0.5">
                          {selectedExpense?.receiptCurrency || selectedExpense?.currency || 'BRL'}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-1 leading-tight">
                          Moeda no papel
                        </span>
                      </div>

                      {/* Valor na Nota */}
                      <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 block">
                          Valor na Nota
                        </span>
                        <span className="text-sm font-black font-mono text-slate-900 dark:text-white block mt-0.5">
                          {formatCurrencyAmount(
                            selectedExpense?.receiptAmount || selectedExpense?.originalAmount || selectedExpense?.totalAmount,
                            selectedExpense?.receiptCurrency || selectedExpense?.currency || 'BRL'
                          )}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-1 leading-tight">
                          Escrito na nota
                        </span>
                      </div>

                      {/* Taxa de Câmbio */}
                      <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 block">
                          Taxa Câmbio
                        </span>
                        <span className="text-sm font-black font-mono text-slate-900 dark:text-white block mt-0.5">
                          {(selectedExpense?.exchangeRate || 1).toFixed(4)}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-1 leading-tight">
                          {selectedExpense?.currency === 'BRL' ? '1,00 para BRL' : 'Câmbio aplicado'}
                        </span>
                      </div>

                      {/* Total BRL (R$) */}
                      <div className="p-2.5 rounded-xl bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60">
                        <span className="text-[10px] uppercase font-black text-rose-700 dark:text-rose-300 block">
                          Total BRL (R$)
                        </span>
                        <span className="text-base font-black font-mono text-rose-600 dark:text-rose-400 block mt-0.5">
                          R$ {(selectedExpense?.totalAmount || 0).toFixed(2)}
                        </span>
                        <span className="text-[10px] text-rose-600/80 dark:text-rose-400/80 block mt-1 leading-tight font-medium">
                          Valor a reembolsar
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* -------------------------------------------------------------------------
                      PASSO 3: CONFIRA PAGAMENTO E CATEGORIA (Largura ampla, sem corte de texto)
                     ------------------------------------------------------------------------- */}
                  <div className="p-3.5 bg-slate-50/80 dark:bg-slate-850/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center gap-2 pb-1.5 border-b border-slate-200 dark:border-slate-800">
                      <span className="w-5 h-5 rounded-md bg-rose-600 text-white flex items-center justify-center font-black text-xs">
                        3
                      </span>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                        Passo 3: Confira Pagamento e Categoria
                      </h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {/* Forma de Pagamento */}
                      <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                        <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 flex items-center gap-1">
                          <CreditCard className="w-3 h-3 text-slate-400" /> Forma de Pagamento
                        </span>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {selectedExpense?.paymentMethod || 'Recurso Próprio'}
                        </p>
                        <span className={`text-[10.5px] block font-medium leading-tight ${
                          (selectedExpense?.paymentMethod === 'Recurso Próprio' || selectedExpense?.paymentMethod === 'Cartão Pessoal' || selectedExpense?.paymentMethod === 'PIX' || selectedExpense?.paymentMethod === 'Dinheiro')
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}>
                          {(selectedExpense?.paymentMethod === 'Recurso Próprio' || selectedExpense?.paymentMethod === 'Cartão Pessoal' || selectedExpense?.paymentMethod === 'PIX' || selectedExpense?.paymentMethod === 'Dinheiro')
                            ? '✓ Gera reembolso ao funcionário'
                            : 'ℹ Apenas prestação de contas (empresa)'}
                        </span>
                      </div>

                      {/* Categoria */}
                      <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                        <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 flex items-center gap-1">
                          <DollarSign className="w-3 h-3 text-slate-400" /> Categoria
                        </span>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {selectedExpense?.category || 'Geral'}
                        </p>
                        <span className="text-[10.5px] text-slate-500 dark:text-slate-400 block leading-tight">
                          Confira se o tipo de gasto bate
                        </span>
                      </div>

                      {/* Nº Documento / NF */}
                      <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                        <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 flex items-center gap-1">
                          <FileText className="w-3 h-3 text-slate-400" /> Nº Documento / NF
                        </span>
                        <p className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200">
                          {selectedExpense?.receiptNumber || 'Não informado'}
                        </p>
                        <span className="text-[10.5px] text-slate-500 dark:text-slate-400 block leading-tight font-mono">
                          {selectedExpense?.cnpj ? `CNPJ: ${selectedExpense.cnpj}` : 'Sem CNPJ'}
                        </span>
                      </div>
                    </div>

                    {/* Informações adicionais em linha única: Estabelecimento, Data, Participante */}
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-[11px]">
                      <div>
                        <span className="text-slate-400 mr-1">Estabelecimento:</span>
                        <strong className="text-slate-800 dark:text-slate-200" title={selectedExpense?.establishment}>
                          {selectedExpense?.establishment || 'Não informado'}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 mr-1">Data da Nota:</span>
                        <span className="text-slate-700 dark:text-slate-300 font-semibold">{selectedExpense?.date || '—'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 mr-1">Participante:</span>
                        <span className="text-slate-700 dark:text-slate-300 truncate" title={selectedExpense?.userName || selectedExpense?.userEmail || rdv.employeeName}>
                          {selectedExpense?.userName || selectedExpense?.userEmail || rdv.employeeName}
                        </span>
                      </div>
                    </div>

                    {/* Observações do Viajante (se houver) */}
                    {(selectedExpense?.notes || selectedExpense?.items?.[0]?.description) && (
                      <div className="p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 text-xs">
                        <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 block mb-0.5">
                          Observações do Viajante
                        </span>
                        <p className="text-slate-700 dark:text-slate-300 text-xs leading-relaxed">
                          {selectedExpense?.notes || selectedExpense?.items?.[0]?.description}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* -------------------------------------------------------------------------
                      PASSO 4: DECISÃO SOBRE ESTA NOTA (Lado a Lado: Aprovar vs. Reprovar)
                     ------------------------------------------------------------------------- */}
                  <div className="p-3.5 bg-slate-50/80 dark:bg-slate-850/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between pb-1.5 border-b border-slate-200 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-md bg-rose-600 text-white flex items-center justify-center font-black text-xs">
                          4
                        </span>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                          Passo 4: Decisão sobre esta Nota
                        </h4>
                      </div>

                      {/* Status Atual da Nota */}
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-0.5 rounded-full border ${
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
                        <span>{selectedExpense?.verificationStatus || 'Pendente de Conferência'}</span>
                      </span>
                    </div>

                    {/* Dois Botões Lado a Lado: ✓ Aprovar Item e ✕ Reprovar Item */}
                    <div className="grid grid-cols-2 gap-3 pt-0.5">
                      <button
                        type="button"
                        onClick={() => handleSetVerificationStatus('Conferido')}
                        className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer ${
                          selectedExpense?.verificationStatus === 'Conferido'
                            ? 'bg-emerald-700 hover:bg-emerald-600 text-white ring-2 ring-emerald-400'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>✓ Aprovar Item</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsDivergenceDrawerOpen(!isDivergenceDrawerOpen)}
                        className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer ${
                          selectedExpense?.verificationStatus === 'Com divergência' || selectedExpense?.isFlaggedForCorrection
                            ? 'bg-rose-700 hover:bg-rose-600 text-white ring-2 ring-rose-400'
                            : 'bg-rose-600 hover:bg-rose-500 text-white'
                        }`}
                      >
                        <XCircle className="w-4 h-4 shrink-0" />
                        <span>✕ Reprovar Item</span>
                      </button>
                    </div>

                    {/* Campo de Motivo (Aberto apenas se clicar em Reprovar) */}
                    {isDivergenceDrawerOpen && (
                      <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 rounded-xl border border-rose-200 dark:border-rose-900/60 space-y-2.5 animate-in fade-in">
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

                        {/* Botões Rápidos */}
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => setVerificationNoteInput('Valor da nota fiscal diverge do valor lançado no sistema.')}
                            className="px-2 py-0.5 rounded text-[10.5px] font-semibold bg-white dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-900/50 cursor-pointer"
                          >
                            Valor divergente
                          </button>
                          <button
                            type="button"
                            onClick={() => setVerificationNoteInput('Foto do comprovante está ilegível ou cortada. Favor enviar foto nítida.')}
                            className="px-2 py-0.5 rounded text-[10.5px] font-semibold bg-white dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-900/50 cursor-pointer"
                          >
                            Foto ilegível
                          </button>
                          <button
                            type="button"
                            onClick={() => setVerificationNoteInput('Comprovante fiscal ausente. Favor anexar a nota fiscal correspondente.')}
                            className="px-2 py-0.5 rounded text-[10.5px] font-semibold bg-white dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-900/50 cursor-pointer"
                          >
                            Sem comprovante
                          </button>
                          <button
                            type="button"
                            onClick={() => setVerificationNoteInput('Despesa não permitida pela política de viagens da empresa (ex: bebida alcoólica).')}
                            className="px-2 py-0.5 rounded text-[10.5px] font-semibold bg-white dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-900/50 cursor-pointer"
                          >
                            Item proibido
                          </button>
                        </div>

                        <textarea
                          rows={2}
                          required
                          value={verificationNoteInput}
                          onChange={e => setVerificationNoteInput(e.target.value)}
                          placeholder="Ex: O valor total na nota é R$ 78,50, mas foi lançado R$ 98,50. Por favor corrija o valor..."
                          className="w-full text-xs px-3 py-2 rounded-xl border border-rose-300 dark:border-rose-900/60 bg-white dark:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-rose-500"
                        />

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setIsDivergenceDrawerOpen(false)}
                            className="px-3 py-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer"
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
                            className="px-3.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer transition-colors shadow-2xs"
                          >
                            Confirmar Reprovação
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

          {/* =========================================================================
              GAVETA LATERAL (DRAWER) PARA AJUSTE MANUAL DE VALORES (Sobreposta à Direita)
             ========================================================================= */}
          {isManualEditOpen && viewMode === 'conferencia' && (
            <div className="absolute inset-y-0 right-0 z-30 w-full lg:w-[50%] bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
              <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-850/90 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <Edit3 className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Ajuste Manual de Valores (Controladoria)
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Compare diretamente com o comprovante à esquerda antes de salvar.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsManualEditOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveFinanceAdjustment} className="flex-1 flex flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {/* Linha 1: Estabelecimento, CNPJ e Data */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-6">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Estabelecimento
                      </label>
                      <input
                        type="text"
                        required
                        value={editEstablishment}
                        onChange={e => setEditEstablishment(e.target.value)}
                        className="w-full h-9 text-xs px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        CNPJ / Tax ID
                      </label>
                      <input
                        type="text"
                        value={editTaxId || editCnpj}
                        onChange={e => {
                          setEditTaxId(e.target.value);
                          setEditCnpj(e.target.value);
                        }}
                        className="w-full h-9 text-xs font-mono px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Data da Despesa
                      </label>
                      <input
                        type="date"
                        required
                        value={editDate}
                        onChange={e => setEditDate(e.target.value)}
                        className="w-full h-9 text-xs px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                  </div>

                  {/* Linha 2: Moeda na Nota | Valor na Nota | Moeda Operação */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 leading-tight">
                        Moeda na Nota
                      </label>
                      <select
                        value={editReceiptCurrency}
                        onChange={e => setEditReceiptCurrency(e.target.value)}
                        className="w-full h-9 text-xs px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
                      >
                        {CurrencyService.getSupportedCurrencies().map(c => (
                          <option key={c.code} value={c.code}>{c.code}</option>
                        ))}
                      </select>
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
                        className="w-full h-9 text-xs font-mono px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 leading-tight">
                        Moeda Operação
                      </label>
                      <select
                        value={editCurrency}
                        onChange={e => handleCurrencyChange(e.target.value)}
                        className="w-full h-9 text-xs px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
                      >
                        {CurrencyService.getSupportedCurrencies().map(c => (
                          <option key={c.code} value={c.code}>{c.code}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Linha 3: Valor Operação | Taxa Câmbio | Total BRL (R$) * */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 leading-tight">
                        Valor Operação
                      </label>
                      <input
                        type="text"
                        value={editOriginalAmount}
                        onChange={e => handleOriginalAmountChange(e.target.value)}
                        placeholder="0,00"
                        className="w-full h-9 text-xs font-mono font-semibold px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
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
                        className="w-full h-9 text-xs font-mono px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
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
                        className="w-full h-9 text-xs font-bold font-mono px-2.5 rounded-xl border border-rose-300 dark:border-rose-900/60 bg-white dark:bg-slate-950 text-rose-600 dark:text-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                  </div>

                  {/* Linha 4: Forma de Pagamento | Categoria | Nº Documento */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Forma de Pagamento
                      </label>
                      <select
                        value={editPaymentMethod}
                        onChange={e => setEditPaymentMethod(e.target.value as PaymentMethod)}
                        className="w-full h-9 text-xs px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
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
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Categoria
                      </label>
                      <select
                        value={editCategory}
                        onChange={e => setEditCategory(e.target.value as ExpenseCategory)}
                        className="w-full h-9 text-xs px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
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
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Nº Documento / NF
                      </label>
                      <input
                        type="text"
                        value={editReceiptNumber}
                        onChange={e => setEditReceiptNumber(e.target.value)}
                        placeholder="Ex: 0048291"
                        className="w-full h-9 text-xs font-mono px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Justificativa do Ajuste (Registrada em Auditoria) *
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={editFinanceNotes}
                      onChange={e => setEditFinanceNotes(e.target.value)}
                      placeholder="Ex: Valor total ajustado conforme demonstrado na nota fiscal digitalizada."
                      className="w-full text-xs p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>
                </div>

                <div className="px-5 py-3 bg-slate-50 dark:bg-slate-850/90 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsManualEditOpen(false)}
                    className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                  >
                    <Save className="w-3.5 h-3.5" /> Salvar Ajuste
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* =========================================================================
              GAVETA LATERAL (DRAWER) PARA "+ NOVA NOTA" DIRETO DO COCKPIT
             ========================================================================= */}
          {isNewExpenseDrawerOpen && viewMode === 'conferencia' && (
            <div className="absolute inset-y-0 right-0 z-30 w-full lg:w-[50%] bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
              <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-850/90 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <Plus className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Adicionar Nova Nota ao RDV ({rdv.code})
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Inclua uma despesa ou taxa faltante diretamente nesta prestação de contas.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsNewExpenseDrawerOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateNewExpense} className="flex-1 flex flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-6">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Estabelecimento / Descrição *
                      </label>
                      <input
                        type="text"
                        required
                        value={newEstablishment}
                        onChange={e => setNewEstablishment(e.target.value)}
                        placeholder="Ex: Hotel Ibis ou Taxa Embarque"
                        className="w-full h-9 text-xs px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Data *
                      </label>
                      <input
                        type="date"
                        required
                        value={newDate}
                        onChange={e => setNewDate(e.target.value)}
                        className="w-full h-9 text-xs px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Nº Documento / NF
                      </label>
                      <input
                        type="text"
                        value={newReceiptNumber}
                        onChange={e => setNewReceiptNumber(e.target.value)}
                        placeholder="Opcional"
                        className="w-full h-9 text-xs font-mono px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Moeda
                      </label>
                      <select
                        value={newCurrency}
                        onChange={e => handleNewCurrencyChange(e.target.value)}
                        className="w-full h-9 text-xs px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-rose-500"
                      >
                        {CurrencyService.getSupportedCurrencies().map(c => (
                          <option key={c.code} value={c.code}>{c.code}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Valor Original
                      </label>
                      <input
                        type="text"
                        value={newOriginalAmount}
                        onChange={e => handleNewOriginalAmountChange(e.target.value)}
                        placeholder="0,00"
                        className="w-full h-9 text-xs font-mono px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Taxa Câmbio
                      </label>
                      <input
                        type="text"
                        value={newExchangeRate}
                        onChange={e => handleNewExchangeRateChange(e.target.value)}
                        disabled={newCurrency === 'BRL'}
                        className="w-full h-9 text-xs font-mono px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 disabled:opacity-50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-rose-600 dark:text-rose-400 mb-1">
                        Total BRL (R$) *
                      </label>
                      <input
                        type="text"
                        required
                        value={newTotalAmount}
                        onChange={e => setNewTotalAmount(e.target.value)}
                        placeholder="0,00"
                        className="w-full h-9 text-xs font-bold font-mono px-2.5 rounded-xl border border-rose-300 dark:border-rose-900/60 bg-white dark:bg-slate-950 text-rose-600 dark:text-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Forma de Pagamento
                      </label>
                      <select
                        value={newPaymentMethod}
                        onChange={e => setNewPaymentMethod(e.target.value as PaymentMethod)}
                        className="w-full h-9 text-xs px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                      >
                        <option value="Recurso Próprio">Recurso Próprio (Reembolsável)</option>
                        <option value="Cartão Pessoal">Cartão Pessoal (Reembolsável)</option>
                        <option value="VISA final 5945">VISA final 5945</option>
                        <option value="AMEX final 69">AMEX final 69</option>
                        <option value="VISA final 5947">VISA final 5947</option>
                        <option value="Faturado CNPJ">Faturado CNPJ</option>
                        <option value="PIX">PIX</option>
                        <option value="Dinheiro">Dinheiro</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Categoria
                      </label>
                      <select
                        value={newCategory}
                        onChange={e => setNewCategory(e.target.value as ExpenseCategory)}
                        className="w-full h-9 text-xs px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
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
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        CNPJ / Tax ID
                      </label>
                      <input
                        type="text"
                        value={newCnpj}
                        onChange={e => setNewCnpj(e.target.value)}
                        placeholder="Opcional"
                        className="w-full h-9 text-xs font-mono px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                  </div>

                  {/* Foto / Comprovante */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Foto / Comprovante da Nota (Opcional)
                    </label>
                    <input
                      ref={newFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleNewReceiptFile}
                      className="hidden"
                    />
                    {newReceiptImageUrl ? (
                      <div className="relative rounded-xl border border-slate-200 dark:border-slate-700 p-2 bg-slate-50 dark:bg-slate-950 flex items-center gap-3">
                        <img
                          src={newReceiptImageUrl}
                          alt="Prévia do comprovante"
                          className="w-16 h-16 object-cover rounded-lg border border-slate-200 dark:border-slate-700"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Comprovante anexado</p>
                          <p className="text-[11px] text-slate-500">Será vinculado automaticamente à nova nota.</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setNewReceiptImageUrl(undefined)}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                        >
                          Remover
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => newFileInputRef.current?.click()}
                        className="w-full py-4 border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-rose-400 dark:hover:border-rose-600 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer bg-slate-50/50 dark:bg-slate-950/30"
                      >
                        <Upload className="w-4 h-4" />
                        <span>Clique para anexar imagem do comprovante</span>
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Observações
                    </label>
                    <textarea
                      rows={2}
                      value={newNotes}
                      onChange={e => setNewNotes(e.target.value)}
                      placeholder="Ex: Lançamento complementar identificado na conciliação."
                      className="w-full text-xs p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>
                </div>

                <div className="px-5 py-3 bg-slate-50 dark:bg-slate-850/90 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsNewExpenseDrawerOpen(false)}
                    className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" /> Incluir Nota
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* --- Rodapé Fixo Compacto --- */}
        {viewMode === 'conferencia' && (
          <div className="bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0">
            {/* Totais Compactos à Esquerda e Botões Finais à Direita */}
            <div className="py-2.5 px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3">
              {/* 3 cards de totais bem compactos (py-1.5 px-3) */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs">
                {/* Total Aprovado */}
                <div className="bg-white dark:bg-slate-800 py-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center gap-2 shadow-2xs">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Total Aprovado:</span>
                  <span className="text-xs font-black font-mono text-emerald-600 dark:text-emerald-400">
                    R$ {totalAprovado.toFixed(2)}
                  </span>
                </div>

                {/* Total Reprovado */}
                <div className="bg-white dark:bg-slate-800 py-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center gap-2 shadow-2xs">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Total Reprovado:</span>
                  <span className="text-xs font-black font-mono text-rose-600 dark:text-rose-400">
                    R$ {totalReprovado.toFixed(2)}
                  </span>
                </div>

                {/* Saldo a Reembolsar / Devolver */}
                <div className="bg-white dark:bg-slate-800 py-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center gap-2 shadow-2xs">
                  <span className="text-[10px] uppercase font-bold text-slate-400">
                    {(auditFb?.finalBalance || 0) >= 0 ? 'A Reembolsar:' : 'A Devolver:'}
                  </span>
                  <span className={`text-xs font-black font-mono ${(auditFb?.finalBalance || 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                    R$ {Math.abs(auditFb?.finalBalance || 0).toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Botões de Decisão Alinhados à Direita */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode('devolver')}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 text-xs font-bold border border-amber-200 dark:border-amber-800/80 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>Devolver RDV</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!isAllVerified) {
                      toast({
                        type: 'warning',
                        title: 'Conferência Incompleta',
                        description: `Existem ${rdvExpenses.length - verifiedCount} despesa(s) ainda não conferidas neste RDV. Todas as notas devem ser conferidas antes da finalização.`
                      });
                      return;
                    }
                    setShowConfirmApproval(true);
                  }}
                  disabled={!isAllVerified}
                  className={`px-4 py-1.5 rounded-xl font-bold text-xs shadow-xs flex items-center gap-1.5 transition-all ${
                    isAllVerified
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-60'
                  }`}
                  title={isAllVerified ? 'Finalizar e homologar RDV conferido' : 'Confira todas as notas para habilitar a finalização'}
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>Finalizar e Homologar RDV</span>
                </button>
              </div>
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

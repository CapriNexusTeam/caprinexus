export type ExpenseCategory =
  | 'Passagens'
  | 'Hospedagem'
  | 'Alimentação'
  | 'Transporte'
  | 'Combustível'
  | 'Pedágios'
  | 'Pedágio'
  | 'Estacionamento'
  | 'Despesas operacionais'
  | 'Outras despesas'
  | 'Outros';

export type PaymentMethod =
  | 'VISA final 5945'
  | 'AMEX final 69'
  | 'VISA final 5947'
  | 'Faturado CNPJ'
  | 'Recurso Próprio'
  | 'Cartão Corporativo — VISA final 5945'
  | 'Cartão Corporativo — AMEX final 69'
  | 'Cartão Corporativo — VISA final 5947'
  | 'Cartão Corporativo'
  | 'Cartão Pessoal'
  | 'PIX'
  | 'Dinheiro'
  | 'Faturado pela Empresa'
  | 'Outro';

export const EXPENSE_CATEGORY_OPTIONS: ExpenseCategory[] = [
  'Passagens',
  'Hospedagem',
  'Alimentação',
  'Transporte',
  'Combustível',
  'Pedágios',
  'Estacionamento',
  'Outros',
];

export function normalizeExpenseCategory(cat?: ExpenseCategory): ExpenseCategory {
  if (cat === 'Despesas operacionais' || cat === 'Outras despesas') return 'Outros';
  if (cat === 'Pedágio') return 'Pedágios';
  return cat || 'Alimentação';
}

export const PAYMENT_METHOD_OPTIONS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'Recurso Próprio', label: 'Recurso Próprio (Reembolsável)' },
  { value: 'Cartão Corporativo — VISA final 5945', label: 'Cartão Corporativo — VISA final 5945' },
  { value: 'Cartão Corporativo — AMEX final 69', label: 'Cartão Corporativo — AMEX final 69' },
  { value: 'Cartão Corporativo — VISA final 5947', label: 'Cartão Corporativo — VISA final 5947' },
  { value: 'Faturado CNPJ', label: 'Faturado CNPJ' },
  { value: 'PIX', label: 'PIX' },
  { value: 'Dinheiro', label: 'Dinheiro' },
];

export const LEGACY_PAYMENT_METHOD_LABELS: Partial<Record<PaymentMethod, string>> = {
  'Cartão Pessoal': 'Cartão Pessoal (Reembolsável — Histórico)',
  'VISA final 5945': 'VISA final 5945 (Histórico)',
  'AMEX final 69': 'AMEX final 69 (Histórico)',
  'VISA final 5947': 'VISA final 5947 (Histórico)',
  'Cartão Corporativo': 'Cartão Corporativo (Histórico)',
  'Faturado pela Empresa': 'Faturado pela Empresa (Histórico)',
  'Outro': 'Outro (Histórico)',
};

export type RDVStatus =
  | 'Em preenchimento'
  | 'Aguardando aprovação'
  | 'Aprovado pelo gestor'
  | 'Em conferência financeira'
  | 'Devolvido para correção'
  | 'Finalizado'
  | 'Cancelado'
  | 'Rascunho'
  | 'Em Análise'
  | 'Devolvido para Correção'
  | 'Aprovado'
  | 'Rejeitado'
  | 'Reembolsado';

export interface ExpenseItem {
  id: string;
  description: string;
  quantity: number;
  unitMeasure?: string; // UN, UND, PC, KG, L, LT, DIARIA, HORA, etc.
  unitPrice: number;
  totalPrice: number;
}

export interface FieldConfidence {
  overall: number; // 0 to 1
  establishment?: number;
  cnpj?: number;
  receiptNumber?: number;
  date?: number;
  amount?: number;
  subtotal?: number;
  taxAmount?: number;
  discountAmount?: number;
  shippingAmount?: number;
  items?: number;
  fiscalKey?: number;
  currency?: number;
}

export interface ReceiptTechnicalLog {
  timestamp: string;
  level: 'INFO' | 'WARN' | 'ERROR';
  stage: 'UPLOAD' | 'OCR_EXTRACTION' | 'FIELD_PARSING' | 'VALIDATION' | 'DUPLICATE_CHECK';
  message: string;
  details?: string;
}

export interface FinancialReconciliation {
  itemsSum: number;
  subtotal?: number;
  taxAmount?: number;
  discountAmount?: number;
  shippingAmount?: number;
  otherExpensesAmount?: number;
  calculatedTotal: number;
  declaredTotal: number;
  difference: number;
  isBalanced: boolean;
  explanation?: string;
  itemMathDiscrepancies: {
    itemIndex: number;
    description: string;
    quantity: number;
    unitPrice: number;
    calculatedTotal: number;
    declaredTotal: number;
    diff: number;
  }[];
}

export interface ReceiptValidationSummary {
  documentReceived: {
    fileName: string;
    format: string;
    mimeType: string;
    fileSizeBytes?: number;
    qualityLabel: 'Alta (Digital / Nítida)' | 'Média (Foto Celular)' | 'Baixa Qualidade' | 'Parcialmente Ilegível';
  };
  identifiedFields: {
    key: string;
    label: string;
    value: string;
    confidence: number;
  }[];
  unidentifiedFields: {
    key: string;
    label: string;
    reason: string;
  }[];
  fieldsRequiringReview: {
    key: string;
    label: string;
    currentValue?: string;
    reason: string;
    severity: 'warning' | 'error';
  }[];
  amountDivergence: {
    hasDivergence: boolean;
    itemsSum: number;
    declaredTotal: number;
    difference: number;
    message?: string;
  };
  financialReconciliation?: FinancialReconciliation;
  duplicateCheck: {
    isDuplicate: boolean;
    reason?: string;
    matchedExpenseId?: string;
  };
  overallStatus: 'VALIDADO' | 'REVISAO_NECESSARIA' | 'PARCIAL_BAIXA_QUALIDADE' | 'DUPLICADO' | 'FALHA' | 'PROCESSANDO';
  overallStatusLabel: string;
  technicalLogs: ReceiptTechnicalLog[];
}

export type VerificationStatus =
  | 'Pendente'
  | 'Conferido'
  | 'Com divergência'
  | 'Documento ausente'
  | 'Documento ilegível'
  | 'Necessita de esclarecimento';

export interface Expense {
  id: string;
  rdvId?: string; // Optional if expense is unassigned / avulsa
  establishment: string;
  cnpj?: string;
  receiptNumber?: string;
  series?: string;
  address?: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM
  totalAmount: number;
  subtotal?: number;
  taxAmount?: number;
  discountAmount?: number;
  shippingAmount?: number;
  otherExpensesAmount?: number;
  category: ExpenseCategory;
  paymentMethod: PaymentMethod;
  isFiscalDocument: boolean; // NFC-e, SAT, NF-e vs simple receipt
  fiscalKey?: string; // 44 digit Brazilian fiscal access key
  items: ExpenseItem[];
  receiptImageUrl?: string;
  receiptThumbnail?: string;
  confidence?: FieldConfidence;
  policyViolations?: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
  isDuplicateWarning?: boolean;
  manuallyEditedByFinance?: boolean;
  financeEditedAt?: string;
  financeEditedBy?: string;
  financeEditNote?: string;
  isFlaggedForCorrection?: boolean;
  currency?: string; // BRL, USD, EUR, GBP, JPY, CHF, CNY, MXN, ARS, etc.
  currencySymbol?: string;
  receiptCurrency?: string; // Moeda indicada fisicamente na nota/comprovante
  receiptAmount?: number; // Valor original impresso na nota/comprovante
  issuingCountry?: string; // País de emissão do documento fiscal
  originalAmount?: number;
  exchangeRate?: number; // Taxa de conversão para BRL utilizada
  exchangeRateDate?: string; // Data de referência da cotação
  convertedAmountBrl?: number; // Valor convertido em BRL
  isForeignCurrency?: boolean; // Se a nota fiscal está em moeda estrangeira
  taxId?: string; // CNPJ, CPF, VAT, RFC, EIN, TIN
  verificationStatus?: VerificationStatus;
  verificationNote?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  cardReconciled?: boolean;
  cardReconciledAt?: string;
  cardReconciledBy?: string;
  userId?: string;
  userEmail?: string;
  userName?: string;
}

export interface MileageRecord {
  id: string;
  rdvId: string;
  date: string;
  origin: string;
  destination: string;
  purpose: string;
  startKm?: number;
  endKm?: number;
  distanceKm: number;
  ratePerKm: number;
  totalAmount: number;
  notes?: string;
  cardReconciled?: boolean;
  cardReconciledAt?: string;
  cardReconciledBy?: string;
  userId?: string;
  userEmail?: string;
  userName?: string;
}

export interface AuditHistoryItem {
  id: string;
  date: string;
  user: string;
  role: string;
  action: string;
  comment?: string;
  relatedExpenseId?: string;
  relatedExpenseEstablishment?: string;
  previousStatus?: RDVStatus;
  newStatus?: RDVStatus;
}

export interface CorrectionRequest {
  requestedAt: string;
  requestedBy: string;
  reason: string;
  instructions: string;
  relatedExpenseId?: string;
  relatedExpenseName?: string;
}

export interface RDVParticipant {
  id?: string;
  name: string;
  email: string;
  department?: string;
  role?: string;
  joinedAt?: string;
  isCreator?: boolean;
}

export interface RDVReport {
  id: string;
  code: string; // e.g., RDV-2026-004
  title: string;
  destination: string;
  purpose: string;
  employeeName: string;
  employeeEmail: string;
  department: string;
  costCenter?: string;
  project?: string;
  departureDate: string; // YYYY-MM-DD
  returnDate: string; // YYYY-MM-DD
  status: RDVStatus;
  advanceAmount: number; // Adiantamento recebido em R$
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
  approvedAt?: string;
  approvedBy?: string;
  reviewerName?: string;
  history: AuditHistoryItem[];
  notes?: string;
  correctionRequest?: CorrectionRequest;
  participants?: RDVParticipant[];
  managerApprover?: string;
  route?: string;
  pixKey?: string;
  reimbursementStatus?: 'Pendente' | 'Pago' | 'Não Reembolsável' | 'Devolução Solicitada';
  reimbursementDate?: string;
  isReconciled?: boolean;
  corporateCardTotals?: {
    visa5945: number;
    amex69: number;
    visa5947: number;
    faturadoCnpj: number;
    recursoProprio: number;
  };
  financialBreakdown?: {
    totalExpenses: number;
    totalVisa5945: number;
    totalAmex69: number;
    totalVisa5947: number;
    totalFaturadoCnpj: number;
    totalRecursoProprio: number;
    totalReimbursable: number;
    advanceAmount: number;
    finalBalance: number;
    refundDue?: number;
    additionalReimbursementDue?: number;
  };
  // Computed values
  totalExpenses?: number;
  totalMileage?: number;
  netBalance?: number; // (totalExpenses + totalMileage) - advanceAmount (>0 to reimburse, <0 to refund)
}

export interface CompanyPolicy {
  maxDailyMeal: number; // e.g. R$ 90.00
  maxHotelDaily: number; // e.g. R$ 380.00
  ratePerKm: number; // e.g. R$ 1.25
  requireFiscalDocAbove: number; // e.g. R$ 50.00
  allowAlcohol: boolean;
  costCenters: string[];
  departments: string[];
}

export interface ExtractedReceiptData {
  establishment: string;
  cnpj?: string;
  taxId?: string;
  receiptNumber?: string;
  series?: string;
  address?: string;
  date: string;
  time?: string;
  totalAmount: number;
  amountIdentified?: boolean;
  subtotal?: number;
  taxAmount?: number;
  discountAmount?: number;
  shippingAmount?: number;
  otherExpensesAmount?: number;
  currency?: string;
  currencySymbol?: string;
  issuingCountry?: string;
  originalAmount?: number;
  exchangeRate?: number;
  exchangeRateDate?: string;
  convertedAmountBrl?: number;
  isForeignCurrency?: boolean;
  category: ExpenseCategory;
  paymentMethod?: PaymentMethod;
  isFiscalDocument: boolean;
  fiscalKey?: string;
  items: ExpenseItem[];
  confidence: FieldConfidence;
  extractedText?: string;
  notes?: string;
  additionalInfo?: string;
  rawJson?: any;
  detectedLanguage?: string;
  validationSummary?: ReceiptValidationSummary;
  technicalLogs?: ReceiptTechnicalLog[];
}


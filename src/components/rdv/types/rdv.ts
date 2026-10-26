export type ExpenseCategory =
  | 'Alimentação'
  | 'Hospedagem'
  | 'Transporte'
  | 'Combustível'
  | 'Pedágio'
  | 'Estacionamento'
  | 'Outros';

export type PaymentMethod =
  | 'Cartão Corporativo'
  | 'Cartão Pessoal'
  | 'PIX'
  | 'Dinheiro'
  | 'Faturado pela Empresa'
  | 'Outro';

export type RDVStatus =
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
  unitPrice: number;
  totalPrice: number;
}

export interface FieldConfidence {
  overall: number; // 0 to 1
  establishment?: number;
  cnpj?: number;
  date?: number;
  amount?: number;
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
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM
  totalAmount: number;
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
  currency?: string; // BRL, USD, EUR, GBP, JPY, etc.
  taxId?: string; // CNPJ, CPF, VAT, RFC, EIN, TIN
  originalAmount?: number;
  verificationStatus?: VerificationStatus;
  verificationNote?: string;
  verifiedBy?: string;
  verifiedAt?: string;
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
  date: string;
  time?: string;
  totalAmount: number;
  currency?: string;
  originalAmount?: number;
  category: ExpenseCategory;
  paymentMethod?: PaymentMethod;
  isFiscalDocument: boolean;
  fiscalKey?: string;
  items: ExpenseItem[];
  confidence: FieldConfidence;
  extractedText?: string;
  notes?: string;
  rawJson?: any;
  detectedLanguage?: string;
}


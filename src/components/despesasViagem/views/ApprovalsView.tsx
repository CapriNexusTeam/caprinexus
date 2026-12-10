import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Undo2,
  Eye,
  Calendar,
  User,
  Users,
  DollarSign,
  FileText,
  Search,
  Download,
  Clock,
  AlertCircle,
  BadgeAlert,
  CreditCard,
  Coins,
  ChevronDown,
  ChevronUp,
  RotateCcw
} from 'lucide-react';
import { RDVReport, Expense, MileageRecord } from '../types/rdv';
import { calculateRDVFinancials, ActiveUser, StorageService } from '../services/storage';
import { CurrencyService } from '../services/currencyService';
import {
  exportConsolidatedReportToCSV,
  downloadConsolidatedReportPDF
} from '../services/exportService';
import { useToast } from '../components/Toast';

function formatDateBR(raw?: string): string {
  if (!raw) return '--/--/----';
  const trimmed = String(raw).trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) return trimmed;
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? trimmed : parsed.toLocaleDateString('pt-BR');
}

interface ApprovalsViewProps {
  rdvs: RDVReport[];
  expenses: Expense[];
  mileage: MileageRecord[];
  activeUser?: ActiveUser;
  onSelectRDV: (rdvId: string) => void;
  onOpenAuditCockpit: (rdv: RDVReport) => void;
}

export const ApprovalsView: React.FC<ApprovalsViewProps> = ({
  rdvs,
  expenses,
  mileage,
  activeUser,
  onSelectRDV,
  onOpenAuditCockpit
}) => {
  const { toast } = useToast();

  // Search, Filters & Sorting state
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('Em Análise');
  const [travelerFilter, setTravelerFilter] = useState<string>('todos');
  const [paymentFilter, setPaymentFilter] = useState<string>('todos');
  const [sortOption, setSortOption] = useState<string>('data_desc');
  const [isCorporateCardsExpanded, setIsCorporateCardsExpanded] = useState<boolean>(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState<boolean>(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isExportMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setIsExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isExportMenuOpen]);

  // Security guard: acesso exclusivo aos perfis autorizados (Administrador e Financeiro)
  if (!StorageService.canAuditRDV(activeUser)) {
    return (
      <div className="max-w-md mx-auto my-16 p-8 bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-900/60 rounded-2xl text-center shadow-xl space-y-4">
        <div className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-950/80 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Acesso Exclusivo à Auditoria Financeira</h2>
        <p className="text-xs text-slate-500 dark:text-slate-300">
          A fila de aprovação e auditoria financeira é restrita aos perfis Financeiro e Administrador.
        </p>
      </div>
    );
  }

  // Precompute financials for all reports
  const computedRdvs = useMemo(() => {
    return rdvs.map(r => calculateRDVFinancials(r, expenses, mileage));
  }, [rdvs, expenses, mileage]);

  // Grouped datasets for KPI cards
  const pendingRdvs = useMemo(() => computedRdvs.filter(r => r.status === 'Em Análise'), [computedRdvs]);
  const returnedRdvs = useMemo(() => computedRdvs.filter(r => r.status === 'Devolvido para Correção'), [computedRdvs]);
  const approvedRdvs = useMemo(() => computedRdvs.filter(r => r.status === 'Aprovado' || r.status === 'Reembolsado'), [computedRdvs]);

  // Reports with issues (divergence, flagged for correction or policy violations)
  const pendenciasRdvs = useMemo(() => {
    return computedRdvs.filter(r => {
      const rdvExps = expenses.filter(e => e.rdvId === r.id);
      const hasDivergence = rdvExps.some(e =>
        e.verificationStatus === 'Com divergência' ||
        e.verificationStatus === 'Documento ausente' ||
        e.verificationStatus === 'Documento ilegível' ||
        e.isFlaggedForCorrection
      );
      const hasPolicyViolations = rdvExps.some(e => e.policyViolations && e.policyViolations.length > 0);
      return hasDivergence || hasPolicyViolations || r.status === 'Devolvido para Correção';
    });
  }, [computedRdvs, expenses]);

  // Real financial aggregates
  const totalPendingAmount = useMemo(() => {
    return pendingRdvs.reduce((acc, r) => acc + (r.totalExpenses || 0) + (r.totalMileage || 0), 0);
  }, [pendingRdvs]);

  const totalAdvanceToReconcile = useMemo(() => {
    return pendingRdvs.reduce((acc, r) => acc + (r.advanceAmount || 0), 0);
  }, [pendingRdvs]);

  const totalNetReimbursement = useMemo(() => {
    return pendingRdvs.reduce((acc, r) => acc + Math.max(0, r.netBalance || 0), 0);
  }, [pendingRdvs]);

  // Unique list of travelers for filter dropdown
  const uniqueTravelers = useMemo(() => {
    const map = new Map<string, { email: string; name: string }>();
    rdvs.forEach(r => {
      if (r.employeeEmail && !map.has(r.employeeEmail)) {
        map.set(r.employeeEmail, { email: r.employeeEmail, name: r.employeeName });
      }
    });
    return Array.from(map.values());
  }, [rdvs]);

  // Filter and sort reports
  const filteredAndSortedRdvs = useMemo(() => {
    let result = computedRdvs.filter(r => {
      if (statusFilter === 'pendencias') {
        if (!pendenciasRdvs.some(p => p.id === r.id)) return false;
      } else if (statusFilter !== 'todos' && r.status !== statusFilter) {
        return false;
      }

      if (travelerFilter !== 'todos' && r.employeeEmail !== travelerFilter) {
        return false;
      }

      if (paymentFilter !== 'todos') {
        const rdvExps = expenses.filter(e => e.rdvId === r.id);
        const matchesPayment = rdvExps.some(e => {
          const pm = e.paymentMethod || '';
          if (paymentFilter === 'visa_5945') {
            return pm.includes('5945') || pm.includes('VISA');
          }
          if (paymentFilter === 'amex_69') {
            return pm.includes('69') || pm.includes('AMEX');
          }
          if (paymentFilter === 'pessoal') {
            return pm === 'Cartão Pessoal';
          }
          if (paymentFilter === 'outros') {
            return pm === 'PIX' || pm === 'Dinheiro' || pm === 'Faturado pela Empresa';
          }
          return true;
        });
        if (!matchesPayment) return false;
      }

      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchesCode = r.code.toLowerCase().includes(term);
        const matchesTitle = r.title.toLowerCase().includes(term);
        const matchesEmp = r.employeeName.toLowerCase().includes(term);
        const matchesDest = r.destination.toLowerCase().includes(term);
        const matchesCc = (r.costCenter || '').toLowerCase().includes(term);
        if (!matchesCode && !matchesTitle && !matchesEmp && !matchesDest && !matchesCc) {
          return false;
        }
      }

      return true;
    });

    result.sort((a, b) => {
      if (sortOption === 'data_desc') {
        const dateA = a.submittedAt || a.createdAt;
        const dateB = b.submittedAt || b.createdAt;
        return new Date(dateB).getTime() - new Date(dateA).getTime();
      }
      if (sortOption === 'data_asc') {
        const dateA = a.submittedAt || a.createdAt;
        const dateB = b.submittedAt || b.createdAt;
        return new Date(dateA).getTime() - new Date(dateB).getTime();
      }
      if (sortOption === 'valor_desc') {
        const valA = (a.totalExpenses || 0) + (a.totalMileage || 0);
        const valB = (b.totalExpenses || 0) + (b.totalMileage || 0);
        return valB - valA;
      }
      if (sortOption === 'valor_asc') {
        const valA = (a.totalExpenses || 0) + (a.totalMileage || 0);
        const valB = (b.totalExpenses || 0) + (b.totalMileage || 0);
        return valA - valB;
      }
      if (sortOption === 'urgencia') {
        const hasIssueA = pendenciasRdvs.some(p => p.id === a.id) ? 1 : 0;
        const hasIssueB = pendenciasRdvs.some(p => p.id === b.id) ? 1 : 0;
        return hasIssueB - hasIssueA;
      }
      if (sortOption === 'viajante') {
        return a.employeeName.localeCompare(b.employeeName);
      }
      return 0;
    });

    return result;
  }, [computedRdvs, statusFilter, travelerFilter, paymentFilter, searchTerm, sortOption, pendenciasRdvs, expenses]);

  // Multi-Currency Breakdown (Agrupamento por moeda sem somar moedas diferentes nominalmente; consolidação estrita em BRL)
  const currencyBreakdown = useMemo(() => {
    const relevantExpenses = expenses.filter(e => filteredAndSortedRdvs.some(r => r.id === e.rdvId));
    const map = new Map<string, { currency: string; symbol: string; nominalTotal: number; brlTotal: number; count: number }>();

    relevantExpenses.forEach(e => {
      const cur = (e.currency || 'BRL').toUpperCase();
      const meta = CurrencyService.getCurrencyMeta(cur);
      const nominal = (e.originalAmount && e.originalAmount > 0) ? e.originalAmount : e.totalAmount;
      const brl = e.totalAmount || 0;
      const current = map.get(cur) || {
        currency: cur,
        symbol: meta.symbol,
        nominalTotal: 0,
        brlTotal: 0,
        count: 0
      };
      current.nominalTotal += nominal;
      current.brlTotal += brl;
      current.count += 1;
      map.set(cur, current);
    });

    return Array.from(map.values()).sort((a, b) => b.brlTotal - a.brlTotal);
  }, [filteredAndSortedRdvs, expenses]);

  // Corporate Card Breakdown (Identificação individual: VISA final 5945 vs AMEX final 69)
  const corporateCardBreakdown = useMemo(() => {
    const relevantExpenses = expenses.filter(e => filteredAndSortedRdvs.some(r => r.id === e.rdvId));
    let visa5945Total = 0;
    let visa5945Count = 0;
    let amex69Total = 0;
    let amex69Count = 0;
    let personalTotal = 0;
    let personalCount = 0;
    let otherTotal = 0;
    let otherCount = 0;

    relevantExpenses.forEach(e => {
      const pm = e.paymentMethod || '';
      const brl = e.totalAmount || 0;
      if (pm.includes('5945') || pm.includes('VISA')) {
        visa5945Total += brl;
        visa5945Count += 1;
      } else if (pm.includes('69') || pm.includes('AMEX')) {
        amex69Total += brl;
        amex69Count += 1;
      } else if (pm === 'Cartão Pessoal') {
        personalTotal += brl;
        personalCount += 1;
      } else {
        otherTotal += brl;
        otherCount += 1;
      }
    });

    return {
      visa5945Total,
      visa5945Count,
      amex69Total,
      amex69Count,
      personalTotal,
      personalCount,
      otherTotal,
      otherCount
    };
  }, [filteredAndSortedRdvs, expenses]);

  const handleExportConsolidatedCsv = () => {
    exportConsolidatedReportToCSV(filteredAndSortedRdvs, expenses, mileage);
    toast({
      type: 'success',
      title: 'Exportação Concluída',
      description: `${filteredAndSortedRdvs.length} relatórios consolidados exportados para CSV.`
    });
  };

  const statusColors: Record<string, string> = {
    Rascunho: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    'Em Análise': 'bg-amber-50 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-700/80',
    'Devolvido para Correção': 'bg-rose-50 dark:bg-rose-950/90 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-700 font-bold',
    Aprovado: 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-700/80',
    Rejeitado: 'bg-rose-50 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    Reembolsado: 'bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-700/80'
  };

  return (
    <div className="space-y-3.5 sm:space-y-4 animate-in fade-in pb-12">
      {/* 1. 5 Cards de Indicadores (KPIs) Equilibrados e Clicáveis */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* KPI 1: Aguardando Análise */}
        <button
          type="button"
          onClick={() => setStatusFilter('Em Análise')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer bg-white dark:bg-slate-900/90 shadow-xs flex flex-col justify-between gap-2.5 ${
            statusFilter === 'Em Análise'
              ? 'border-amber-500/70 ring-1 ring-amber-500/30 bg-amber-50/40 dark:bg-amber-950/20'
              : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 text-amber-500" />
            </span>
            <span className="text-[11px] uppercase font-bold tracking-wider text-slate-600 dark:text-slate-400 leading-tight">
              AGUARDANDO ANÁLISE
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white leading-none">
              {pendingRdvs.length}
            </div>
            <div className="text-sm font-medium text-slate-600 dark:text-slate-300 tabular-nums mt-1">
              R$ {pendingRdvs.reduce((acc, r) => acc + (r.totalExpenses || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </button>

        {/* KPI 2: Em Correção */}
        <button
          type="button"
          onClick={() => setStatusFilter('Devolvido para Correção')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer bg-white dark:bg-slate-900/90 shadow-xs flex flex-col justify-between gap-2.5 ${
            statusFilter === 'Devolvido para Correção'
              ? 'border-rose-500/70 ring-1 ring-rose-500/30 bg-rose-50/40 dark:bg-rose-950/20'
              : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-rose-500/15 border border-rose-500/25 flex items-center justify-center shrink-0">
              <Undo2 className="w-4 h-4 text-rose-500" />
            </span>
            <span className="text-[11px] uppercase font-bold tracking-wider text-slate-600 dark:text-slate-400 leading-tight">
              EM CORREÇÃO
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400 leading-none">
              {returnedRdvs.length}
            </div>
            <div className="text-sm font-medium text-slate-600 dark:text-slate-300 tabular-nums mt-1">
              R$ {returnedRdvs.reduce((acc, r) => acc + (r.totalExpenses || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </button>

        {/* KPI 3: Com Pendências */}
        <button
          type="button"
          onClick={() => setStatusFilter('pendencias')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer bg-white dark:bg-slate-900/90 shadow-xs flex flex-col justify-between gap-2.5 ${
            statusFilter === 'pendencias'
              ? 'border-orange-500/70 ring-1 ring-orange-500/30 bg-orange-50/40 dark:bg-orange-950/20'
              : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-orange-500/15 border border-orange-500/25 flex items-center justify-center shrink-0">
              <BadgeAlert className="w-4 h-4 text-orange-500" />
            </span>
            <span className="text-[11px] uppercase font-bold tracking-wider text-slate-600 dark:text-slate-400 leading-tight">
              COM PENDÊNCIAS
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold tabular-nums text-orange-600 dark:text-orange-400 leading-none">
              {pendenciasRdvs.length}
            </div>
            <div className="text-sm font-medium text-slate-600 dark:text-slate-300 tabular-nums mt-1">
              R$ {pendenciasRdvs.reduce((acc, r) => acc + (r.totalExpenses || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </button>

        {/* KPI 4: Aprovados */}
        <button
          type="button"
          onClick={() => setStatusFilter('Aprovado')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer bg-white dark:bg-slate-900/90 shadow-xs flex flex-col justify-between gap-2.5 ${
            statusFilter === 'Aprovado'
              ? 'border-emerald-500/70 ring-1 ring-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20'
              : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            </span>
            <span className="text-[11px] uppercase font-bold tracking-wider text-slate-600 dark:text-slate-400 leading-tight">
              APROVADOS
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 leading-none">
              {approvedRdvs.length}
            </div>
            <div className="text-sm font-medium text-slate-600 dark:text-slate-300 tabular-nums mt-1">
              R$ {approvedRdvs.reduce((acc, r) => acc + (r.totalExpenses || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </button>

        {/* KPI 5: Reembolso Pendente */}
        <button
          type="button"
          onClick={() => setStatusFilter('Em Análise')}
          className="col-span-2 md:col-span-3 lg:col-span-1 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-rose-400/60 dark:hover:border-rose-500/50 text-left transition-all cursor-pointer bg-white dark:bg-slate-900/90 shadow-xs flex flex-col justify-between gap-2.5"
        >
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-rose-500/15 border border-rose-500/25 flex items-center justify-center shrink-0">
              <DollarSign className="w-4 h-4 text-rose-500" />
            </span>
            <span className="text-[11px] uppercase font-bold tracking-wider text-slate-600 dark:text-slate-400 leading-tight">
              REEMBOLSO PENDENTE
            </span>
          </div>
          <div>
            <div className="text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400 leading-none">
              R$ {totalNetReimbursement.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="text-sm font-medium text-slate-600 dark:text-slate-300 tabular-nums mt-1">
              Adiant.: R$ {totalAdvanceToReconcile.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </button>
      </div>

      {/* 2. Acordeão: Consolidação Financeira por Moeda e Cartão Corporativo (Recolhido por padrão) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden">
        <button
          type="button"
          onClick={() => setIsCorporateCardsExpanded(prev => !prev)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-850/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Coins className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Ver Consolidação de Cartões e Câmbio
            </span>
            <span className="text-[10px] text-slate-400 hidden sm:inline">
              · VISA final 5945, AMEX final 69 e moedas estrangeiras
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-semibold shrink-0">
            <span>{isCorporateCardsExpanded ? 'Recolher' : 'Expandir'}</span>
            {isCorporateCardsExpanded ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </div>
        </button>

        {isCorporateCardsExpanded && (
          <div className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-3 animate-in fade-in">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
              {/* Cartões Corporativos Individuais */}
              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/80">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      VISA final 5945
                    </span>
                    <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                      {corporateCardBreakdown.visa5945Count} notas
                    </span>
                  </div>
                  <div className="text-lg font-black text-blue-900 dark:text-blue-200 font-mono">
                    R$ {corporateCardBreakdown.visa5945Total.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div className="text-[10px] text-blue-600/80 dark:text-blue-400/80 mt-0.5">
                    Cartão Corporativo Principal
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-sky-50/70 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/80">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                      AMEX final 69
                    </span>
                    <span className="text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                      {corporateCardBreakdown.amex69Count} notas
                    </span>
                  </div>
                  <div className="text-lg font-black text-sky-900 dark:text-sky-200 font-mono">
                    R$ {corporateCardBreakdown.amex69Total.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div className="text-[10px] text-sky-600/80 dark:text-sky-400/80 mt-0.5">
                    Cartão Corporativo Internacional
                  </div>
                </div>
              </div>

              {/* Segregação por Moeda */}
              <div className="lg:col-span-6 p-3 rounded-xl bg-slate-50 dark:bg-slate-850/60 border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-600 dark:text-slate-400 block mb-1.5">
                  Valores Originais por Moeda (Sem Mistura Nominal)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {currencyBreakdown.map(item => (
                    <div
                      key={item.currency}
                      className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-mono flex items-center gap-1.5 shadow-2xs"
                    >
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {item.currency}:
                      </span>
                      <span className="text-slate-600 dark:text-slate-300">
                        {item.symbol} {item.currency === 'JPY' ? Math.round(item.nominalTotal).toLocaleString('pt-BR') : item.nominalTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      {item.currency !== 'BRL' && (
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold text-[10px]">
                          (R$ {item.brlTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                        </span>
                      )}
                    </div>
                  ))}
                  {currencyBreakdown.length === 0 && (
                    <span className="text-xs text-slate-400">Nenhuma despesa para exibir</span>
                  )}
                </div>
                <div className="text-[10px] text-slate-400 mt-2">
                  Cartão Pessoal Reembolsável: <strong className="text-slate-700 dark:text-slate-300">R$ {corporateCardBreakdown.personalTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong> ({corporateCardBreakdown.personalCount} notas)
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. Barra de Busca e Filtros Alinhada */}
      <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-3 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-2.5">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
          {/* Universal Search Input */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Buscar RDV, viajante, cidade..."
              className="w-full h-9 text-xs pl-8 pr-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-rose-500/30 focus:border-rose-500 transition-all"
            />
          </div>

          {/* Traveler Filter */}
          <div className="w-full lg:w-[190px]">
            <select
              value={travelerFilter}
              onChange={e => setTravelerFilter(e.target.value)}
              className="w-full h-9 text-xs px-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-500/30 cursor-pointer"
            >
              <option value="todos">Todos os Viajantes</option>
              {uniqueTravelers.map(t => (
                <option key={t.email} value={t.email}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          {/* Sort By */}
          <div className="w-full lg:w-[190px]">
            <select
              value={sortOption}
              onChange={e => setSortOption(e.target.value)}
              className="w-full h-9 text-xs px-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-500/30 cursor-pointer font-medium"
            >
              <option value="data_desc">Data Envio (Recentes)</option>
              <option value="data_asc">Data Envio (Antigos)</option>
              <option value="valor_desc">Valor Total (Maior)</option>
              <option value="valor_asc">Valor Total (Menor)</option>
              <option value="urgencia">Prioridade / Pendências</option>
              <option value="viajante">Viajante (A-Z)</option>
            </select>
          </div>

          {/* Dropdown Compacto Exportar + Limpar Filtros */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => setIsExportMenuOpen(prev => !prev)}
                className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
                aria-expanded={isExportMenuOpen}
                aria-haspopup="menu"
              >
                <Download className="w-3.5 h-3.5 text-rose-500" />
                <span>Exportar</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {isExportMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-36 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl py-1 z-30"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsExportMenuOpen(false);
                      downloadConsolidatedReportPDF(filteredAndSortedRdvs, expenses, mileage);
                      toast({
                        type: 'success',
                        title: 'Download Concluído',
                        description: `${filteredAndSortedRdvs.length} relatórios consolidados baixados em PDF.`
                      });
                    }}
                    className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-rose-500" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsExportMenuOpen(false);
                      handleExportConsolidatedCsv();
                    }}
                    className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-500" />
                    <span>CSV</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('todos');
                setPaymentFilter('todos');
                setTravelerFilter('todos');
                setSearchTerm('');
              }}
              className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
              <span>Limpar Filtros</span>
            </button>
          </div>
        </div>

        {/* Filter Pills Active Bar */}
        <div className="flex flex-wrap items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
          <div>
            Exibindo <strong className="text-slate-900 dark:text-white">{filteredAndSortedRdvs.length}</strong> de {computedRdvs.length} relatórios
            {statusFilter !== 'todos' && (
              <span className="ml-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 text-[10px] font-bold border border-rose-200 dark:border-rose-800">
                Filtro: {statusFilter === 'pendencias' ? 'Com Pendências' : statusFilter}
                <button
                  type="button"
                  onClick={() => setStatusFilter('todos')}
                  className="hover:text-rose-900 dark:hover:text-white cursor-pointer ml-1"
                >
                  ×
                </button>
              </span>
            )}
            {paymentFilter !== 'todos' && (
              <span className="ml-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 text-[10px] font-bold border border-blue-200 dark:border-blue-800">
                Cartão/Pgto: {paymentFilter === 'visa_5945' ? 'VISA final 5945' : paymentFilter === 'amex_69' ? 'AMEX final 69' : paymentFilter === 'pessoal' ? 'Cartão Pessoal' : 'Outros'}
                <button
                  type="button"
                  onClick={() => setPaymentFilter('todos')}
                  className="hover:text-blue-900 dark:hover:text-white cursor-pointer ml-1"
                >
                  ×
                </button>
              </span>
            )}
            {travelerFilter !== 'todos' && (
              <span className="ml-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 text-[10px] font-bold border border-rose-200 dark:border-rose-800">
                Viajante: {uniqueTravelers.find(t => t.email === travelerFilter)?.name || travelerFilter}
                <button
                  type="button"
                  onClick={() => setTravelerFilter('todos')}
                  className="hover:text-rose-900 dark:hover:text-white cursor-pointer ml-1"
                >
                  ×
                </button>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 4. Lista e Organização dos Relatórios */}
      {filteredAndSortedRdvs.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-12 text-center border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Nenhum Relatório Encontrado nesta Consulta</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Não existem relatórios correspondentes aos filtros aplicados. Tente alterar o termo de pesquisa ou limpar os filtros.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('todos');
              setTravelerFilter('todos');
              setSearchTerm('');
            }}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            Ver Todos os Relatórios
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredAndSortedRdvs.map(rdv => {
            const rdvExps = expenses.filter(e => e.rdvId === rdv.id);
            const totalSpent = (rdv.totalExpenses || 0) + (rdv.totalMileage || 0);
            const net = rdv.netBalance || 0;
            const violations = rdvExps.flatMap(e => e.policyViolations || []);

            const verifiedCount = rdvExps.filter(e => e.verificationStatus === 'Conferido').length;
            const divergenceCount = rdvExps.filter(e =>
              e.verificationStatus === 'Com divergência' ||
              e.verificationStatus === 'Documento ausente' ||
              e.verificationStatus === 'Documento ilegível' ||
              e.isFlaggedForCorrection
            ).length;
            const fiscalCount = rdvExps.filter(e => e.isFiscalDocument).length;
            const editedByFinanceCount = rdvExps.filter(e => e.manuallyEditedByFinance).length;

            const isPendingAudit = rdv.status === 'Em Análise';
            const isReturned = rdv.status === 'Devolvido para Correção';
            const isApproved = rdv.status === 'Aprovado' || rdv.status === 'Reembolsado';
            const progressPct = rdvExps.length > 0 ? Math.round((verifiedCount / rdvExps.length) * 100) : 0;

            return (
              <div
                key={rdv.id}
                className={`bg-white dark:bg-slate-900/95 rounded-2xl p-5 border transition-all shadow-xs space-y-4 ${
                  divergenceCount > 0 || isReturned
                    ? 'border-rose-300 dark:border-rose-900/60 hover:border-rose-500'
                    : isPendingAudit
                    ? 'border-slate-200/80 dark:border-slate-800 hover:border-rose-400/70 dark:hover:border-rose-500/50'
                    : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-stretch justify-between gap-5">
                  {/* Coluna Esquerda: Identificação, Progresso e Metadados */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-3.5">
                    <div className="space-y-2">
                      {/* Linha Superior: Código Mono, Status e Progresso de Conferência */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-800">
                          {rdv.code}
                        </span>

                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                            statusColors[rdv.status] || 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {rdv.status}
                        </span>

                        {rdvExps.length > 0 && (
                          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80">
                            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              Conferência: {verifiedCount} de {rdvExps.length} notas
                            </span>
                            <div className="w-16 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  divergenceCount > 0
                                    ? 'bg-rose-500'
                                    : progressPct === 100
                                    ? 'bg-emerald-500'
                                    : 'bg-amber-500'
                                }`}
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-bold font-mono tabular-nums text-slate-600 dark:text-slate-300">
                              {progressPct}%
                            </span>
                          </div>
                        )}

                        {editedByFinanceCount > 0 && (
                          <span className="text-[10px] bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded-full font-semibold">
                            {editedByFinanceCount} ajustada(s) pelo Financeiro
                          </span>
                        )}

                        {rdv.participants && rdv.participants.length > 1 && (
                          <span className="text-[10px] bg-purple-50 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1">
                            <Users className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                            {rdv.participants.length} participantes
                          </span>
                        )}
                      </div>

                      <div>
                        <h2 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                          {rdv.title}
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {rdv.purpose || 'Prestação de contas corporativa'}
                        </p>
                      </div>
                    </div>

                    {/* Separação Limpa de Metadados (sem caixa dentro de caixa) */}
                    <div className="mt-4 pt-3 border-t border-slate-200/80 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div className="min-w-0">
                        <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block mb-0.5">
                          Viajante
                        </span>
                        <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400 shrink-0" />
                          <span className="truncate">{rdv.employeeName}</span>
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {rdv.department || rdv.costCenter}
                        </p>
                      </div>

                      <div className="min-w-0 flex flex-col justify-center">
                        <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block mb-0.5">
                          Período e Envio
                        </span>
                        <p className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1.5 flex-wrap">
                          <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="tabular-nums">
                            {formatDateBR(rdv.departureDate)} a {formatDateBR(rdv.returnDate)} • Enviado em{' '}
                            {rdv.submittedAt ? formatDateBR(rdv.submittedAt) : 'Não registrado'}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
                          <FileText className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>
                            {rdvExps.length} comprovante(s) ({fiscalCount} Nota(s) Fiscal(is))
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Coluna Direita: Valores Alinhados à Direita + 2 Botões Uniformes */}
                  <div className="min-w-[210px] sm:min-w-[230px] lg:w-64 shrink-0 flex flex-col justify-between lg:border-l lg:border-slate-200/80 lg:dark:border-slate-800/80 lg:pl-5">
                    <div className="grid grid-cols-2 lg:grid-cols-1 gap-3 text-right">
                      <div>
                        <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                          TOTAL DECLARADO
                        </span>
                        <span className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
                          R$ {totalSpent.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="lg:pt-2.5 lg:border-t lg:border-slate-200/80 lg:dark:border-slate-800/80">
                        <span
                          className={`text-[10px] uppercase font-bold tracking-wider block ${
                            net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {net >= 0 ? 'A REEMBOLSAR' : 'A DEVOLVER'}
                        </span>
                        <span
                          className={`text-base font-bold tabular-nums ${
                            net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          R$ {Math.abs(net).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-col gap-2.5 w-full">
                      <button
                        type="button"
                        onClick={() => onSelectRDV(rdv.id)}
                        className="w-full h-11 px-5 rounded-xl text-sm font-semibold bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-100 transition-all flex items-center justify-center gap-2.5 shadow-2xs cursor-pointer"
                      >
                        <Eye className="w-4 h-4 text-slate-300" />
                        <span>Ver RDV</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenAuditCockpit(rdv)}
                        className={`w-full h-11 px-5 rounded-xl text-sm font-bold flex items-center justify-center gap-2.5 transition-all cursor-pointer select-none active:scale-95 border ${
                          isApproved
                            ? 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-emerald-700 dark:text-emerald-400 border-slate-200 dark:border-slate-700 shadow-2xs'
                            : 'bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white shadow-md ring-2 ring-rose-500/50 shadow-[0_0_18px_rgba(244,63,94,0.4)] animate-pulse [animation-duration:2.5s] hover:[animation-play-state:paused] border-rose-400/40'
                        }`}
                      >
                        <ShieldCheck className="w-4 h-4 text-amber-200" />
                        <span>{isApproved ? 'Revisar Conferência' : 'Conferir e Auditar'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Return Request Banner */}
                {rdv.correctionRequest && rdv.status === 'Devolvido para Correção' && (
                  <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-3">
                    <Undo2 className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-amber-800 dark:text-amber-300">
                          Devolução Solicitada por {rdv.correctionRequest.requestedBy}
                        </span>
                        <span className="text-[11px] text-amber-700 dark:text-amber-400 font-mono">
                          {new Date(rdv.correctionRequest.requestedAt).toLocaleDateString('pt-BR')} às {new Date(rdv.correctionRequest.requestedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="font-semibold text-amber-900 dark:text-amber-100">
                        Motivo: <span className="underline">{rdv.correctionRequest.reason}</span>
                        {rdv.correctionRequest.relatedExpenseName && ` · Item: ${rdv.correctionRequest.relatedExpenseName}`}
                      </p>
                      <p className="text-amber-800 dark:text-amber-200 bg-white/60 dark:bg-amber-900/30 p-2 rounded-lg border border-amber-200 dark:border-amber-800/60 italic">
                        "{rdv.correctionRequest.instructions}"
                      </p>
                    </div>
                  </div>
                )}

                {/* Policy Alert Banner if violations exist */}
                {violations.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">Alerta de Conformidade com Políticas:</span> {violations[0]}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

import React, { useState, useMemo } from 'react';
import {
  CheckSquare,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Undo2,
  Eye,
  Calendar,
  MapPin,
  Building,
  User,
  Users,
  DollarSign,
  FileText,
  Filter,
  Search,
  ArrowUpDown,
  Download,
  Clock,
  AlertCircle,
  HelpCircle,
  BadgeAlert,
  CreditCard,
  Coins
} from 'lucide-react';
import { RDVReport, Expense, MileageRecord } from '../types/rdv';
import { calculateRDVFinancials, ActiveUser, StorageService } from '../services/storage';
import { CurrencyService } from '../services/currencyService';
import {
  exportConsolidatedReportToCSV,
  exportExpensesToCSV,
  downloadRDVReportPDF,
  downloadConsolidatedReportPDF
} from '../services/exportService';
import { useToast } from '../components/Toast';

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
    <div className="space-y-5 animate-in fade-in pb-12">
      {/* 1. Header Executivo do Financeiro */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] uppercase font-black tracking-wider text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 px-2.5 py-0.5 rounded-full border border-rose-200 dark:border-rose-800">
              Painel de Controle Financeiro
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">CapriFlow Auditoria</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2.5 tracking-tight">
            <CheckSquare className="w-6 h-6 text-rose-600 dark:text-rose-400" />
            Conferência e Auditoria de Relatórios de Despesas
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Analista responsável: <strong className="text-slate-800 dark:text-slate-200">{activeUser?.name}</strong> ({activeUser?.role}) · Monitoramento em tempo real
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              downloadConsolidatedReportPDF(filteredAndSortedRdvs, expenses, mileage);
              toast({
                type: 'success',
                title: 'Download Concluído',
                description: `${filteredAndSortedRdvs.length} relatórios consolidados baixados em PDF.`
              });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
            title="Baixar relatórios da lista em PDF"
          >
            <FileText className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            <span>Baixar PDF</span>
          </button>

          <button
            type="button"
            onClick={handleExportConsolidatedCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
            title="Exportar dados da lista em CSV"
          >
            <Download className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            <span>Exportar CSV</span>
          </button>
        </div>
      </div>

      {/* 2. Indicadores em Tempo Real */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
        {/* KPI 1: Aguardando Análise */}
        <button
          type="button"
          onClick={() => setStatusFilter('Em Análise')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative overflow-hidden group shadow-2xs ${
            statusFilter === 'Em Análise'
              ? 'bg-amber-50/70 dark:bg-amber-950/40 border-amber-400 dark:border-amber-600 ring-2 ring-amber-500/20'
              : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-700'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] uppercase font-bold tracking-wider text-amber-700 dark:text-amber-300">
              Aguardando Análise
            </span>
            <div className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            {pendingRdvs.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-medium">
            R$ {totalPendingAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </button>

        {/* KPI 2: Devolvidos para Correção */}
        <button
          type="button"
          onClick={() => setStatusFilter('Devolvido para Correção')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative overflow-hidden group shadow-2xs ${
            statusFilter === 'Devolvido para Correção'
              ? 'bg-rose-50/70 dark:bg-rose-950/40 border-rose-400 dark:border-rose-600 ring-2 ring-rose-500/20'
              : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-700'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] uppercase font-bold tracking-wider text-rose-700 dark:text-rose-300">
              Em Correção
            </span>
            <div className="w-7 h-7 rounded-lg bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <Undo2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            {returnedRdvs.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-medium">
            Devolvidos ao viajante
          </div>
        </button>

        {/* KPI 3: Com Pendências ou Divergências */}
        <button
          type="button"
          onClick={() => setStatusFilter('pendencias')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative overflow-hidden group shadow-2xs ${
            statusFilter === 'pendencias'
              ? 'bg-amber-50/70 dark:bg-amber-950/40 border-amber-400 dark:border-amber-600 ring-2 ring-amber-500/20'
              : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-700'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] uppercase font-bold tracking-wider text-amber-700 dark:text-amber-400">
              Com Pendências
            </span>
            <div className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-300 tracking-tight">
            {pendenciasRdvs.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-medium">
            Exigem atenção imediata
          </div>
        </button>

        {/* KPI 4: Aprovados */}
        <button
          type="button"
          onClick={() => setStatusFilter('Aprovado')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative overflow-hidden group shadow-2xs ${
            statusFilter === 'Aprovado'
              ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-600 ring-2 ring-emerald-500/20'
              : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-700 dark:text-emerald-400">
              Aprovados
            </span>
            <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            {approvedRdvs.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-medium">
            Prontos p/ lote de pagamento
          </div>
        </button>

        {/* KPI 5: Saldo Líquido a Reembolsar */}
        <div className="col-span-2 md:col-span-4 lg:col-span-1 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs text-left">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] uppercase font-bold tracking-wider text-rose-600 dark:text-rose-400">
              Reembolso Pendente
            </span>
            <div className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <DollarSign className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400 tracking-tight">
            R$ {totalNetReimbursement.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Adiantamento: R$ {totalAdvanceToReconcile.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </div>
        </div>
      </div>

      {/* 2.5. Consolidação Financeira por Moeda e Cartão Corporativo */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Coins className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Consolidação Cambial e Cartões Corporativos
            </h3>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Valores consolidados estritamente em BRL com segregação individual por moeda e cartão
          </span>
        </div>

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

          {/* Segregação por Moeda (Nunca somar moedas diferentes diretamente) */}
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

      {/* 3. Barra de Filtros e Pesquisa */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Universal Search Input */}
          <div className="md:col-span-3 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Buscar RDV, viajante, cidade..."
              className="w-full text-xs pl-9 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all"
            />
          </div>

          {/* Status Filter */}
          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="w-full text-xs px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500/20 font-semibold cursor-pointer"
            >
              <option value="Em Análise">Status: Aguardando Análise ({pendingRdvs.length})</option>
              <option value="pendencias">Status: Com Pendências ({pendenciasRdvs.length})</option>
              <option value="Devolvido para Correção">Status: Devolvidos p/ Correção ({returnedRdvs.length})</option>
              <option value="Aprovado">Status: Aprovados ({approvedRdvs.length})</option>
              <option value="todos">Todos os Status ({computedRdvs.length})</option>
            </select>
          </div>

          {/* Payment Method / Corporate Card Filter */}
          <div className="md:col-span-2">
            <select
              value={paymentFilter}
              onChange={e => setPaymentFilter(e.target.value)}
              className="w-full text-xs px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500/20 cursor-pointer font-medium"
            >
              <option value="todos">Todos os Pagamentos</option>
              <option value="visa_5945">💳 VISA final 5945</option>
              <option value="amex_69">💳 AMEX final 69</option>
              <option value="pessoal">Cartão Pessoal</option>
              <option value="outros">Outros (PIX/Dinheiro)</option>
            </select>
          </div>

          {/* Traveler Filter */}
          <div className="md:col-span-2">
            <select
              value={travelerFilter}
              onChange={e => setTravelerFilter(e.target.value)}
              className="w-full text-xs px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500/20 cursor-pointer"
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
          <div className="md:col-span-2">
            <select
              value={sortOption}
              onChange={e => setSortOption(e.target.value)}
              className="w-full text-xs px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500/20 cursor-pointer font-medium"
            >
              <option value="data_desc">Data Envio (Recentes)</option>
              <option value="data_asc">Data Envio (Antigos)</option>
              <option value="valor_desc">Valor Total (Maior)</option>
              <option value="valor_asc">Valor Total (Menor)</option>
              <option value="urgencia">Prioridade / Pendências</option>
              <option value="viajante">Viajante (A-Z)</option>
            </select>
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

          {(statusFilter !== 'todos' || paymentFilter !== 'todos' || travelerFilter !== 'todos' || searchTerm) && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('todos');
                setPaymentFilter('todos');
                setTravelerFilter('todos');
                setSearchTerm('');
              }}
              className="text-rose-600 dark:text-rose-400 hover:underline cursor-pointer text-xs font-semibold"
            >
              Limpar todos os filtros
            </button>
          )}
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

            return (
              <div
                key={rdv.id}
                className={`bg-white dark:bg-slate-900 rounded-2xl p-5 border transition-all shadow-xs space-y-4 ${
                  divergenceCount > 0 || isReturned
                    ? 'border-rose-300 dark:border-rose-900/60 hover:border-rose-500'
                    : isPendingAudit
                    ? 'border-slate-200/80 dark:border-slate-800 hover:border-rose-400 dark:hover:border-rose-600'
                    : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {/* Top Row: Identification, Status & Actions */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 px-2.5 py-0.5 rounded-lg border border-rose-200 dark:border-rose-800">
                        {rdv.code}
                      </span>

                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                          statusColors[rdv.status] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {rdv.status}
                      </span>

                      {/* Conference badge */}
                      {rdvExps.length > 0 && (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            divergenceCount > 0
                              ? 'bg-rose-50 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                              : verifiedCount === rdvExps.length
                              ? 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          Conferência: {verifiedCount}/{rdvExps.length} notas
                          {divergenceCount > 0 && ` (${divergenceCount} pendência)`}
                        </span>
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

                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-1">
                      {rdv.title}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {rdv.purpose || 'Prestação de contas corporativa'}
                    </p>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        downloadRDVReportPDF(rdv, expenses, mileage);
                        toast({
                          type: 'success',
                          title: 'PDF gerado',
                          description: `Download do relatório ${rdv.code} iniciado.`
                        });
                      }}
                      title="Baixar relatório em PDF"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                      <span>PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        exportExpensesToCSV(rdv, expenses, mileage);
                        toast({
                          type: 'success',
                          title: 'CSV exportado',
                          description: `Planilha do relatório ${rdv.code} baixada.`
                        });
                      }}
                      title="Exportar relatório em CSV"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                      <span>CSV</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectRDV(rdv.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-slate-400" />
                      <span>Ver RDV</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenAuditCockpit(rdv)}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer select-none active:scale-95 border ${
                        isApproved
                          ? 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-emerald-700 dark:text-emerald-400 border-slate-200 dark:border-slate-700 shadow-2xs'
                          : 'animate-portaria-pulse bg-rose-600 hover:bg-rose-500 text-white shadow-md shadow-rose-600/30 ring-2 ring-rose-400/60 hover:ring-rose-400 border-rose-400/40'
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4 text-amber-200" />
                      <span>{isApproved ? 'Revisar Conferência' : 'Conferir e Auditar'}</span>
                    </button>
                  </div>
                </div>

                {/* Details Matrix */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-850/60 border border-slate-200/80 dark:border-slate-800 text-xs">
                  {/* Col 1: Viajante */}
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                      Viajante
                    </span>
                    <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                      <span className="truncate">{rdv.employeeName}</span>
                      {rdv.participants && rdv.participants.length > 1 && (
                        <span className="text-[10px] text-purple-600 dark:text-purple-400 font-normal shrink-0">
                          +{rdv.participants.length - 1}
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {rdv.department || rdv.costCenter}
                    </p>
                  </div>

                  {/* Col 2: Período e Envio */}
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                      Período e Envio
                    </span>
                    <p className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>{rdv.departureDate} a {rdv.returnDate}</span>
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>Enviado: {rdv.submittedAt ? new Date(rdv.submittedAt).toLocaleDateString('pt-BR') : 'Não registrado'}</span>
                    </p>
                  </div>

                  {/* Col 3: Comprovantes */}
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                      Comprovantes
                    </span>
                    <p className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-slate-400" />
                      <span>{rdvExps.length} comprovante(s)</span>
                    </p>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {fiscalCount} Nota(s) Fiscal(is) NFC-e/NF-e
                    </p>
                  </div>

                  {/* Col 4: Valores e Conciliação */}
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                        Total Declarado
                      </span>
                      <span className="font-black text-slate-900 dark:text-white text-xs">
                        R$ {totalSpent.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Adiantamento:</span>
                      <span>R$ {rdv.advanceAmount.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-bold pt-0.5 border-t border-slate-200 dark:border-slate-800 mt-0.5">
                      <span className={net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                        {net >= 0 ? 'A Reembolsar:' : 'A Devolver:'}
                      </span>
                      <span className={net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                        R$ {Math.abs(net).toFixed(2)}
                      </span>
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

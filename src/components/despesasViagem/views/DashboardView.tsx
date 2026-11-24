import React, { useState, useMemo } from 'react';
import {
  DollarSign,
  Receipt,
  Clock,
  Sparkles,
  Plane,
  ArrowRight,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Plus,
  Search,
  Calendar,
  FileText,
  Download,
  ChevronDown,
  ChevronUp,
  X,
  Eye
} from 'lucide-react';
import { RDVReport, Expense, MileageRecord } from '../types/rdv';
import { calculateRDVFinancials, ActiveUser, StorageService } from '../services/storage';
import { exportExpensesToCSV, downloadRDVReportPDF } from '../services/exportService';
import { useToast } from '../components/Toast';

interface DashboardViewProps {
  rdvs: RDVReport[];
  expenses: Expense[];
  mileage: MileageRecord[];
  activeUser?: ActiveUser;
  onOpenScanner: () => void;
  onOpenNewRDV: () => void;
  onSelectRDV: (rdvId: string) => void;
  onNavigateTab: (tab: any) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  rdvs,
  expenses,
  mileage,
  activeUser,
  onOpenScanner,
  onOpenNewRDV,
  onSelectRDV,
  onNavigateTab
}) => {
  const canCreate = StorageService.canCreateRDV(activeUser);
  const canScan = StorageService.canManageExpenses(activeUser);

  // Apply Role-Based Data Isolation (RBAC): isola dados apenas se for exclusivamente Viajante
  const isOnlyTraveler = StorageService.isOnlyTraveler(activeUser);
  const visibleRdvs = useMemo<RDVReport[]>(() => {
    return isOnlyTraveler
      ? rdvs.filter(r =>
          (activeUser?.email && r.employeeEmail.toLowerCase() === activeUser.email.toLowerCase()) ||
          (activeUser?.name && r.employeeName.toLowerCase().trim() === activeUser.name.toLowerCase().trim())
        )
      : rdvs;
  }, [rdvs, activeUser, isOnlyTraveler]);

  const visibleRdvIds = useMemo<Set<string>>(() => new Set(visibleRdvs.map(r => r.id)), [visibleRdvs]);

  const visibleExpenses = useMemo<Expense[]>(() => {
    return isOnlyTraveler
      ? expenses.filter(e => e.rdvId && visibleRdvIds.has(e.rdvId))
      : expenses;
  }, [expenses, visibleRdvIds, isOnlyTraveler]);

  const visibleMileage = useMemo<MileageRecord[]>(() => {
    return isOnlyTraveler
      ? mileage.filter(m => visibleRdvIds.has(m.rdvId))
      : mileage;
  }, [mileage, visibleRdvIds, isOnlyTraveler]);

  // Compute key KPIs on visible data
  const computedRdvs = useMemo<RDVReport[]>(() => {
    return visibleRdvs.map(r => calculateRDVFinancials(r, visibleExpenses, visibleMileage));
  }, [visibleRdvs, visibleExpenses, visibleMileage]);

  // Filters & State
  const [activeSection, setActiveSection] = useState<'in_progress' | 'completed'>('in_progress');
  const [tripFilter, setTripFilter] = useState<'todas' | 'rascunho' | 'analise' | 'devolvido'>('todas');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [showCategoryBreakdown, setShowCategoryBreakdown] = useState<boolean>(false);
  const { toast } = useToast();
  const [showGuide, setShowGuide] = useState<boolean>(() => {
    try {
      return localStorage.getItem('caprigo_dismiss_guide') !== 'true';
    } catch {
      return true;
    }
  });

  const parseDateToMs = (dStr?: string) => {
    if (!dStr) return 0;
    if (dStr.includes('/')) {
      const parts = dStr.split('/');
      if (parts.length === 3) {
        return new Date(`${parts[2]}-${parts[1]}-${parts[0]}`).getTime() || 0;
      }
    }
    return new Date(dStr).getTime() || 0;
  };

  const totalSpentAll = visibleExpenses.reduce((s: number, e: Expense) => s + e.totalAmount, 0) +
    visibleMileage.reduce((s: number, m: MileageRecord) => s + m.totalAmount, 0);

  // Financial calculations
  const pendingApprovalRdvs = computedRdvs.filter(r => r.status === 'Em Análise');
  const returnedRdvs = computedRdvs.filter(r => r.status === 'Devolvido para Correção');
  const draftRdvs = computedRdvs.filter(r => r.status === 'Rascunho');
  const approvedRdvs = computedRdvs.filter(r => r.status === 'Aprovado' || r.status === 'Reembolsado');

  const inProgressRdvs = useMemo(() => {
    return computedRdvs.filter(r => StorageService.isRDVInProgress(r));
  }, [computedRdvs]);

  const completedRdvs = useMemo(() => {
    return computedRdvs
      .filter(r => StorageService.isRDVCompleted(r))
      .sort((a, b) => parseDateToMs(b.returnDate || b.departureDate) - parseDateToMs(a.returnDate || a.departureDate));
  }, [computedRdvs]);

  const totalReimbursementBalance = computedRdvs
    .filter(r => (r.netBalance || 0) > 0)
    .reduce((acc, r) => acc + (r.netBalance || 0), 0);

  const totalAdvances = computedRdvs.reduce((acc, r) => acc + (r.advanceAmount || 0), 0);

  // Active / featured trip for current user
  const featuredTrip = inProgressRdvs[0] || computedRdvs[0];
  const userFirstName = activeUser?.name ? activeUser.name.split(' ')[0] : 'Viajante';

  const featuredExpensesCount = featuredTrip
    ? visibleExpenses.filter((e: Expense) => e.rdvId === featuredTrip.id).length
    : 0;

  const featuredTotal = featuredTrip
    ? (featuredTrip.totalExpenses || 0) + (featuredTrip.totalMileage || 0)
    : 0;

  // Breakdown by category
  const categoryTotals: Record<string, number> = {};
  visibleExpenses.forEach((e: Expense) => {
    categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.totalAmount;
  });
  if (visibleMileage.length > 0) {
    categoryTotals['Km Rodado'] = visibleMileage.reduce((s: number, m: MileageRecord) => s + m.totalAmount, 0);
  }

  const categoryEntries = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
  const maxCategoryVal = Math.max(...categoryEntries.map(c => c[1]), 1);

  // Filtered in-progress trips list
  const filteredInProgressTrips = useMemo(() => {
    return inProgressRdvs.filter(r => {
      if (tripFilter === 'rascunho' && r.status !== 'Rascunho') return false;
      if (tripFilter === 'analise' && r.status !== 'Em Análise') return false;
      if (tripFilter === 'devolvido' && r.status !== 'Devolvido para Correção') return false;

      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchesCode = r.code.toLowerCase().includes(term);
        const matchesTitle = r.title.toLowerCase().includes(term);
        const matchesDest = r.destination.toLowerCase().includes(term);
        if (!matchesCode && !matchesTitle && !matchesDest) return false;
      }

      return true;
    });
  }, [inProgressRdvs, tripFilter, searchTerm]);

  // Filtered completed trips list (mais recentes primeiro)
  const filteredCompletedTrips = useMemo(() => {
    return completedRdvs.filter(r => {
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchesCode = r.code.toLowerCase().includes(term);
        const matchesTitle = r.title.toLowerCase().includes(term);
        const matchesDest = r.destination.toLowerCase().includes(term);
        const matchesEmp = r.employeeName.toLowerCase().includes(term);
        if (!matchesCode && !matchesTitle && !matchesDest && !matchesEmp) return false;
      }
      return true;
    });
  }, [completedRdvs, searchTerm]);

  const renderCompletedRdvRow = (r: RDVReport) => {
    const totalApproved = (r.totalExpenses || 0) + (r.totalMileage || 0);

    return (
      <div
        key={r.id}
        onClick={() => onSelectRDV(r.id)}
        className="p-3 sm:p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/50 hover:bg-white dark:hover:bg-slate-800 hover:border-emerald-300 dark:hover:border-emerald-800/80 transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-2xs group cursor-pointer"
      >
        {/* Esquerda: Badge, Código, Título, Destino, Viajante, Período */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 flex-1 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
              <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              <span>{r.status === 'Reembolsado' ? 'Reembolsado' : 'Homologado'}</span>
            </span>
            <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
              {r.code}
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 truncate">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                {r.title}
              </h4>
              <span className="text-[11px] text-slate-400 shrink-0 hidden sm:inline">·</span>
              <span className="text-[11px] text-slate-600 dark:text-slate-400 hidden sm:inline-flex items-center gap-1 shrink-0 truncate">
                <MapPin className="w-3 h-3 text-slate-400" />
                {r.destination}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              <span>Viajante: <strong className="text-slate-700 dark:text-slate-300 font-semibold">{r.employeeName}</strong></span>
              <span>·</span>
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3 text-slate-400" />
                {r.departureDate} até {r.returnDate}
              </span>
            </div>
          </div>
        </div>

        {/* Direita: Total Aprovado + Botões de Ação Rápida */}
        <div className="flex items-center justify-between md:justify-end gap-3 sm:gap-4 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-200/60 dark:border-slate-800">
          <div className="text-left md:text-right">
            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
              Total Aprovado
            </span>
            <span className="text-sm sm:text-base font-black font-mono text-emerald-600 dark:text-emerald-400">
              R$ {totalApproved.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectRDV(r.id);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
              title="Visualizar detalhes do relatório homologado"
            >
              <Eye className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Ver RDV</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                downloadRDVReportPDF(r, expenses, mileage);
                toast({
                  type: 'success',
                  title: 'Download Concluído',
                  description: `Download do PDF do relatório ${r.code} iniciado.`
                });
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:border-rose-300 dark:hover:border-rose-700 text-slate-700 dark:text-slate-200 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
              title="Baixar PDF do relatório homologado"
            >
              <FileText className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              <span>PDF</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5 animate-in fade-in pb-12">
      {/* 1. Header do Viajante + Ações Diretas */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 block mb-1">
            Painel do Viajante
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
            Olá, {userFirstName}!
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-xl">
            Bem-vindo ao Capri Go. Digitalize seus comprovantes de viagem e acompanhe seus reembolsos de forma rápida e transparente.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {canCreate && (
            <button
              type="button"
              onClick={onOpenNewRDV}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer shadow-xs active:scale-95 btn-nova-viagem-pulse"
            >
              <Plus className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <span>Nova Viagem</span>
            </button>
          )}

          {canScan && (
            <button
              type="button"
              onClick={onOpenScanner}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95"
            >
              <Sparkles className="w-4 h-4 text-amber-200 animate-pulse" />
              <span>Escanear Nota</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Banner de Alerta Urgente: Relatório Devolvido pelo Financeiro */}
      {returnedRdvs.length > 0 && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in">
          <div className="flex items-start gap-3.5">
            <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-400 shrink-0">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-black tracking-wider text-amber-700 dark:text-amber-400 block">
                Ação Necessária
              </span>
              <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {returnedRdvs.length === 1
                  ? `O relatório ${returnedRdvs[0].code} foi devolvido para correção`
                  : `Você tem ${returnedRdvs.length} relatórios devolvidos para correção`}
              </h4>
              <p className="text-xs text-amber-800 dark:text-amber-300/90 mt-0.5">
                {returnedRdvs[0].correctionRequest?.reason ||
                  'O Financeiro solicitou ajustes ou substituição de comprovantes antes da aprovação.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectRDV(returnedRdvs[0].id)}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-xs transition-all shrink-0 cursor-pointer"
          >
            Ver Instruções e Corrigir →
          </button>
        </div>
      )}

      {/* 3. Guia Rápido de 3 Passos */}
      {showGuide && (
        <div className="bg-slate-50/70 dark:bg-slate-900/60 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3 animate-in fade-in">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                Como Funciona sua Prestação de Contas
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold border border-slate-300 dark:border-slate-700">
                3 passos simples
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowGuide(false);
                try {
                  localStorage.setItem('caprigo_dismiss_guide', 'true');
                } catch {}
              }}
              className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer flex items-center gap-1"
            >
              <span>Entendi, ocultar</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-850 border border-slate-200/80 dark:border-slate-800 space-y-1.5 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-lg bg-rose-600 text-white flex items-center justify-center font-black text-xs shrink-0">
                  1
                </div>
                <span className="text-xs font-bold text-slate-900 dark:text-white">Crie a Viagem</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Informe o destino, as datas e se recebeu adiantamento corporativo da empresa.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-850 border border-slate-200/80 dark:border-slate-800 space-y-1.5 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-lg bg-rose-600 text-white flex items-center justify-center font-black text-xs shrink-0">
                  2
                </div>
                <span className="text-xs font-bold text-slate-900 dark:text-white">Fotografe as Notas</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Aponte a câmera para as notas fiscais e comprovantes. O sistema extrai valor, CNPJ e data automaticamente.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-850 border border-slate-200/80 dark:border-slate-800 space-y-1.5 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-lg bg-rose-600 text-white flex items-center justify-center font-black text-xs shrink-0">
                  3
                </div>
                <span className="text-xs font-bold text-slate-900 dark:text-white">Receba o Reembolso</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Envie o relatório ao Financeiro e acompanhe a conferência até o pagamento em conta.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 4. Cartão da Viagem Ativa em Destaque */}
      {featuredTrip && (
        <div className="bg-gradient-to-br from-rose-900/90 via-slate-900 to-slate-950 rounded-2xl p-5 sm:p-6 border border-rose-700/40 shadow-xl relative overflow-hidden text-white">
          <div className="absolute -right-20 -top-20 w-80 h-80 rounded-full bg-rose-600/15 blur-3xl pointer-events-none" />

          <div className="relative z-10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-black/40 text-slate-200 font-mono text-xs font-bold border border-white/10 tracking-wide">
                  {featuredTrip.code}
                </span>
                <span className="px-2.5 py-1 rounded-md bg-rose-700 text-rose-100 text-[10px] uppercase font-extrabold tracking-wider">
                  Viagem Principal
                </span>
              </div>

              <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                featuredTrip.status === 'Em Análise'
                  ? 'bg-amber-950 text-amber-300 border-amber-600'
                  : featuredTrip.status === 'Devolvido para Correção'
                  ? 'bg-rose-950 text-rose-300 border-rose-600'
                  : featuredTrip.status === 'Aprovado'
                  ? 'bg-emerald-950 text-emerald-300 border-emerald-600'
                  : 'bg-slate-900 text-slate-300 border-slate-700'
              }`}>
                <span className="w-2 h-2 rounded-full bg-current animate-pulse" />
                <span>{featuredTrip.status}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
              <div>
                <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  {featuredTrip.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 font-medium flex items-center gap-1.5 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-rose-400" />
                  {featuredTrip.destination} • {featuredTrip.departureDate} a {featuredTrip.returnDate}
                </p>
              </div>

              <div className="text-left sm:text-right">
                <span className="text-2xl sm:text-3xl font-black text-white block">
                  R$ {featuredTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-xs text-slate-300 font-medium block mt-0.5">
                  {featuredExpensesCount} comprovantes lançados
                </span>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onSelectRDV(featuredTrip.id)}
                className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 active:bg-white/25 text-white font-bold text-xs sm:text-sm flex items-center justify-between transition-all border border-white/20 cursor-pointer shadow-xs"
              >
                <span>Abrir detalhes da viagem e lançar comprovantes</span>
                <ArrowRight className="w-4 h-4 text-rose-300" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Métricas Claras e Relevantes para o Viajante */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Saldo a Reembolsar */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 block truncate">
            Saldo a Receber
          </span>
          <p className="text-lg sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            R$ {totalReimbursementBalance.toFixed(2)}
          </p>
          <span className="text-[10px] sm:text-[11px] text-slate-400 block mt-0.5">
            Depósito em sua conta
          </span>
        </div>

        {/* Total Gasto Lançado */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 block truncate">
            Total Declarado
          </span>
          <p className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white mt-1">
            R$ {totalSpentAll.toFixed(2)}
          </p>
          <span className="text-[10px] sm:text-[11px] text-slate-400 block mt-0.5">
            Notas fiscais + Km
          </span>
        </div>

        {/* Adiantamento */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 block truncate">
            Adiantamento Concedido
          </span>
          <p className="text-lg sm:text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
            R$ {totalAdvances.toFixed(2)}
          </p>
          <span className="text-[10px] sm:text-[11px] text-slate-400 block mt-0.5">
            Valor pago antes da viagem
          </span>
        </div>

        {/* Viagens Ativas */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 block truncate">
            Minhas Viagens
          </span>
          <p className="text-lg sm:text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
            {computedRdvs.length}
          </p>
          <span className="text-[10px] sm:text-[11px] text-slate-400 block mt-0.5">
            {pendingApprovalRdvs.length} em análise no financeiro
          </span>
        </div>
      </div>

      {/* 6. Central de Viagens */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        {/* Header da Seção com Seletor Ativas vs Finalizadas e Busca */}
        <div className="p-4 sm:p-5 border-b border-slate-200/80 dark:border-slate-800 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Minhas Viagens e Prestações de Contas
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Selecione uma viagem para conferir lançamentos, adicionar comprovantes ou submeter ao Financeiro
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Filtrar por código ou cidade..."
                className="w-full text-xs pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-rose-500"
              />
            </div>
          </div>

          {/* Seletor Principal: Em Andamento vs Finalizados */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => {
                  setActiveSection('in_progress');
                  setTripFilter('todas');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeSection === 'in_progress'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Plane className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                <span>Em Andamento ({inProgressRdvs.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSection('completed');
                  setTripFilter('todas');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeSection === 'completed'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Finalizados e Concluídos ({completedRdvs.length})</span>
              </button>
            </div>

            {/* Sub-filtros para viagens em andamento */}
            {activeSection === 'in_progress' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTripFilter('todas')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    tripFilter === 'todas'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  Todas ({inProgressRdvs.length})
                </button>

                <button
                  type="button"
                  onClick={() => setTripFilter('rascunho')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    tripFilter === 'rascunho'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  Rascunho ({draftRdvs.length})
                </button>

                <button
                  type="button"
                  onClick={() => setTripFilter('analise')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    tripFilter === 'analise'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  Em Análise ({pendingApprovalRdvs.length})
                </button>

                {returnedRdvs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTripFilter('devolvido')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      tripFilter === 'devolvido'
                        ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                        : 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                    }`}
                  >
                    Requer Correção ({returnedRdvs.length})
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Conteúdo da Lista: Em Andamento vs Finalizados */}
        <div className="p-4 sm:p-5">
          {activeSection === 'in_progress' ? (
            <div className="space-y-6">
              {filteredInProgressTrips.length === 0 ? (
                <div className="p-8 text-center text-slate-400 space-y-3">
                  <Plane className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Nenhuma viagem em andamento encontrada com o filtro selecionado
                  </p>
                  {canCreate && (
                    <button
                      type="button"
                      onClick={onOpenNewRDV}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-500 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Criar Nova Viagem
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredInProgressTrips.map(r => {
                    const rdvExp = visibleExpenses.filter(e => e.rdvId === r.id);
                    const totalTrip = (r.totalExpenses || 0) + (r.totalMileage || 0);

                    return (
                      <div
                        key={r.id}
                        onClick={() => onSelectRDV(r.id)}
                        className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-600 bg-white dark:bg-slate-850 hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition-all cursor-pointer group shadow-2xs flex flex-col justify-between space-y-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="font-mono text-xs font-extrabold text-rose-600 dark:text-rose-400">
                              {r.code}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                r.status === 'Em Análise'
                                  ? 'bg-amber-50 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                  : r.status === 'Devolvido para Correção'
                                  ? 'bg-rose-50 dark:bg-rose-950/90 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-700 font-black'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {r.status}
                            </span>
                          </div>

                          <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors line-clamp-1">
                            {r.title}
                          </h3>

                          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mt-1">
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-rose-500 dark:text-rose-400" />
                              {r.destination}
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-slate-400" />
                              {r.departureDate} a {r.returnDate}
                            </span>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                          <div>
                            <span className="text-[10px] text-slate-400 block">Total Declarado</span>
                            <span className="text-sm font-black text-slate-900 dark:text-white">
                              R$ {totalTrip.toFixed(2)}
                            </span>
                            <span className="text-[10px] text-slate-400 block">
                              {rdvExp.length} comprovantes
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                downloadRDVReportPDF(r, expenses, mileage);
                                toast({
                                  type: 'success',
                                  title: 'Download Concluído',
                                  description: `Download do PDF do relatório ${r.code} iniciado.`
                                });
                              }}
                              title="Baixar relatório em PDF"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-slate-700 dark:text-slate-200 hover:text-rose-600 dark:hover:text-rose-400 text-[11px] font-bold transition-colors cursor-pointer"
                            >
                              <FileText className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                              <span>PDF</span>
                            </button>
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                exportExpensesToCSV(r, expenses, mileage);
                                toast({
                                  type: 'success',
                                  title: 'Exportação Concluída',
                                  description: `Planilha CSV do relatório ${r.code} baixada.`
                                });
                              }}
                              title="Exportar relatório em CSV"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-[11px] font-bold transition-colors cursor-pointer"
                            >
                              <Download className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                              <span>CSV</span>
                            </button>
                            <span className="text-xs font-bold text-rose-600 dark:text-rose-400 group-hover:underline flex items-center gap-1 ml-1">
                              Acessar <ArrowRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Seção Dedicada de Histórico Concluído / Homologado Logo Abaixo */}
              {completedRdvs.length > 0 && (
                <div className="pt-5 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-emerald-50 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                        Histórico de Relatórios Finalizados e Homologados
                      </h3>
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/60">
                        {completedRdvs.length}
                      </span>
                    </div>

                    {completedRdvs.length > 3 && (
                      <button
                        type="button"
                        onClick={() => setActiveSection('completed')}
                        className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <span>Ver Todos os Finalizados ({completedRdvs.length})</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {completedRdvs.slice(0, 3).map(r => renderCompletedRdvRow(r))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Visualização Dedicada Completa para Finalizados / Concluídos */
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pb-1">
                <span>
                  Exibindo <strong className="text-slate-900 dark:text-white">{filteredCompletedTrips.length}</strong> relatório(s) homologado(s) ou concluído(s)
                </span>
                <span className="text-[11px] text-slate-400">Ordenados pelos mais recentes</span>
              </div>

              {filteredCompletedTrips.length === 0 ? (
                <div className="p-8 text-center text-slate-400 space-y-2">
                  <CheckCircle2 className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Nenhum relatório finalizado encontrado
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredCompletedTrips.map(r => renderCompletedRdvRow(r))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 7. Distribuição de Gastos */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        <button
          type="button"
          onClick={() => setShowCategoryBreakdown(!showCategoryBreakdown)}
          className="w-full p-4 flex items-center justify-between text-left text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200">
              Distribuição dos Gastos por Categoria
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>{showCategoryBreakdown ? 'Ocultar gráfico' : 'Ver distribuição'}</span>
            {showCategoryBreakdown ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </button>

        {showCategoryBreakdown && (
          <div className="p-4 sm:p-5 pt-0 border-t border-slate-100 dark:border-slate-800 space-y-3 animate-in fade-in">
            {categoryEntries.length === 0 ? (
              <p className="text-xs text-slate-400">Nenhuma despesa lançada ainda.</p>
            ) : (
              categoryEntries.map(([cat, total]) => {
                const pct = Math.round((total / (totalSpentAll || 1)) * 100);
                const barWidth = Math.round((total / maxCategoryVal) * 100);
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-700 dark:text-slate-300">{cat}</span>
                      <span className="text-slate-900 dark:text-white font-bold">
                        R$ {total.toFixed(2)}{' '}
                        <span className="text-slate-400 font-normal text-[11px]">({pct}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700">
                      <div
                        style={{ width: `${barWidth}%` }}
                        className="h-full bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500 rounded-full transition-all duration-500"
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
};

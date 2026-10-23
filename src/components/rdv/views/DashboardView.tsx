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
  ChevronDown,
  ChevronUp,
  X
} from 'lucide-react';
import { RDVReport, Expense, MileageRecord } from '../types/rdv';
import { calculateRDVFinancials, ActiveUser, StorageService } from '../services/storage';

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
  // Apply Role-Based Data Isolation (RBAC)
  const isTraveler = activeUser?.role === 'Colaborador';
  const visibleRdvs = useMemo<RDVReport[]>(() => {
    return isTraveler
      ? rdvs.filter(r =>
          (activeUser?.email && r.employeeEmail.toLowerCase() === activeUser.email.toLowerCase()) ||
          (activeUser?.name && r.employeeName.toLowerCase().trim() === activeUser.name.toLowerCase().trim())
        )
      : rdvs;
  }, [rdvs, activeUser, isTraveler]);

  const visibleRdvIds = useMemo<Set<string>>(() => new Set(visibleRdvs.map(r => r.id)), [visibleRdvs]);

  const visibleExpenses = useMemo<Expense[]>(() => {
    return isTraveler
      ? expenses.filter(e => e.rdvId && visibleRdvIds.has(e.rdvId))
      : expenses;
  }, [expenses, visibleRdvIds, isTraveler]);

  const visibleMileage = useMemo<MileageRecord[]>(() => {
    return isTraveler
      ? mileage.filter(m => visibleRdvIds.has(m.rdvId))
      : mileage;
  }, [mileage, visibleRdvIds, isTraveler]);

  // Compute key KPIs on visible data
  const computedRdvs = useMemo<RDVReport[]>(() => {
    return visibleRdvs.map(r => calculateRDVFinancials(r, visibleExpenses, visibleMileage));
  }, [visibleRdvs, visibleExpenses, visibleMileage]);

  // Filters & State
  const [tripFilter, setTripFilter] = useState<'todas' | 'rascunho' | 'analise' | 'devolvido' | 'aprovado'>('todas');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [showCategoryBreakdown, setShowCategoryBreakdown] = useState<boolean>(false);
  const [showGuide, setShowGuide] = useState<boolean>(() => {
    try {
      return localStorage.getItem('caprigo_dismiss_guide') !== 'true';
    } catch {
      return true;
    }
  });

  const totalSpentAll = visibleExpenses.reduce((s: number, e: Expense) => s + e.totalAmount, 0) +
    visibleMileage.reduce((s: number, m: MileageRecord) => s + m.totalAmount, 0);

  // Financial calculations
  const pendingApprovalRdvs = computedRdvs.filter(r => r.status === 'Em Análise');
  const returnedRdvs = computedRdvs.filter(r => r.status === 'Devolvido para Correção');
  const draftRdvs = computedRdvs.filter(r => r.status === 'Rascunho');
  const approvedRdvs = computedRdvs.filter(r => r.status === 'Aprovado' || r.status === 'Reembolsado');

  const totalReimbursementBalance = computedRdvs
    .filter(r => (r.netBalance || 0) > 0)
    .reduce((acc, r) => acc + (r.netBalance || 0), 0);

  const totalAdvances = computedRdvs.reduce((acc, r) => acc + (r.advanceAmount || 0), 0);

  // Active / featured trip for current user
  const featuredTrip = computedRdvs[0];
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

  // Filtered trips list
  const filteredTrips = useMemo(() => {
    return computedRdvs.filter(r => {
      if (tripFilter === 'rascunho' && r.status !== 'Rascunho') return false;
      if (tripFilter === 'analise' && r.status !== 'Em Análise') return false;
      if (tripFilter === 'devolvido' && r.status !== 'Devolvido para Correção') return false;
      if (tripFilter === 'aprovado' && r.status !== 'Aprovado' && r.status !== 'Reembolsado') return false;

      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchesCode = r.code.toLowerCase().includes(term);
        const matchesTitle = r.title.toLowerCase().includes(term);
        const matchesDest = r.destination.toLowerCase().includes(term);
        if (!matchesCode && !matchesTitle && !matchesDest) return false;
      }

      return true;
    });
  }, [computedRdvs, tripFilter, searchTerm]);

  return (
    <div className="space-y-6 animate-in fade-in pb-16">
      {/* 1. Header do Viajante + Ações Diretas */}
      <div className="bg-[#1c0a15] rounded-3xl p-5 sm:p-7 border border-[#3b1227] shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-[#f4728f] block mb-1">
            Painel do Viajante
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Olá, {userFirstName}!
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
            Bem-vindo ao Capri Go. Digitalize seus comprovantes de viagem e acompanhe seus reembolsos de forma rápida e transparente.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {canCreate && (
            <button
              onClick={onOpenNewRDV}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#4d1633] hover:border-[#6f1c48] bg-[#290d1f] hover:bg-[#38112b] text-slate-100 text-xs sm:text-sm font-semibold transition-all cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4 text-[#f4728f]" />
              Nova Viagem
            </button>
          )}

          {canScan && (
            <button
              onClick={onOpenScanner}
              className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#821a36] to-[#a32247] hover:from-[#961e3f] hover:to-[#ba2752] text-white text-xs sm:text-sm font-bold shadow-lg shadow-[#821a36]/40 transition-all transform hover:-translate-y-0.5 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[#fca5a5]" />
              Escanear Nota Fiscal
            </button>
          )}
        </div>
      </div>

      {/* 2. Banner de Alerta Urgente: Relatório Devolvido pelo Financeiro */}
      {returnedRdvs.length > 0 && (
        <div className="p-4 sm:p-5 rounded-2xl bg-[#3d1810] border-2 border-amber-500/80 text-amber-100 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in">
          <div className="flex items-start gap-3.5">
            <div className="p-2.5 rounded-xl bg-amber-500/20 border border-amber-400 text-amber-300 shrink-0">
              <AlertTriangle className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-black tracking-wider text-amber-400 block">
                Ação Necessária
              </span>
              <h4 className="text-sm sm:text-base font-bold text-white">
                {returnedRdvs.length === 1
                  ? `O relatório ${returnedRdvs[0].code} foi devolvido para correção`
                  : `Você tem ${returnedRdvs.length} relatórios devolvidos para correção`}
              </h4>
              <p className="text-xs text-amber-200/90 mt-0.5">
                {returnedRdvs[0].correctionRequest?.reason ||
                  'O Financeiro solicitou ajustes ou substituição de comprovantes antes da aprovação.'}
              </p>
            </div>
          </div>
          <button
            onClick={() => onSelectRDV(returnedRdvs[0].id)}
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs shadow-md transition-all shrink-0 cursor-pointer"
          >
            Ver Instruções e Corrigir →
          </button>
        </div>
      )}

      {/* 3. Guia Rápido de 3 Passos (Descomplicando para novos usuários) */}
      {showGuide && (
        <div className="bg-[#1b0914] rounded-2xl p-4 sm:p-5 border border-[#381123] shadow-sm space-y-3 animate-in fade-in">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#f4728f]">
                Como Funciona sua Prestação de Contas
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#2f0e1f] text-slate-300 font-semibold border border-[#48152e]">
                3 passos simples
              </span>
            </div>
            <button
              onClick={() => {
                setShowGuide(false);
                try {
                  localStorage.setItem('caprigo_dismiss_guide', 'true');
                } catch {}
              }}
              className="text-[11px] text-slate-400 hover:text-slate-200 transition-colors cursor-pointer flex items-center gap-1"
            >
              <span>Entendi, ocultar</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
            <div className="p-3.5 rounded-xl bg-[#230c1a] border border-[#3d1329] space-y-1.5">
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-lg bg-[#821a36] text-white flex items-center justify-center font-black text-xs shrink-0">
                  1
                </div>
                <span className="text-xs font-bold text-white">Crie a Viagem</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Informe o destino, as datas e se recebeu adiantamento corporativo da empresa.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#230c1a] border border-[#3d1329] space-y-1.5">
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-lg bg-[#821a36] text-white flex items-center justify-center font-black text-xs shrink-0">
                  2
                </div>
                <span className="text-xs font-bold text-white">Fotografe as Notas</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Aponte a câmera para os cupons fiscais. A IA do Capri Go preenche valor, CNPJ e data na hora.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#230c1a] border border-[#3d1329] space-y-1.5">
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-lg bg-[#821a36] text-white flex items-center justify-center font-black text-xs shrink-0">
                  3
                </div>
                <span className="text-xs font-bold text-white">Receba o Reembolso</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Envie o relatório ao Financeiro e acompanhe a conferência até o pagamento em conta.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 4. Cartão da Viagem Ativa em Destaque */}
      {featuredTrip && (
        <div className="bg-gradient-to-br from-[#4d0f28] via-[#3a0b1f] to-[#200713] rounded-3xl p-5 sm:p-7 border border-[#6b1838] shadow-2xl relative overflow-hidden text-white">
          <div className="absolute -right-20 -top-20 w-80 h-80 rounded-full bg-[#821a36]/25 blur-3xl pointer-events-none" />

          <div className="relative z-10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-black/40 text-slate-200 font-mono text-xs font-bold border border-white/10 tracking-wide">
                  {featuredTrip.code}
                </span>
                <span className="px-2.5 py-1 rounded-md bg-[#7a1837] text-[#fca5a5] text-[10px] uppercase font-extrabold tracking-wider">
                  Viagem Principal
                </span>
              </div>

              <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                featuredTrip.status === 'Em Análise'
                  ? 'bg-[#3b2112] text-[#fcd34d] border-[#b45309]/60'
                  : featuredTrip.status === 'Devolvido para Correção'
                  ? 'bg-rose-950 text-rose-300 border-rose-800'
                  : featuredTrip.status === 'Aprovado'
                  ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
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
                  <MapPin className="w-3.5 h-3.5 text-[#f4728f]" />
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
                onClick={() => onSelectRDV(featuredTrip.id)}
                className="w-full py-3 px-4 rounded-xl bg-white/10 hover:bg-white/15 active:bg-white/20 text-white font-bold text-xs sm:text-sm flex items-center justify-between transition-all border border-white/15 cursor-pointer shadow-md"
              >
                <span>Abrir detalhes da viagem e lançar comprovantes</span>
                <ArrowRight className="w-4 h-4 text-[#f4728f]" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Métricas Claras e Relevantes para o Viajante */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Saldo a Reembolsar */}
        <div className="bg-[#1c0a15] rounded-2xl p-4 sm:p-5 border border-[#381123] shadow-xs">
          <span className="text-[11px] sm:text-xs font-semibold text-slate-400 block truncate">
            Saldo a Receber
          </span>
          <p className="text-lg sm:text-2xl font-black text-emerald-400 mt-1">
            R$ {totalReimbursementBalance.toFixed(2)}
          </p>
          <span className="text-[10px] sm:text-[11px] text-slate-400 block mt-0.5">
            Depósito em sua conta
          </span>
        </div>

        {/* Total Gasto Lançado */}
        <div className="bg-[#1c0a15] rounded-2xl p-4 sm:p-5 border border-[#381123] shadow-xs">
          <span className="text-[11px] sm:text-xs font-semibold text-slate-400 block truncate">
            Total Declarado
          </span>
          <p className="text-lg sm:text-2xl font-black text-white mt-1">
            R$ {totalSpentAll.toFixed(2)}
          </p>
          <span className="text-[10px] sm:text-[11px] text-slate-400 block mt-0.5">
            Notas fiscais + Km
          </span>
        </div>

        {/* Adiantamento */}
        <div className="bg-[#1c0a15] rounded-2xl p-4 sm:p-5 border border-[#381123] shadow-xs">
          <span className="text-[11px] sm:text-xs font-semibold text-slate-400 block truncate">
            Adiantamento Concedido
          </span>
          <p className="text-lg sm:text-2xl font-black text-amber-300 mt-1">
            R$ {totalAdvances.toFixed(2)}
          </p>
          <span className="text-[10px] sm:text-[11px] text-slate-400 block mt-0.5">
            Valor pago antes da viagem
          </span>
        </div>

        {/* Viagens Ativas */}
        <div className="bg-[#1c0a15] rounded-2xl p-4 sm:p-5 border border-[#381123] shadow-xs">
          <span className="text-[11px] sm:text-xs font-semibold text-slate-400 block truncate">
            Minhas Viagens
          </span>
          <p className="text-lg sm:text-2xl font-black text-[#f4728f] mt-1">
            {computedRdvs.length}
          </p>
          <span className="text-[10px] sm:text-[11px] text-slate-400 block mt-0.5">
            {pendingApprovalRdvs.length} em análise no financeiro
          </span>
        </div>
      </div>

      {/* 6. Central de Viagens (Sem necessidade de trocar de tela) */}
      <div className="bg-[#1c0a15] rounded-2xl border border-[#381123] shadow-xs overflow-hidden">
        {/* Header da Seção com Abas e Busca */}
        <div className="p-4 sm:p-5 border-b border-[#361023] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">
                Minhas Viagens & Prestações de Contas
              </h2>
              <p className="text-xs text-slate-400">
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
                className="w-full text-xs pl-8 pr-3 py-2 rounded-xl bg-[#280c1d] border border-[#44152e] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#f4728f]"
              />
            </div>
          </div>

          {/* Abas Rápidas por Status */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <button
              onClick={() => setTripFilter('todas')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                tripFilter === 'todas'
                  ? 'bg-[#821a36] text-white shadow-sm'
                  : 'bg-[#250d1b] text-slate-300 hover:bg-[#341126]'
              }`}
            >
              Todas ({computedRdvs.length})
            </button>

            <button
              onClick={() => setTripFilter('rascunho')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                tripFilter === 'rascunho'
                  ? 'bg-[#821a36] text-white shadow-sm'
                  : 'bg-[#250d1b] text-slate-300 hover:bg-[#341126]'
              }`}
            >
              Em Aberto / Rascunho ({draftRdvs.length})
            </button>

            <button
              onClick={() => setTripFilter('analise')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                tripFilter === 'analise'
                  ? 'bg-[#821a36] text-white shadow-sm'
                  : 'bg-[#250d1b] text-slate-300 hover:bg-[#341126]'
              }`}
            >
              Em Análise no Financeiro ({pendingApprovalRdvs.length})
            </button>

            {returnedRdvs.length > 0 && (
              <button
                onClick={() => setTripFilter('devolvido')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  tripFilter === 'devolvido'
                    ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                    : 'bg-amber-950/80 text-amber-300 border border-amber-800'
                }`}
              >
                Requer Correção ({returnedRdvs.length})
              </button>
            )}

            <button
              onClick={() => setTripFilter('aprovado')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                tripFilter === 'aprovado'
                  ? 'bg-[#821a36] text-white shadow-sm'
                  : 'bg-[#250d1b] text-slate-300 hover:bg-[#341126]'
              }`}
            >
              Aprovadas / Concluídas ({approvedRdvs.length})
            </button>
          </div>
        </div>

        {/* Lista de Viagens em Cards Intuitivos */}
        <div className="p-4 sm:p-5">
          {filteredTrips.length === 0 ? (
            <div className="p-8 text-center text-slate-400 space-y-3">
              <Plane className="w-10 h-10 text-slate-600 mx-auto" />
              <p className="text-sm font-semibold text-slate-200">
                Nenhuma viagem encontrada com o filtro selecionado
              </p>
              {canCreate && (
                <button
                  onClick={onOpenNewRDV}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#821a36] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Criar Nova Viagem
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredTrips.map(r => {
                const rdvExp = visibleExpenses.filter(e => e.rdvId === r.id);
                const totalTrip = (r.totalExpenses || 0) + (r.totalMileage || 0);

                return (
                  <div
                    key={r.id}
                    onClick={() => onSelectRDV(r.id)}
                    className="p-4 rounded-2xl border border-[#361023] hover:border-[#821a36] bg-[#220c19] hover:bg-[#2b0f20] transition-all cursor-pointer group shadow-xs flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="font-mono text-xs font-extrabold text-[#f4728f]">
                          {r.code}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            r.status === 'Aprovado' || r.status === 'Reembolsado'
                              ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                              : r.status === 'Em Análise'
                              ? 'bg-amber-950/80 text-amber-300 border-amber-800'
                              : r.status === 'Devolvido para Correção'
                              ? 'bg-rose-950/90 text-rose-300 border-rose-700 font-black'
                              : 'bg-slate-900 text-slate-300 border-slate-700'
                          }`}
                        >
                          {r.status}
                        </span>
                      </div>

                      <h3 className="text-sm font-bold text-white group-hover:text-[#f4728f] transition-colors line-clamp-1">
                        {r.title}
                      </h3>

                      <div className="flex items-center gap-3 text-xs text-slate-400 mt-1">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#f4728f]" />
                          {r.destination}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-slate-500" />
                          {r.departureDate} a {r.returnDate}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#341124] flex items-center justify-between text-xs">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Total Declarado</span>
                        <span className="text-sm font-black text-white">
                          R$ {totalTrip.toFixed(2)}
                        </span>
                        <span className="text-[10px] text-slate-400 block">
                          {rdvExp.length} comprovantes
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#f4728f] group-hover:underline flex items-center gap-1">
                          Acessar Viagem <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 7. Distribuição de Gastos (Opcional/Recolhível para não poluir) */}
      <div className="bg-[#1c0a15] rounded-2xl border border-[#381123] shadow-xs overflow-hidden">
        <button
          onClick={() => setShowCategoryBreakdown(!showCategoryBreakdown)}
          className="w-full p-4 flex items-center justify-between text-left text-slate-300 hover:text-white cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#f4728f]" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Distribuição dos Gastos por Categoria
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>{showCategoryBreakdown ? 'Ocultar gráfico' : 'Ver distribuição'}</span>
            {showCategoryBreakdown ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </button>

        {showCategoryBreakdown && (
          <div className="p-4 sm:p-5 pt-0 border-t border-[#361023] space-y-3 animate-in fade-in">
            {categoryEntries.length === 0 ? (
              <p className="text-xs text-slate-400">Nenhuma despesa lançada ainda.</p>
            ) : (
              categoryEntries.map(([cat, total]) => {
                const pct = Math.round((total / (totalSpentAll || 1)) * 100);
                const barWidth = Math.round((total / maxCategoryVal) * 100);
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-300">{cat}</span>
                      <span className="text-white font-bold">
                        R$ {total.toFixed(2)}{' '}
                        <span className="text-slate-500 font-normal text-[11px]">({pct}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#14080e] rounded-full overflow-hidden border border-[#361023]">
                      <div
                        style={{ width: `${barWidth}%` }}
                        className="h-full bg-gradient-to-r from-[#821a36] via-[#b82750] to-[#f4728f] rounded-full transition-all duration-500"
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

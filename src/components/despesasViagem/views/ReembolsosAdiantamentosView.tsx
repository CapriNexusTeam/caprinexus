import React, { useState, useMemo } from 'react';
import {
  Wallet,
  DollarSign,
  User,
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownLeft,
  Search,
  Filter,
  FileText,
  CreditCard,
  Send,
  Building,
  Check,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { RDVReport, Expense, MileageRecord } from '../types/rdv';
import { calculateRDVFinancials, ActiveUser, StorageService } from '../services/storage';
import { useToast } from '../components/Toast';

interface ReembolsosAdiantamentosViewProps {
  rdvs: RDVReport[];
  expenses: Expense[];
  mileage: MileageRecord[];
  activeUser: ActiveUser;
  onSelectRDV: (rdvId: string) => void;
  onUpdateRDV: (updated: RDVReport) => void;
}

export const ReembolsosAdiantamentosView: React.FC<ReembolsosAdiantamentosViewProps> = ({
  rdvs,
  expenses,
  mileage,
  activeUser,
  onSelectRDV,
  onUpdateRDV
}) => {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | 'reembolsar' | 'devolver' | 'quitado'>('todos');
  const [expandedCollab, setExpandedCollab] = useState<string | null>(null);

  // Calcula valores financeiros rigorosamente para cada RDV
  const computedRdvs = useMemo(() => {
    return rdvs.map(r => calculateRDVFinancials(r, expenses, mileage));
  }, [rdvs, expenses, mileage]);

  // Filtra por permissão: Viajante só vê os seus; Financeiro e Administrador veem todos
  const visibleRdvs = useMemo(() => {
    let list = computedRdvs;
    if (activeUser.role === 'Viajante') {
      const email = activeUser.email.toLowerCase().trim();
      list = list.filter(r => (r.employeeEmail || '').toLowerCase().trim() === email);
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase().trim();
      list = list.filter(
        r =>
          r.code.toLowerCase().includes(term) ||
          r.employeeName.toLowerCase().includes(term) ||
          r.title.toLowerCase().includes(term) ||
          r.destination.toLowerCase().includes(term) ||
          (r.costCenter && r.costCenter.toLowerCase().includes(term))
      );
    }

    if (statusFilter === 'reembolsar') {
      list = list.filter(r => (r.financialBreakdown?.additionalReimbursementDue || 0) > 0);
    } else if (statusFilter === 'devolver') {
      list = list.filter(r => (r.financialBreakdown?.refundDue || 0) > 0);
    } else if (statusFilter === 'quitado') {
      list = list.filter(
        r =>
          (r.financialBreakdown?.additionalReimbursementDue || 0) === 0 &&
          (r.financialBreakdown?.refundDue || 0) === 0
      );
    }

    return list;
  }, [computedRdvs, activeUser, searchTerm, statusFilter]);

  // Agrupamento por colaborador para visão executiva
  const groupedByCollaborator = useMemo(() => {
    const map = new Map<string, {
      collaboratorName: string;
      collaboratorEmail: string;
      pixKey?: string;
      rdvs: typeof visibleRdvs;
      totalAdvance: number;
      totalOwnResource: number;
      totalMileage: number;
      netReimbursementDue: number;
      netRefundDue: number;
    }>();

    for (const r of visibleRdvs) {
      const key = (r.employeeEmail || r.employeeName).toLowerCase().trim();
      const existing = map.get(key) || {
        collaboratorName: r.employeeName,
        collaboratorEmail: r.employeeEmail,
        pixKey: r.pixKey || 'Chave cadastrada no RH',
        rdvs: [],
        totalAdvance: 0,
        totalOwnResource: 0,
        totalMileage: 0,
        netReimbursementDue: 0,
        netRefundDue: 0
      };

      existing.rdvs.push(r);
      const fb = r.financialBreakdown;
      existing.totalAdvance += fb?.advanceAmount || r.advanceAmount || 0;
      existing.totalOwnResource += fb?.totalRecursoProprio || 0;
      existing.totalMileage += r.totalMileage || 0;

      if ((fb?.additionalReimbursementDue || 0) > 0) {
        existing.netReimbursementDue += fb?.additionalReimbursementDue || 0;
      }
      if ((fb?.refundDue || 0) > 0) {
        existing.netRefundDue += fb?.refundDue || 0;
      }

      map.set(key, existing);
    }

    return Array.from(map.values());
  }, [visibleRdvs]);

  // Totais Gerais
  const totalReimbursementPending = useMemo(() => {
    return visibleRdvs.reduce((acc, curr) => acc + (curr.financialBreakdown?.additionalReimbursementDue || 0), 0);
  }, [visibleRdvs]);

  const totalRefundPending = useMemo(() => {
    return visibleRdvs.reduce((acc, curr) => acc + (curr.financialBreakdown?.refundDue || 0), 0);
  }, [visibleRdvs]);

  const totalAdvanceDistributed = useMemo(() => {
    return visibleRdvs.reduce((acc, curr) => acc + (curr.advanceAmount || 0), 0);
  }, [visibleRdvs]);

  const totalOwnResourceSpent = useMemo(() => {
    return visibleRdvs.reduce((acc, curr) => acc + (curr.financialBreakdown?.totalRecursoProprio || 0), 0);
  }, [visibleRdvs]);

  const handleMarkAsPaid = (rdv: RDVReport) => {
    if (!StorageService.canAuditRDV(activeUser)) {
      toast({
        type: 'error',
        title: 'Acesso Negado',
        description: 'Apenas os perfis Financeiro e Administrador podem liquidar reembolsos.'
      });
      return;
    }

    const updated: RDVReport = {
      ...rdv,
      reimbursementStatus: 'Pago',
      reimbursementDate: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    onUpdateRDV(updated);
    toast({
      type: 'success',
      title: 'Reembolso Liquidado',
      description: `O acerto do relatório ${rdv.code} foi marcado como quitado com sucesso.`
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in pb-12">
      {/* Cabeçalho do Painel */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2.5">
            <Wallet className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            <span>Controle de Reembolsos e Conciliação de Adiantamentos</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Apuração líquida de valores devidos aos colaboradores. Somente despesas pagas com Recurso Próprio geram reembolso pessoal.
          </p>
        </div>
      </div>

      {/* Cartões de Indicadores (KPIs) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Reembolsos a Pagar */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">
            <span>Reembolsos a Pagar</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
            R$ {totalReimbursementPending.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Despesas com Recurso Próprio excedentes ao adiantamento
          </p>
        </div>

        {/* Saldos a Devolver à Empresa */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">
            <span>Valores a Devolver</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">
            R$ {totalRefundPending.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Adiantamentos não consumidos a retornar à empresa
          </p>
        </div>

        {/* Total Adiantado */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">
            <span>Adiantamentos Liberados</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            R$ {totalAdvanceDistributed.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Total em dinheiro adiantado antes das viagens
          </p>
        </div>

        {/* Total Recurso Próprio Realizado */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">
            <span>Despesas Recurso Próprio</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            R$ {totalOwnResourceSpent.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Exclui cartões corporativos e notas faturadas
          </p>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar por colaborador, código RDV, título ou destino..."
            className="w-full text-xs pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" /> Filtrar:
          </span>
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as any)}
            className="text-xs px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold focus:outline-none"
          >
            <option value="todos">Todos os Saldos</option>
            <option value="reembolsar">Somente a Reembolsar</option>
            <option value="devolver">Somente a Devolver</option>
            <option value="quitado">Quitados</option>
          </select>
        </div>
      </div>

      {/* Visão Agrupada por Colaborador */}
      <div className="space-y-4">
        <h3 className="text-sm font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
          <User className="w-4 h-4 text-emerald-500" />
          <span>Apuração por Colaborador ({groupedByCollaborator.length})</span>
        </h3>

        {groupedByCollaborator.length === 0 ? (
          <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-400">
            Nenhum relatório ou acerto pendente encontrado para os critérios selecionados.
          </div>
        ) : (
          groupedByCollaborator.map(collab => {
            const isExpanded = expandedCollab === collab.collaboratorEmail;
            const netBalance = collab.netReimbursementDue - collab.netRefundDue;

            return (
              <div
                key={collab.collaboratorEmail}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden transition-all"
              >
                {/* Linha Resumo do Colaborador */}
                <div
                  onClick={() => setExpandedCollab(isExpanded ? null : collab.collaboratorEmail)}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-850/60 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 font-black text-sm">
                      {collab.collaboratorName.charAt(0).toUpperCase()}
                    </div>
                    <div className="truncate">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                          {collab.collaboratorName}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono">
                          {collab.rdvs.length} RDV(s)
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {collab.collaboratorEmail} · PIX: <strong className="text-slate-700 dark:text-slate-300">{collab.pixKey}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-6 shrink-0">
                    <div className="text-right">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        Saldo Consolidado
                      </span>
                      <span
                        className={`text-base font-black font-mono ${
                          netBalance > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : netBalance < 0
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {netBalance > 0
                          ? `A Reembolsar: R$ ${netBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                          : netBalance < 0
                          ? `A Devolver: R$ ${Math.abs(netBalance).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                          : 'Quitado (R$ 0,00)'}
                      </span>
                    </div>

                    <div className="text-slate-400">
                      {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                    </div>
                  </div>
                </div>

                {/* Detalhamento dos RDVs deste Colaborador */}
                {isExpanded && (
                  <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/40 space-y-3">
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider font-bold">
                            <th className="py-2 px-3">Código RDV</th>
                            <th className="py-2 px-3">Destino / Período</th>
                            <th className="py-2 px-3 text-right">Adiantamento</th>
                            <th className="py-2 px-3 text-right">Recurso Próprio</th>
                            <th className="py-2 px-3 text-right">Saldo Líquido</th>
                            <th className="py-2 px-3 text-center">Status</th>
                            <th className="py-2 px-3 text-center">Ações</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                          {collab.rdvs.map(r => {
                            const fb = r.financialBreakdown;
                            const isReimbursement = (fb?.additionalReimbursementDue || 0) > 0;
                            const isRefund = (fb?.refundDue || 0) > 0;
                            const isPaid = r.reimbursementStatus === 'Pago';

                            return (
                              <tr key={r.id} className="hover:bg-white dark:hover:bg-slate-900/60 transition-colors">
                                <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white">
                                  {r.code}
                                </td>
                                <td className="py-3 px-3">
                                  <div className="font-semibold text-slate-800 dark:text-slate-200">{r.destination}</div>
                                  <div className="text-[10px] text-slate-400">
                                    {r.departureDate} a {r.returnDate}
                                  </div>
                                </td>
                                <td className="py-3 px-3 text-right font-mono text-slate-600 dark:text-slate-300">
                                  R$ {(fb?.advanceAmount || r.advanceAmount || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </td>
                                <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 dark:text-white">
                                  R$ {(fb?.totalRecursoProprio || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </td>
                                <td className="py-3 px-3 text-right font-mono font-bold">
                                  {isReimbursement && (
                                    <span className="text-emerald-600 dark:text-emerald-400">
                                      + R$ {(fb?.additionalReimbursementDue || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                  )}
                                  {isRefund && (
                                    <span className="text-amber-600 dark:text-amber-400">
                                      - R$ {(fb?.refundDue || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                  )}
                                  {!isReimbursement && !isRefund && (
                                    <span className="text-slate-400">R$ 0,00</span>
                                  )}
                                </td>
                                <td className="py-3 px-3 text-center">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      isPaid
                                        ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                        : isReimbursement
                                        ? 'bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                                        : isRefund
                                        ? 'bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                                    }`}
                                  >
                                    {isPaid ? 'Liquidado' : isReimbursement ? 'A Reembolsar' : isRefund ? 'Devolução Pendente' : 'Equilibrado'}
                                  </span>
                                </td>
                                <td className="py-3 px-3 text-center">
                                  <div className="flex items-center justify-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => onSelectRDV(r.id)}
                                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-[11px] transition-colors cursor-pointer"
                                    >
                                      Ver RDV
                                    </button>

                                    {StorageService.canAuditRDV(activeUser) && !isPaid && (
                                      <button
                                        type="button"
                                        onClick={() => handleMarkAsPaid(r)}
                                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition-colors cursor-pointer flex items-center gap-1"
                                      >
                                        <Check className="w-3 h-3" />
                                        <span>Liquidar</span>
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

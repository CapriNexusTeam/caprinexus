import React, { useState, useMemo } from 'react';
import {
  CreditCard,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Filter,
  Search,
  Calendar,
  Building,
  User,
  DollarSign,
  FileText,
  Upload,
  Check,
  ShieldCheck,
  Receipt
} from 'lucide-react';
import { RDVReport, Expense, PaymentMethod } from '../types/rdv';
import { ActiveUser, StorageService } from '../services/storage';
import { useToast } from '../components/Toast';

interface ConciliacaoCartoesViewProps {
  rdvs: RDVReport[];
  expenses: Expense[];
  activeUser: ActiveUser;
  onUpdateExpense: (updated: Expense) => void;
  onSelectRDV: (rdvId: string) => void;
}

type CardType = 'VISA_5945' | 'AMEX_69' | 'VISA_5947';

const CARD_CONFIGS: Record<CardType, { label: string; lastDigits: string; brand: string; themeColor: string; bgGradient: string }> = {
  VISA_5945: {
    label: 'VISA final 5945',
    lastDigits: '5945',
    brand: 'VISA Corporate',
    themeColor: 'blue',
    bgGradient: 'from-blue-600 to-indigo-800'
  },
  AMEX_69: {
    label: 'AMEX final 69',
    lastDigits: '69',
    brand: 'American Express Corporate',
    themeColor: 'emerald',
    bgGradient: 'from-emerald-600 to-teal-800'
  },
  VISA_5947: {
    label: 'VISA final 5947',
    lastDigits: '5947',
    brand: 'VISA Corporate Gold',
    themeColor: 'amber',
    bgGradient: 'from-amber-600 to-yellow-800'
  }
};

export const ConciliacaoCartoesView: React.FC<ConciliacaoCartoesViewProps> = ({
  rdvs,
  expenses,
  activeUser,
  onUpdateExpense,
  onSelectRDV
}) => {
  const { toast } = useToast();
  const [activeCard, setActiveCard] = useState<CardType>('VISA_5945');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMissingReceipt, setFilterMissingReceipt] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'todos' | 'pendentes' | 'conciliados'>('todos');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Identifica despesas que pertencem a determinado cartão corporativo
  const matchCardExpense = (exp: Expense, card: CardType): boolean => {
    const pm = (exp.paymentMethod || '').toLowerCase();
    if (card === 'VISA_5945') {
      return pm.includes('5945');
    }
    if (card === 'AMEX_69') {
      return pm.includes('amex') || pm.includes('69');
    }
    if (card === 'VISA_5947') {
      return pm.includes('5947');
    }
    return false;
  };

  // Despesas filtradas para o cartão selecionado
  const cardExpenses = useMemo(() => {
    return expenses.filter(e => matchCardExpense(e, activeCard));
  }, [expenses, activeCard]);

  // Aplicação dos filtros secundários (busca, período, comprovante, conciliação)
  const filteredExpenses = useMemo(() => {
    return cardExpenses.filter(exp => {
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const est = exp.establishment.toLowerCase();
        const user = (exp.userName || exp.userEmail || '').toLowerCase();
        const cnpj = (exp.cnpj || '').toLowerCase();
        if (!est.includes(term) && !user.includes(term) && !cnpj.includes(term)) {
          return false;
        }
      }

      if (filterMissingReceipt) {
        if (exp.receiptImageUrl) return false;
      }

      if (statusFilter === 'conciliados' && !exp.cardReconciled) return false;
      if (statusFilter === 'pendentes' && exp.cardReconciled) return false;

      if (startDate && exp.date < startDate) return false;
      if (endDate && exp.date > endDate) return false;

      return true;
    });
  }, [cardExpenses, searchTerm, filterMissingReceipt, statusFilter, startDate, endDate]);

  // Métricas agregadas do cartão selecionado
  const totalAmount = useMemo(() => {
    return cardExpenses.reduce((sum, exp) => sum + exp.totalAmount, 0);
  }, [cardExpenses]);

  const reconciledAmount = useMemo(() => {
    return cardExpenses.filter(e => e.cardReconciled).reduce((sum, exp) => sum + exp.totalAmount, 0);
  }, [cardExpenses]);

  const pendingAmount = useMemo(() => {
    return totalAmount - reconciledAmount;
  }, [totalAmount, reconciledAmount]);

  const missingReceiptsCount = useMemo(() => {
    return cardExpenses.filter(e => !e.receiptImageUrl).length;
  }, [cardExpenses]);

  const toggleReconciliation = (exp: Expense) => {
    if (!StorageService.canAuditRDV(activeUser)) {
      toast({
        type: 'error',
        title: 'Acesso Restrito',
        description: 'Apenas os perfis Financeiro e Administrador podem conciliar lançamentos.'
      });
      return;
    }

    const updated: Expense = {
      ...exp,
      cardReconciled: !exp.cardReconciled,
      cardReconciledAt: !exp.cardReconciled ? new Date().toISOString() : undefined,
      cardReconciledBy: !exp.cardReconciled ? `${activeUser.name} (${activeUser.role})` : undefined,
      updatedAt: new Date().toISOString()
    };

    onUpdateExpense(updated);

    toast({
      type: updated.cardReconciled ? 'success' : 'info',
      title: updated.cardReconciled ? 'Despesa Conciliada' : 'Conciliação Removida',
      description: `Lançamento "${exp.establishment}" atualizado com sucesso.`
    });
  };

  const currentCardConfig = CARD_CONFIGS[activeCard];

  return (
    <div className="space-y-6 animate-in fade-in pb-12">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2.5">
            <CreditCard className="w-6 h-6 text-rose-500" />
            <span>Conciliação de Cartões Corporativos</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Gestão individualizada dos cartões empresariais, auditoria de faturas, identificação de despesas sem comprovante e confronto contábil.
          </p>
        </div>
      </div>

      {/* Seleção do Cartão Corporativo (Cards Interativos) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(Object.keys(CARD_CONFIGS) as CardType[]).map(cardKey => {
          const cfg = CARD_CONFIGS[cardKey];
          const isSelected = activeCard === cardKey;
          const exps = expenses.filter(e => matchCardExpense(e, cardKey));
          const total = exps.reduce((s, e) => s + e.totalAmount, 0);
          const reconciled = exps.filter(e => e.cardReconciled).length;
          const missing = exps.filter(e => !e.receiptImageUrl).length;

          return (
            <button
              key={cardKey}
              type="button"
              onClick={() => setActiveCard(cardKey)}
              className={`p-5 rounded-2xl text-left transition-all cursor-pointer border relative overflow-hidden ${
                isSelected
                  ? 'bg-gradient-to-br ' + cfg.bgGradient + ' text-white border-transparent shadow-lg scale-[1.01]'
                  : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-[11px] font-mono tracking-widest uppercase font-bold ${isSelected ? 'text-white/80' : 'text-slate-400'}`}>
                  {cfg.brand}
                </span>
                <CreditCard className={`w-5 h-5 ${isSelected ? 'text-white' : 'text-slate-400'}`} />
              </div>

              <div className="mt-4">
                <span className={`text-xs block ${isSelected ? 'text-white/70' : 'text-slate-400'}`}>
                  Número Final
                </span>
                <span className="text-xl font-mono font-black tracking-wider">
                  •••• •••• •••• {cfg.lastDigits}
                </span>
              </div>

              <div className="mt-4 pt-3 border-t border-white/20 dark:border-slate-800 flex items-center justify-between text-xs">
                <div>
                  <span className={`block text-[10px] ${isSelected ? 'text-white/70' : 'text-slate-400'}`}>
                    Total Faturado
                  </span>
                  <span className="font-mono font-black text-sm">
                    R$ {total.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="text-right">
                  <span className={`block text-[10px] ${isSelected ? 'text-white/70' : 'text-slate-400'}`}>
                    Conciliação
                  </span>
                  <span className="font-bold text-[11px]">
                    {reconciled}/{exps.length} lançamentos
                  </span>
                </div>
              </div>

              {missing > 0 && (
                <div className={`mt-2 text-[10px] font-bold flex items-center gap-1 ${isSelected ? 'text-amber-200' : 'text-rose-500'}`}>
                  <AlertTriangle className="w-3 h-3" />
                  <span>{missing} despesa(s) sem comprovante</span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Painel de Indicadores do Cartão Ativo */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Total do Cartão</span>
          <div className="text-xl font-black font-mono text-slate-900 dark:text-white mt-1">
            R$ {totalAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5">{cardExpenses.length} lançamentos no total</p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">Conciliado</span>
          <div className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1">
            R$ {reconciledAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5">Auditado com a fatura bancária</p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 block">Pendente de Conciliação</span>
          <div className="text-xl font-black font-mono text-amber-600 dark:text-amber-400 mt-1">
            R$ {pendingAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5">Aguardando conferência com a fatura</p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 block">Sem Comprovante</span>
          <div className="text-xl font-black font-mono text-rose-600 dark:text-rose-400 mt-1">
            {missingReceiptsCount}
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5">Lançamentos sem anexo fiscal</p>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar por estabelecimento, viajante ou CNPJ..."
            className="w-full text-xs pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            title="Data inicial"
          />
          <span className="text-slate-400">até</span>
          <input
            type="date"
            value={endDate}
            onChange={e => setEndDate(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            title="Data final"
          />

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as any)}
            className="text-xs px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold"
          >
            <option value="todos">Todos os Status</option>
            <option value="pendentes">Apenas Pendentes</option>
            <option value="conciliados">Apenas Conciliados</option>
          </select>

          <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={filterMissingReceipt}
              onChange={e => setFilterMissingReceipt(e.target.checked)}
              className="rounded text-rose-600 focus:ring-rose-500"
            />
            <span className="font-semibold text-slate-700 dark:text-slate-300">Sem comprovante</span>
          </label>
        </div>
      </div>

      {/* Tabela de Lançamentos do Cartão */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 dark:bg-slate-850/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
          <span className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Receipt className="w-4 h-4 text-rose-500" />
            Lançamentos Faturados no {currentCardConfig.label} ({filteredExpenses.length})
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Total exibido: <strong className="text-slate-900 dark:text-white font-mono">R$ {filteredExpenses.reduce((s, e) => s + e.totalAmount, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider font-bold">
                <th className="py-2.5 px-3 text-center">Conciliado</th>
                <th className="py-2.5 px-3">Data</th>
                <th className="py-2.5 px-3">Estabelecimento / CNPJ</th>
                <th className="py-2.5 px-3">Categoria</th>
                <th className="py-2.5 px-3">Viajante / RDV</th>
                <th className="py-2.5 px-3 text-right">Valor Original</th>
                <th className="py-2.5 px-3 text-right">Valor (BRL)</th>
                <th className="py-2.5 px-3 text-center">Comprovante</th>
                <th className="py-2.5 px-3 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    Nenhuma despesa localizada com os filtros selecionados para este cartão.
                  </td>
                </tr>
              ) : (
                filteredExpenses.map(exp => {
                  const rdv = rdvs.find(r => r.id === exp.rdvId);
                  const isForeign = exp.currency && exp.currency !== 'BRL';

                  return (
                    <tr key={exp.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-850/40 transition-colors">
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleReconciliation(exp)}
                          title={exp.cardReconciled ? 'Despesa conciliada. Clique para desmarcar.' : 'Clique para marcar como conciliada com a fatura.'}
                          className={`p-1 rounded-lg transition-colors cursor-pointer ${
                            exp.cardReconciled
                              ? 'text-emerald-600 hover:text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60'
                              : 'text-slate-300 hover:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <CheckCircle2 className="w-5 h-5" />
                        </button>
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300">
                        {exp.date}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900 dark:text-white truncate max-w-xs">
                          {exp.establishment}
                        </div>
                        {exp.cnpj && (
                          <div className="font-mono text-[10px] text-slate-400">
                            {exp.cnpj}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {exp.category}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {exp.userName || exp.userEmail || rdv?.employeeName || 'Colaborador'}
                        </div>
                        {rdv && (
                          <button
                            type="button"
                            onClick={() => onSelectRDV(rdv.id)}
                            className="font-mono text-[10px] text-rose-600 hover:underline cursor-pointer"
                          >
                            {rdv.code}
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-500 dark:text-slate-400">
                        {isForeign ? `${exp.currency} ${(exp.originalAmount || 0).toFixed(2)}` : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        R$ {exp.totalAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {exp.receiptImageUrl ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950 px-2 py-0.5 rounded-full">
                            <FileText className="w-3 h-3" /> Anexado
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950 px-2 py-0.5 rounded-full">
                            <AlertTriangle className="w-3 h-3" /> Ausente
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {rdv && (
                          <button
                            type="button"
                            onClick={() => onSelectRDV(rdv.id)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-[11px] transition-colors cursor-pointer"
                          >
                            Ver RDV
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

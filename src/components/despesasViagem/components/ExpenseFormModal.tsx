import React, { useState, useEffect } from 'react';
import { X, Building, Calendar, DollarSign, Plus, Trash2, Check } from 'lucide-react';
import { Expense, ExpenseCategory, PaymentMethod, ExpenseItem, RDVReport } from '../types/rdv';
import { StorageService } from '../services/storage';
import { useToast } from './Toast';

interface ExpenseFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (expense: Expense) => void;
  editingExpense?: Expense | null;
  targetRdvId?: string;
  availableRdvs: RDVReport[];
}

export const ExpenseFormModal: React.FC<ExpenseFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingExpense,
  targetRdvId,
  availableRdvs
}) => {
  const { toast } = useToast();

  const [rdvId, setRdvId] = useState(targetRdvId || '');
  const [establishment, setEstablishment] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [receiptNumber, setReceiptNumber] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState('12:00');
  const [totalAmount, setTotalAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Alimentação');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cartão Pessoal');
  const [isFiscalDocument, setIsFiscalDocument] = useState(true);
  const [fiscalKey, setFiscalKey] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<ExpenseItem[]>([]);

  useEffect(() => {
    if (editingExpense) {
      setRdvId(editingExpense.rdvId || '');
      setEstablishment(editingExpense.establishment);
      setCnpj(editingExpense.cnpj || '');
      setReceiptNumber(editingExpense.receiptNumber || '');
      setDate(editingExpense.date);
      setTime(editingExpense.time || '12:00');
      setTotalAmount(editingExpense.totalAmount.toString());
      setCategory(editingExpense.category);
      setPaymentMethod(editingExpense.paymentMethod);
      setIsFiscalDocument(editingExpense.isFiscalDocument);
      setFiscalKey(editingExpense.fiscalKey || '');
      setNotes(editingExpense.notes || '');
      setItems(editingExpense.items || []);
    } else {
      setRdvId(targetRdvId || (availableRdvs[0]?.id || ''));
      setEstablishment('');
      setCnpj('');
      setReceiptNumber('');
      setDate(new Date().toISOString().split('T')[0]);
      setTime('12:00');
      setTotalAmount('');
      setCategory('Alimentação');
      setPaymentMethod('Cartão Pessoal');
      setIsFiscalDocument(true);
      setFiscalKey('');
      setNotes('');
      setItems([]);
    }
  }, [editingExpense, isOpen, targetRdvId, availableRdvs]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!establishment.trim()) {
      toast({
        type: 'warning',
        title: 'Campo obrigatório',
        description: 'Informe o nome ou razão social do estabelecimento.'
      });
      return;
    }

    const numAmount = parseFloat(totalAmount.replace(',', '.')) || 0;
    if (numAmount <= 0) {
      toast({
        type: 'warning',
        title: 'Valor inválido',
        description: 'O valor da despesa deve ser maior que zero.'
      });
      return;
    }

    const activeUser = StorageService.getActiveUser();

    const expense: Expense = {
      id: editingExpense ? editingExpense.id : `exp-${Date.now()}`,
      rdvId: rdvId || undefined,
      establishment: establishment.trim(),
      cnpj: cnpj.trim() || undefined,
      receiptNumber: receiptNumber.trim() || undefined,
      date,
      time,
      totalAmount: numAmount,
      category,
      paymentMethod,
      isFiscalDocument,
      fiscalKey: fiscalKey.trim() || undefined,
      items: items.length > 0 ? items : [
        {
          id: `item-${Date.now()}`,
          description: establishment,
          quantity: 1,
          unitPrice: numAmount,
          totalPrice: numAmount
        }
      ],
      receiptImageUrl: editingExpense?.receiptImageUrl,
      receiptThumbnail: editingExpense?.receiptThumbnail,
      confidence: editingExpense?.confidence,
      notes: notes.trim() || undefined,
      userId: editingExpense?.userId || activeUser.id,
      userEmail: editingExpense?.userEmail || activeUser.email,
      userName: editingExpense?.userName || activeUser.name,
      createdAt: editingExpense ? editingExpense.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    onSave(expense);
    toast({
      type: 'success',
      title: editingExpense ? 'Despesa atualizada!' : 'Despesa adicionada!',
      description: `${expense.establishment} — R$ ${numAmount.toFixed(2)}`
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6 animate-in zoom-in-95">
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-850/80 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {editingExpense ? 'Editar Despesa' : 'Novo Lançamento Manual de Despesa'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cadastre ou altere informações da despesa de viagem
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-2 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 bg-white dark:bg-slate-900">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Vincular ao Relatório de Viagem (RDV)
            </label>
            <select
              value={rdvId}
              onChange={e => setRdvId(e.target.value)}
              className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 bg-slate-50 dark:bg-slate-950/70 text-slate-800 dark:text-slate-100"
            >
              <option value="">Despesa Avulsa (Sem RDV)</option>
              {availableRdvs.map(r => (
                <option key={r.id} value={r.id}>
                  {r.code} — {r.title} ({r.destination})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Estabelecimento / Razão Social *
              </label>
              <input
                type="text"
                required
                value={establishment}
                onChange={e => setEstablishment(e.target.value)}
                placeholder="Ex: Hotel Ibis São Paulo"
                className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                CNPJ do Estabelecimento
              </label>
              <input
                type="text"
                value={cnpj}
                onChange={e => setCnpj(e.target.value)}
                placeholder="00.000.000/0000-00"
                className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Valor Total (R$) *
              </label>
              <input
                type="text"
                required
                value={totalAmount}
                onChange={e => setTotalAmount(e.target.value)}
                placeholder="0,00"
                className="w-full text-xs sm:text-sm font-bold px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 text-rose-600 dark:text-rose-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Categoria *
              </label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value as ExpenseCategory)}
                className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100"
              >
                <option value="Alimentação">Alimentação</option>
                <option value="Hospedagem">Hospedagem</option>
                <option value="Transporte">Transporte / Aplicativo / Táxi</option>
                <option value="Combustível">Combustível</option>
                <option value="Pedágio">Pedágio</option>
                <option value="Estacionamento">Estacionamento</option>
                <option value="Outros">Outros</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Data *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Forma de Pagamento
              </label>
              <select
                value={paymentMethod}
                onChange={e => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100"
              >
                <option value="Cartão Pessoal">Cartão Pessoal (Reembolsável)</option>
                <option value="Cartão Corporativo">Cartão Corporativo</option>
                <option value="PIX">PIX</option>
                <option value="Dinheiro">Dinheiro</option>
                <option value="Faturado pela Empresa">Faturado pela Empresa</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nº Documento / Nota Fiscal
              </label>
              <input
                type="text"
                value={receiptNumber}
                onChange={e => setReceiptNumber(e.target.value)}
                placeholder="Ex: 0048291"
                className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 font-mono"
              />
            </div>
            <div className="flex items-center pt-5">
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={isFiscalDocument}
                  onChange={e => setIsFiscalDocument(e.target.checked)}
                  className="rounded text-rose-600 focus:ring-rose-500 bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 w-4 h-4"
                />
                Nota Fiscal Oficial (NFC-e / NF-e)
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Observações / Justificativa
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Descreva detalhes adicionais ou justificativa para auditoria..."
              className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xs transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold uppercase tracking-wider shadow-xs transition-colors cursor-pointer active:scale-95"
            >
              {editingExpense ? 'Atualizar Despesa' : 'Salvar Despesa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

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
  }, [editingExpense, targetRdvId, isOpen]);

  if (!isOpen) return null;

  const handleAddItem = () => {
    const newItem: ExpenseItem = {
      id: `item-${Date.now()}`,
      description: 'Item do comprovante',
      quantity: 1,
      unitPrice: 0,
      totalPrice: 0
    };
    setItems([...items, newItem]);
  };

  const handleUpdateItem = (index: number, field: keyof ExpenseItem, value: any) => {
    const updated = [...items];
    const item = { ...updated[index], [field]: value };
    if (field === 'quantity' || field === 'unitPrice') {
      item.totalPrice = Number(item.quantity || 1) * Number(item.unitPrice || 0);
    }
    updated[index] = item;
    setItems(updated);
  };

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(totalAmount.replace(',', '.')) || 0;

    if (!establishment.trim()) {
      toast({ type: 'warning', title: 'Campo obrigatório', description: 'Informe o estabelecimento.' });
      return;
    }
    if (numAmount <= 0) {
      toast({ type: 'warning', title: 'Valor inválido', description: 'O valor deve ser maior que zero.' });
      return;
    }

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/80 backdrop-blur-xs overflow-y-auto">
      <div className="bg-[#180812] rounded-2xl w-full max-w-2xl shadow-2xl border border-[#381123] overflow-hidden my-6 animate-in zoom-in-95">
        <div className="px-6 py-4 bg-[#14080e] border-b border-[#381123] text-white flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">
              {editingExpense ? 'Editar Despesa' : 'Novo Lançamento Manual de Despesa'}
            </h2>
            <p className="text-xs text-slate-400">
              Cadastre ou altere informações da despesa de viagem
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-2">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 bg-[#180812]">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Vincular ao Relatório de Viagem (RDV)
            </label>
            <select
              value={rdvId}
              onChange={e => setRdvId(e.target.value)}
              className="w-full text-sm px-3 py-2 rounded-xl border border-[#381123] focus:outline-none focus:ring-2 focus:ring-[#a32247] bg-[#280c1d] text-slate-100"
            >
              <option value="" className="bg-[#200a16] text-slate-200">Despesa Avulsa (Sem RDV)</option>
              {availableRdvs.map(r => (
                <option key={r.id} value={r.id} className="bg-[#200a16] text-slate-200">
                  {r.code} — {r.title} ({r.destination})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Estabelecimento / Razão Social *
              </label>
              <input
                type="text"
                required
                value={establishment}
                onChange={e => setEstablishment(e.target.value)}
                placeholder="Ex: Hotel Ibis São Paulo"
                className="w-full text-sm px-3 py-2 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a32247]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                CNPJ do Estabelecimento
              </label>
              <input
                type="text"
                value={cnpj}
                onChange={e => setCnpj(e.target.value)}
                placeholder="00.000.000/0000-00"
                className="w-full text-sm px-3 py-2 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a32247] font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Valor Total (R$) *
              </label>
              <input
                type="text"
                required
                value={totalAmount}
                onChange={e => setTotalAmount(e.target.value)}
                placeholder="0,00"
                className="w-full text-sm font-bold px-3 py-2 rounded-xl border border-[#381123] bg-[#280c1d] focus:outline-none focus:ring-2 focus:ring-[#a32247] text-[#f4728f]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Categoria *
              </label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value as ExpenseCategory)}
                className="w-full text-sm px-3 py-2 rounded-xl border border-[#381123] focus:outline-none focus:ring-2 focus:ring-[#a32247] bg-[#280c1d] text-slate-100"
              >
                <option value="Alimentação" className="bg-[#200a16] text-slate-200">Alimentação</option>
                <option value="Hospedagem" className="bg-[#200a16] text-slate-200">Hospedagem</option>
                <option value="Transporte" className="bg-[#200a16] text-slate-200">Transporte / Uber / Táxi</option>
                <option value="Combustível" className="bg-[#200a16] text-slate-200">Combustível</option>
                <option value="Pedágio" className="bg-[#200a16] text-slate-200">Pedágio</option>
                <option value="Estacionamento" className="bg-[#200a16] text-slate-200">Estacionamento</option>
                <option value="Outros" className="bg-[#200a16] text-slate-200">Outros</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Data *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full text-sm px-3 py-2 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#a32247]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Forma de Pagamento
              </label>
              <select
                value={paymentMethod}
                onChange={e => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full text-sm px-3 py-2 rounded-xl border border-[#381123] focus:outline-none focus:ring-2 focus:ring-[#a32247] bg-[#280c1d] text-slate-100"
              >
                <option value="Cartão Pessoal" className="bg-[#200a16] text-slate-200">Cartão Pessoal (Reembolsável)</option>
                <option value="Cartão Corporativo" className="bg-[#200a16] text-slate-200">Cartão Corporativo</option>
                <option value="PIX" className="bg-[#200a16] text-slate-200">PIX</option>
                <option value="Dinheiro" className="bg-[#200a16] text-slate-200">Dinheiro</option>
                <option value="Faturado pela Empresa" className="bg-[#200a16] text-slate-200">Faturado pela Empresa</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Nº Nota Fiscal / Comprovante
              </label>
              <input
                type="text"
                value={receiptNumber}
                onChange={e => setReceiptNumber(e.target.value)}
                placeholder="Ex: 0048291"
                className="w-full text-sm px-3 py-2 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a32247] font-mono"
              />
            </div>
            <div className="flex items-center pt-5">
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-200">
                <input
                  type="checkbox"
                  checked={isFiscalDocument}
                  onChange={e => setIsFiscalDocument(e.target.checked)}
                  className="rounded text-[#a32247] focus:ring-[#a32247] bg-[#180812] border-[#381123] w-4 h-4"
                />
                Nota Fiscal Oficial (NFC-e / NF-e)
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Observações / Justificativa
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Descreva detalhes adicionais ou justificativa para auditoria..."
              className="w-full text-xs px-3 py-2 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a32247]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#381123]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-300 bg-[#280c1d] hover:bg-[#341026] border border-[#381123] rounded-xl transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#821a36] to-[#a32247] hover:from-[#961e3f] hover:to-[#ba2752] text-white text-xs font-bold shadow-md shadow-[#821a36]/30 transition-all cursor-pointer"
            >
              {editingExpense ? 'Atualizar Despesa' : 'Salvar Despesa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

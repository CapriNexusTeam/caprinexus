import React, { useState, useEffect, useRef } from 'react';
import { X, Building, Calendar, DollarSign, Plus, Trash2, Check, Upload, Sparkles, RefreshCw } from 'lucide-react';
import { Expense, ExpenseCategory, PaymentMethod, ExpenseItem, RDVReport } from '../types/rdv';
import { StorageService } from '../services/storage';
import { processPdfDocument } from '../services/pdfService';
import { analyzeReceiptImage } from '../services/receiptScanner';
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
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [receiptImageUrl, setReceiptImageUrl] = useState<string | undefined>(undefined);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAttachReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsAnalyzing(true);
    setScanNotice(null);
    try {
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      if (isPdf) {
        const buffer = await file.arrayBuffer();
        const pdfRes = await processPdfDocument(buffer);
        setReceiptImageUrl(pdfRes.previewImageUrl);

        const extracted = await analyzeReceiptImage({
          imageBase64: pdfRes.previewImageUrl,
          mimeType: 'application/pdf',
          fileName: file.name,
          fileSizeBytes: file.size,
          pdfExtractedText: pdfRes.extractedText,
          parsedPdfFields: pdfRes.parsedFields
        });

        if (extracted.establishment) setEstablishment(extracted.establishment);
        if (extracted.cnpj || extracted.taxId) setCnpj(extracted.cnpj || extracted.taxId || '');
        if (extracted.receiptNumber) setReceiptNumber(extracted.receiptNumber);
        if (extracted.date) setDate(extracted.date);
        if (extracted.time) setTime(extracted.time);
        if (extracted.totalAmount > 0) setTotalAmount(extracted.totalAmount.toFixed(2));
        if (extracted.category) setCategory(extracted.category);
        if (extracted.paymentMethod) setPaymentMethod(extracted.paymentMethod);
        if (extracted.fiscalKey) setFiscalKey(extracted.fiscalKey);
        if (extracted.items && extracted.items.length > 0) setItems(extracted.items);

        setScanNotice(`Nota "${file.name}" lida com sucesso! Confira e ajuste os campos antes de salvar.`);
        toast({
          type: 'success',
          title: 'Leitura concluída',
          description: `Identificado: ${extracted.establishment || 'Documento'} — R$ ${(extracted.totalAmount || 0).toFixed(2)}`
        });
      } else {
        const reader = new FileReader();
        reader.onload = async () => {
          const b64 = reader.result as string;
          setReceiptImageUrl(b64);
          const extracted = await analyzeReceiptImage({
            imageBase64: b64,
            mimeType: file.type || 'image/jpeg',
            fileName: file.name,
            fileSizeBytes: file.size
          });

          if (extracted.establishment) setEstablishment(extracted.establishment);
          if (extracted.cnpj || extracted.taxId) setCnpj(extracted.cnpj || extracted.taxId || '');
          if (extracted.receiptNumber) setReceiptNumber(extracted.receiptNumber);
          if (extracted.date) setDate(extracted.date);
          if (extracted.time) setTime(extracted.time);
          if (extracted.totalAmount > 0) setTotalAmount(extracted.totalAmount.toFixed(2));
          if (extracted.category) setCategory(extracted.category);
          if (extracted.paymentMethod) setPaymentMethod(extracted.paymentMethod);
          if (extracted.fiscalKey) setFiscalKey(extracted.fiscalKey);
          if (extracted.items && extracted.items.length > 0) setItems(extracted.items);

          setScanNotice(`Comprovante "${file.name}" lido com sucesso! Confira e ajuste os campos antes de salvar.`);
          toast({
            type: 'success',
            title: 'Leitura concluída',
            description: `Identificado: ${extracted.establishment || 'Documento'} — R$ ${(extracted.totalAmount || 0).toFixed(2)}`
          });
        };
        reader.readAsDataURL(file);
      }
    } catch (err) {
      toast({
        type: 'error',
        title: 'Erro na leitura do documento',
        description: 'Não foi possível ler todos os dados automaticamente. Preencha manualmente os campos necessários.'
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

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
      setReceiptImageUrl(editingExpense.receiptImageUrl);
      setScanNotice(null);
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
      setReceiptImageUrl(undefined);
      setScanNotice(null);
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
      currency: editingExpense?.currency || 'BRL',
      currencySymbol: editingExpense?.currencySymbol || 'R$',
      issuingCountry: editingExpense?.issuingCountry || 'Brasil',
      originalAmount: editingExpense?.originalAmount || numAmount,
      exchangeRate: editingExpense?.exchangeRate || 1,
      exchangeRateDate: editingExpense?.exchangeRateDate,
      convertedAmountBrl: editingExpense?.convertedAmountBrl || numAmount,
      isForeignCurrency: editingExpense?.isForeignCurrency || false,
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
      receiptImageUrl: receiptImageUrl || editingExpense?.receiptImageUrl,
      receiptThumbnail: receiptImageUrl || editingExpense?.receiptThumbnail,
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
          {/* Quick OCR Scanner Trigger directly in form */}
          <div className="p-3 rounded-xl border border-dashed border-rose-500/30 bg-rose-50/50 dark:bg-rose-950/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Preencher dados via leitura automática (PDF ou Foto)
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Faça upload do documento fiscal para preenchimento dos campos com revisão manual.
                </p>
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf,.pdf"
              onChange={handleAttachReceipt}
              className="hidden"
            />
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-all shadow-xs cursor-pointer shrink-0 disabled:opacity-60"
            >
              {isAnalyzing ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Lendo documento...</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  <span>Anexar Nota / PDF</span>
                </>
              )}
            </button>
          </div>

          {scanNotice && (
            <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{scanNotice}</span>
            </div>
          )}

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

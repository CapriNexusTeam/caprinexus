import React, { useState, useEffect, useRef } from 'react';
import { X, Building, Calendar, DollarSign, Plus, Trash2, Check, Upload, Sparkles, RefreshCw, FileText, Globe, Crop } from 'lucide-react';
import { Expense, ExpenseCategory, PaymentMethod, ExpenseItem, RDVReport } from '../types/rdv';
import { StorageService } from '../services/storage';
import { processPdfDocument } from '../services/pdfService';
import { analyzeReceiptImage } from '../services/receiptScanner';
import { preprocessImageCanvas } from '../services/ocrEngine';
import { CurrencyService } from '../services/currencyService';
import { formatCurrencyAmount } from '../services/expenseFormatter';
import { DocumentCropSelector } from './DocumentCropSelector';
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
  const [taxId, setTaxId] = useState('');
  const [currency, setCurrency] = useState('');
  const [receiptCurrency, setReceiptCurrency] = useState('');
  const [receiptAmount, setReceiptAmount] = useState('');
  const [originalAmount, setOriginalAmount] = useState('');
  const [exchangeRate, setExchangeRate] = useState('1.0000');
  const [exchangeRateDate, setExchangeRateDate] = useState(new Date().toISOString().split('T')[0]);
  const [issuingCountry, setIssuingCountry] = useState('');
  const [receiptNumber, setReceiptNumber] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState('12:00');
  const [totalAmount, setTotalAmount] = useState('');
  const [subtotal, setSubtotal] = useState('');
  const [taxAmount, setTaxAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Alimentação');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cartão Pessoal');
  const [isFiscalDocument, setIsFiscalDocument] = useState(true);
  const [fiscalKey, setFiscalKey] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<ExpenseItem[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [receiptImageUrl, setReceiptImageUrl] = useState<string | undefined>(undefined);
  const [isCropModalOpen, setIsCropModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const applyExtractedFields = (extracted: any, fileName: string) => {
    if (extracted.establishment) setEstablishment(extracted.establishment);
    if (extracted.cnpj || extracted.taxId) {
      setCnpj(extracted.cnpj || extracted.taxId || '');
      setTaxId(extracted.taxId || extracted.cnpj || '');
    }
    if (extracted.receiptNumber) setReceiptNumber(extracted.receiptNumber);
    if (extracted.date) setDate(extracted.date);
    if (extracted.time) setTime(extracted.time);
    if (extracted.category) setCategory(extracted.category);
    if (extracted.paymentMethod) setPaymentMethod(extracted.paymentMethod);
    if (extracted.fiscalKey) setFiscalKey(extracted.fiscalKey);
    if (extracted.items && extracted.items.length > 0) setItems(extracted.items);

    const docCurrency = (extracted.currency || '').toUpperCase().trim();
    setCurrency(docCurrency);
    const docReceiptCurrency = (extracted.receiptCurrency || docCurrency || '').toUpperCase().trim();
    setReceiptCurrency(docReceiptCurrency);
    if (docCurrency) {
      const meta = CurrencyService.getCurrencyMeta(docCurrency);
      setIssuingCountry(extracted.issuingCountry || meta.defaultCountry);
    } else {
      setIssuingCountry(extracted.issuingCountry || '');
    }

    const isForeign = Boolean(docCurrency && docCurrency !== 'BRL');
    const rawNominal = (extracted.originalAmount && extracted.originalAmount > 0)
      ? extracted.originalAmount
      : (extracted.totalAmount && extracted.totalAmount > 0)
        ? extracted.totalAmount
        : (extracted.parsedPdfFields?.totalAmount && extracted.parsedPdfFields.totalAmount > 0)
          ? extracted.parsedPdfFields.totalAmount
          : (extracted.parsedFields?.totalAmount && extracted.parsedFields.totalAmount > 0)
            ? extracted.parsedFields.totalAmount
            : 0;

    const rate = docCurrency ? (extracted.exchangeRate || CurrencyService.getExchangeRate(docCurrency).rate) : 1.0;
    setExchangeRate(rate.toFixed(4));
    if (extracted.exchangeRateDate) setExchangeRateDate(extracted.exchangeRateDate);

    if (rawNominal > 0) {
      const formattedNominal = docCurrency === 'JPY' ? Math.round(rawNominal).toString() : rawNominal.toFixed(2);
      setOriginalAmount(formattedNominal);
      const recAmt = extracted.receiptAmount && extracted.receiptAmount > 0 ? extracted.receiptAmount : rawNominal;
      setReceiptAmount(docReceiptCurrency === 'JPY' ? Math.round(recAmt).toString() : recAmt.toFixed(2));
      if (isForeign) {
        const converted = extracted.convertedAmountBrl || Number((rawNominal * rate).toFixed(2));
        setTotalAmount(converted.toFixed(2));
      } else {
        setTotalAmount(formattedNominal);
      }
    }

    if (extracted.subtotal) {
      setSubtotal(docCurrency === 'JPY' ? Math.round(extracted.subtotal).toString() : extracted.subtotal.toFixed(2));
    }
    if (extracted.taxesAmount || extracted.taxAmount) {
      const tax = extracted.taxesAmount ?? extracted.taxAmount;
      setTaxAmount(docCurrency === 'JPY' ? Math.round(tax).toString() : tax.toFixed(2));
    }

    const displayAmountStr = docCurrency ? formatCurrencyAmount(rawNominal, docCurrency) : rawNominal.toFixed(2);
    setScanNotice(`Nota "${fileName}" interpretada com sucesso${docCurrency ? ` (${docCurrency})` : ''}: ${extracted.establishment || 'Documento'} — ${displayAmountStr}`);
    toast({
      type: 'success',
      title: 'Leitura concluída',
      description: `Identificado: ${extracted.establishment || 'Documento'} — ${displayAmountStr}`
    });
  };

  const handleAttachReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsAnalyzing(true);
    setScanNotice(null);
    try {
      const selectedRdv = availableRdvs.find(r => r.id === (rdvId || targetRdvId));
      const hintCountry = selectedRdv?.destination || undefined;
      const hintCurrency = currency || undefined;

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
          parsedPdfFields: pdfRes.parsedFields,
          hintCountry,
          hintCurrency
        });

        applyExtractedFields(extracted, file.name);
      } else {
        let b64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });

        if (b64 && !b64.startsWith('data:image/svg') && (file.size > 1_200_000 || b64.length > 1_500_000)) {
          b64 = await preprocessImageCanvas(b64, { maxDimension: 1800 });
        }
        setReceiptImageUrl(b64);

        const extracted = await analyzeReceiptImage({
          imageBase64: b64,
          mimeType: file.type || 'image/jpeg',
          fileName: file.name,
          fileSizeBytes: file.size,
          hintCountry,
          hintCurrency
        });

        applyExtractedFields(extracted, file.name);
      }
    } catch (err) {
      console.error('Erro na leitura do documento anexado:', err);
      toast({
        type: 'error',
        title: 'Erro na leitura do documento',
        description: 'Não foi possível ler todos os dados automaticamente. Preencha manualmente os campos necessários.'
      });
    } finally {
      setIsAnalyzing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleCurrencySelect = (newCur: string) => {
    setCurrency(newCur);
    if (!receiptCurrency) {
      setReceiptCurrency(newCur);
    }
    const meta = CurrencyService.getCurrencyMeta(newCur);
    if (meta.defaultCountry) setIssuingCountry(meta.defaultCountry);
    const rateInfo = CurrencyService.getExchangeRate(newCur);
    setExchangeRate(rateInfo.rate.toFixed(4));
    setExchangeRateDate(rateInfo.date);

    const parsedOrig = parseFloat(originalAmount.replace(',', '.')) || 0;
    if (newCur === 'BRL') {
      setTotalAmount(parsedOrig ? parsedOrig.toFixed(2) : '');
      setOriginalAmount(parsedOrig ? parsedOrig.toFixed(2) : '');
    } else {
      const formattedOrig = newCur === 'JPY' ? Math.round(parsedOrig).toString() : (parsedOrig ? parsedOrig.toFixed(2) : '');
      setOriginalAmount(formattedOrig);
      const converted = Number((parsedOrig * rateInfo.rate).toFixed(2));
      setTotalAmount(converted ? converted.toFixed(2) : '');
    }
  };

  const handleReceiptCurrencySelect = (newRecCur: string) => {
    setReceiptCurrency(newRecCur);
    if (!currency) {
      handleCurrencySelect(newRecCur);
    }
  };

  const handleReceiptAmountChange = (val: string) => {
    setReceiptAmount(val);
    if (!originalAmount || originalAmount === receiptAmount) {
      handleOriginalAmountChange(val);
    }
  };

  const handleOriginalAmountChange = (val: string) => {
    setOriginalAmount(val);
    if (!receiptAmount) {
      setReceiptAmount(val);
    }
    if (!val || !val.trim()) {
      setTotalAmount('');
      return;
    }
    const parsed = parseFloat(val.replace(',', '.')) || 0;
    const rate = parseFloat(exchangeRate.replace(',', '.')) || 1;
    if (currency && currency !== 'BRL') {
      const converted = Number((parsed * rate).toFixed(2));
      setTotalAmount(converted ? converted.toFixed(2) : '');
    } else {
      setTotalAmount(val);
    }
  };

  const prevIsOpenRef = useRef(false);
  const prevEditingIdRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    const justOpened = !prevIsOpenRef.current && isOpen;
    const editingChanged = editingExpense?.id !== prevEditingIdRef.current;
    prevIsOpenRef.current = isOpen;
    prevEditingIdRef.current = editingExpense?.id;

    if (!isOpen) return;

    if (editingExpense && editingChanged) {
      setRdvId(editingExpense.rdvId || '');
      setEstablishment(editingExpense.establishment);
      setCnpj(editingExpense.cnpj || '');
      setTaxId(editingExpense.taxId || editingExpense.cnpj || '');
      setReceiptNumber(editingExpense.receiptNumber || '');
      setDate(editingExpense.date);
      setTime(editingExpense.time || '12:00');
      const cur = (editingExpense.currency || 'BRL').toUpperCase();
      setCurrency(cur);
      const recCur = (editingExpense.receiptCurrency || cur).toUpperCase();
      setReceiptCurrency(recCur);
      const isForeign = cur !== 'BRL';
      const orig = (editingExpense.originalAmount && editingExpense.originalAmount > 0)
        ? editingExpense.originalAmount
        : editingExpense.totalAmount;
      setOriginalAmount(cur === 'JPY' ? Math.round(orig).toString() : orig.toString());
      const recAmt = editingExpense.receiptAmount !== undefined ? editingExpense.receiptAmount : orig;
      setReceiptAmount(recCur === 'JPY' ? Math.round(recAmt).toString() : recAmt.toString());
      setTotalAmount(editingExpense.totalAmount.toString());
      setExchangeRate((editingExpense.exchangeRate || 1).toFixed(4));
      setExchangeRateDate(editingExpense.exchangeRateDate || new Date().toISOString().split('T')[0]);
      setIssuingCountry(editingExpense.issuingCountry || (cur === 'JPY' ? 'Japão' : cur === 'USD' ? 'Estados Unidos' : 'Brasil'));
      setSubtotal(editingExpense.subtotal ? editingExpense.subtotal.toString() : '');
      setTaxAmount(editingExpense.taxAmount ? editingExpense.taxAmount.toString() : '');
      setCategory(editingExpense.category);
      setPaymentMethod(editingExpense.paymentMethod);
      setIsFiscalDocument(editingExpense.isFiscalDocument);
      setFiscalKey(editingExpense.fiscalKey || '');
      setNotes(editingExpense.notes || '');
      setItems(editingExpense.items || []);
      setReceiptImageUrl(editingExpense.receiptImageUrl || editingExpense.receiptThumbnail);
      setScanNotice(null);
    } else if (justOpened && !editingExpense) {
      setRdvId(targetRdvId || (availableRdvs[0]?.id || ''));
      setEstablishment('');
      setCnpj('');
      setTaxId('');
      setCurrency('');
      setReceiptCurrency('');
      setReceiptAmount('');
      setOriginalAmount('');
      setExchangeRate('1.0000');
      setExchangeRateDate(new Date().toISOString().split('T')[0]);
      setIssuingCountry('');
      setReceiptNumber('');
      setDate(new Date().toISOString().split('T')[0]);
      setTime('12:00');
      setTotalAmount('');
      setSubtotal('');
      setTaxAmount('');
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

    if (!currency || !currency.trim()) {
      toast({
        type: 'warning',
        title: 'Moeda obrigatória',
        description: 'Por favor, selecione a moeda da despesa antes de salvar.'
      });
      return;
    }

    const isForeign = currency !== 'BRL';
    const parsedOriginal = parseFloat(originalAmount.replace(',', '.')) || parseFloat(totalAmount.replace(',', '.')) || 0;
    const currentRate = parseFloat(exchangeRate.replace(',', '.')) || (isForeign ? CurrencyService.getExchangeRate(currency).rate : 1);
    const convertedBrl = isForeign ? Number((parsedOriginal * currentRate).toFixed(2)) : parsedOriginal;

    if (parsedOriginal <= 0) {
      toast({
        type: 'warning',
        title: 'Valor inválido',
        description: 'O valor da despesa deve ser maior que zero.'
      });
      return;
    }

    const activeUser = StorageService.getActiveUser();
    const meta = CurrencyService.getCurrencyMeta(currency);

    const expense: Expense = {
      id: editingExpense ? editingExpense.id : `exp-${Date.now()}`,
      rdvId: rdvId || undefined,
      establishment: establishment.trim(),
      cnpj: cnpj.trim() || undefined,
      taxId: taxId.trim() || cnpj.trim() || undefined,
      receiptNumber: receiptNumber.trim() || undefined,
      date,
      time,
      totalAmount: convertedBrl,
      receiptCurrency: receiptCurrency || currency || undefined,
      receiptAmount: receiptAmount ? (parseFloat(receiptAmount.replace(',', '.')) || parsedOriginal) : parsedOriginal,
      currency,
      currencySymbol: meta.symbol,
      issuingCountry: issuingCountry || meta.defaultCountry,
      originalAmount: parsedOriginal,
      exchangeRate: isForeign ? currentRate : 1,
      exchangeRateDate,
      convertedAmountBrl: convertedBrl,
      isForeignCurrency: isForeign,
      subtotal: subtotal ? (parseFloat(subtotal.replace(',', '.')) || undefined) : undefined,
      taxAmount: taxAmount ? (parseFloat(taxAmount.replace(',', '.')) || undefined) : undefined,
      category,
      paymentMethod,
      isFiscalDocument,
      fiscalKey: fiscalKey.trim() || undefined,
      items: items.length > 0 ? items : [
        {
          id: `item-${Date.now()}`,
          description: establishment,
          quantity: 1,
          unitPrice: isForeign ? parsedOriginal : convertedBrl,
          totalPrice: isForeign ? parsedOriginal : convertedBrl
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
    const displayStr = formatCurrencyAmount(parsedOriginal, currency);
    toast({
      type: 'success',
      title: editingExpense ? 'Despesa atualizada!' : 'Despesa adicionada!',
      description: `${expense.establishment} — ${displayStr}${isForeign ? ` (~ R$ ${convertedBrl.toFixed(2)})` : ''}`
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
                placeholder="Ex: Hotel Ibis São Paulo ou Food Square"
                className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                CNPJ / Identificador Fiscal (Tax ID, VAT, 登録番号)
              </label>
              <input
                type="text"
                value={taxId || cnpj}
                onChange={e => {
                  setTaxId(e.target.value);
                  setCnpj(e.target.value);
                }}
                placeholder="CNPJ, EIN, CIF ou Tax ID"
                className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 font-mono"
              />
            </div>
          </div>

          {/* Moeda e Valor da Nota Fiscal e da Operação */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-3">
            <div className="flex items-center justify-between pb-1 border-b border-slate-200/60 dark:border-slate-800/60">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Valores e Conversão Cambial
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400">
                Diferenciação entre comprovante fiscal e valor da operação
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Moeda e Valor na Nota Fiscal */}
              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">
                  1. Nota Fiscal / Comprovante
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Moeda na Nota
                    </label>
                    <select
                      value={receiptCurrency || currency}
                      onChange={e => handleReceiptCurrencySelect(e.target.value)}
                      className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
                    >
                      <option value="">Selecione...</option>
                      {CurrencyService.getSupportedCurrencies().map(c => (
                        <option key={c.code} value={c.code}>
                          {c.code} ({c.symbol})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Valor na Nota
                    </label>
                    <input
                      type="text"
                      value={receiptAmount}
                      onChange={e => handleReceiptAmountChange(e.target.value)}
                      placeholder="0,00"
                      className="w-full text-xs font-mono font-bold px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Moeda e Valor da Operação */}
              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">
                  2. Valor da Operação / Cobrado *
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Moeda Operação *
                    </label>
                    <select
                      value={currency}
                      onChange={e => handleCurrencySelect(e.target.value)}
                      className={`w-full text-xs px-2.5 py-2 rounded-lg border font-mono font-bold ${
                        !currency
                          ? 'border-amber-400 dark:border-amber-500 text-amber-700 dark:text-amber-300 bg-amber-50/50'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white'
                      }`}
                    >
                      <option value="" disabled>Selecione...</option>
                      {CurrencyService.getSupportedCurrencies().map(c => (
                        <option key={c.code} value={c.code}>
                          {c.code} ({c.symbol})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Valor Operação *
                    </label>
                    <input
                      type="text"
                      required
                      value={originalAmount}
                      onChange={e => handleOriginalAmountChange(e.target.value)}
                      placeholder={currency === 'JPY' ? 'Ex: 4200' : '0,00'}
                      className="w-full text-xs font-mono font-bold px-2.5 py-2 rounded-lg border border-rose-300 dark:border-rose-900/60 bg-white dark:bg-slate-950 text-rose-600 dark:text-rose-400"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Painel Informativo de Câmbio para Moeda Estrangeira */}
            {Boolean(currency && currency !== 'BRL') && (
              <div className="p-2.5 rounded-xl bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs items-center">
                <div className="flex items-center gap-2">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Taxa Câmbio (1 {currency} = R$):</span>
                  <input
                    type="text"
                    value={exchangeRate}
                    onChange={e => {
                      setExchangeRate(e.target.value);
                      const parsedOrig = parseFloat(originalAmount.replace(',', '.')) || 0;
                      const rate = parseFloat(e.target.value.replace(',', '.')) || 1;
                      setTotalAmount((parsedOrig * rate).toFixed(2));
                    }}
                    className="w-24 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs font-semibold"
                  />
                </div>
                <div className="flex items-center sm:justify-end gap-1.5 text-slate-700 dark:text-slate-300 font-medium">
                  <span>Total Convertido em Reais:</span>
                  <strong className="text-emerald-600 dark:text-emerald-400 font-mono font-bold text-sm">
                    R$ {parseFloat(totalAmount || '0').toFixed(2)}
                  </strong>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Categoria *
              </label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value as ExpenseCategory)}
                className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100"
              >
                <option value="Passagens">Passagens</option>
                <option value="Hospedagem">Hospedagem</option>
                <option value="Alimentação">Alimentação</option>
                <option value="Transporte">Transporte</option>
                <option value="Combustível">Combustível</option>
                <option value="Pedágios">Pedágios</option>
                <option value="Estacionamento">Estacionamento</option>
                <option value="Despesas operacionais">Despesas operacionais</option>
                <option value="Outras despesas">Outras despesas</option>
                <option value="Outros">Outros</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Data da Emissão *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Forma de Pagamento
              </label>
              <select
                value={paymentMethod}
                onChange={e => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100"
              >
                <option value="Recurso Próprio">Recurso Próprio (Reembolsável)</option>
                <option value="VISA final 5945">VISA final 5945</option>
                <option value="AMEX final 69">AMEX final 69</option>
                <option value="VISA final 5947">VISA final 5947</option>
                <option value="Faturado CNPJ">Faturado CNPJ</option>
                <option value="Cartão Pessoal">Cartão Pessoal (Reembolsável)</option>
                <option value="Cartão Corporativo — VISA final 5945">Cartão Corporativo — VISA final 5945</option>
                <option value="Cartão Corporativo — AMEX final 69">Cartão Corporativo — AMEX final 69</option>
                <option value="Cartão Corporativo — VISA final 5947">Cartão Corporativo — VISA final 5947</option>
                {paymentMethod === 'Cartão Corporativo' && (
                  <option value="Cartão Corporativo">Cartão Corporativo (Histórico)</option>
                )}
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
          </div>

          {/* Prévia do Documento Anexado */}
          {receiptImageUrl && (
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-lg bg-slate-200 dark:bg-slate-800 overflow-hidden flex items-center justify-center shrink-0 border border-slate-300 dark:border-slate-700">
                  <img src={receiptImageUrl} alt="Comprovante" className="w-full h-full object-cover" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                    Comprovante Fiscal Anexado
                  </span>
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <Check className="w-3 h-3" /> Imagem salva e pronta para auditoria
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setIsCropModalOpen(true)}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 flex items-center gap-1 cursor-pointer transition-colors"
                  title="Selecionar área específica para leitura do valor (marca-texto)"
                >
                  <Crop className="w-3.5 h-3.5" />
                  <span>Selecionar Área</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptImageUrl(undefined)}
                  className="text-xs text-rose-500 hover:text-rose-700 dark:hover:text-rose-400 p-1.5 cursor-pointer ml-1"
                >
                  Remover
                </button>
              </div>
            </div>
          )}

          {/* Modal Flutuante de Seleção Manual de Área (OCR Assistido) */}
          {isCropModalOpen && receiptImageUrl && (
            <div className="fixed inset-0 z-[130] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fade-in">
              <div className="w-full max-w-4xl h-[85vh] max-h-[720px] flex flex-col shadow-2xl">
                <DocumentCropSelector
                  imageSrc={receiptImageUrl}
                  hintCurrency={currency || undefined}
                  hintCountry={issuingCountry || undefined}
                  onConfirmAmount={(amount, formatted, cropCur) => {
                    setIsCropModalOpen(false);
                    const cur = cropCur || currency || '';
                    if (cur) {
                      setCurrency(cur);
                      const meta = CurrencyService.getCurrencyMeta(cur);
                      setIssuingCountry(meta.defaultCountry);
                    }

                    let activeRate = parseFloat(exchangeRate) || 1;
                    if (cur && cur !== 'BRL' && (cur !== currency || activeRate === 1)) {
                      const rateInfo = CurrencyService.getExchangeRate(cur);
                      activeRate = rateInfo.rate;
                      setExchangeRate(rateInfo.rate.toFixed(4));
                      setExchangeRateDate(rateInfo.date);
                    }

                    if (cur === 'BRL') {
                      setTotalAmount(amount.toFixed(2));
                      setOriginalAmount(amount.toFixed(2));
                    } else if (cur) {
                      setOriginalAmount(cur === 'JPY' ? Math.round(amount).toString() : amount.toFixed(2));
                      setTotalAmount((amount * activeRate).toFixed(2));
                    } else {
                      setOriginalAmount(amount.toFixed(2));
                      setTotalAmount(amount.toFixed(2));
                    }
                      toast({
                        type: 'success',
                        title: 'Valor Confirmado',
                        description: `Valor ${formatted} confirmado e preenchido!`
                      });
                    }}
                    onCancel={() => setIsCropModalOpen(false)}
                  />
                </div>
              </div>
            )}

          <div className="flex items-center pt-1">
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

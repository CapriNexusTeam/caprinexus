import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Upload,
  Camera,
  RotateCw,
  ZoomIn,
  ZoomOut,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  FileText,
  DollarSign,
  Calendar,
  Building,
  CreditCard,
  Plus,
  Trash2,
  RefreshCw,
  HelpCircle,
  Eye,
  Sliders,
  Check,
  ShieldAlert,
  AlertCircle,
  Crop
} from 'lucide-react';
import {
  Expense,
  ExpenseCategory,
  PaymentMethod,
  EXPENSE_CATEGORY_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  LEGACY_PAYMENT_METHOD_LABELS,
  normalizeExpenseCategory,
  ExtractedReceiptData,
  ExpenseItem,
  RDVReport,
  ReceiptValidationSummary
} from '../types/rdv';
import { PRESET_SAMPLE_RECEIPTS } from '../services/sampleData';
import { CurrencyService } from '../services/currencyService';
import { formatCurrencyAmount } from '../services/expenseFormatter';
import { analyzeReceiptImage, rotateImage } from '../services/receiptScanner';
import { preprocessImageCanvas } from '../services/ocrEngine';
import { detectDuplicateReceipt, auditExpensePolicies, StorageService } from '../services/storage';
import { processPdfDocument, PDFProcessResult } from '../services/pdfService';
import { DocumentCropSelector } from './DocumentCropSelector';
import { useToast } from './Toast';

interface ReceiptScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveExpense: (expense: Expense) => void;
  targetRdvId?: string;
  availableRdvs: RDVReport[];
  existingExpenses: Expense[];
}

export const ReceiptScannerModal: React.FC<ReceiptScannerModalProps> = ({
  isOpen,
  onClose,
  onSaveExpense,
  targetRdvId,
  availableRdvs,
  existingExpenses
}) => {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // States
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [rotationDegrees, setRotationDegrees] = useState<number>(0);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [highContrast, setHighContrast] = useState<boolean>(false);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [mobileReviewTab, setMobileReviewTab] = useState<'documento' | 'dados'>('documento');

  // Form Fields (Extracted & User Editable)
  const [rdvId, setRdvId] = useState<string>(targetRdvId || (availableRdvs[0]?.id || ''));
  const [establishment, setEstablishment] = useState<string>('');
  const [cnpj, setCnpj] = useState<string>('');
  const [taxId, setTaxId] = useState<string>('');
  const [currency, setCurrency] = useState<string>('');
  const [originalAmount, setOriginalAmount] = useState<string>('');
  const [exchangeRate, setExchangeRate] = useState<string>('1.0000');
  const [exchangeRateDate, setExchangeRateDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [issuingCountry, setIssuingCountry] = useState<string>('Brasil');
  const [detectedLanguage, setDetectedLanguage] = useState<string>('pt');

  const selectedRdv = availableRdvs.find(r => r.id === rdvId);

  // Consulta cotação cambial em tempo real ao montar o modal
  useEffect(() => {
    CurrencyService.fetchLiveExchangeRates().catch(() => {});
  }, []);

  const handleCurrencyChange = (newCur: string) => {
    setCurrency(newCur);
    if (!newCur) return;

    const meta = CurrencyService.getCurrencyMeta(newCur);
    setIssuingCountry(meta.defaultCountry);
    const rateInfo = CurrencyService.getExchangeRate(newCur);
    setExchangeRate(rateInfo.rate.toFixed(4));
    setExchangeRateDate(rateInfo.date);

    const parsedOrig = parseFloat(originalAmount.replace(',', '.')) || parseFloat(totalAmount.replace(',', '.')) || 0;
    if (newCur === 'BRL') {
      setTotalAmount(parsedOrig ? parsedOrig.toFixed(2) : '');
      setOriginalAmount(parsedOrig ? parsedOrig.toFixed(2) : '');
    } else {
      setOriginalAmount(parsedOrig ? parsedOrig.toFixed(2) : '');
      const converted = Number((parsedOrig * rateInfo.rate).toFixed(2));
      setTotalAmount(converted ? converted.toFixed(2) : '');
      CurrencyService.fetchLiveExchangeRates().then(() => {
        const fresh = CurrencyService.getExchangeRate(newCur);
        setExchangeRate(fresh.rate.toFixed(4));
        setExchangeRateDate(fresh.date);
        if (parsedOrig > 0) {
          setTotalAmount((parsedOrig * fresh.rate).toFixed(2));
        }
      }).catch(() => {});
    }
  };

  const handleOriginalAmountChange = (val: string) => {
    setOriginalAmount(val);
    const parsed = parseFloat(val.replace(',', '.')) || 0;
    const rate = parseFloat(exchangeRate.replace(',', '.')) || 1;
    if (currency !== 'BRL') {
      const converted = Number((parsed * rate).toFixed(2));
      setTotalAmount(converted.toFixed(2));
    } else {
      setTotalAmount(val);
    }
  };

  const handleExchangeRateChange = (val: string) => {
    setExchangeRate(val);
    const parsedOrig = parseFloat(originalAmount.replace(',', '.')) || 0;
    const rate = parseFloat(val.replace(',', '.')) || 1;
    if (currency !== 'BRL') {
      const converted = Number((parsedOrig * rate).toFixed(2));
      setTotalAmount(converted.toFixed(2));
    }
  };
  const [receiptNumber, setReceiptNumber] = useState<string>('');
  const [series, setSeries] = useState<string>('');
  const [address, setAddress] = useState<string>('');
  const [date, setDate] = useState<string>('');
  const [time, setTime] = useState<string>('12:00');
  const [totalAmount, setTotalAmount] = useState<string>('');
  const [subtotal, setSubtotal] = useState<string>('');
  const [taxAmount, setTaxAmount] = useState<string>('');
  const [category, setCategory] = useState<ExpenseCategory>('Alimentação');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Recurso Próprio');
  const [isFiscalDocument, setIsFiscalDocument] = useState<boolean>(true);
  const [fiscalKey, setFiscalKey] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [items, setItems] = useState<ExpenseItem[]>([]);
  const [confidence, setConfidence] = useState<{ overall: number; establishment?: number; date?: number; amount?: number; cnpj?: number }>({ overall: 0 });
  const [extractedRawNotes, setExtractedRawNotes] = useState<string>('');


  // Duplicate warning state
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  // Policy violation state
  const [policyViolations, setPolicyViolations] = useState<string[]>([]);
  // Structured Validation Summary state
  const [validationSummary, setValidationSummary] = useState<ReceiptValidationSummary | null>(null);
  const [showTechnicalLogs, setShowTechnicalLogs] = useState<boolean>(false);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [isCropSelectionMode, setIsCropSelectionMode] = useState<boolean>(false);

  const handleCropAmountConfirmed = (amount: number, formatted: string, cropCurrency: string) => {
    setIsCropSelectionMode(false);
    const cur = cropCurrency || currency || '';
    setCurrency(cur);

    if (cur) {
      const meta = CurrencyService.getCurrencyMeta(cur);
      setIssuingCountry(meta.defaultCountry);

      let activeRate = parseFloat(exchangeRate) || 1;
      if (cur !== 'BRL' && (cur !== currency || activeRate === 1)) {
        const rateInfo = CurrencyService.getExchangeRate(cur);
        activeRate = rateInfo.rate;
        setExchangeRate(rateInfo.rate.toFixed(4));
        setExchangeRateDate(rateInfo.date);
      }

      if (cur === 'BRL') {
        setTotalAmount(amount.toFixed(2));
        setOriginalAmount(amount.toFixed(2));
      } else {
        setOriginalAmount(cur === 'JPY' ? Math.round(amount).toString() : amount.toFixed(2));
        setTotalAmount((amount * activeRate).toFixed(2));
      }
    } else {
      setOriginalAmount(amount.toFixed(2));
      setTotalAmount(amount.toFixed(2));
    }

    setMobileReviewTab('dados');
    toast({
      type: 'success',
      title: 'Valor Confirmado',
      description: `Valor ${formatted} confirmado e preenchido no campo Valor!`
    });
  };

  // Update targetRdvId if passed
  useEffect(() => {
    if (targetRdvId) {
      setRdvId(targetRdvId);
    } else if (availableRdvs.length > 0 && !rdvId) {
      setRdvId(availableRdvs[0].id);
    }
  }, [targetRdvId, availableRdvs]);

  // Cleanup camera stream when closing
  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      resetForm();
    }
  }, [isOpen]);

  // Real-time check for duplicate and policies whenever amount/cnpj/number/date change
  useEffect(() => {
    const numAmount = parseFloat(totalAmount.replace(',', '.')) || 0;
    if (establishment && numAmount > 0) {
      const dupCheck = detectDuplicateReceipt(
        {
          establishment,
          cnpj,
          receiptNumber,
          date,
          totalAmount: numAmount
        },
        existingExpenses
      );
      setDuplicateWarning(dupCheck.isDuplicate ? dupCheck.reason || 'Comprovante duplicado detectado' : null);

      const policy = StorageService.getPolicy();
      const violations = auditExpensePolicies(
        {
          category,
          totalAmount: numAmount,
          isFiscalDocument,
          cnpj
        },
        policy
      );
      setPolicyViolations(violations);
    } else {
      setDuplicateWarning(null);
      setPolicyViolations([]);
    }
  }, [establishment, cnpj, receiptNumber, date, totalAmount, category, isFiscalDocument, existingExpenses]);

  const resetForm = () => {
    setSelectedImage(null);
    setIsProcessing(false);
    setIsCropSelectionMode(false);
    setRotationDegrees(0);
    setZoomLevel(1);
    setHighContrast(false);
    setEstablishment('');
    setCnpj('');
    setTaxId('');
    setCurrency('');
    setDetectedLanguage('pt');
    setReceiptNumber('');
    setSeries('');
    setAddress('');
    setDate('');
    setTime('12:00');
    setTotalAmount('');
    setSubtotal('');
    setTaxAmount('');
    setCategory('Alimentação');
    setPaymentMethod('Recurso Próprio');
    setIsFiscalDocument(true);
    setFiscalKey('');
    setNotes('');
    setItems([]);
    setConfidence({ overall: 0 });
    setExtractedRawNotes('');
    setDuplicateWarning(null);
    setPolicyViolations([]);
    setValidationSummary(null);
    setShowTechnicalLogs(false);
    setUploadedFileName('');
    setMobileReviewTab('documento');
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 } }
      });
      setCameraStream(stream);
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      toast({
        type: 'warning',
        title: 'Câmera indisponível',
        description: 'Não foi possível acessar a câmera. Você pode fazer upload da nota fiscal ou fotografar direto pelo arquivo.'
      });
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
      stopCamera();
      processReceiptImage(dataUrl);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

    if (!file.type.startsWith('image/') && !isPdf) {
      toast({
        type: 'error',
        title: 'Formato não suportado',
        description: 'Por favor, selecione uma imagem (JPG, PNG, WEBP) ou documento PDF da nota fiscal.'
      });
      return;
    }

    if (isPdf) {
      setIsProcessing(true);
      setUploadedFileName(file.name);
      try {
        const arrayBuffer = await file.arrayBuffer();
        const pdfResult: PDFProcessResult = await processPdfDocument(arrayBuffer);
        setSelectedImage(pdfResult.previewImageUrl);

        // Pre-fill fields from PDF text parser immediately
        if (pdfResult.parsedFields.establishment) setEstablishment(pdfResult.parsedFields.establishment);
        if (pdfResult.parsedFields.cnpj) setCnpj(pdfResult.parsedFields.cnpj);
        if (pdfResult.parsedFields.taxId) setTaxId(pdfResult.parsedFields.taxId);
        if (pdfResult.parsedFields.currency) setCurrency(pdfResult.parsedFields.currency);
        if (pdfResult.parsedFields.detectedLanguage) setDetectedLanguage(pdfResult.parsedFields.detectedLanguage);
        if (pdfResult.parsedFields.receiptNumber) setReceiptNumber(pdfResult.parsedFields.receiptNumber);
        if (pdfResult.parsedFields.series) setSeries(pdfResult.parsedFields.series);
        if (pdfResult.parsedFields.address) setAddress(pdfResult.parsedFields.address);
        if (pdfResult.parsedFields.date) setDate(pdfResult.parsedFields.date);
        if (pdfResult.parsedFields.totalAmount) setTotalAmount(pdfResult.parsedFields.totalAmount.toFixed(2));
        if (pdfResult.parsedFields.subtotal) setSubtotal(pdfResult.parsedFields.subtotal.toFixed(2));
        if (pdfResult.parsedFields.taxesAmount) setTaxAmount(pdfResult.parsedFields.taxesAmount.toFixed(2));
        if (pdfResult.parsedFields.fiscalKey) setFiscalKey(pdfResult.parsedFields.fiscalKey);

        await processReceiptImage(
          pdfResult.previewImageUrl,
          undefined,
          pdfResult.extractedText,
          pdfResult.parsedFields,
          file.name,
          file.size,
          'image/jpeg'
        );
      } catch (err: any) {
        console.error('Erro ao ler PDF:', err);
        toast({
          type: 'error',
          title: 'Erro na leitura do PDF',
          description: 'Não foi possível processar o PDF. Verifique se o arquivo não está corrompido.'
        });
        setIsProcessing(false);
      }
      return;
    }

    setUploadedFileName(file.name);
    setIsProcessing(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        let base64 = reader.result as string;
        if (base64 && !base64.startsWith('data:image/svg') && (file.size > 1_400_000 || base64.length > 1_800_000)) {
          base64 = await preprocessImageCanvas(base64, { maxDimension: 1800 });
        }
        await processReceiptImage(base64, undefined, undefined, undefined, file.name, file.size, file.type);
      } catch {
        setIsProcessing(false);
        toast({
          type: 'error',
          title: 'Erro ao preparar imagem',
          description: 'Não foi possível carregar a imagem selecionada. Tente outro arquivo.'
        });
      }
    };
    reader.onerror = () => {
      setIsProcessing(false);
      toast({
        type: 'error',
        title: 'Erro na leitura do arquivo',
        description: 'Falha ao ler o arquivo do dispositivo. Verifique as permissões e tente novamente.'
      });
    };
    reader.readAsDataURL(file);
  };

  const handlePresetSelect = (presetId: string) => {
    const preset = PRESET_SAMPLE_RECEIPTS.find(p => p.id === presetId);
    if (!preset) return;
    setUploadedFileName(`${preset.name}.pdf`);
    processReceiptImage(preset.imageUrl, preset.id, undefined, undefined, `${preset.name}.pdf`);
  };

  const processReceiptImage = async (
    imgData: string,
    presetId?: string,
    pdfExtractedText?: string,
    parsedPdfFields?: any,
    fileName?: string,
    fileSizeBytes?: number,
    mimeType?: string
  ) => {
    setSelectedImage(imgData);
    setIsProcessing(true);
    setRotationDegrees(0);
    setZoomLevel(1);

    try {
      const hintCountry = selectedRdv?.destination || undefined;
      const hintCurrency = currency || undefined;

      const result: ExtractedReceiptData = await analyzeReceiptImage({
        imageBase64: imgData,
        mimeType: mimeType || (imgData.startsWith('data:image/svg') ? 'image/svg+xml' : 'image/jpeg'),
        presetId,
        fileName: fileName || uploadedFileName,
        fileSizeBytes,
        pdfExtractedText,
        parsedPdfFields,
        existingExpenses,
        hintCountry,
        hintCurrency
      });

      // Populate extracted fields
      setEstablishment(result.establishment || '');
      setCnpj(result.cnpj || result.taxId || '');
      setTaxId(result.taxId || result.cnpj || '');
      const isForeign = Boolean(result.currency && result.currency !== 'BRL');
      const effRate = result.exchangeRate || CurrencyService.getExchangeRate(result.currency || '').rate;
      const rawOrig = (result.originalAmount && result.originalAmount > 0)
        ? result.originalAmount
        : (result.totalAmount && result.totalAmount > 0 ? result.totalAmount : undefined);

      if (result.currency) {
        setCurrency(result.currency);
        const meta = CurrencyService.getCurrencyMeta(result.currency);
        setIssuingCountry(result.issuingCountry || meta.defaultCountry);
        if (result.currency !== 'BRL') {
          CurrencyService.fetchLiveExchangeRates().then(() => {
            const fresh = CurrencyService.getExchangeRate(result.currency!);
            setExchangeRate(fresh.rate.toFixed(4));
            setExchangeRateDate(fresh.date);
            const val = rawOrig && rawOrig > 0 ? rawOrig : 0;
            if (val > 0) {
              setTotalAmount((val * fresh.rate).toFixed(2));
            }
          }).catch(() => {});
        }
      } else {
        setCurrency('');
      }
      if (rawOrig && rawOrig > 0) {
        setOriginalAmount(result.currency === 'JPY' ? Math.round(rawOrig).toString() : rawOrig.toFixed(2));
      } else {
        setOriginalAmount('');
      }
      setExchangeRate(effRate.toFixed(4));
      if (result.exchangeRateDate) {
        setExchangeRateDate(result.exchangeRateDate);
      }
      if (result.detectedLanguage) setDetectedLanguage(result.detectedLanguage);
      setReceiptNumber(result.receiptNumber || '');
      setSeries(result.series || '');
      setAddress(result.address || '');
      setDate(result.date || '');
      setTime(result.time || '12:00');

      if (isForeign) {
        const converted = (result.convertedAmountBrl && result.convertedAmountBrl > 0)
          ? result.convertedAmountBrl
          : (rawOrig && rawOrig > 0 ? Number((rawOrig * effRate).toFixed(2)) : undefined);
        setTotalAmount(converted ? converted.toFixed(2) : '');
      } else {
        const brlTotal = (result.totalAmount && result.totalAmount > 0)
          ? result.totalAmount
          : (rawOrig && rawOrig > 0 ? rawOrig : 0);
        setTotalAmount(brlTotal > 0 ? brlTotal.toFixed(2) : '');
      }
      setSubtotal(result.subtotal ? (result.currency === 'JPY' ? Math.round(result.subtotal).toString() : result.subtotal.toFixed(2)) : '');
      setTaxAmount(result.taxAmount ? (result.currency === 'JPY' ? Math.round(result.taxAmount).toString() : result.taxAmount.toFixed(2)) : '');
      setCategory(normalizeExpenseCategory(result.category || 'Alimentação'));
      if (result.paymentMethod) setPaymentMethod(result.paymentMethod);
      setIsFiscalDocument(result.isFiscalDocument);
      setFiscalKey(result.fiscalKey || '');
      setItems(result.items || []);
      setConfidence(result.confidence || { overall: 0.95 });
      setExtractedRawNotes(result.notes || result.extractedText || '');
      setValidationSummary(result.validationSummary || null);

      const status = result.validationSummary?.overallStatus;
      const displayAmt = isForeign ? rawOrig : (result.totalAmount && result.totalAmount > 0 ? result.totalAmount : undefined);
      const displayAmtStr = displayAmt ? formatCurrencyAmount(displayAmt, result.currency || 'BRL') : 'valor a preencher';

      if (status === 'FALHA') {
        toast({
          type: 'error',
          title: 'Falha na leitura — necessário revisar documento',
          description: 'Não foi possível extrair dados fiscais automáticos. O documento foi anexado para preenchimento manual.'
        });
      } else if (status === 'PARCIAL_BAIXA_QUALIDADE' || status === 'REVISAO_NECESSARIA') {
        toast({
          type: 'warning',
          title: 'Leitura parcial — requer conferência',
          description: `${result.establishment || 'Documento'} — ${displayAmtStr}. Confira os campos destacados.`
        });
      } else if (status === 'DUPLICADO') {
        toast({
          type: 'warning',
          title: 'Alerta de duplicidade',
          description: 'Este comprovante fiscal já foi cadastrado anteriormente.'
        });
      } else {
        toast({
          type: 'success',
          title: 'Leitura concluída',
          description: `${result.establishment || 'Documento'} — ${displayAmtStr} (${Math.round((result.confidence?.overall || 0.95) * 100)}% de precisão)`
        });
      }
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Falha na leitura automática',
        description: 'Não foi possível ler todos os campos automaticamente. Você pode preenchê-los manualmente na tela.'
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRotate = async () => {
    if (!selectedImage) return;
    const nextDeg = (rotationDegrees + 90) % 360;
    setRotationDegrees(nextDeg);
    try {
      const rotated = await rotateImage(selectedImage, 90);
      setSelectedImage(rotated);
    } catch {
      // Rotation fallback handled by CSS transform
    }
  };

  const handleAddItem = () => {
    const newItem: ExpenseItem = {
      id: `item-${Date.now()}`,
      description: 'Novo item da nota fiscal',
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

  const handleSaveExpense = (closeAfterSave = true) => {
    const numAmount = parseFloat(totalAmount.replace(',', '.')) || 0;
    if (!currency) {
      toast({ type: 'warning', title: 'Moeda obrigatória', description: 'Por favor, selecione a moeda da despesa antes de salvar.' });
      return;
    }

    const isForeign = currency !== 'BRL';
    const parsedOriginalAmount = parseFloat(originalAmount.replace(',', '.')) || (isForeign ? (parseFloat(totalAmount.replace(',', '.')) || 0) : numAmount);
    const currentExchangeRate = parseFloat(exchangeRate.replace(',', '.')) || (isForeign ? CurrencyService.getExchangeRate(currency).rate : 1);
    const convertedBrl = isForeign ? Number((parsedOriginalAmount * currentExchangeRate).toFixed(2)) : numAmount;

    if (!establishment.trim()) {
      toast({ type: 'warning', title: 'Campo obrigatório', description: 'Informe o nome do estabelecimento emissor da nota fiscal.' });
      return;
    }
    if ((isForeign ? parsedOriginalAmount : numAmount) <= 0) {
      toast({ type: 'warning', title: 'Valor inválido', description: 'O valor da despesa deve ser maior que zero.' });
      return;
    }
    if (category === 'Outros' && !notes.trim()) {
      toast({
        type: 'warning',
        title: 'Justificativa obrigatória',
        description: 'Preencha o campo Observações / Justificativa ao selecionar a categoria Outros.'
      });
      document.getElementById('scanner-expense-notes')?.focus();
      return;
    }

    const activeUser = StorageService.getActiveUser();

    const newExpense: Expense = {
      id: `exp-${Date.now()}`,
      rdvId: rdvId || undefined,
      establishment: establishment.trim(),
      cnpj: cnpj.trim() || undefined,
      taxId: taxId.trim() || cnpj.trim() || undefined,
      currency,
      currencySymbol: CurrencyService.getCurrencyMeta(currency).symbol,
      issuingCountry: issuingCountry || CurrencyService.getCurrencyMeta(currency).defaultCountry,
      originalAmount: parsedOriginalAmount,
      exchangeRate: isForeign ? currentExchangeRate : 1,
      exchangeRateDate,
      convertedAmountBrl: convertedBrl,
      isForeignCurrency: isForeign,
      receiptNumber: receiptNumber.trim() || undefined,
      series: series.trim() || undefined,
      address: address.trim() || undefined,
      date,
      time,
      totalAmount: convertedBrl,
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
          unitPrice: isForeign ? convertedBrl : numAmount,
          totalPrice: isForeign ? convertedBrl : numAmount
        }
      ],
      receiptImageUrl: selectedImage || undefined,
      receiptThumbnail: selectedImage || undefined,
      confidence,
      policyViolations,
      notes: notes.trim() || undefined,
      userId: activeUser.id,
      userEmail: activeUser.email,
      userName: activeUser.name,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isDuplicateWarning: Boolean(duplicateWarning)
    };

    onSaveExpense(newExpense);
    const displayAmountStr = formatCurrencyAmount(parsedOriginalAmount, currency);

    if (closeAfterSave) {
      toast({
        type: 'success',
        title: 'Nota fiscal cadastrada!',
        description: `Lançada com sucesso em ${category} — ${displayAmountStr}${isForeign ? ` (~ R$ ${convertedBrl.toFixed(2)})` : ''}`
      });
      onClose();
    } else {
      toast({
        type: 'success',
        title: 'Despesa salva com sucesso!',
        description: `Pronto para escanear a próxima nota. Saldo atualizado.`
      });
      resetForm();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSaveExpense(true);
  };


  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs overflow-hidden">
      <div className="bg-white dark:bg-slate-900 rounded-none sm:rounded-2xl w-full max-w-6xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col h-full sm:h-auto sm:max-h-[92vh] animate-in zoom-in-95">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-50 dark:bg-slate-850/80 text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 sm:w-10 h-9 sm:h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-500 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold truncate">Scanner de Notas Fiscais e Comprovantes</h2>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 shrink-0">
                  OCR + PDF + IA
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                Leitura de NF-e, NFS-e, NFC-e em imagens e PDFs para prestação de contas de viagens
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar scanner"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-2 rounded-xl transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3.5 sm:p-6 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">
          {isProcessing && !selectedImage && !cameraActive ? (
            <div className="max-w-xl mx-auto my-8 bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center flex flex-col items-center justify-center text-white space-y-3">
              <RefreshCw className="w-9 h-9 animate-spin text-rose-400" />
              <p className="text-sm sm:text-base font-bold">Analisando documento fiscal...</p>
              <p className="text-xs text-slate-400">
                Extraindo texto, CNPJ, datas, valores e itens para preenchimento automático
              </p>
            </div>
          ) : !selectedImage && !cameraActive ? (
            /* Upload / Capture Selection State */
            <div className="max-w-3xl mx-auto space-y-5">
              {/* Dropzone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-[#5a1b37] hover:border-rose-500/30 bg-slate-900 hover:bg-slate-800 rounded-2xl p-6 sm:p-12 text-center transition-all cursor-pointer shadow-sm group"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,application/pdf,.pdf"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <div className="w-14 sm:w-16 h-14 sm:h-16 rounded-2xl bg-rose-600/20/30 border border-rose-500/30 text-rose-400 mx-auto flex items-center justify-center group-hover:scale-110 transition-transform mb-3 sm:mb-4">
                  <Upload className="w-7 sm:w-8 h-7 sm:h-8" />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-white group-hover:text-rose-400 transition-colors">
                  Clique ou arraste a Nota Fiscal / Comprovante (PDF ou Foto)
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-md mx-auto">
                  Compatível com <strong>arquivos PDF de notas fiscais</strong> (DANFE, NFS-e), fotos de celular, recibos de viagem, Uber e imagens em PNG, JPG ou WEBP.
                </p>
                <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-center gap-2">
                  <span className="text-[11px] sm:text-xs font-medium bg-slate-800 text-slate-300 border border-slate-800 px-3 py-1 rounded-full">
                    Extração automática de CNPJ, Razão Social, Data, Valor e Itens
                  </span>
                  <span className="text-[11px] sm:text-xs font-semibold bg-rose-600/20/30 text-rose-400 border border-rose-500/30 px-2.5 py-1 rounded-full">
                    PDFs nativos suportados
                  </span>
                </div>
              </div>

              {/* Action Buttons: Native Phone Camera / Webcam */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
                <label className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-rose-700 to-rose-600 hover:from-[#961e3f] hover:to-[#ba2752] text-white font-medium shadow-md shadow-rose-600/20 transition-all cursor-pointer text-xs sm:text-sm">
                  <Camera className="w-4 sm:w-5 h-4 sm:h-5 text-rose-200" />
                  <span>Tirar Foto da Nota Fiscal (Celular)</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={startCamera}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 font-medium transition-all cursor-pointer text-xs sm:text-sm"
                >
                  <Eye className="w-4 sm:w-5 h-4 sm:h-5 text-rose-400" />
                  <span>Abrir Câmera no Navegador</span>
                </button>
              </div>

              {/* Quick Presets for Instant Testing */}
              <div className="bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-800 shadow-xs">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      Testar com Notas Fiscais e Comprovantes Modelo
                    </h4>
                    <p className="text-[11px] sm:text-xs text-slate-400">
                      Não tem uma nota fiscal em mãos agora? Clique em um modelo abaixo para testar o leitor instantaneamente:
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
                  {PRESET_SAMPLE_RECEIPTS.map(preset => {
                    const cur = preset.mockData.currency || 'BRL';
                    const curSymbol = cur === 'USD' ? 'US$' : cur === 'EUR' ? '€' : cur === 'GBP' ? '£' : 'R$';
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handlePresetSelect(preset.id)}
                        className="p-3 text-left rounded-xl border border-slate-800 bg-slate-900 hover:border-rose-500/30 hover:bg-slate-800 transition-all cursor-pointer group flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-800 text-rose-400 border border-slate-800">
                              {preset.category}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              {cur}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm font-semibold text-white mt-1.5 group-hover:text-rose-400">
                            {preset.name}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                            {preset.description}
                          </p>
                        </div>
                        <div className="mt-2.5 pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                          <span className="font-bold text-white">{curSymbol} {preset.total.toFixed(2)}</span>
                          <span className="text-rose-400 font-medium group-hover:underline flex items-center gap-1">
                            Carregar <Check className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : cameraActive ? (
            /* Live Camera Capture Interface */
            <div className="max-w-xl mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-4 text-center">
              <div className="relative rounded-xl overflow-hidden aspect-3/4 bg-black flex items-center justify-center">
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                <div className="absolute inset-8 border-2 border-dashed border-[#f4728f]/60 rounded-xl pointer-events-none flex items-center justify-center">
                  <span className="text-xs text-white/90 bg-black/60 px-3 py-1 rounded-full border border-white/20">
                    Enquadre a nota fiscal aqui
                  </span>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 hover:bg-[#341026] text-xs sm:text-sm font-medium cursor-pointer border border-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="inline-flex items-center gap-2 px-6 py-2.5 sm:py-3 rounded-full bg-gradient-to-r from-rose-700 to-rose-600 hover:from-[#961e3f] hover:to-[#ba2752] text-white font-bold text-xs sm:text-sm shadow-lg shadow-rose-600/20 cursor-pointer"
                >
                  <Camera className="w-4 sm:w-5 h-4 sm:h-5" />
                  Capturar Foto
                </button>
              </div>
            </div>
          ) : (
            /* Side-by-Side Review Interface: Document on Left, Extracted Fields on Right */
            <div className="space-y-3">
              {/* Mobile View Tab Switcher (Visible only on small screens < 1024px) */}
              <div className="flex lg:hidden items-center bg-slate-900 border border-slate-800 p-1 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setMobileReviewTab('documento')}
                  className={`flex-1 py-2 rounded-lg text-center transition-all cursor-pointer ${
                    mobileReviewTab === 'documento' ? 'bg-rose-600/20 text-white shadow-xs' : 'text-slate-400'
                  }`}
                >
                  1. Visualizar Documento
                </button>
                <button
                  type="button"
                  onClick={() => setMobileReviewTab('dados')}
                  className={`flex-1 py-2 rounded-lg text-center transition-all cursor-pointer ${
                    mobileReviewTab === 'dados' ? 'bg-rose-600/20 text-white shadow-xs' : 'text-slate-400'
                  }`}
                >
                  2. Dados Extraídos da Nota
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
                {/* LEFT COLUMN: Receipt / PDF Viewer with Image Controls */}
                <div
                  className={`lg:col-span-5 min-w-0 w-full bg-slate-900 rounded-2xl border border-slate-800 p-3.5 sm:p-4 shadow-xs flex-col space-y-3 ${
                    mobileReviewTab === 'dados' ? 'hidden lg:flex' : 'flex'
                  }`}
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-rose-400" />
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                        Documento Fiscal Original
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setIsCropSelectionMode(prev => !prev)}
                        title="Selecionar área para leitura manual (Marca-texto OCR)"
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer mr-1 ${
                          isCropSelectionMode
                            ? 'bg-rose-500 text-white shadow-md shadow-rose-500/30 ring-1 ring-rose-400'
                            : 'bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700'
                        }`}
                      >
                        <Crop className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Selecionar Área</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRotate}
                        title="Girar 90 graus"
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
                      >
                        <RotateCw className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setZoomLevel(prev => Math.min(prev + 0.25, 2.5))}
                        title="Aumentar Zoom"
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
                      >
                        <ZoomIn className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setZoomLevel(prev => Math.max(prev - 0.25, 0.75))}
                        title="Diminuir Zoom"
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
                      >
                        <ZoomOut className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setHighContrast(!highContrast)}
                        title="Alto Contraste para documentos claros/apagados"
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                          highContrast ? 'bg-amber-950/60 text-amber-400 border border-amber-600 font-bold' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                        }`}
                      >
                        <Sliders className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsCropSelectionMode(true)}
                        title="Selecionar área da nota fiscal com marca-texto"
                        className="px-2.5 py-1 rounded-lg bg-rose-950/70 hover:bg-rose-900/80 text-rose-300 border border-rose-500/50 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Crop className="w-3.5 h-3.5 text-rose-400" />
                        <span className="hidden sm:inline">Selecionar Área</span>
                      </button>
                      <button
                        type="button"
                        onClick={resetForm}
                        title="Trocar documento"
                        className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/40 transition-colors cursor-pointer ml-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Image/PDF Container with Zoom & Pan */}
                  <div className="relative w-full h-[280px] sm:h-[460px] bg-slate-950 rounded-xl overflow-auto border border-slate-800 flex items-center justify-center p-2">
                    {isProcessing && (
                      <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs z-10 flex flex-col items-center justify-center text-white p-4">
                        <RefreshCw className="w-8 h-8 animate-spin text-rose-400 mb-3" />
                        <p className="text-sm font-semibold">Analisando documento fiscal...</p>
                        <p className="text-xs text-slate-400 mt-1">Extraindo CNPJ, Razão Social, Data e Itens</p>
                      </div>
                    )}
                    {selectedImage && (
                      <img
                        src={selectedImage}
                        alt="Nota Fiscal de Despesa"
                        style={{
                          transform: `scale(${zoomLevel}) rotate(${rotationDegrees}deg)`,
                          filter: highContrast ? 'contrast(170%) brightness(95%)' : 'none',
                          transition: 'transform 0.2s ease, filter 0.2s ease'
                        }}
                        className="max-h-full max-w-full object-contain rounded shadow-md origin-center"
                      />
                    )}
                  </div>

                  {/* Confidence & Quality Metrics */}
                  <div className="bg-slate-900 rounded-xl p-3 border border-slate-800 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-rose-400" />
                        Nível de Confiança da Leitura:
                      </span>
                      <span
                        className={`font-bold px-2 py-0.5 rounded-full ${
                          (confidence.overall || 0) >= 0.9
                            ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/60'
                            : (confidence.overall || 0) >= 0.75
                            ? 'bg-amber-950/60 text-amber-300 border border-amber-800/60'
                            : 'bg-rose-950/60 text-rose-300 border border-rose-800/60'
                        }`}
                      >
                        {Math.round((confidence.overall || 0.95) * 100)}% precisão
                      </span>
                    </div>
                    {extractedRawNotes && (
                      <p className="text-slate-400 italic text-[11px] leading-tight">
                        {extractedRawNotes}
                      </p>
                    )}
                  </div>

                  {/* Mobile Quick Action to Advance to Form */}
                  <div className="lg:hidden pt-1">
                    <button
                      type="button"
                      onClick={() => setMobileReviewTab('dados')}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-r from-rose-700 to-rose-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-rose-600/20"
                    >
                      <span>Avançar para Revisão dos Dados</span>
                      <Check className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* RIGHT COLUMN: Extracted Data Review & Edit Form */}
                <div
                  className={`lg:col-span-7 min-w-0 w-full bg-slate-900 rounded-2xl border border-slate-800 p-4 sm:p-5 shadow-xs space-y-4 overflow-hidden ${
                    mobileReviewTab === 'documento' ? 'hidden lg:block' : 'block'
                  }`}
                >
                  <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-white">
                        Revisão dos Dados Extraídos da Nota Fiscal
                      </h3>
                      <p className="text-[11px] sm:text-xs text-slate-400">
                        Confira os campos identificados automaticamente e ajuste conforme necessário antes de salvar.
                      </p>
                    </div>
                    <span className="hidden sm:flex text-xs bg-emerald-950/60 text-emerald-300 border border-emerald-800/60 px-2.5 py-1 rounded-lg font-medium items-center gap-1 shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Pronto para Validação
                    </span>
                  </div>

                  {/* Resumo Estruturado do Resultado da Leitura e Validação */}
                  {validationSummary && (
                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 sm:p-4 space-y-3 animate-in fade-in">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${
                              validationSummary.overallStatus === 'VALIDADO'
                                ? 'bg-emerald-400 animate-pulse'
                                : validationSummary.overallStatus === 'DUPLICADO' || validationSummary.overallStatus === 'FALHA'
                                ? 'bg-rose-500 animate-pulse'
                                : 'bg-amber-400'
                            }`}
                          />
                          <h4 className="text-xs sm:text-sm font-bold text-white">
                            Resultado da Leitura e Validação
                          </h4>
                        </div>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                            validationSummary.overallStatus === 'VALIDADO'
                              ? 'bg-emerald-950/70 text-emerald-300 border-emerald-800/70'
                              : validationSummary.overallStatus === 'DUPLICADO' || validationSummary.overallStatus === 'FALHA'
                              ? 'bg-rose-950/70 text-rose-300 border-rose-800/70'
                              : 'bg-amber-950/70 text-amber-300 border-amber-800/70'
                          }`}
                        >
                          {validationSummary.overallStatusLabel}
                        </span>
                      </div>

                      {/* Document Details Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                          <span className="text-[10px] text-slate-400 block">Documento:</span>
                          <span className="font-semibold text-slate-200 truncate block" title={validationSummary.documentReceived.fileName}>
                            {validationSummary.documentReceived.fileName}
                          </span>
                        </div>
                        <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                          <span className="text-[10px] text-slate-400 block">Formato:</span>
                          <span className="font-semibold text-slate-200 block">
                            {validationSummary.documentReceived.format}
                          </span>
                        </div>
                        <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                          <span className="text-[10px] text-slate-400 block">Qualidade:</span>
                          <span className="font-semibold text-rose-300 block">
                            {validationSummary.documentReceived.qualityLabel}
                          </span>
                        </div>
                        <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                          <span className="text-[10px] text-slate-400 block">Campos:</span>
                          <span className="font-semibold text-slate-200 block">
                            {validationSummary.identifiedFields.length} OK · {validationSummary.unidentifiedFields.length} Manuais
                          </span>
                        </div>
                      </div>

                      {/* Alerta de Falha na Leitura Automática */}
                      {validationSummary.overallStatus === 'FALHA' && (
                        <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-800/60 text-xs space-y-1">
                          <span className="font-bold text-rose-300 flex items-center gap-1.5">
                            <AlertCircle className="w-4 h-4 text-rose-400" />
                            Aviso: Dados fiscais automáticos não identificados
                          </span>
                          <p className="text-rose-200/90 text-[11px]">
                            O documento original foi preservado e está visível ao lado. Você pode girar a imagem nos botões acima ou preencher os dados diretamente no formulário abaixo.
                          </p>
                        </div>
                      )}

                      {/* Alertas e Campos que Requerem Revisão */}
                      {validationSummary.fieldsRequiringReview.length > 0 && (
                        <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-800/50 text-xs space-y-1.5">
                          <span className="font-bold text-amber-300 flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                            Campos que precisam de conferência antes de salvar:
                          </span>
                          <ul className="space-y-1.5 pl-2 text-amber-200/90 text-[11px]">
                            {validationSummary.fieldsRequiringReview.map((rev, idx) => (
                              <li key={idx} className="flex items-center justify-between gap-2 bg-amber-950/40 px-2 py-1 rounded">
                                <div>
                                  <span className="font-bold text-amber-300">{rev.label}:</span> {rev.reason}
                                </div>
                                {rev.key === 'totalAmount' && selectedImage && (
                                  <button
                                    type="button"
                                    onClick={() => setIsCropSelectionMode(true)}
                                    className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-bold text-[10px] flex items-center gap-1 shrink-0 cursor-pointer shadow-xs transition-colors"
                                  >
                                    <Crop className="w-3 h-3" />
                                    <span>Selecionar Área</span>
                                  </button>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Campos Não Identificados (Disponíveis para preenchimento manual) */}
                      {validationSummary.unidentifiedFields.length > 0 && (
                        <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs">
                          <span className="font-semibold text-slate-300 block mb-1">
                            Campos mantidos em branco para preenchimento manual (sem inventar dados):
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {validationSummary.unidentifiedFields.map((un, idx) => (
                              <span key={idx} className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                                {un.label}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Botão de Histórico Técnico / Diagnóstico de Leitura */}
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setShowTechnicalLogs(!showTechnicalLogs)}
                          className="text-[11px] font-semibold text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <HelpCircle className="w-3.5 h-3.5" />
                          {showTechnicalLogs ? 'Ocultar Diagnóstico Técnico de OCR' : 'Ver Diagnóstico Técnico e Logs de Leitura'}
                        </button>

                        {showTechnicalLogs && validationSummary.technicalLogs && (
                          <div className="mt-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800 max-h-36 overflow-y-auto space-y-1 font-mono text-[10px]">
                            {validationSummary.technicalLogs.map((log, lIdx) => (
                              <div key={lIdx} className="flex items-start gap-2 text-slate-400">
                                <span className="text-slate-500 shrink-0">{log.timestamp.slice(11, 19)}</span>
                                <span className={`font-bold shrink-0 ${log.level === 'WARN' ? 'text-amber-400' : log.level === 'ERROR' ? 'text-rose-400' : 'text-emerald-400'}`}>
                                  [{log.stage}]
                                </span>
                                <span className="text-slate-300">{log.message}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Duplicate Alert Banner if triggered */}
                  {duplicateWarning && (
                    <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-800/60 text-amber-200 flex items-start gap-3 animate-in fade-in">
                      <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                      <div className="text-xs">
                        <p className="font-bold text-amber-300">Alerta de Nota Fiscal Possivelmente Duplicada!</p>
                        <p className="text-amber-200/90 mt-0.5 leading-relaxed">{duplicateWarning}</p>
                      </div>
                    </div>
                  )}

                  {/* Policy Violations Banner if triggered */}
                  {policyViolations.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-200 flex items-start gap-3">
                      <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                      <div className="text-xs flex-1">
                        <p className="font-bold text-rose-300">Não Conformidade com a Política Corporativa:</p>
                        <ul className="list-disc list-inside mt-1 space-y-0.5 text-rose-200/90">
                          {policyViolations.map((v, i) => (
                            <li key={i}>{v}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  <form onSubmit={handleSubmit} className="space-y-4">
                    {/* RDV Report Assignment */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Vincular ao Relatório de Viagem (RDV)
                      </label>
                      <select
                        value={rdvId}
                        onChange={e => setRdvId(e.target.value)}
                        className="w-full text-sm px-3 py-2.5 rounded-xl border border-slate-800 focus:outline-none focus:ring-2 focus:ring-[#a32247] bg-slate-800 text-slate-100"
                      >
                        <option value="" className="bg-slate-900 text-slate-200">Despesa Avulsa (Sem RDV vinculado)</option>
                        {availableRdvs.map(r => (
                          <option key={r.id} value={r.id} className="bg-slate-900 text-slate-200">
                            {r.code} — {r.title} ({r.destination})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Establishment & CNPJ */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-semibold text-slate-300">
                            Estabelecimento / Razão Social *
                          </label>
                          {confidence.establishment && (
                            <span className="text-[10px] text-emerald-400 font-medium">
                              {Math.round(confidence.establishment * 100)}% precisão
                            </span>
                          )}
                        </div>
                        <div className="relative">
                          <Building className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                          <input
                            type="text"
                            required
                            value={establishment}
                            onChange={e => setEstablishment(e.target.value)}
                            placeholder="Ex: Restaurante Fogo e Brasa Ltda"
                            className="w-full text-sm pl-9 pr-3 py-2.5 rounded-xl border border-slate-800 bg-slate-800 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a32247]"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-semibold text-slate-300">
                            CNPJ / Identificador Fiscal (Tax ID, VAT, CIF)
                          </label>
                          {taxId || cnpj ? (
                            <span className="text-[10px] text-rose-400 font-medium">Identificado</span>
                          ) : (
                            <span className="text-[10px] text-slate-500">Opcional</span>
                          )}
                        </div>
                        <input
                          type="text"
                          value={taxId || cnpj}
                          onChange={e => {
                            setTaxId(e.target.value);
                            setCnpj(e.target.value);
                          }}
                          placeholder="CNPJ, CPF, EIN ou Tax ID"
                          className="w-full text-sm px-3 py-2.5 rounded-xl border border-slate-800 bg-slate-800 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a32247] font-mono"
                        />
                      </div>
                    </div>

                    {/* Moeda e Valor */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center justify-between mb-1 gap-2">
                          <label className="block text-xs font-semibold text-slate-300">
                            Moeda da Nota *
                          </label>
                          {!currency && (
                            <span className="text-[10px] text-amber-400 font-bold bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-800/60">
                              Obrigatório selecionar
                            </span>
                          )}
                        </div>
                        <select
                          value={currency}
                          onChange={e => handleCurrencyChange(e.target.value)}
                          className={`w-full min-w-0 text-sm px-3 py-2.5 rounded-xl border focus:outline-none focus:ring-2 font-bold ${
                            !currency
                              ? 'border-amber-500/80 bg-amber-950/20 text-amber-300 focus:ring-amber-500'
                              : 'border-slate-800 focus:ring-[#a32247] bg-slate-800 text-slate-100'
                          }`}
                        >
                          <option value="" disabled className="bg-slate-900 text-amber-400 font-semibold">
                            ⚠️ Selecione a moeda...
                          </option>
                          {CurrencyService.getSupportedCurrencies().map(c => (
                            <option key={c.code} value={c.code} className="bg-slate-900 text-slate-200">
                              {c.standardFlag} {c.code} ({c.symbol}) — {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {!currency ? (
                        <div className="min-w-0">
                          <div className="flex items-center justify-between mb-1 gap-2">
                            <div className="flex items-center gap-2 truncate">
                              <label className="text-xs font-semibold text-slate-300 truncate">
                                Valor da Nota *
                              </label>
                              {selectedImage && (
                                <button
                                  type="button"
                                  onClick={() => setIsCropSelectionMode(true)}
                                  title="Selecionar área do valor na nota com marca-texto"
                                  className="text-[10px] text-rose-400 hover:text-rose-300 flex items-center gap-1 font-semibold hover:underline cursor-pointer"
                                >
                                  <Crop className="w-2.5 h-2.5" />
                                  <span>Ler da nota</span>
                                </button>
                              )}
                            </div>
                            {confidence.amount ? (
                              <span className="text-[10px] text-emerald-400 font-medium shrink-0">
                                {Math.round(confidence.amount * 100)}%
                              </span>
                            ) : null}
                          </div>
                          <div className="relative">
                            <span className="text-xs font-bold text-slate-500 absolute left-3 top-3">
                              —
                            </span>
                            <input
                              type="text"
                              required
                              value={originalAmount || totalAmount}
                              onChange={e => {
                                setTotalAmount(e.target.value);
                                setOriginalAmount(e.target.value);
                              }}
                              placeholder="0,00"
                              className="w-full min-w-0 text-sm font-bold pl-11 pr-3 py-2.5 rounded-xl border border-slate-800 bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#a32247] text-slate-100"
                            />
                          </div>
                        </div>
                      ) : currency === 'BRL' ? (
                        <div className="min-w-0">
                          <div className="flex items-center justify-between mb-1 gap-2">
                            <div className="flex items-center gap-2 truncate">
                              <label className="text-xs font-semibold text-slate-300 truncate">
                                Valor Total (R$) *
                              </label>
                              {selectedImage && (
                                <button
                                  type="button"
                                  onClick={() => setIsCropSelectionMode(true)}
                                  title="Selecionar área do valor na nota com marca-texto"
                                  className="text-[10px] text-rose-400 hover:text-rose-300 flex items-center gap-1 font-semibold hover:underline cursor-pointer"
                                >
                                  <Crop className="w-2.5 h-2.5" />
                                  <span>Ler da nota</span>
                                </button>
                              )}
                            </div>
                            {confidence.amount ? (
                              <span className="text-[10px] text-emerald-400 font-medium shrink-0">
                                {Math.round(confidence.amount * 100)}%
                              </span>
                            ) : null}
                          </div>
                          <div className="relative">
                            <span className="text-xs font-bold text-slate-500 absolute left-3 top-3">
                              R$
                            </span>
                            <input
                              type="text"
                              required
                              value={totalAmount}
                              onChange={e => setTotalAmount(e.target.value)}
                              placeholder="0,00"
                              className="w-full min-w-0 text-sm font-bold pl-11 pr-3 py-2.5 rounded-xl border border-slate-800 bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#a32247] text-rose-400"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="min-w-0">
                          <div className="flex items-center justify-between mb-1 gap-2">
                            <div className="flex items-center gap-2 truncate">
                              <label className="text-xs font-semibold text-slate-300 truncate">
                                Valor Original ({CurrencyService.getCurrencyMeta(currency).symbol}) *
                              </label>
                              {selectedImage && (
                                <button
                                  type="button"
                                  onClick={() => setIsCropSelectionMode(true)}
                                  title="Selecionar área do valor na nota com marca-texto"
                                  className="text-[10px] text-amber-400 hover:text-amber-300 flex items-center gap-1 font-semibold hover:underline cursor-pointer"
                                >
                                  <Crop className="w-2.5 h-2.5" />
                                  <span>Ler da nota</span>
                                </button>
                              )}
                            </div>
                            {confidence.amount ? (
                              <span className="text-[10px] text-emerald-400 font-medium shrink-0">
                                {Math.round(confidence.amount * 100)}%
                              </span>
                            ) : null}
                          </div>
                          <div className="relative">
                            <span className="text-xs font-bold text-amber-400 absolute left-3 top-3">
                              {CurrencyService.getCurrencyMeta(currency).symbol}
                            </span>
                            <input
                              type="text"
                              required
                              value={originalAmount}
                              onChange={e => handleOriginalAmountChange(e.target.value)}
                              placeholder={currency === 'JPY' ? 'Ex: 4200' : '0,00'}
                              className="w-full min-w-0 text-sm font-bold pl-11 pr-3 py-2.5 rounded-xl border border-amber-500/40 bg-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 text-amber-300"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Categoria e Data da Despesa */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="min-w-0">
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Categoria
                        </label>
                        <select
                          value={category}
                          onChange={e => setCategory(e.target.value as ExpenseCategory)}
                          className="w-full min-w-0 text-sm px-3 py-2.5 rounded-xl border border-slate-800 focus:outline-none focus:ring-2 focus:ring-[#a32247] bg-slate-800 text-slate-100"
                        >
                          {EXPENSE_CATEGORY_OPTIONS.map(cat => (
                            <option key={cat} value={cat} className="bg-slate-900 text-slate-200">{cat}</option>
                          ))}
                          {!EXPENSE_CATEGORY_OPTIONS.includes(category) && (
                            <option value={category} className="bg-slate-900 text-slate-200">{category} (Histórico)</option>
                          )}
                        </select>
                      </div>

                      <div className="min-w-0">
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Data da Despesa *
                        </label>
                        <div className="relative">
                          <Calendar className="w-4 h-4 text-slate-500 absolute left-3 top-3 pointer-events-none" />
                          <input
                            type="date"
                            required
                            value={date}
                            onChange={e => setDate(e.target.value)}
                            className="w-full min-w-0 text-sm pl-9 pr-3 py-2.5 rounded-xl border border-slate-800 bg-slate-800 text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#a32247]"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Painel de Conversão Cambial Auditável para Moedas Estrangeiras */}
                    {currency !== 'BRL' && (
                      <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                            <span>{CurrencyService.getCurrencyMeta(currency).standardFlag}</span>
                            <span>Conversão Cambial Auditável ({currency} para BRL)</span>
                          </span>
                          <span className="text-[11px] text-amber-400/90 font-mono">
                            Cotação Ref: {exchangeRateDate}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                              Taxa de Câmbio (1 {currency} = R$)
                            </label>
                            <input
                              type="text"
                              value={exchangeRate}
                              onChange={e => handleExchangeRateChange(e.target.value)}
                              placeholder="0,0360"
                              className="w-full px-2.5 py-2 rounded-lg border border-slate-700 bg-slate-900 text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-amber-500"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                              Total Convertido (R$)
                            </label>
                            {parseFloat(totalAmount || '0') > 0 ? (
                              <div className="px-2.5 py-2 rounded-lg bg-slate-900 border border-emerald-500/30 text-emerald-400 font-bold text-sm">
                                R$ {parseFloat(totalAmount || '0').toFixed(2)}
                              </div>
                            ) : (
                              <div className="px-2.5 py-2 rounded-lg bg-slate-900/80 border border-amber-500/30 text-amber-300 font-medium text-xs flex items-center gap-1.5">
                                <span>⚠️</span>
                                <span>Não identificado — preencha o valor original</span>
                              </div>
                            )}
                          </div>
                        </div>
                        <p className="text-[10px] text-amber-200/80 leading-relaxed">
                          ℹ️ O valor original ({CurrencyService.getCurrencyMeta(currency).symbol} {originalAmount || 'não informado'}), a moeda ({currency}) e a taxa cambial ficam preservados permanentemente para conferência fiscal e auditoria.
                        </p>
                      </div>
                    )}

                    {/* Payment Method, Receipt Number, Series */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-6 min-w-0">
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Forma de Pagamento
                        </label>
                        <select
                          value={paymentMethod}
                          onChange={e => setPaymentMethod(e.target.value as PaymentMethod)}
                          className="w-full min-w-0 text-sm px-3 py-2.5 rounded-xl border border-slate-800 focus:outline-none focus:ring-2 focus:ring-[#a32247] bg-slate-800 text-slate-100"
                        >
                          {PAYMENT_METHOD_OPTIONS.map(opt => (
                            <option key={opt.value} value={opt.value} className="bg-slate-900 text-slate-200">
                              {opt.label}
                            </option>
                          ))}
                          {!PAYMENT_METHOD_OPTIONS.some(o => o.value === paymentMethod) && (
                            <option value={paymentMethod} className="bg-slate-900 text-slate-200">
                              {LEGACY_PAYMENT_METHOD_LABELS[paymentMethod] || paymentMethod}
                            </option>
                          )}
                        </select>
                      </div>

                      <div className="sm:col-span-4 min-w-0">
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Nº Nota Fiscal
                        </label>
                        <input
                          type="text"
                          value={receiptNumber}
                          onChange={e => setReceiptNumber(e.target.value)}
                          placeholder="Ex: 0048291"
                          className="w-full min-w-0 text-sm px-3 py-2.5 rounded-xl border border-slate-800 bg-slate-800 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a32247] font-mono"
                        />
                      </div>

                      <div className="sm:col-span-2 min-w-0">
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Série
                        </label>
                        <input
                          type="text"
                          value={series}
                          onChange={e => setSeries(e.target.value)}
                          placeholder="001"
                          className="w-full min-w-0 text-sm px-3 py-2.5 rounded-xl border border-slate-800 bg-slate-800 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a32247] font-mono"
                        />
                      </div>
                    </div>

                    {/* Endereço do Estabelecimento */}
                    <div>
                      <div className="flex items-center justify-between mb-1 gap-2">
                        <label className="text-xs font-semibold text-slate-300">
                          Endereço do Estabelecimento (opcional)
                        </label>
                        <span className="text-[10px] text-slate-400">
                          {issuingCountry} · Idioma: {(detectedLanguage || 'pt').toUpperCase()}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={address}
                        onChange={e => setAddress(e.target.value)}
                        placeholder="Rua, Avenida, Cidade, País (extraído quando disponível)"
                        className="w-full min-w-0 text-xs px-3 py-2 rounded-xl border border-slate-800 bg-slate-800 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a32247]"
                      />
                    </div>

                    {/* Subtotal, Impostos / Tributos & Tipo de Documento */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="min-w-0">
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Subtotal (opcional)
                        </label>
                        <div className="relative">
                          <span className="text-xs font-bold text-slate-500 absolute left-3 top-3">
                            {CurrencyService.getCurrencyMeta(currency).symbol}
                          </span>
                          <input
                            type="text"
                            value={subtotal}
                            onChange={e => setSubtotal(e.target.value)}
                            placeholder="0,00"
                            className="w-full min-w-0 text-sm pl-10 pr-3 py-2.5 rounded-xl border border-slate-800 bg-slate-800 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a32247]"
                          />
                        </div>
                      </div>

                      <div className="min-w-0">
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Impostos / Tributos
                        </label>
                        <div className="relative">
                          <span className="text-xs font-bold text-slate-500 absolute left-3 top-3">
                            {CurrencyService.getCurrencyMeta(currency).symbol}
                          </span>
                          <input
                            type="text"
                            value={taxAmount}
                            onChange={e => setTaxAmount(e.target.value)}
                            placeholder="0,00"
                            className="w-full min-w-0 text-sm pl-10 pr-3 py-2.5 rounded-xl border border-slate-800 bg-slate-800 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a32247]"
                          />
                        </div>
                      </div>

                      <div className="min-w-0">
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Tipo de Documento
                        </label>
                        <div className="flex items-center min-h-[42px] px-3 bg-slate-800 border border-slate-800 rounded-xl">
                          <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-200">
                            <input
                              type="checkbox"
                              checked={isFiscalDocument}
                              onChange={e => setIsFiscalDocument(e.target.checked)}
                              className="rounded text-[#a32247] focus:ring-[#a32247] bg-slate-900 border-slate-800 w-4 h-4 shrink-0"
                            />
                            <span className="truncate">Nota Fiscal Oficial</span>
                          </label>
                        </div>
                      </div>
                    </div>

                    {/* Chave de Acesso Fiscal (if visible) */}
                    {isFiscalDocument && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Chave de Acesso SEFAZ (44 Dígitos)
                        </label>
                        <input
                          type="text"
                          value={fiscalKey}
                          onChange={e => setFiscalKey(e.target.value)}
                          placeholder="3126 1000 0000 0000 0000 0000 0000 0000 0000 0000 0000"
                          className="w-full text-xs font-mono px-3 py-2 rounded-xl border border-slate-800 bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#a32247] tracking-wider text-slate-200"
                        />
                      </div>
                    )}

                    {/* Itemized Lines */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-slate-300">
                          Itens Detalhados da Nota Fiscal ({items.length})
                        </label>
                        <button
                          type="button"
                          onClick={handleAddItem}
                          className="text-xs font-semibold text-rose-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> Adicionar Item
                        </button>
                      </div>

                      <div className="space-y-2 max-h-44 overflow-y-auto overflow-x-hidden pr-1">
                        {items.map((it, idx) => (
                          <div
                            key={it.id || idx}
                            className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2 rounded-lg bg-slate-950/60 border border-slate-800 text-xs"
                          >
                            <input
                              type="text"
                              value={it.description}
                              onChange={e => handleUpdateItem(idx, 'description', e.target.value)}
                              placeholder="Descrição do item"
                              className="sm:col-span-5 w-full min-w-0 px-2.5 py-1.5 bg-slate-800 rounded border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none"
                            />
                            <div className="grid grid-cols-3 sm:contents gap-2 items-center">
                              <input
                                type="number"
                                min="0.01"
                                step="any"
                                value={it.quantity}
                                onChange={e => handleUpdateItem(idx, 'quantity', parseFloat(e.target.value) || 1)}
                                className="sm:col-span-2 w-full min-w-0 px-2 py-1.5 bg-slate-800 rounded border border-slate-700 text-slate-100 text-center focus:outline-none"
                                placeholder="Qtd"
                              />
                              <div className="relative sm:col-span-2 min-w-0">
                                <span className="absolute left-2 top-1.5 text-[10px] text-slate-500">
                                  {CurrencyService.getCurrencyMeta(currency).symbol}
                                </span>
                                <input
                                  type="number"
                                  step="0.01"
                                  value={it.unitPrice}
                                  onChange={e => handleUpdateItem(idx, 'unitPrice', parseFloat(e.target.value) || 0)}
                                  className="w-full min-w-0 pl-7 pr-2 py-1.5 bg-slate-800 rounded border border-slate-700 text-slate-100 text-right focus:outline-none"
                                  placeholder="Valor"
                                />
                              </div>
                              <div className="sm:col-span-3 flex items-center justify-end gap-1.5 min-w-0">
                                <span className="font-bold text-rose-400 text-right truncate">
                                  {CurrencyService.getCurrencyMeta(currency).symbol} {(it.totalPrice || 0).toFixed(2)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveItem(idx)}
                                  aria-label="Remover item"
                                  className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Notes & Justification */}
                    <div>
                      <label htmlFor="scanner-expense-notes" className="block text-xs font-semibold text-slate-300 mb-1">
                        Observações / Justificativa da Despesa {category === 'Outros' && <span className="text-amber-400 font-bold">* (Obrigatória para Outros)</span>}
                      </label>
                      <textarea
                        id="scanner-expense-notes"
                        rows={2}
                        required={category === 'Outros'}
                        value={notes}
                        onChange={e => setNotes(e.target.value)}
                        placeholder={
                          category === 'Outros'
                            ? 'Obrigatório: descreva o motivo/justificativa desta despesa em Outros.'
                            : 'Ex: Almoço executivo durante reunião técnica de projeto.'
                        }
                        className={`w-full min-w-0 text-xs px-3 py-2 rounded-xl border bg-slate-800 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a32247] ${
                          category === 'Outros' && !notes.trim() ? 'border-amber-500/70' : 'border-slate-800'
                        }`}
                      />
                    </div>

                    {/* Form Actions */}
                    <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-2.5 pt-3 border-t border-slate-800">
                      <button
                        type="button"
                        onClick={resetForm}
                        className="px-3.5 py-2.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer text-center whitespace-nowrap"
                      >
                        Escanear Outro Comprovante
                      </button>
                      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
                        <button
                          type="button"
                          onClick={onClose}
                          className="px-4 py-2.5 text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-[#341026] border border-slate-700 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveExpense(false)}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-rose-500/30 bg-[#2d0e20] hover:bg-[#3d132c] text-rose-300 text-xs font-bold transition-all cursor-pointer shadow-sm whitespace-nowrap"
                        >
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          Salvar e Escanear Próxima
                        </button>
                        <button
                          type="submit"
                          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-700 to-rose-600 hover:from-[#961e3f] hover:to-[#ba2752] text-white text-xs font-bold shadow-md shadow-rose-600/20 transition-all cursor-pointer whitespace-nowrap"
                        >
                          <Check className="w-4 h-4 shrink-0" />
                          Confirmar e Concluir
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* Modal Flutuante Focado de Seleção Manual de Área (OCR Assistido) */}
          {isCropSelectionMode && selectedImage && (
            <div className="fixed inset-0 z-[140] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5 animate-fade-in">
              <div className="w-full max-w-4xl h-[90vh] max-h-[820px] flex flex-col shadow-2xl">
                <DocumentCropSelector
                  imageSrc={selectedImage}
                  hintCurrency={currency || undefined}
                  hintCountry={issuingCountry || undefined}
                  onConfirmAmount={handleCropAmountConfirmed}
                  onCancel={() => setIsCropSelectionMode(false)}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

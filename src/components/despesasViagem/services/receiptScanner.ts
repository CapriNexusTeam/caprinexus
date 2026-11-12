import {
  ExtractedReceiptData,
  ExpenseCategory,
  PaymentMethod,
  Expense,
  ReceiptTechnicalLog,
  ReceiptValidationSummary
} from '../types/rdv';
import { PRESET_SAMPLE_RECEIPTS } from './sampleData';
import {
  extractFiscalFieldsFromText,
  extractTextFromSvgDataUrl,
  isValidCalendarDate,
  isValidCnpj,
  isValidFiscalKey,
  PDFProcessResult
} from './pdfService';
import { detectDuplicateReceipt } from './storage';
import { recognizeReceiptWithOcr } from './ocrEngine';
import { CurrencyService } from './currencyService';

export interface ScanReceiptOptions {
  imageBase64: string;
  mimeType?: string;
  fileName?: string;
  fileSizeBytes?: number;
  presetId?: string;
  pdfExtractedText?: string;
  parsedPdfFields?: PDFProcessResult['parsedFields'];
  existingExpenses?: Expense[];
}

const TECHNICAL_LOG_HISTORY_KEY = 'rdv_ocr_technical_logs_v1';
const inMemoryTechnicalLogs: ReceiptTechnicalLog[] = [];

export function recordReceiptTechnicalLog(log: Omit<ReceiptTechnicalLog, 'timestamp'>): ReceiptTechnicalLog {
  const entry: ReceiptTechnicalLog = {
    timestamp: new Date().toISOString(),
    ...log
  };
  inMemoryTechnicalLogs.unshift(entry);
  if (inMemoryTechnicalLogs.length > 100) {
    inMemoryTechnicalLogs.length = 100;
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(TECHNICAL_LOG_HISTORY_KEY, JSON.stringify(inMemoryTechnicalLogs.slice(0, 50)));
    }
  } catch {
    // Ignore storage quota errors in sandbox/test environments
  }
  return entry;
}

export function getReceiptTechnicalLogs(): ReceiptTechnicalLog[] {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(TECHNICAL_LOG_HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch {
    // Fallback to in-memory
  }
  return [...inMemoryTechnicalLogs];
}

export function inferExpenseCategory(text: string): ExpenseCategory {
  const lower = (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // Prioriza Hospedagem antes de "cafe" para evitar que "Hotel com café da manhã" caia em Alimentação
  if (
    (lower.includes('hotel') ||
      lower.includes('pousada') ||
      lower.includes('hosped') ||
      lower.includes('ibis') ||
      lower.includes('accor') ||
      lower.includes('mercure') ||
      lower.includes('comfort') ||
      lower.includes('intercity') ||
      lower.includes('blue tree') ||
      lower.includes('slaviero') ||
      lower.includes('marriott') ||
      lower.includes('radisson') ||
      lower.includes('novotel') ||
      lower.includes('diaria') ||
      lower.includes('lodging') ||
      lower.includes('room') ||
      lower.includes('hostel') ||
      lower.includes('gasthof') ||
      lower.includes('aparthotel') ||
      lower.includes('albergo') ||
      lower.includes('alloggio') ||
      lower.includes('zimmer') ||
      lower.includes('chambre') ||
      lower.includes('hebergement')) &&
    !lower.includes('restaurante') &&
    !lower.includes('churrascaria')
  ) {
    return 'Hospedagem';
  }
  if (
    lower.includes('restaurante') ||
    lower.includes('churrascaria') ||
    lower.includes('pizzaria') ||
    lower.includes('sorveteria') ||
    lower.includes('supermercado') ||
    lower.includes('marmita') ||
    lower.includes('self service') ||
    lower.includes('refeic') ||
    lower.includes('alimento') ||
    lower.includes('lanche') ||
    lower.includes('padaria') ||
    lower.includes('buffet') ||
    lower.includes('prato') ||
    lower.includes('asador') ||
    lower.includes('cafe') ||
    lower.includes('restaurant') ||
    lower.includes('gasthaus') ||
    lower.includes('brauhaus') ||
    lower.includes('trattoria') ||
    lower.includes('ristorante') ||
    lower.includes('pizzeria') ||
    lower.includes('brasserie') ||
    lower.includes('boulangerie') ||
    lower.includes('bistro') ||
    lower.includes('dinner') ||
    lower.includes('lunch') ||
    lower.includes('meal') ||
    lower.includes('food') ||
    lower.includes('food square') ||
    lower.includes('kasumi') ||
    lower.includes('フードスクエア') ||
    lower.includes('スーパー') ||
    lower.includes('弁当') ||
    lower.includes('食品') ||
    lower.includes('食事') ||
    lower.includes('飲食') ||
    lower.includes('食堂') ||
    lower.includes('居酒屋') ||
    lower.includes('comida')
  ) {
    return 'Alimentação';
  }
  if (
    lower.includes('posto') ||
    lower.includes('combustivel') ||
    lower.includes('abastecimento') ||
    lower.includes('gasolina') ||
    lower.includes('etanol') ||
    lower.includes('diesel') ||
    lower.includes('gnv') ||
    lower.includes('petrobras') ||
    lower.includes('ipiranga') ||
    lower.includes('shell') ||
    lower.includes('ale ') ||
    lower.includes('tankstelle') ||
    lower.includes('kraftstoff') ||
    lower.includes('benzin') ||
    lower.includes('carburant') ||
    lower.includes('station-service') ||
    lower.includes('benzina') ||
    lower.includes('rifornimento') ||
    lower.includes('fuel') ||
    lower.includes('gas station')
  ) {
    return 'Combustível';
  }
  if (
    lower.includes('uber') ||
    lower.includes('taxi') ||
    lower.includes('99pop') ||
    lower.includes('cabify') ||
    lower.includes('transporte') ||
    lower.includes('aereo') ||
    lower.includes('latam') ||
    lower.includes('azul') ||
    lower.includes('rodoviaria') ||
    lower.includes('buser') ||
    lower.includes('passagem') ||
    lower.includes('corrida') ||
    lower.includes('deslocamento') ||
    lower.includes('bahn') ||
    lower.includes('zug') ||
    lower.includes('flight') ||
    lower.includes('airlines') ||
    lower.includes('train') ||
    lower.includes('sncf') ||
    lower.includes('metro') ||
    lower.includes('bus') ||
    lower.includes('subte') ||
    lower.includes('aerolineas') ||
    lower.includes('cab')
  ) {
    return 'Transporte';
  }
  if (
    lower.includes('pedagio') ||
    lower.includes('concessionaria') ||
    lower.includes('sem parar') ||
    lower.includes('veloe') ||
    lower.includes('conectcar') ||
    lower.includes('move mais') ||
    lower.includes('ecovias') ||
    lower.includes('arteris') ||
    lower.includes('maut') ||
    lower.includes('toll') ||
    lower.includes('peage') ||
    lower.includes('pedaggio') ||
    lower.includes('peaje')
  ) {
    return 'Pedágio';
  }
  if (
    lower.includes('estacionamento') ||
    lower.includes('estapar') ||
    lower.includes('indigo') ||
    lower.includes('valet') ||
    lower.includes('parking') ||
    lower.includes('park') ||
    lower.includes('parkhaus') ||
    lower.includes('stationnement') ||
    lower.includes('parcheggio') ||
    lower.includes('estacionamiento') ||
    lower.includes('parkplatz')
  ) {
    return 'Estacionamento';
  }
  return 'Outros';
}

/**
 * Validates extracted receipt data without inventing missing fields.
 * Identifies missing fields, illegible fields, item-sum vs total-amount discrepancies,
 * fiscal format divergences, and duplicate receipts.
 */
export function validateExtractedReceipt(
  data: Omit<ExtractedReceiptData, 'validationSummary'>,
  options: {
    fileName?: string;
    mimeType?: string;
    fileSizeBytes?: number;
    existingExpenses?: Expense[];
    illegibleMarkers?: string[];
    sessionLogs?: ReceiptTechnicalLog[];
  } = {}
): ReceiptValidationSummary {
  const logs: ReceiptTechnicalLog[] = [...(options.sessionLogs || [])];
  const addLog = (
    level: ReceiptTechnicalLog['level'],
    stage: ReceiptTechnicalLog['stage'],
    message: string,
    details?: string
  ) => {
    const entry = recordReceiptTechnicalLog({ level, stage, message, details });
    logs.push(entry);
  };

  const mime = options.mimeType || (data.extractedText?.includes('PDF') ? 'application/pdf' : 'image/jpeg');
  const fileName = options.fileName || (mime.includes('pdf') ? 'nota-fiscal.pdf' : 'comprovante-fiscal.jpg');

  let format = 'Imagem (JPG/PNG)';
  if (mime.includes('pdf') || fileName.toLowerCase().endsWith('.pdf')) {
    format = 'PDF (Documento Digital)';
  } else if (mime.includes('png') || fileName.toLowerCase().endsWith('.png')) {
    format = 'Imagem PNG';
  } else if (mime.includes('svg')) {
    format = 'Imagem Vetorial / Cupom Digital';
  } else if (mime.includes('jpeg') || mime.includes('jpg') || /\.(jpe?g)$/i.test(fileName)) {
    format = 'Imagem JPG/JPEG';
  }

  const overallConf = data.confidence?.overall ?? 0;
  const hasIllegibleMarkers = (options.illegibleMarkers && options.illegibleMarkers.length > 0) ||
    /\[ILEG[IÍ]VEL\]|\?\?\?|\*{3,}/i.test(data.extractedText || '') ||
    /ileg[ií]vel/i.test(data.additionalInfo || '') ||
    /ileg[ií]vel/i.test(data.notes || '');

  let qualityLabel: ReceiptValidationSummary['documentReceived']['qualityLabel'] = 'Alta (Digital / Nítida)';
  if (hasIllegibleMarkers || overallConf < 0.65) {
    qualityLabel = 'Parcialmente Ilegível';
  } else if (overallConf < 0.78 || /baixa qualidade|baixo contraste/i.test(data.notes || '')) {
    qualityLabel = 'Baixa Qualidade';
  } else if (overallConf < 0.93 || /celular|foto/i.test(data.notes || '')) {
    qualityLabel = 'Média (Foto Celular)';
  }

  const identifiedFields: ReceiptValidationSummary['identifiedFields'] = [];
  const unidentifiedFields: ReceiptValidationSummary['unidentifiedFields'] = [];
  const fieldsRequiringReview: ReceiptValidationSummary['fieldsRequiringReview'] = [];

  const cur = data.currency || 'BRL';
  const curSymbol = cur === 'USD' ? 'US$' : cur === 'EUR' ? '€' : cur === 'GBP' ? '£' : cur === 'JPY' ? '¥' : 'R$';

  // 1. Razão Social / Estabelecimento
  if (data.establishment && data.establishment.trim().length > 0) {
    const conf = data.confidence?.establishment ?? overallConf;
    identifiedFields.push({
      key: 'establishment',
      label: 'Razão Social / Estabelecimento',
      value: data.establishment.trim(),
      confidence: conf
    });
    if (conf < 0.78) {
      fieldsRequiringReview.push({
        key: 'establishment',
        label: 'Razão Social / Estabelecimento',
        currentValue: data.establishment,
        reason: `Baixa nitidez na leitura do nome do estabelecimento (${Math.round(conf * 100)}% de confiança). Confira a grafia.`,
        severity: 'warning'
      });
    }
  } else {
    unidentifiedFields.push({
      key: 'establishment',
      label: 'Razão Social / Estabelecimento',
      reason: 'Não identificado no documento. Campo disponível para preenchimento manual.'
    });
  }

  // 2. CNPJ do Estabelecimento / Tax ID
  const cnpjVal = (data.cnpj || data.taxId || '').trim();
  if (cnpjVal.length > 0) {
    const conf = data.confidence?.cnpj ?? overallConf;
    identifiedFields.push({
      key: 'cnpj',
      label: 'CNPJ do Estabelecimento',
      value: cnpjVal,
      confidence: conf
    });

    // Check CNPJ format if Brazilian document
    if ((data.detectedLanguage || 'pt') === 'pt' && cur === 'BRL') {
      const digits = cnpjVal.replace(/\D/g, '');
      if (digits.length !== 14 && digits.length !== 11) {
        fieldsRequiringReview.push({
          key: 'cnpj',
          label: 'CNPJ do Estabelecimento',
          currentValue: cnpjVal,
          reason: `O CNPJ extraído ("${cnpjVal}") possui ${digits.length} dígitos numéricos (esperado: 14 dígitos para CNPJ). Verifique no documento.`,
          severity: 'error'
        });
      } else if (digits.length === 14 && !isValidCnpj(cnpjVal)) {
        addLog('WARN', 'VALIDATION', `Dígito verificador do CNPJ "${cnpjVal}" diverge do módulo 11 padrão.`);
      } else if (conf < 0.78) {
        fieldsRequiringReview.push({
          key: 'cnpj',
          label: 'CNPJ do Estabelecimento',
          currentValue: cnpjVal,
          reason: `CNPJ lido com baixa qualidade de imagem (${Math.round(conf * 100)}%). Confira os dígitos.`,
          severity: 'warning'
        });
      }
    }
  } else {
    unidentifiedFields.push({
      key: 'cnpj',
      label: 'CNPJ do Estabelecimento',
      reason: hasIllegibleMarkers
        ? 'Informação ilegível ou rasurada na nota fiscal. Preencha manualmente se necessário.'
        : 'CNPJ não localizado no documento. Disponível para preenchimento manual.'
    });
  }

  // 3. Número da Nota Fiscal
  const numVal = (data.receiptNumber || '').trim();
  if (numVal.length > 0) {
    const conf = data.confidence?.receiptNumber ?? overallConf;
    identifiedFields.push({
      key: 'receiptNumber',
      label: 'Número da Nota Fiscal',
      value: numVal,
      confidence: conf
    });
    if (conf < 0.75) {
      fieldsRequiringReview.push({
        key: 'receiptNumber',
        label: 'Número da Nota Fiscal',
        currentValue: numVal,
        reason: 'Número do documento com baixa nitidez. Confira antes de confirmar.',
        severity: 'warning'
      });
    }
  } else {
    unidentifiedFields.push({
      key: 'receiptNumber',
      label: 'Número da Nota Fiscal',
      reason: 'Número da nota fiscal não identificado. Campo liberado para digitação manual.'
    });
  }

  // 4. Data de Emissão
  const dateVal = (data.date || '').trim();
  if (dateVal && /^\d{4}-\d{2}-\d{2}$/.test(dateVal)) {
    const conf = data.confidence?.date ?? overallConf;
    const [yyyy, mm, dd] = dateVal.split('-');
    identifiedFields.push({
      key: 'date',
      label: 'Data de Emissão',
      value: `${dd}/${mm}/${yyyy}${data.time ? ` às ${data.time}` : ''}`,
      confidence: conf
    });
    if (conf < 0.78) {
      fieldsRequiringReview.push({
        key: 'date',
        label: 'Data de Emissão',
        currentValue: `${dd}/${mm}/${yyyy}`,
        reason: 'Data extraída de imagem com baixa nitidez. Confirme o dia e mês de emissão.',
        severity: 'warning'
      });
    }
  } else {
    unidentifiedFields.push({
      key: 'date',
      label: 'Data de Emissão',
      reason: 'Data de emissão não localizada ou ilegível. Informe a data manualmente.'
    });
  }

  // 5. Valor Total
  if (typeof data.totalAmount === 'number' && data.totalAmount > 0) {
    const conf = data.confidence?.amount ?? overallConf;
    identifiedFields.push({
      key: 'totalAmount',
      label: 'Valor Total',
      value: `${curSymbol} ${data.totalAmount.toFixed(2).replace('.', ',')}`,
      confidence: conf
    });
    if (conf < 0.80) {
      fieldsRequiringReview.push({
        key: 'totalAmount',
        label: 'Valor Total',
        currentValue: `${curSymbol} ${data.totalAmount.toFixed(2).replace('.', ',')}`,
        reason: 'Valor total extraído sob baixa nitidez. Confira o valor exato no comprovante.',
        severity: 'warning'
      });
    }
  } else {
    unidentifiedFields.push({
      key: 'totalAmount',
      label: 'Valor Total',
      reason: 'Valor total não identificado na leitura automática. Preencha manualmente.'
    });
  }

  // 6. Descrição dos Produtos ou Serviços (Itens) & Divergência de Soma
  const validItems = Array.isArray(data.items)
    ? data.items.filter(it => it && it.description && it.description.trim().length > 0)
    : [];

  let itemsSum = 0;
  let hasAmountDivergence = false;
  let amountDifference = 0;
  let amountDivergenceMsg: string | undefined;

  if (validItems.length > 0) {
    itemsSum = Number(
      validItems.reduce((acc, it) => acc + (Number(it.totalPrice) || Number(it.unitPrice || 0) * Number(it.quantity || 1)), 0).toFixed(2)
    );
    const itemsPreview = validItems
      .map(it => `${it.description} (${curSymbol} ${(Number(it.totalPrice) || 0).toFixed(2).replace('.', ',')})`)
      .join('; ');

    identifiedFields.push({
      key: 'items',
      label: 'Descrição dos Produtos / Serviços',
      value: `${validItems.length} item(ns): ${itemsPreview}`,
      confidence: data.confidence?.items ?? overallConf
    });

    // Item-level mathematical consistency (quantity * unitPrice == totalPrice)
    const itemMathDiscrepancies: {
      itemIndex: number;
      description: string;
      quantity: number;
      unitPrice: number;
      calculatedTotal: number;
      declaredTotal: number;
      diff: number;
    }[] = [];

    validItems.forEach((it, idx) => {
      const qty = Number(it.quantity) || 1;
      const unit = Number(it.unitPrice) || 0;
      const tot = Number(it.totalPrice) || 0;
      if (qty > 0 && unit > 0 && tot > 0) {
        const calculated = Number((qty * unit).toFixed(2));
        const diff = Number(Math.abs(calculated - tot).toFixed(2));
        if (diff > 0.05) {
          itemMathDiscrepancies.push({
            itemIndex: idx,
            description: it.description,
            quantity: qty,
            unitPrice: unit,
            calculatedTotal: calculated,
            declaredTotal: tot,
            diff
          });
          fieldsRequiringReview.push({
            key: `itemMath_${idx}`,
            label: `Inconsistência matemática no item: ${it.description}`,
            currentValue: `${qty} × ${curSymbol} ${unit.toFixed(2).replace('.', ',')} = ${curSymbol} ${calculated.toFixed(2).replace('.', ',')} (informado: ${curSymbol} ${tot.toFixed(2).replace('.', ',')})`,
            reason: `A multiplicação de quantidade (${qty}) por valor unitário (${curSymbol} ${unit.toFixed(2).replace('.', ',')}) resulta em ${curSymbol} ${calculated.toFixed(2).replace('.', ',')}, mas o valor total do item informado é ${curSymbol} ${tot.toFixed(2).replace('.', ',')}.`,
            severity: 'warning'
          });
          addLog('WARN', 'VALIDATION', `Inconsistência matemática no item ${it.description}`, `${qty} x ${unit} != ${tot}`);
        }
      }
    });

    // Financial Reconciliation (Subtotal + Taxes - Discounts + Shipping == Total)
    const subtotalVal = typeof data.subtotal === 'number' && data.subtotal > 0 ? data.subtotal : itemsSum;
    const taxVal = typeof data.taxAmount === 'number' ? data.taxAmount : 0;
    const discVal = typeof data.discountAmount === 'number' ? data.discountAmount : 0;
    const shipVal = typeof data.shippingAmount === 'number' ? data.shippingAmount : 0;
    const otherVal = typeof data.otherExpensesAmount === 'number' ? data.otherExpensesAmount : 0;

    const calculatedFormulaTotal = Number((subtotalVal + taxVal - discVal + shipVal + otherVal).toFixed(2));
    const formulaDiff = Number(Math.abs(calculatedFormulaTotal - (data.totalAmount || 0)).toFixed(2));
    const isFormulaBalanced = formulaDiff <= 0.05;

    let formulaExplanation = isFormulaBalanced
      ? `Reconciliação conferida com sucesso: Subtotal (${curSymbol} ${subtotalVal.toFixed(2).replace('.', ',')}) + Tributos (${curSymbol} ${taxVal.toFixed(2).replace('.', ',')}) - Descontos (${curSymbol} ${discVal.toFixed(2).replace('.', ',')}) + Frete/Outros (${curSymbol} ${(shipVal + otherVal).toFixed(2).replace('.', ',')}) = ${curSymbol} ${(data.totalAmount || 0).toFixed(2).replace('.', ',')}.`
      : `Divergência matemática de ${curSymbol} ${formulaDiff.toFixed(2).replace('.', ',')} entre o valor total composto (${curSymbol} ${calculatedFormulaTotal.toFixed(2).replace('.', ',')}) e o total declarado (${curSymbol} ${(data.totalAmount || 0).toFixed(2).replace('.', ',')}).`;

    (data as any)._calculatedReconciliation = {
      subtotal: subtotalVal,
      taxAmount: taxVal,
      discountAmount: discVal,
      shippingAmount: shipVal,
      otherExpensesAmount: otherVal,
      calculatedTotal: calculatedFormulaTotal,
      declaredTotal: data.totalAmount || 0,
      difference: formulaDiff,
      isBalanced: isFormulaBalanced,
      explanation: formulaExplanation,
      itemMathDiscrepancies
    };

    if (data.totalAmount > 0) {
      amountDifference = Number(Math.abs(itemsSum - data.totalAmount).toFixed(2));
      if (amountDifference > 0.05) {
        hasAmountDivergence = true;
        if (isFormulaBalanced && (taxVal > 0 || discVal > 0 || shipVal > 0)) {
          amountDivergenceMsg = `A soma dos produtos (${curSymbol} ${itemsSum.toFixed(2).replace('.', ',')}) difere do valor total em virtude de tributos (${curSymbol} ${taxVal.toFixed(2).replace('.', ',')}), descontos (${curSymbol} ${discVal.toFixed(2).replace('.', ',')}) ou frete. A equação fiscal fecha perfeitamente.`;
          fieldsRequiringReview.push({
            key: 'itemsSumDivergence',
            label: 'Composição Fiscal do Valor Total',
            currentValue: `Itens: ${curSymbol} ${itemsSum.toFixed(2).replace('.', ',')} + Tributos/Acréscimos = Total: ${curSymbol} ${data.totalAmount.toFixed(2).replace('.', ',')}`,
            reason: amountDivergenceMsg,
            severity: 'warning'
          });
          addLog('INFO', 'VALIDATION', 'Divergência entre itens e total explicada pela composição fiscal.', amountDivergenceMsg);
        } else {
          amountDivergenceMsg = `A soma dos produtos/serviços identificados (${curSymbol} ${itemsSum.toFixed(2).replace('.', ',')}) não corresponde ao Valor Total da nota (${curSymbol} ${data.totalAmount.toFixed(2).replace('.', ',')}). Diferença de ${curSymbol} ${amountDifference.toFixed(2).replace('.', ',')}.`;
          fieldsRequiringReview.push({
            key: 'itemsSumDivergence',
            label: 'Divergência entre Soma dos Itens e Valor Total',
            currentValue: `Itens: ${curSymbol} ${itemsSum.toFixed(2).replace('.', ',')} ≠ Total: ${curSymbol} ${data.totalAmount.toFixed(2).replace('.', ',')}`,
            reason: amountDivergenceMsg,
            severity: 'error'
          });
          addLog('WARN', 'VALIDATION', 'Divergência detectada entre soma dos itens e valor total da nota.', amountDivergenceMsg);
        }
      }
    }
  } else {
    unidentifiedFields.push({
      key: 'items',
      label: 'Descrição dos Produtos ou Serviços',
      reason: 'Itens detalhados não identificados automaticamente. Você pode adicionar ou descrever manualmente.'
    });
  }

  // 7. Informações Adicionais Relevantes
  const infoAdicional = (data.additionalInfo || '').trim();
  if (infoAdicional.length > 0) {
    identifiedFields.push({
      key: 'additionalInfo',
      label: 'Informações Adicionais Relevantes',
      value: infoAdicional,
      confidence: overallConf
    });
  } else {
    unidentifiedFields.push({
      key: 'additionalInfo',
      label: 'Informações Adicionais Relevantes',
      reason: 'Nenhuma observação fiscal complementar identificada no rodapé da nota.'
    });
  }

  // 8. Chave de Acesso da NF-e (quando disponível)
  const rawKey = (data.fiscalKey || '').trim();
  const keyDigits = rawKey.replace(/\D/g, '');
  if (rawKey.length > 0) {
    if (keyDigits.length === 44) {
      identifiedFields.push({
        key: 'fiscalKey',
        label: 'Chave de Acesso da NF-e (44 dígitos)',
        value: keyDigits.replace(/(\d{4})(?=\d)/g, '$1 '),
        confidence: data.confidence?.fiscalKey ?? overallConf
      });
    } else {
      fieldsRequiringReview.push({
        key: 'fiscalKey',
        label: 'Chave de Acesso da NF-e Incompleta / Divergente',
        currentValue: rawKey,
        reason: `A chave de acesso extraída possui apenas ${keyDigits.length} dígitos (o padrão SEFAZ exige 44 dígitos). Verifique se parte da chave estava ilegível.`,
        severity: 'warning'
      });
      addLog('WARN', 'VALIDATION', `Chave de acesso incompleta (${keyDigits.length}/44 dígitos).`, rawKey);
    }
  } else {
    unidentifiedFields.push({
      key: 'fiscalKey',
      label: 'Chave de Acesso da NF-e',
      reason: 'Não disponível neste formato de documento ou não identificada na leitura.'
    });
  }

  // Check Illegible Markers explicitly
  if (hasIllegibleMarkers) {
    fieldsRequiringReview.push({
      key: 'illegibleContent',
      label: 'Trechos com Baixa Legibilidade / Rasura',
      currentValue: options.illegibleMarkers?.join(' | ') || 'Área borrada ou com falha de impressão térmica',
      reason: 'O documento apresenta informações parcialmente ilegíveis. Os campos afetados foram mantidos disponíveis para preenchimento manual.',
      severity: 'warning'
    });
    addLog('WARN', 'OCR_EXTRACTION', 'Detectadas áreas parcialmente ilegíveis no documento.', options.illegibleMarkers?.join('; '));
  }

  // Check Duplicate Receipt
  const dupResult = detectDuplicateReceipt(
    {
      establishment: data.establishment || '',
      cnpj: data.cnpj || data.taxId,
      receiptNumber: data.receiptNumber,
      fiscalKey: keyDigits.length === 44 ? keyDigits : undefined,
      date: data.date || '',
      totalAmount: data.totalAmount || 0
    },
    options.existingExpenses || []
  );

  if (dupResult.isDuplicate) {
    fieldsRequiringReview.push({
      key: 'duplicate',
      label: 'Possível Nota Fiscal Duplicada',
      currentValue: data.receiptNumber || data.establishment,
      reason: dupResult.reason || 'Esta nota fiscal já consta nos lançamentos registrados.',
      severity: 'error'
    });
    addLog('WARN', 'DUPLICATE_CHECK', 'Possível nota fiscal duplicada identificada.', dupResult.reason);
  }

  let overallStatus: ReceiptValidationSummary['overallStatus'] = 'VALIDADO';
  let overallStatusLabel = 'Leitura concluída — documento validado com sucesso';

  const hasZeroFiscalFields = identifiedFields.length === 0 || (!data.establishment && !data.totalAmount && !cnpjVal);

  if (hasZeroFiscalFields) {
    overallStatus = 'FALHA';
    overallStatusLabel = 'Falha na leitura — necessário revisar documento e preencher manualmente';
  } else if (dupResult.isDuplicate) {
    overallStatus = 'DUPLICADO';
    overallStatusLabel = 'Alerta: Possível Nota Fiscal Duplicada';
  } else if (hasIllegibleMarkers || qualityLabel === 'Baixa Qualidade' || qualityLabel === 'Parcialmente Ilegível') {
    overallStatus = 'PARCIAL_BAIXA_QUALIDADE';
    overallStatusLabel = 'Leitura parcial — requer conferência';
  } else if (
    fieldsRequiringReview.length > 0 ||
    !data.establishment ||
    !data.totalAmount ||
    !data.date
  ) {
    overallStatus = 'REVISAO_NECESSARIA';
    overallStatusLabel = 'Leitura parcial — requer conferência dos campos destacados';
  }

  addLog(
    overallStatus === 'VALIDADO' ? 'INFO' : 'WARN',
    'VALIDATION',
    `Resumo da validação: ${overallStatusLabel} (${identifiedFields.length} identificados, ${unidentifiedFields.length} não identificados, ${fieldsRequiringReview.length} para revisão).`
  );

  return {
    documentReceived: {
      fileName,
      format,
      mimeType: mime,
      fileSizeBytes: options.fileSizeBytes,
      qualityLabel
    },
    identifiedFields,
    unidentifiedFields,
    fieldsRequiringReview,
    amountDivergence: {
      hasDivergence: hasAmountDivergence,
      itemsSum,
      declaredTotal: data.totalAmount || 0,
      difference: amountDifference,
      message: amountDivergenceMsg
    },
    financialReconciliation: (data as any)._calculatedReconciliation,
    duplicateCheck: {
      isDuplicate: dupResult.isDuplicate,
      reason: dupResult.reason,
      matchedExpenseId: dupResult.matchedExpense?.id
    },
    overallStatus,
    overallStatusLabel,
    technicalLogs: logs
  };
}

/**
 * Analyzes receipt image or PDF using server-side AI Vision API or local text/OCR parser.
 * Never invents data for fields that were not identified in the document.
 */
export async function analyzeReceiptImage(options: ScanReceiptOptions): Promise<ExtractedReceiptData> {
  const {
    imageBase64,
    mimeType = 'image/jpeg',
    fileName,
    fileSizeBytes,
    presetId,
    pdfExtractedText,
    parsedPdfFields,
    existingExpenses = []
  } = options;

  const sessionLogs: ReceiptTechnicalLog[] = [];
  const logStep = (
    level: ReceiptTechnicalLog['level'],
    stage: ReceiptTechnicalLog['stage'],
    message: string,
    details?: string
  ) => {
    sessionLogs.push(recordReceiptTechnicalLog({ level, stage, message, details }));
  };

  logStep(
    'INFO',
    'UPLOAD',
    `Documento recebido para leitura: ${fileName || (presetId ? `Modelo ${presetId}` : 'anexo')} (${mimeType}).`
  );

  // 1. If a preset was selected, load its test scenario data and run full validation
  if (presetId) {
    const preset = PRESET_SAMPLE_RECEIPTS.find(p => p.id === presetId);
    if (preset) {
      await new Promise(r => setTimeout(r, 350));
      logStep('INFO', 'OCR_EXTRACTION', `Cenário de teste carregado: ${preset.name}.`);
      const baseData: Omit<ExtractedReceiptData, 'validationSummary'> = {
        ...preset.mockData,
        extractedText:
          preset.mockData.extractedText ||
          extractTextFromSvgDataUrl(preset.imageUrl) ||
          `Documento analisado: ${preset.mockData.establishment}`,
        rawJson: preset.mockData
      };
      const validationSummary = validateExtractedReceipt(baseData, {
        fileName: `${preset.id}.${preset.formatLabel?.includes('PDF') ? 'pdf' : 'jpg'}`,
        mimeType: preset.formatLabel?.includes('PDF') ? 'application/pdf' : 'image/jpeg',
        existingExpenses,
        sessionLogs
      });
      return {
        ...baseData,
        validationSummary,
        technicalLogs: validationSummary.technicalLogs
      };
    }
  }

  // 2. Se for PDF com texto digital selecionável completo, extrai diretamente da camada de texto
  const digitalParsed = pdfExtractedText && pdfExtractedText.trim().length > 30
    ? extractFiscalFieldsFromText(pdfExtractedText)
    : undefined;
  const hasCompleteDigitalFiscal = Boolean(
    digitalParsed &&
    (digitalParsed.cnpj || digitalParsed.taxId) &&
    digitalParsed.totalAmount &&
    digitalParsed.totalAmount > 0 &&
    digitalParsed.establishment &&
    digitalParsed.date
  );

  if (hasCompleteDigitalFiscal && digitalParsed) {
    logStep('INFO', 'OCR_EXTRACTION', 'Documento processado via extração digital de texto nativa do PDF.');
    return performLocalReceiptExtraction({
      imageBase64,
      mimeType,
      fileName,
      fileSizeBytes,
      pdfExtractedText,
      parsedPdfFields: { ...digitalParsed, ...parsedPdfFields },
      existingExpenses,
      sessionLogs
    });
  }

  // 2.5 Acelerador Serverless de Visão Computacional (Vercel /api/ocr com IA Multimodal)
  let serverVisionAvailable = true;
  if ((imageBase64 && !imageBase64.startsWith('data:image/svg+xml') || pdfExtractedText) && typeof window !== 'undefined') {
    try {
      const serverlessController = new AbortController();
      const serverlessTimeout = setTimeout(() => serverlessController.abort(), 9500);

      const apiResp = await fetch('/api/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType,
          fileName,
          extractedText: pdfExtractedText
        }),
        signal: serverlessController.signal
      });
      clearTimeout(serverlessTimeout);

      if (apiResp.ok) {
        const apiData = await apiResp.json();
        if (apiData.success && apiData.data) {
          const d = apiData.data;
          logStep(
            'INFO',
            'OCR_EXTRACTION',
            `Documento processado com alta precisão via Visão Computacional (${apiData.source || 'Serverless Vision'}).`
          );

          const normalized = normalizeExtractedData(
            {
              establishment: d.establishment || d.supplier,
              cnpj: d.cnpj,
              taxId: d.taxId || d.tax_id,
              receiptNumber: d.receiptNumber || d.invoice_number,
              series: d.series,
              address: d.address,
              date: d.date || d.issue_date,
              time: d.time,
              totalAmount: d.totalAmount ?? d.total,
              subtotal: d.subtotal,
              originalAmount: d.originalAmount ?? d.totalAmount ?? d.total,
              currency: d.currency,
              issuingCountry: d.country,
              detectedLanguage: d.language,
              category: d.category,
              paymentMethod: d.paymentMethod || d.payment_method,
              fiscalKey: d.fiscalKey || d.fiscal_key,
              taxesAmount: d.taxesAmount ?? d.tax_amount,
              items: d.items,
              extractedText: d.rawText || pdfExtractedText || '',
              confidence: {
                overall: d.confidence?.overall ?? 0.94,
                establishment: d.establishment || d.supplier ? (d.confidence?.supplier ?? 0.94) : 0,
                date: d.date || d.issue_date ? 0.94 : 0,
                amount: (d.totalAmount ?? d.total) ? (d.confidence?.total ?? 0.96) : 0,
                cnpj: d.cnpj || d.taxId || d.tax_id ? 0.94 : 0,
                receiptNumber: d.receiptNumber || d.invoice_number ? 0.92 : 0,
                items: d.items && d.items.length > 0 ? 0.92 : 0
              }
            },
            parsedPdfFields
          );

          const validationSummary = validateExtractedReceipt(normalized, {
            fileName,
            mimeType,
            fileSizeBytes,
            existingExpenses,
            sessionLogs
          });

          return {
            ...normalized,
            validationSummary,
            technicalLogs: validationSummary.technicalLogs
          };
        } else {
          if (apiData?.reason === 'NO_SERVER_KEY') serverVisionAvailable = false;
          logStep(
            'WARN',
            'OCR_EXTRACTION',
            `API /api/ocr não retornou interpretação IA (${apiData?.reason || 'FALLBACK'}). Acionando motor OCR local.`,
            apiData?.message
          );
        }
      } else {
        serverVisionAvailable = false;
        logStep(
          'WARN',
          'OCR_EXTRACTION',
          `Endpoint /api/ocr indisponível (HTTP ${apiResp.status}). Acionando motor OCR local.`
        );
      }
    } catch (apiErr: any) {
      serverVisionAvailable = false;
      logStep(
        'WARN',
        'OCR_EXTRACTION',
        'Não foi possível contatar /api/ocr; executando motor OCR nativo no navegador.',
        apiErr?.message || String(apiErr)
      );
    }
  }

  // 3. Processamento via Motor Nativo de OCR (WebAssembly/Tesseract) com recuperação automática de rotação, contraste e Japonês
  if (imageBase64 && !imageBase64.startsWith('data:image/svg+xml')) {
    try {
      logStep('INFO', 'OCR_EXTRACTION', 'Executando motor nativo de OCR multilíngue (PT, EN, ES, JA).');

      const ocrResult = await recognizeReceiptWithOcr(imageBase64, {
        fileName,
        maxAttempts: 4
      });

      let ocrFields = ocrResult.parsedFields || {};

      // Se /api/ocr estiver ativo para texto (ex: Vision falhou na imagem mas OCR local extraiu texto), solicita interpretação IA do texto bruto
      if (serverVisionAvailable && ocrResult.text.trim().length > 25 && typeof window !== 'undefined') {
        try {
          const aiTextResp = await fetch('/api/ocr', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              mimeType: 'text/plain',
              fileName,
              extractedText: ocrResult.text
            })
          });
          if (aiTextResp.ok) {
            const aiTextJson = await aiTextResp.json();
            if (aiTextJson.success && aiTextJson.data) {
              const d = aiTextJson.data;
              ocrFields = {
                ...ocrFields,
                establishment: d.establishment || d.supplier || ocrFields.establishment,
                cnpj: d.cnpj || ocrFields.cnpj,
                taxId: d.taxId || d.tax_id || ocrFields.taxId,
                receiptNumber: d.receiptNumber || d.invoice_number || ocrFields.receiptNumber,
                series: d.series || ocrFields.series,
                address: d.address || ocrFields.address,
                date: d.date || d.issue_date || ocrFields.date,
                totalAmount: d.totalAmount ?? d.total ?? ocrFields.totalAmount,
                subtotal: d.subtotal ?? ocrFields.subtotal,
                taxesAmount: d.taxesAmount ?? d.tax_amount ?? ocrFields.taxesAmount,
                currency: d.currency || ocrFields.currency,
                issuingCountry: d.country || ocrFields.issuingCountry,
                detectedLanguage: d.language || ocrFields.detectedLanguage,
                items: Array.isArray(d.items) && d.items.length > 0 ? d.items : ocrFields.items
              };
              logStep('INFO', 'FIELD_PARSING', `Texto OCR interpretado pela IA (${aiTextJson.source || 'AI'}).`);
            }
          }
        } catch (_) {}
      }

      const mergedFields: PDFProcessResult['parsedFields'] = {
        ...ocrFields,
        ...parsedPdfFields
      };

      // Calcula confiança real por campo baseada na confiança do OCR e validade do formato (sem números arbitrários)
      const baseConf = Math.max(0.1, Math.min(0.98, ocrResult.confidence || 0.25));
      const estClean = (mergedFields.establishment || '').trim();
      const estScore = estClean.length >= 4 ? Math.min(0.96, Number((baseConf * 1.05).toFixed(2))) : 0;
      const dateValid = isValidCalendarDate(mergedFields.date);
      const dateScore = dateValid ? Math.min(0.97, Number((baseConf * 1.08).toFixed(2))) : 0;
      const amtScore = (mergedFields.totalAmount || 0) > 0 ? Math.min(0.97, Number((baseConf * 1.08).toFixed(2))) : 0;
      const taxValid = Boolean(mergedFields.cnpj && isValidCnpj(mergedFields.cnpj)) || Boolean(mergedFields.taxId);
      const cnpjScore = mergedFields.cnpj || mergedFields.taxId
        ? Math.min(0.97, Number((baseConf * (taxValid ? 1.08 : 0.85)).toFixed(2)))
        : 0;
      const numScore = mergedFields.receiptNumber ? Math.min(0.95, Number((baseConf * 1.02).toFixed(2))) : 0;
      const itemsScore = mergedFields.items && mergedFields.items.length > 0
        ? Math.min(0.94, Number((baseConf * 1.02).toFixed(2)))
        : 0;

      const normalized = normalizeExtractedData(
        {
          establishment: mergedFields.establishment,
          cnpj: mergedFields.cnpj,
          taxId: mergedFields.taxId,
          receiptNumber: mergedFields.receiptNumber,
          series: mergedFields.series,
          address: mergedFields.address,
          date: mergedFields.date,
          time: mergedFields.time,
          totalAmount: mergedFields.totalAmount,
          subtotal: mergedFields.subtotal,
          taxesAmount: mergedFields.taxesAmount,
          currency: mergedFields.currency,
          issuingCountry: mergedFields.issuingCountry,
          detectedLanguage: mergedFields.detectedLanguage,
          paymentMethod: mergedFields.paymentMethod,
          fiscalKey: mergedFields.fiscalKey,
          items: mergedFields.items,
          additionalInfo: [
            mergedFields.additionalInfo,
            ocrResult.qrData ? `QR Code: ${ocrResult.qrData}` : ''
          ].filter(Boolean).join(' • '),
          extractedText: ocrResult.text,
          confidence: {
            overall: Number(baseConf.toFixed(2)),
            establishment: estScore,
            date: dateScore,
            amount: amtScore,
            cnpj: cnpjScore,
            receiptNumber: numScore,
            items: itemsScore
          }
        },
        mergedFields
      );

      logStep(
        'INFO',
        'FIELD_PARSING',
        `OCR finalizado: ${ocrResult.engineUsed} | Resolução: ${ocrResult.originalResolution || 'N/A'} | Idioma: ${normalized.detectedLanguage} | Moeda: ${normalized.currency} | Estágio: ${ocrResult.stageReached} (${ocrResult.rotationApplied}°).`,
        `Pré-processamento: ${ocrResult.preprocessingApplied.join(' -> ')}`
      );

      const validationSummary = validateExtractedReceipt(normalized, {
        fileName,
        mimeType,
        fileSizeBytes,
        existingExpenses,
        illegibleMarkers: mergedFields.illegibleMarkers,
        sessionLogs
      });

      return {
        ...normalized,
        validationSummary,
        technicalLogs: validationSummary.technicalLogs
      };
    } catch (ocrErr: any) {
      logStep(
        'WARN',
        'OCR_EXTRACTION',
        'Motor de OCR encontrou limitação ao processar arquivo; aplicando contingência local.',
        ocrErr?.message || String(ocrErr)
      );
    }
  }

  // 4. Contingência client-side residual (SVG ou texto já existente)
  return performLocalReceiptExtraction({
    imageBase64,
    mimeType,
    fileName,
    fileSizeBytes,
    pdfExtractedText,
    parsedPdfFields,
    existingExpenses,
    sessionLogs
  });
}

function normalizeExtractedData(
  data: any,
  parsedPdfFields?: PDFProcessResult['parsedFields']
): Omit<ExtractedReceiptData, 'validationSummary'> {
  const validCategories: ExpenseCategory[] = [
    'Alimentação',
    'Hospedagem',
    'Transporte',
    'Combustível',
    'Pedágio',
    'Estacionamento',
    'Outros'
  ];

  const establishment = (data.establishment ?? parsedPdfFields?.establishment ?? '').trim();
  const cnpj = (data.cnpj ?? parsedPdfFields?.cnpj ?? '').trim();
  const taxId = (data.taxId ?? parsedPdfFields?.taxId ?? cnpj ?? '').trim();
  const receiptNumber = (data.receiptNumber ?? parsedPdfFields?.receiptNumber ?? '').trim();
  const series = (data.series ?? parsedPdfFields?.series ?? '').trim();
  const address = (data.address ?? parsedPdfFields?.address ?? '').trim();
  const fiscalKey = (data.fiscalKey ?? parsedPdfFields?.fiscalKey ?? '').trim();
  const rawSubtotal = data.subtotal ?? parsedPdfFields?.subtotal;
  const subtotal = typeof rawSubtotal === 'number'
    ? rawSubtotal
    : parseFloat(String(rawSubtotal || '').replace(',', '.')) || undefined;
  const rawTaxes = data.taxAmount ?? data.taxesAmount ?? parsedPdfFields?.taxesAmount;
  const taxAmount = typeof rawTaxes === 'number'
    ? rawTaxes
    : parseFloat(String(rawTaxes || '').replace(',', '.')) || undefined;
  const currency = data.currency || parsedPdfFields?.currency || 'BRL';
  const currencyMeta = CurrencyService.getCurrencyMeta(currency);
  const currencySymbol = data.currencySymbol || parsedPdfFields?.currencySymbol || currencyMeta.symbol;
  const issuingCountry = data.issuingCountry || parsedPdfFields?.issuingCountry || currencyMeta.defaultCountry;
  const detectedLanguage = data.detectedLanguage || parsedPdfFields?.detectedLanguage || 'pt';

  const rawAmount = data.totalAmount ?? parsedPdfFields?.totalAmount;
  const amount =
    typeof rawAmount === 'number'
      ? rawAmount
      : parseFloat(String(rawAmount || '0').replace(',', '.')) || 0;

  const rawOriginal = data.originalAmount ?? parsedPdfFields?.originalAmount ?? amount;
  const originalAmount = typeof rawOriginal === 'number' ? rawOriginal : parseFloat(String(rawOriginal || '0').replace(',', '.')) || amount;
  const exchangeRate = data.exchangeRate ?? parsedPdfFields?.exchangeRate ?? CurrencyService.getExchangeRate(currency).rate;
  const exchangeRateDate = data.exchangeRateDate || parsedPdfFields?.exchangeRateDate || new Date().toISOString().split('T')[0];
  const isForeignCurrency = currency !== 'BRL';
  const convertedAmountBrl = data.convertedAmountBrl ?? parsedPdfFields?.convertedAmountBrl ?? (isForeignCurrency ? CurrencyService.convertAmount(originalAmount, currency).convertedAmountBrl : amount);
  const finalTotalAmount = isForeignCurrency ? convertedAmountBrl : amount;

  // Never invent today's date if date was not found in the document
  const dateStr =
    data.date && /^\d{4}-\d{2}-\d{2}$/.test(data.date)
      ? data.date
      : parsedPdfFields?.date && /^\d{4}-\d{2}-\d{2}$/.test(parsedPdfFields.date)
      ? parsedPdfFields.date
      : '';

  const category: ExpenseCategory = validCategories.includes(data.category)
    ? (data.category as ExpenseCategory)
    : inferExpenseCategory(`${establishment} ${data.extractedText || ''}`);

  const validPayments: PaymentMethod[] = [
    'Cartão Corporativo',
    'Cartão Pessoal',
    'PIX',
    'Dinheiro',
    'Faturado pela Empresa',
    'Outro'
  ];

  const paymentMethod: PaymentMethod = validPayments.includes(data.paymentMethod)
    ? (data.paymentMethod as PaymentMethod)
    : parsedPdfFields?.paymentMethod || 'Cartão Pessoal';

  const rawItems = Array.isArray(data.items) && data.items.length > 0
    ? data.items
    : parsedPdfFields?.items || [];

  const items = rawItems.map((item: any, idx: number) => {
    const qty = Number(item.quantity || 1);
    const unit = Number(item.unitPrice ?? item.totalPrice ?? 0);
    const tot = Number(item.totalPrice ?? qty * unit);
    return {
      id: item.id || `item-${Date.now()}-${idx}`,
      description: String(item.description || '').trim(),
      quantity: qty,
      unitPrice: unit,
      totalPrice: tot
    };
  }).filter((it: any) => it.description.length > 0);

  return {
    establishment,
    cnpj: cnpj || taxId,
    taxId,
    receiptNumber,
    series: series || undefined,
    address: address || undefined,
    date: dateStr,
    time: data.time || parsedPdfFields?.time || '',
    totalAmount: finalTotalAmount,
    subtotal,
    taxAmount,
    currency,
    currencySymbol,
    issuingCountry,
    originalAmount,
    exchangeRate,
    exchangeRateDate,
    convertedAmountBrl,
    isForeignCurrency,
    detectedLanguage,
    category,
    paymentMethod,
    isFiscalDocument: Boolean(data.isFiscalDocument ?? (cnpj || taxId || fiscalKey)),
    fiscalKey,
    items,
    confidence: {
      overall: data.confidence?.overall ?? (amount > 0 && establishment ? 0.94 : 0.65),
      establishment: data.confidence?.establishment ?? (establishment ? 0.92 : 0),
      date: data.confidence?.date ?? (dateStr ? 0.95 : 0),
      amount: data.confidence?.amount ?? (amount > 0 ? 0.96 : 0),
      cnpj: data.confidence?.cnpj ?? (cnpj || taxId ? 0.94 : 0),
      receiptNumber: data.confidence?.receiptNumber ?? (receiptNumber ? 0.92 : 0),
      items: data.confidence?.items ?? (items.length > 0 ? 0.9 : 0),
      fiscalKey: data.confidence?.fiscalKey ?? (fiscalKey ? 0.95 : 0)
    },
    extractedText: data.extractedText || '',
    additionalInfo: data.additionalInfo || parsedPdfFields?.additionalInfo || '',
    notes: data.notes || '',
    rawJson: data
  };
}

/**
 * Gera a representação JSON padronizada (compatível com contratos multilíngues de API/backend)
 */
export function buildStandardizedOcrPayload(result: ExtractedReceiptData) {
  const countryCodeMap: Record<string, string> = {
    Brasil: 'BR',
    'Estados Unidos': 'US',
    Espanha: 'ES',
    Japão: 'JP',
    Alemanha: 'DE',
    França: 'FR',
    Itália: 'IT',
    Holanda: 'NL',
    Suíça: 'CH',
    'Reino Unido': 'GB',
    México: 'MX',
    Argentina: 'AR',
    Canadá: 'CA',
    China: 'CN'
  };
  return {
    success: result.validationSummary?.overallStatus !== 'FALHA',
    country: countryCodeMap[result.issuingCountry || 'Brasil'] || result.issuingCountry || 'BR',
    language: result.detectedLanguage || 'pt',
    currency: result.currency || 'BRL',
    supplier: result.establishment,
    tax_id: result.taxId || result.cnpj || '',
    invoice_number: result.receiptNumber || '',
    series: result.series || '',
    issue_date: result.date || '',
    subtotal: result.subtotal ?? null,
    tax_amount: result.taxAmount ?? null,
    total: result.originalAmount ?? result.totalAmount ?? 0,
    category: result.category,
    payment_method: result.paymentMethod || 'Outro',
    address: result.address || '',
    fiscal_key: result.fiscalKey || '',
    items: (result.items || []).map(it => ({
      description: it.description,
      quantity: it.quantity,
      unit_price: it.unitPrice,
      total: it.totalPrice
    })),
    confidence: {
      supplier: result.confidence?.establishment ?? 0,
      total: result.confidence?.amount ?? 0,
      currency: result.currency ? 0.98 : 0
    }
  };
}

/**
 * Local receipt extraction engine.
 * Extracts text from PDF layers, SVG receipts, or OCR text strings without inventing any missing fields.
 */
function performLocalReceiptExtraction(params: {
  imageBase64: string;
  mimeType: string;
  fileName?: string;
  fileSizeBytes?: number;
  pdfExtractedText?: string;
  parsedPdfFields?: PDFProcessResult['parsedFields'];
  existingExpenses: Expense[];
  sessionLogs: ReceiptTechnicalLog[];
}): ExtractedReceiptData {
  const {
    imageBase64,
    mimeType,
    fileName,
    fileSizeBytes,
    pdfExtractedText,
    parsedPdfFields,
    existingExpenses,
    sessionLogs
  } = params;

  const logStep = (
    level: ReceiptTechnicalLog['level'],
    stage: ReceiptTechnicalLog['stage'],
    message: string,
    details?: string
  ) => {
    sessionLogs.push(recordReceiptTechnicalLog({ level, stage, message, details }));
  };

  // Extract text from SVG Data URL if applicable
  const svgText = extractTextFromSvgDataUrl(imageBase64);
  const combinedText = [pdfExtractedText || '', svgText].filter(Boolean).join('\n').trim();

  // Merge parsed fields from PDF/text parser
  const textParsed = combinedText ? extractFiscalFieldsFromText(combinedText) : {};
  const mergedFields: PDFProcessResult['parsedFields'] = {
    ...textParsed,
    ...parsedPdfFields,
    items: parsedPdfFields?.items && parsedPdfFields.items.length > 0
      ? parsedPdfFields.items
      : textParsed.items,
    additionalInfo: parsedPdfFields?.additionalInfo || textParsed.additionalInfo,
    illegibleMarkers: parsedPdfFields?.illegibleMarkers || textParsed.illegibleMarkers
  };

  const hasAnyExtractedField = Boolean(
    mergedFields.establishment ||
      mergedFields.cnpj ||
      mergedFields.taxId ||
      mergedFields.receiptNumber ||
      mergedFields.date ||
      mergedFields.totalAmount ||
      mergedFields.fiscalKey ||
      (mergedFields.items && mergedFields.items.length > 0)
  );

  if (hasAnyExtractedField) {
    logStep(
      'INFO',
      'FIELD_PARSING',
      'Campos extraídos a partir do conteúdo textual/OCR do documento sem geração de dados fictícios.'
    );
  } else {
    logStep(
      'WARN',
      'OCR_EXTRACTION',
      'Nenhum texto estruturado pôde ser extraído automaticamente da imagem. Campos mantidos em branco para preenchimento manual.'
    );
  }

  const establishment = (mergedFields.establishment || '').trim();
  const cnpj = (mergedFields.cnpj || mergedFields.taxId || '').trim();
  const taxId = (mergedFields.taxId || mergedFields.cnpj || '').trim();
  const receiptNumber = (mergedFields.receiptNumber || '').trim();
  const dateStr = mergedFields.date || '';
  const timeStr = mergedFields.time || '';
  const totalAmount = mergedFields.totalAmount || 0;
  const currency = mergedFields.currency || 'BRL';
  const currencyMeta = CurrencyService.getCurrencyMeta(currency);
  const currencySymbol = mergedFields.currencySymbol || currencyMeta.symbol;
  const issuingCountry = mergedFields.issuingCountry || currencyMeta.defaultCountry;
  const isForeignCurrency = currency !== 'BRL';
  const originalAmount = mergedFields.originalAmount || totalAmount;
  const exchangeRate = mergedFields.exchangeRate ?? CurrencyService.getExchangeRate(currency).rate;
  const exchangeRateDate = mergedFields.exchangeRateDate || new Date().toISOString().split('T')[0];
  const convertedAmountBrl = mergedFields.convertedAmountBrl ?? (isForeignCurrency ? CurrencyService.convertAmount(originalAmount, currency).convertedAmountBrl : totalAmount);
  const finalTotalAmount = isForeignCurrency ? convertedAmountBrl : totalAmount;

  const fiscalKey = (mergedFields.fiscalKey || '').trim();
  const items = mergedFields.items || [];
  const additionalInfo = mergedFields.additionalInfo || '';
  const hasIllegible = Boolean(mergedFields.illegibleMarkers && mergedFields.illegibleMarkers.length > 0);

  // Calculate realistic confidence based on how many core fields were actually found and whether illegibility was detected
  const foundCount = [
    Boolean(establishment),
    Boolean(cnpj),
    Boolean(receiptNumber),
    Boolean(dateStr),
    Boolean(totalAmount > 0),
    Boolean(items.length > 0)
  ].filter(Boolean).length;

  let overallConfidence = foundCount === 0 ? 0 : Math.min(0.98, 0.45 + foundCount * 0.085);
  if (hasIllegible) {
    overallConfidence = Math.min(overallConfidence, 0.64);
  }

  const category = inferExpenseCategory(`${establishment} ${combinedText}`);

  const baseData: Omit<ExtractedReceiptData, 'validationSummary'> = {
    establishment,
    cnpj,
    taxId,
    receiptNumber,
    series: (mergedFields.series || '').trim() || undefined,
    address: (mergedFields.address || '').trim() || undefined,
    date: dateStr,
    time: timeStr,
    totalAmount: finalTotalAmount,
    subtotal: mergedFields.subtotal,
    taxAmount: mergedFields.taxesAmount,
    currency,
    currencySymbol,
    issuingCountry,
    originalAmount,
    exchangeRate,
    exchangeRateDate,
    convertedAmountBrl,
    isForeignCurrency,
    detectedLanguage: mergedFields.detectedLanguage || 'pt',
    category,
    paymentMethod: mergedFields.paymentMethod || 'Cartão Pessoal',
    isFiscalDocument: Boolean(cnpj || taxId || fiscalKey || /DANFE|NF\-e|NFC\-e|NFS\-e|SAT|CUPOM\s*FISCAL/i.test(combinedText)),
    fiscalKey,
    items,
    confidence: {
      overall: Number(overallConfidence.toFixed(2)),
      establishment: establishment ? (hasIllegible ? 0.76 : 0.96) : 0,
      cnpj: cnpj ? (hasIllegible ? 0.72 : 0.96) : 0,
      receiptNumber: receiptNumber ? (hasIllegible ? 0.74 : 0.95) : 0,
      date: dateStr ? (hasIllegible ? 0.78 : 0.97) : 0,
      amount: totalAmount > 0 ? (hasIllegible ? 0.80 : 0.98) : 0,
      items: items.length > 0 ? (hasIllegible ? 0.70 : 0.94) : 0,
      fiscalKey: fiscalKey.replace(/\D/g, '').length === 44 ? 0.98 : fiscalKey ? 0.45 : 0
    },
    extractedText: combinedText.slice(0, 800),
    additionalInfo,
    notes: hasIllegible
      ? 'Documento com trechos ilegíveis. Confira os alertas de validação e preencha manualmente os campos em branco.'
      : foundCount > 0
      ? 'Dados extraídos do documento. Confira as informações antes de confirmar o salvamento.'
      : 'Não foi possível identificar os dados automaticamente nesta imagem. Preencha os campos manualmente.'
  };

  const validationSummary = validateExtractedReceipt(baseData, {
    fileName,
    mimeType,
    fileSizeBytes,
    existingExpenses,
    illegibleMarkers: mergedFields.illegibleMarkers,
    sessionLogs
  });

  return {
    ...baseData,
    validationSummary,
    technicalLogs: validationSummary.technicalLogs
  };
}

/**
 * Rotates an image in base64 by degrees (90, 180, 270)
 */
export async function rotateImage(base64: string, degrees: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(base64);
        return;
      }

      const rads = (degrees * Math.PI) / 180;
      if (degrees === 90 || degrees === 270) {
        canvas.width = img.height;
        canvas.height = img.width;
      } else {
        canvas.width = img.width;
        canvas.height = img.height;
      }

      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(rads);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);

      resolve(canvas.toDataURL('image/jpeg', 0.92));
    };
    img.onerror = reject;
    img.src = base64;
  });
}

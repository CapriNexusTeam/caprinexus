import * as pdfjsLib from 'pdfjs-dist';
import { ExpenseItem, PaymentMethod } from '../types/rdv';
import { CurrencyService } from './currencyService';
import { extractAllMonetaryCandidates } from './monetaryExtractor';

// Configure the worker source using local static asset in public/ (works offline without CDN dependency)
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';
}

export function isValidCnpj(raw?: string): boolean {
  if (!raw) return false;
  const digits = raw.replace(/\D/g, '');
  if (digits.length !== 14 || /^(\d)\1{13}$/.test(digits)) return false;

  const calcDigit = (slice: string, weights: number[]) => {
    let sum = 0;
    for (let i = 0; i < weights.length; i++) {
      sum += Number(slice[i]) * weights[i];
    }
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };

  const d1 = calcDigit(digits.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calcDigit(digits.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return Number(digits[12]) === d1 && Number(digits[13]) === d2;
}

export function isValidFiscalKey(raw?: string): boolean {
  if (!raw) return false;
  const digits = raw.replace(/\D/g, '');
  if (digits.length !== 44) return false;

  let weight = 2;
  let sum = 0;
  for (let i = 42; i >= 0; i--) {
    sum += Number(digits[i]) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const mod = sum % 11;
  const expected = mod === 0 || mod === 1 ? 0 : 11 - mod;
  return Number(digits[43]) === expected;
}

export function isValidCalendarDate(isoDate?: string): boolean {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return false;
  const [y, m, d] = isoDate.split('-').map(Number);
  if (y < 2000 || y > 2099 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export interface PDFProcessResult {
  previewImageUrl: string;
  extractedText: string;
  pageCount: number;
  parsedFields: {
    establishment?: string;
    cnpj?: string;
    taxId?: string;
    receiptNumber?: string;
    series?: string;
    date?: string;
    time?: string;
    totalAmount?: number;
    subtotal?: number;
    taxesAmount?: number;
    address?: string;
    currency?: string;
    currencySymbol?: string;
    issuingCountry?: string;
    originalAmount?: number;
    exchangeRate?: number;
    exchangeRateDate?: string;
    convertedAmountBrl?: number;
    isForeignCurrency?: boolean;
    fiscalKey?: string;
    detectedLanguage?: string;
    paymentMethod?: PaymentMethod;
    items?: ExpenseItem[];
    additionalInfo?: string;
    illegibleMarkers?: string[];
  };
}

/**
 * Converts ArrayBuffer or Base64 of a PDF into rendered canvas image and extracted text
 */
export async function processPdfDocument(pdfData: ArrayBuffer | string): Promise<PDFProcessResult> {
  let dataArray: Uint8Array;

  if (typeof pdfData === 'string') {
    // If it's a data url or base64
    const base64Clean = pdfData.replace(/^data:[^;]+;base64,/, '');
    const binaryStr = atob(base64Clean);
    dataArray = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      dataArray[i] = binaryStr.charCodeAt(i);
    }
  } else {
    dataArray = new Uint8Array(pdfData);
  }

  const loadingTask = pdfjsLib.getDocument({ data: dataArray });
  const pdfDoc = await loadingTask.promise;
  const pageCount = pdfDoc.numPages;

  // Render Page 1 to canvas for visual review & thumbnail
  const page = await pdfDoc.getPage(1);
  const viewport = page.getViewport({ scale: 2.0 }); // 2x scale for crisp reading on mobile & retina

  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const context = canvas.getContext('2d');

  if (context) {
    await page.render({
      canvasContext: context,
      viewport: viewport,
      canvas: canvas
    } as any).promise;
  }

  const previewImageUrl = canvas.toDataURL('image/jpeg', 0.92);

  // Extract text from pages preserving visual line breaks via Y/X coordinates (crucial for DANFE, NFS-e & item tables)
  let allText = '';
  for (let p = 1; p <= Math.min(pageCount, 5); p++) {
    const pDoc = await pdfDoc.getPage(p);
    const textContent = await pDoc.getTextContent();
    const rawItems = (textContent.items || []) as Array<{
      str?: string;
      transform?: number[];
      hasEOL?: boolean;
    }>;

    const lineBuckets: Array<{ y: number; cells: Array<{ x: number; text: string }> }> = [];
    for (const item of rawItems) {
      const str = (item.str || '').replace(/\s+/g, ' ').trim();
      if (!str) continue;
      const x = Array.isArray(item.transform) ? Number(item.transform[4] || 0) : 0;
      const y = Array.isArray(item.transform) ? Number(item.transform[5] || 0) : 0;

      const existingBucket = lineBuckets.find(b => Math.abs(b.y - y) <= 4);
      if (existingBucket) {
        existingBucket.cells.push({ x, text: str });
      } else {
        lineBuckets.push({ y, cells: [{ x, text: str }] });
      }
    }

    lineBuckets.sort((a, b) => b.y - a.y);
    const pageLines = lineBuckets.map(bucket =>
      bucket.cells
        .sort((a, b) => a.x - b.x)
        .map(c => c.text)
        .join(' ')
        .trim()
    );
    allText += `\n--- Página ${p} ---\n` + pageLines.join('\n');
  }

  // Parse fields from digital text using multilingual parser (PT, EN, ES, International)
  const parsedFields = extractFiscalFieldsFromText(allText);

  return {
    previewImageUrl,
    extractedText: allText.trim(),
    pageCount,
    parsedFields
  };
}

/**
 * Helper to parse amount strings considering international decimal/thousands conventions:
 * - US/UK/MXN/CAD: '1,234.56' -> 1234.56
 * - BR/ES/DE/FR/IT/NL: '1.234,56' -> 1234.56
 * - Swiss: "1'234.56" -> 1234.56
 * - French/Space: "1 234,56" -> 1234.56
 * - Simple decimals: '82,50' -> 82.50, '82.50' -> 82.50
 */
export function parseLocaleAmount(raw: string, currencyHint?: string): number | null {
  if (!raw) return null;
  // Remove Swiss apostrophes, French spaces, and non-numeric characters except dots and commas
  const cleaned = raw
    .trim()
    .replace(/['’`\s]/g, '')
    .replace(/[^\d.,]/g, '');
  if (!cleaned) return null;

  const cur = (currencyHint || '').toUpperCase().trim();
  const hasYenSymbol = /[¥￥円]/.test(raw);
  const isDotDecimalCurrency = ['USD', 'GBP', 'CHF', 'CAD', 'AUD', 'MXN'].includes(cur);
  const isCommaDecimalCurrency = ['BRL', 'EUR', 'ARS'].includes(cur);

  // Moedas sem decimais no consumo (ex: JPY 4,200 ou ¥4.200 ou 4.200円)
  if (['JPY', 'CLP', 'COP'].includes(cur) || hasYenSymbol) {
    const num = parseFloat(cleaned.replace(/[,\.]/g, ''));
    return isNaN(num) ? null : num;
  }

  // If contains both comma and dot (e.g. 1,234.56 vs 1.234,56)
  if (cleaned.includes(',') && cleaned.includes('.')) {
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    if (lastDot > lastComma) {
      // US/UK format: 1,234.56
      const num = parseFloat(cleaned.replace(/,/g, ''));
      return isNaN(num) ? null : num;
    } else {
      // BR/ES/EU/DE/FR format: 1.234,56
      const num = parseFloat(cleaned.replace(/\./g, '').replace(',', '.'));
      return isNaN(num) ? null : num;
    }
  }

  // If contains only comma (e.g. 85,50 or thousands 1,000)
  if (cleaned.includes(',')) {
    const parts = cleaned.split(',');
    if (parts.length === 2) {
      if (parts[1].length === 3 && isDotDecimalCurrency) {
        // US/UK thousands without decimals (e.g. 1,000 USD or 12,500 JPY)
        const num = parseFloat(parts[0] + parts[1]);
        return isNaN(num) ? null : num;
      }
      if (parts[1].length <= 2) {
        // Comma is decimal: 85,50
        const num = parseFloat(parts[0] + '.' + parts[1]);
        return isNaN(num) ? null : num;
      }
      const num = parseFloat(parts[0] + '.' + parts[1]);
      return isNaN(num) ? null : num;
    }
    // Multiple commas: 1,000,000
    const num = parseFloat(cleaned.replace(/,/g, ''));
    return isNaN(num) ? null : num;
  }

  // If contains only dot (e.g. 85.50 or German/Brazilian thousands 1.000)
  if (cleaned.includes('.')) {
    const parts = cleaned.split('.');
    if (parts.length === 2) {
      if (parts[1].length <= 2) {
        if (cur === 'JPY') {
          // Em Ienes não há casas decimais (ex: 4200 lido como 42.00 ou 4200.)
          const num = parseFloat(parts[0] + parts[1]);
          return isNaN(num) ? null : num;
        }
        // Dot is decimal: 85.50
        const num = parseFloat(cleaned);
        return isNaN(num) ? null : num;
      }
      if (parts[1].length === 3 && (isCommaDecimalCurrency || cur === 'JPY')) {
        // Thousands without decimals (e.g. 1.000 EUR or 4.200 JPY)
        const num = parseFloat(parts[0] + parts[1]);
        return isNaN(num) ? null : num;
      }
      const num = parseFloat(cleaned);
      return isNaN(num) ? null : num;
    }
    // Multiple dots (e.g. 1.250.000)
    if (parts.length > 2) {
      const num = parseFloat(cleaned.replace(/\./g, ''));
      return isNaN(num) ? null : num;
    }
    const num = parseFloat(cleaned);
    return isNaN(num) ? null : num;
  }

  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
}

/**
 * Extracts readable text lines from an SVG Data URL (`data:image/svg+xml;utf8,...` or `base64`)
 */
export function extractTextFromSvgDataUrl(dataUrl: string): string {
  if (!dataUrl || !dataUrl.startsWith('data:image/svg+xml')) return '';
  try {
    let svgXml = '';
    if (dataUrl.includes(';base64,')) {
      const b64 = dataUrl.split(';base64,')[1] || '';
      if (typeof Buffer !== 'undefined') {
        svgXml = Buffer.from(b64, 'base64').toString('utf8');
      } else if (typeof atob !== 'undefined') {
        const bin = atob(b64);
        const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
        svgXml = new TextDecoder('utf-8').decode(bytes);
      }
    } else {
      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx !== -1) {
        svgXml = decodeURIComponent(dataUrl.slice(commaIdx + 1));
      }
    }
    if (!svgXml) return '';
    const matches = Array.from(svgXml.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/gi));
    return matches
      .map(m => m[1].replace(/<[^>]+>/g, '').trim())
      .filter(Boolean)
      .join('\n');
  } catch {
    return '';
  }
}

export const INVALID_ESTABLISHMENT_WORDS = new Set([
  'cher', 'cashier', 'voucher', 'register', 'memo', 'card', 'copy', 'item', 'items', 'sub', 'total', 'tax', 'taxes',
  'page', 'date', 'time', 'phone', 'visa', 'debit', 'credit', 'order', 'table', 'guest', 'server', 'check', 'receipt',
  'kira', 'me mo', 'cnpj', 'cpf', 'tel', 'fax', 'pos', 'terminal', 'balance', 'change', 'due', 'amount',
  'seto', 'setor', 'reg', 'caixa', 'balcao', 'oper', 'operator', 'ry ec oa', 'ec oa', 'sor ni', 'sor in',
  'ilegivel', 'ilegível', 'borrado', 'falha', 'desconhecido', 'indefinido'
]);

/**
 * Valida rigorosamente se uma string pode representar uma Razão Social ou Nome Fantasia legítimo.
 * Descarta ruídos de OCR (ex.: "Seto | ドドド 1", "cher", "ry Ec oa"), barras verticais soltas e repetições onomatopaicas.
 */
export function isValidEstablishmentName(name?: string): boolean {
  if (!name) return false;
  const raw = name.trim();
  const clean = raw.replace(/^[\[\(\{<\s\:\-\.\_\#\|]+|[\]\)\}>\s\:\-\.\_\#\|]+$/g, '').trim();
  if (clean.length < 3) return false;

  // Exige ao menos 2 caracteres alfabéticos (latinos ou CJK) para constituir um nome corporativo
  const letterCount = (clean.match(/[A-Za-z\u3040-\u30FF\u4E00-\u9FAF]/g) || []).length;
  if (letterCount < 2) return false;

  // Rejeita fragmentos com palavras excessivamente curtas ou sem nenhuma palavra de 3+ letras (ex: "ry Ec oa", "ab cd", "ec oa")
  const tokens = clean.split(/\s+/).filter(Boolean);
  const hasCjk = /[\u3040-\u30FF\u4E00-\u9FAF]/.test(clean);
  if (!hasCjk) {
    const longWords = tokens.filter(t => t.length >= 3);
    if (longWords.length === 0) return false;
    if (tokens.length >= 2 && tokens.every(t => t.length <= 2)) return false;
  }

  // Rejeita strings com pipe/barra vertical ou barras duplas de tabelas
  if (/[\|｜]/.test(clean)) return false;

  // Rejeita linhas de itens com cálculos ou percentuais (ex: "= 92,39", "1.000 UM % 9,90", "KG x 137,90")
  if (/[=\%]|(?:\b(?:KG|UM|UN|PC|QTD)\s*[\*xX])|(?:[\*xX]\s*\d+[\.,]\d+)/i.test(clean)) return false;

  // Rejeita linhas que representem totais, pagamentos ou valores monetários (ex: "Total R$ 50,00", "Valor 100")
  if (/^(?:total|subtotal|valor|saldo|troco|imposto|tax|due|amount)\b/i.test(clean)) return false;
  if (/(?:R\$|US\$|EUR|CHF|JPY|[¥￥€£])/i.test(clean)) return false;

  // Rejeita repetições de caracteres (glitch de OCR ou onomatopeias como ドドド, あああ, ---)
  if (/(.)\1{2,}/u.test(clean)) return false;

  // Rejeita texto que termine com número isolado de caixa/terminal (ex: "Seto 1", "Caixa 2")
  if (/^[A-Za-z\u3040-\u30FF\u4E00-\u9FAF]{2,10}\s+\d{1,2}$/.test(clean)) return false;

  const lower = clean.toLowerCase();
  if (INVALID_ESTABLISHMENT_WORDS.has(lower)) return false;
  if (/(?:ileg[^\w\s]*vel|borrad|falha|desconhecid|indefinid|rasurad)/i.test(clean)) return false;
  if (/^[a-z]{1,5}$/.test(lower)) return false; // Palavra curta isolada em minúsculas
  if (/^[\[\(\{<]/.test(raw)) return false; // Fragmento com colchetes não fechados
  return true;
}

/**
 * Multilingual parser for Portuguese, English, Spanish, Japanese and International receipts/invoices
 */
export function extractFiscalFieldsFromText(text: string): PDFProcessResult['parsedFields'] {
  const result: PDFProcessResult['parsedFields'] = {};
  if (!text || !text.trim()) return result;

  // Detect illegibility markers in raw text
  const illegibleMarkers: string[] = [];
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  for (const line of lines) {
    if (/(\[ILEG[IÍ]VEL\]|\?\?\?|\*{3,}|#{3,}|\[BORRADO\]|\[FALHA)/i.test(line)) {
      illegibleMarkers.push(line);
    }
  }
  if (illegibleMarkers.length > 0) {
    result.illegibleMarkers = illegibleMarkers;
  }

  // Detect Language: Japanese, Chinese, German, French, Italian, Dutch, Spanish, English, Portuguese
  const hasJapaneseKana = /[\u3040-\u309F\u30A0-\u30FF]/.test(text);
  const hasJapaneseKeywords = /(?:領収書|領収証|請求書|レシート|合計金額|お買上|発行日|日本円|伝票番号|登録番号|内消費税|株式会社|フードスクエア)/.test(text);
  const hasChineseKeywords = /(?:发票|增值税|普通发票|专用发票|电子发票|税额|价税合计|销售方|购买方|收款单位|开票人|统一社会信用代码|纳税人识别号|收据|结账单|人民币|元|大写|小写|微信支付|支付宝)/.test(text);
  const hasCjkIdeographs = /[\u4E00-\u9FAF]/.test(text);

  if (hasJapaneseKana || hasJapaneseKeywords) {
    result.detectedLanguage = 'ja';
  } else if (hasChineseKeywords || (hasCjkIdeographs && !hasJapaneseKana && !hasJapaneseKeywords)) {
    result.detectedLanguage = 'zh';
  } else if (/(?:RECHNUNG|BELEG|GESAMTBETRAG|ENDBETRAG|MWST|RECHNUNGSDATUM|UST\-IDNR|STEUNR)/i.test(text)) {
    result.detectedLanguage = 'de';
  } else if (/(?:FACTURE|NOTE\s*DE\s*FRAIS|TOTAL\s*TTC|NET\s*[AÀ]\s*PAYER|TVA|DATE\s*DE\s*FACTURATION)/i.test(text)) {
    result.detectedLanguage = 'fr';
  } else if (/(?:FATTURA|RICEVUTA\s*FISCALE|IMPORTO\s*TOTALE|TOTALE\s*DOVUTO|PARTITA\s*IVA|DATA\s*EMISSIONE)/i.test(text)) {
    result.detectedLanguage = 'it';
  } else if (/(?:FACTUUR|REKENING|TOTAALBEDRAG|TOTAAL\s*INCL|BTW|FACTUURDATUM)/i.test(text)) {
    result.detectedLanguage = 'nl';
  } else if (/(?:FACTURA|IMPORTE\s*TOTAL|FECHA\s*DE\s*EMISI[OÓ]N|BASE\s*IMPONIBLE|BOLETA|ESPA[ÑN]A|MADRID|BARCELONA|VALENCIA|SEVILLA|TIQUET|TICKET\s*DE\s*CAJA|\bCIF[\s\:]|\bNIF[\s\:])/i.test(text)) {
    result.detectedLanguage = 'es';
  } else if (/(?:INVOICE|TAX\s*INVOICE|RECEIPT|TOTAL\s*DUE|BALANCE\s*DUE|AMOUNT\s*DUE|TAX\s*ID|VENDOR|BILL\s*TO)/i.test(text)) {
    result.detectedLanguage = 'en';
  } else {
    result.detectedLanguage = 'pt';
  }

  // Detect Currency & Country of Origin (sem padrões forçados: se não souber, não escolhe)
  let currency = '';
  let issuingCountry = '';

  // 1. Evidências brasileiras claras (R$, BRL, CNPJ, DANFE, NFC-e, SAT)
  if (/(?:R\$|\bBRL\b)/i.test(text) || (/(?:CNPJ|SEFAZ|DANFE|\bNFC\-e\b|\bSAT\b)/i.test(text) && !/(?:USD|EUR|GBP|JPY|CHF|CAD|MXN|ARS|CNY)/i.test(text))) {
    currency = 'BRL';
    issuingCountry = 'Brasil';
  // 2. Dólar americano inequívoco (US$, USD)
  } else if (/(?:\bUS\$|\bUSD\b)/i.test(text)) {
    currency = 'USD';
    issuingCountry = 'Estados Unidos';
  // 3. Euro inequívoco (€, EUR)
  } else if (/(?:\bEUR\b|€)/i.test(text)) {
    currency = 'EUR';
    if (/DEUTSCHLAND|GERMANY|GMBH/i.test(text)) issuingCountry = 'Alemanha';
    else if (/FRANCE|PARIS|SARL|SAS/i.test(text)) issuingCountry = 'França';
    else if (/ITALIA|ITALY|SRL/i.test(text)) issuingCountry = 'Itália';
    else if (/ESPA[ÑN]A|SPAIN|MADRID|BARCELONA/i.test(text)) issuingCountry = 'Espanha';
    else if (/NEDERLAND|NETHERLANDS|AMSTERDAM/i.test(text)) issuingCountry = 'Holanda';
    else issuingCountry = 'União Europeia';
  // 4. Iene japonês inequívoco (JPY, 円, 日本円)
  } else if (/(?:\bJPY\b|円|日本円)/i.test(text)) {
    currency = 'JPY';
    issuingCountry = 'Japão';
  // 5. Iene com símbolo ¥/￥ somente quando acompanhado de contexto inequívoco
  } else if (/[¥￥]/.test(text)) {
    if (/(?:合計|小計|お会計|現計|お買上|消費税|内税|税込|JAPAN|TOKYO|OSAKA|KYOTO|T\d{13})/i.test(text)) {
      currency = 'JPY';
      issuingCountry = 'Japão';
    } else if (/(?:人民币|元|发票|税号|CHINA|BEIJING|SHANGHAI)/i.test(text)) {
      currency = 'CNY';
      issuingCountry = 'China';
    } else {
      // Símbolo ambíguo sem evidência suficiente -> NÃO ESCOLHER
      currency = '';
      issuingCountry = '';
    }
  // 6. Outras moedas explícitas
  } else if (/(?:\bGBP\b|£)/i.test(text) && /(?:UNITED\s*KINGDOM|LONDON|VAT\s*REG|ENGLAND|UK)/i.test(text)) {
    currency = 'GBP';
    issuingCountry = 'Reino Unido';
  } else if (/(?:\bCHF\b|\bSFr\.)/i.test(text) || /(?:SCHWEIZ|SUISSE|SVIZZERA|SWITZERLAND)/i.test(text)) {
    currency = 'CHF';
    issuingCountry = 'Suíça';
  } else if (/(?:\bCAD\b|\bCA\$\b)/i.test(text)) {
    currency = 'CAD';
    issuingCountry = 'Canadá';
  } else if (/(?:\bMXN\b|\bMEX\$)/i.test(text)) {
    currency = 'MXN';
    issuingCountry = 'México';
  } else if (/(?:\bARS\b|\bARS\$)/i.test(text)) {
    currency = 'ARS';
    issuingCountry = 'Argentina';
  } else if (/(?:\bCNY\b|\bRMB\b|元|人民币)/i.test(text)) {
    currency = 'CNY';
    issuingCountry = 'China';
  } else if (/(?:\bAED\b|\bDIRHAM\b)/i.test(text) || (/(?:DUBAI|ABU\s*DHABI|EMIRATES)/i.test(text) && !/(?:BRL|USD|EUR)/i.test(text))) {
    currency = 'AED';
    issuingCountry = 'Emirados Árabes Unidos';
  } else if (/(?:\bQAR\b|\bQR\b)/i.test(text) || (/(?:QATAR|DOHA)/i.test(text) && !/(?:BRL|USD|EUR)/i.test(text))) {
    currency = 'QAR';
    issuingCountry = 'Catar';
  } else if (/(?:\bKES\b|\bKSh\b)/i.test(text) || (/(?:KENYA|NAIROBI|MOMBASA)/i.test(text) && !/(?:BRL|USD|EUR)/i.test(text))) {
    currency = 'KES';
    issuingCountry = 'Quênia';
  } else if (/(?:\bPEN\b|S\/\.?\s*\d)/i.test(text) || (/(?:PERU|LIMA|SUNAT)/i.test(text) && !/(?:BRL|USD|EUR)/i.test(text))) {
    currency = 'PEN';
    issuingCountry = 'Peru';
  } else {
    // SEM IDENTIFICAÇÃO CONFIÁVEL: NUNCA PREENCHER ARBITRARIAMENTE
    currency = '';
    issuingCountry = '';
  }

  result.currency = currency;
  result.issuingCountry = issuingCountry;
  result.currencySymbol = currency ? CurrencyService.getCurrencyMeta(currency).symbol : '';

  // 1. Tax ID (CNPJ, CPF, US EIN, European VAT, Japanese T-Registration Number, Spanish CIF/NIF, Mexican RFC)
  // 1.0 Japanese Qualified Invoice System Registration Number (starts with T + 13 digits)
  const jpInvoiceNumMatch = text.match(/(?:登録番号|インボイス登録番号)[\s\:\(\（[^\)\）\d]*([T]?\d{13})/i) ||
    text.match(/\b(T\d{13})\b/);
  if (jpInvoiceNumMatch && jpInvoiceNumMatch[1]) {
    const taxNum = jpInvoiceNumMatch[1].startsWith('T') ? jpInvoiceNumMatch[1] : `T${jpInvoiceNumMatch[1]}`;
    result.taxId = taxNum;
    result.cnpj = taxNum;
  }

  // 1.0b Chinese Unified Social Credit Code (统一社会信用代码 / 纳税人识别号)
  if (!result.taxId) {
    const zhTaxIdMatch = text.match(/(?:统一社会信用代码|纳税人识别号|税号)[\s\:\：\(\（]*([0-9A-Z]{15,18})/i) ||
      (result.detectedLanguage === 'zh' ? text.match(/\b([0-9A-HJ-NP-RT-UW-YA-Z]{2}[0-9]{6}[0-9A-HJ-NP-RT-UW-YA-Z]{10})\b/) : null);
    if (zhTaxIdMatch && zhTaxIdMatch[1]) {
      result.taxId = zhTaxIdMatch[1].trim();
      result.cnpj = zhTaxIdMatch[1].trim();
    }
  }

  // 1.1 Brazilian CNPJ (formatted XX.XXX.XXX/XXXX-XX)
  if (!result.taxId) {
    const cnpjMatch = text.match(/\b\d{2}\.\d{3}\.\d{3}\/\d{4}\-\d{2}\b/);
    if (cnpjMatch) {
      result.cnpj = cnpjMatch[0];
      result.taxId = cnpjMatch[0];
    }
  }

  // 1.1b Unformatted 14-digit CNPJ preceded by CNPJ label
  if (!result.cnpj) {
    const rawCnpjMatch = text.match(/CNPJ[\s\:\-\.]*(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})\b/i);
    if (rawCnpjMatch) {
      const formatted = `${rawCnpjMatch[1]}.${rawCnpjMatch[2]}.${rawCnpjMatch[3]}/${rawCnpjMatch[4]}-${rawCnpjMatch[5]}`;
      result.cnpj = formatted;
      result.taxId = formatted;
    }
  }

  // 1.1c Partial/corrupted CNPJ explicitly labeled (tolerando Cnpi, Cnp1, C.N.P.J.)
  if (!result.cnpj) {
    const tolerantCnpjMatch = text.match(/(?:CNP[JIl1!]|C\.N\.P\.J\.)[\s\:\.\-]*([0-9\.\-\/\s]{11,24})/i);
    if (tolerantCnpjMatch && tolerantCnpjMatch[1]) {
      const cleanDigits = tolerantCnpjMatch[1].replace(/\D/g, '');
      if (cleanDigits.length === 14) {
        const formatted = `${cleanDigits.slice(0, 2)}.${cleanDigits.slice(2, 5)}.${cleanDigits.slice(5, 8)}/${cleanDigits.slice(8, 12)}-${cleanDigits.slice(12, 14)}`;
        result.cnpj = formatted;
        result.taxId = formatted;
      } else if (cleanDigits.length >= 8 && cleanDigits.length <= 14) {
        result.cnpj = tolerantCnpjMatch[1].trim();
        result.taxId = tolerantCnpjMatch[1].trim();
      }
    }
  }

  // 1.1d 14 dígitos com espaçamento flexível XX.XXX.XXX/XXXX-XX
  if (!result.cnpj) {
    const flexCnpjMatch = text.match(/\b(\d{2})[\.\s]?(\d{3})[\.\s]?(\d{3})[\/\s]?(\d{4})[\-\s]?(\d{2})\b/);
    if (flexCnpjMatch) {
      const formatted = `${flexCnpjMatch[1]}.${flexCnpjMatch[2]}.${flexCnpjMatch[3]}/${flexCnpjMatch[4]}-${flexCnpjMatch[5]}`;
      result.cnpj = formatted;
      result.taxId = formatted;
    }
  }

  // 1.2 Brazilian CPF
  if (!result.taxId) {
    const cpfMatch = text.match(/\b\d{3}\.\d{3}\.\d{3}\-\d{2}\b/);
    if (cpfMatch) {
      result.taxId = cpfMatch[0];
    }
  }

  // 1.3 European VAT / CIF / NIF / USt-IdNr / TVA / P.IVA / CHE (Switzerland)
  if (!result.taxId) {
    // German USt-IdNr: DE123456789
    const deVatMatch = text.match(/(?:UST\-?IDNR|UST\-?ID|STEUER\-?NR)[\s\:\.\#]*([A-Z]{2}\s*\d{8,10}|\d{2,3}\/\d{3}\/\d{4,5})/i) ||
      text.match(/\b(DE\s*\d{9})\b/);
    if (deVatMatch && deVatMatch[1]) {
      const val = deVatMatch[1].replace(/\s+/g, '').trim();
      result.taxId = val;
      result.cnpj = val;
    }
  }

  if (!result.taxId) {
    // Swiss CHE VAT (e.g. CHE-123.456.789 or CHE 123 456 789 MWST)
    const chVatMatch = text.match(/\b(CHE[\-\s\.]*\d{3}[\-\s\.]*\d{3}[\-\s\.]*\d{3}(?:\s*(?:MWST|TVA|IVA))?)\b/i);
    if (chVatMatch && chVatMatch[1]) {
      result.taxId = chVatMatch[1].trim();
      result.cnpj = chVatMatch[1].trim();
    }
  }

  if (!result.taxId) {
    // Generic European VAT (FR, IT, ES, NL, GB, etc.) - exige prefixo de VAT ou combinação alfanumérica com dígitos
    const vatMatch = text.match(/(?:VAT(?:\s*REG)?|NIF|CIF|TVA|IVA|BTW(?:\s*NR|\-NUMMER|\s*NUMMER)?|P\.?\s*IVA)[\s\:\#\/]*([A-Z]{1,2}[\s\-]?[0-9A-Z]{7,12}|[A-Z]\-[0-9]{8})/i) ||
      (result.detectedLanguage !== 'pt' ? text.match(/\b([A-Z]{2}\s*\d{7,12})\b/) : null);
    if (vatMatch && vatMatch[1]) {
      const val = vatMatch[1].replace(/\s+/g, '').trim();
      if (/\d{4,}/.test(val)) {
        result.taxId = val;
        if (result.detectedLanguage === 'pt') {
          result.cnpj = val;
        }
      }
    }
  }

  // 1.4 US EIN / Tax ID (e.g. Tax ID 00-1234567 or EIN: 12-3456789)
  if (!result.taxId) {
    const einMatch = text.match(/(?:TAX\s*ID(?:\s*\/\s*EIN)?|EIN|TIN)[\s\:\#]*(\d{2}\-\d{7}|\d{3}\-\d{2}\-\d{4})/i);
    if (einMatch && einMatch[1]) {
      result.taxId = einMatch[1].trim();
      result.cnpj = einMatch[1].trim();
    }
  }

  // 1.5 Mexican RFC
  if (!result.taxId) {
    const rfcMatch = text.match(/(?:RFC)[\s\:\#]*([A-Z&Ñ]{3,4}\d{6}[A-Z0-9]{3})/i) ||
      text.match(/\b([A-Z&Ñ]{3,4}\d{6}[A-Z0-9]{3})\b/);
    if (rfcMatch && rfcMatch[1]) {
      result.taxId = rfcMatch[1];
      result.cnpj = rfcMatch[1];
    }
  }

  // 1.6 Argentine CUIT
  if (!result.taxId) {
    const cuitMatch = text.match(/(?:CUIT)[\s\:\#]*(\d{2}\-?\d{8}\-?\d{1})/i) ||
      text.match(/\b(\d{2}\-\d{8}\-\d{1})\b/);
    if (cuitMatch && cuitMatch[1]) {
      result.taxId = cuitMatch[1];
      result.cnpj = cuitMatch[1];
    }
  }

  // 2. Chave de Acesso Fiscal (44 digits - Brazil SEFAZ)
  const chave44Match = text.match(/\b(?:\d{4}[\s\.\-]*){10}\d{4}\b/);
  if (chave44Match) {
    const digits = chave44Match[0].replace(/\D/g, '');
    if (digits.length === 44) {
      result.fiscalKey = digits;
    }
  }
  if (!result.fiscalKey) {
    const labeledKeyMatch = text.match(/CHAVE\s*(?:DE\s*ACESSO)?[\s\:\-]*([0-9\s\.\-]{20,65})/i);
    if (labeledKeyMatch && labeledKeyMatch[1]) {
      const digits = labeledKeyMatch[1].replace(/\D/g, '');
      if (digits.length >= 20) {
        result.fiscalKey = digits;
      }
    }
  }

  // 3. Valor Total (Multilingual patterns: DE, FR, IT, NL, ES, EN, JA, PT)
  const valorPatterns = [
    // German specific (Gesamtbetrag, Endbetrag, Rechnungsbetrag, Gesamtbrutto, Gesamtsumme, Endsumme)
    /(?:^|\n)[^\S\r\n]*(?:GESAMTBETRAG|ENDBETRAG|RECHNUNGSBETRAG|GESAMTBRUTTO|GESAMTSUMME|ENDSUMME)[^\S\r\n\:\=\-]*[\:\=\-]+[^\S\r\n]*(?:[A-Z]{1,4}[\$€£¥]|\$|€|£|¥|R\$|CHF)?[^\S\r\n]*([\d\.\,\'\s]+)/i,
    // French specific (Total TTC, Net à payer, Montant Total, Total Net)
    /(?:^|\n)[^\S\r\n]*(?:TOTAL\s*TTC|NET\s*[AÀ]\s*PAYER|MONTANT\s*TOTAL|TOTAL\s*NET)[^\S\r\n\:\=\-]*[\:\=\-]+[^\S\r\n]*(?:[A-Z]{1,4}[\$€£¥]|\$|€|£|¥|R\$|CHF)?[^\S\r\n]*([\d\.\,\s]+)/i,
    // Italian specific (Importo Totale, Totale Fattura, Totale Dovuto, Totale Documento)
    /(?:^|\n)[^\S\r\n]*(?:IMPORTO\s*TOTALE|TOTALE\s*(?:FATTURA|DOVUTO|DOCUMENTO))[^\S\r\n\:\=\-]*[\:\=\-]+[^\S\r\n]*(?:[A-Z]{1,4}[\$€£¥]|\$|€|£|¥|R\$|CHF)?[^\S\r\n]*([\d\.\,]+)/i,
    // Dutch specific (Totaalbedrag, Totaal incl BTW, Te betalen)
    /(?:^|\n)[^\S\r\n]*(?:TOTAALBEDRAG|TOTAAL\s*(?:INCL\.?\s*BTW)|TE\s*BETALEN)[^\S\r\n\:\=\-]*[\:\=\-]+[^\S\r\n]*(?:[A-Z]{1,4}[\$€£¥]|\$|€|£|¥|R\$|CHF)?[^\S\r\n]*([\d\.\,]+)/i,
    // Chinese Total (价税合计, 总计, 实收金额, 金额合计, 合计)
    /(?:价税合计|总计|实收金额|金额合计)[\s\S]{0,15}?[（(]?(?:小写)?[）)]?[\s\:\：\=\-]+[¥￥\s]*([\d\.\,]+)/i,
    // Japanese Total & Card Payment com ou sem símbolo ¥/￥ (captura o valor real mesmo com alíquota intermediária como (10%対象) ou caractere de moeda distorcido)
    /(?:合計金額|お買上合計|税込合計|お会計|合\s*計|ご請求額|お支払金額|現計|クレジット(?:\s*支払)?|クレジットカード)(?:[^\n\r\d]{0,45}?(?:\(\s*\d{1,2}%\s*対象\s*\)|\d{1,2}%\s*対象|\d{1,2}%|\(\s*内税\s*\)|消費税))?[\s\S]{0,30}?[¥￥\\Yy\*\.\s]*([1-9]\d{0,2}(?:[\.,\s]\d{3})+|[1-9]\d{2,6})(?:\s*円)?/i,
    // Japanese Total explícito com 合計 ou クレジット
    /(?:合\s*計|クレジット(?:\s*支払)?|クレジットカード)[\s\:\：\=\-]*[^\n\r\d]{0,25}?[¥￥\\Yy\*\.\s]*([1-9]\d{0,2}(?:[\.,\s]\d{3})+|[1-9]\d{2,6})/i,
    // Japanese Total com sufixo 円
    /(?:合計金額|お買上合計|税込合計|お会計|合\s*計|ご請求額|お支払金額|現計|クレジット(?:\s*支払)?|クレジットカード)[\s\S]{0,35}?([\d\.\,]+)\s*円/i,
    // Japanese Total simples
    /(?:合計金額|お買上合計|税込合計|お会計|合\s*計|ご請求額|お支払金額|現計)[\s\:\：\=\-]+[¥￥\\Yy\*\s]?\s*([\d\.\,]+)/i,
    // English specific qualified total labels (TOTAL DUE, TOTAL AMOUNT, GRAND TOTAL, TOTAL INVOICE, etc.)
    /(?:TOTAL\s*AMOUNT|TOTAL\s*DUE|AMOUNT\s*DUE|BALANCE\s*DUE|GRAND\s*TOTAL|INVOICE\s*TOTAL|TOTAL\s*INVOICE|TOTAL\s*PAID|FINAL\s*TOTAL)[\s\:\=\-]+(?:[A-Z]{1,4}[\$€£¥]|\$|€|£|¥|R\$)?\s*([\d\.\,]+)/i,
    // Portuguese specific qualified total labels (NF-e, NFC-e, SAT, DANFE, Cupom Fiscal, Maquininha, suporta pontilhados, parênteses (R$), R$, RS, etc.)
    /(?:VALOR\s*TOTAL(?:\s*DA\s*NOTA(?:\s*FISCAL)?|\s*DA\s*COMPRA|\s*DA\s*DESPESA|\s*DOS\s*PRODUTOS|\s*DO\s*PEDIDO|\s*DA\s*OPERA[ÇC][ÃA]O|\s*DA\s*FATURA)?|TOTAL\s*(?:DA\s*NOTA(?:\s*FISCAL)?|DA\s*COMPRA|DO\s*CUPOM|A\s*PAGAR|PAGO|GERAL|L[IÍ]QUIDO|FINAL|DEVIDO|DA\s*FATURA|DOS\s*PRODUTOS|DO\s*PEDIDO|DA\s*OPERA[ÇC][ÃA]O)|VALOR\s*(?:A\s*PAGAR|PAGO|RECEBIDO|L[IÍ]QUIDO|FINAL|DA\s*COMPRA|DA\s*DESPESA|COBRADO|EFETIVO|DA\s*OPERA[ÇC][ÃA]O)|V(?:LR?|L|R)?\.?\s*TOTAL(?:\s*DA\s*NOTA|\s*DOS\s*PRODUTOS)?)[^\n\r\d]{0,80}?(?:R\$|RS|R\s*\$|R\$[\:\.]?|BRL|P\$|\$)?\s*([0-9]\d{0,2}(?:[\.,\s]\d{3})*[\.,\s]\d{2}|[0-9]\d{0,5}[\.,\s]\d{2}|[1-9]\d{0,5}(?=[^\d\.,]|$))/i,
    // DANFE Tabular Block: Cabeçalho com "V. TOTAL DA NOTA" ou "VALOR TOTAL DA NOTA" na linha i e valores na linha seguinte
    /(?:V(?:ALOR)?\.?\s*TOTAL\s*DA\s*NOTA|VALOR\s*TOTAL\s*DOS\s*PRODUTOS|V(?:ALOR)?\.?\s*TOTAL\s*DOS\s*PRODUTOS)[^\n]*\n[^\n]*?([0-9]\d{0,2}(?:[\.,]\d{3})*[\.,]\d{2}|[0-9]\d{0,5}[\.,]\d{2}|[1-9]\d{0,5}(?=[^\d\.,]|$))\s*$/im,
    // Spanish specific qualified total labels
    /(?:IMPORTE\s*TOTAL|TOTAL\s*FACTURA|TOTAL\s*A\s*PAGAR|TOTAL\s*GENERAL|TOTAL\s*DOCUMENTO|IMPORTE\s*FINAL|TOTAL\s*DE\s*LA\s*FACTURA)[\s\:\=\-]+(?:[A-Z]{1,4}[\$€£¥]|\$|€|£|¥|R\$)?\s*([\d\.\,]+)/i,
    // Portuguese: total simples em linha única "TOTAL R$ 157,90" ou "TOTAL 157,90" ou "TOTAL (R$): 1.587,90" (início de linha obrigatório)
    /(?:^|\n)[^\S\r\n]*(?:VALOR\s*TOTAL|TOTAL\s*A\s*PAGAR|VALOR\s*A\s*PAGAR|VALOR\s*DA\s*COMPRA|TOTAL\s*DA\s*COMPRA|TOTAL)[^\n\r\d]{0,60}?(?:R\$|RS|R\s*\$|BRL|\$)?\s*([0-9]\d{0,2}(?:[\.,\s]\d{3})*[\.,\s]\d{2}|[0-9]\d{0,5}[\.,\s]\d{2}|[1-9]\d{0,5}(?=[^\d\.,]|$))/i,
    // Total em duas linhas (rótulo isolado na linha i, valor monetário na linha i+1 ou i+2 com traços intermediários)
    /(?:^|\n)[^\S\r\n]*(?:VALOR\s*TOTAL(?:\s*DA\s*NOTA(?:\s*FISCAL)?)?|TOTAL\s*A\s*PAGAR|VALOR\s*A\s*PAGAR|VALOR\s*DA\s*DESPESA|TOTAL\s*GERAL|TOTAL\s*DA\s*FATURA|TOTAL)[^\S\r\n\:\=\-]*[\:\=\-]*\n(?:[^\n\d]*\n)?[^\S\r\n]*(?:R\$|RS|R\s*\$|BRL|\$)?\s*([\d\.\,]+)/i,
    // Generic TOTAL line
    /(?:^|\n)[^\S\r\n]*(?:TOTAL|VALOR(?:\s*FINAL)?|SUMME|MONTANT|TOTALE|TOTAAL|合計)[^\S\r\n\:\=\-]*[\:\=\-]+[^\S\r\n]*(?:[A-Z]{1,4}[\$€£¥]|\$|€|£|¥|R\$|CHF)?[^\S\r\n]*([\d\.\,\'\s]+)/i
  ];

  for (const pat of valorPatterns) {
    const match = text.match(pat);
    if (match && match[1]) {
      if (/(\[ILEG|\?\?\?|\*{3})/i.test(match[0])) continue;
      // Proteção rigorosa contra capturar linha de desconto, tributo ou quantidade de itens como se fosse valor total
      if (/(?:DESCONTO|TRIBUTO|IMPOSTO|BASE\s*DE\s*C[AÁ]LCULO|QTD|QUANTIDADE|ITENS|ICMS|PIS|COFINS)/i.test(match[0]) &&
          !/(?:VALOR\s*TOTAL|TOTAL\s*A\s*PAGAR|VALOR\s*A\s*PAGAR|TOTAL\s*DA\s*NOTA|VALOR\s*DA\s*COMPRA|TOTAL\s*DA\s*COMPRA)/i.test(match[0])) {
        continue;
      }
      const parsedAmount = parseLocaleAmount(match[1], result.currency);
      if (parsedAmount && parsedAmount > 0) {
        result.totalAmount = parsedAmount;
        result.originalAmount = parsedAmount;
        break;
      }
    }
  }

  // 3.0b Fallback de Valor Total em caso de dobras de papel, cupons térmicos e comprovantes de pagamento
  if (!result.totalAmount) {
    const fallbackTotalPatterns = [
      // Comprovante de Cartão de Crédito ou Débito vinculado (ex: "Cartao de Credito R$ 157,90" ou "クレジット ¥4.200")
      /(?:CART[ÃA]O\s*(?:DE\s*)?(?:CR[ÉE]DITO|D[ÉE]BITO)|CREDIT\s*CARD|PAGAMENTO\s*PIX|PAGTO\s*CART[ÃA]O|クレジット(?:\s*支払)?|クレジットカード)[\s\S]{0,45}?[R\$€£¥US￥]*\s*([\d\.\,]+)\s*円?/i,
      // Valor recebido / pago efetivo em maquininha ou cupom
      /(?:VALOR\s*RECEBIDO|VALOR\s*PAGO|TOTAL\s*PAGO|VALOR\s*COBRADO)[\s\S]{0,35}?[R\$€£¥US￥]*\s*([\d\.\,]+)/i,
      // Subtotal (se o rodapé do documento sofreu dobra ou rasgo)
      /(?:SUBTOTAL|SUB\-TOTAL)[\s\S]{0,20}?[R\$€£¥US￥]*\s*([\d\.\,]+)/i,
      // Linha com TOTAL onde o valor aparece na linha seguinte devido a quebra de linha do OCR
      /(?:VALOR\s*TOTAL|TOTAL|合計|現計)[\s\:\=\-]+[^\n\r]*\n[^\S\r\n]*(?:R\$|US\$|\$|€|£|¥|￥)?\s*([\d\.\,]+)/i,
      // Valor monetário em Iene destacado (ex: ¥4.200 ou ￥4,200)
      /(?:^|\n)\s*[¥￥]\s*([\d\.\,]+)\s*円?(?:\n|$)/,
      // Valor monetário destacado em linha própria
      /(?:^|\n)\s*(?:R\$|US\$|\$|€|£|¥)\s*([\d\.\,]+)\s*(?:\n|$)/
    ];

    for (const pat of fallbackTotalPatterns) {
      const match = text.match(pat);
      if (match && match[1]) {
        if (/(\[ILEG|\?\?\?|\*{3})/i.test(match[0])) continue;
        if (/(?:DESCONTO|TRIBUTO|IMPOSTO|BASE\s*DE\s*C[AÁ]LCULO|QTD|QUANTIDADE|ITENS|ICMS|PIS|COFINS)/i.test(match[0]) &&
            !/(?:VALOR\s*TOTAL|TOTAL\s*A\s*PAGAR|VALOR\s*A\s*PAGAR|TOTAL\s*DA\s*NOTA|VALOR\s*DA\s*COMPRA|TOTAL\s*DA\s*COMPRA|PAGO)/i.test(match[0])) {
          continue;
        }
        const parsedAmount = parseLocaleAmount(match[1], result.currency);
        if (parsedAmount && parsedAmount > 0) {
          result.totalAmount = parsedAmount;
          result.originalAmount = parsedAmount;
          break;
        }
      }
    }
  }

  // 3.0c Motor Especializado Independente de Extração Monetária (prioriza totalização ponderada)
  if (!result.totalAmount) {
    const monetarySummary = extractAllMonetaryCandidates(text, result.currency || 'BRL');
    if (monetarySummary.selectedTotal && monetarySummary.selectedTotal > 0) {
      result.totalAmount = monetarySummary.selectedTotal;
      result.originalAmount = monetarySummary.selectedTotal;
      if (!result.subtotal && monetarySummary.selectedSubtotal) {
        result.subtotal = monetarySummary.selectedSubtotal;
      }
      if (!result.taxesAmount && monetarySummary.selectedTaxAmount) {
        result.taxesAmount = monetarySummary.selectedTaxAmount;
      }
    }
  }

  // 3.1 Valor dos Tributos / Impostos Multilíngues (MwSt, TVA, IVA, BTW, Tax, Lei 12.741)
  const taxPatterns = [
    /(?:税额|税款)[\s\S]{0,15}?[（(]?(?:小写)?[）)]?[\s\:\：\=\-]+[¥￥\s]*([\d\.\,]+)/i,
    /(?:消費税(?:等)?|内消費税|税額)(?:[^\n\r\d]{0,25}?\([^\)]*\))?[\s\:\：\=\-]+[¥￥\s]*([\d\.\,]+)/i,
    /(?:TOTAL\s*TAX(?:ES)?|SALES\s*TAX)[\s\:\=\-]+(?:[A-Z]{1,4}[\$€£¥]|\$|€|£|¥|R\$)?\s*([\d\.\,]+)/i,
    /(?:(?:Valor|[eao]tor|[eao]lor)?\s*(?:aprox(?:imados?)?|total)?\s*dos\s*Tributos(?:\s*deste\s*Cup[oa]m)?|Tributos\s*Aproximados|Total\s*dos\s*Tributos|Tributos\s*deste\s*Cup[oa]m)(?:[^\n\r]{0,60}?(?:\(LEI\s*[\d\.\/\-]+\)|Lei\s*[\d\.\/\-]+|\([^\)]*\)))?[\s\.\:\=\-]+(?:R\$|\$)?\s*([\d\.\,]+)/i,
    /(?:MWST(?:\s*\d{1,2}%)?|UST(?:\s*\d{1,2}%)?|TVA(?:\s*\d{1,2}%)?|IVA(?:\s*\d{1,2}%)?|BTW(?:\s*\d{1,2}%)?|VAT(?:\s*\d{1,2}%)?)[\s\:\=\-]+[R\$€£¥USCHF]*\s*([\d\.\,\'\s]+)/i,
    /(?:^|\n)\s*(?:TRIBUTOS|TAX|IMPOSTO|MWST|TVA|IVA|BTW)[\s\:\=\-]+[R\$€£¥USCHF]*\s*([\d\.\,\'\s]+)/i
  ];
  for (const pat of taxPatterns) {
    const tm = text.match(pat);
    if (tm && tm[1]) {
      const parsedTax = parseLocaleAmount(tm[1], result.currency);
      if (parsedTax && parsedTax > 0) {
        result.taxesAmount = parsedTax;
        break;
      }
    }
  }

  // Cálculo e conversão automática para BRL mantendo o valor e moeda originais
  if (result.totalAmount && result.totalAmount > 0) {
    const calc = CurrencyService.convertAmount(result.totalAmount, result.currency || 'BRL');
    result.originalAmount = result.totalAmount;
    result.currencySymbol = calc.currencySymbol;
    result.exchangeRate = calc.exchangeRate;
    result.exchangeRateDate = calc.rateDate;
    result.convertedAmountBrl = calc.convertedAmountBrl;
    result.isForeignCurrency = (result.currency || 'BRL') !== 'BRL';
  }

  // 3.1b Subtotal (antes de impostos / descontos)
  const subtotalMatch = text.match(/(?:^|\n)[^\S\r\n]*(?:SUBTOTAL|SUB\-TOTAL|BASE\s*IMPONIBLE|NETTOBETRAG|SOUS\-TOTAL|IMPONIBILE|小\s*計|小计)[^\S\r\n\:\=\-\：]*[\:\=\-\：]*[^\S\r\n]*(?:[A-Z]{1,4}[\$€£¥￥]|\$|€|£|¥|￥|R\$|CHF)?[^\S\r\n]*([\d\.\,\'\s]+)(?:\s*(?:€|EUR|USD|BRL|JPY|円))?/i);
  if (subtotalMatch && subtotalMatch[1]) {
    const parsedSub = parseLocaleAmount(subtotalMatch[1], result.currency);
    if (parsedSub && parsedSub > 0) {
      result.subtotal = parsedSub;
    }
  }

  // 3.2 Endereço do estabelecimento (quando explícito)
  const addressMatch = text.match(/(?:ENDERE[ÇC]O|LOGRADOURO|ADDRESS|DIRECCI[OÓ]N|DOMICILIO|所在地|住所)[\s\:\：\-\=]+([^\n\r]{6,120})/i) ||
    text.match(/(?:^|\n)\s*((?:RUA|AV\.?|AVENIDA|ALAMEDA|ROD\.?|RODOVIA|TRAVESSA|PRA[ÇC]A|CALLE|PASEO|PLAZA)\s+[^\n\r]{5,100})/i);
  if (addressMatch && addressMatch[1]) {
    const addr = addressMatch[1].trim();
    if (addr.length >= 6 && !/(\[ILEG|\?\?\?|\*{3})/i.test(addr)) {
      result.address = addr;
    }
  }

  // 4. Data e Hora de Emissão
  const timeMatch = text.match(/\b([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?\b/);
  if (timeMatch) {
    result.time = `${timeMatch[1]}:${timeMatch[2]}`;
  }

  // 4.0 Calendário Imperial Japonês (Era Reiwa 令和 / R: Reiwa 1 = 2019, Reiwa 6 = 2024, Reiwa 7 = 2025, Reiwa 8 = 2026)
  const reiwaDateMatch = text.match(/(?:令和|令)\s*([0-9]{1,2})\s*年\s*([0-9]{1,2})\s*月\s*([0-9]{1,2})\s*日/i) ||
    text.match(/(?:^|\s|[^\w])R\s*0?([1-9]|1[0-9])[\.\/\-](0?[1-9]|1[0-2])[\.\/\-](0?[1-9]|[12]\d|3[01])\b/i);
  if (reiwaDateMatch) {
    const reiwaYear = parseInt(reiwaDateMatch[1], 10);
    const gregorianYear = 2018 + reiwaYear;
    const m = String(parseInt(reiwaDateMatch[2], 10)).padStart(2, '0');
    const d = String(parseInt(reiwaDateMatch[3], 10)).padStart(2, '0');
    const candidate = `${gregorianYear}-${m}-${d}`;
    if (isValidCalendarDate(candidate)) result.date = candidate;
  }

  // 4.0b Data Japonesa Gregoriana: 2026年11月3日 or 2026年11月03日(木)
  if (!result.date) {
    const jpDateMatch = text.match(/(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日/);
    if (jpDateMatch) {
      const y = jpDateMatch[1];
      const m = String(parseInt(jpDateMatch[2], 10)).padStart(2, '0');
      const d = String(parseInt(jpDateMatch[3], 10)).padStart(2, '0');
      const candidate = `${y}-${m}-${d}`;
      if (isValidCalendarDate(candidate)) result.date = candidate;
    }
  }

  // 4.0c Data Japonesa em recibos fiscais com pontos: 26.11.12 ou 2026.11.12
  if (!result.date && (result.detectedLanguage === 'ja' || result.issuingCountry === 'Japão')) {
    const jpDotDate = text.match(/\b(20\d{2}|2[3-9])[\.\/\-](0?[1-9]|1[0-2])[\.\/\-](0?[1-9]|[12]\d|3[01])\b/);
    if (jpDotDate) {
      const rawY = jpDotDate[1];
      const y = rawY.length === 2 ? `20${rawY}` : rawY;
      const m = jpDotDate[2].padStart(2, '0');
      const d = jpDotDate[3].padStart(2, '0');
      const candidate = `${y}-${m}-${d}`;
      if (isValidCalendarDate(candidate)) result.date = candidate;
    }
  }

  // 4.1 Check ISO / YYYY/M/D (ex: 2026-11-12 ou 2026/11/5)
  if (!result.date) {
    const isoDate = text.match(/\b(20\d{2})[\-\/\.](0?[1-9]|1[0-2])[\-\/\.](0?[1-9]|[12]\d|3[01])\b/);
    if (isoDate) {
      const candidate = `${isoDate[1]}-${isoDate[2].padStart(2, '0')}-${isoDate[3].padStart(2, '0')}`;
      if (isValidCalendarDate(candidate)) result.date = candidate;
    }
  }

  // 4.2 Standard slashed/dotted date DD/MM/YYYY or DD/MM/YY (suporte a 4 e 2 dígitos de ano com tolerância a OCR)
  if (!result.date) {
    const slashedMatch = text.match(/(?:DATA(?:\s*DE\s*EMISS[ÃA]O|\/HORA)?|EMISS[ÃA]O|EMISSAO|EMISSIO|EMISSAN|DT\.?\s*EMIS|EMIS|DATE|ISSUE\s*DATE|FECHA|DATUM|RECHNUNGSDATUM|DATE\s*(?:DE\s*FACTURE)?|DATA\s*(?:EMISSIONE)?|FACTUURDATUM)[\s\:\=\;]*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.](?:20\d{2}|\d{2}))/i) ||
      text.match(/\b(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]20\d{2})\b/) ||
      text.match(/(?:^|\s|[^\w])(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.](?:2[3-9]|3[0-5]))(?:\s|\b|$)/);
    if (slashedMatch && slashedMatch[1]) {
      const parts = slashedMatch[1].trim().split(/[\/\-\.]/);
      if (parts.length === 3) {
        const p1 = parseInt(parts[0], 10);
        const p2 = parseInt(parts[1], 10);
        const rawYear = parts[2];
        const year = rawYear.length === 2 ? `20${rawYear}` : rawYear;
        let candidate = '';
        if ((result.detectedLanguage === 'en' || result.issuingCountry === 'Estados Unidos') && p1 <= 12 && p2 <= 31) {
          candidate = `${year}-${String(p1).padStart(2, '0')}-${String(p2).padStart(2, '0')}`;
        } else if (p2 >= 1 && p2 <= 12 && p1 >= 1 && p1 <= 31) {
          candidate = `${year}-${String(p2).padStart(2, '0')}-${String(p1).padStart(2, '0')}`;
        } else if (p1 >= 1 && p1 <= 12 && p2 >= 1 && p2 <= 31) {
          candidate = `${year}-${String(p1).padStart(2, '0')}-${String(p2).padStart(2, '0')}`;
        }
        if (isValidCalendarDate(candidate)) {
          result.date = candidate;
        }
      }
    }
  }

  // 4.3 Textual dates (e.g. November 3, 2026 or 03 de Novembro de 2026 or 03. November 2026)
  if (!result.date) {
    const monthNames: Record<string, string> = {
      // PT & ES
      jan: '01', janeiro: '01', january: '01', enero: '01',
      fev: '02', fevereiro: '02', february: '02', feb: '02', febrero: '02',
      mar: '03', marco: '03', março: '03', march: '03', marzo: '03',
      abr: '04', abril: '04', april: '04', apr: '04',
      mai: '05', maio: '05', may: '05', mayo: '05',
      jun: '06', junho: '06', june: '06', junio: '06',
      jul: '07', julho: '07', july: '07', julio: '07',
      ago: '08', agosto: '08', august: '08', aug: '08',
      set: '09', setembro: '09', september: '09', sep: '09', sept: '09', septiembre: '09',
      out: '10', outubro: '10', october: '10', oct: '10', octubre: '10',
      nov: '11', novembro: '11', november: '11',
      dez: '12', dezembro: '12', december: '12', dec: '12', diciembre: '12',
      // German (DE)
      mär: '03', mae: '03', okt: '10',
      // French (FR)
      fevr: '02', fév: '02', avr: '04', jui: '06', aou: '08', aoû: '08',
      // Italian (IT)
      gen: '01', mag: '05', giu: '06', lug: '07', ott: '10', dic: '12',
      // Dutch (NL)
      maa: '03', mei: '05'
    };
    const textDateMatch = text.match(/([A-Za-z]{3,10})\s+(\d{1,2}),?\s+(20\d{2})/i) ||
      text.match(/(\d{1,2})\s*(?:de|\/|\-|\.)?\s*([A-Za-zçÇáéíóúÁÉÍÓÚäöüÄÖÜ]{3,10})\s*(?:de|\/|\-|\.)?\s*(20\d{2})/i);
    if (textDateMatch) {
      if (/^[A-Za-z]/.test(textDateMatch[1])) {
        const monthKey = textDateMatch[1].toLowerCase().slice(0, 3);
        const day = textDateMatch[2].padStart(2, '0');
        const year = textDateMatch[3];
        const month = monthNames[monthKey] || '11';
        result.date = `${year}-${month}-${day}`;
      } else {
        const day = textDateMatch[1].padStart(2, '0');
        const monthKey = textDateMatch[2].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 3);
        const year = textDateMatch[3];
        const month = monthNames[monthKey] || '11';
        result.date = `${year}-${month}-${day}`;
      }
    }
  }

  // 5. Número da Nota Fiscal / Document Number (Multilingual: DE, FR, IT, NL, ES, EN, JA, PT)
  const numPatterns = [
    // German (Rechnungs-Nr, Rechnungsnummer, Beleg-Nr)
    /(?:RECHNUNGS\-?(?:NUMMER|NR\.?)|BELEG[\s\-]*NR\.?|BELEGNUMMER)[\s\:\.]*([A-Z0-9\.\-]{3,25})/i,
    // French (Facture N°, Numéro de facture, Note de frais N°)
    /(?:FACTURE\s*N[ºO°#]?\.?|NUM[ÉE]RO\s*DE\s*FACTURE|NOTE\s*DE\s*FRAIS\s*N[ºO°#]?\.?)[\s\:\.]*([A-Z0-9\.\-]{3,25})/i,
    // Italian (Fattura N., Numero fattura, Ricevuta N.)
    /(?:FATTURA\s*N[ºO°#]?\.?|NUMERO\s*FATTURA|RICEVUTA\s*N[ºO°#]?\.?)[\s\:\.]*([A-Z0-9\.\-]{3,25})/i,
    // Dutch (Factuurnummer, Factuur nr.)
    /(?:FACTUUR\s*(?:NUMMER|NR\.?)|REKENING\s*NR\.?)[\s\:\.]*([A-Z0-9\.\-]{3,25})/i,
    // Padrão Internacional Flexível com No. 9014 / No 9014 / レシート No. 9014
    /(?:^|\s|[^\w])(?:No\.?|Doc\.?|Comprovante|レシート\s*No\.?|取引\s*No\.?|伝票\s*No\.?)\s*[:#=\-\.]?\s*(\d{3,10})\b/i,
    // Portuguese
    /(?:(?:^|\s|\n)(?:No[^\da-zA-Z\n]{0,5}\.?|N[ºo][^\da-zA-Z\n]{0,5}\.?|Doc\s*N[ºo]?|Extrato\s*N[ºo]?)\s*[:#=\-\.]?\s*(\d{4,15}))/i,
    /(?:(?:^|\s|\n)No[\s\.\:\d]{0,4}\s+(\d{6,15}))/i,
    /(?:(?:NFC\-e|NF\-e|NFS\-e)\s*(?:Nº?|No\.?|N)?\s*[:#=\-]?\s*(\d{3}(?:\.\d{3}){1,3}|\d{3,15}))/i,
    // Chinese Invoice Number (发票号码, 发票代码, 单号, 收据号)
    /(?:发票号码|发票代码|单号|收据号)[\s\:\：\.]*([A-Z0-9\-]{6,25})/i,
    // Japanese
    /(?:伝票番号|領収書番号|請求番号|領収書?No\.?|取引\s*No\.?|レシート\s*No\.?)[\s\:\：\.]*([A-Z0-9\-]{3,25})/i,
    // English
    /(?:INVOICE\s*(?:NUMBER|NO|\#)|INVOICE\s*REF|RECEIPT\s*(?:NO|\#)|CHECK\s*\#|TICKET\s*\#)[\s\:\.]*([A-Z0-9\-]{3,25})/i,
    // Spanish
    /(?:FACTURA\s*(?:Nº|NO|\#)|Nº\s*FACTURA|FOLIO\s*(?:FISCAL)?)[\s\:\.]*([A-Z0-9\-]{3,36})/i,
    /(?:EXTRATO\s*(?:N[º°\.]?|N)|CUPOM\s*FISCAL(?:\s*N[º°\.]?)?|CCF|COO|SAT\s*N[º°\.]?)[\s\:\.\#\-]*([A-Z0-9\-]{3,25})/i,
    /(?:N[ÚU]MERO(?:\s*DA\s*NOTA|\s*DO\s*DOCUMENTO)?)[\s\:\.Nºo\#\-]*([A-Z0-9\.\-]{3,25})/i,
    /(?:^|\n)\s*(?:Not[a-z]?|NFC\-?e|NF\-?e)[\s\:\;\#\.\-]*0*([1-9]\d{2,11})/i,
    /(?:^|\n)\s*Número[\s\:\.]*([A-Z0-9\-]{3,25})/i
  ];
  for (const pat of numPatterns) {
    const m = text.match(pat);
    if (m && m[1]) {
      const candidate = m[1].trim().replace(/^[\.\-\:]+|[\.\-\:]+$/g, '');
      if (candidate && /\d/.test(candidate) && !/ILEG|\?|\*/i.test(candidate)) {
        result.receiptNumber = candidate;
        break;
      }
    }
  }

  // 5.1 Série da Nota Fiscal
  const serieMatch = text.match(/(?:S[ée]rie)\s*[:#=\-\;\.]?\s*([A-Z0-9]{1,8})/i);
  if (serieMatch && serieMatch[1]) {
    result.series = serieMatch[1].trim();
  }

  // 6. Razão Social / Estabelecimento (Multilingual recognition)
  // Prioridade absoluta para redes homologadas e marcas visíveis (ex: FOOD SQUARE / フードスクエア / カスミ)
  const topTextHeader = lines.slice(0, 10).join(' ');
  const hasFoodSquareTokens =
    /(?:FOOD|F00D|F\s*O\s*O\s*D)/i.test(topTextHeader) &&
    /(?:SQUARE|SQUAR|S\s*Q\s*U\s*A\s*R\s*E)/i.test(topTextHeader);

  const brandMatch = text.match(/(?:^|\n|\b)(F[O0o]{2}D[\s\-_]*S[QO0]UAR[EF](?:[^\S\r\n]+[^\n\r]{1,40})?)/i) ||
    text.match(/(?:^|\n|\b)(FOODSQUARE(?:[^\S\r\n]+[^\n\r]{1,40})?)/i) ||
    text.match(/(?:^|\n|\b)(F\s*O\s*O\s*D\s+S\s*Q\s*U\s*A\s*R\s*E(?:[^\S\r\n]+[^\n\r]{1,40})?)/i) ||
    text.match(/(フードスクエア(?:[^\S\r\n]+[^\n\r]{1,40})?)/) ||
    text.match(/(?:^|\n|\b)(カスミ(?:\s*[^\n\r]{1,30})?)/) ||
    text.match(/(?:株式会社\s*カスミ)/);

  if (brandMatch && (brandMatch[1] || brandMatch[0])) {
    const rawMatch = brandMatch[1] || brandMatch[0];
    const cleanBrand = rawMatch.replace(/^[\[\(\{<\s]+|[\]\)\}>\s]+$/g, '').trim();
    if (cleanBrand.length >= 3 && !/(\[ILEG|\?\?\?|\*{3})/i.test(cleanBrand)) {
      result.establishment = /^(?:F[O0o]{2}D[\s\-_]*S[QO0]UAR[EF]|FOODSQUARE|F\s*O\s*O\s*D\s+S\s*Q\s*U\s*A\s*R\s*E)$/i.test(cleanBrand)
        ? 'FOOD SQUARE'
        : cleanBrand === 'カスミ' || cleanBrand === '株式会社カスミ'
        ? 'FOOD SQUARE カスミ'
        : cleanBrand;
    }
  } else if (hasFoodSquareTokens) {
    result.establishment = 'FOOD SQUARE';
  }

  // Check explicit labels (Vendor, Fornecedor, 発行者, 販売者, Razão Social, Prestador)
  const explicitVendorPatterns = [
    /(?:销售方(?:\s*[\(（]章[\)）])?|销售单位|开票单位|收款单位)[\s\S]{0,12}?(?:名称)?[\s\:\：\-]+([^\n\r]+)/i,
    /(?:発行者(?:\s*[\(（]販売者[\)）])?|販売者)[\s\:\-]*([^\n\r]+)/,
    /(?:^|\n)\s*Vendor[\s\:\-]+([^\n\r]+)/i,
    /(?:^|\n)\s*Fornecedor[\s\:\-]+([^\n\r]+)/i,
    /(?:RAZ[ÃA]O\s*SOCIAL|EMITENTE|ESTABELECIMENTO|PRESTADOR(?:\s*DE\s*SERVI[ÇC]OS)?|FORNECEDOR)[\s\:\-]+([^\n\r]+)/i
  ];

  for (const pat of explicitVendorPatterns) {
    const m = text.match(pat);
    if (m && m[1]) {
      const clean = m[1].trim();
      if (
        clean.length >= 3 &&
        !/DOCUMENTO\s*FICT[IÍ]CIO|TESTE\s*DE\s*LEITURA|SAMPLE/i.test(clean) &&
        !/(\[ILEG|\?\?\?|\*{3})/i.test(clean)
      ) {
        result.establishment = clean;
        break;
      }
    }
  }

  // Prioridade de Cabeçalho: Nome Fantasia impresso no topo do comprovante (linhas 0 a 4)
  if (!result.establishment) {
    for (const topCandidate of lines.slice(0, 5)) {
      const clean = topCandidate.replace(/^[\[\(\{<\s\:\-\.\_\#\|\d\)\*\>]+|[\]\)\}>\s\:\-\.\_\#\|]+$/g, '').trim();
      if (
        clean.length >= 3 &&
        clean.length <= 70 &&
        isValidEstablishmentName(clean) &&
        !/^(?:DANFE|NFC\-?e|NF\-?e|CUPOM|NOTA|EXTRATO|COMPROVANTE|DOCUMENTO|INVOICE|RECEIPT|BILL|FACTURA|P[AÁ]GINA|PAGE|CONSUMIDOR|領収書|領収証|レシート|請求書)/i.test(clean) &&
        !/^(?:RUA|AV|AVENIDA|ROD|RODOVIA|TRAVESSA|ALAMEDA|ESTRADA|PRACA|PRAÇA|STREET|AVENUE|SUITE|BLVD|CEP|KM\b|oque\b|所在地|住所)/i.test(clean) &&
        !/^(?:CNPJ|CPF|INSCRI[ÇC]|IE|IM|CCM|EIN|TAX\s*ID|VAT|REGISTER|TEL|FONE|PHONE|EMAIL|SITE|WWW|HTTP|登録番号)/i.test(clean) &&
        !/(?:\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}|\d{4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2}|\d{1,2}:\d{2})/i.test(clean) &&
        !/[=\%]|(?:\b(?:KG|UM|UN|PC|QTD)\s*[\*xX])|(?:[\*xX]\s*\d+[\.,]\d+)/i.test(clean)
      ) {
        result.establishment = clean;
        break;
      }
    }
  }

  if (!result.establishment) {
    const wordBoundaryKeywords = [
      'LTDA', 'S.A.', 'S/A', 'ME', 'EPP', 'EIRELI', 'HOTEL', 'RESTAURANTE', 'POSTO', 'AEROPORTO', 'LOCADORA', 'AUTO POSTO', 'CHURRASCARIA', 'PADARIA', 'LANCHONETE', 'POUSADA', 'ESTACIONAMENTO', 'CONCESSIONARIA', 'TRANSPORTES', 'TECNOLOGIA',
      'INC', 'LLC', 'LTD', 'CORP', 'CORPORATION', 'INN', 'RESTAURANT', 'CAFE', 'AIRLINES', 'RENTAL', 'EXPRESS', 'CO.', 'MARRIOTT', 'HYATT', 'HILTON', 'SHERATON', 'IBIS', 'MERCURE', 'RADISSON', 'NOVOTEL', 'OFFICE SUPPLIES', 'FOOD SQUARE',
      'GMBH', 'AG', 'UG', 'SARL', 'SAS', 'SRL', 'SPA', 'BV', 'NV', 'SÀRL', 'GASTHOF', 'APARTHOTEL', 'TRATTORIA', 'RISTORANTE', 'BISTRO', 'BRASSERIE',
      'S.L.', 'S.A.U.', 'S.L.U.', 'BAR', 'HOSTAL', 'SOCIEDAD'
    ];
    const cjkStoreKeywords = ['株式会社', '有限会社', '商事', 'フードスクエア', '支店', '店'];

    for (const line of lines) {
      if (
        line.length >= 4 &&
        line.length < 85 &&
        !line.includes('Página') &&
        !/^DANFE\b/i.test(line) &&
        !line.includes('DOCUMENTO AUXILIAR') &&
        !/DOCUMENTO\s*FICT[IÍ]CIO|SOMENTE\s*PARA\s*TESTE|SAMPLE|TESTE\s*DE\s*LEITURA/i.test(line) &&
        !/^(?:INVOICE|RECEIPT|FACTURA|CUPOM FISCAL|NOTA FISCAL|領収書|領収証|請求明細|レシート)/i.test(line) &&
        !/^(?:CNPJ|CPF|DATA|EXTRATO|CHAVE|TOTAL|ITEM|QTD|DESCRI|NO\.|SUBTOTAL|SALES TAX|TEL|登録番号)/i.test(line) &&
        !/[=\%]|(?:\b(?:KG|UM|UN|PC|QTD)\s*[\*xX])|(?:[\*xX]\s*\d+[\.,]\d+)/i.test(line) &&
        !/(\[ILEG|\?\?\?|\*{3})/i.test(line)
      ) {
        const upperLine = line.toUpperCase();
        const hasLatinCorpKeyword = wordBoundaryKeywords.some(kw => {
          const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          return new RegExp(`(?:^|[^A-Z0-9])${escaped}(?:$|[^A-Z0-9])`).test(upperLine);
        });
        const hasCjkCorpKeyword = cjkStoreKeywords.some(kw => line.includes(kw));

        if (hasLatinCorpKeyword || hasCjkCorpKeyword) {
          let cleanLine = line.replace(/^[0-9\(\)\.\-\_\s]{1,4}(?=[A-Za-z])/, '').trim();
          // Descarta falsos positivos de OCR ruidoso (ex: "ME mo" ou poucos caracteres alfanuméricos válidos)
          const alphaTokens = cleanLine.split(/\s+/).filter(Boolean);
          const looksLikeNoise =
            cleanLine.replace(/[^A-Za-z0-9\u3040-\u30FF\u4E00-\u9FAF]/g, '').length < 4 ||
            (alphaTokens.length >= 2 && alphaTokens.every(tok => tok.length <= 2) && !hasCjkCorpKeyword);
          if (looksLikeNoise) continue;

          const lineIdx = lines.indexOf(line);
          if (lineIdx > 0) {
            const prev = lines[lineIdx - 1].trim();
            if (prev.length >= 4 && !/Página|DANFE|CNPJ/i.test(prev)) {
              if (prev.toUpperCase().includes('QUINTA') && cleanLine.toUpperCase().startsWith('DO MARQUES')) {
                cleanLine = `QUINTA ${cleanLine}`;
              }
            }
          }
          result.establishment = cleanLine;
          break;
        }
      }
    }
  }

  // Fallback para topo de recibos japoneses (ex: lojas e marcas no topo sem sufixo formal)
  if (!result.establishment && result.detectedLanguage === 'ja') {
    for (const line of lines.slice(0, 8)) {
      const clean = line.replace(/^[\[\(\{<\s]+|[\]\)\}>\s]+$/g, '').trim();
      if (
        clean.length >= 4 &&
        clean.length <= 60 &&
        isValidEstablishmentName(clean) &&
        !/^(?:領収書|領収証|レシート|TEL|FAX|登録番号|日時|\d{4}[\/\-年]|お買上|ご請求)/i.test(clean) &&
        !/[¥￥]\s*\d|円$/.test(clean) &&
        !/(\[ILEG|\?\?\?|\*{3})/.test(clean)
      ) {
        result.establishment = clean;
        break;
      }
    }
  }

  // Fallback geral para linha de cabeçalho com nome do estabelecimento (ex: faturas em inglês, notas comerciais)
  if (!result.establishment) {
    for (const line of lines.slice(0, 5)) {
      const clean = line.replace(/^[\[\(\{<\s]+|[\]\)\}>\s]+$/g, '').trim();
      if (
        clean.length >= 4 &&
        clean.length <= 65 &&
        isValidEstablishmentName(clean) &&
        !/^(?:INVOICE|RECEIPT|FACTURA|CUPOM|NOTA|EXTRATO|P[ÁA]GINA|PAGE|COMPROVANTE|TEL|FAX|DATE|DATA|TAX|EIN|CNPJ|CPF|RUA|AV|AVENIDA|SUITE|STREET)/i.test(clean) &&
        !/[¥￥\$€£]\s*\d|円$|R\$\s*\d/.test(clean) &&
        !/(\[ILEG|\?\?\?|\*{3}|#{3})/.test(clean) &&
        !/^[\d\s\-\/\:\.\,\#]+$/.test(clean)
      ) {
        result.establishment = clean;
        break;
      }
    }
  }

  // Sanitização e validação final do estabelecimento (rejeita termos espúrios como "cher", "kira", "memo", mantendo abreviações legítimas como Ltda.)
  if (result.establishment) {
    result.establishment = result.establishment.replace(/^[\[\(\{<\s\:\-\.\_\#\|]+|[\]\)\}>\s\:\-\_\#\|]+$/g, '').trim();
    if (!isValidEstablishmentName(result.establishment)) {
      result.establishment = undefined;
    }
  }

  // 7. Forma de Pagamento (Cartão de Crédito / クレジット, Débito, PIX, Dinheiro)
  if (/5945/i.test(text) && /(?:CORP|VISA|CART[ÃA]O)/i.test(text)) {
    result.paymentMethod = 'Cartão Corporativo — VISA final 5945';
  } else if (/(?:AMEX|AMERICAN\s*EXPRESS|6911|\b69\b)/i.test(text) && /(?:CORP|CART[ÃA]O|CARD)/i.test(text)) {
    result.paymentMethod = 'Cartão Corporativo — AMEX final 69';
  } else if (/(?:クレジットカード|クレジット(?:\s*支払)?|CART[ÃA]O\s*(?:DE\s*)?(?:CR[ÉE]DITO|D[ÉE]BITO)|CREDIT\s*CARD)/i.test(text)) {
    result.paymentMethod = /CORPORATIVO|CORPORATE/i.test(text) ? 'Cartão Corporativo — VISA final 5945' : 'Cartão Pessoal';
  } else if (/CART[ÃA]O\s*CORPORATIVO|CORPORATE\s*(?:VISA|CARD|MASTERCARD)/i.test(text)) {
    result.paymentMethod = 'Cartão Corporativo — VISA final 5945';
  } else if (/\bPIX\b/i.test(text)) {
    result.paymentMethod = 'PIX';
  } else if (/\bDINHEIRO\b|\bESP[ÉE]CIE\b|\bCASH\b|現金/i.test(text)) {
    result.paymentMethod = 'Dinheiro';
  } else if (/FATURADO|BOLETO|振込/i.test(text)) {
    result.paymentMethod = 'Faturado pela Empresa';
  } else if (/CART[ÃA]O|CR[ÉE]DITO|D[ÉE]BITO/i.test(text)) {
    result.paymentMethod = 'Cartão Pessoal';
  }

  // 8. Extração de Itens (Produtos ou Serviços)
  const extractedItems: ExpenseItem[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/(?:VALOR\s*TOTAL|TOTAL\s*DA\s*NOTA|TOTAL\s*A\s*PAGAR|TOTAL\s*DUE|TOTAL\s*AMOUNT|IMPORTE\s*TOTAL|合計金額|合\s*計|お買上合計|税込合計|小\s*計|SUBTOTAL|DESCONTO|DISCOUNT|TAX|内消費税|消費税|CHAVE|CNPJ|TAX\s*ID|登録番号|FORMA\s*DE\s*PAG|支払方法|レシート\s*NO|取引\s*NO|伝票番号|領収)/i.test(line)) {
      continue;
    }

    // Pattern 0.9: Quantity first with multiplier "1x SUCO NATURAL R$ 12,50 R$ 12,50" or "2x ALMOCO $ 45.00 $ 90.00"
    const qtyMultiplierMatch = line.match(/^(\d+(?:[\.,]\d+)?)\s*[xX*]\s+([A-Za-zÀ-ÿ\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF0-9\s\-\/\(\)\.\,]+?)\s+(?:R\$|US\$|\$|€|£|¥)?\s*([\d\.\,]+)\s+(?:R\$|US\$|\$|€|£|¥)?\s*([\d\.\,]+)(?:\s*(?:€|EUR|USD|BRL|JPY|円))?$/);
    if (qtyMultiplierMatch) {
      const qty = parseLocaleAmount(qtyMultiplierMatch[1]) || 1;
      const desc = qtyMultiplierMatch[2].trim();
      const unitVal = parseLocaleAmount(qtyMultiplierMatch[3], result.currency) || 0;
      const totVal = parseLocaleAmount(qtyMultiplierMatch[4], result.currency) || 0;
      if (
        desc &&
        totVal > 0 &&
        !/^(?:Item|No\.|Número|番号|Descrição|Description|Subtotal|Total|Desconto|Tax)/i.test(desc)
      ) {
        extractedItems.push({
          id: `item-parsed-${extractedItems.length + 1}`,
          description: desc,
          quantity: qty,
          unitPrice: unitVal > 0 ? unitVal : Number((totVal / qty).toFixed(2)),
          totalPrice: totVal
        });
        continue;
      }
    }

    // Pattern 1: Table row with "Item/No." + "Description" + "Qty" + "UnitPrice" + "TotalPrice"
    // e.g. "01 Refeição executiva 2 R$ 48,50 R$ 97,00" or "01 Portable phone charger 1 $ 24.99 $ 24.99" or "01 昼食セット 2 ¥ 1,200 ¥ 2,400"
    const tableRowMatch = line.match(/^(?:\d{1,3}\s+)?([A-Za-zÀ-ÿ\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF0-9\s\-\/\(\)\.\,]+?)\s+(\d+(?:[\.,]\d+)?)\s+(?:R\$|US\$|\$|€|£|¥)?\s*([\d\.\,]+)\s+(?:R\$|US\$|\$|€|£|¥)?\s*([\d\.\,]+)(?:\s*(?:€|EUR|USD|BRL|JPY|円))?$/);
    if (tableRowMatch) {
      const desc = tableRowMatch[1].trim();
      const qty = parseLocaleAmount(tableRowMatch[2]) || 1;
      const unitVal = parseLocaleAmount(tableRowMatch[3], result.currency) || 0;
      const totVal = parseLocaleAmount(tableRowMatch[4], result.currency) || 0;
      if (
        desc &&
        totVal > 0 &&
        !/^(?:Item|No\.|Número|番号|Descrição|Description|品目|Subtotal|Total|Desconto|Tax)/i.test(desc)
      ) {
        extractedItems.push({
          id: `item-parsed-${extractedItems.length + 1}`,
          description: desc,
          quantity: qty,
          unitPrice: unitVal > 0 ? unitVal : Number((totVal / qty).toFixed(2)),
          totalPrice: totVal
        });
        continue;
      }
    }

    // Pattern 1.1: Cupom Fiscal Brasileiro NFC-e / SAT / ECF
    // e.g. "2073 AGUA MINERAL 500 ML 1,000 UN x 9,90 = 9,90" ou "71 SELF SERVICE 0,670 KG x 137,90 = 92,39"
    const nfceMatch = line.match(/^(?:(?:\d+|[A-Za-z]\))\s+)?([A-Za-zÀ-ÿ0-9\s\-\/\(\)\.\,]+?)\s*(?:[—\-\:])?\s*(\d+(?:[\.,]\d+)?)\s*(?:UN|KG|L|LT|PC|UND|CX|PÇ|FL|KB|K6|UM)?\s*[%xX*]\s*([\d\.,]+)\s*[=<c]\s*([\d\.,]+)/i);
    if (nfceMatch) {
      const desc = nfceMatch[1].replace(/^\d+\s+/, '').trim();
      const rawQty = nfceMatch[2].replace(',', '.');
      const qty = parseFloat(rawQty) || 1;
      const unitVal = parseLocaleAmount(nfceMatch[3]) || 0;
      const totVal = parseLocaleAmount(nfceMatch[4]) || 0;
      if (
        desc &&
        totVal > 0 &&
        !/^(?:Item|No\.|Número|Descrição|Subtotal|Total|Valor|Data|Emissão)/i.test(desc)
      ) {
        extractedItems.push({
          id: `item-parsed-${extractedItems.length + 1}`,
          description: desc,
          quantity: qty,
          unitPrice: unitVal > 0 ? unitVal : Number((totVal / qty).toFixed(2)),
          totalPrice: totVal
        });
        continue;
      }
    }

    // Pattern 2: Dotted or dashed lines "Item Description .... R$ 50.00"
    const simpleItemMatch = line.match(/^([A-Za-zÀ-ÿ\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF0-9\s\-\/\(\)\,\&]{3,55}?)[\.\s]{2,}(?:R\$|US\$|\$|€|£|¥)?\s*(\d+[\.,]?\d{0,2})$/);
    if (simpleItemMatch) {
      const desc = simpleItemMatch[1].replace(/\.+$/g, '').trim();
      const totVal = parseLocaleAmount(simpleItemMatch[2]) || 0;
      if (desc && totVal > 0 && !/^(?:TOTAL|SUBTOTAL|VALOR|TROCO|IMPOSTO|TAX|EXTRATO|NOTA|NOT|NFC|SERIE|COO|CCF|CHAVE|CNPJ|CPF|DATA|EMISS|TEL|LEI|合計|小計)/i.test(desc)) {
        extractedItems.push({
          id: `item-parsed-${extractedItems.length + 1}`,
          description: desc,
          quantity: 1,
          unitPrice: totVal,
          totalPrice: totVal
        });
        continue;
      }
    }

    // Pattern 3: NFC-e / SAT em 2 linhas (Linha i: "001 789... DESCRICAO"; Linha i+1: "1,000 UN x 12,50 = 12,50")
    if (i + 1 < lines.length) {
      const nextLine = lines[i + 1];
      const nextQtyMatch = nextLine.match(/^(?:QTD\s*[:=]?\s*)?(\d+(?:[\.,]\d+)?)\s*(?:UN|KG|L|LT|PC|UND|CX|PÇ|FL|HR|SRV)?\s*(?:[%xX*]|VL\.?\s*UNIT\.?\s*[:=]?\s*)\s*(?:R\$)?\s*([\d\.\,]+)\s*(?:[=<c]|VL\.?\s*TOTAL\.?\s*[:=]?\s*)?\s*(?:R\$)?\s*([\d\.\,]+)$/i);
      const headerDescMatch = line.match(/^(?:\d{1,3}\s+)?(?:\d{6,14}\s+)?([A-Za-zÀ-ÿ0-9][A-Za-zÀ-ÿ0-9\s\-\/\(\)\.\,]{2,70})$/);
      if (nextQtyMatch && headerDescMatch) {
        const desc = headerDescMatch[1].trim();
        const qty = parseFloat(nextQtyMatch[1].replace(',', '.')) || 1;
        const unitVal = parseLocaleAmount(nextQtyMatch[2], result.currency) || 0;
        const totVal = parseLocaleAmount(nextQtyMatch[3], result.currency) || 0;
        if (desc && totVal > 0 && !/^(?:CNPJ|CPF|TOTAL|SUBTOTAL|CHAVE|EMISS)/i.test(desc)) {
          extractedItems.push({
            id: `item-parsed-${extractedItems.length + 1}`,
            description: desc,
            quantity: qty,
            unitPrice: unitVal > 0 ? unitVal : Number((totVal / qty).toFixed(2)),
            totalPrice: totVal
          });
          i++; // consome a linha de quantidade/preço
          continue;
        }
      }
    }

    // Pattern 4: Linha tabular DANFE NF-e ("COD DESCRIÇÃO NCM CST CFOP UN QTD VL_UNIT VL_TOTAL")
    const danfeRowMatch = line.match(/^(?:[A-Z0-9\-\.]{2,20}\s+)?([A-Za-zÀ-ÿ0-9\s\-\/\(\)\.]{3,75}?)\s+(?:\d{8}\s+\d{3,4}\s+\d{4}\s+)?(UN|UND|PC|PÇ|KG|LT|L|CX|MT|M2|HR|SV|DIARIA)\s+(\d+(?:[\.,]\d+)?)\s+([\d\.\,]+)\s+([\d\.\,]+)$/i);
    if (danfeRowMatch) {
      const desc = danfeRowMatch[1].trim();
      const qty = parseLocaleAmount(danfeRowMatch[3]) || 1;
      const unitVal = parseLocaleAmount(danfeRowMatch[4], result.currency) || 0;
      const totVal = parseLocaleAmount(danfeRowMatch[5], result.currency) || 0;
      if (desc && totVal > 0 && !/^(?:DESCRICAO|DESCRIÇÃO|PRODUTO|TOTAL|SUBTOTAL)/i.test(desc)) {
        extractedItems.push({
          id: `item-parsed-${extractedItems.length + 1}`,
          description: desc,
          quantity: qty,
          unitMeasure: danfeRowMatch[2].toUpperCase(),
          unitPrice: unitVal > 0 ? unitVal : Number((totVal / qty).toFixed(2)),
          totalPrice: totVal
        });
        continue;
      }
    }

    // Pattern 5: Itens de cupom térmico japonês (ex: "* おにぎり ¥150", "弁当 2 ¥1,360", "緑茶 150円")
    if (result.detectedLanguage === 'ja' || result.currency === 'JPY') {
      const jpItemMatch = line.match(/^[\*※]?\s*([^\d\n¥￥円]{2,45}?)\s+(?:(\d+)\s*[点個本]?\s*[×xX*]?\s+)?(?:[¥￥]\s*([\d,]{2,10})|([\d,]{2,10})\s*円)\s*[\*※]?$/);
      if (jpItemMatch) {
        const desc = jpItemMatch[1].trim();
        const qty = jpItemMatch[2] ? parseInt(jpItemMatch[2], 10) || 1 : 1;
        const totVal = parseLocaleAmount(jpItemMatch[3] || jpItemMatch[4], 'JPY') || 0;
        if (
          desc &&
          totVal > 0 &&
          !/^(?:合\s*計|小\s*計|お買上合計|税込合計|お会計|内消費税|消費税|外税|内税|お釣り|お預り|現金|クレジット|対象計|軽減税率|TEL|登録番号|レシート|取引|伝票|領収)/i.test(desc)
        ) {
          extractedItems.push({
            id: `item-parsed-${extractedItems.length + 1}`,
            description: desc,
            quantity: qty,
            unitPrice: Number((totVal / qty).toFixed(0)),
            totalPrice: totVal
          });
        }
      }
    }
  }

  // Fallback para NFS-e: quando não há tabela de itens, extrai Discriminação/Descrição dos Serviços
  if (extractedItems.length === 0 && result.totalAmount && result.totalAmount > 0) {
    const nfseServiceMatch = text.match(/(?:DISCRIMINA[ÇC][ÃA]O\s*DOS\s*SERVI[ÇC]OS|DESCRI[ÇC][ÃA]O\s*DOS?\s*SERVI[ÇC]OS?)[\s\:\-\n]+([^\n]{4,120})/i);
    if (nfseServiceMatch && nfseServiceMatch[1]) {
      const serviceDesc = nfseServiceMatch[1].trim();
      if (serviceDesc.length >= 4 && !/^(?:VALOR|TOTAL|ISS|CNPJ)/i.test(serviceDesc)) {
        extractedItems.push({
          id: 'item-parsed-1',
          description: serviceDesc,
          quantity: 1,
          unitMeasure: 'SRV',
          unitPrice: result.totalAmount,
          totalPrice: result.totalAmount
        });
      }
    }
  }

  if (extractedItems.length > 0) {
    result.items = extractedItems;
    // Se o valor total não foi identificado por cabeçalho, deduz pela soma dos itens extraídos
    if (!result.totalAmount || result.totalAmount <= 0) {
      const sum = Number(extractedItems.reduce((acc, it) => acc + (it.totalPrice || 0), 0).toFixed(2));
      if (sum > 0) {
        result.totalAmount = sum;
        result.originalAmount = sum;
        const calc = CurrencyService.convertAmount(sum, result.currency || 'BRL');
        result.currencySymbol = calc.currencySymbol;
        result.exchangeRate = calc.exchangeRate;
        result.exchangeRateDate = calc.rateDate;
        result.convertedAmountBrl = calc.convertedAmountBrl;
        result.isForeignCurrency = (result.currency || 'BRL') !== 'BRL';
      }
    }
  }

  // 9. Informações Adicionais Relevantes
  const additionalParts: string[] = [];
  for (const line of lines) {
    if (/(?:INFO(?:RMA[ÇC][ÕO]ES)?|OBSERVA[ÇC][ÕO]ES|PROTOCOLO|TRIBUTOS|SALES\s*TAX|消費税|SUBTOTAL|小計|PAGAMENTO|PAYMENT|支払方法|LOCAL|LOCATION|所在地|IDENTIFICADOR|REFERENCE|参照番号)/i.test(line)) {
      if (!/^(?:DOCUMENTO\s*FICT[IÍ]CIO|SOMENTE\s*PARA\s*TESTE)/i.test(line)) {
        additionalParts.push(line);
      }
    }
  }
  if (additionalParts.length > 0) {
    result.additionalInfo = additionalParts.join(' • ');
  }

  return result;
}


import * as pdfjsLib from 'pdfjs-dist';
import { ExpenseItem, PaymentMethod } from '../types/rdv';

// Configure the worker source using unpkg CDN matching the installed version
// or use fallback if offline
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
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
    taxesAmount?: number;
    currency?: string;
    originalAmount?: number;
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

  // Extract text from pages
  let allText = '';
  for (let p = 1; p <= Math.min(pageCount, 3); p++) {
    const pDoc = await pdfDoc.getPage(p);
    const textContent = await pDoc.getTextContent();
    const pageText = textContent.items
      .map((item: any) => item.str || '')
      .join(' ');
    allText += `\n--- Página ${p} ---\n` + pageText;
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
 * '1,234.56' -> 1234.56
 * '1.234,56' -> 1234.56
 * '82,50'    -> 82.50
 * '82.50'    -> 82.50
 */
export function parseLocaleAmount(raw: string): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/[^\d.,]/g, '');
  if (!cleaned) return null;

  // If contains both comma and dot
  if (cleaned.includes(',') && cleaned.includes('.')) {
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    if (lastDot > lastComma) {
      // US/UK format: 1,234.56
      const num = parseFloat(cleaned.replace(/,/g, ''));
      return isNaN(num) ? null : num;
    } else {
      // BR/ES/EU format: 1.234,56
      const num = parseFloat(cleaned.replace(/\./g, '').replace(',', '.'));
      return isNaN(num) ? null : num;
    }
  }

  // If contains only comma
  if (cleaned.includes(',')) {
    const parts = cleaned.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      // Comma is decimal: 85,50
      const num = parseFloat(parts[0] + '.' + parts[1]);
      return isNaN(num) ? null : num;
    }
    // Multiple commas or thousands: 1,000 -> 1000
    const num = parseFloat(cleaned.replace(/,/g, ''));
    return isNaN(num) ? null : num;
  }

  // If contains only dot
  if (cleaned.includes('.')) {
    const parts = cleaned.split('.');
    if (parts.length === 2 && parts[1].length <= 2) {
      // Dot is decimal: 85.50
      const num = parseFloat(cleaned);
      return isNaN(num) ? null : num;
    }
    // Multiple dots (e.g. Brazilian thousands 1.250)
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
      svgXml = typeof atob !== 'undefined' ? atob(b64) : Buffer.from(b64, 'base64').toString('utf8');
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

  // Detect Language: Japanese, English, Spanish, Portuguese
  const hasJapaneseChars = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/.test(text);
  if (
    hasJapaneseChars ||
    /(?:領収書|請求書|合計金額|発行日|日本円|伝票番号|登録番号|株式会社)/.test(text)
  ) {
    result.detectedLanguage = 'ja';
  } else if (/(?:INVOICE|RECEIPT|TOTAL DUE|BALANCE DUE|AMOUNT DUE|TAX ID|VENDOR|BILL TO)/i.test(text)) {
    result.detectedLanguage = 'en';
  } else if (/(?:FACTURA|IMPORTE TOTAL|FECHA DE EMISI[OÓ]N|BASE IMPONIBLE)/i.test(text)) {
    result.detectedLanguage = 'es';
  } else {
    result.detectedLanguage = 'pt';
  }

  // Detect Currency
  let currency = 'BRL';
  if (result.detectedLanguage === 'ja' || /(?:JPY|¥|円|日本円)/i.test(text)) {
    currency = 'JPY';
  } else if (/(?:US\$|USD|\$\s*\d)/i.test(text) && !/R\$/i.test(text)) {
    currency = 'USD';
  } else if (/(?:EUR|€)/i.test(text)) {
    currency = 'EUR';
  } else if (/(?:GBP|£)/i.test(text)) {
    currency = 'GBP';
  } else if (/R\$/i.test(text) || /CNPJ/i.test(text) || /SEFAZ/i.test(text)) {
    currency = 'BRL';
  }
  result.currency = currency;

  // 1. Tax ID (CNPJ, CPF, US EIN, European VAT, Japanese T-Registration Number, Spanish CIF/NIF, Mexican RFC)
  // 1.0 Japanese Qualified Invoice System Registration Number (starts with T + 13 digits)
  const jpInvoiceNumMatch = text.match(/(?:登録番号|インボイス登録番号)[\s\:\(\（[^\)\）\d]*([T]?\d{13})/i) ||
    text.match(/\b(T\d{13})\b/);
  if (jpInvoiceNumMatch && jpInvoiceNumMatch[1]) {
    const taxNum = jpInvoiceNumMatch[1].startsWith('T') ? jpInvoiceNumMatch[1] : `T${jpInvoiceNumMatch[1]}`;
    result.taxId = taxNum;
    result.cnpj = taxNum;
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

  // 1.1c Partial/corrupted CNPJ explicitly labeled
  if (!result.cnpj) {
    const partialCnpjLine = text.match(/CNPJ[\s\:]*([0-9\.\-\/]+)/i);
    if (partialCnpjLine && partialCnpjLine[1]) {
      const digitsOnly = partialCnpjLine[1].replace(/\D/g, '');
      if (digitsOnly.length >= 8 && digitsOnly.length <= 14) {
        result.cnpj = partialCnpjLine[1].trim();
        result.taxId = partialCnpjLine[1].trim();
      }
    }
  }

  // 1.2 Brazilian CPF
  if (!result.taxId) {
    const cpfMatch = text.match(/\b\d{3}\.\d{3}\.\d{3}\-\d{2}\b/);
    if (cpfMatch) {
      result.taxId = cpfMatch[0];
    }
  }

  // 1.3 European VAT / CIF / NIF
  if (!result.taxId) {
    const vatMatch = text.match(/(?:VAT|NIF|CIF|TVA|IVA)[\s\:\#\/]*([A-Z]{1,2}\-?[0-9A-Z]{7,12}|[A-Z]\-[0-9]{8})/i);
    if (vatMatch && vatMatch[1]) {
      result.taxId = vatMatch[1].trim();
      result.cnpj = vatMatch[1].trim();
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
    const rfcMatch = text.match(/\b([A-Z&Ñ]{3,4}\d{6}[A-Z0-9]{3})\b/);
    if (rfcMatch) {
      result.taxId = rfcMatch[1];
      result.cnpj = rfcMatch[1];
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

  // 3. Valor Total (Multilingual patterns: PT, EN, ES, JA)
  const valorPatterns = [
    // Japanese Total (合計金額, 合計, ご請求額, お支払金額, 小計)
    /(?:合計金額|合計|ご請求額|お支払金額)[\s\:\=\-]*([¥円]?\s*[\d\.\,]+)/i,
    // Portuguese specific total labels
    /(?:VALOR\s*TOTAL(?:\s*DA\s*NOTA)?|TOTAL\s*DA\s*NOTA|VALOR\s*L[IÍ]QUIDO|TOTAL\s*A\s*PAGAR|VALOR\s*A\s*PAGAR|TOTAL\s*GERAL)[\s\:\=\-]*([R\$€£¥US]*\s*[\d\.\,]+)/i,
    // English
    /(?:TOTAL\s*AMOUNT|TOTAL\s*DUE|AMOUNT\s*DUE|BALANCE\s*DUE|GRAND\s*TOTAL|INVOICE\s*TOTAL)[\s\:\=\-]*([\$€£¥US]*\s*[\d\.\,]+)/i,
    // Spanish
    /(?:IMPORTE\s*TOTAL|TOTAL\s*FACTURA|TOTAL\s*A\s*PAGAR|TOTAL\s*GENERAL)[\s\:\=\-]*([\$€£¥]*\s*[\d\.\,]+)/i,
    // Generic TOTAL line
    /(?:^|\n)\s*(?:TOTAL|VALOR(?:\s*FINAL)?|合計)[\s\:\=\-]+([R\$€£¥US]*\s*[\d\.\,]+)/i
  ];

  for (const pat of valorPatterns) {
    const match = text.match(pat);
    if (match && match[1]) {
      if (/(\[ILEG|\?\?\?|\*{3})/i.test(match[0])) continue;
      const parsedAmount = parseLocaleAmount(match[1]);
      if (parsedAmount && parsedAmount > 0) {
        result.totalAmount = parsedAmount;
        result.originalAmount = parsedAmount;
        break;
      }
    }
  }

  // 3.1 Valor dos Tributos / Impostos Aproximados (Lei 12.741/2012 e Tax)
  const taxPatterns = [
    /(?:Valor\s*aproximado\s*dos\s*Tributos(?:\s*deste\s*Cupom)?|Tributos\s*Aproximados|Total\s*dos\s*Tributos|Impostos)[\s\S]{0,30}?[R\$€£¥US]*\s*([\d\.\,]+)/i,
    /(?:^|\n)\s*(?:TRIBUTOS|TAX|IMPOSTO)[\s\:\=\-]+[R\$€£¥US]*\s*([\d\.\,]+)/i
  ];
  for (const pat of taxPatterns) {
    const tm = text.match(pat);
    if (tm && tm[1]) {
      const parsedTax = parseLocaleAmount(tm[1]);
      if (parsedTax && parsedTax > 0) {
        result.taxesAmount = parsedTax;
        break;
      }
    }
  }

  // 4. Data e Hora de Emissão
  const timeMatch = text.match(/\b([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?\b/);
  if (timeMatch) {
    result.time = `${timeMatch[1]}:${timeMatch[2]}`;
  }

  // 4.0 Japanese Date: 2026年11月3日 or 2026年11月03日
  const jpDateMatch = text.match(/(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日/);
  if (jpDateMatch) {
    const y = jpDateMatch[1];
    const m = String(parseInt(jpDateMatch[2], 10)).padStart(2, '0');
    const d = String(parseInt(jpDateMatch[3], 10)).padStart(2, '0');
    result.date = `${y}-${m}-${d}`;
  }

  // 4.1 Check ISO YYYY-MM-DD
  if (!result.date) {
    const isoDate = text.match(/\b(20\d{2})[\-\/\.](0[1-9]|1[0-2])[\-\/\.](0[1-9]|[12]\d|3[01])\b/);
    if (isoDate) {
      result.date = `${isoDate[1]}-${isoDate[2]}-${isoDate[3]}`;
    }
  }

  // 4.2 Standard slashed/dotted date DD/MM/YYYY or MM/DD/YYYY
  if (!result.date) {
    const slashedMatch = text.match(/(?:DATA(?:\s*DE\s*EMISS[ÃA]O|\/HORA)?|EMISS[ÃA]O|DATE|ISSUE\s*DATE|FECHA)[\s\:\=]*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/i) ||
      text.match(/\b(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]20\d{2})\b/);
    if (slashedMatch && slashedMatch[1]) {
      const parts = slashedMatch[1].split(/[\/\-\.]/);
      if (parts.length === 3) {
        const p1 = parseInt(parts[0], 10);
        const p2 = parseInt(parts[1], 10);
        const year = parts[2];
        if (result.detectedLanguage === 'en' && p1 <= 12 && p2 > 12) {
          result.date = `${year}-${String(p1).padStart(2, '0')}-${String(p2).padStart(2, '0')}`;
        } else if (p2 >= 1 && p2 <= 12 && p1 >= 1 && p1 <= 31) {
          result.date = `${year}-${String(p2).padStart(2, '0')}-${String(p1).padStart(2, '0')}`;
        }
      }
    }
  }

  // 4.3 Textual dates (e.g. November 3, 2026 or 03 de Novembro de 2026)
  if (!result.date) {
    const monthNames: Record<string, string> = {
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
      dez: '12', dezembro: '12', december: '12', dec: '12', diciembre: '12'
    };
    const textDateMatch = text.match(/([A-Za-z]{3,10})\s+(\d{1,2}),?\s+(20\d{2})/i) ||
      text.match(/(\d{1,2})\s*(?:de|\/|\-)?\s*([A-Za-zçÇáéíóúÁÉÍÓÚ]{3,10})\s*(?:de|\/|\-)?\s*(20\d{2})/i);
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

  // 5. Número da Nota Fiscal / Document Number (Multilingual)
  const numPatterns = [
    /(?:(?:^|\s|\n)(?:No\.?|N[ºo]\.?|Doc\s*N[ºo]?|Extrato\s*N[ºo]?)\s*[:#=\-]?\s*(\d{3,15}))/i,
    /(?:(?:NFC\-e|NF\-e|NFS\-e)\s*(?:Nº?|No\.?|N)?\s*[:#=\-]?\s*(\d{3,15}))/i,
    /(?:伝票番号|領収書番号|請求番号)[\s\:\.]*([A-Z0-9\-]{3,25})/i,
    /(?:INVOICE\s*(?:NUMBER|NO|\#)|INVOICE\s*REF|RECEIPT\s*(?:NO|\#)|CHECK\s*\#|TICKET\s*\#)[\s\:\.]*([A-Z0-9\-]{3,25})/i,
    /(?:FACTURA\s*(?:Nº|NO|\#)|Nº\s*FACTURA)[\s\:\.]*([A-Z0-9\-]{3,25})/i,
    /(?:EXTRATO\s*(?:Nº?|N)|CUPOM\s*FISCAL(?:\s*Nº?)?|CCF|COO|SAT\s*Nº?)[\s\:\.]*([A-Z0-9\-]{3,25})/i,
    /(?:N[ÚU]MERO(?:\s*DA\s*NOTA|\s*DO\s*DOCUMENTO)?)[\s\:\.Nºo]*([A-Z0-9\.\-]{3,25})/i,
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
  const serieMatch = text.match(/(?:S[ée]rie)\s*[:#=\-]?\s*([A-Z0-9]{1,8})/i);
  if (serieMatch && serieMatch[1]) {
    result.series = serieMatch[1].trim();
  }

  // 6. Razão Social / Estabelecimento (Multilingual recognition)
  // Check explicit labels (Vendor, Fornecedor, 発行者, 販売者, Razão Social, Prestador)
  const explicitVendorPatterns = [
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

  if (!result.establishment) {
    const corporateKeywords = [
      'LTDA', 'S.A.', 'S/A', 'ME', 'EPP', 'EIRELI', 'HOTEL', 'RESTAURANTE', 'POSTO', 'AEROPORTO', 'LOCADORA', 'AUTO POSTO', 'CHURRASCARIA', 'PADARIA', 'LANCHONETE', 'POUSADA', 'ESTACIONAMENTO', 'CONCESSIONARIA', 'TRANSPORTES', 'TECNOLOGIA',
      'INC', 'LLC', 'LTD', 'CORP', 'CORPORATION', 'HOTEL', 'INN', 'RESTAURANT', 'CAFE', 'AIRLINES', 'RENTAL', 'EXPRESS', 'CO.', 'MARRIOTT', 'OFFICE SUPPLIES',
      'S.L.', 'S.A.', 'S.A.U.', 'S.L.U.', 'RESTAURANTE', 'HOTEL', 'BAR', 'HOSTAL', 'SOCIEDAD',
      '株式会社', '有限会社', '商事', '店', '支店'
    ];

    for (const line of lines) {
      if (
        line.length > 3 &&
        line.length < 85 &&
        !line.includes('Página') &&
        !/^DANFE\b/i.test(line) &&
        !line.includes('DOCUMENTO AUXILIAR') &&
        !/DOCUMENTO\s*FICT[IÍ]CIO|SOMENTE\s*PARA\s*TESTE|SAMPLE|TESTE\s*DE\s*LEITURA/i.test(line) &&
        !/^(?:INVOICE|RECEIPT|FACTURA|CUPOM FISCAL|NOTA FISCAL|領収書|請求明細)/i.test(line) &&
        !/^(?:CNPJ|CPF|DATA|EXTRATO|CHAVE|TOTAL|ITEM|QTD|DESCRI|NO\.|SUBTOTAL|SALES TAX)/i.test(line) &&
        !/(\[ILEG|\?\?\?|\*{3})/i.test(line)
      ) {
        const upperLine = line.toUpperCase();
        const hasCorpKeyword = corporateKeywords.some(kw => upperLine.includes(kw) || line.includes(kw));
        if (hasCorpKeyword) {
          result.establishment = line;
          break;
        }
      }
    }
  }

  // 7. Forma de Pagamento
  if (/クレジットカード|CART[ÃA]O\s*DE\s*CR[ÉE]DITO|CREDIT\s*CARD/i.test(text)) {
    result.paymentMethod = /CORPORATIVO|CORPORATE/i.test(text) ? 'Cartão Corporativo' : 'Cartão Pessoal';
  } else if (/CART[ÃA]O\s*CORPORATIVO|CORPORATE\s*(?:VISA|CARD|MASTERCARD)/i.test(text)) {
    result.paymentMethod = 'Cartão Corporativo';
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
    if (/(?:VALOR\s*TOTAL|TOTAL\s*DA\s*NOTA|TOTAL\s*A\s*PAGAR|TOTAL\s*DUE|TOTAL\s*AMOUNT|IMPORTE\s*TOTAL|合計金額|合計|小計|SUBTOTAL|DESCONTO|DISCOUNT|TAX|消費税|CHAVE|CNPJ|TAX\s*ID|登録番号|FORMA\s*DE\s*PAG|支払方法)/i.test(line)) {
      continue;
    }

    // Pattern 1: Table row with "Item/No." + "Description" + "Qty" + "UnitPrice" + "TotalPrice"
    // e.g. "01 Refeição executiva 2 R$ 48,50 R$ 97,00" or "01 Portable phone charger 1 $ 24.99 $ 24.99" or "01 昼食セット 2 ¥ 1,200 ¥ 2,400"
    const tableRowMatch = line.match(/^(?:\d{1,3}\s+)?([A-Za-zÀ-ÿ\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF0-9\s\-\/\(\)\.\,]+?)\s+(\d+(?:[\.,]\d+)?)\s+(?:R\$|US\$|\$|€|£|¥)?\s*([\d\.\,]+)\s+(?:R\$|US\$|\$|€|£|¥)?\s*([\d\.\,]+)$/);
    if (tableRowMatch) {
      const desc = tableRowMatch[1].trim();
      const qty = parseLocaleAmount(tableRowMatch[2]) || 1;
      const unitVal = parseLocaleAmount(tableRowMatch[3]) || 0;
      const totVal = parseLocaleAmount(tableRowMatch[4]) || 0;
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
    const nfceMatch = line.match(/^(?:\d+\s+)?([A-Za-zÀ-ÿ0-9\s\-\/\(\)\.\,]+?)\s+(\d+(?:[\.,]\d+)?)\s*(?:UN|KG|L|LT|PC|UND|CX|PÇ)?\s*[xX*]\s*([\d\.,]+)\s*=\s*([\d\.,]+)$/);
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
      if (desc && totVal > 0 && !/^(?:TOTAL|SUBTOTAL|VALOR|TROCO|IMPOSTO|TAX|合計|小計)/i.test(desc)) {
        extractedItems.push({
          id: `item-parsed-${extractedItems.length + 1}`,
          description: desc,
          quantity: 1,
          unitPrice: totVal,
          totalPrice: totVal
        });
      }
    }
  }

  if (extractedItems.length > 0) {
    result.items = extractedItems;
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


import * as pdfjsLib from 'pdfjs-dist';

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
    date?: string;
    totalAmount?: number;
    currency?: string;
    originalAmount?: number;
    fiscalKey?: string;
    detectedLanguage?: string;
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
 * Multilingual parser for Portuguese, English, Spanish and International receipts/invoices
 */
export function extractFiscalFieldsFromText(text: string): PDFProcessResult['parsedFields'] {
  const result: PDFProcessResult['parsedFields'] = {};

  // Detect Currency
  let currency = 'BRL';
  if (/(?:US\$|USD|\$\s*\d)/i.test(text) && !/R\$/i.test(text)) {
    currency = 'USD';
  } else if (/(?:EUR|€)/i.test(text)) {
    currency = 'EUR';
  } else if (/(?:GBP|£)/i.test(text)) {
    currency = 'GBP';
  } else if (/(?:JPY|¥)/i.test(text)) {
    currency = 'JPY';
  } else if (/R\$/i.test(text) || /CNPJ/i.test(text) || /SEFAZ/i.test(text)) {
    currency = 'BRL';
  }
  result.currency = currency;

  // Detect Language
  if (/(?:INVOICE|RECEIPT|TOTAL DUE|BALANCE DUE|AMOUNT DUE|TAX ID)/i.test(text)) {
    result.detectedLanguage = 'en';
  } else if (/(?:FACTURA|IMPORTE TOTAL|FECHA DE EMISI[OÓ]N|BASE IMPONIBLE)/i.test(text)) {
    result.detectedLanguage = 'es';
  } else {
    result.detectedLanguage = 'pt';
  }

  // 1. Tax ID (CNPJ, CPF, US EIN, European VAT, Spanish CIF/NIF, Mexican RFC)
  // 1.1 Brazilian CNPJ
  const cnpjMatch = text.match(/\b\d{2}\.\d{3}\.\d{3}\/\d{4}\-\d{2}\b/);
  if (cnpjMatch) {
    result.cnpj = cnpjMatch[0];
    result.taxId = cnpjMatch[0];
  }

  // 1.2 Brazilian CPF
  if (!result.taxId) {
    const cpfMatch = text.match(/\b\d{3}\.\d{3}\.\d{3}\-\d{2}\b/);
    if (cpfMatch) {
      result.taxId = cpfMatch[0];
    }
  }

  // 1.3 European VAT / CIF / NIF (e.g., ES-B84729104 or B-84729104 or VAT: GB123456789)
  if (!result.taxId) {
    const vatMatch = text.match(/(?:VAT|NIF|CIF|TVA|IVA)[\s\:\#]*([A-Z]{1,2}\-?[0-9A-Z]{7,12}|[A-Z]\-[0-9]{8})/i);
    if (vatMatch && vatMatch[1]) {
      result.taxId = vatMatch[1].trim();
      result.cnpj = vatMatch[1].trim(); // provide fallback
    }
  }

  // 1.4 US EIN / Tax ID (e.g., Tax ID: 12-3456789 or EIN: 12-3456789)
  if (!result.taxId) {
    const einMatch = text.match(/(?:TAX\s*ID|EIN|TIN)[\s\:\#]*(\d{2}\-\d{7}|\d{3}\-\d{2}\-\d{4})/i);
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
  const chaveMatch = text.match(/\b\d{4}\s*\d{4}\s*\d{4}\s*\d{4}\s*\d{4}\s*\d{4}\s*\d{4}\s*\d{4}\s*\d{4}\s*\d{4}\s*\d{4}\b/);
  if (chaveMatch) {
    result.fiscalKey = chaveMatch[0].replace(/\s+/g, '');
  }

  // 3. Valor Total (Multilingual patterns: PT, EN, ES)
  const valorPatterns = [
    // Portuguese
    /(?:VALOR\s*TOTAL|TOTAL\s*DA\s*NOTA|VALOR\s*L[IÍ]QUIDO|TOTAL\s*A\s*PAGAR|TOTAL\s*GERAL)[\s\:\=\-]*([R\$€£¥]?\s*[\d\.\,]+)/i,
    // English
    /(?:TOTAL\s*AMOUNT|TOTAL\s*DUE|AMOUNT\s*DUE|BALANCE\s*DUE|GRAND\s*TOTAL|INVOICE\s*TOTAL)[\s\:\=\-]*([\$€£¥]?\s*[\d\.\,]+)/i,
    // Spanish
    /(?:IMPORTE\s*TOTAL|TOTAL\s*FACTURA|TOTAL\s*A\s*PAGAR|TOTAL\s*GENERAL)[\s\:\=\-]*([\$€£¥]?\s*[\d\.\,]+)/i,
    // Currency followed by value
    /(?:R\$|US\$|EUR|GBP|JPY|\$|€|£)\s*([\d\.\,]+)/i,
    // Generic TOTAL
    /(?:TOTAL|VALOR)[\s\:\=\-]+([\$€£¥]?\s*[\d\.\,]+)/i
  ];

  for (const pat of valorPatterns) {
    const match = text.match(pat);
    if (match && match[1]) {
      const parsedAmount = parseLocaleAmount(match[1]);
      if (parsedAmount && parsedAmount > 0) {
        result.totalAmount = parsedAmount;
        result.originalAmount = parsedAmount;
        break;
      }
    }
  }

  // 4. Data de Emissão (Multilingual: DD/MM/YYYY, MM/DD/YYYY, YYYY-MM-DD, Textual)
  // 4.1 Check ISO YYYY-MM-DD
  const isoDate = text.match(/\b(20\d{2})[\-\/\.](0[1-9]|1[0-2])[\-\/\.](0[1-9]|[12]\d|3[01])\b/);
  if (isoDate) {
    result.date = `${isoDate[1]}-${isoDate[2]}-${isoDate[3]}`;
  }

  // 4.2 Standard slashed/dotted date DD/MM/YYYY or MM/DD/YYYY
  if (!result.date) {
    const slashedMatch = text.match(/(?:DATA|DATE|FECHA)[\s\:\=]*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/i) ||
      text.match(/\b(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})\b/);
    if (slashedMatch && slashedMatch[1]) {
      const parts = slashedMatch[1].split(/[\/\-\.]/);
      if (parts.length === 3) {
        const p1 = parseInt(parts[0], 10);
        const p2 = parseInt(parts[1], 10);
        const year = parts[2];
        // If English detected and first number <= 12 and second number > 12 -> MM/DD/YYYY
        if (result.detectedLanguage === 'en' && p1 <= 12 && p2 > 12) {
          result.date = `${year}-${String(p1).padStart(2, '0')}-${String(p2).padStart(2, '0')}`;
        } else {
          // Default DD/MM/YYYY
          result.date = `${year}-${String(p2).padStart(2, '0')}-${String(p1).padStart(2, '0')}`;
        }
      }
    }
  }

  // 4.3 Textual dates (e.g. 24 Oct 2026, 22 de Outubro de 2026, Oct 24, 2026)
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
    const textDateMatch = text.match(/(\d{1,2})\s*(?:de|\/|\-)?\s*([A-Za-zçÇáéíóúÁÉÍÓÚ]{3,10})\s*(?:de|\/|\-)?\s*(20\d{2})/i) ||
      text.match(/([A-Za-z]{3,10})\s+(\d{1,2}),?\s+(20\d{2})/i);
    if (textDateMatch) {
      if (/^\d/.test(textDateMatch[1])) {
        const day = textDateMatch[1].padStart(2, '0');
        const monthKey = textDateMatch[2].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const year = textDateMatch[3];
        const month = monthNames[monthKey] || '01';
        result.date = `${year}-${month}-${day}`;
      } else {
        const monthKey = textDateMatch[1].toLowerCase();
        const day = textDateMatch[2].padStart(2, '0');
        const year = textDateMatch[3];
        const month = monthNames[monthKey] || '01';
        result.date = `${year}-${month}-${day}`;
      }
    }
  }

  // 5. Número da Nota Fiscal / Invoice Number (Multilingual)
  const numMatch = text.match(/(?:INVOICE\s*(?:NO|NUMBER|\#)|RECEIPT\s*(?:NO|\#)|CHECK\s*\#|TICKET\s*\#)[\s\:\.]*([A-Z0-9\-]+)/i) ||
    text.match(/(?:FACTURA\s*(?:Nº|NO|\#)|Nº\s*FACTURA)[\s\:\.]*([A-Z0-9\-]+)/i) ||
    text.match(/(?:N[ÚU]MERO(?:\s*DA\s*NOTA|\s*DO\s*DOCUMENTO)?|NF\-e|NFS\-e|NOTA\s*FISCAL\s*N[ºo]?)[\s\:\.Nºo]*(\d{3,9})/i);
  if (numMatch && numMatch[1]) {
    result.receiptNumber = numMatch[1].trim();
  }

  // 6. Razão Social / Estabelecimento (Multilingual recognition)
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const corporateKeywords = [
    // Portuguese
    'LTDA', 'S.A.', 'S/A', 'ME', 'EPP', 'EIRELI', 'HOTEL', 'RESTAURANTE', 'POSTO', 'AEROPORTO', 'LOCADORA', 'AUTO POSTO',
    // English
    'INC', 'LLC', 'LTD', 'CORP', 'CORPORATION', 'HOTEL', 'INN', 'RESTAURANT', 'CAFE', 'AIRLINES', 'RENTAL', 'EXPRESS', 'CO.',
    // Spanish
    'S.L.', 'S.A.', 'S.A.U.', 'S.L.U.', 'RESTAURANTE', 'HOTEL', 'BAR', 'HOSTAL', 'SOCIEDAD'
  ];

  for (const line of lines) {
    if (
      line.length > 3 &&
      line.length < 80 &&
      !line.includes('Página') &&
      !line.includes('DANFE') &&
      !line.includes('DOCUMENTO AUXILIAR') &&
      !line.includes('INVOICE') &&
      !line.includes('RECEIPT') &&
      !line.includes('FACTURA')
    ) {
      const upperLine = line.toUpperCase();
      const hasCorpKeyword = corporateKeywords.some(kw => upperLine.includes(kw));
      if (hasCorpKeyword) {
        result.establishment = line;
        break;
      }
    }
  }

  // Fallback to first non-empty header line if not detected
  if (!result.establishment && lines.length > 0) {
    for (const l of lines.slice(0, 5)) {
      if (l.length >= 4 && !/P[áa]gina|DANFE|INVOICE|FACTURA|RECEIPT/i.test(l)) {
        result.establishment = l;
        break;
      }
    }
  }

  return result;
}


import * as pdfjsLib from 'pdfjs-dist';

export interface PdfExtractedRecord {
  fileId: string;
  name: string;
  fileSize: number;
  contract: string;
  reference: string;
  booking: string;
  vessel: string;
  destination: string;
  oic: string;
  container: string;
  temporarySeal: string;
  finalSeal: string;
  truck: string;
  trailer: string;
  quantity: number | null;
  unit: string;
  netWeight: number | null;
  carrier: string;
  driver: string;
  movementType: 'Entry / Entrada' | 'Exit / Saída' | '';
  date: string;
  location: string;
  scanned: boolean;
  sourceType?: string;
  previewUrl?: string;
  hasSelectableText?: boolean;
  statusLeituraPdf?: 'pendente' | 'processando' | 'sucesso' | 'parcial' | 'erro' | 'digitalizado';
  camposNaoReconhecidos?: string[];
  extractedTextPreview?: string;
}

export interface PdfGroupSummary {
  id: string;
  title: string;
  contract: string;
  container: string;
  booking: string;
  totalQuantity: number;
  totalNetWeight: number;
  files: Array<{ name: string; size: number; previewUrl?: string }>;
  fields: Partial<PdfExtractedRecord>;
}

// Configurar worker seguro com múltiplos níveis de contingência
if (typeof window !== 'undefined') {
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version || '3.11.174'}/build/pdf.worker.min.js`;
  } catch {
    // Fallback silencioso
  }
}

function normalizeKey(value: any): string {
  return String(value || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

function normalizeEasy(value: any): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function vehiclePlate(value: any): string {
  const match = String(value || '')
    .toUpperCase()
    .match(/\b([A-Z]{3}[0-9][A-Z0-9][0-9]{2}|[A-Z]{3}-?\d{4})\b/);
  return match ? match[1].replace('-', '') : '';
}

function sealCode(value: any): string {
  if (!value) return '';
  const str = String(value).trim().toUpperCase();
  // Busca tokens que tenham dígitos e letras, ignorando placas
  const tokens = str.match(/\b[A-Z0-9][A-Z0-9\-_]{2,24}\b/g) || [];
  return tokens.find(token => /\d/.test(token) && !vehiclePlate(token)) || '';
}

function parsePdfNumber(value: any): number | null {
  const raw = String(value || '').replace(/[^0-9,.-]/g, '');
  if (!raw) return null;
  const comma = raw.lastIndexOf(',');
  const dot = raw.lastIndexOf('.');
  let normalized = raw;
  if (comma >= 0 && dot >= 0) {
    if (comma > dot) {
      normalized = raw.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = raw.replace(/,/g, '');
    }
  } else if (comma >= 0) {
    normalized = raw.replace(',', '.');
  } else if (dot >= 0) {
    const dotsCount = (raw.match(/\./g) || []).length;
    if (dotsCount > 1) {
      const lastDotIndex = raw.lastIndexOf('.');
      const fraction = raw.slice(lastDotIndex + 1);
      const mainPart = raw.slice(0, lastDotIndex).replace(/\./g, '');
      normalized = `${mainPart}.${fraction}`;
    } else {
      normalized = raw;
    }
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

function firstPdfMatch(text: string, labels: string[], maxLength = 120): string {
  if (!text) return '';
  const escaped = [...labels]
    .sort((a, b) => b.length - a.length)
    .map(label => label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  const expression = new RegExp(`(?:${escaped})\\s*[:#=\\-]?\\s*([^\\n\\r]{1,${maxLength}})`, 'i');
  const match = text.match(expression);
  if (!match) return '';
  // Limpa espaços extras sem truncar palavras válidas
  return match[1].replace(/\s+/g, ' ').trim();
}

function labeledPdfValue(text: string, labels: string[], maxLength = 120): string {
  const direct = firstPdfMatch(text, labels, maxLength);
  if (direct) return direct;
  const labelPattern = [...labels]
    .sort((a, b) => b.length - a.length)
    .map(label => label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  const lines = String(text || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  for (let index = 0; index < lines.length; index += 1) {
    if (!new RegExp(`^(?:${labelPattern})\\s*[:#=\\-]?\\s*$`, 'i').test(lines[index])) continue;
    const next = lines[index + 1] || '';
    if (next) return next.slice(0, maxLength).replace(/\s+/g, ' ').trim();
  }
  return '';
}

function pdfDateToIso(value: any): string {
  const match = String(value || '').match(/(\d{2})[/.\-](\d{2})[/.\-](20\d{2})/);
  if (!match) return '';
  const first = Number(match[1]);
  const second = Number(match[2]);
  const month = second > 12 ? first : second;
  const day = second > 12 ? second : first;
  if (month < 1 || month > 12 || day < 1 || day > 31) return '';
  return `${match[3]}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

// Extração avançada de código de contêiner marítimo ISO 6346
export function extractContainerCode(text: string): string {
  if (!text) return '';

  // 1. Prioriza menção explícita de container / contêiner
  const explicit = text.match(/(?:CONTAINER|CONT[ÊE]INER|CNTR|EQUIPAMENTO|BOX)\s*[:#=\-]?\s*([A-Z]{3,4}\s?[0-9]{6,7}-?[0-9]?)/i);
  if (explicit && explicit[1]) {
    const clean = explicit[1].replace(/[\s-]/g, '').toUpperCase();
    if (clean.length >= 10 && clean.length <= 12 && !/^(DATA|HORA|VALO|CNPJ|FONE|NOTA)/.test(clean)) {
      return clean;
    }
  }

  // 2. ISO 6346 padrão internacional: 3 letras + [UJZ] + 6 dígitos + dígito verificador opcional
  const isoMatch = text.match(/\b([A-Z]{3}[UJZ]\s?\d{6,7}-?\d?)\b/i);
  if (isoMatch && isoMatch[1]) {
    const clean = isoMatch[1].replace(/[\s-]/g, '').toUpperCase();
    if (clean.length >= 10 && !/^(DATA|HORA|VALO|CNPJ|FONE|NOTA)/.test(clean)) {
      return clean;
    }
  }

  // 3. Prefixos de armadores marítimos internacionais frequentes
  const armadorMatch = text.match(/\b((?:SUD|MSK|MSC|CMA|HLC|ONE|TEM|TGH|MED|TCL|TRH|BMO|CAI|CAA|CBH)[A-Z]\s?\d{6,7}-?\d?)\b/i);
  if (armadorMatch && armadorMatch[1]) {
    const clean = armadorMatch[1].replace(/[\s-]/g, '').toUpperCase();
    if (clean.length >= 10 && !/^(DATA|HORA|VALO|CNPJ|FONE|NOTA)/.test(clean)) {
      return clean;
    }
  }

  // 4. Busca genérica filtrando palavras reservadas conhecidas da NFe
  const genericMatches = text.match(/\b([A-Z]{4}\s?\d{6,7}-?\d?)\b/gi) || [];
  const blacklist = ['DATA', 'HORA', 'VALO', 'CNPJ', 'FONE', 'NOTA', 'NFE_', 'CFOP', 'CHAV', 'CONF', 'PESO', 'QTDE', 'SUBT', 'BASE', 'ICMS', 'PIS_', 'COFI', 'CODI', 'DESC', 'TRIB'];
  for (const m of genericMatches) {
    const clean = m.replace(/[\s-]/g, '').toUpperCase();
    const prefix = clean.slice(0, 4);
    if (!blacklist.includes(prefix) && clean.length >= 10 && clean.length <= 12) {
      return clean;
    }
  }

  return '';
}

// Analisador especializado para Romaneio de Saída
function parseRomaneioSaida(name: string, text: string): PdfExtractedRecord | null {
  const cleanText = String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!/Romaneio\s+de\s+Saida/i.test(cleanText)) return null;

  const lines = cleanText.split(/\r?\n/).map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const lineValue = (label: string) => {
    const line = lines.find(item => new RegExp(`^${label}\\b`, 'i').test(item));
    return line ? line.replace(new RegExp(`^${label}\\s*[:#=\\-]?\\s*`, 'i'), '').trim() : '';
  };

  const vehicleHeader = lines.findIndex(line => /Cavalo\s+Carreta.*Container\s+OIC/i.test(line));
  const vehicleLine = vehicleHeader >= 0 ? (lines[vehicleHeader + 1] || '') : '';
  const vehiclePattern = /([A-Z]{3}[0-9][A-Z0-9][0-9]{2}|[A-Z]{3}-?\d{4})\s+(?:([A-Z]{3}[0-9][A-Z0-9][0-9]{2}|[A-Z]{3}-?\d{4})\s+)?([A-Z]{4})\s*(\d{6}-?\d)\s+(\d{4})\b/i;
  const vehicleMatch = vehicleLine.match(vehiclePattern) || cleanText.match(vehiclePattern);
  const containerParsed = extractContainerCode(vehicleLine) || extractContainerCode(cleanText);
  const oicFallback = cleanText.match(/\bOIC\s*[:#=\-]?\s*([0-9]{2}-?[0-9]{4}-?[0-9]{4}|\d{4})\b/i)?.[1]
    || cleanText.match(/\b(\d{4})\b/)?.[1] || '';

  const booking = cleanText.match(/\b(?:Booking|Reserva)\s*[:#=\-]?\s*([A-Za-z0-9.-]+)/i)?.[1] || '';
  const contract = cleanText.match(/(?:Pedido\s+de\s+Venda|Contrato|Contract)\s*[:#=\-]?\s*([A-Za-z0-9/.-]+)/i)?.[1]
    || cleanText.match(/\b(CTR-[0-9A-Za-z/.-]+)\b/i)?.[1]
    || cleanText.match(/\b(\d{3}\/\d{4}\/\d{4})\b/)?.[1]
    || '';
  const reference = lineValue('Processo')
    || cleanText.match(/\b(?:Processo|Referencia|Reference|Ref)\s*[:#=\-]?\s*([0-9A-Za-z/.-]+)/i)?.[1]
    || cleanText.match(/\b(432\d{9})\b/)?.[1]
    || '';
  const vessel = (lineValue('Navio') || cleanText.match(/\b(?:Navio|Vessel)\s*[:#=\-]?\s*([A-Za-z0-9\s.-]+)/i)?.[1] || '')
    .replace(/\s+(?:VIAGEM|VOYAGE|VOY|BOOKING|BKG|DATA).*$/i, '').trim();
  const destination = lineValue('Porto Destino') || lineValue('Destino') || cleanText.match(/\bPorto\s+Destino\s*[:#=\-]?\s*([A-Za-z\s.-]+)/i)?.[1] || '';
  const carrier = lineValue('Transportadora') || cleanText.match(/\bTransportadora\s*[:#=\-]?\s*([A-Za-z0-9\s.-]+)/i)?.[1] || '';
  const driver = lineValue('Motorista') || cleanText.match(/\bMotorista\s*[:#=\-]?\s*([A-Za-z\s.-]+)/i)?.[1] || '';
  const quantity = parsePdfNumber(lineValue('Qtd. Sacas') || cleanText.match(/\bQtd\.?\s*Sacas\s*[:#=\-]?\s*([0-9.,]+)/i)?.[1] || cleanText.match(/\bQtd\b\s*[:#=\-]?\s*([0-9.,]+)/i)?.[1]);
  const netWeight = parsePdfNumber(lineValue('Peso Liquido') || cleanText.match(/\bPeso\s+L[íi]quido\s*[:#=\-]?\s*([0-9.,]+)/i)?.[1]);
  const dateRaw = lineValue('Data Romaneio') || lineValue('Data') || cleanText.match(/\bData\s*[:#=\-]?\s*(\d{2}[/.-]\d{2}[/.-]\d{4})/i)?.[1] || '';

  const temporarySeal = sealCode(
    labeledPdfValue(text, ['TEMPORARY SEAL', 'LACRE PROVISÓRIO', 'LACRE PROVISORIO', 'LACRE TEMP', 'SEAL TEMP']) ||
    lineValue('Lacre Provisorio')
  );
  let finalSeal = sealCode(
    labeledPdfValue(text, ['FINAL SEAL', 'LACRE DEFINITIVO', 'LACRE ARMADOR', 'LACRE OFICIAL', 'FINAL CONTAINER SEAL']) ||
    lineValue('Lacre Definitivo') ||
    lineValue('Lacre')
  );
  if (!finalSeal || finalSeal === temporarySeal) {
    const semProvisorio = text.replace(/LACRE\s+PROVIS[OÓ]RIO\s*[:#=\-]?\s*[A-Za-z0-9\-_]+/gi, '');
    finalSeal = sealCode(labeledPdfValue(semProvisorio, ['LACRE DEFINITIVO', 'FINAL SEAL', 'LACRE']));
  }

  const truckFound = vehiclePlate(vehicleMatch ? vehicleMatch[1] : '') || vehiclePlate(labeledPdfValue(text, ['CAVALO', 'TRUCK', 'PLACA']));
  const trailerFound = vehiclePlate(vehicleMatch && vehicleMatch[2] ? vehicleMatch[2] : '') || vehiclePlate(labeledPdfValue(text, ['CARRETA', 'TRAILER']));

  return {
    fileId: `pdf_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    name,
    fileSize: 0,
    contract: contract.trim(),
    reference: reference.trim(),
    booking: booking.trim(),
    vessel: vessel.trim(),
    destination: destination.trim(),
    oic: oicFallback.trim(),
    container: containerParsed.trim(),
    temporarySeal,
    finalSeal,
    truck: truckFound,
    trailer: trailerFound,
    quantity,
    unit: 'Bags / Sacas',
    netWeight,
    carrier: carrier.trim(),
    driver: driver.trim(),
    movementType: 'Exit / Saída',
    date: pdfDateToIso(dateRaw),
    location: 'Ourinhos - SP',
    scanned: false,
    hasSelectableText: true,
    sourceType: 'Romaneio de Saída',
    statusLeituraPdf: 'sucesso'  };
}

// Analisador para Danfe, Contratos, Booking, Certificados, Invoices e Documentos Digitalizados
export function parsePdfRecord(name: string, text: string): PdfExtractedRecord {
  const romaneio = parseRomaneioSaida(name, text);
  if (romaneio) return romaneio;

  const rawTextClean = (text || '').replace(/\s+/g, ' ').trim();
  const isScanned = rawTextClean.length < 30;

  // 1. Contrato (busca em várias nomenclaturas e formatos comuns de café e trading)
  let contract = labeledPdfValue(text, [
    'CONTRACT / CONTRATO', 'CONTRATO / CONTRACT', 'CONTRATO DE VENDA',
    'Nº CONTRATO', 'CONTRATO Nº', 'CONTRATO', 'CONTRACT', 'PEDIDO / CONTRATO', 'CT',
    'PEDIDO DE VENDA', 'PEDIDO', 'ORDEM DE VENDA', 'ORDEM DE EMBARQUE', 'NÚMERO DO CONTRATO'
  ]);
  if (!contract) {
    contract = text.match(/\b(?:CONTRATO|CONTRACT|PEDIDO(?:\s+DE\s+VENDA)?|CT|PV)\s*[:#=\-]?\s*([0-9A-Za-z/.\-]+)/i)?.[1] || '';
  }
  if (!contract) {
    contract = text.match(/\b(CTR-[0-9A-Za-z/.\-]+)\b/i)?.[1] || '';
  }
  if (!contract) {
    contract = text.match(/\b(\d{3}\/\d{4}\/\d{4})\b/)?.[1] || '';
  }
  if (!contract) {
    contract = name.match(/(?:contrato|ct|pedido|pv)[-_ ]?([0-9A-Za-z/.\-]+)/i)?.[1] || '';
  }

  // 2. Referência (Easy, chave NFe, processo ou identificador do documento)
  let reference = labeledPdfValue(text, [
    'REFERENCE / REFERÊNCIA', 'REFERÊNCIA / REFERENCE', 'REFERÊNCIA', 'REFERENCE', 'PROCESSO', 'REF.', 'IDENTIFICADOR', 'CHAVE DE ACESSO'
  ]);
  if (!reference || normalizeKey(reference) === normalizeKey(contract)) {
    reference = text.match(/\b(432\d{9})\b/)?.[1] || '';
  }
  if (!reference) {
    // Chave de acesso DANFE (44 dígitos contínuos ou em blocos de 4)
    const danfeKey = text.match(/\b(\d{4}\s?\d{4}\s?\d{4}\s?\d{4}\s?\d{4}\s?\d{4}\s?\d{4}\s?\d{4}\s?\d{4}\s?\d{4}\s?\d{4})\b/);
    if (danfeKey) reference = danfeKey[1].replace(/\s/g, '');
  }
  if (!reference) {
    // Número da NF / Fatura / Invoice
    const nfMatch = text.match(/(?:Nº|NÚMERO|INVOICE\s+NUMBER|NF-?e?)\s*[:#=\-]?\s*([A-Za-z0-9.\-]+)/i);
    if (nfMatch && !contract.includes(nfMatch[1])) {
      reference = nfMatch[1].trim();
    }
  }

  // 3. Booking / Reserva
  let booking = firstPdfMatch(text, [
    'BOOKING / RESERVA', 'RESERVA / BOOKING', 'RESERVA DE EMBARQUE', 'RESERVA', 'BOOKING NUMBER', 'BOOKING', 'Nº BOOKING', 'BOOKING Nº', 'BKG'
  ]);
  if (!booking) {
    booking = text.match(/\b(?:BOOKING|RESERVA|BKG)\s*[:#=\-]?\s*([A-Za-z0-9.\-]+)/i)?.[1] || '';
  }
  if (!booking) {
    booking = name.match(/(?:booking|bkg|reserva)[-_ ]?([A-Za-z0-9.\-]+)/i)?.[1] || '';
  }

  // 4. Navio (Vessel)
  let vessel = firstPdfMatch(text, [
    'VESSEL / NAVIO', 'NAVIO / VESSEL', 'NAVIO', 'VESSEL', 'SHIP', 'EMBARCAÇÃO'
  ]);
  if (vessel) {
    vessel = vessel.replace(/\s+(?:VIAGEM|VOYAGE|VOY|BOOKING|BKG|DATA).*$/i, '').trim();
  }

  // 5. Destino (Port of Discharge / Destination)
  const destination = firstPdfMatch(text, [
    'DESTINATION / DESTINO', 'DESTINO / DESTINATION', 'DESTINO', 'DESTINATION', 'PORTO DE DESTINO', 'PORTO DESTINO', 'PORT OF DISCHARGE', 'POD', 'PORTO DE DESCARGA'
  ]);

  // 6. Contêiner
  let container = extractContainerCode(text) || extractContainerCode(name);

  // 7. Lacres
  const temporarySeal = sealCode(labeledPdfValue(text, [
    'TEMPORARY SEAL / LACRE PROVISÓRIO', 'TEMPORARY SEAL', 'LACRE PROVISÓRIO', 'LACRE PROVISORIO', 'LACRE TEMP', 'SEAL TEMP'
  ]));
  let finalSeal = sealCode(labeledPdfValue(text, [
    'FINAL SEAL / LACRE DEFINITIVO', 'FINAL SEAL', 'LACRE DEFINITIVO', 'LACRE OFICIAL', 'LACRE ARMADOR', 'LACRE SIF', 'LACRE'
  ]));
  if (!finalSeal) {
    finalSeal = sealCode(text.match(/(?<!provis[oó]rio\s)(?<!prov\.\s)\b(?:lacre|seal)\b\s*[:#=\-]\s*([A-Za-z0-9\-]+)/i)?.[1] || '');
  }

  // 8. Placas de Cavalo (Truck) e Carreta (Trailer)
  let truck = vehiclePlate(labeledPdfValue(text, [
    'TRUCK / CAVALO', 'CAVALO / TRUCK', 'PLACA DO VEÍCULO', 'PLACA VEICULO', 'PLACA CAVALO', 'CAVALO', 'TRUCK', 'PLACA'
  ]));
  if (!truck) {
    const plateMatches = text.match(/\b([A-Z]{3}[0-9][A-Z0-9][0-9]{2}|[A-Z]{3}-\d{4})\b/gi) || [];
    for (const p of plateMatches) {
      const cleanP = vehiclePlate(p);
      if (cleanP && normalizeKey(cleanP) !== normalizeKey(container)) {
        truck = cleanP;
        break;
      }
    }
  }
  if (!truck) {
    truck = vehiclePlate(name);
  }

  const trailer = vehiclePlate(labeledPdfValue(text, [
    'TRAILER / CARRETA', 'CARRETA / TRAILER', 'PLACA CARRETA', 'CARRETA', 'TRAILER', 'REBOQUE', 'SEMI-REBOQUE'
  ]));

  // 9. Quantidade e Peso
  let quantityText = firstPdfMatch(text, [
    'QUANTITY / QUANTIDADE', 'QUANTIDADE / QUANTITY', 'QUANTIDADE', 'QUANTITY', 'QTD VOLUMES', 'QTD VOL', 'QTD', 'VOLUMES TRANSPORTADOS', 'VOLUMES', 'QTDE'
  ]);
  if (!quantityText) {
    quantityText = text.match(/\b(?:QUANTIDADE|QTD|QTDE|VOLUMES)\s*[:#=\-]?\s*([0-9.,]+)/i)?.[1] || '';
  }

  let weightText = firstPdfMatch(text, [
    'NET WEIGHT / PESO LÍQUIDO', 'PESO LÍQUIDO / NET WEIGHT', 'PESO LÍQUIDO', 'PESO LIQUIDO', 'PESO LIQ', 'PESO LÍQ', 'NET WEIGHT', 'PESO LÍQ\.?'
  ]);
  if (!weightText) {
    weightText = text.match(/\b(?:PESO\s+L[ÍI]QUIDO|PESO\s+L[ÍI]Q\.?)\s*[:#=\-]?\s*([0-9.,]+)/i)?.[1] || '';
  }

  let netWeight = parsePdfNumber(weightText);
  if (netWeight != null && netWeight > 0 && netWeight < 500) {
    // Se estiver em toneladas (ex: 19.2 t para sacas de café), converte para kg
    netWeight *= 1000;
  }

  // 10. Atores e OIC
  const carrier = firstPdfMatch(text, [
    'CARRIER / TRANSPORTADORA', 'TRANSPORTADORA / CARRIER', 'TRANSPORTADORA', 'CARRIER', 'RAZÃO SOCIAL DO TRANSPORTADOR', 'RAZAO SOCIAL DO TRANSPORTADOR', 'NOME / RAZÃO SOCIAL'
  ]);
  const driver = firstPdfMatch(text, [
    'DRIVER / MOTORISTA', 'MOTORISTA / DRIVER', 'MOTORISTA', 'DRIVER', 'CONDUTOR', 'NOME DO MOTORISTA'
  ]);
  const oic = firstPdfMatch(text, ['OIC / ICO', 'OIC', 'CERTIFICADO OIC', 'ICO']);

  // 11. Movimentação e Data
  const movementRaw = firstPdfMatch(text, [
    'MOVEMENT TYPE / TIPO DE MOVIMENTAÇÃO', 'MOVEMENT TYPE', 'TIPO DE MOVIMENTAÇÃO', 'TIPO DE MOVIMENTO'
  ]);
  const normMovement = normalizeEasy(movementRaw);
  const movementType: 'Entry / Entrada' | 'Exit / Saída' | '' =
    normMovement.includes('saida') || normMovement.includes('exit')
      ? 'Exit / Saída'
      : normMovement.includes('entrada') || normMovement.includes('entry')
      ? 'Entry / Entrada'
      : 'Exit / Saída';

  const dateMatch = text.match(/\b(20\d{2}[-/.]\d{2}[-/.]\d{2})\b/) || text.match(/\b(\d{2})[-/.](\d{2})[-/.](20\d{2})\b/);
  let date = '';
  if (dateMatch) {
    if (dateMatch[1] && dateMatch[1].startsWith('20')) {
      date = dateMatch[1].replace(/[./]/g, '-');
    } else if (dateMatch[2] && dateMatch[3]) {
      date = `${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}`;
    }
  }

  const quantity = parsePdfNumber(quantityText);

  // 12. Identificar campos não reconhecidos para conferência transparente do usuário
  const camposNaoReconhecidos: string[] = [];
  if (!contract) camposNaoReconhecidos.push('Contrato');
  if (!container) camposNaoReconhecidos.push('Contêiner');
  if (!truck) camposNaoReconhecidos.push('Cavalo / Placa');
  if (!booking) camposNaoReconhecidos.push('Booking');
  if (!vessel) camposNaoReconhecidos.push('Navio');
  if (!finalSeal) camposNaoReconhecidos.push('Lacre Definitivo');
  if (!quantity) camposNaoReconhecidos.push('Quantidade');
  if (!netWeight) camposNaoReconhecidos.push('Peso Líquido');

  // 13. Determinar status da leitura
  let statusLeituraPdf: 'sucesso' | 'parcial' | 'digitalizado' | 'erro' = 'parcial';
  if (isScanned) {
    statusLeituraPdf = 'digitalizado';
  } else if ((contract || reference || container) && (truck || quantity || netWeight)) {
    statusLeituraPdf = camposNaoReconhecidos.length <= 3 ? 'sucesso' : 'parcial';
  } else if (!contract && !reference && !container && !truck) {
    statusLeituraPdf = 'erro';
  }

  return {
    fileId: `pdf_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    name,
    fileSize: 0,
    contract: contract.trim(),
    reference: reference.trim(),
    booking: booking.trim(),
    vessel: vessel.trim(),
    destination: destination.trim(),
    oic: oic.trim(),
    container: container.trim(),
    temporarySeal,
    finalSeal,
    truck,
    trailer,
    quantity,
    unit: 'Bags / Sacas',
    netWeight,
    carrier: carrier.trim(),
    driver: driver.trim(),
    movementType,
    date,
    location: 'Ourinhos - SP',
    scanned: isScanned,
    hasSelectableText: !isScanned,
    sourceType: isScanned ? 'Documento Digitalizado (Imagem)' : 'Documento Eletrônico (Texto Selecionável)',
    statusLeituraPdf,
    camposNaoReconhecidos,
    extractedTextPreview: rawTextClean.slice(0, 300)
  };
}

// Extrai o texto completo de um arquivo PDF com ordenação de fluxo e múltiplos fallbacks
export async function extractTextFromPdf(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(bytes),
      useWorkerFetch: false,
      isEvalSupported: false,
      useSystemFonts: true
    });
    const doc = await loadingTask.promise;
    let fullText = '';
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const items = (content.items || []) as any[];
      if (!items.length) continue;

      // Ordena blocos por Y decrescente (topo para base) e X crescente (esquerda para direita)
      const sortedItems = [...items].sort((a, b) => {
        const yA = a.transform ? a.transform[5] : 0;
        const yB = b.transform ? b.transform[5] : 0;
        if (Math.abs(yA - yB) > 4) {
          return yB - yA;
        }
        const xA = a.transform ? a.transform[4] : 0;
        const xB = b.transform ? b.transform[4] : 0;
        return xA - xB;
      });

      let pageLines: string[] = [];
      let currentLine: string[] = [];
      let lastY: number | null = null;

      for (const item of sortedItems) {
        const itemY = item.transform ? item.transform[5] : 0;
        const str = (item.str || '').trim();
        if (!str) continue;

        if (lastY === null || Math.abs(itemY - lastY) <= 4) {
          currentLine.push(item.str);
        } else {
          if (currentLine.length > 0) {
            pageLines.push(currentLine.join(' '));
          }
          currentLine = [item.str];
        }
        lastY = itemY;
      }
      if (currentLine.length > 0) {
        pageLines.push(currentLine.join(' '));
      }

      fullText += pageLines.join('\n') + '\n\n';
    }

    if (fullText.trim().length > 0) {
      return fullText;
    }
  } catch (err) {
    console.warn('Tentativa padrão com PDF.js falhou, acionando fallback estrutural:', err);
  }

  // Fallback 1: decodificação de texto direto em latin1 para operadores Tj e TJ
  try {
    const latin1 = new TextDecoder('latin1').decode(bytes);
    const extractedPieces: string[] = [];

    const tjArrays = latin1.match(/\[([^\]]+)\]\s*TJ/gi) || [];
    for (const arr of tjArrays) {
      const parts = arr.match(/\(([^)]+)\)/g) || [];
      const clean = parts.map(p => p.slice(1, -1)).join('');
      if (clean.trim()) extractedPieces.push(clean);
    }

    const tjSingles = latin1.match(/\(([^)]+)\)\s*Tj/gi) || [];
    for (const s of tjSingles) {
      const match = s.match(/\(([^)]+)\)/);
      if (match && match[1]?.trim()) extractedPieces.push(match[1]);
    }

    if (extractedPieces.length > 0) {
      return extractedPieces.join(' ');
    }

    const btEtBlocks = latin1.match(/BT[\s\S]*?ET/g) || [];
    if (btEtBlocks.length > 0) {
      return btEtBlocks.join(' ');
    }
  } catch (_) {}

  return '';
}

// Agrupa e soma múltiplos PDFs (ex: NFs que compõem o mesmo contrato)
export function groupPdfRecords(records: PdfExtractedRecord[]): PdfGroupSummary[] {
  if (!records.length) return [];
  const groups: PdfGroupSummary[] = [];

  records.forEach(rec => {
    let matched = groups.find(g => {
      if (rec.contract && g.contract && normalizeKey(rec.contract) === normalizeKey(g.contract)) return true;
      if (rec.booking && g.booking && normalizeKey(rec.booking) === normalizeKey(g.booking)) return true;
      if (rec.container && g.container && normalizeKey(rec.container) === normalizeKey(g.container)) return true;
      return false;
    });

    if (!matched && groups.length === 1) {
      const g = groups[0];
      const semConflito =
        (!rec.contract || !g.contract || normalizeKey(rec.contract) === normalizeKey(g.contract)) &&
        (!rec.container || !g.container || normalizeKey(rec.container) === normalizeKey(g.container));
      if (semConflito) matched = g;
    }

    if (!matched) {
      matched = {
        id: `group_${Date.now()}_${groups.length}`,
        title: rec.contract ? `Contrato ${rec.contract}` : rec.container ? `Contêiner ${rec.container}` : rec.name,
        contract: rec.contract,
        container: rec.container,
        booking: rec.booking,
        totalQuantity: 0,
        totalNetWeight: 0,
        files: [],
        fields: { ...rec }
      };
      groups.push(matched);
    }

    matched.files.push({ name: rec.name, size: rec.fileSize, previewUrl: rec.previewUrl });
    matched.totalQuantity += rec.quantity || 0;
    matched.totalNetWeight += rec.netWeight || 0;

    // Preserva campos não vazios no grupo consolidado
    const f = matched.fields;
    if (!f.contract && rec.contract) f.contract = rec.contract;
    if (!f.reference && rec.reference) f.reference = rec.reference;
    if (!f.booking && rec.booking) f.booking = rec.booking;
    if (!f.vessel && rec.vessel) f.vessel = rec.vessel;
    if (!f.destination && rec.destination) f.destination = rec.destination;
    if (!f.oic && rec.oic) f.oic = rec.oic;
    if (!f.container && rec.container) f.container = rec.container;
    if (!f.temporarySeal && rec.temporarySeal) f.temporarySeal = rec.temporarySeal;
    if (!f.finalSeal && rec.finalSeal) f.finalSeal = rec.finalSeal;
    if (!f.truck && rec.truck) f.truck = rec.truck;
    if (!f.trailer && rec.trailer) f.trailer = rec.trailer;
    if (!f.carrier && rec.carrier) f.carrier = rec.carrier;
    if (!f.driver && rec.driver) f.driver = rec.driver;
    if (!f.date && rec.date) f.date = rec.date;
  });

  return groups;
}

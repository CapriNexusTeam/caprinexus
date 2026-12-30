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
  truck: string;      // Cavalo mecânico / Unidade tratora
  trailer: string;    // Carreta / Truck / Implemento
  biTrem?: string;    // Bi-Trem
  quantity: number | null;
  unit: string;
  netWeight: number | null;       // Peso Líquido do Café (kg)
  grossWeight?: number | null;    // Peso Bruto Apurado (kg)
  packagingWeight?: number | null;// Peso das Embalagens (kg)
  averageWeight?: number | null;  // Média de Peso
  carrier: string;
  driver: string;
  driverCpf?: string;
  movementType: 'Entry / Entrada' | 'Exit / Saída' | '';
  date: string;
  location: string;
  scanned: boolean;
  sourceType?: string;
  previewUrl?: string;
  pdfBase64?: string;
  hasSelectableText?: boolean;
  statusLeituraPdf?: 'pendente' | 'processando' | 'sucesso' | 'parcial' | 'erro' | 'digitalizado';
  camposNaoReconhecidos?: string[];
  extractedTextPreview?: string;
  numeroRomaneio?: string;
  tipoEmbalagem?: string;
  qtdEmbalagens?: number | null;
  client?: string;
  depositante?: string;
  checkerName?: string;
}

export interface PdfFileDetail {
  name: string;
  size: number;
  previewUrl?: string;
  base64?: string;
  quantity?: number;
  netWeight?: number;
  grossWeight?: number;
  packagingWeight?: number;
}

export interface PdfGroupSummary {
  id: string;
  title: string;
  contract: string;
  container: string;
  booking: string;
  totalQuantity: number;
  totalNetWeight: number;
  totalGrossWeight: number;
  totalPackagingWeight: number;
  files: PdfFileDetail[];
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

export function normalizeKey(value: any): string {
  return String(value || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

export function normalizeEasy(value: any): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Validação e formatação de placa veicular brasileira (Mercosul ou Padrão Antigo)
 */
export function vehiclePlate(value: any, _context?: string): string {
  if (!value) return '';
  const str = String(value)
    .toUpperCase()
    .replace(/([^A-Z0-9]|^)([A-Z]{3})\s+([0-9][A-Z][0-9]{2}|[0-9]{4})(?![A-Z0-9])/g, '$1$2$3')
    .replace(/[^A-Z0-9-\s]/g, ' ');
  // Padrão Mercosul: 3 letras, 1 dígito, 1 letra, 2 dígitos (ex: QUO3H96, ABC1D23)
  // Padrão Antigo: 3 letras, 4 dígitos com ou sem hífen (ex: DSL0862, EYR8471, ABC1234)
  const match = str.match(/\b([A-Z]{3}-?[0-9][A-Z][0-9]{2}|[A-Z]{3}-?[0-9]{4})\b/);
  if (!match) return '';
  const clean = match[1].replace('-', '');

  // Rejeita tokens com prefixos de documentos fiscais, contratos e identificadores comerciais
  const prefixo3 = clean.slice(0, 3);
  const blacklistPrefix = ['CTR', 'NFE', 'VAL', 'QTD', 'PES', 'DAN', 'REF', 'PED', 'BKG', 'ANO', 'DOC', 'NUM', 'CEP', 'OIC', 'COD', 'NOT', 'PIS', 'COF', 'ICM', 'TAR', 'APU'];
  if (blacklistPrefix.includes(prefixo3)) return '';

  // Se os 4 dígitos forem ano recente (ex: CTR-2026, REF-2026), não é placa
  const sufixo4 = clean.slice(3);
  if (/^20(2[0-9]|3[0-5])$/.test(sufixo4)) {
    if (['CTR', 'CON', 'ANO', 'REF', 'MOD', 'DOC', 'PED'].includes(prefixo3)) return '';
  }

  return clean;
}

/**
 * Extrai todas as placas veiculares válidas distintas encontradas em um texto
 */
export function extractAllPlates(text: string): string[] {
  if (!text) return [];
  // Remove menções de contratos CTR-XXXX para não poluir detecção de placas
  const sanitizado = String(text).replace(/CTR-\s*\d{4}/gi, '');
  const matches = sanitizado.toUpperCase().match(/\b([A-Z]{3}-?[0-9][A-Z][0-9]{2}|[A-Z]{3}-?[0-9]{4})\b/g) || [];
  const plates: string[] = [];
  const seen = new Set<string>();
  for (const m of matches) {
    const clean = vehiclePlate(m);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      plates.push(clean);
    }
  }
  return plates;
}

/**
 * Extração de lacres marítimos e de segurança
 */
export function extractOicCode(text: string): string {
  if (!text) return '';
  const labels = [
    'OIC / ICO',
    'ICO / OIC',
    'CERTIFICADO OIC',
    'REF. OIC',
    'REF OIC',
    'OIC Nº',
    'OIC NO',
    'O.I.C.',
    'ORDEM DE INSTRUÇÃO',
    'ORDEM DE INSTRUCAO',
    'OIC',
    'ICO'
  ];
  const escaped = labels
    .sort((a, b) => b.length - a.length)
    .map(l => l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  const sameLineRegex = new RegExp(
    `(?:^|[^A-Z0-9À-ÿ])(?:${escaped})(?![A-Z0-9À-ÿ])\\s*[:#=\\-]?\\s*([^\\n\\r]{1,120})`,
    'i'
  );
  let candidate = text.match(sameLineRegex)?.[1]?.replace(/\s+/g, ' ').trim() || '';

  // Suporta rótulo em uma linha e o código OIC na linha seguinte
  if (!candidate || !/\d/.test(candidate)) {
    const lines = String(text).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const lineOnlyRegex = new RegExp(`^(?:${escaped})\\s*[:#=\\-]?\\s*$`, 'i');
    for (let i = 0; i < lines.length; i += 1) {
      if (lineOnlyRegex.test(lines[i]) && lines[i + 1]) {
        candidate = lines[i + 1].slice(0, 120).replace(/\s+/g, ' ').trim();
        break;
      }
    }
  }

  if (!candidate) return '';
  const clean = candidate.replace(/\s+(?:NAVIO|BOOKING|DATA|CONTAINER|LACRE|CAVALO|CARRETA|DESTINO).*$/i, '').trim();
  const codeMatch =
    clean.match(/(?:OIC[\s\-/]*)?(\d{2,4}[\/.\-]\d{2,6}[\/.\-]\d{2,4})/i) ||
    clean.match(/([A-Z0-9][A-Z0-9\/.\-]{2,23})/i);
  if (!codeMatch) return '';
  const token = (codeMatch[1] || codeMatch[0]).toUpperCase();
  if (!/\d/.test(token)) return '';
  if (/^(?:ICO|OIC|CERTIFICADO|REF|N[º°O]?)$/i.test(token)) return '';
  return token;
}

export function extractFinalSealCode(text: string, temporarySeal?: string): string {
  if (!text) return '';
  const excluded = (temporarySeal || '').trim().toUpperCase();
  const isValidSeal = (token: string): boolean => {
    if (!/\d/.test(token)) return false;
    if (vehiclePlate(token)) return false;
    if (/^\d{13,}$/.test(token.replace(/[-_]/g, ''))) return false;
    if (excluded && token === excluded) return false;
    if (/^(?:TEMP|PROV)/i.test(token)) return false;
    return true;
  };
  const pickToken = (raw: string): string => {
    if (!raw) return '';
    const compact = String(raw).trim().toUpperCase().replace(/([A-Z]{1,4})\s+(\d{4,10})/g, '$1$2');
    const tokens = compact.match(/[A-Z0-9][A-Z0-9\-_]{2,24}/g) || [];
    return tokens.find(isValidSeal) || '';
  };

  // 1. Prioridade estrita para rótulos explícitos de Lacre Definitivo / Oficial
  const explicitRaw = labeledPdfValue(text, [
    'FINAL SEAL / LACRE DEFINITIVO',
    'LACRE DEFINITIVO / FINAL SEAL',
    'FINAL SEAL',
    'LACRE DEFINITIVO',
    'LACRE FINAL',
    'LACRE OFICIAL',
    'LACRE ARMADOR',
    'LACRE SIF'
  ]);
  const explicitSeal = pickToken(explicitRaw);
  if (explicitSeal) return explicitSeal;

  // 2. Fallback para LACRE genérico, ignorando linhas de Lacre Provisório e chaves de NF
  const genericMatch = text.match(/(?<!provis[oó]rio\s*:?\s*)(?<!prov\.?\s*:?\s*)(?<!temp\.?\s*:?\s*)(?:^|[^A-Z0-9])(?:lacre|seal)\s*[:#=\-]\s*([A-Za-z0-9\-_]{3,24})/i);
  if (genericMatch?.[1]) {
    const candidate = pickToken(genericMatch[1]);
    if (candidate) return candidate;
  }
  return '';
}

export function sealCode(value: any): string {
  if (!value) return '';
  const str = String(value).trim().toUpperCase();
  const tokens = str.match(/\b[A-Z0-9][A-Z0-9\-_]{2,24}\b/g) || [];
  return tokens.find(token => /\d/.test(token) && !vehiclePlate(token)) || '';
}

/**
 * Conversão de número em formato brasileiro (ex: 19.276,80 ou 76,80) ou internacional
 */
export function parsePdfNumber(value: any): number | null {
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

export function firstPdfMatch(text: string, labels: string[], maxLength = 120): string {
  if (!text) return '';
  const escaped = [...labels]
    .sort((a, b) => b.length - a.length)
    .map(label => label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  const expression = new RegExp(`(?:${escaped})\\s*[:#=\\-]?\\s*([^\\n\\r]{1,${maxLength}})`, 'i');
  const match = text.match(expression);
  if (!match) return '';
  return match[1].replace(/\s+/g, ' ').trim();
}

export function labeledPdfValue(text: string, labels: string[], maxLength = 120): string {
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

export function pdfDateToIso(value: any): string {
  if (!value) return '';
  // Suporte a dd/mm/aaaa ou mm/dd/aaaa (como no Crystal Reports: 10/30/2026)
  const match = String(value).match(/(\d{1,2})[/.\-](\d{1,2})[/.\-](20\d{2})/);
  if (!match) return '';
  const p1 = Number(match[1]);
  const p2 = Number(match[2]);
  const year = match[3];

  let month = p2;
  let day = p1;

  if (p1 > 12 && p2 <= 12) {
    // Padrão brasileiro: dia/mês/ano (ex: 30/10/2026)
    day = p1;
    month = p2;
  } else if (p2 > 12 && p1 <= 12) {
    // Padrão americano: mês/dia/ano (ex: 10/30/2026)
    month = p1;
    day = p2;
  }

  if (month < 1 || month > 12 || day < 1 || day > 31) return '';
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Formata CPF com máscara (xxx.xxx.xxx-xx)
 */
export function formatCpf(val: string): string {
  const digits = String(val || '').replace(/\D/g, '');
  if (digits.length !== 11) return val;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
}

/**
 * Extração de código de contêiner marítimo ISO 6346 (4 letras + 6 a 7 dígitos)
 */
export function extractContainerCode(text: string): string {
  if (!text) return '';

  // 1. Menção explícita de container / contêiner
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

  // 3. Prefixos de armadores marítimos frequentes (MSMU, MSCU, SUDU, CMAU, HLCU, etc.)
  const armadorMatch = text.match(/\b((?:MSM|SUD|MSK|MSC|CMA|HLC|ONE|TEM|TGH|MED|TCL|TRH|BMO|CAI|CAA|CBH)[A-Z]\s?\d{6,7}-?\d?)\b/i);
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

/**
 * EXTRAÇÃO E MAPEAMENTO POSICIONAL DE TABELA DE TRANSPORTE
 * (Cavalo, Carreta, Bi-Trem, Container, OIC, Lacre)
 * Garante mapeamento 100% estrito das colunas, prevenindo inversão entre Carreta e Bi-Trem
 * mesmo com espaçamentos variáveis, colunas vazias ou layouts alternativos.
 */
export interface TableVehiclesResult {
  truck: string;
  trailer: string;
  biTrem?: string;
  container: string;
  oic?: string;
  finalSeal?: string;
  precisaConferencia?: boolean;
}

export function extractTableVehiclesAndContainer(headerLine: string, dataLine: string): TableVehiclesResult {
  let truck = '';
  let trailer = '';
  let biTrem = '';
  let container = '';
  let oic = '';
  let finalSeal = '';
  let precisaConferencia = false;

  if (!headerLine || !dataLine) {
    return { truck, trailer, biTrem: undefined, container, oic, finalSeal, precisaConferencia: true };
  }

  // 1. Definição das colunas de transporte e suas expressões regulares
  const columnDefs = [
    { key: 'truck', label: 'Cavalo', pattern: /\b(?:Cavalo|Ve[íi]culo\s*Trator|Unidade\s*Tratora|Tractor)\b/i },
    { key: 'trailer', label: 'Carreta', pattern: /\b(?:Carreta|Semi-?Reboque|Semirreboque|Reboque\s*1|1[ºo]?\s*Reboque|Trailer)\b/i },
    { key: 'biTrem', label: 'Bi-Trem', pattern: /\b(?:Bi-?Trem|Bitrem|Reboque\s*2|2[ºo]?\s*Reboque)\b/i },
    { key: 'container', label: 'Container', pattern: /\b(?:Container|Cont[eê]iner|Cntnr|Box)\b/i },
    { key: 'oic', label: 'OIC', pattern: /\b(?:OIC|ICO)\b/i },
    { key: 'nf', label: 'Nota Fiscal', pattern: /\b(?:Nota\s*Fiscal|NF-?e|NF)\b/i },
    { key: 'sacas', label: 'Sacas', pattern: /\b(?:Sacas|Volumes|Qtd)\b/i },
    { key: 'peso', label: 'Peso', pattern: /\bPeso\b/i },
    { key: 'tara', label: 'Tara', pattern: /\bTara\b/i },
    { key: 'pesoBruto', label: 'Peso Bruto Apurado', pattern: /\b(?:Peso\s*Bruto\s*Apurado|Bruto\s*Apurado)\b/i },
    { key: 'lacre', label: 'Lacre', pattern: /\bLacre(?!\s*Prov)/i },
    { key: 'lacreProv', label: 'Lacre Provisório', pattern: /\b(?:Lacre\s*Provis[oó]rio|Lacre\s*Prov)/i }
  ];

  // 2. Localiza as colunas presentes no cabeçalho e seus centros horizontais
  const matchedCols: Array<{ key: string; label: string; index: number; length: number; center: number }> = [];
  for (const col of columnDefs) {
    const match = headerLine.match(col.pattern);
    if (match && match.index !== undefined) {
      matchedCols.push({
        key: col.key,
        label: col.label,
        index: match.index,
        length: match[0].length,
        center: match.index + match[0].length / 2
      });
    }
  }
  matchedCols.sort((a, b) => a.index - b.index);

  // 3. Extrai tokens atômicos com suas posições horizontais (prevenindo corte de placas)
  const tokens: Array<{ text: string; type: 'container' | 'word'; start: number; end: number; center: number }> = [];

  // Localiza contêiner primeiro como token composto (ex: MSMU 309339-0 ou MSMU3093390)
  const containerMatch = dataLine.match(/\b([A-Z]{4}\s*\d{6,7}(?:-\d)?)\b/);
  let masked = dataLine;
  if (containerMatch && containerMatch.index !== undefined) {
    tokens.push({
      text: containerMatch[1].replace(/\s+/g, ' '),
      type: 'container',
      start: containerMatch.index,
      end: containerMatch.index + containerMatch[1].length,
      center: containerMatch.index + containerMatch[1].length / 2
    });
    masked = masked.slice(0, containerMatch.index) + ' '.repeat(containerMatch[1].length) + masked.slice(containerMatch.index + containerMatch[1].length);
  }

  // Tokeniza as demais palavras
  const wordRegex = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = wordRegex.exec(masked)) !== null) {
    tokens.push({
      text: m[0],
      type: 'word',
      start: m.index,
      end: m.index + m[0].length,
      center: m.index + m[0].length / 2
    });
  }
  tokens.sort((a, b) => a.start - b.start);

  // 4. Mapeamento de tokens às colunas do cabeçalho mais próximas e compatíveis
  for (const tok of tokens) {
    const plate = vehiclePlate(tok.text);
    const cntr = tok.type === 'container' ? tok.text : extractContainerCode(tok.text);

    let bestCol: typeof matchedCols[0] | null = null;
    let minDist = Infinity;

    for (const col of matchedCols) {
      if (cntr && col.key !== 'container') continue;
      if (plate && !['truck', 'trailer', 'biTrem'].includes(col.key)) continue;

      const dist = Math.abs(col.center - tok.center);
      if (dist < minDist) {
        minDist = dist;
        bestCol = col;
      }
    }

    if (bestCol) {
      if (bestCol.key === 'truck' && plate && !truck) truck = plate;
      else if (bestCol.key === 'trailer' && plate && !trailer) trailer = plate;
      else if (bestCol.key === 'biTrem' && plate && !biTrem) biTrem = plate;
      else if (bestCol.key === 'container' && cntr && !container) container = cntr;
      else if (bestCol.key === 'oic' && !oic && /^\d{4}$/.test(tok.text)) oic = tok.text;
      else if (bestCol.key === 'lacre' && !finalSeal && /^[A-Z0-9]{6,16}$/i.test(tok.text) && !plate && !cntr) finalSeal = tok.text;
    }
  }

  // Fallback caso a tabela tenha ordem estrita no cabeçalho com espaçamento simples
  const allPlatesMatches = extractAllPlates(dataLine);
  const transportColsInHeader = matchedCols.filter(c => ['truck', 'trailer', 'biTrem'].includes(c.key));
  if (allPlatesMatches.length === transportColsInHeader.length && (!truck || !trailer || (transportColsInHeader.some(c => c.key === 'biTrem') && !biTrem))) {
    transportColsInHeader.forEach((col, idx) => {
      if (col.key === 'truck') truck = allPlatesMatches[idx];
      else if (col.key === 'trailer') trailer = allPlatesMatches[idx];
      else if (col.key === 'biTrem') biTrem = allPlatesMatches[idx];
    });
  }

  if (!container) {
    container = extractContainerCode(dataLine);
  }
  if (!oic) {
    const oicMatch = dataLine.match(/\b(00\d{2})\b/) || dataLine.match(/(?:MS[A-Z0-9\s-]+|\b)\s+([0-9]{4})\s+(?:00|\d{1,8})\s+\d+/i);
    if (oicMatch) oic = oicMatch[1];
  }

  // 5. Prevenção de Inversão e Regras de Integridade
  if (trailer && biTrem && trailer === biTrem) {
    biTrem = '';
    precisaConferencia = true;
  }
  if (truck && (truck === trailer || truck === biTrem)) {
    precisaConferencia = true;
  }

  return {
    truck: truck ? truck.toUpperCase() : '',
    trailer: trailer ? trailer.toUpperCase() : '',
    biTrem: biTrem ? biTrem.toUpperCase() : undefined,
    container: extractContainerCode(container) || (container ? container.replace(/[\s-]/g, '').toUpperCase() : ''),
    oic,
    finalSeal,
    precisaConferencia
  };
}

export function extractCavaloAndTrailer(text: string): { truck: string; trailer: string; biTrem?: string; precisaConferencia?: boolean } {
  let truck = '';
  let trailer = '';
  let biTrem = '';
  let precisaConferencia = false;

  const cleanText = String(text || '');

  // 1. Tenta identificar se há cabeçalho de tabela de transporte no texto
  const lines = cleanText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const tableHeaderIdx = lines.findIndex(l => /Cavalo\b/i.test(l) && (/Carreta\b/i.test(l) || /Bi-?Trem\b/i.test(l) || /Container\b/i.test(l)));
  if (tableHeaderIdx >= 0 && lines[tableHeaderIdx + 1]) {
    const tableRes = extractTableVehiclesAndContainer(lines[tableHeaderIdx], lines[tableHeaderIdx + 1]);
    if (tableRes.truck || tableRes.trailer || tableRes.biTrem) {
      return {
        truck: tableRes.truck,
        trailer: tableRes.trailer,
        biTrem: tableRes.biTrem,
        precisaConferencia: tableRes.precisaConferencia
      };
    }
  }

  const allPlates = extractAllPlates(cleanText);

  // 2. Busca por rótulos estritos de Cavalo / Unidade Tratora
  const cavaloLabelValue = labeledPdfValue(cleanText, [
    'PLACA DO CAVALO', 'PLACA CAVALO', 'CAVALO MECÂNICO', 'CAVALO MECANICO',
    'VEÍCULO TRATOR', 'VEICULO TRATOR', 'UNIDADE TRATORA', 'PLACA TRATOR',
    'TRACTOR PLATE', 'TRACTOR', 'CAVALO'
  ]);
  const cavaloPlateCandidate = vehiclePlate(cavaloLabelValue);
  if (cavaloPlateCandidate) {
    truck = cavaloPlateCandidate;
  }

  // 3. Busca por rótulos estritos de Carreta / Reboque 1
  // NOTA: 'REBOQUE 2' e termos genéricos de 2º reboque são estritamente excluídos daqui
  const trailerLabelValue = labeledPdfValue(cleanText, [
    'PLACA DA CARRETA', 'PLACA CARRETA', 'SEMI-REBOQUE', 'SEMI REBOQUE',
    'SEMIRREBOQUE', 'REBOQUE 1', '1º REBOQUE', '1O REBOQUE', 'PRIMEIRO REBOQUE',
    'CHASSI', 'IMPLEMENTO', 'TRAILER PLATE', 'TRAILER', 'CARRETA', 'PLACA DO REBOQUE'
  ]);
  const trailerPlateCandidate = vehiclePlate(trailerLabelValue);
  if (trailerPlateCandidate && trailerPlateCandidate !== truck) {
    trailer = trailerPlateCandidate;
  }

  // 4. Busca por rótulos estritos de Bi-Trem / Reboque 2
  const biTremLabelValue = labeledPdfValue(cleanText, [
    'PLACA DO BI-TREM', 'PLACA BI-TREM', 'BI-TREM', 'BI TREM', 'BITREM',
    'REBOQUE 2', '2º REBOQUE', '2O REBOQUE', 'SEGUNDO REBOQUE'
  ]);
  const biTremPlateCandidate = vehiclePlate(biTremLabelValue);
  if (biTremPlateCandidate && biTremPlateCandidate !== truck && biTremPlateCandidate !== trailer) {
    biTrem = biTremPlateCandidate;
  }

  // 5. Se tivermos placas encontradas e algum campo ainda vazio:
  if (allPlates.length >= 3) {
    if (!truck) truck = allPlates[0];
    if (!trailer) {
      const candidate = allPlates.find(p => p !== truck && p !== biTrem);
      if (candidate) trailer = candidate;
    }
    if (!biTrem) {
      const candidate = allPlates.find(p => p !== truck && p !== trailer);
      if (candidate) biTrem = candidate;
    }
  } else if (allPlates.length === 2) {
    if (!truck && trailer) {
      const other = allPlates.find(p => p !== trailer);
      if (other) truck = other;
    } else if (truck && !trailer && !biTrem) {
      const other = allPlates.find(p => p !== truck);
      if (other) {
        // Verifica se o texto menciona Bi-Trem e não menciona Carreta
        const temBiTrem = /bi-?trem|bitrem|reboque\s*2/i.test(cleanText);
        const temCarreta = /carreta|semi-?reboque|reboque\s*1/i.test(cleanText);
        if (temBiTrem && !temCarreta) {
          biTrem = other;
        } else {
          trailer = other;
        }
      }
    } else if (!truck && !trailer && !biTrem) {
      truck = allPlates[0];
      trailer = allPlates[1];
    }
  } else if (allPlates.length === 1) {
    if (!truck && !trailer && !biTrem) {
      if (/bi-?trem|bitrem|reboque\s*2/i.test(biTremLabelValue)) {
        biTrem = allPlates[0];
      } else if (/carreta|semi-?reboque|reboque/i.test(trailerLabelValue)) {
        trailer = allPlates[0];
      } else {
        truck = allPlates[0];
      }
    }
  }

  // Validação estrita: Carreta e Bi-Trem nunca podem ter o mesmo valor
  if (trailer && biTrem && trailer === biTrem) {
    biTrem = '';
    precisaConferencia = true;
  }

  return {
    truck: truck ? truck.toUpperCase() : '',
    trailer: trailer ? trailer.toUpperCase() : '',
    biTrem: biTrem ? biTrem.toUpperCase() : undefined,
    precisaConferencia
  };
}

/**
 * EXTRAÇÃO INTELIGENTE DA REFERÊNCIA DE EMBARQUE
 */
export function extractReferenceCode(text: string, contractNumber?: string): string {
  if (!text) return '';
  const cleanText = String(text);

  // 1. Padrão prioritário oficial de café: CC-XXX/YY (ex: CC-115/26, CC-087/26, CC-099/26, CC- 129/26)
  const ccFullMatch = cleanText.match(/\b(CC\s*[-/]?\s*\d{2,4}\s*\/\s*\d{2})\b/i);
  if (ccFullMatch) {
    return ccFullMatch[1].replace(/\s+/g, '').toUpperCase();
  }

  // 2. Padrão simplificado CC: CC-XXX ou CC XXXX
  const ccSimpleMatch = cleanText.match(/\b(CC\s*[-/]?\s*\d{3,5})\b/i);
  if (ccSimpleMatch) {
    return ccSimpleMatch[1].replace(/\s+/g, '').toUpperCase();
  }

  // 3. Padrão RV de processo interno de café: RV-XXXX ou RV XXXX
  const rvMatch = cleanText.match(/\b(RV\s*[-/]?\s*\d{3,5})\b/i);
  if (rvMatch) {
    return rvMatch[1].replace(/\s+/g, '').toUpperCase();
  }

  // 4. Linha Documentos do Romaneio de Saída (ex: Documentos 01001380)
  const docRomaneioMatch = cleanText.match(/\bDocumentos\s*[:#=\-]?\s*(\d{6,10})\b/i);
  if (docRomaneioMatch) {
    return docRomaneioMatch[1];
  }

  // 5. Rótulos explícitos de Referência / Processo no documento
  const labeledRef = labeledPdfValue(cleanText, [
    'PROCESSO / REFERENCE', 'PROCESSO', 'REFERÊNCIA / REFERENCE',
    'REFERENCE / REFERÊNCIA', 'REFERÊNCIA DO CLIENTE', 'REFERENCIA DO CLIENTE',
    'REF. CLIENTE', 'REF DO CLIENTE', 'NOSSA REFERÊNCIA', 'NOSSA REFERENCIA',
    'REFERÊNCIA', 'REFERENCIA', 'REFERENCE', 'REF.'
  ]);

  if (labeledRef) {
    const trimmed = labeledRef.trim();
    const isDanfeKey = /^\d{44}$/.test(trimmed.replace(/\s/g, ''));
    const isContract12Digits = /^\d{12}$/.test(trimmed);
    const isPlate = Boolean(vehiclePlate(trimmed));
    const isSameAsContract = contractNumber && normalizeKey(trimmed) === normalizeKey(contractNumber);

    if (!isDanfeKey && !isContract12Digits && !isPlate && !isSameAsContract && trimmed.length <= 40) {
      const subCC = trimmed.match(/(CC\s*[-/]?\s*\d{2,4}(?:\s*\/\s*\d{2})?)/i);
      if (subCC) return subCC[1].replace(/\s+/g, '').toUpperCase();
      return trimmed;
    }
  }

  return '';
}

/**
 * EXTRAÇÃO DE CONTRATO DE VENDA / TRADING / PEDIDO DE VENDA
 */
export function extractContractCode(text: string, fileName?: string): string {
  if (!text) return '';
  const cleanText = String(text);

  // 1. Rótulo explícito no texto (incluindo Pedido de Venda da exportação)
  let contract = labeledPdfValue(cleanText, [
    'PEDIDO DE VENDA', 'PEDIDO / CONTRATO', 'PEDIDO', 'CONTRACT / CONTRATO',
    'CONTRATO / CONTRACT', 'CONTRATO DE VENDA', 'Nº CONTRATO', 'CONTRATO Nº',
    'CONTRATO', 'CONTRACT', 'CT', 'ORDEM DE VENDA', 'ORDEM DE EMBARQUE', 'NÚMERO DO CONTRATO'
  ]);

  if (contract && contract.trim().length >= 3 && !/^(DATA|HORA|VALO|CNPJ|NOTA)/i.test(contract.trim())) {
    const cleanC = contract.trim();
    const ctrSub = cleanC.match(/\b(CTR-[0-9A-Za-z/.\-]+)\b/i) || cleanC.match(/\b(\d{12})\b/);
    if (ctrSub) return ctrSub[1].toUpperCase();
    return cleanC;
  }

  // 2. Padrão formal CTR-XXXX-...
  const ctrMatch = cleanText.match(/\b(CTR-[0-9A-Za-z/.\-]+)\b/i);
  if (ctrMatch) return ctrMatch[1].toUpperCase();

  // 3. Número de contrato/pedido clássico de 12 dígitos (ex: 432593550160)
  const num12Match = cleanText.match(/\b(432\d{9})\b/);
  if (num12Match) return num12Match[1];

  // 4. Padrão de 3 blocos (ex: 123/2026/0001)
  const triMatch = cleanText.match(/\b(\d{3}\/\d{4}\/\d{4})\b/);
  if (triMatch) return triMatch[1];

  // 5. Fallback pelo nome do arquivo
  if (fileName) {
    const nameMatch = fileName.match(/(?:contrato|ct|pedido|pv)[-_ ]?([0-9A-Za-z/.\-]+)/i);
    if (nameMatch) return nameMatch[1].toUpperCase();
  }

  return '';
}

/**
 * ANALISADOR DE ALTA PRECISÃO PARA ROMANEIO DE SAÍDA (CRYSTAL REPORTS / CRVIEWER / CAPRICORNIO)
 */
function parseRomaneioSaida(name: string, text: string): PdfExtractedRecord | null {
  const cleanText = String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!/Romaneio\s+de\s+Saida/i.test(cleanText)) return null;

  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  // 1. Número do Romaneio
  const numRomaneioMatch = text.match(/\bN[uú]mero\s*[:#=\-]?\s*([A-Za-z0-9]+)\b/i);
  const numeroRomaneio = numRomaneioMatch ? numRomaneioMatch[1] : '';

  // 2. Datas: Estufagem e Impressão
  const dataEstufagemMatch = text.match(/Data\s+Estufagem\s*[:#=\-]?\s*(\d{1,2}[/.-]\d{1,2}[/.-]\d{4})/i);
  const dateIso = dataEstufagemMatch ? pdfDateToIso(dataEstufagemMatch[1]) : '';

  // 3. Depositante, Cliente e Destino
  const depositanteMatch = text.match(/Depositante\s*[:#=\-]?\s*([^\n\r]+)/i);
  const depositante = depositanteMatch ? depositanteMatch[1].trim() : 'Exportadora Capricornio Coffees S/A';

  const clienteMatch = text.match(/Cliente\s*[:#=\-]?\s*([^\n\r]+)/i);
  const client = clienteMatch ? clienteMatch[1].trim() : '';

  const destinoMatch = text.match(/Destino\s*[:#=\-]?\s*([^\n\r]+)/i);
  const destination = destinoMatch ? destinoMatch[1].trim() : '';

  // 4. Transportadora
  let carrier = '';
  const carrierMatch = text.match(/Nome\s+Transportadora\s*[:#=\-]?\s*([A-Za-z0-9\s.-]+?)(?=\s+(?:Cavalo|Carreta|CNPJ|Placa|\n|$))/i)
    || text.match(/Transportadora\s*[:#=\-]?\s*([A-Za-z0-9\s.-]+?)(?=\s+(?:Cavalo|Carreta|CNPJ|Placa|\n|$))/i);
  if (carrierMatch && carrierMatch[1]) {
    carrier = carrierMatch[1].trim();
  }

  // 5. Tabela de Veículos (Cavalo, Carreta, Bi-Trem, Container, OIC, Nota Fiscal, Lacre, Lacre Provisório)
  let truck = '';
  let trailer = '';
  let biTrem = '';
  let container = '';
  let oic = '';
  let finalSeal = '';
  let temporarySeal = '';

  // Procura linha de cabeçalho da tabela de veículos
  const headerIdx = lines.findIndex(l => /Cavalo\b/i.test(l) && (/Carreta\b/i.test(l) || /Bi-?Trem\b/i.test(l) || /Container\b/i.test(l)));
  if (headerIdx >= 0 && lines[headerIdx + 1]) {
    const tableRes = extractTableVehiclesAndContainer(lines[headerIdx], lines[headerIdx + 1]);
    truck = tableRes.truck;
    trailer = tableRes.trailer;
    biTrem = tableRes.biTrem || '';
    container = tableRes.container;
    if (tableRes.oic) oic = tableRes.oic;
    if (tableRes.finalSeal) finalSeal = tableRes.finalSeal;
  }

  // Fallbacks para placas e contêiner caso não ache na linha direta
  if (!truck || !trailer) {
    const v = extractCavaloAndTrailer(text);
    if (!truck) truck = v.truck;
    if (!trailer) trailer = v.trailer;
    if (!biTrem && v.biTrem) biTrem = v.biTrem;
  }
  if (!container) container = extractContainerCode(text);
  if (!finalSeal) {
    const sealDirect = text.match(/\bFJ\d{7,10}\b/i) || text.match(/\b(?:Lacre|Seal)\s*[:#=\-]?\s*([A-Za-z0-9\-]+)/i);
    if (sealDirect) finalSeal = sealDirect[1] || sealDirect[0];
  }

  // 6. Seção Exportação (Pedido de Venda, Navio, Booking)
  const contract = extractContractCode(text, name);

  let booking = '';
  const bookingMatch = text.match(/\bBooking\s*[:#=\-]?\s*([A-Za-z0-9.-]+)/i);
  if (bookingMatch) {
    booking = bookingMatch[1].trim();
  } else if (numeroRomaneio) {
    booking = numeroRomaneio;
  }

  let vessel = '';
  const vesselMatch = text.match(/\bNavio\s*[:#=\-]?\s*([A-Za-z0-9\s.-]+?)(?=\s+(?:Booking|Bkg|Data|Viagem|$))/i);
  if (vesselMatch) {
    vessel = vesselMatch[1].trim();
  }

  // 7. Seção Embarque e Tabela de Café / Embalagens
  let quantity: number | null = null;
  let tipoEmbalagem = '';
  let qtdEmbalagens: number | null = null;

  // Linha da tabela de café: "432593550160   320   0,00   19.200,00 320 Polipropileno 60kg"
  const cafeLineMatch = text.match(/\b\d{12}\s+(\d{1,5})\s+[0-9.,]+\s+([0-9.,]+)\s+(\d{1,5})\s+([A-Za-z0-9\s.-]+?)(?=\n|Totais|$)/i);
  if (cafeLineMatch) {
    quantity = parsePdfNumber(cafeLineMatch[1]);
    qtdEmbalagens = parsePdfNumber(cafeLineMatch[3]);
    tipoEmbalagem = cafeLineMatch[4].trim();
  }

  // Fallback de sacas pelos totais
  if (!quantity) {
    const totaisMatch = text.match(/\bTotais\s*[:#=\-]?\s*(\d{1,5})\b/i);
    if (totaisMatch) quantity = parsePdfNumber(totaisMatch[1]);
  }

  // 8. IDENTIFICAÇÃO E SEPARAÇÃO RIGOROSA DOS 4 TIPOS DE PESOS
  // Peso Bruto (ex: 19.276,80)
  let grossWeight: number | null = null;
  const grossMatch = text.match(/Peso\s+Bruto\s*[:#=\-]?\s*([0-9.,]+)/i);
  if (grossMatch) grossWeight = parsePdfNumber(grossMatch[1]);

  // Peso Embalagens (ex: 76,80)
  let packagingWeight: number | null = null;
  const packMatch = text.match(/Peso\s+Embalagens\s*[:#=\-]?\s*([0-9.,]+)/i);
  if (packMatch) packagingWeight = parsePdfNumber(packMatch[1]);

  // Peso Líquido Café (suporta "Peso Líquido Café", "Peso Líqudo Café" com erro do Crystal Reports ou "Peso Líquido")
  let netWeight: number | null = null;
  const netMatch = text.match(/Peso\s+L[íi]qu[ií]?do\s*(?:Caf[eé])?\s*[:#=\-]?\s*([0-9.,]+)/i);
  if (netMatch) netWeight = parsePdfNumber(netMatch[1]);

  // Se não achou na linha de Peso Líquido, busca na tabela de totais
  if (!netWeight && cafeLineMatch && cafeLineMatch[2]) {
    netWeight = parsePdfNumber(cafeLineMatch[2]);
  }

  // Média de Peso (ex: 0,00)
  let averageWeight: number | null = null;
  const avgMatch = text.match(/M[eé]dia\s+de\s+Peso\s*[:#=\-]?\s*([0-9.,]+)/i);
  if (avgMatch) averageWeight = parsePdfNumber(avgMatch[1]);

  // 9. Motorista e CPF
  let driver = '';
  let driverCpf = '';

  // No CRViewer: acima do campo Observação tem o nome do motorista e o CPF em duas linhas:
  // "edmilson pereira de souza"
  // "11799614638"
  const cpfMatch = text.match(/\b(\d{11})\b/);
  if (cpfMatch) {
    driverCpf = formatCpf(cpfMatch[1]);
    const linesWithCpf = lines.findIndex(l => l.includes(cpfMatch[1]));
    if (linesWithCpf > 0) {
      const prevLine = lines[linesWithCpf - 1].trim();
      if (!/vistoria|ve[ií]culo|sim|n[aã]o|confirmo/i.test(prevLine) && prevLine.length > 3) {
        // Formata nome do motorista com iniciais maiúsculas
        driver = prevLine.toLowerCase().replace(/(?:^|\s)\S/g, a => a.toUpperCase());
      }
    }
  }

  // Fallback para motorista por rótulo
  if (!driver) {
    const driverDirect = text.match(/Motorista\s*[:#=\-]?\s*([A-Za-z\s.-]+)/i);
    if (driverDirect) driver = driverDirect[1].trim();
  }

  // 10. Referência / Documentos
  let reference = '';
  const docRefMatch = text.match(/Documentos\s*[:#=\-]?\s*(\d+)/i);
  if (docRefMatch) {
    reference = docRefMatch[1];
  } else {
    reference = extractReferenceCode(text, contract);
  }

  // 11. Conferente Armazém
  let checkerName = '';
  const confMatch = text.match(/Conferente\s+Armaz[eé]m\s*[:#=\-]?\s*([A-Za-z\s.-]+?)(?=\n|$)/i);
  if (confMatch) {
    checkerName = confMatch[1].trim();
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
    truck: truck.toUpperCase(),
    trailer: trailer.toUpperCase(),
    biTrem: biTrem ? biTrem.toUpperCase() : undefined,
    quantity,
    unit: 'Bags / Sacas',
    netWeight,
    grossWeight,
    packagingWeight,
    averageWeight,
    carrier: carrier.trim(),
    driver: driver.trim(),
    driverCpf,
    movementType: 'Exit / Saída',
    date: dateIso,
    location: 'Ourinhos - SP',
    scanned: false,
    hasSelectableText: true,
    sourceType: 'Romaneio de Saída (CRViewer)',
    statusLeituraPdf: 'sucesso',
    numeroRomaneio,
    tipoEmbalagem,
    qtdEmbalagens,
    client,
    depositante,
    checkerName
  };
}

/**
 * Analisador Geral para PDFs (DANFEs, Ordens de Embarque, Romaneios, Contratos e Certificados)
 */
export function parsePdfRecord(name: string, text: string): PdfExtractedRecord {
  // 1. Tenta o analisador especializado de Romaneio de Saída
  const romaneio = parseRomaneioSaida(name, text);
  if (romaneio) return romaneio;

  const rawTextClean = (text || '').replace(/\s+/g, ' ').trim();
  const isScanned = rawTextClean.length < 30;

  // Contrato
  const contract = extractContractCode(text, name);

  // Referência
  const reference = extractReferenceCode(text, contract);

  // Booking / Reserva
  let booking = firstPdfMatch(text, [
    'BOOKING / RESERVA', 'RESERVA / BOOKING', 'RESERVA DE EMBARQUE', 'RESERVA', 'BOOKING NUMBER', 'BOOKING', 'Nº BOOKING', 'BOOKING Nº', 'BKG'
  ]);
  if (!booking) {
    booking = text.match(/\b(?:BOOKING|RESERVA|BKG)\s*[:#=\-]?\s*([A-Za-z0-9.\-]+)/i)?.[1] || '';
  }
  if (!booking) {
    booking = name.match(/(?:booking|bkg|reserva)[-_ ]?([A-Za-z0-9.\-]+)/i)?.[1] || '';
  }

  // Navio (Vessel)
  let vessel = firstPdfMatch(text, [
    'VESSEL / NAVIO', 'NAVIO / VESSEL', 'NAVIO', 'VESSEL', 'SHIP', 'EMBARCAÇÃO'
  ]);
  if (vessel) {
    vessel = vessel.replace(/\s+(?:VIAGEM|VOYAGE|VOY|BOOKING|BKG|DATA).*$/i, '').trim();
  }

  // Destino
  const destination = firstPdfMatch(text, [
    'DESTINATION / DESTINO', 'DESTINO / DESTINATION', 'DESTINO', 'DESTINATION', 'PORTO DE DESTINO', 'PORTO DESTINO', 'PORT OF DISCHARGE', 'POD', 'PORTO DE DESCARGA'
  ]);

  // Contêiner ISO 6346
  const container = extractContainerCode(text) || extractContainerCode(name);

  // Lacres Provisório e Definitivo
  const temporarySeal = sealCode(labeledPdfValue(text, [
    'TEMPORARY SEAL / LACRE PROVISÓRIO', 'TEMPORARY SEAL', 'LACRE PROVISÓRIO', 'LACRE PROVISORIO', 'LACRE TEMP', 'SEAL TEMP'
  ]));
  let finalSeal = sealCode(labeledPdfValue(text, [
    'FINAL SEAL / LACRE DEFINITIVO', 'LACRE DEFINITIVO / FINAL SEAL', 'FINAL SEAL', 'LACRE DEFINITIVO', 'LACRE FINAL', 'LACRE OFICIAL', 'LACRE ARMADOR', 'LACRE SIF'
  ]));
  if (!finalSeal) {
    finalSeal = sealCode(text.match(/(?<!provis[oó]rio\s)(?<!prov\.\s)\b(?:lacre|seal)\b\s*[:#=\-]\s*([A-Za-z0-9\-]+)/i)?.[1] || '');
  }

  // Placas
  const { truck, trailer, biTrem } = extractCavaloAndTrailer(text);

  // Quantidade de sacas
  let quantityText = firstPdfMatch(text, [
    'QUANTITY / QUANTIDADE', 'QUANTIDADE / QUANTITY', 'QUANTIDADE', 'QUANTITY', 'QTD VOLUMES', 'QTD VOL', 'QTD', 'VOLUMES TRANSPORTADOS', 'VOLUMES', 'QTDE'
  ]);
  if (!quantityText) {
    quantityText = text.match(/\b(?:QUANTIDADE|QTD|QTDE|VOLUMES)\s*[:#=\-]?\s*([0-9.,]+)/i)?.[1] || '';
  }
  const quantity = parsePdfNumber(quantityText);

  // Pesos: separação estrita
  let grossWeight: number | null = null;
  const grossMatch = text.match(/Peso\s+Bruto\s*[:#=\-]?\s*([0-9.,]+)/i);
  if (grossMatch) grossWeight = parsePdfNumber(grossMatch[1]);

  let packagingWeight: number | null = null;
  const packMatch = text.match(/Peso\s+Embalagens\s*[:#=\-]?\s*([0-9.,]+)/i);
  if (packMatch) packagingWeight = parsePdfNumber(packMatch[1]);

  let weightText = firstPdfMatch(text, [
    'NET WEIGHT / PESO LÍQUIDO', 'PESO LÍQUIDO / NET WEIGHT', 'PESO LÍQUIDO', 'PESO LIQUIDO', 'PESO LIQ', 'PESO LÍQ', 'NET WEIGHT', 'PESO LÍQ\.?'
  ]);
  if (!weightText) {
    weightText = text.match(/Peso\s+L[íi]qu[ií]?do\s*(?:Caf[eé])?\s*[:#=\-]?\s*([0-9.,]+)/i)?.[1] || '';
  }
  let netWeight = parsePdfNumber(weightText);
  if (netWeight != null && netWeight > 0 && netWeight < 500) {
    netWeight *= 1000;
  }

  // Atores e OIC
  const carrier = firstPdfMatch(text, [
    'CARRIER / TRANSPORTADORA', 'TRANSPORTADORA / CARRIER', 'TRANSPORTADORA', 'CARRIER', 'RAZÃO SOCIAL DO TRANSPORTADOR', 'RAZAO SOCIAL DO TRANSPORTADOR', 'NOME / RAZÃO SOCIAL'
  ]);
  const driver = firstPdfMatch(text, [
    'DRIVER / MOTORISTA', 'MOTORISTA / DRIVER', 'MOTORISTA', 'DRIVER', 'CONDUTOR', 'NOME DO MOTORISTA'
  ]);
  const oic = extractOicCode(text);

  // Movimentação e Data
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

  const dateMatch = text.match(/\b(20\d{2}[-/.]\d{2}[-/.]\d{2})\b/) || text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})\b/);
  let date = '';
  if (dateMatch) {
    if (dateMatch[1] && dateMatch[1].startsWith('20')) {
      date = dateMatch[1].replace(/[./]/g, '-');
    } else if (dateMatch[2] && dateMatch[3]) {
      date = pdfDateToIso(dateMatch[0]);
    }
  }

  const camposNaoReconhecidos: string[] = [];
  if (!contract) camposNaoReconhecidos.push('Contrato');
  if (!reference) camposNaoReconhecidos.push('Referência');
  if (!container) camposNaoReconhecidos.push('Contêiner');
  if (!truck) camposNaoReconhecidos.push('Cavalo (Placa)');
  if (!trailer) camposNaoReconhecidos.push('Carreta / Truck');
  if (!booking) camposNaoReconhecidos.push('Booking');
  if (!vessel) camposNaoReconhecidos.push('Navio');
  if (!finalSeal) camposNaoReconhecidos.push('Lacre Definitivo');
  if (!oic) camposNaoReconhecidos.push('OIC');
  if (!quantity) camposNaoReconhecidos.push('Quantidade');
  if (!netWeight) camposNaoReconhecidos.push('Peso Líquido');

  let statusLeituraPdf: 'sucesso' | 'parcial' | 'digitalizado' | 'erro' = 'parcial';
  if (isScanned) {
    statusLeituraPdf = 'digitalizado';
  } else if ((contract || reference || container) && (truck || trailer || quantity || netWeight)) {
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
    biTrem,
    quantity,
    unit: 'Bags / Sacas',
    netWeight,
    grossWeight,
    packagingWeight,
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

/**
 * Extrai o texto completo de um arquivo PDF com ordenação de fluxo e múltiplos fallbacks
 */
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

      const sortedItems = [...items].sort((a, b) => {
        const yA = a.transform ? a.transform[5] : 0;
        const yB = b.transform ? b.transform[5] : 0;
        if (Math.abs(yA - yB) > 4) return yB - yA;
        const xA = a.transform ? a.transform[4] : 0;
        const xB = b.transform ? b.transform[4] : 0;
        return xA - xB;
      });

      let pageLines: string[] = [];
      let currentLineItems: any[] = [];
      let lastY: number | null = null;

      const buildPositionalLine = (lineItems: any[]): string => {
        let line = '';
        let prevEnd: number | null = null;
        for (const it of lineItems) {
          const itX = it.transform ? it.transform[4] : 0;
          const itW = it.width || 0;
          const str = (it.str || '').trim();
          if (!str) continue;
          if (prevEnd === null) {
            line += str;
          } else {
            const gap = itX - prevEnd;
            if (gap > 12) {
              const spaces = Math.max(2, Math.min(25, Math.round(gap / 6)));
              line += ' '.repeat(spaces) + str;
            } else {
              line += ' ' + str;
            }
          }
          prevEnd = itX + itW;
        }
        return line;
      };

      for (const item of sortedItems) {
        const itemY = item.transform ? item.transform[5] : 0;
        const str = (item.str || '').trim();
        if (!str) continue;

        if (lastY === null || Math.abs(itemY - lastY) <= 4) {
          currentLineItems.push(item);
        } else {
          if (currentLineItems.length > 0) {
            pageLines.push(buildPositionalLine(currentLineItems));
          }
          currentLineItems = [item];
        }
        lastY = itemY;
      }
      if (currentLineItems.length > 0) {
        pageLines.push(buildPositionalLine(currentLineItems));
      }

      fullText += pageLines.join('\n') + '\n\n';
    }

    if (fullText.trim().length > 0) {
      return fullText;
    }
  } catch (err) {
    console.warn('Tentativa padrão com PDF.js falhou, acionando fallback estrutural:', err);
  }

  // Fallback: decodificação direta latin1 de operadores Tj e TJ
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

/**
 * AGRUPA E SOMA MÚLTIPLOS PDFs COM SEPARAÇÃO ESTRITA DE PESOS
 * Regras obrigatórias:
 * 1. Soma separada de Peso Bruto (totalGrossWeight).
 * 2. Soma separada de Peso Líquido (totalNetWeight).
 * 3. Soma separada de Peso Embalagens (totalPackagingWeight).
 * 4. Soma de Quantidade de sacas (totalQuantity).
 * 5. Detalhe individual de cada arquivo preservado (files).
 * 6. NUNCA soma categorias de pesos diferentes.
 */
export function groupPdfRecords(records: PdfExtractedRecord[]): PdfGroupSummary[] {
  if (!records.length) return [];
  const groups: PdfGroupSummary[] = [];

  // Prevenção de duplicidade por hash ou nome + tamanho
  const processedFiles = new Set<string>();

  records.forEach(rec => {
    const fileKey = `${rec.name}_${rec.fileSize || 0}_${rec.netWeight || 0}`;
    if (processedFiles.has(fileKey)) return;
    processedFiles.add(fileKey);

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
        totalGrossWeight: 0,
        totalPackagingWeight: 0,
        files: [],
        fields: { ...rec }
      };
      groups.push(matched);
    }

    // Identificação individual dos pesos de cada documento
    matched.files.push({
      name: rec.name,
      size: rec.fileSize,
      previewUrl: rec.previewUrl,
      base64: rec.pdfBase64,
      quantity: rec.quantity || 0,
      netWeight: rec.netWeight || 0,
      grossWeight: rec.grossWeight || 0,
      packagingWeight: rec.packagingWeight || 0
    });

    // Soma automática separada por tipo de peso (sem misturar naturezas)
    matched.totalQuantity += rec.quantity || 0;
    matched.totalNetWeight += rec.netWeight || 0;
    matched.totalGrossWeight += rec.grossWeight || 0;
    matched.totalPackagingWeight += rec.packagingWeight || 0;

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
    if (!f.biTrem && rec.biTrem) f.biTrem = rec.biTrem;
    if (!f.carrier && rec.carrier) f.carrier = rec.carrier;
    if (!f.driver && rec.driver) f.driver = rec.driver;
    if (!f.driverCpf && rec.driverCpf) f.driverCpf = rec.driverCpf;
    if (!f.date && rec.date) f.date = rec.date;
    if (!f.checkerName && rec.checkerName) f.checkerName = rec.checkerName;
    if (!f.tipoEmbalagem && rec.tipoEmbalagem) f.tipoEmbalagem = rec.tipoEmbalagem;
    if (!f.client && rec.client) f.client = rec.client;
    if (!f.depositante && rec.depositante) f.depositante = rec.depositante;
    if (!f.numeroRomaneio && rec.numeroRomaneio) f.numeroRomaneio = rec.numeroRomaneio;

    // Atualiza os totais consolidados no fields do grupo
    f.quantity = matched.totalQuantity;
    f.netWeight = matched.totalNetWeight;
    f.grossWeight = matched.totalGrossWeight;
    f.packagingWeight = matched.totalPackagingWeight;
  });

  return groups;
}

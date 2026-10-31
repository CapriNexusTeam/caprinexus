import { ParseExcelResult, NecessidadeCompraConsolidation, NecessidadeCompraImportRecord } from '../components/classificacao/necessidadeCompra/types';

/**
 * Sanitiza valores de texto para evitar injeção de scripts
 */
function sanitizeCellValue(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .trim();
}

/**
 * Verifica se um valor se parece com um número em formato brasileiro ou padrão
 * Preserva strings que tenham zeros à esquerda como texto (ex: "00125")
 */
export function parsePossibleNumber(raw: string): string | number {
  if (raw === undefined || raw === null) return '';
  const trimmed = String(raw).trim();
  if (trimmed === '') return '';

  // Se tem zero à esquerda e mais de um dígito (ex: "00125", "08"), deve permanecer string
  if (/^0[0-9]+$/.test(trimmed)) {
    return trimmed;
  }

  // Formato brasileiro com ponto de milhar e vírgula decimal: 1.500,50 ou 15.000,50
  if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(trimmed)) {
    const normalized = trimmed.replace(/\./g, '').replace(',', '.');
    const num = parseFloat(normalized);
    if (!isNaN(num)) return num;
  }

  // Formato brasileiro decimal simples com vírgula: 1500,50 ou 12,5
  if (/^-?\d+,\d+$/.test(trimmed)) {
    const normalized = trimmed.replace(',', '.');
    const num = parseFloat(normalized);
    if (!isNaN(num)) return num;
  }

  // Formato brasileiro inteiro com ponto de milhar: 1.500 ou 15.000
  if (/^-?\d{1,3}(\.\d{3})+$/.test(trimmed)) {
    const normalized = trimmed.replace(/\./g, '');
    const num = parseInt(normalized, 10);
    if (!isNaN(num)) return num;
  }

  // Formato decimal padrão: 1500.50
  if (/^-?\d+\.\d+$/.test(trimmed)) {
    const num = parseFloat(trimmed);
    if (!isNaN(num)) return num;
  }

  // Inteiro simples sem zero à esquerda
  if (/^-?\d+$/.test(trimmed)) {
    const num = parseInt(trimmed, 10);
    if (!isNaN(num)) return num;
  }

  return trimmed;
}

/**
 * Interpreta texto copiado do Excel (Ctrl+C)
 * Delimitador primário: Tabulação (\t)
 * Quebra de linha: \r\n ou \n
 */
export function parseExcelClipboardText(rawText: string): ParseExcelResult {
  if (!rawText || !rawText.trim()) {
    return {
      headers: [],
      rows: [],
      totalLines: 0,
      validRows: 0,
      error: 'Nenhum conteúdo tabular foi identificado na área de colagem.'
    };
  }

  // Normaliza quebras de linha e divide
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((line, index, arr) => {
      // Ignora linhas vazias no início e no final absoluto
      if (index === arr.length - 1 && line.trim() === '') return false;
      return true;
    });

  if (lines.length < 2) {
    return {
      headers: [],
      rows: [],
      totalLines: lines.length,
      validRows: 0,
      error: 'O conteúdo deve conter ao menos 1 linha de cabeçalho e 1 linha de dados do Excel.'
    };
  }

  // Linha 1 = Cabeçalho
  const rawHeaderLine = lines[0];
  const delimiter = rawHeaderLine.includes('\t') ? '\t' : (rawHeaderLine.includes(';') ? ';' : ',');

  const rawHeaders = rawHeaderLine.split(delimiter).map((h, i) => {
    const sanitized = sanitizeCellValue(h);
    return sanitized || `Coluna_${i + 1}`;
  });

  // Garante cabeçalhos únicos
  const headers: string[] = [];
  const headerCounts: Record<string, number> = {};
  for (const h of rawHeaders) {
    if (!headerCounts[h]) {
      headerCounts[h] = 1;
      headers.push(h);
    } else {
      headerCounts[h]++;
      headers.push(`${h}_${headerCounts[h]}`);
    }
  }

  const columnCount = headers.length;
  if (columnCount === 0) {
    return {
      headers: [],
      rows: [],
      totalLines: lines.length,
      validRows: 0,
      error: 'Não foi possível identificar colunas no cabeçalho.'
    };
  }

  const rows: Record<string, any>[] = [];
  let totalDataLines = 0;

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    // Linha em branco no meio dos dados pode ser ignorada com segurança
    if (!line.trim()) continue;

    totalDataLines++;
    const cells = line.split(delimiter);

    // Validação de consistência de colunas
    // Se a linha tiver menos colunas que o cabeçalho, preenche com vazio até columnCount
    // Se a linha tiver significativamente mais colunas ou formatação corrompida, alerta o usuário
    if (cells.length > columnCount + 2) {
      return {
        headers,
        rows: [],
        totalLines: lines.length,
        validRows: 0,
        error: `Linha ${i + 1} possui quantidade de colunas (${cells.length}) diferente do cabeçalho (${columnCount}). Verifique a integridade da planilha.`,
        errorLine: i + 1
      };
    }

    const rowObj: Record<string, any> = {};
    for (let c = 0; c < columnCount; c++) {
      const headerKey = headers[c];
      const rawCell = cells[c] !== undefined ? cells[c] : '';
      const cellSanitized = sanitizeCellValue(rawCell);
      rowObj[headerKey] = parsePossibleNumber(cellSanitized);
    }

    rows.push(rowObj);
  }

  if (rows.length === 0) {
    return {
      headers,
      rows: [],
      totalLines: lines.length,
      validRows: 0,
      error: 'Nenhuma linha válida de registros foi encontrada abaixo do cabeçalho.'
    };
  }

  return {
    headers,
    rows,
    totalLines: lines.length,
    validRows: rows.length
  };
}

/**
 * Converte data ISO YYYY-MM-DD para formato amigável brasileiro DD/MM/AAAA
 */
export function formatReferenceDate(dateStr: string): string {
  if (!dateStr) return 'Não informada';
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [year, month, day] = dateStr.split('-');
    return `${day}/${month}/${year}`;
  }
  return dateStr;
}

/**
 * Converte data DD/MM/AAAA para ISO YYYY-MM-DD
 */
export function parseDateToIso(dateStr: string): string {
  if (!dateStr) return '';
  const clean = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(clean)) {
    const [day, month, year] = clean.split('/');
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }
  return clean;
}

/**
 * Consolidação das duas fontes por Data de Referência
 */
export function consolidateSources(
  referenceDate: string,
  importsForDate: NecessidadeCompraImportRecord[]
): NecessidadeCompraConsolidation {
  const activeImports = importsForDate.filter(imp => imp.status === 'active');

  const stockImport = activeImports.find(imp => imp.datasetType === 'STOCK_POSITION');
  const exportImport = activeImports.find(imp => imp.datasetType === 'EXPORT_CS');

  const missingSources: string[] = [];
  if (!stockImport) missingSources.push('Posição do Estoque');
  if (!exportImport) missingSources.push('CS Exportação');

  return {
    referenceDate,
    stockStatus: {
      datasetType: 'STOCK_POSITION',
      label: 'Posição do Estoque',
      isImported: !!stockImport,
      activeImport: stockImport,
      rowCount: stockImport ? stockImport.rowCount : 0
    },
    exportStatus: {
      datasetType: 'EXPORT_CS',
      label: 'CS Exportação',
      isImported: !!exportImport,
      activeImport: exportImport,
      rowCount: exportImport ? exportImport.rowCount : 0
    },
    isComplete: !!stockImport && !!exportImport,
    missingSources,
    totalStockRows: stockImport ? stockImport.rowCount : 0,
    totalExportRows: exportImport ? exportImport.rowCount : 0
  };
}

/**
 * Motor de Cálculo desacoplado para Necessidade de Compra
 * ATENÇÃO: As fórmulas oficiais serão configuradas assim que o usuário
 * fornecer o modelo homologado. Nenhuma regra de negócio deve ser inventada.
 */
export interface PurchaseNeedEngineResult {
  isConfigured: boolean;
  statusMessage: string;
  calculatedRows: any[];
  summary: {
    totalItensNecessidade: number;
    totalSacasEstimadas: number;
  };
}

export function calculatePurchaseNeed(
  stockRows: Record<string, any>[],
  exportRows: Record<string, any>[],
  rules?: any
): PurchaseNeedEngineResult {
  // Conforme requisito explícito:
  // "IMPORTANTE: O usuário ainda fornecerá posteriormente um MODELO contendo as fórmulas/regras exatas...
  // NÃO INVENTAR FÓRMULAS DE NECESSIDADE DE COMPRA."
  return {
    isConfigured: false,
    statusMessage: 'Cálculo de Necessidade de Compra aguardando configuração das regras do modelo.',
    calculatedRows: [],
    summary: {
      totalItensNecessidade: 0,
      totalSacasEstimadas: 0
    }
  };
}

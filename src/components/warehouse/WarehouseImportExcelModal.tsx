// src/components/warehouse/WarehouseImportExcelModal.tsx
// Modal Especializado para Importação da Planilha de Registros Diários Operacionais
// Suporta 100% dos registros, células mescladas, horários, cálculo de produtividade e modelo para download

import React, { useState, useRef } from 'react';
import { 
  X, 
  UploadCloud, 
  FileSpreadsheet, 
  Check, 
  AlertTriangle, 
  Download, 
  Clock, 
  HelpCircle,
  Eye,
  Layers,
  CheckCircle2,
  Zap,
  Coffee,
  Package,
  Calendar,
  RefreshCw
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { ProductionEntry, WarehouseActivity, WarehouseSector } from '../../types';
import { ACTIVITY_SECTOR_MAP, timeToHours, hoursToTime } from '../../services/warehouseData';

interface WarehouseImportExcelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: (entries: ProductionEntry[], mode: 'append' | 'replace') => Promise<void> | void;
  currentCount?: number;
  existingIds?: string[];
  existingEntries?: ProductionEntry[];
  defaultDate?: string;
}

// Normaliza strings para comparação (minúsculas, sem acentos, sem pontuação)
function normalizeStr(val: any): string {
  return String(val || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

// Helper para casar atividades de forma flexível entre nomes estritos e agrupados legados
export function matchActivities(existingAtiv: string, newAtiv: string): boolean {
  const nD = normalizeStr(existingAtiv);
  const nR = normalizeStr(newAtiv);
  if (nD === nR) return true;
  if (nD.includes('sticker') && nR.includes('sticker')) return true;
  if (nD.includes('vdp') && nR.includes('vdp')) return true;
  if (nD.includes('vacuo') && nR.includes('vacuo')) return true;
  if (nD.includes('coleta') && nR.includes('coleta')) return true;
  if (nD.includes('pilha') && nR.includes('pilha')) return true;
  if (nD.includes('ensaq') && nR.includes('ensaq')) return true;
  if (nD.includes('embarq') && nR.includes('embarq')) return true;
  if (nD.includes('repasse') && nR.includes('repasse')) return true;
  if (nD.includes('receb') && nR.includes('receb')) return true;
  if ((nD.includes('rebenef') || nD.includes('producao')) && (nR.includes('rebenef') || nR.includes('producao')) && !nD.includes('repasse') && !nR.includes('repasse')) return true;
  if (nD.includes('sticker') && nD.includes('vdp') && (nR.includes('sticker') || nR.includes('vdp'))) return true;
  if (nD.includes('coleta') && nD.includes('vacuo') && (nR.includes('coleta') || nR.includes('vacuo'))) return true;
  return false;
}

// Detecta e localiza se um novo apontamento da planilha já coincide com um registro existente no banco (Regra de Upsert)
export function findMatchingEntry(
  newEntry: Partial<ProductionEntry>,
  existingEntries: ProductionEntry[] = [],
  claimedIds?: Set<string>
): ProductionEntry | undefined {
  if (!existingEntries || existingEntries.length === 0) return undefined;

  const normNewData = String(newEntry.data || '').trim();
  const rawGuia = String(newEntry.numGuia || '').trim();
  const normNewGuia = normalizeStr(rawGuia).replace(/^guia-?/i, '');
  const isRealGuia = rawGuia && rawGuia !== 'N/A' && !normalizeStr(rawGuia).startsWith('guia-000');
  const newOp = newEntry.tipoOperacao || 'PROPRIA';
  const newCli = normalizeStr(newEntry.clienteTerceiro || '');

  // 1. Se ambos têm número de guia real informado, busca correspondência primária por guia
  if (isRealGuia) {
    const byGuia = existingEntries.find(ex => {
      if (claimedIds && claimedIds.has(ex.id)) return false;
      const exGuia = normalizeStr(ex.numGuia || '').replace(/^guia-?/i, '');
      const isExRealGuia = ex.numGuia && ex.numGuia !== 'N/A' && !normalizeStr(ex.numGuia).startsWith('guia-000');
      if (!isExRealGuia) return false;
      if (normNewData && ex.data && normNewData !== ex.data) return false;
      return normNewGuia === exGuia;
    });
    if (byGuia) return byGuia;
  }

  // 2. Busca por Data + Atividade + TipoOperação (+ Cliente se Terceiro)
  return existingEntries.find(ex => {
    if (claimedIds && claimedIds.has(ex.id)) return false;
    const exData = String(ex.data || '').trim();
    if (normNewData && exData && normNewData !== exData) return false;

    // Operação (PROPRIA vs TERCEIRO)
    const exOp = ex.tipoOperacao || 'PROPRIA';
    if (newOp !== exOp) return false;

    // Cliente (se Terceiro)
    if (newOp === 'TERCEIRO') {
      const exCli = normalizeStr(ex.clienteTerceiro || '');
      if (newCli && exCli) {
        if (!newCli.includes(exCli) && !exCli.includes(newCli)) return false;
      }
    }

    // Atividade
    return matchActivities(ex.atividade || '', newEntry.atividade || '');
  });
}

function isDuplicateEntry(newEntry: ProductionEntry, existingEntries: ProductionEntry[] = []): boolean {
  return Boolean(findMatchingEntry(newEntry, existingEntries));
}

// Converte serial do Excel, objeto Date ou texto para string YYYY-MM-DD
function parseExcelDate(val: any): string {
  if (!val) return '';
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return '';
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof val === 'number') {
    // Serial number do Excel (dias desde 1899-12-30)
    const date = new Date(Math.round((val - 25569) * 86400 * 1000));
    if (!isNaN(date.getTime())) {
      const y = date.getUTCFullYear();
      const m = String(date.getUTCMonth() + 1).padStart(2, '0');
      const d = String(date.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }
  const str = String(val).trim();
  // Formato DD/MM/YYYY ou DD-MM-YYYY
  const partsDmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
  if (partsDmy) {
    const day = partsDmy[1].padStart(2, '0');
    const month = partsDmy[2].padStart(2, '0');
    let year = partsDmy[3];
    if (year.length === 2) year = '20' + year;
    return `${year}-${month}-${day}`;
  }
  // Formato YYYY-MM-DD
  const partsYmd = str.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (partsYmd) {
    return `${partsYmd[1]}-${partsYmd[2].padStart(2, '0')}-${partsYmd[3].padStart(2, '0')}`;
  }
  return '';
}

// Converte formato de horário do Excel (fração decimal, Date ou string HH:MM) para "HH:MM"
function parseExcelTime(val: any): string {
  if (val === undefined || val === null || val === '') return '00:00';
  if (val === 0 || val === '0') return '00:00';
  if (typeof val === 'number') {
    // Número fracionário do Excel (fração de um dia de 24 horas: 1.0 = 24h)
    const totalMinutes = Math.round(val * 24 * 60);
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return '00:00';
    const h = String(val.getUTCHours()).padStart(2, '0');
    const m = String(val.getUTCMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }
  const str = String(val).trim();
  const match = str.match(/^(\d{1,2}):(\d{2})/);
  if (match) {
    return `${match[1].padStart(2, '0')}:${match[2]}`;
  }
  return '00:00';
}

// Extrai números limpos para quantidade de sacas (sempre número inteiro)
function parseSacasNumber(val: any): number {
  if (typeof val === 'number') {
    if (isNaN(val) || val <= 0) return 0;
    if (val > 1000000) {
      const s = String(val);
      const match = s.match(/^(\d{1,5})0{6,}\d*$/);
      return match ? parseInt(match[1], 10) : parseInt(s.slice(0, 4), 10);
    }
    return Math.round(val);
  }
  if (!val) return 0;
  const str = String(val).trim();
  if (!str) return 0;

  let cleanStr = str;
  if (cleanStr.includes('.') && cleanStr.includes(',')) {
    cleanStr = cleanStr.replace(/\./g, '').replace(/,/g, '.');
  } else if (cleanStr.includes(',')) {
    cleanStr = cleanStr.replace(/,/g, '.');
  } else if (cleanStr.includes('.')) {
    const parts = cleanStr.split('.');
    if (parts.length > 2) {
      cleanStr = cleanStr.replace(/\./g, '');
    } else if (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3) {
      cleanStr = cleanStr.replace(/\./g, '');
    }
  }

  const num = parseFloat(cleanStr);
  if (isNaN(num) || num <= 0) return 0;
  if (num > 1000000) {
    const s = String(Math.round(num));
    const match = s.match(/^(\d{1,5})0{6,}\d*$/);
    if (match) return parseInt(match[1], 10);
    return parseInt(s.slice(0, 4), 10);
  }
  return Math.round(num);
}

// Mapeia texto para WarehouseSector oficial
function parseSector(val: string, activity?: WarehouseActivity): WarehouseSector {
  const norm = normalizeStr(val);
  if (norm.includes('rebenef')) return 'REBENEFÍCIO';
  if (norm.includes('exped') || norm.includes('embarq') || norm.includes('ensaq') || norm.includes('pilha') || norm.includes('liga')) return 'EXPEDIÇÃO';
  if (norm.includes('receb') || norm.includes('descarg') || norm.includes('moega')) return 'RECEBIMENTO';
  if (norm.includes('embalag') || norm.includes('vacuo') || norm.includes('stick') || norm.includes('vdp') || norm.includes('coleta')) return 'EMBALAGEM';
  if (activity && ACTIVITY_SECTOR_MAP[activity]) {
    return ACTIVITY_SECTOR_MAP[activity];
  }
  return 'REBENEFÍCIO';
}

// Mapeia texto para WarehouseActivity oficial
function parseActivity(val: string, sector?: string): WarehouseActivity {
  const norm = normalizeStr(val);

  // Se o valor for literalmente o nome da operação, ignoramos para não dar falso positivo
  if (norm === 'capricornio' || norm === 'terceiro' || norm === 'terceiros' || norm === 'propria' || norm === 'proprio') {
    const secNorm = normalizeStr(sector);
    if (secNorm.includes('receb')) return 'RECEBIMENTO';
    if (secNorm.includes('exped')) return 'EMBARQUE';
    if (secNorm.includes('embalag')) return 'APLICAÇÃO DE STICKERS';
    return 'REBENEFÍCIO (PRODUÇÃO)';
  }

  // Se coincidir exatamente com alguma atividade oficial homologada
  for (const act of Object.keys(ACTIVITY_SECTOR_MAP) as WarehouseActivity[]) {
    if (normalizeStr(act) === norm) {
      return act;
    }
  }

  // 1. Recebimento / Descarga
  if (
    norm.includes('receb') || 
    norm.includes('descarg') || 
    norm.includes('descarreg') || 
    norm.includes('entrada') || 
    norm.includes('moega') || 
    norm.includes('recepcao')
  ) {
    return 'RECEBIMENTO';
  }

  // 2. Rebenefício Repasse / Retrabalho
  if (
    norm.includes('repasse') || 
    norm.includes('retrabalho') || 
    norm.includes('rebeneficio repasse') || 
    norm.includes('rebeneficio (repasse)')
  ) {
    return 'REBENEFÍCIO (REPASSE)';
  }

  // 3. Embalagem específica: Vácuo e Coleta
  if (norm.includes('vacuo')) return 'VÁCUO';
  if (norm.includes('coleta') || norm.includes('amostr')) return 'COLETA';

  // 4. Embalagem específica: Stickers e VDP
  if (norm.includes('sticker') || norm.includes('adesiv') || norm.includes('etiquet')) return 'APLICAÇÃO DE STICKERS';
  if (norm.includes('vdp') || norm.includes('ticker') || norm.includes('bpp')) return 'APLICAÇÃO DE VDP';

  // 5. Expedição específica: Pilha Simples / Liga
  if (norm.includes('liga') || norm.includes('pilha') || norm.includes('homogeneiz')) {
    return 'PILHA SIMPLES (LIGA)';
  }

  // 6. Expedição específica: Ensaque / Sacaria
  if (
    norm.includes('ensaq') || 
    norm.includes('sacaria') || 
    norm.includes('ensac') || 
    norm.includes('costura')
  ) {
    return 'ENSAQUE';
  }

  // 7. Expedição específica: Embarque / Carregamento
  if (
    norm.includes('embarq') || 
    norm.includes('carregam') || 
    norm.includes('estufag') || 
    norm.includes('container') || 
    norm.includes('conteiner') || 
    norm.includes('despacho')
  ) {
    return 'EMBARQUE';
  }

  // 8. Expedição legada / Packing / Box
  if (norm.includes('packing')) return 'EXPEDIÇÃO DO PACKING';
  if (norm.includes('box')) return 'EXPEDIÇÃO DO BOX';
  if (norm.includes('exped')) return 'EMBARQUE';

  // 9. Rebenefício / Produção de Máquina
  if (
    norm.includes('rebenef') || 
    norm.includes('producao') || 
    norm.includes('benefic') || 
    norm.includes('maquin') || 
    norm.includes('padroniz') || 
    norm.includes('densimetric') || 
    norm.includes('peneira') || 
    norm.includes('catacao') || 
    norm.includes('eletronica')
  ) {
    return 'REBENEFÍCIO (PRODUÇÃO)';
  }

  // Fallback baseado no setor
  const secNorm = normalizeStr(sector);
  if (secNorm.includes('receb')) return 'RECEBIMENTO';
  if (secNorm.includes('exped')) return 'EMBARQUE';
  if (secNorm.includes('embalag')) return 'APLICAÇÃO DE STICKERS';
  return 'REBENEFÍCIO (PRODUÇÃO)';
}

interface ParseSheetResult {
  entries: ProductionEntry[];
  mappedColumns: Record<string, string>;
  headerRowIndex: number;
  totalRawRows: number;
  allParsedEntries: ProductionEntry[];
  duplicatedCount: number;
}

// Analisa e extrai os registros diários operacionais de uma aba
function parseProductionSheet(
  wb: XLSX.WorkBook,
  sheetName: string,
  existingIds: string[] = [],
  importMode: 'append' | 'replace' = 'append',
  defaultDate?: string,
  existingEntries: ProductionEntry[] = [],
  strategy: 'overwrite' | 'missing_only' | 'replace' = 'overwrite'
): ParseSheetResult {
  const ws = wb.Sheets[sheetName];
  if (!ws) {
    return { entries: [], mappedColumns: {}, headerRowIndex: -1, totalRawRows: 0, allParsedEntries: [], duplicatedCount: 0 };
  }

  // 1. Propaga células mescladas (Merge Ranges)
  if (ws['!merges'] && Array.isArray(ws['!merges'])) {
    ws['!merges'].forEach(range => {
      const masterAddress = XLSX.utils.encode_cell(range.s);
      const masterCell = ws[masterAddress];
      if (masterCell && masterCell.v !== undefined && masterCell.v !== null && masterCell.v !== '') {
        for (let R = range.s.r; R <= range.e.r; ++R) {
          for (let C = range.s.c; C <= range.e.c; ++C) {
            if (R === range.s.r && C === range.s.c) continue;
            const targetAddress = XLSX.utils.encode_cell({ r: R, c: C });
            if (!ws[targetAddress] || ws[targetAddress].v === undefined || ws[targetAddress].v === null || ws[targetAddress].v === '') {
              ws[targetAddress] = { ...masterCell };
            }
          }
        }
      }
    });
  }

  // 2. Converte para matriz 2D
  const rawData: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
  if (!rawData || rawData.length < 2) {
    return { entries: [], mappedColumns: {}, headerRowIndex: -1, totalRawRows: rawData?.length || 0, allParsedEntries: [], duplicatedCount: 0 };
  }

  // 3. Localização de cabeçalho por pontuação
  const maxSearchRows = Math.min(rawData.length, 60);
  let bestHeaderIndex = -1;
  let maxScore = -1;

  for (let r = 0; r < maxSearchRows; r++) {
    const row = rawData[r];
    if (!row || !Array.isArray(row)) continue;
    const rowTexts = row.map(normalizeStr);

    let score = 0;
    // Prioridade máxima para as 8 colunas oficiais do sistema
    if (rowTexts.some(c => c === 'data' || c.includes('data da producao') || c.includes('data operacao'))) score += 3;
    if (rowTexts.some(c => c === 'atividade' || c.includes('atividade') || c.includes('operacao') || c.includes('linha'))) score += 3;
    if (rowTexts.some(c => c.includes('quantidade de sacas') || c.includes('sacas / volume') || c.includes('sacas/volume') || (c.includes('saca') && !c.includes('hora')) || c.includes('volume') || (c.includes('qtd') && !c.includes('colab')))) score += 3;
    if (rowTexts.some(c => c.includes('numero da guia') || c.includes('número da guia') || c.includes('guia') || c.includes('lote') || c.includes('os') || c.includes('ordem'))) score += 3;
    if (rowTexts.some(c => c.includes('horas com producao') || c.includes('horas com produção') || c.includes('horas c/ prod') || c.includes('horas c/prod') || c.includes('tempo prod') || c.includes('h. prod'))) score += 3;
    if (rowTexts.some(c => c.includes('horas sem producao') || c.includes('horas sem produção') || c.includes('horas s/ prod') || c.includes('horas s/prod') || c.includes('parada') || c.includes('tempo parado'))) score += 3;
    if (rowTexts.some(c => c.includes('numero de colaboradores') || c.includes('número de colaboradores') || c.includes('colaboradores') || c.includes('colab') || c.includes('equipe') || c.includes('operadores'))) score += 3;
    if (rowTexts.some(c => c.includes('clientes e observacoes') || c.includes('clientes e observações') || c.includes('cliente') || c.includes('detalhe') || c.includes('obs') || c.includes('observac'))) score += 3;

    // Colunas complementares/legadas
    if (rowTexts.some(c => c.includes('setor') || c.includes('processo') || c.includes('area'))) score += 1.5;
    if (rowTexts.some(c => c.includes('turno') || c.includes('periodo'))) score += 1;
    if (rowTexts.some(c => c.includes('entrada') || c.includes('inicio'))) score += 1;
    if (rowTexts.some(c => c.includes('saida') || c.includes('fim') || c.includes('termino'))) score += 1;

    const nonEmptyCells = row.filter(c => String(c || '').trim() !== '');
    if (nonEmptyCells.length < 3) continue;

    if (score > maxScore && score >= 3) {
      maxScore = score;
      bestHeaderIndex = r;
    }
  }

  // Fallback se não pontuou >= 3
  if (bestHeaderIndex === -1) {
    for (let r = 0; r < maxSearchRows; r++) {
      const row = rawData[r];
      if (!row || !Array.isArray(row)) continue;
      const rowTexts = row.map(normalizeStr);
      if (rowTexts.some(c => c.includes('data') && (c.includes('saca') || c.includes('guia') || c.includes('atividade') || c.includes('setor')))) {
        bestHeaderIndex = r;
        break;
      }
    }
  }

  if (bestHeaderIndex === -1) {
    bestHeaderIndex = 0;
  }

  const rawHeaders = rawData[bestHeaderIndex].map(c => String(c || '').trim());
  const normHeaders = rawHeaders.map(normalizeStr);

  // 4. Mapeamento preciso das colunas oficiais da planilha modelo:
  // Data, Operação (CAPRICORNIO/TERCEIRO), Cliente / Terceiro, Atividade, Quantidade de Sacas,
  // Número da Guia, Horas com Produção, Horas sem Produção, Número de Colaboradores, Observações
  let colData = normHeaders.findIndex(h => h === 'data' || h === 'dia' || h.startsWith('data'));

  // Detecta a coluna de Operação (CAPRICORNIO vs TERCEIRO)
  let colOperacao = normHeaders.findIndex(h => 
    h === 'operacao' || 
    h === 'operação' || 
    h === 'tipo de operacao' || 
    h === 'tipo operacao' || 
    h === 'propria ou terceiro' ||
    h === 'propria/terceiro' ||
    h.includes('operacao (propria/terceiro)') ||
    (h.includes('operacao') && !h.includes('atividade') && !h.includes('linha'))
  );

  // Detecta a coluna de Cliente / Terceiro (garantindo que NÃO coincida com Observações nem Operação)
  let colClienteTerceiro = normHeaders.findIndex((h, idx) => 
    idx !== colOperacao && 
    !h.includes('observac') && !h.includes('obs') && !h.includes('motivo') && !h.includes('detalhe') && (
      h === 'cliente / terceiro' || 
      h === 'cliente/terceiro' || 
      h === 'cliente terceiro' || 
      h === 'cliente' || 
      h === 'clientes' || 
      h === 'terceiro' || 
      h === 'terceiros' || 
      h === 'nome do cliente' || 
      h === 'nome cliente' || 
      h === 'parceiro' ||
      (h.includes('cliente') && !h.includes('observac') && !h.includes('obs'))
    )
  );

  // Detecta a coluna de Atividade Operacional (garantindo que NÃO coincida com Operação nem Cliente nem Horas)
  let colAtividade = normHeaders.findIndex((h, idx) => 
    idx !== colOperacao && idx !== colClienteTerceiro && 
    !h.includes('hora') && !h.includes('tempo') && (
      h === 'atividade' || 
      h === 'atividades' || 
      h === 'atividade operacional' ||
      h.includes('atividade operacional') || 
      h.includes('nome da atividade') || 
      h.includes('descricao da atividade') ||
      h === 'processo' || 
      h === 'servico' || 
      h === 'serviço' || 
      h === 'tarefa' || 
      h === 'linha' ||
      (h.includes('atividade') && !h.includes('tipo operacao') && !h.includes('operacao'))
    )
  );

  // Se não encontrou "atividade", busca por sinônimos
  if (colAtividade === -1) {
    colAtividade = normHeaders.findIndex((h, idx) => 
      idx !== colOperacao && idx !== colClienteTerceiro && 
      !h.includes('hora') && !h.includes('tempo') && (
        h.includes('processo') ||
        h.includes('servico') ||
        h.includes('tarefa')
      )
    );
  }

  let colSacas = normHeaders.findIndex(h => 
    h === 'quantidade de sacas' || 
    h === 'quantidade sacas' || 
    h === 'qtd sacas' || 
    h === 'sacas' || 
    h === 'volume' || 
    h.includes('quantidade de sacas') || 
    h.includes('sacas / volume') || 
    h.includes('sacas/volume') || 
    (h.includes('saca') && !h.includes('hora')) || 
    (h.includes('qtd') && !h.includes('colab')) || 
    h === 'quantidade'
  );

  let colGuia = normHeaders.findIndex(h => 
    h === 'numero da guia' || 
    h === 'número da guia' || 
    h === 'numero guia' || 
    h === 'guia' || 
    h === 'lote' || 
    h === 'os' || 
    h === 'ordem' || 
    h.includes('numero da guia') || 
    h.includes('número da guia') || 
    h.includes('guia') ||
    h.includes('documento')
  );

  let colHorasProd = normHeaders.findIndex(h => 
    !h.includes('sem') && !h.includes('parada') && !h.includes('motivo') && (
      h === 'horas com producao' || 
      h === 'horas com produção' || 
      h === 'horas c/ prod' || 
      h === 'horas c/prod' || 
      h === 'horas prod' || 
      h === 'tempo prod' || 
      h === 'h. prod' || 
      h === 'h prod' || 
      h.includes('horas com producao') || 
      h.includes('horas com produção') || 
      h.includes('horas c/ prod') || 
      h.includes('horas c/prod') || 
      h.includes('horas prod')
    )
  );

  let colHorasParada = normHeaders.findIndex(h => 
    !h.includes('motivo') && (
      h === 'horas sem producao' || 
      h === 'horas sem produção' || 
      h === 'horas s/ prod' || 
      h === 'horas s/prod' || 
      h === 'horas parada' || 
      h === 'horas paradas' || 
      h === 'tempo parado' || 
      h === 'tempo parada' || 
      h === 'h parada' || 
      h === 'h. parada' || 
      h.includes('horas sem producao') || 
      h.includes('horas sem produção') || 
      h.includes('horas s/ prod') || 
      h.includes('horas s/prod') || 
      h.includes('tempo parado') || 
      h.includes('h parada')
    )
  );

  let colColab = normHeaders.findIndex(h => 
    h === 'numero de colaboradores' || 
    h === 'número de colaboradores' || 
    h === 'colaboradores' || 
    h === 'colab' || 
    h.includes('numero de colaboradores') || 
    h.includes('número de colaboradores') || 
    h.includes('colaboradores') || 
    h.includes('colab') || 
    h.includes('equipe') || 
    h.includes('operadores') || 
    h.includes('funcionarios')
  );

  let colDetalhes = normHeaders.findIndex((h, idx) => 
    idx !== colClienteTerceiro && idx !== colOperacao && idx !== colAtividade && (
      h === 'observacoes' || 
      h === 'observações' || 
      h === 'obs' || 
      h === 'detalhes' || 
      h === 'motivo' || 
      h === 'motivo da parada' || 
      h.includes('observac') || 
      h.includes('observação') || 
      h.includes('observacao') || 
      h.includes('obs') || 
      h.includes('detalhe') || 
      h.includes('historico') || 
      h.includes('comentar') || 
      h.includes('notas')
    )
  );

  // Fallback posicional estrito: se os cabeçalhos coincidirem com a ordem da planilha modelo
  if (colData === -1 && normHeaders[0]?.includes('data')) colData = 0;
  if (colOperacao === -1 && (normHeaders[1]?.includes('operac') || normHeaders[1]?.includes('tipo'))) colOperacao = 1;
  if (colClienteTerceiro === -1 && (normHeaders[2]?.includes('client') || normHeaders[2]?.includes('terceir'))) colClienteTerceiro = 2;
  if (colAtividade === -1 && (normHeaders[3]?.includes('ativ') || normHeaders[3]?.includes('linha'))) colAtividade = 3;
  if (colSacas === -1 && (normHeaders[4]?.includes('saca') || normHeaders[4]?.includes('qtd') || normHeaders[4]?.includes('volume'))) colSacas = 4;
  if (colGuia === -1 && normHeaders[5]?.includes('guia')) colGuia = 5;
  if (colHorasProd === -1 && normHeaders[6]?.includes('prod')) colHorasProd = 6;
  if (colHorasParada === -1 && (normHeaders[7]?.includes('sem') || normHeaders[7]?.includes('parada'))) colHorasParada = 7;
  if (colColab === -1 && (normHeaders[8]?.includes('colab') || normHeaders[8]?.includes('equipe'))) colColab = 8;
  if (colDetalhes === -1 && (normHeaders[9]?.includes('obs') || normHeaders[9]?.includes('detalhe') || normHeaders[9]?.includes('motivo'))) colDetalhes = 9;

  // Colunas complementares / legadas (opcionais para compatibilidade retroativa)
  const colSetor = normHeaders.findIndex((h, idx) => 
    idx !== colAtividade && idx !== colOperacao && idx !== colClienteTerceiro && (
      h.includes('setor') || h.includes('area') || h.includes('departamento')
    )
  );
  const colTurno = normHeaders.findIndex(h => h.includes('turno') || h.includes('periodo') || h.includes('turma'));
  const colEntrada = normHeaders.findIndex(h => (h.includes('entrada') || h.includes('inicio')) && !h.includes('intervalo'));
  const colIntervalo = normHeaders.findIndex(h => h.includes('intervalo') || h.includes('almoco') || h.includes('refeicao'));
  const colSaida = normHeaders.findIndex(h => h.includes('saida') || h.includes('fim') || h.includes('termino'));
  const colJornada = normHeaders.findIndex(h => h.includes('jornada') || h.includes('total horas') || h.includes('carga hor'));
  const colMotivo = normHeaders.findIndex(h => h.includes('motivo') || h.includes('causa') || h.includes('ocorrencia'));
  const colBica = normHeaders.findIndex(h => h.includes('bica') || h.includes('bica corrida'));
  const colCafePrep = normHeaders.findIndex(h => h.includes('preparado') || h.includes('cafe preparado'));

  const mappedColumns: Record<string, string> = {};
  if (colData >= 0) mappedColumns['Data'] = rawHeaders[colData] || `Col ${colData + 1}`;
  if (colOperacao >= 0) mappedColumns['Operação'] = rawHeaders[colOperacao] || `Col ${colOperacao + 1}`;
  if (colClienteTerceiro >= 0) mappedColumns['Cliente / Terceiro'] = rawHeaders[colClienteTerceiro] || `Col ${colClienteTerceiro + 1}`;
  if (colAtividade >= 0) mappedColumns['Atividade'] = rawHeaders[colAtividade] || `Col ${colAtividade + 1}`;
  if (colSacas >= 0) mappedColumns['Quantidade de Sacas'] = rawHeaders[colSacas] || `Col ${colSacas + 1}`;
  if (colGuia >= 0) mappedColumns['Número da Guia'] = rawHeaders[colGuia] || `Col ${colGuia + 1}`;
  if (colHorasProd >= 0) mappedColumns['Horas com Produção'] = rawHeaders[colHorasProd] || `Col ${colHorasProd + 1}`;
  if (colHorasParada >= 0) mappedColumns['Horas sem Produção'] = rawHeaders[colHorasParada] || `Col ${colHorasParada + 1}`;
  if (colColab >= 0) mappedColumns['Número de Colaboradores'] = rawHeaders[colColab] || `Col ${colColab + 1}`;
  if (colDetalhes >= 0) mappedColumns['Observações'] = rawHeaders[colDetalhes] || `Col ${colDetalhes + 1}`;

  // 5. Extração de registros com forward-fill e cálculo de métricas
  const entries: ProductionEntry[] = [];
  const allParsedEntries: ProductionEntry[] = [];
  let duplicatedCount = 0;
  const usedIdsInBatch = new Set<string>();
  const existingSet = new Set(existingIds.map(String));
  const claimedCandidateIds = new Set<string>();

  let lastKnownDate = defaultDate || new Date().toISOString().split('T')[0];
  let lastKnownTurno: '1º' | '2º' = '1º';
  let lastKnownEntrada = '07:30';
  let lastKnownIntervalo = '01:08';
  let lastKnownSaida = '17:30';
  let lastKnownJornada = '08:52';
  let lastKnownSetor: WarehouseSector = 'REBENEFÍCIO';
  let autoSeq = 1;

  for (let r = bestHeaderIndex + 1; r < rawData.length; r++) {
    const row = rawData[r];
    if (!row || !Array.isArray(row)) continue;

    // Pula linhas vazias
    const hasData = row.some(c => String(c || '').trim() !== '');
    if (!hasData) continue;

    // Pula linhas de totais / subtotais
    const rowJoined = row.map(c => normalizeStr(c)).join(' ');
    if (/^(total|subtotal|soma|resumo|contagem|media|totais)\b/i.test(rowJoined)) {
      continue;
    }

    const rawDataVal = colData >= 0 ? parseExcelDate(row[colData]) : '';
    const rawTurnoVal = colTurno >= 0 ? String(row[colTurno] || '').trim() : '';
    const rawEntradaVal = colEntrada >= 0 ? parseExcelTime(row[colEntrada]) : '';
    const rawIntervaloVal = colIntervalo >= 0 ? parseExcelTime(row[colIntervalo]) : '';
    const rawSaidaVal = colSaida >= 0 ? parseExcelTime(row[colSaida]) : '';
    const rawJornadaVal = colJornada >= 0 ? parseExcelTime(row[colJornada]) : '';
    
    const rawSetorVal = colSetor >= 0 ? String(row[colSetor] || '').trim() : '';
    let rawAtividadeVal = colAtividade >= 0 ? String(row[colAtividade] || '').trim() : '';
    
    const rawSacasVal = colSacas >= 0 ? parseSacasNumber(row[colSacas]) : 0;
    const rawGuiaVal = colGuia >= 0 ? String(row[colGuia] || '').trim() : '';
    
    const rawHorasProdVal = colHorasProd >= 0 ? parseExcelTime(row[colHorasProd]) : '';
    const rawHorasParadaVal = colHorasParada >= 0 ? parseExcelTime(row[colHorasParada]) : '';
    const rawMotivoVal = colMotivo >= 0 ? String(row[colMotivo] || '').trim() : '';
    const parsedColab = colColab >= 0 ? parseInt(String(row[colColab] || '').replace(/\D/g, ''), 10) : 0;
    const rawColabVal = isNaN(parsedColab) || parsedColab < 0 ? 0 : parsedColab;
    
    const rawBicaVal = colBica >= 0 ? parseSacasNumber(row[colBica]) : 0;
    const rawCafePrepVal = colCafePrep >= 0 ? parseSacasNumber(row[colCafePrep]) : 0;
    const rawDetalhesVal = colDetalhes >= 0 ? String(row[colDetalhes] || '').trim() : '';

    let rawOperacaoVal = colOperacao >= 0 ? String(row[colOperacao] || '').trim().toUpperCase() : '';
    let rawClienteTerceiroVal = colClienteTerceiro >= 0 ? String(row[colClienteTerceiro] || '').trim() : '';

    // Sanitização e prevenção contra confusão entre Operação e Atividade:
    const normRawAtiv = normalizeStr(rawAtividadeVal);
    if (normRawAtiv === 'capricornio' || normRawAtiv === 'terceiro' || normRawAtiv === 'terceiros' || normRawAtiv === 'propria' || normRawAtiv === 'proprio') {
      if (!rawOperacaoVal) {
        rawOperacaoVal = rawAtividadeVal.toUpperCase();
      }
      rawAtividadeVal = '';
    }

    // Se rawAtividadeVal estiver vazio, busca em outras colunas da linha
    if (!rawAtividadeVal) {
      const candidateStr = `${rawSetorVal} ${rawDetalhesVal}`;
      const candidateNorm = normalizeStr(candidateStr);
      if (candidateNorm.includes('receb') || candidateNorm.includes('descarg') || candidateNorm.includes('moega')) {
        rawAtividadeVal = 'RECEBIMENTO';
      } else if (candidateNorm.includes('repasse') || candidateNorm.includes('retrabalho')) {
        rawAtividadeVal = 'REBENEFÍCIO (REPASSE)';
      } else if (candidateNorm.includes('sticker') || candidateNorm.includes('vdp') || candidateNorm.includes('adesiv')) {
        rawAtividadeVal = 'EMBALAGEM (STICKERS / VDP)';
      } else if (candidateNorm.includes('vacuo') || candidateNorm.includes('coleta') || candidateNorm.includes('amostr')) {
        rawAtividadeVal = 'EMBALAGEM (COLETA / VÁCUO)';
      } else if (candidateNorm.includes('pilha') || candidateNorm.includes('liga')) {
        rawAtividadeVal = 'EXPEDIÇÃO (PILHA SIMPLES)';
      } else if (candidateNorm.includes('ensaq') || candidateNorm.includes('sacaria') || candidateNorm.includes('ensac')) {
        rawAtividadeVal = 'EXPEDIÇÃO (ENSAQUE)';
      } else if (candidateNorm.includes('embarq') || candidateNorm.includes('carregam') || candidateNorm.includes('container') || candidateNorm.includes('estufag')) {
        rawAtividadeVal = 'EXPEDIÇÃO (EMBARQUE)';
      } else if (candidateNorm.includes('packing')) {
        rawAtividadeVal = 'EXPEDIÇÃO DO PACKING';
      } else if (candidateNorm.includes('box')) {
        rawAtividadeVal = 'EXPEDIÇÃO DO BOX';
      } else if (candidateNorm.includes('rebenef') || candidateNorm.includes('producao')) {
        rawAtividadeVal = 'REBENEFÍCIO (PRODUÇÃO)';
      } else {
        // Varre outras células procurando termo de atividade conhecido
        for (let c = 0; c < row.length; c++) {
          if (c === colOperacao || c === colClienteTerceiro || c === colData || c === colSacas || c === colGuia) continue;
          const cellStr = normalizeStr(row[c]);
          if (cellStr.includes('receb') || cellStr.includes('descarg')) { rawAtividadeVal = 'RECEBIMENTO'; break; }
          if (cellStr.includes('repasse')) { rawAtividadeVal = 'REBENEFÍCIO (REPASSE)'; break; }
          if (cellStr.includes('sticker') || cellStr.includes('vdp')) { rawAtividadeVal = 'EMBALAGEM (STICKERS / VDP)'; break; }
          if (cellStr.includes('vacuo') || cellStr.includes('coleta')) { rawAtividadeVal = 'EMBALAGEM (COLETA / VÁCUO)'; break; }
          if (cellStr.includes('pilha') || cellStr.includes('liga')) { rawAtividadeVal = 'EXPEDIÇÃO (PILHA SIMPLES)'; break; }
          if (cellStr.includes('ensaq') || cellStr.includes('sacaria')) { rawAtividadeVal = 'EXPEDIÇÃO (ENSAQUE)'; break; }
          if (cellStr.includes('embarq') || cellStr.includes('container')) { rawAtividadeVal = 'EXPEDIÇÃO (EMBARQUE)'; break; }
          if (cellStr.includes('rebenef')) { rawAtividadeVal = 'REBENEFÍCIO (PRODUÇÃO)'; break; }
        }
      }
    }

    let tipoOperacao: 'PROPRIA' | 'TERCEIRO' = 'PROPRIA';
    let clienteTerceiro: string | undefined = undefined;

    const opNorm = normalizeStr(rawOperacaoVal);
    const cliNorm = normalizeStr(rawClienteTerceiroVal);

    const isCapriOp = opNorm.includes('capricorn') || opNorm.includes('propria') || opNorm === 'nos' || opNorm.includes('ecom');
    const isCapriCli = cliNorm.includes('capricorn') || cliNorm.includes('propria') || cliNorm.includes('ecom');

    if (opNorm.includes('terceir')) {
      tipoOperacao = 'TERCEIRO';
      clienteTerceiro = rawClienteTerceiroVal || 'TERCEIRO';
    } else if (isCapriOp || isCapriCli) {
      tipoOperacao = 'PROPRIA';
      clienteTerceiro = undefined;
    } else if (rawClienteTerceiroVal && !isCapriCli) {
      tipoOperacao = 'TERCEIRO';
      clienteTerceiro = rawClienteTerceiroVal;
    } else {
      tipoOperacao = 'PROPRIA';
      clienteTerceiro = undefined;
    }

    // Verifica se possui dados operacionais mínimos
    const hasMeaningfulContent = 
      rawSacasVal > 0 || rawGuiaVal || rawAtividadeVal || rawSetorVal || rawDetalhesVal || rawHorasProdVal;
    if (!hasMeaningfulContent) continue;

    // Atualiza forward-fill
    if (rawDataVal) lastKnownDate = rawDataVal;
    if (rawTurnoVal) {
      lastKnownTurno = (rawTurnoVal.includes('2') || normalizeStr(rawTurnoVal).includes('tarde')) ? '2º' : '1º';
    }
    if (rawEntradaVal) lastKnownEntrada = rawEntradaVal;
    if (rawIntervaloVal) lastKnownIntervalo = rawIntervaloVal;
    if (rawSaidaVal) lastKnownSaida = rawSaidaVal;
    if (rawJornadaVal) lastKnownJornada = rawJornadaVal;
    if (rawSetorVal) lastKnownSetor = parseSector(rawSetorVal);

    const parsedAtividade = parseActivity(rawAtividadeVal || rawDetalhesVal, rawSetorVal || lastKnownSetor);
    const parsedSetor = rawSetorVal ? parseSector(rawSetorVal, parsedAtividade) : (ACTIVITY_SECTOR_MAP[parsedAtividade] || lastKnownSetor);

    const finalHorasProd = rawHorasProdVal || '00:00';
    const finalHorasParada = rawHorasParadaVal || '00:00';
    const prodHours = timeToHours(finalHorasProd);
    const semProdHours = timeToHours(finalHorasParada);
    const totalWorkingHours = (prodHours + semProdHours) > 0 ? (prodHours + semProdHours) : timeToHours(rawJornadaVal || lastKnownJornada);

    const sacasPorHora = prodHours > 0 ? Math.round(rawSacasVal / prodHours) : 0;
    const taxaUtilizacao = totalWorkingHours > 0 ? Math.min(100, Math.round((prodHours / totalWorkingHours) * 100)) : 0;

    // Rendimento
    let rendimentoInfo: ProductionEntry['rendimentoInfo'] = undefined;
    if (rawBicaVal > 0 || rawCafePrepVal > 0) {
      const bica = rawBicaVal || rawSacasVal;
      const prep = rawCafePrepVal || rawSacasVal;
      const rend = bica > 0 ? Number(((prep / bica) * 100).toFixed(2)) : 0;
      const queb = Number(Math.max(0, 100 - rend).toFixed(2));
      rendimentoInfo = {
        bicaCorridaSacas: bica,
        cafePreparadoSacas: prep,
        percentualRendimento: rend,
        percentualQuebra: queb
      };
    }

    // Verifica se já existe correspondência prévia no banco para Upsert / Deduplicação
    const matchingCandidate = importMode === 'append' ? findMatchingEntry({
      data: rawDataVal || lastKnownDate,
      atividade: parsedAtividade,
      numGuia: rawGuiaVal,
      tipoOperacao,
      clienteTerceiro,
    }, existingEntries, claimedCandidateIds) : undefined;

    if (matchingCandidate) {
      claimedCandidateIds.add(matchingCandidate.id);
    }

    // ID único ou ID existente (em caso de Upsert)
    let baseId = matchingCandidate ? matchingCandidate.id : `prod-${Date.now()}-${String(autoSeq).padStart(3, '0')}`;
    if (!matchingCandidate) {
      autoSeq++;
    }

    let candidateId = baseId;
    if (!matchingCandidate) {
      let disambigCounter = 2;
      while (
        usedIdsInBatch.has(candidateId) || 
        (importMode === 'append' && existingSet.has(candidateId))
      ) {
        candidateId = `${baseId}_${disambigCounter}`;
        disambigCounter++;
      }
    }
    usedIdsInBatch.add(candidateId);

    // Preserva fielmente as observações inseridas na planilha
    const cleanDetalhes = rawDetalhesVal || '';

    const newEntry: ProductionEntry = {
      id: candidateId,
      data: rawDataVal || lastKnownDate,
      turno: (rawTurnoVal.includes('2') || normalizeStr(rawTurnoVal).includes('tarde')) ? '2º' : '1º',
      horaEntrada: rawEntradaVal || lastKnownEntrada,
      horaIntervalo: rawIntervaloVal || lastKnownIntervalo,
      horaSaida: rawSaidaVal || lastKnownSaida,
      jornadaTotal: rawJornadaVal || lastKnownJornada,
      setor: parsedSetor,
      atividade: parsedAtividade,
      qtddSacas: rawSacasVal,
      numGuia: rawGuiaVal || `GUIA-${String(autoSeq).padStart(4, '0')}`,
      horasProducao: finalHorasProd,
      horasSemProducao: finalHorasParada,
      motivoParada: rawMotivoVal || '',
      numColab: (cleanDetalhes.toUpperCase().includes('SEM MOVIMENTA') || cleanDetalhes.toUpperCase().includes('SEM MOVIMENTO')) ? 0 : rawColabVal,
      detalhes: cleanDetalhes,
      tipoOperacao,
      clienteTerceiro: clienteTerceiro || '',
      sacasPorHora,
      taxaUtilizacao,
      ...(rendimentoInfo ? { rendimentoInfo } : {}),
      createdAt: matchingCandidate?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    allParsedEntries.push(newEntry);

    // Estratégia de Importação: Sobrescrever (Upsert) vs Apenas Partes que Faltam vs Substituir
    if (matchingCandidate && importMode === 'append') {
      duplicatedCount++;
      if (strategy === 'overwrite') {
        // Regra de Upsert: inclui o registro com o ID existente para sobrescrever/atualizar os dados no banco
        entries.push(newEntry);
      }
      // Se strategy === 'missing_only', ignora o registro já existente (não inclui em entries)
    } else {
      entries.push(newEntry);
    }
  }

  return {
    entries,
    mappedColumns,
    headerRowIndex: bestHeaderIndex,
    totalRawRows: rawData.length,
    allParsedEntries,
    duplicatedCount
  };
}

// Função utilitária exportada para gerar e baixar a planilha modelo oficial com todas as colunas
export const downloadDailyEntryTemplate = () => {
  const templateData = [
    {
      'Data': '10/09/2026',
      'Operação': 'CAPRICORNIO',
      'Cliente / Terceiro': 'Capricornio Coffees',
      'Atividade': 'REBENEFÍCIO (PRODUÇÃO)',
      'Quantidade de Sacas': 2500,
      'Número da Guia': 'GUIA-4050',
      'Horas com Produção': '05:33',
      'Horas sem Produção': '03:19',
      'Número de Colaboradores': 8,
      'Observações': 'Lote padrão com bom rendimento | Parada: Troca de Peneira'
    },
    {
      'Data': '10/09/2026',
      'Operação': 'TERCEIRO',
      'Cliente / Terceiro': 'Capal',
      'Atividade': 'REBENEFÍCIO (PRODUÇÃO)',
      'Quantidade de Sacas': 1800,
      'Número da Guia': 'GUIA-4051',
      'Horas com Produção': '06:20',
      'Horas sem Produção': '02:32',
      'Número de Colaboradores': 6,
      'Observações': 'Prestação de serviço para terceiro | Parada: Aguardando Caminhão'
    },
    {
      'Data': '10/09/2026',
      'Operação': 'CAPRICORNIO',
      'Cliente / Terceiro': 'Capricornio Coffees',
      'Atividade': 'RECEBIMENTO',
      'Quantidade de Sacas': 3200,
      'Número da Guia': 'GUIA-4052',
      'Horas com Produção': '06:00',
      'Horas sem Produção': '01:30',
      'Número de Colaboradores': 5,
      'Observações': 'Descarga de bitrem de café arábica bica corrida'
    },
    {
      'Data': '10/09/2026',
      'Operação': 'TERCEIRO',
      'Cliente / Terceiro': 'Antonio Du Pin',
      'Atividade': 'RECEBIMENTO',
      'Quantidade de Sacas': 1500,
      'Número da Guia': 'GUIA-4053',
      'Horas com Produção': '03:30',
      'Horas sem Produção': '00:45',
      'Número de Colaboradores': 4,
      'Observações': 'Recebimento de lote de terceiro para armazenagem'
    },
    {
      'Data': '10/09/2026',
      'Operação': 'CAPRICORNIO',
      'Cliente / Terceiro': 'Capricornio Coffees',
      'Atividade': 'EXPEDIÇÃO (EMBARQUE)',
      'Quantidade de Sacas': 1200,
      'Número da Guia': 'GUIA-4054',
      'Horas com Produção': '04:15',
      'Horas sem Produção': '01:00',
      'Número de Colaboradores': 4,
      'Observações': 'Carregamento de contêiner para Porto de Santos'
    },
    {
      'Data': '10/09/2026',
      'Operação': 'TERCEIRO',
      'Cliente / Terceiro': 'Eisa',
      'Atividade': 'EXPEDIÇÃO (PILHA SIMPLES)',
      'Quantidade de Sacas': 1100,
      'Número da Guia': 'GUIA-4055',
      'Horas com Produção': '04:00',
      'Horas sem Produção': '00:30',
      'Número de Colaboradores': 3,
      'Observações': 'Montagem de pilha simples para terceiro'
    },
    {
      'Data': '10/09/2026',
      'Operação': 'TERCEIRO',
      'Cliente / Terceiro': 'Paulo Coelho',
      'Atividade': 'EXPEDIÇÃO (ENSAQUE)',
      'Quantidade de Sacas': 950,
      'Número da Guia': 'GUIA-4056',
      'Horas com Produção': '03:45',
      'Horas sem Produção': '00:45',
      'Número de Colaboradores': 3,
      'Observações': 'Serviço de ensaque de sacaria'
    }
  ];

  const ws = XLSX.utils.json_to_sheet(templateData);
  ws['!cols'] = [
    { wch: 14 }, // Data
    { wch: 16 }, // Operação
    { wch: 24 }, // Cliente / Terceiro
    { wch: 28 }, // Atividade
    { wch: 20 }, // Quantidade de Sacas
    { wch: 16 }, // Número da Guia
    { wch: 18 }, // Horas com Produção
    { wch: 18 }, // Horas sem Produção
    { wch: 22 }, // Número de Colaboradores
    { wch: 42 }  // Observações
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Registros Diários');
  XLSX.writeFile(wb, 'modelo_importacao_registro_operacional_capri_nexus.xlsx');
};

export const WarehouseImportExcelModal: React.FC<WarehouseImportExcelModalProps> = ({
  isOpen,
  onClose,
  onImportSuccess,
  currentCount = 0,
  existingIds = [],
  existingEntries = [],
  defaultDate
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fileName, setFileName] = useState<string>('');
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [sheetStats, setSheetStats] = useState<Record<string, number>>({});
  
  const [parsedEntries, setParsedEntries] = useState<ProductionEntry[]>([]);
  const [allExtractedEntries, setAllExtractedEntries] = useState<ProductionEntry[]>([]);
  const [duplicatedCount, setDuplicatedCount] = useState<number>(0);
  const [mappedColumns, setMappedColumns] = useState<Record<string, string>>({});
  const [headerRowFound, setHeaderRowFound] = useState<number>(-1);

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importStrategy, setImportStrategy] = useState<'overwrite' | 'missing_only' | 'replace'>('overwrite');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const applySheetParsing = (
    wb: XLSX.WorkBook, 
    sheet: string, 
    strategy: 'overwrite' | 'missing_only' | 'replace' = importStrategy
  ) => {
    try {
      const mode = strategy === 'replace' ? 'replace' : 'append';
      const res = parseProductionSheet(wb, sheet, existingIds, mode, defaultDate, existingEntries, strategy);
      setParsedEntries(res.entries);
      setAllExtractedEntries(res.allParsedEntries);
      setDuplicatedCount(res.duplicatedCount);
      setMappedColumns(res.mappedColumns);
      setHeaderRowFound(res.headerRowIndex);

      if (res.entries.length === 0 && res.duplicatedCount === 0) {
        setErrorMsg(`A aba "${sheet}" não possui apontamentos operacionais reconhecíveis.`);
      } else {
        setErrorMsg(null);
      }
    } catch (err: any) {
      console.error('Erro ao interpretar aba operacional:', err);
      setErrorMsg(`Erro ao processar aba "${sheet}": ${err?.message}`);
      setParsedEntries([]);
      setAllExtractedEntries([]);
      setDuplicatedCount(0);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setIsProcessing(true);
    setErrorMsg(null);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const buffer = evt.target?.result as ArrayBuffer;
        const data = new Uint8Array(buffer);
        const wb = XLSX.read(data, { type: 'array' });

        if (!wb.SheetNames || wb.SheetNames.length === 0) {
          throw new Error('O arquivo não possui nenhuma aba legível.');
        }

        setWorkbook(wb);
        setSheetNames(wb.SheetNames);

        const stats: Record<string, number> = {};
        let bestSheet = wb.SheetNames[0];
        let maxFound = -1;

        wb.SheetNames.forEach(sheet => {
          const mode = importStrategy === 'replace' ? 'replace' : 'append';
          const res = parseProductionSheet(wb, sheet, existingIds, mode, defaultDate, existingEntries, importStrategy);
          stats[sheet] = res.entries.length;
          if (res.entries.length > maxFound) {
            maxFound = res.entries.length;
            bestSheet = sheet;
          }
        });

        setSheetStats(stats);
        setSelectedSheet(bestSheet);
        applySheetParsing(wb, bestSheet, importStrategy);

      } catch (err: any) {
        console.error('Erro ao processar arquivo de registros:', err);
        setErrorMsg(err?.message || 'Falha ao ler arquivo Excel.');
        setParsedEntries([]);
        setAllExtractedEntries([]);
        setDuplicatedCount(0);
        setWorkbook(null);
      } finally {
        setIsProcessing(false);
      }
    };

    reader.onerror = () => {
      setErrorMsg('Erro de leitura física do arquivo.');
      setIsProcessing(false);
    };

    reader.readAsArrayBuffer(file);
  };

  const handleSheetChange = (newSheet: string) => {
    setSelectedSheet(newSheet);
    if (workbook) {
      applySheetParsing(workbook, newSheet, importStrategy);
    }
  };

  const handleStrategyChange = (newStrategy: 'overwrite' | 'missing_only' | 'replace') => {
    setImportStrategy(newStrategy);
    if (workbook && selectedSheet) {
      applySheetParsing(workbook, selectedSheet, newStrategy);
    }
  };

  const handleConfirmImport = async () => {
    if (parsedEntries.length === 0) return;
    setIsImporting(true);
    setErrorMsg(null);
    try {
      const mode = importStrategy === 'replace' ? 'replace' : 'append';
      await onImportSuccess(parsedEntries, mode);
      onClose();
    } catch (err: any) {
      console.error('Erro na importação para o banco:', err);
      setErrorMsg(err?.message || 'Erro ao gravar registros operacionais no banco de dados.');
    } finally {
      setIsImporting(false);
    }
  };

  const totalSacas = parsedEntries.reduce((acc, e) => acc + (e.qtddSacas || 0), 0);
  const rebeneficioCount = parsedEntries.filter(e => e.setor === 'REBENEFÍCIO').length;
  const expedicaoCount = parsedEntries.filter(e => e.setor === 'EXPEDIÇÃO').length;
  const recebimentoCount = parsedEntries.filter(e => e.setor === 'RECEBIMENTO').length;
  const embalagemCount = parsedEntries.filter(e => e.setor === 'EMBALAGEM').length;

  return (
    <div 
      className="fixed inset-0 z-[100000] flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div 
        className="relative w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <FileSpreadsheet size={22} />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                Importar Planilha de Registros Operacionais
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Importe apontamentos diários de produção, consolidação de sacas, setores e produtividade.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Conteúdo */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 custom-scrollbar flex-1">
          
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex items-center gap-2.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertTriangle size={18} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Zona de Drop / Upload */}
          <div 
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-400 rounded-3xl p-6 text-center cursor-pointer transition-colors bg-slate-50/50 dark:bg-slate-950/20 group"
          >
            <input 
              ref={fileInputRef}
              type="file" 
              accept=".xlsx, .xls, .csv" 
              onChange={handleFileUpload} 
              className="hidden" 
            />
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform shadow-xs">
              <UploadCloud size={28} />
            </div>
            <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-1">
              {fileName ? fileName : 'Clique ou arraste sua planilha Excel de produção aqui'}
            </h4>
            <p className="text-xs text-slate-400 dark:text-slate-500 max-w-sm mx-auto">
              Compatível com arquivos (.xlsx, .xls, .csv) de apontamentos diários de armazém e rebenefício.
            </p>
          </div>

          {/* Seletor de Abas da Planilha */}
          {sheetNames.length > 1 && (
            <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Layers size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                    Selecione a Aba de Registros Diários:
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Auto-selecionamos a aba com maior volume de apontamentos operacionais.
                  </span>
                </div>
              </div>
              <select
                value={selectedSheet}
                onChange={(e) => handleSheetChange(e.target.value)}
                className="px-3 py-1.5 text-xs font-bold rounded-xl bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 text-slate-800 dark:text-slate-100 shadow-xs focus:ring-2 focus:ring-emerald-500"
              >
                {sheetNames.map(name => (
                  <option key={name} value={name}>
                    {name} ({sheetStats[name] ?? 0} registros detectados)
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Modo de Gravação: Sobrescrever vs Apenas Faltantes vs Substituir */}
          {(allExtractedEntries.length > 0 || duplicatedCount > 0) && (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 space-y-3">
              <div>
                <span className="text-xs font-black uppercase text-slate-800 dark:text-slate-200 block">
                  Como você deseja carregar os dados no sistema?
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Escolha se deseja sobrescrever/atualizar dados já existentes ou apenas carregar o que estiver faltando.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label 
                  className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                    importStrategy === 'overwrite'
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-500 text-slate-900 dark:text-white shadow-xs'
                      : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="importStrategy"
                    value="overwrite"
                    checked={importStrategy === 'overwrite'}
                    onChange={() => handleStrategyChange('overwrite')}
                    className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
                  />
                  <div>
                    <span className="text-xs font-black block text-emerald-700 dark:text-emerald-400">
                      Sobrescrever e Atualizar Dados Existentes
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug block mt-1">
                      Atualiza os apontamentos já cadastrados que coincidirem (por Guia, Data ou Atividade) com os dados novos da planilha, e adiciona os novos ({parsedEntries.length} apontamentos serão gravados).
                    </span>
                  </div>
                </label>

                <label 
                  className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                    importStrategy === 'missing_only'
                      ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-500 text-slate-900 dark:text-white shadow-xs'
                      : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="importStrategy"
                    value="missing_only"
                    checked={importStrategy === 'missing_only'}
                    onChange={() => handleStrategyChange('missing_only')}
                    className="mt-0.5 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <span className="text-xs font-black block text-blue-700 dark:text-blue-400">
                      Apenas Carregar Partes que Faltam (Novos)
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug block mt-1">
                      Mantém os lançamentos já existentes no sistema intactos e importa apenas os apontamentos que ainda não estavam cadastrados ({parsedEntries.length} novos apontamentos).
                    </span>
                  </div>
                </label>
              </div>

              {/* Opção secundária: Substituir Base Completa */}
              <div className="pt-1">
                <label 
                  className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition text-xs ${
                    importStrategy === 'replace'
                      ? 'bg-amber-50/60 dark:bg-amber-950/30 border-amber-500 text-slate-900 dark:text-white'
                      : 'bg-transparent border-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <input
                    type="radio"
                    name="importStrategy"
                    value="replace"
                    checked={importStrategy === 'replace'}
                    onChange={() => handleStrategyChange('replace')}
                    className="mt-0.5 text-amber-600 focus:ring-amber-500"
                  />
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-amber-700 dark:text-amber-400">Substituir base completa:</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Limpar todos os registros anteriores e recarregar a base inteira com esta planilha ({allExtractedEntries.length} registros).
                    </span>
                  </div>
                </label>
              </div>

              {/* Alerta de Deduplicação / Status */}
              {duplicatedCount > 0 && importStrategy === 'missing_only' && (
                <div className="flex items-center gap-2 p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 text-xs">
                  <CheckCircle2 size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />
                  <span className="text-blue-800 dark:text-blue-200 text-[11px] leading-relaxed">
                    <strong>Prevenção Ativa:</strong> {duplicatedCount} apontamento(s) já existente(s) foram identificados e serão <strong>preservados intactos</strong>, importando apenas as partes que faltam.
                  </span>
                </div>
              )}
              {duplicatedCount > 0 && importStrategy === 'overwrite' && (
                <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs">
                  <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-emerald-800 dark:text-emerald-200 text-[11px] leading-relaxed">
                    <strong>Sobrescrita Inteligente (Upsert):</strong> {duplicatedCount} apontamento(s) existente(s) terão seus dados <strong>atualizados com as informações da planilha</strong>.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Aviso quando todos os registros da planilha já estão no banco */}
          {parsedEntries.length === 0 && duplicatedCount > 0 && importStrategy === 'missing_only' && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-center space-y-2 animate-fade-in">
              <CheckCircle2 size={24} className="mx-auto text-emerald-600 dark:text-emerald-400" />
              <p className="text-xs font-black text-slate-800 dark:text-slate-100">
                Todos os {duplicatedCount} apontamentos desta planilha já constam salvos no sistema!
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                Nenhum novo registro faltante foi identificado nesta planilha. Se você deseja atualizar ou sincronizar novamente os registros existentes com as informações desta planilha, clique abaixo:
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => handleStrategyChange('overwrite')}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-xs font-bold transition shadow-sm cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RefreshCw size={14} />
                  <span>Sobrescrever e Atualizar os {duplicatedCount} Registros</span>
                </button>
              </div>
            </div>
          )}

          {/* Dicas e Download de Modelo */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <HelpCircle size={15} className="text-emerald-500 shrink-0" />
              <span>Colunas oficiais: Data, Atividade, Operação (CAPRICORNIO/TERCEIRO), Cliente / Terceiro, Quantidade de Sacas, Número da Guia, Horas com Produção, Horas sem Produção, Número de Colaboradores, Clientes e Observações.</span>
            </div>
            <button
              type="button"
              onClick={downloadDailyEntryTemplate}
              className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Download size={14} />
              <span>Baixar Modelo Exemplo (.xlsx)</span>
            </button>
          </div>

          {/* Pré-visualização com Estatísticas se houver registros */}
          {parsedEntries.length > 0 && (
            <div className="space-y-3 animate-fade-in">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Eye size={16} className="text-emerald-500" />
                  <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    Pré-visualização: {parsedEntries.length} Apontamentos ({totalSacas.toLocaleString('pt-BR')} Sacas)
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  {rebeneficioCount > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300/40 flex items-center gap-1">
                      <Coffee size={12} />
                      {rebeneficioCount} Rebenefício
                    </span>
                  )}
                  {expedicaoCount > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-300/40 flex items-center gap-1">
                      <Package size={12} />
                      {expedicaoCount} Expedição
                    </span>
                  )}
                  {recebimentoCount > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300/40">
                      {recebimentoCount} Recebimento
                    </span>
                  )}
                  {embalagemCount > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-300/40">
                      {embalagemCount} Embalagem
                    </span>
                  )}
                </div>
              </div>

              {/* Colunas Identificadas */}
              {Object.keys(mappedColumns).length > 0 && (
                <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap gap-2 items-center">
                  <span className="font-bold text-slate-700 dark:text-slate-300">Colunas reconhecidas:</span>
                  {Object.entries(mappedColumns).map(([field, colName]) => (
                    <span key={field} className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-600 font-mono text-[10px]">
                      {field} ➔ &quot;{colName}&quot;
                    </span>
                  ))}
                </div>
              )}

              {/* Tabela de Amostra com as Colunas Oficiais */}
              <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden max-h-60 overflow-y-auto custom-scrollbar">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold sticky top-0">
                    <tr>
                      <th className="p-2.5">Data</th>
                      <th className="p-2.5">Operação</th>
                      <th className="p-2.5">Cliente / Terceiro</th>
                      <th className="p-2.5">Atividade</th>
                      <th className="p-2.5 text-right">Quantidade de Sacas</th>
                      <th className="p-2.5">Número da Guia</th>
                      <th className="p-2.5">Horas c/ Prod.</th>
                      <th className="p-2.5">Horas s/ Prod.</th>
                      <th className="p-2.5 text-center">Nº Colab.</th>
                      <th className="p-2.5">Observações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {parsedEntries.slice(0, 20).map((r, i) => (
                      <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="p-2.5 font-mono text-slate-600 dark:text-slate-300 text-[11px]">
                          {r.data.split('-').reverse().join('/')}
                        </td>
                        <td className="p-2.5">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            r.tipoOperacao === 'TERCEIRO'
                              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                              : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          }`}>
                            {r.tipoOperacao === 'TERCEIRO' ? 'TERCEIRO' : 'CAPRICÓRNIO'}
                          </span>
                        </td>
                        <td className="p-2.5 font-bold text-slate-700 dark:text-slate-300 text-[11px]">
                          {r.clienteTerceiro || (r.tipoOperacao === 'PROPRIA' ? 'Capricornio Coffees' : '—')}
                        </td>
                        <td className="p-2.5 font-medium text-slate-800 dark:text-slate-200">
                          <span className="font-bold">{r.atividade}</span>
                          <span className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-500">
                            {r.setor}
                          </span>
                        </td>
                        <td className="p-2.5 text-right font-bold text-slate-900 dark:text-white font-mono">
                          {r.qtddSacas.toLocaleString('pt-BR')}
                        </td>
                        <td className="p-2.5 font-mono font-bold text-emerald-600 dark:text-emerald-400">{r.numGuia}</td>
                        <td className="p-2.5 font-mono text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">{r.horasProducao}</td>
                        <td className="p-2.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">{r.horasSemProducao}</td>
                        <td className="p-2.5 text-center font-mono font-bold text-slate-700 dark:text-slate-300">{r.numColab}</td>
                        <td className="p-2.5 text-slate-600 dark:text-slate-300 text-[11px] max-w-xs truncate" title={r.detalhes || r.motivoParada || ''}>
                          {r.detalhes || (r.motivoParada ? `Parada: ${r.motivoParada}` : '—')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {parsedEntries.length > 20 && (
                <p className="text-[11px] text-slate-400 text-center font-medium">
                  + {parsedEntries.length - 20} outros apontamentos operacionais serão importados.
                </p>
              )}
            </div>
          )}

        </div>

        {/* Rodapé */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleConfirmImport}
            disabled={parsedEntries.length === 0 || isImporting || isProcessing}
            className="px-5 py-2.5 text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 active:scale-95 rounded-xl transition flex items-center gap-2 shadow-md disabled:opacity-50 cursor-pointer"
          >
            {isImporting ? (
              <>
                <Clock className="w-4 h-4 animate-spin" />
                <span>Gravando {parsedEntries.length} Apontamentos no Banco...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Confirmar e Importar {parsedEntries.length > 0 ? `(${parsedEntries.length} ${importStrategy === 'missing_only' ? 'Novos Registros' : 'Registros'})` : ''}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

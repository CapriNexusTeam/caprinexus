// src/components/ordensServico/components/ImportarOsExcelModal.tsx
// Modal Especializado e Robusto para Importação de Ordens de Serviço (O.S)
// Suporta 100% dos registros, células mescladas, auto-detecção de cabeçalhos e modelo para download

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
  Wrench, 
  CheckCircle2, 
  AlertCircle,
  Calendar,
  DollarSign
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { 
  OrdemServico, 
  OsStatus, 
  OsPriority, 
  OsMaintenanceType 
} from '../types';
import { useNotify } from '../../../context/NotificationContext';

interface ImportarOsExcelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: (orders: OrdemServico[], mode: 'append' | 'replace') => Promise<void> | void;
  currentCount?: number;
  existingIds?: string[];
  proximoNumeroInicial?: number;
}

// Normaliza strings para comparação (minúsculas, sem acentos, sem pontuação)
function normalizeStr(val: any): string {
  return String(val || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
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

// Converte valores monetários ou numéricos para float
function parseCurrency(val: any): number {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (!val) return 0;
  const clean = String(val).replace(/R\$/g, '').replace(/\./g, '').replace(/,/g, '.').replace(/[^\d.]/g, '').trim();
  const num = parseFloat(clean);
  return isNaN(num) ? 0 : num;
}

// Mapeia texto para OsStatus oficial
function parseOsStatus(val: string): OsStatus {
  const norm = normalizeStr(val);
  if (norm.includes('conclu') || norm.includes('finaliz') || norm.includes('fechad') || norm.includes('resolv')) {
    return 'CONCLUIDA';
  }
  if (norm.includes('execu') || norm.includes('andamento') || norm.includes('iniciad')) {
    return 'EM_EXECUCAO';
  }
  if (norm.includes('aguard') || norm.includes('material') || norm.includes('peca')) {
    return 'AGUARDANDO_MATERIAL';
  }
  if (norm.includes('cancel')) {
    return 'CANCELADA';
  }
  return 'ABERTA';
}

// Mapeia texto para OsMaintenanceType oficial
function parseTipoManutencao(val: string): OsMaintenanceType {
  const norm = normalizeStr(val);
  if (norm.includes('prev')) return 'Preventiva';
  if (norm.includes('predit')) return 'Preditiva';
  if (norm.includes('emerg')) return 'Emergencial';
  if (norm.includes('predial')) return 'Predial';
  if (norm.includes('instal') || norm.includes('melhoria')) return 'Instalação / Melhoria';
  if (norm.includes('processo')) return 'Manutenção de Processos';
  return 'Corretiva';
}

// Mapeia texto para OsPriority oficial
function parsePrioridade(val: string): OsPriority {
  const norm = normalizeStr(val);
  if (norm.includes('urg') || norm.includes('crit') || norm.includes('emerg')) return 'Urgente';
  if (norm.includes('alt') || norm.includes('high')) return 'Alta';
  if (norm.includes('baix') || norm.includes('low')) return 'Baixa';
  return 'Média';
}

interface ParseSheetResult {
  orders: OrdemServico[];
  mappedColumns: Record<string, string>;
  headerRowIndex: number;
  totalRawRows: number;
}

// Analisa a aba da planilha e extrai as Ordens de Serviço
function parseOsSheet(
  wb: XLSX.WorkBook,
  sheetName: string,
  existingIds: string[] = [],
  importMode: 'append' | 'replace' = 'append',
  startSeq: number = 1
): ParseSheetResult {
  const ws = wb.Sheets[sheetName];
  if (!ws) {
    return { orders: [], mappedColumns: {}, headerRowIndex: -1, totalRawRows: 0 };
  }

  // 1. Desdobra células mescladas para que nenhuma linha perca contexto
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

  // 2. Converte para matriz 2D de linhas
  const rawData: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
  if (!rawData || rawData.length < 2) {
    return { orders: [], mappedColumns: {}, headerRowIndex: -1, totalRawRows: rawData?.length || 0 };
  }

  // 3. Localização de cabeçalho por pontuação (Scoring Header Detection)
  const maxSearchRows = Math.min(rawData.length, 60);
  let bestHeaderIndex = -1;
  let maxScore = -1;

  for (let r = 0; r < maxSearchRows; r++) {
    const row = rawData[r];
    if (!row || !Array.isArray(row)) continue;
    const rowTexts = row.map(normalizeStr);
    const rowJoined = rowTexts.join(' ');

    let score = 0;
    if (/\b(os|ordem|numero os|n os|nº os|codigo|id)\b/.test(rowJoined)) score += 2;
    if (rowTexts.some(c => c.includes('data') || c.includes('abertura') || c.includes('emissao'))) score += 1.5;
    if (rowTexts.some(c => c.includes('equipamento') || c.includes('maquina') || c.includes('ativo'))) score += 2;
    if (rowTexts.some(c => c.includes('departamento') || c.includes('setor') || c.includes('area') || c.includes('local'))) score += 1.5;
    if (rowTexts.some(c => c.includes('tipo') || c.includes('natureza'))) score += 1.5;
    if (rowTexts.some(c => c.includes('status') || c.includes('situacao') || c.includes('estado'))) score += 1.5;
    if (rowTexts.some(c => c.includes('prioridade') || c.includes('urgencia'))) score += 1.5;
    if (rowTexts.some(c => c.includes('descricao') || c.includes('ocorrencia') || c.includes('problema') || c.includes('defeito'))) score += 1.5;
    if (rowTexts.some(c => c.includes('solucao') || c.includes('acoes') || c.includes('reparo') || c.includes('servico'))) score += 1;
    if (rowTexts.some(c => c.includes('tecnico') || c.includes('responsavel') || c.includes('mecanico'))) score += 1;
    if (rowTexts.some(c => c.includes('custo') || c.includes('valor') || c.includes('preco'))) score += 1;
    if (rowTexts.some(c => c.includes('solicitante') || c.includes('aberto por') || c.includes('emissor'))) score += 1;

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
      if (rowTexts.some(c => (c.includes('equipamento') || c.includes('ativo')) && (c.includes('os') || c.includes('status') || c.includes('data')))) {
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

  // 4. Mapeamento preciso de cada coluna
  const colEquipamento = normHeaders.findIndex(h => h.includes('equipamento') || h.includes('maquina') || h.includes('ativo') || h.includes('item'));
  const colTag = normHeaders.findIndex(h => h === 'tag' || h.includes('patrimonio') || h.includes('tag do ativo') || h.includes('cod ativo'));
  const colDataAbertura = normHeaders.findIndex(h => h.includes('abertura') || (h.includes('data') && !h.includes('fechamento') && !h.includes('conclusao') && !h.includes('termino')));
  const colDataFechamento = normHeaders.findIndex(h => h.includes('fechamento') || h.includes('conclusao') || h.includes('termino'));
  
  const colTipoManut = normHeaders.findIndex(h => h.includes('tipo manut') || h.includes('tipo de manut') || h === 'tipo' || h.includes('natureza'));
  const colPrioridade = normHeaders.findIndex(h => h.includes('prioridad') || h.includes('urgenc') || h.includes('criticidad'));
  const colStatus = normHeaders.findIndex(h => h.includes('status') || h.includes('situac') || h.includes('estado'));
  
  const colDepartamento = normHeaders.findIndex(h => h.includes('departamento') || h.includes('setor') || h.includes('area') || h.includes('localizac') || h.includes('local'));
  const colSolicitante = normHeaders.findIndex(h => h.includes('solicitante') || h.includes('aberto por') || h.includes('emissor') || h.includes('usuario'));
  const colTecnico = normHeaders.findIndex(h => h.includes('tecnico') || h.includes('responsavel') || h.includes('mecanico') || h.includes('eletricista') || h.includes('executor'));
  
  const colDescricao = normHeaders.findIndex(h => h.includes('ocorrencia') || h.includes('problema') || h.includes('defeito') || h.includes('descricao') || h.includes('sintoma'));
  const colAcoes = normHeaders.findIndex(h => h.includes('acoes') || h.includes('solucao') || h.includes('servico realizado') || h.includes('reparo executado') || h.includes('intervencao'));
  
  const colCusto = normHeaders.findIndex(h => h.includes('custo') || h.includes('valor') || h.includes('preco') || h.includes('r$'));
  const colTempoParada = normHeaders.findIndex(h => h.includes('downtime') || h.includes('tempo parada') || h.includes('horas paradas') || h.includes('parada (h)'));
  const colObs = normHeaders.findIndex(h => h.includes('obs') || h.includes('detalh') || h.includes('comentar') || h.includes('notas'));

  // Número da O.S / ID
  let colNumeroOs = normHeaders.findIndex((h, idx) => {
    if (idx === colEquipamento || idx === colTag || idx === colTipoManut || idx === colStatus || idx === colPrioridade || idx === colCusto) return false;
    const clean = h.replace(/[^a-z0-9]/g, '');
    if (/^(os|numeroos|nos|numos|ordem|ordemservico|id|codigo)$/i.test(clean)) return true;
    if (/\b(os|numero os|n os|nº os)\b/i.test(h)) return true;
    return false;
  });

  // Se não achou número O.S, testa coluna 0
  if (colNumeroOs === -1 && colEquipamento !== 0 && colDepartamento !== 0 && colStatus !== 0) {
    const h0 = normHeaders[0] || '';
    if (!h0 || h0.includes('os') || h0.includes('num') || h0.includes('id') || h0.includes('n')) {
      colNumeroOs = 0;
    }
  }

  const mappedColumns: Record<string, string> = {};
  if (colNumeroOs >= 0) mappedColumns['Nº O.S'] = rawHeaders[colNumeroOs] || `Col ${colNumeroOs + 1}`;
  if (colEquipamento >= 0) mappedColumns['Equipamento'] = rawHeaders[colEquipamento] || `Col ${colEquipamento + 1}`;
  if (colDepartamento >= 0) mappedColumns['Departamento'] = rawHeaders[colDepartamento] || `Col ${colDepartamento + 1}`;
  if (colTipoManut >= 0) mappedColumns['Tipo Manutenção'] = rawHeaders[colTipoManut] || `Col ${colTipoManut + 1}`;
  if (colStatus >= 0) mappedColumns['Status'] = rawHeaders[colStatus] || `Col ${colStatus + 1}`;
  if (colPrioridade >= 0) mappedColumns['Prioridade'] = rawHeaders[colPrioridade] || `Col ${colPrioridade + 1}`;
  if (colDataAbertura >= 0) mappedColumns['Data Abertura'] = rawHeaders[colDataAbertura] || `Col ${colDataAbertura + 1}`;

  // 5. Extração com forward-fill e IDs exclusivos
  const orders: OrdemServico[] = [];
  const usedIdsInBatch = new Set<string>();
  const existingSet = new Set(existingIds.map(String));

  let lastKnownData = new Date().toISOString().split('T')[0];
  let lastKnownDepartamento = 'Armazém';
  let lastKnownSolicitante = 'Manutenção Geral';
  let lastKnownTipo: OsMaintenanceType = 'Corretiva';
  let seqCounter = startSeq;

  for (let r = bestHeaderIndex + 1; r < rawData.length; r++) {
    const row = rawData[r];
    if (!row || !Array.isArray(row)) continue;

    // Pula linhas totalmente em branco
    const hasData = row.some(c => String(c || '').trim() !== '');
    if (!hasData) continue;

    // Pula linhas de totais ou rodapé
    const rowJoined = row.map(c => normalizeStr(c)).join(' ');
    if (/^(total|subtotal|soma|resumo|contagem|media|totais)\b/i.test(rowJoined)) {
      continue;
    }

    const rawOsVal = colNumeroOs >= 0 ? String(row[colNumeroOs] || '').trim() : '';
    const rawEquipVal = colEquipamento >= 0 ? String(row[colEquipamento] || '').trim() : '';
    const rawTagVal = colTag >= 0 ? String(row[colTag] || '').trim() : '';
    const rawDataAbVal = colDataAbertura >= 0 ? parseExcelDate(row[colDataAbertura]) : '';
    const rawDataFechVal = colDataFechamento >= 0 ? parseExcelDate(row[colDataFechamento]) : '';
    const rawTipoVal = colTipoManut >= 0 ? String(row[colTipoManut] || '').trim() : '';
    const rawPrioVal = colPrioridade >= 0 ? String(row[colPrioridade] || '').trim() : '';
    const rawStatusVal = colStatus >= 0 ? String(row[colStatus] || '').trim() : '';
    const rawDeptVal = colDepartamento >= 0 ? String(row[colDepartamento] || '').trim() : '';
    const rawSolicVal = colSolicitante >= 0 ? String(row[colSolicitante] || '').trim() : '';
    const rawTecnicoVal = colTecnico >= 0 ? String(row[colTecnico] || '').trim() : '';
    const rawDescVal = colDescricao >= 0 ? String(row[colDescricao] || '').trim() : '';
    const rawAcoesVal = colAcoes >= 0 ? String(row[colAcoes] || '').trim() : '';
    const rawCustoVal = colCusto >= 0 ? parseCurrency(row[colCusto]) : 0;
    const rawParadaVal = colTempoParada >= 0 ? parseFloat(String(row[colTempoParada]).replace(',', '.')) || 0 : 0;
    const rawObsVal = colObs >= 0 ? String(row[colObs] || '').trim() : '';

    // Verifica se possui dados mínimos de O.S
    const hasMeaningfulContent = 
      rawEquipVal || rawDescVal || rawOsVal || rawTagVal || rawAcoesVal || rawDeptVal;
    if (!hasMeaningfulContent) continue;

    // Atualiza forward-fill
    if (rawDataAbVal) lastKnownData = rawDataAbVal;
    if (rawDeptVal) lastKnownDepartamento = rawDeptVal;
    if (rawSolicVal) lastKnownSolicitante = rawSolicVal;
    if (rawTipoVal) lastKnownTipo = parseTipoManutencao(rawTipoVal);

    // Determina número inteiro da O.S
    let numOsInt = 0;
    const digitsFromCol = rawOsVal.replace(/\D/g, '');
    if (digitsFromCol) {
      numOsInt = parseInt(digitsFromCol, 10);
    }
    if (!numOsInt || isNaN(numOsInt) || numOsInt <= 0) {
      numOsInt = seqCounter++;
    }

    const formattedOs = `OS-${String(numOsInt).padStart(2, '0')}`;
    let docId = formattedOs;

    // Garante ID único no batch e sem colisão no Firestore
    let disambigCounter = 2;
    while (
      usedIdsInBatch.has(docId) || 
      (importMode === 'append' && existingSet.has(docId))
    ) {
      docId = `${formattedOs}_${disambigCounter}`;
      disambigCounter++;
    }
    usedIdsInBatch.add(docId);

    const finalTipo = rawTipoVal ? parseTipoManutencao(rawTipoVal) : lastKnownTipo;
    const finalPrioridade = rawPrioVal ? parsePrioridade(rawPrioVal) : 'Média';
    const finalStatus = rawStatusVal ? parseOsStatus(rawStatusVal) : 'ABERTA';

    const nowIso = new Date().toISOString();

    orders.push({
      id: docId,
      numeroOs: numOsInt,
      numeroOSFormatado: formattedOs,
      dataAbertura: rawDataAbVal || lastKnownData,
      solicitante: rawSolicVal || lastKnownSolicitante,
      abertoPor: rawSolicVal || lastKnownSolicitante,
      departamento: rawDeptVal || lastKnownDepartamento,
      setor: rawDeptVal || lastKnownDepartamento,
      equipamento: rawEquipVal || (rawTagVal ? `Ativo ${rawTagVal}` : 'Equipamento Geral'),
      nomeEquipamento: rawEquipVal || (rawTagVal ? `Ativo ${rawTagVal}` : 'Equipamento Geral'),
      ativoTag: rawTagVal || undefined,
      equipamentoTag: rawTagVal || undefined,
      tipoManutencao: finalTipo,
      prioridade: finalPrioridade,
      status: finalStatus,
      descricaoOcorrencia: rawDescVal || (rawAcoesVal ? `Manutenção: ${rawAcoesVal}` : 'Manutenção corretiva / preventiva geral solicitada.'),
      descricao: rawDescVal || rawAcoesVal || '',
      acoesRealizadas: rawAcoesVal || undefined,
      solucaoAplicada: rawAcoesVal || undefined,
      tecnicoResponsavel: rawTecnicoVal || 'Equipe de Manutenção',
      responsavel: rawTecnicoVal || 'Equipe de Manutenção',
      dataFechamento: rawDataFechVal || (finalStatus === 'CONCLUIDA' ? (rawDataAbVal || lastKnownData) : undefined),
      custo: rawCustoVal,
      tempoParadaHoras: rawParadaVal,
      maquinaParada: rawParadaVal > 0,
      observacoes: rawObsVal || undefined,
      criadoEm: nowIso,
      atualizadoEm: nowIso
    });
  }

  return {
    orders,
    mappedColumns,
    headerRowIndex: bestHeaderIndex,
    totalRawRows: rawData.length
  };
}

export const ImportarOsExcelModal: React.FC<ImportarOsExcelModalProps> = ({
  isOpen,
  onClose,
  onImportSuccess,
  currentCount = 0,
  existingIds = [],
  proximoNumeroInicial = 1
}) => {
  const { notify } = useNotify();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fileName, setFileName] = useState<string>('');
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [sheetStats, setSheetStats] = useState<Record<string, number>>({});
  
  const [parsedOrders, setParsedOrders] = useState<OrdemServico[]>([]);
  const [mappedColumns, setMappedColumns] = useState<Record<string, string>>({});
  const [headerRowFound, setHeaderRowFound] = useState<number>(-1);

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const applySheetParsing = (wb: XLSX.WorkBook, sheet: string, mode: 'append' | 'replace') => {
    try {
      const res = parseOsSheet(wb, sheet, existingIds, mode, proximoNumeroInicial);
      setParsedOrders(res.orders);
      setMappedColumns(res.mappedColumns);
      setHeaderRowFound(res.headerRowIndex);

      if (res.orders.length === 0) {
        setErrorMsg(`A aba "${sheet}" não contém Ordens de Serviço identificáveis.`);
      } else {
        setErrorMsg(null);
      }
    } catch (err: any) {
      console.error('Erro ao interpretar planilha de O.S:', err);
      setErrorMsg(`Erro ao processar aba "${sheet}": ${err?.message}`);
      setParsedOrders([]);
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
        const wb = XLSX.read(data, { type: 'array', cellDates: true, raw: false });

        if (!wb.SheetNames || wb.SheetNames.length === 0) {
          throw new Error('O arquivo não possui nenhuma planilha legível.');
        }

        setWorkbook(wb);
        setSheetNames(wb.SheetNames);

        const stats: Record<string, number> = {};
        let bestSheet = wb.SheetNames[0];
        let maxFound = -1;

        wb.SheetNames.forEach(sheet => {
          const res = parseOsSheet(wb, sheet, existingIds, importMode, proximoNumeroInicial);
          stats[sheet] = res.orders.length;
          if (res.orders.length > maxFound) {
            maxFound = res.orders.length;
            bestSheet = sheet;
          }
        });

        setSheetStats(stats);
        setSelectedSheet(bestSheet);
        applySheetParsing(wb, bestSheet, importMode);

      } catch (err: any) {
        console.error('Erro ao processar arquivo de O.S:', err);
        setErrorMsg(err?.message || 'Falha ao ler arquivo Excel.');
        setParsedOrders([]);
        setWorkbook(null);
      } finally {
        setIsProcessing(false);
      }
    };

    reader.onerror = () => {
      setErrorMsg('Erro de leitura do arquivo no disco.');
      setIsProcessing(false);
    };

    reader.readAsArrayBuffer(file);
  };

  const handleSheetChange = (newSheet: string) => {
    setSelectedSheet(newSheet);
    if (workbook) {
      applySheetParsing(workbook, newSheet, importMode);
    }
  };

  const handleModeChange = (newMode: 'append' | 'replace') => {
    setImportMode(newMode);
    if (workbook && selectedSheet) {
      applySheetParsing(workbook, selectedSheet, newMode);
    }
  };

  // Gera modelo oficial de Ordens de Serviço para download
  const handleDownloadTemplate = () => {
    const templateData = [
      {
        'Nº O.S': 'OS-01',
        'Data Abertura': '10/09/2026',
        'Equipamento / Ativo': 'Elevador de Canecas 01',
        'Tag Ativo': 'ELV-01',
        'Departamento': 'Armazém',
        'Solicitante': 'Operação Armazém',
        'Tipo Manutenção': 'Corretiva',
        'Prioridade': 'Alta',
        'Status': 'CONCLUIDA',
        'Descrição da Ocorrência': 'Ruído excessivo no redutor e aquecimento do mancal superior.',
        'Ações Realizadas': 'Substituídos rolamentos 6208 e realizada lubrificação com graxa Mobilith.',
        'Técnico Responsável': 'Gustavo',
        'Data Conclusão': '11/09/2026',
        'Custo (R$)': 450.00,
        'Tempo Parada (h)': 2.5,
        'Observações': 'Equipamento testado e liberado para operação em plena carga.'
      },
      {
        'Nº O.S': 'OS-02',
        'Data Abertura': '10/09/2026',
        'Equipamento / Ativo': 'Compressor Schulz 40 PCM',
        'Tag Ativo': 'CMP-02',
        'Departamento': 'Classificação',
        'Solicitante': 'Laboratório de Café',
        'Tipo Manutenção': 'Preventiva',
        'Prioridade': 'Média',
        'Status': 'EM_EXECUCAO',
        'Descrição da Ocorrência': 'Plano preventivo quinzenal: checagem de nível de óleo e correias.',
        'Ações Realizadas': 'Completado óleo sintético e ajustada tensão das correias.',
        'Técnico Responsável': 'Wilian',
        'Data Conclusão': '',
        'Custo (R$)': 180.00,
        'Tempo Parada (h)': 0.5,
        'Observações': 'Preventiva programada executada sem desvios.'
      },
      {
        'Nº O.S': 'OS-03',
        'Data Abertura': '10/09/2026',
        'Equipamento / Ativo': 'Mesa Densimétrica 02',
        'Tag Ativo': 'MSD-02',
        'Departamento': 'Rebenefício',
        'Solicitante': 'Supervisão de Produção',
        'Tipo Manutenção': 'Emergencial',
        'Prioridade': 'Urgente',
        'Status': 'ABERTA',
        'Descrição da Ocorrência': 'Rompimento da correia do ventilador de exaustão, linha parada.',
        'Ações Realizadas': '',
        'Técnico Responsável': 'Equipe Interna',
        'Data Conclusão': '',
        'Custo (R$)': 0.00,
        'Tempo Parada (h)': 1.0,
        'Observações': 'Aguardando requisição da nova correia no almoxarifado.'
      }
    ];

    const ws = XLSX.utils.json_to_sheet(templateData);
    ws['!cols'] = [
      { wch: 12 }, // Nº O.S
      { wch: 14 }, // Data Abertura
      { wch: 28 }, // Equipamento / Ativo
      { wch: 14 }, // Tag Ativo
      { wch: 18 }, // Departamento
      { wch: 22 }, // Solicitante
      { wch: 16 }, // Tipo Manutenção
      { wch: 14 }, // Prioridade
      { wch: 16 }, // Status
      { wch: 38 }, // Descrição da Ocorrência
      { wch: 38 }, // Ações Realizadas
      { wch: 22 }, // Técnico Responsável
      { wch: 16 }, // Data Conclusão
      { wch: 14 }, // Custo (R$)
      { wch: 18 }, // Tempo Parada (h)
      { wch: 38 }  // Observações
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Ordens de Serviço');
    XLSX.writeFile(wb, 'modelo_importacao_ordens_servico_talos.xlsx');
  };

  const handleConfirmImport = async () => {
    if (parsedOrders.length === 0) return;
    setIsImporting(true);
    setErrorMsg(null);
    try {
      await onImportSuccess(parsedOrders, importMode);
      onClose();
    } catch (err: any) {
      console.error('Erro ao gravar O.S no banco:', err);
      setErrorMsg(err?.message || 'Erro ao gravar Ordens de Serviço no banco de dados.');
    } finally {
      setIsImporting(false);
    }
  };

  const concluidasCount = parsedOrders.filter(o => o.status === 'CONCLUIDA' || (o.status as any) === 'Concluído').length;
  const abertasCount = parsedOrders.filter(o => o.status === 'ABERTA' || (o.status as any) === 'Em Aberto').length;
  const execucaoCount = parsedOrders.filter(o => o.status === 'EM_EXECUCAO' || (o.status as any) === 'Em Execução').length;
  const totalCusto = parsedOrders.reduce((acc, o) => acc + (o.custo || 0), 0);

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
            <div className="p-2.5 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
              <FileSpreadsheet size={22} />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                Importar Planilha de Ordens de Serviço (O.S)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Carregue arquivos (.xlsx, .xls, .csv) de manutenções corretivas, preventivas e emergenciais.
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
            className="border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-400 rounded-3xl p-6 text-center cursor-pointer transition-colors bg-slate-50/50 dark:bg-slate-950/20 group"
          >
            <input 
              ref={fileInputRef}
              type="file" 
              accept=".xlsx, .xls, .csv" 
              onChange={handleFileUpload} 
              className="hidden" 
            />
            <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform shadow-xs">
              <UploadCloud size={28} />
            </div>
            <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-1">
              {fileName ? fileName : 'Clique ou arraste sua planilha Excel de O.S aqui'}
            </h4>
            <p className="text-xs text-slate-400 dark:text-slate-500 max-w-sm mx-auto">
              Compatível com planilhas de histórico ou fila de Ordens de Serviço (.xlsx, .xls, .csv).
            </p>
          </div>

          {/* Seletor de Abas da Planilha */}
          {sheetNames.length > 1 && (
            <div className="p-4 rounded-2xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Layers size={18} className="text-blue-600 dark:text-blue-400 shrink-0" />
                <div>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                    Selecione a Aba de Ordens de Serviço:
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Auto-selecionamos a aba com maior volume de ordens detectadas.
                  </span>
                </div>
              </div>
              <select
                value={selectedSheet}
                onChange={(e) => handleSheetChange(e.target.value)}
                className="px-3 py-1.5 text-xs font-bold rounded-xl bg-white dark:bg-slate-800 border border-blue-300 dark:border-blue-700 text-slate-800 dark:text-slate-100 shadow-xs focus:ring-2 focus:ring-blue-500"
              >
                {sheetNames.map(name => (
                  <option key={name} value={name}>
                    {name} ({sheetStats[name] ?? 0} ordens detectadas)
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Modo de Gravação: Substituir Base vs Acrescentar */}
          {parsedOrders.length > 0 && (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 space-y-2.5">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                Modo de Gravação no Sistema:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label 
                  className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                    importMode === 'append'
                      ? 'bg-blue-50/60 dark:bg-blue-950/30 border-blue-500 text-slate-900 dark:text-white'
                      : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="importMode"
                    value="append"
                    checked={importMode === 'append'}
                    onChange={() => handleModeChange('append')}
                    className="mt-0.5 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <span className="text-xs font-black block text-blue-700 dark:text-blue-400">
                      Acrescentar às O.S Existentes (Recomendado)
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug block mt-0.5">
                      Mantém as ordens já registradas ({currentCount} O.S) e adiciona as {parsedOrders.length} novas ordens da planilha sem apagar o histórico.
                    </span>
                  </div>
                </label>

                <label 
                  className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                    importMode === 'replace'
                      ? 'bg-amber-50/60 dark:bg-amber-950/30 border-amber-500 text-slate-900 dark:text-white'
                      : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="importMode"
                    value="replace"
                    checked={importMode === 'replace'}
                    onChange={() => handleModeChange('replace')}
                    className="mt-0.5 text-amber-600 focus:ring-amber-500"
                  />
                  <div>
                    <span className="text-xs font-black block text-amber-700 dark:text-amber-400">
                      Substituir Base Completa de O.S
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug block mt-0.5">
                      Limpa as Ordens de Serviço anteriores e redefine a base exatamente conforme as linhas da planilha.
                    </span>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* Dicas e Download de Modelo */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <HelpCircle size={15} className="text-blue-500 shrink-0" />
              <span>Colunas esperadas: Nº O.S, Data, Equipamento, Departamento, Tipo, Prioridade, Status, Descrição, Solução, Custo.</span>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="text-blue-600 dark:text-blue-400 font-bold hover:underline flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Download size={14} />
              <span>Baixar Modelo Exemplo (.xlsx)</span>
            </button>
          </div>

          {/* Pré-visualização com Estatísticas se houver registros */}
          {parsedOrders.length > 0 && (
            <div className="space-y-3 animate-fade-in">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Eye size={16} className="text-blue-500" />
                  <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    Pré-visualização: {parsedOrders.length} Ordens Identificadas {totalCusto > 0 ? `(R$ ${totalCusto.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})` : ''}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300/40 flex items-center gap-1">
                    <CheckCircle2 size={12} />
                    {concluidasCount} Concluídas
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300/40 flex items-center gap-1">
                    <AlertCircle size={12} />
                    {abertasCount} Em Aberto
                  </span>
                  {execucaoCount > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-300/40 flex items-center gap-1">
                      <Wrench size={12} />
                      {execucaoCount} Em Execução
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

              {/* Tabela de Amostra */}
              <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden max-h-60 overflow-y-auto custom-scrollbar">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold sticky top-0">
                    <tr>
                      <th className="p-2.5">Nº O.S</th>
                      <th className="p-2.5">Equipamento</th>
                      <th className="p-2.5">Departamento</th>
                      <th className="p-2.5">Tipo</th>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5">Prioridade</th>
                      <th className="p-2.5">Data Abertura</th>
                      <th className="p-2.5">Técnico</th>
                      <th className="p-2.5 text-right">Custo (R$)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {parsedOrders.slice(0, 20).map((r, i) => (
                      <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="p-2.5 font-mono font-bold text-blue-600 dark:text-blue-400">{r.numeroOSFormatado || `#${r.numeroOs}`}</td>
                        <td className="p-2.5 font-semibold text-slate-800 dark:text-slate-200">{r.equipamento}</td>
                        <td className="p-2.5 text-slate-600 dark:text-slate-400">{r.departamento}</td>
                        <td className="p-2.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            r.tipoManutencao === 'Preventiva'
                              ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300'
                              : r.tipoManutencao === 'Emergencial'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                          }`}>
                            {r.tipoManutencao}
                          </span>
                        </td>
                        <td className="p-2.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            r.status === 'CONCLUIDA'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : r.status === 'EM_EXECUCAO'
                              ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                          }`}>
                            {r.status}
                          </span>
                        </td>
                        <td className="p-2.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            r.prioridade === 'Urgente'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                              : r.prioridade === 'Alta'
                              ? 'bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}>
                            {r.prioridade}
                          </span>
                        </td>
                        <td className="p-2.5 font-mono text-[11px] text-slate-500">{r.dataAbertura.split('-').reverse().join('/')}</td>
                        <td className="p-2.5 text-slate-600 dark:text-slate-400 text-[11px]">{r.tecnicoResponsavel || '—'}</td>
                        <td className="p-2.5 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                          {r.custo ? r.custo.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {parsedOrders.length > 20 && (
                <p className="text-[11px] text-slate-400 text-center font-medium">
                  + {parsedOrders.length - 20} outras Ordens de Serviço serão importadas com sucesso.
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
            disabled={parsedOrders.length === 0 || isImporting || isProcessing}
            className="px-5 py-2.5 text-xs font-black text-white bg-blue-600 hover:bg-blue-700 active:scale-95 rounded-xl transition flex items-center gap-2 shadow-md disabled:opacity-50 cursor-pointer"
          >
            {isImporting ? (
              <>
                <Clock className="w-4 h-4 animate-spin" />
                <span>Gravando {parsedOrders.length} O.S no Banco...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Confirmar e Importar {parsedOrders.length > 0 ? `(${parsedOrders.length} O.S)` : ''}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

// src/components/controleGoteiras/components/ImportarGoteirasExcelModal.tsx
// Modal Especializado e Robusto para Importação da Planilha de Goteiras (tblGoteiras)
// Suporta 100% dos registros, células mescladas, auto-detecção de cabeçalho e prevenção contra duplicidades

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
  RefreshCw
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { GoteiraRecord, GoteiraStatus, GoteiraPrioridade } from '../types';
import { useNotify } from '../../../context/NotificationContext';

interface ImportarGoteirasExcelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: (records: GoteiraRecord[], mode: 'append' | 'replace') => Promise<void>;
  currentCount?: number;
  existingIds?: string[];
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

interface ParseSheetResult {
  records: GoteiraRecord[];
  mappedColumns: Record<string, string>;
  headerRowIndex: number;
  totalRawRows: number;
}

// Analisa uma aba da planilha e extrai os registros
function parseSheetData(
  wb: XLSX.WorkBook,
  sheetName: string,
  existingIds: string[] = [],
  importMode: 'append' | 'replace' = 'replace'
): ParseSheetResult {
  const ws = wb.Sheets[sheetName];
  if (!ws) {
    return { records: [], mappedColumns: {}, headerRowIndex: -1, totalRawRows: 0 };
  }

  // 1. Desdobra células mescladas (Merge Ranges) para que nenhuma linha filha fique sem valor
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
    return { records: [], mappedColumns: {}, headerRowIndex: -1, totalRawRows: rawData?.length || 0 };
  }

  // 3. Localização de cabeçalho por pontuação (Scoring Header Detection)
  // Escaneia até a linha 60 para achar a linha com mais colunas-alvo
  const maxSearchRows = Math.min(rawData.length, 60);
  let bestHeaderIndex = -1;
  let maxScore = -1;

  for (let r = 0; r < maxSearchRows; r++) {
    const row = rawData[r];
    if (!row || !Array.isArray(row)) continue;
    const rowTexts = row.map(normalizeStr);
    const rowJoined = rowTexts.join(' ');

    let score = 0;
    if (/\b(id|codigo|cod|n|no|num|numero|item)\b/.test(rowJoined)) score += 1;
    if (rowTexts.some(c => c.includes('local') || c.includes('rua') || c.includes('setor') || c.includes('galpao') || c.includes('area'))) score += 2;
    if (rowTexts.some(c => c.includes('terca') || c.includes('viga'))) score += 2;
    if (rowTexts.some(c => c.includes('quadrado') || c.includes('posic') || c.includes('eixo') || c.includes('pilar') || c.includes('quadrante'))) score += 2;
    if (rowTexts.some(c => c.includes('status') || c.includes('situac') || c.includes('estado'))) score += 1.5;
    if (rowTexts.some(c => c.includes('prioridad') || c.includes('urgenc'))) score += 1.5;
    if (rowTexts.some(c => c.includes('verific') || c.includes('solicit') || c.includes('manut') || c.includes('data'))) score += 1.5;
    if (rowTexts.some(c => c.includes('tecnic') || c.includes('respons') || c.includes('equipe'))) score += 1;
    if (rowTexts.some(c => c.includes('obs') || c.includes('detalh') || c.includes('descric'))) score += 1;

    // Linhas de títulos possuem apenas 1 ou 2 células preenchidas, ignore-as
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
      if (rowTexts.some(c => c.includes('local') || c.includes('rua') || c.includes('terca'))) {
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

  // 4. Mapeamento preciso de cada coluna (com prioridade e prevenção de colisões)
  // Terça é mapeada PRIMEIRO para jamais colidir com "Nº" de ID
  const colTerca = normHeaders.findIndex(h => h.includes('terca') || h.includes('viga'));
  const colLocal = normHeaders.findIndex(h => h.includes('local') || h.includes('rua') || h.includes('setor') || h.includes('galpao') || h.includes('area'));
  const colQuadrado = normHeaders.findIndex(h => h.includes('quadrado') || h.includes('posic') || h.includes('eixo') || h.includes('pilar') || h.includes('quadrante'));
  const colStatus = normHeaders.findIndex(h => h.includes('status') || h.includes('situac') || h.includes('estado'));
  const colPrioridade = normHeaders.findIndex(h => h.includes('prioridad') || h.includes('urgenc'));
  
  // Datas
  const colDataVerif = normHeaders.findIndex(h => h.includes('verific') || (h.includes('data') && !h.includes('solicit') && !h.includes('manut') && !h.includes('abert') && !h.includes('conclu')));
  const colDataSolic = normHeaders.findIndex(h => h.includes('solicit') || h.includes('abert') || h.includes('chamad'));
  const colDataManut = normHeaders.findIndex(h => h.includes('manut') || h.includes('repar') || h.includes('conclu') || h.includes('fechament') || h.includes('execuc'));
  
  // Técnicos e Observações
  const colTecnicos = normHeaders.findIndex(h => h.includes('tecnic') || h.includes('respons') || h.includes('equipe') || h.includes('executor'));
  const colObs = normHeaders.findIndex(h => h.includes('obs') || h.includes('detalh') || h.includes('descric') || h.includes('comentar') || h.includes('historico'));

  // ID: exclui estritamente colunas já mapeadas e termos de outras colunas
  let colId = normHeaders.findIndex((h, idx) => {
    if (
      idx === colTerca || 
      idx === colLocal || 
      idx === colQuadrado || 
      idx === colStatus || 
      idx === colPrioridade || 
      idx === colDataVerif || 
      idx === colDataSolic || 
      idx === colDataManut || 
      idx === colTecnicos || 
      idx === colObs
    ) {
      return false;
    }
    const clean = h.replace(/[^a-z0-9]/g, '');
    if (/^(id|codigo|cod|n|no|num|numero|item|goteira)$/i.test(clean)) return true;
    if (/\b(id|codigo|cod)\b/i.test(h)) return true;
    return false;
  });

  // Se não achou ID, e a coluna 0 está livre, verifica se serve de ID
  if (colId === -1 && colLocal !== 0 && colTerca !== 0 && colQuadrado !== 0 && colStatus !== 0) {
    const h0 = normHeaders[0] || '';
    if (!h0 || h0.includes('id') || h0.includes('item') || h0.includes('n') || h0.includes('cod')) {
      colId = 0;
    }
  }

  const mappedColumns: Record<string, string> = {};
  if (colId >= 0) mappedColumns['ID'] = rawHeaders[colId] || `Col ${colId + 1}`;
  if (colLocal >= 0) mappedColumns['Local / Rua'] = rawHeaders[colLocal] || `Col ${colLocal + 1}`;
  if (colTerca >= 0) mappedColumns['Nº Terça'] = rawHeaders[colTerca] || `Col ${colTerca + 1}`;
  if (colQuadrado >= 0) mappedColumns['Posição'] = rawHeaders[colQuadrado] || `Col ${colQuadrado + 1}`;
  if (colStatus >= 0) mappedColumns['Status'] = rawHeaders[colStatus] || `Col ${colStatus + 1}`;
  if (colPrioridade >= 0) mappedColumns['Prioridade'] = rawHeaders[colPrioridade] || `Col ${colPrioridade + 1}`;

  // 5. Extração de registros com forward-fill e garantia de unicidade de IDs
  const records: GoteiraRecord[] = [];
  const usedIdsInBatch = new Set<string>();
  const existingSet = new Set(existingIds.map(String));

  let lastKnownLocal = '';
  let lastKnownTerca = '';
  let autoSeq = 1;

  for (let r = bestHeaderIndex + 1; r < rawData.length; r++) {
    const row = rawData[r];
    if (!row || !Array.isArray(row)) continue;

    // Pula linhas totalmente em branco
    const hasData = row.some(c => String(c || '').trim() !== '');
    if (!hasData) continue;

    // Pula linhas de totais, subtotais ou resumo no rodapé da tabela
    const rowJoined = row.map(c => normalizeStr(c)).join(' ');
    if (/^(total|subtotal|soma|resumo|contagem|media|totais)\b/i.test(rowJoined)) {
      continue;
    }

    const rawLocalVal = colLocal >= 0 ? String(row[colLocal] || '').trim() : '';
    const rawTercaVal = colTerca >= 0 ? String(row[colTerca] || '').trim() : '';
    const rawQuadradoVal = colQuadrado >= 0 ? String(row[colQuadrado] || '').trim() : '';
    const rawStatusVal = colStatus >= 0 ? String(row[colStatus] || '').trim() : '';
    const rawPrioVal = colPrioridade >= 0 ? String(row[colPrioridade] || '').trim() : '';
    const rawIdVal = colId >= 0 ? String(row[colId] || '').trim() : '';
    const rawTecnicosVal = colTecnicos >= 0 ? String(row[colTecnicos] || '').trim() : '';
    const rawObsVal = colObs >= 0 ? String(row[colObs] || '').trim() : '';

    // Verifica se a linha tem qualquer dado de goteira
    const hasMeaningfulGoteiraContent = 
      rawLocalVal || rawTercaVal || rawQuadradoVal || rawIdVal || rawStatusVal || rawObsVal || rawTecnicosVal;
    if (!hasMeaningfulGoteiraContent) continue;

    // Atualiza forward-fill
    if (rawLocalVal) lastKnownLocal = rawLocalVal;
    if (rawTercaVal) lastKnownTerca = rawTercaVal;

    const finalLocal = rawLocalVal || lastKnownLocal || 'Geral / Não Especificado';
    const finalTerca = rawTercaVal || 'S/N';
    const finalQuadrado = rawQuadradoVal || 'N/A';

    // Status padronizado
    let statusParsed: GoteiraStatus = 'Pendente';
    const stNorm = normalizeStr(rawStatusVal);
    if (
      stNorm.includes('conclu') || 
      stNorm.includes('feito') || 
      stNorm.includes('ok') || 
      stNorm.includes('finaliz') || 
      stNorm.includes('realiz') || 
      stNorm.includes('atendid')
    ) {
      statusParsed = 'Concluído';
    } else if (
      stNorm.includes('anda') || 
      stNorm.includes('execu') || 
      stNorm.includes('iniciad') || 
      stNorm.includes('analis')
    ) {
      statusParsed = 'Em Andamento';
    }

    // Prioridade padronizada
    let prioParsed: GoteiraPrioridade = 'Média';
    const prioNorm = normalizeStr(rawPrioVal);
    if (prioNorm.includes('urg') || prioNorm.includes('crit') || prioNorm.includes('emerg')) {
      prioParsed = 'Urgente';
    } else if (prioNorm.includes('alt') || prioNorm.includes('high')) {
      prioParsed = 'Alta';
    } else if (prioNorm.includes('baix') || prioNorm.includes('low')) {
      prioParsed = 'Baixa';
    }

    // Datas
    const dataVerif = colDataVerif >= 0 ? parseExcelDate(row[colDataVerif]) : '';
    const dataSolic = colDataSolic >= 0 ? parseExcelDate(row[colDataSolic]) : '';
    const dataManut = colDataManut >= 0 ? parseExcelDate(row[colDataManut]) : '';

    // Técnicos
    const tecnicos = rawTecnicosVal 
      ? rawTecnicosVal.split(/[,;\/\+&]|\be\b/i).map(t => t.trim()).filter(Boolean)
      : [];

    // ID único e sem colisão
    let baseId = rawIdVal;
    if (!baseId || baseId.toLowerCase() === 'undefined' || baseId.toLowerCase() === 'null') {
      baseId = `GOT-${String(autoSeq).padStart(3, '0')}`;
    }
    autoSeq++;

    // Desambiguação de IDs repetidos na própria planilha ou no Firestore
    let candidateId = baseId;
    let disambigCounter = 2;
    while (
      usedIdsInBatch.has(candidateId) || 
      (importMode === 'append' && existingSet.has(candidateId))
    ) {
      candidateId = `${baseId}_${disambigCounter}`;
      disambigCounter++;
    }
    usedIdsInBatch.add(candidateId);

    records.push({
      id: candidateId,
      localRua: finalLocal,
      numeroTerca: finalTerca,
      quadradoPosicao: finalQuadrado,
      status: statusParsed,
      prioridade: prioParsed,
      dataVerificacao: dataVerif || new Date().toISOString().split('T')[0],
      dataSolicitacao: dataSolic || '',
      dataManutencao: dataManut || '',
      tecnicos,
      observacoes: rawObsVal,
      origemPlanilha: true,
      criadoEm: new Date().toISOString()
    });
  }

  return { 
    records, 
    mappedColumns, 
    headerRowIndex: bestHeaderIndex, 
    totalRawRows: rawData.length 
  };
}

export const ImportarGoteirasExcelModal: React.FC<ImportarGoteirasExcelModalProps> = ({
  isOpen,
  onClose,
  onImportSuccess,
  currentCount = 0,
  existingIds = []
}) => {
  const { notify } = useNotify();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fileName, setFileName] = useState<string>('');
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [sheetStats, setSheetStats] = useState<Record<string, number>>({});
  
  const [parsedRecords, setParsedRecords] = useState<GoteiraRecord[]>([]);
  const [mappedColumns, setMappedColumns] = useState<Record<string, string>>({});
  const [headerRowFound, setHeaderRowFound] = useState<number>(-1);

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importMode, setImportMode] = useState<'append' | 'replace'>('replace');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  // Processa uma aba específica do workbook
  const applySheetParsing = (wb: XLSX.WorkBook, sheet: string, mode: 'append' | 'replace') => {
    try {
      const res = parseSheetData(wb, sheet, existingIds, mode);
      setParsedRecords(res.records);
      setMappedColumns(res.mappedColumns);
      setHeaderRowFound(res.headerRowIndex);

      if (res.records.length === 0) {
        setErrorMsg(`A aba "${sheet}" não contém registros reconhecíveis de goteiras.`);
      } else {
        setErrorMsg(null);
      }
    } catch (err: any) {
      console.error('Erro ao interpretar aba da planilha:', err);
      setErrorMsg(`Erro ao processar a aba "${sheet}": ${err?.message}`);
      setParsedRecords([]);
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
          throw new Error('O arquivo não possui nenhuma planilha/aba legível.');
        }

        setWorkbook(wb);
        setSheetNames(wb.SheetNames);

        // Analisa todas as abas e calcula quantos registros cada uma produz
        const stats: Record<string, number> = {};
        let bestSheet = wb.SheetNames[0];
        let maxFound = -1;

        wb.SheetNames.forEach(sheet => {
          const res = parseSheetData(wb, sheet, existingIds, importMode);
          stats[sheet] = res.records.length;
          if (res.records.length > maxFound) {
            maxFound = res.records.length;
            bestSheet = sheet;
          }
        });

        setSheetStats(stats);
        setSelectedSheet(bestSheet);
        applySheetParsing(wb, bestSheet, importMode);

      } catch (err: any) {
        console.error('Erro ao ler arquivo Excel:', err);
        setErrorMsg(err?.message || 'Falha ao processar arquivo Excel. Certifique-se de carregar um arquivo .xlsx ou .xls.');
        setParsedRecords([]);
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

  const handleDownloadTemplate = () => {
    const templateData = [
      {
        'ID': 'GOT-001',
        'Local / Rua': 'Rua 04',
        'Nº Terça': 'Terça 03',
        'Quadrado / Posição': 'Q-02',
        'Status': 'Pendente',
        'Prioridade': 'Alta',
        'Data Verificação': '2026-03-01',
        'Data Solicitação': '2026-03-02',
        'Data Manutenção': '',
        'Técnicos Responsáveis': 'Gustavo, Wilian',
        'Observações': 'Infiltração na telha translúcida'
      },
      {
        'ID': 'GOT-002',
        'Local / Rua': 'Galpão Principal',
        'Nº Terça': 'Terça 12',
        'Quadrado / Posição': 'Eixo A',
        'Status': 'Concluído',
        'Prioridade': 'Média',
        'Data Verificação': '2026-02-15',
        'Data Solicitação': '2026-02-15',
        'Data Manutenção': '2026-02-20',
        'Técnicos Responsáveis': 'Equipe Externa',
        'Observações': 'Substituídos 3 parafusos com arruela de vedação'
      }
    ];

    const ws = XLSX.utils.json_to_sheet(templateData);
    ws['!cols'] = [
      { wch: 12 }, // ID
      { wch: 22 }, // Local / Rua
      { wch: 14 }, // Nº Terça
      { wch: 20 }, // Quadrado / Posição
      { wch: 14 }, // Status
      { wch: 14 }, // Prioridade
      { wch: 16 }, // Data Verificação
      { wch: 16 }, // Data Solicitação
      { wch: 16 }, // Data Manutenção
      { wch: 24 }, // Técnicos Responsáveis
      { wch: 38 }  // Observações
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Registro de Goteiras');
    XLSX.writeFile(wb, 'modelo_importacao_goteiras_talos.xlsx');
  };

  const handleConfirmImport = async () => {
    if (parsedRecords.length === 0) return;
    setIsImporting(true);
    setErrorMsg(null);
    try {
      await onImportSuccess(parsedRecords, importMode);
      onClose();
    } catch (err: any) {
      console.error('Erro na importação para o banco:', err);
      setErrorMsg(err?.message || 'Erro ao gravar registros no banco de dados.');
    } finally {
      setIsImporting(false);
    }
  };

  const concluidasCount = parsedRecords.filter(r => r.status === 'Concluído').length;
  const pendentesCount = parsedRecords.filter(r => r.status === 'Pendente').length;
  const andamentoCount = parsedRecords.filter(r => r.status === 'Em Andamento').length;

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
                Importar Planilha Oficial de Goteiras (tblGoteiras)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Lê todas as linhas da planilha com suporte automático a células mescladas, status e datas.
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
            className="border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-cyan-500 dark:hover:border-cyan-400 rounded-3xl p-6 text-center cursor-pointer transition-colors bg-slate-50/50 dark:bg-slate-950/20 group"
          >
            <input 
              ref={fileInputRef}
              type="file" 
              accept=".xlsx, .xls, .csv" 
              onChange={handleFileUpload} 
              className="hidden" 
            />
            <div className="w-14 h-14 mx-auto rounded-2xl bg-cyan-100 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform shadow-xs">
              <UploadCloud size={28} />
            </div>
            <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-1">
              {fileName ? fileName : 'Clique ou arraste sua planilha Excel aqui'}
            </h4>
            <p className="text-xs text-slate-400 dark:text-slate-500 max-w-sm mx-auto">
              Compatível com sua base oficial (.xlsx, .xls) contendo a tabela <strong className="text-slate-700 dark:text-slate-300">tblGoteiras</strong>.
            </p>
          </div>

          {/* Seletor de Abas da Planilha se houver mais de uma */}
          {sheetNames.length > 1 && (
            <div className="p-4 rounded-2xl bg-cyan-50/50 dark:bg-cyan-950/20 border border-cyan-200/60 dark:border-cyan-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Layers size={18} className="text-cyan-600 dark:text-cyan-400 shrink-0" />
                <div>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                    Selecione a Aba com a Base de Goteiras:
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Auto-selecionamos a aba com maior número de registros.
                  </span>
                </div>
              </div>
              <select
                value={selectedSheet}
                onChange={(e) => handleSheetChange(e.target.value)}
                className="px-3 py-1.5 text-xs font-bold rounded-xl bg-white dark:bg-slate-800 border border-cyan-300 dark:border-cyan-700 text-slate-800 dark:text-slate-100 shadow-xs focus:ring-2 focus:ring-cyan-500"
              >
                {sheetNames.map(name => (
                  <option key={name} value={name}>
                    {name} ({sheetStats[name] ?? 0} goteiras detectadas)
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Modo de Importação: Substituir Base vs Acrescentar */}
          {parsedRecords.length > 0 && (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 space-y-2.5">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                Modo de Gravação no Sistema:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label 
                  className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                    importMode === 'replace'
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-500 text-slate-900 dark:text-white'
                      : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="importMode"
                    value="replace"
                    checked={importMode === 'replace'}
                    onChange={() => handleModeChange('replace')}
                    className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
                  />
                  <div>
                    <span className="text-xs font-black block text-emerald-700 dark:text-emerald-400">
                      Substituir Base Existente (Recomendado)
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug block mt-0.5">
                      Limpa os registros anteriores e grava todos os {parsedRecords.length} registros fiéis da planilha, corrigindo duplicidades e registros parciais anteriores.
                    </span>
                  </div>
                </label>

                <label 
                  className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                    importMode === 'append'
                      ? 'bg-cyan-50/60 dark:bg-cyan-950/30 border-cyan-500 text-slate-900 dark:text-white'
                      : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="importMode"
                    value="append"
                    checked={importMode === 'append'}
                    onChange={() => handleModeChange('append')}
                    className="mt-0.5 text-cyan-600 focus:ring-cyan-500"
                  />
                  <div>
                    <span className="text-xs font-black block text-cyan-700 dark:text-cyan-400">
                      Acrescentar aos Registros Existentes
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug block mt-0.5">
                      Mantém o que já está cadastrado no sistema ({currentCount} goteiras) e adiciona os {parsedRecords.length} novos registros.
                    </span>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* Dicas e Download de Modelo */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <HelpCircle size={15} className="text-cyan-500 shrink-0" />
              <span>Colunas mapeadas automaticamente por palavras-chave com desdobramento de células mescladas.</span>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="text-cyan-600 dark:text-cyan-400 font-bold hover:underline flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <FileSpreadsheet size={14} className="text-emerald-500" />
              <span>Baixar Modelo (.xlsx)</span>
            </button>
          </div>

          {/* Pré-visualização com Estatísticas se houver registros */}
          {parsedRecords.length > 0 && (
            <div className="space-y-3 animate-fade-in">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Eye size={16} className="text-emerald-500" />
                  <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    Sucesso: {parsedRecords.length} Goteiras Identificadas na Base
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300/40">
                    {concluidasCount} Concluídas
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300/40">
                    {pendentesCount} Pendentes
                  </span>
                  {andamentoCount > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-300/40">
                      {andamentoCount} Em Andamento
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
                      <th className="p-2.5">ID</th>
                      <th className="p-2.5">Local / Rua</th>
                      <th className="p-2.5">Terça</th>
                      <th className="p-2.5">Posição</th>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5">Prioridade</th>
                      <th className="p-2.5">Verificação</th>
                      <th className="p-2.5">Técnicos</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {parsedRecords.slice(0, 20).map((r, i) => (
                      <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="p-2.5 font-mono font-bold text-cyan-600 dark:text-cyan-400">{r.id}</td>
                        <td className="p-2.5 font-semibold text-slate-800 dark:text-slate-200">{r.localRua}</td>
                        <td className="p-2.5 text-slate-600 dark:text-slate-400">{r.numeroTerca}</td>
                        <td className="p-2.5 text-slate-600 dark:text-slate-400">{r.quadradoPosicao}</td>
                        <td className="p-2.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            r.status === 'Concluído' 
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' 
                              : r.status === 'Em Andamento'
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
                        <td className="p-2.5 text-slate-500 font-mono text-[11px]">{r.dataVerificacao || '—'}</td>
                        <td className="p-2.5 text-slate-600 dark:text-slate-400 text-[11px]">
                          {r.tecnicos.length > 0 ? r.tecnicos.join(', ') : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {parsedRecords.length > 20 && (
                <p className="text-[11px] text-slate-400 text-center font-medium">
                  + {parsedRecords.length - 20} outras goteiras serão importadas com sucesso.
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
            disabled={parsedRecords.length === 0 || isImporting || isProcessing}
            className="px-5 py-2.5 text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 active:scale-95 rounded-xl transition flex items-center gap-2 shadow-md disabled:opacity-50 cursor-pointer"
          >
            {isImporting ? (
              <>
                <Clock className="w-4 h-4 animate-spin" />
                <span>Gravando {parsedRecords.length} Goteiras no Banco...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Confirmar e Importar {parsedRecords.length > 0 ? `(${parsedRecords.length} Goteiras)` : ''}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

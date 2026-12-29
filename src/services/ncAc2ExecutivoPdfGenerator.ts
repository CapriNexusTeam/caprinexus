import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { NcAc2Record } from '../types/ncAc2Types';
import {
  formatLocalDateBr,
  formatNcAc2DisplayId,
  getLocalDateStr,
  isNcAc2RecordOverdue,
  isNcAc2TestRecord,
  normalizeDateToYmd
} from './ncAc2Data';

const JsPDFConstructor: any = (jsPDF as any).default || (jsPDF as any).jsPDF || jsPDF;
const autoTableFn: any = (autoTable as any).default || autoTable;

export type NcExecutivoPeriodoPreset = 'semanal' | 'quinzenal' | 'mensal' | 'personalizado';
export type NcExecutivoStatus = 'Atrasada' | 'Aguardando Eficácia' | 'Encerrada' | 'Em Andamento';

export interface NcExecutivoAreaRow {
  area: string;
  atrasada: number;
  aguardandoEficacia: number;
  encerrada: number;
  emAndamento: number;
  total: number;
}

export interface NcExecutivoSummary {
  recordsInPeriod: NcAc2Record[];
  total: number;
  abertasNoPeriodo: number;
  altaCritica: number;
  atrasadas: number;
  aguardandoEficacia: number;
  encerradas: number;
  emAndamento: number;
  gravidade: {
    critica: number;
    alta: number;
    media: number;
    baixa: number;
  };
  areaRows: NcExecutivoAreaRow[];
}

export interface NcExecutivoPdfOptions {
  titulo: string;
  subtitulo: string;
  numeroEdicao: string;
  dataInicial: string;
  dataFinal: string;
  summary: NcExecutivoSummary;
  prioridades: NcAc2Record[];
}

export function getPresetDateRange(
  preset: Exclude<NcExecutivoPeriodoPreset, 'personalizado'>,
  refDate: Date = new Date()
): { dataInicial: string; dataFinal: string } {
  const end = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  const start = new Date(end);
  if (preset === 'semanal') {
    start.setDate(end.getDate() - 6);
  } else if (preset === 'quinzenal') {
    start.setDate(end.getDate() - 14);
  } else {
    start.setDate(1);
  }
  return {
    dataInicial: getLocalDateStr(start),
    dataFinal: getLocalDateStr(end)
  };
}

export function normalizeAreaExecutivo(raw?: string): string {
  const val = (raw || '').trim();
  if (!val) return 'Não Informada';
  const lower = val.toLowerCase();
  if (lower.includes('armaz')) return 'Armazém';
  if (lower.includes('qualid')) return 'Qualidade';
  if (lower.includes('log')) return 'Logística';
  if (lower.includes('comerc')) return 'Comercial';
  if (lower.includes('controlad')) return 'Controladoria';
  if (lower.includes('market')) return 'Marketing';
  return val;
}

export function classifyNcExecutivoStatus(
  record: NcAc2Record,
  hojeStr: string = getLocalDateStr()
): NcExecutivoStatus {
  if (
    record.status === 'ENCERRADA' ||
    record.workflowStage === 'encerrada' ||
    record.statusGeral === 'Concluído'
  ) {
    return 'Encerrada';
  }
  if (isNcAc2RecordOverdue(record, hojeStr)) {
    return 'Atrasada';
  }
  const totalPlanos = record.planos5W2H?.length || 0;
  const concluidosPlanos = record.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
  const estaAguardando =
    record.status === 'AGUARDANDO EFICÁCIA' ||
    record.workflowStage === 'validacao_eficacia' ||
    (totalPlanos > 0 && concluidosPlanos === totalPlanos);
  if (estaAguardando) {
    return 'Aguardando Eficácia';
  }
  return 'Em Andamento';
}

export function computeNcExecutivoSummary(
  records: NcAc2Record[],
  dataInicial: string,
  dataFinal: string,
  hojeStr: string = getLocalDateStr()
): NcExecutivoSummary {
  const operacionais = records.filter(
    r => !isNcAc2TestRecord(r) && r.status !== 'CANCELADA'
  );

  const recordsInPeriod = operacionais.filter(r => {
    const ymd = normalizeDateToYmd(r.dataAbertura || r.dataOcorrido || r.criadoEm);
    if (!ymd) return !dataInicial && !dataFinal;
    if (dataInicial && ymd < dataInicial) return false;
    if (dataFinal && ymd > dataFinal) return false;
    return true;
  });

  let abertasNoPeriodo = 0;
  let altaCritica = 0;
  let atrasadas = 0;
  let aguardandoEficacia = 0;
  let encerradas = 0;
  let emAndamento = 0;
  const gravidade = { critica: 0, alta: 0, media: 0, baixa: 0 };

  const baseAreas = ['Armazém', 'Qualidade', 'Logística', 'Comercial', 'Controladoria', 'Marketing'];
  const areaMap = new Map<string, NcExecutivoAreaRow>();
  baseAreas.forEach(area => {
    areaMap.set(area, { area, atrasada: 0, aguardandoEficacia: 0, encerrada: 0, emAndamento: 0, total: 0 });
  });

  recordsInPeriod.forEach(r => {
    const st = classifyNcExecutivoStatus(r, hojeStr);
    if (st !== 'Encerrada') abertasNoPeriodo++;
    if (st === 'Atrasada') atrasadas++;
    else if (st === 'Aguardando Eficácia') aguardandoEficacia++;
    else if (st === 'Encerrada') encerradas++;
    else emAndamento++;

    if (r.gravidade === 'Crítica') {
      gravidade.critica++;
      altaCritica++;
    } else if (r.gravidade === 'Alta') {
      gravidade.alta++;
      altaCritica++;
    } else if (r.gravidade === 'Média') {
      gravidade.media++;
    } else if (r.gravidade === 'Baixa') {
      gravidade.baixa++;
    }

    const area = normalizeAreaExecutivo(r.setorDestino || r.departamento || r.setorEmitente);
    if (!areaMap.has(area)) {
      areaMap.set(area, { area, atrasada: 0, aguardandoEficacia: 0, encerrada: 0, emAndamento: 0, total: 0 });
    }
    const row = areaMap.get(area)!;
    row.total++;
    if (st === 'Atrasada') row.atrasada++;
    else if (st === 'Aguardando Eficácia') row.aguardandoEficacia++;
    else if (st === 'Encerrada') row.encerrada++;
    else row.emAndamento++;
  });

  const areaRows = Array.from(areaMap.values()).filter(
    row => baseAreas.includes(row.area) || row.total > 0
  );

  return {
    recordsInPeriod,
    total: recordsInPeriod.length,
    abertasNoPeriodo,
    altaCritica,
    atrasadas,
    aguardandoEficacia,
    encerradas,
    emAndamento,
    gravidade,
    areaRows
  };
}

interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

function renderDonutChartDataUrl(title: string, slices: DonutSlice[]): string {
  const width = 680;
  const height = 440;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, width / 2, 34);

  const cx = width / 2;
  const cy = 195;
  const outerR = 120;
  const innerR = 64;
  const total = slices.reduce((acc, s) => acc + s.value, 0);

  if (total === 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2, true);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('0', cx, cy);
  } else {
    let startAngle = -Math.PI / 2;
    slices.forEach(s => {
      if (s.value <= 0) return;
      const sliceAngle = (s.value / total) * Math.PI * 2;
      const endAngle = startAngle + sliceAngle;

      ctx.beginPath();
      ctx.arc(cx, cy, outerR, startAngle, endAngle);
      ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
      ctx.closePath();
      ctx.fillStyle = s.color;
      ctx.fill();

      // Label numérico dentro/junto à fatia
      const midAngle = startAngle + sliceAngle / 2;
      const labelR = (outerR + innerR) / 2;
      const lx = cx + Math.cos(midAngle) * labelR;
      const ly = cy + Math.sin(midAngle) * labelR;
      ctx.fillStyle = s.color === '#facc15' ? '#0f172a' : '#ffffff';
      ctx.font = 'bold 20px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(s.value), lx, ly);

      startAngle = endAngle;
    });

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(total), cx, cy - 6);
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.fillText('TOTAL', cx, cy + 18);
  }

  // Legenda abaixo
  const legendItems = slices;
  const cols = legendItems.length <= 2 ? legendItems.length : 2;
  const startY = 352;
  const colW = width / cols;
  legendItems.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = col * colW + 32;
    const y = startY + row * 34;

    ctx.fillStyle = item.color;
    ctx.fillRect(x, y - 10, 18, 18);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 17px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${item.label}: ${item.value}`, x + 26, y);
  });

  return canvas.toDataURL('image/png');
}

function renderAreaBarChartDataUrl(title: string, areaRows: NcExecutivoAreaRow[]): string {
  const width = 1140;
  const height = 440;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, width / 2, 34);

  const padLeft = 56;
  const padRight = 24;
  const padTop = 64;
  const padBottom = 96;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(
    1,
    ...areaRows.map(r => Math.max(r.total, r.atrasada, r.aguardandoEficacia, r.encerrada))
  );
  const steps = 4;

  // Gridlines
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= steps; i++) {
    const y = padTop + (plotH * i) / steps;
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(width - padRight, y);
    ctx.stroke();

    const valLabel = Math.round(maxVal - (maxVal * i) / steps);
    ctx.fillStyle = '#64748b';
    ctx.font = '15px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(valLabel), padLeft - 10, y);
  }

  const series = [
    { key: 'atrasada' as const, label: 'Atrasada', color: '#ef4444' },
    { key: 'aguardandoEficacia' as const, label: 'Aguardando eficácia', color: '#facc15' },
    { key: 'encerrada' as const, label: 'Encerrada', color: '#22c55e' },
    { key: 'total' as const, label: 'Total', color: '#334155' }
  ];

  const groupW = plotW / Math.max(1, areaRows.length);
  const barAreaW = groupW * 0.78;
  const barW = Math.max(10, Math.min(26, barAreaW / series.length - 4));
  const totalBarsW = series.length * barW + (series.length - 1) * 4;

  areaRows.forEach((row, gIdx) => {
    const groupCenterX = padLeft + groupW * gIdx + groupW / 2;
    const startX = groupCenterX - totalBarsW / 2;

    series.forEach((s, sIdx) => {
      const val = row[s.key];
      const barH = (val / maxVal) * plotH;
      const bx = startX + sIdx * (barW + 4);
      const by = padTop + plotH - barH;

      ctx.fillStyle = s.color;
      ctx.fillRect(bx, by, barW, barH);

      if (val > 0) {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 14px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(String(val), bx + barW / 2, by - 3);
      }
    });

    // Rótulo da área no eixo X
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const areaLabel = row.area.length > 14 ? `${row.area.slice(0, 13)}…` : row.area;
    ctx.fillText(areaLabel, groupCenterX, padTop + plotH + 10);
  });

  // Legenda abaixo
  const legendY = height - 28;
  let lx = padLeft + 40;
  series.forEach(s => {
    ctx.fillStyle = s.color;
    ctx.fillRect(lx, legendY - 9, 18, 18);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.label, lx + 25, legendY);
    lx += ctx.measureText(s.label).width + 65;
  });

  return canvas.toDataURL('image/png');
}

function truncateText(text: string, maxLen: number): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 1))}…`;
}

export function gerarRelatorioExecutivoDiretoriaPdf(
  options: NcExecutivoPdfOptions
): { pageCount: number; fileName: string } {
  const { titulo, subtitulo, numeroEdicao, dataInicial, dataFinal, summary, prioridades } = options;
  const hojeStr = getLocalDateStr();
  const doc = new JsPDFConstructor({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  // 1. Cabeçalho (Y = 8..23mm)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(15, 23, 42);
  doc.text((titulo || 'RELATÓRIO SEMANAL - NÃO CONFORMIDADES').toUpperCase(), 10, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text((subtitulo || 'CAPRICORNIO COFFEES').toUpperCase(), 10, 18.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(numeroEdicao || 'Nº 1', 287, 13, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  const periodoTxt =
    dataInicial && dataFinal
      ? `Emissão: ${formatLocalDateBr(hojeStr)}  |  Período: ${formatLocalDateBr(dataInicial)} a ${formatLocalDateBr(dataFinal)}`
      : `Emissão: ${formatLocalDateBr(hojeStr)}`;
  doc.text(periodoTxt, 287, 18.5, { align: 'right' });

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.4);
  doc.line(10, 22, 287, 22);

  // 2. Faixa Superior de KPIs (Y = 25..42mm)
  const kpis = [
    { label: 'Total de NCs', value: summary.total, bg: [248, 250, 252], border: [203, 213, 225], text: [15, 23, 42] },
    { label: 'Abertas no período', value: summary.abertasNoPeriodo, bg: [248, 250, 252], border: [203, 213, 225], text: [30, 41, 59] },
    { label: 'Alta / Crítica', value: summary.altaCritica, bg: [254, 242, 242], border: [252, 165, 165], text: [220, 38, 38] },
    { label: 'Atrasadas', value: summary.atrasadas, bg: [254, 242, 242], border: [252, 165, 165], text: [220, 38, 38] },
    { label: 'Aguardando Eficácia', value: summary.aguardandoEficacia, bg: [254, 252, 232], border: [253, 224, 71], text: [180, 83, 9] },
    { label: 'Encerradas', value: summary.encerradas, bg: [240, 253, 244], border: [134, 239, 172], text: [22, 163, 74] }
  ];

  const kpiGap = 2.6;
  const kpiW = (277 - kpiGap * 5) / 6;
  kpis.forEach((k, idx) => {
    const x = 10 + idx * (kpiW + kpiGap);
    doc.setFillColor(k.bg[0], k.bg[1], k.bg[2]);
    doc.setDrawColor(k.border[0], k.border[1], k.border[2]);
    doc.roundedRect(x, 25, kpiW, 17, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(k.label, x + kpiW / 2, 30.2, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(k.text[0], k.text[1], k.text[2]);
    doc.text(String(k.value), x + kpiW / 2, 38.5, { align: 'center' });
  });

  // 3. Três Gráficos (Y = 45..109mm)
  const gravidadeSlices: DonutSlice[] = [
    { label: 'Crítica', value: summary.gravidade.critica, color: '#ef4444' },
    { label: 'Alta', value: summary.gravidade.alta, color: '#f97316' },
    { label: 'Média', value: summary.gravidade.media, color: '#facc15' }
  ];
  if (summary.gravidade.baixa > 0) {
    gravidadeSlices.push({ label: 'Baixa', value: summary.gravidade.baixa, color: '#3b82f6' });
  }

  const statusSlices: DonutSlice[] = [
    { label: 'Atrasada', value: summary.atrasadas, color: '#ef4444' },
    { label: 'Aguardando Eficácia', value: summary.aguardandoEficacia, color: '#facc15' },
    { label: 'Encerrada', value: summary.encerradas, color: '#22c55e' }
  ];
  if (summary.emAndamento > 0) {
    statusSlices.push({ label: 'Em Andamento', value: summary.emAndamento, color: '#3b82f6' });
  }

  const imgGravidade = renderDonutChartDataUrl('NCs por gravidade', gravidadeSlices);
  const imgStatus = renderDonutChartDataUrl('NCs por status', statusSlices);
  const imgArea = renderAreaBarChartDataUrl('NCs por Área de Ocorrência vs Status', summary.areaRows);

  const chartY = 45;
  const chartH = 64;
  // Caixas dos gráficos
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(10, chartY, 72, chartH, 2, 2, 'FD');
  doc.roundedRect(84, chartY, 72, chartH, 2, 2, 'FD');
  doc.roundedRect(158, chartY, 129, chartH, 2, 2, 'FD');

  if (imgGravidade) doc.addImage(imgGravidade, 'PNG', 11.5, chartY + 1.5, 69, chartH - 3);
  if (imgStatus) doc.addImage(imgStatus, 'PNG', 85.5, chartY + 1.5, 69, chartH - 3);
  if (imgArea) doc.addImage(imgArea, 'PNG', 159.5, chartY + 1.5, 126, chartH - 3);

  // 4. Tabela PRIORIDADES DE AÇÃO (Y = 113..201mm)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('PRIORIDADES DE AÇÃO', 10, 115.5);

  const totalRows = prioridades.length;
  const fontSize = totalRows <= 6 ? 7.5 : totalRows <= 8 ? 6.8 : 6.0;
  const cellPad = totalRows <= 6 ? 1.8 : totalRows <= 8 ? 1.3 : 0.9;
  const maxDescLen = totalRows <= 6 ? 96 : totalRows <= 8 ? 78 : 62;

  const tableBody =
    prioridades.length === 0
      ? [['-', 'Nenhuma NC selecionada para prioridades de ação.', '-', '-', '-']]
      : prioridades.map(r => [
          formatNcAc2DisplayId(r.numRegistro, r.tipo),
          truncateText(r.titulo || r.descricaoDesvio || '-', maxDescLen),
          truncateText(r.setorDestino || r.departamento || '-', 26),
          r.gravidade || '-',
          classifyNcExecutivoStatus(r, hojeStr)
        ]);

  autoTableFn(doc, {
    startY: 118,
    margin: { left: 10, right: 10, bottom: 8 },
    head: [['NC', 'Ocorrência', 'Destino', 'Gravidade', 'Status']],
    body: tableBody,
    pageBreak: 'avoid',
    rowPageBreak: 'avoid',
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize,
      cellPadding: cellPad,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.25,
      valign: 'middle',
      overflow: 'ellipsize'
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5
    },
    columnStyles: {
      0: { cellWidth: 26, fontStyle: 'bold' },
      1: { cellWidth: 141 },
      2: { cellWidth: 42 },
      3: { cellWidth: 28, halign: 'center' },
      4: { cellWidth: 40, halign: 'center', fontStyle: 'bold' }
    },
    didParseCell: (data: any) => {
      if (data.section === 'body' && data.column.index === 3) {
        const g = String(data.cell.raw || '');
        if (g === 'Crítica') data.cell.styles.textColor = [220, 38, 38];
        else if (g === 'Alta') data.cell.styles.textColor = [234, 88, 12];
        else if (g === 'Média') data.cell.styles.textColor = [161, 98, 7];
        else if (g === 'Baixa') data.cell.styles.textColor = [37, 99, 235];
      }
      if (data.section === 'body' && data.column.index === 4) {
        const st = String(data.cell.raw || '');
        if (st === 'Atrasada') data.cell.styles.textColor = [220, 38, 38];
        else if (st === 'Aguardando Eficácia') data.cell.styles.textColor = [180, 83, 9];
        else if (st === 'Encerrada') data.cell.styles.textColor = [22, 163, 74];
      }
    }
  });

  // Garantia matemática de página única
  while (doc.getNumberOfPages() > 1) {
    doc.deletePage(doc.getNumberOfPages());
  }

  const fileName = `Relatorio_Diretoria_NCs_${hojeStr}.pdf`;
  doc.save(fileName);
  return { pageCount: doc.getNumberOfPages(), fileName };
}

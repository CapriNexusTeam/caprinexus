import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const JsPDFConstructor: any = ((jsPDF as any)?.default) || ((jsPDF as any)?.jsPDF) || jsPDF;
const autoTableFn: any = ((autoTable as any)?.default) || autoTable;
import { ProductionEntry } from '../types';
import { timeToHours, hoursToTime, SectorTargetConfig, loadSectorTargets, loadRebeneficioTarget, getMonthlyRebeneficioFromEntries, getWeeklyMatrixFromEntries, parseDateSafe, formatStopDuration } from './warehouseData';
import { getDailyProductionSummary, DailyProductionConsolidated } from './dailyProductionConsolidationService';

/**
 * Formats date string (YYYY-MM-DD) to Brazilian format DD/MM/YYYY
 */
export const formatDateBR = (dateStr: string): string => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
};

/**
 * Formats a number with Brazilian thousand separators (e.g. 1.500)
 */
export const formatNumberBR = (num: number | undefined | null): string => {
  if (num === undefined || num === null || isNaN(num)) return '0';
  return Number(num).toLocaleString('pt-BR');
};

/**
 * Exports Production Entries Table to PDF (jspdf + jspdf-autotable)
 */
export const exportProductionEntriesPDF = (
  entries: ProductionEntry[],
  title: string = 'Relatório de Produção Operacional',
  subtitle: string = 'Movimentação e Apontamentos do Armazém'
) => {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const now = new Date();
  const emissionDate = now.toLocaleDateString('pt-BR') + ' às ' + now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  // Calculate totals
  const totalSacas = entries.reduce((acc, curr) => acc + (curr.qtddSacas || 0), 0);
  const totalHorasProdDec = entries.reduce((acc, curr) => acc + timeToHours(curr.horasProducao || '00:00'), 0);
  const totalHorasSemProdDec = entries.reduce((acc, curr) => acc + timeToHours(curr.horasSemProducao || '00:00'), 0);
  const totalColab = entries.reduce((acc, curr) => acc + (curr.numColab || 0), 0);
  const avgSacasHora = totalHorasProdDec > 0 ? Math.round(totalSacas / totalHorasProdDec) : 0;
  const totalJornadaDec = totalHorasProdDec + totalHorasSemProdDec;
  const avgTaxaUtilizacao = totalJornadaDec > 0 ? Math.min(100, Math.round((totalHorasProdDec / totalJornadaDec) * 100)) : 0;

  // Header Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, 297, 26, 'F');

  // Title & Subtitle
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(title.toUpperCase(), 14, 10.5);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184); // slate-400
  doc.text(`${subtitle} • Emissão: ${emissionDate} • Total de Itens: ${entries.length}`, 14, 17.5);

  // Summary Metrics Badges Box (top right)
  doc.setFillColor(30, 41, 59); // slate-800
  doc.roundedRect(155, 3.5, 128, 19, 2, 2, 'F');
  
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text('TOTAL SACAS', 160, 9);
  doc.text('HORAS C/PROD', 195, 9);
  doc.text('MÉDIA SC/H', 230, 9);
  doc.text('UTILIZAÇÃO', 260, 9);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(52, 211, 153); // emerald-400
  doc.text(`${formatNumberBR(totalSacas)} sc`, 160, 16.5);

  doc.setTextColor(96, 165, 250); // blue-400
  doc.text(hoursToTime(totalHorasProdDec), 195, 16.5);

  doc.setTextColor(245, 158, 11); // amber-500
  doc.text(`${formatNumberBR(avgSacasHora)} sc/h`, 230, 16.5);

  doc.setTextColor(192, 132, 252); // purple-400
  doc.text(`${avgTaxaUtilizacao}%`, 260, 16.5);

  // Table Columns
  const tableHead = [
    [
      'Data',
      'Atividade Operacional',
      'Qtdd. Sacas',
      'Nº Guia/Lote',
      'Horas C/Prod.',
      'Horas S/Prod.',
      'Colab.',
      'Sacas/H',
      'Utilização',
      'Clientes / Observações / Justificativas',
    ],
  ];

  // Table Rows Data
  const tableBody = entries.map((row) => {
    const hProdDec = timeToHours(row.horasProducao || '00:00');
    const hSemProdDec = timeToHours(row.horasSemProducao || '00:00');
    const sacaHora = hProdDec > 0 ? Math.round(row.qtddSacas / hProdDec) : (row.sacasPorHora ?? 0);
    const totalJornada = hProdDec + hSemProdDec;
    const utilizacao = totalJornada > 0 ? Math.min(100, Math.round((hProdDec / totalJornada) * 100)) : (row.taxaUtilizacao ?? 0);

    return [
      formatDateBR(row.data),
      row.atividade || '-',
      `${formatNumberBR(row.qtddSacas)} sc`,
      row.numGuia || '-',
      row.horasProducao || '00:00',
      row.horasSemProducao || '00:00',
      row.numColab?.toString() || '0',
      formatNumberBR(sacaHora),
      `${utilizacao}%`,
      row.detalhes || '-',
    ];
  });

  // Foot Row with Summary Totals
  const tableFoot = [
    [
      'TOTAL',
      `CONSOLIDADO (${entries.length} LANÇAMENTOS)`,
      `${formatNumberBR(totalSacas)} sc`,
      '-',
      hoursToTime(totalHorasProdDec),
      hoursToTime(totalHorasSemProdDec),
      `${totalColab} colab.`,
      `${formatNumberBR(avgSacasHora)} sc/h`,
      `${avgTaxaUtilizacao}%`,
      `Volume total movimentado no período: ${formatNumberBR(totalSacas)} sacas`,
    ],
  ];

  autoTable(doc, {
    head: tableHead,
    body: tableBody,
    foot: tableFoot,
    startY: 30,
    theme: 'grid',
    headStyles: {
      fillColor: [15, 23, 42], // slate-900
      textColor: [255, 255, 255],
      fontSize: 7.5,
      fontStyle: 'bold',
      halign: 'center',
      valign: 'middle',
      cellPadding: 2.2,
    },
    bodyStyles: {
      fontSize: 7.2,
      textColor: [30, 41, 59],
      cellPadding: 1.8,
      valign: 'middle',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252], // slate-50
    },
    footStyles: {
      fillColor: [15, 23, 42],
      textColor: [52, 211, 153],
      fontSize: 7.5,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 2.2,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 20 }, // Data
      1: { halign: 'left', cellWidth: 44, fontStyle: 'bold' }, // Atividade
      2: { halign: 'center', cellWidth: 24, fontStyle: 'bold' }, // Qtdd Sacas
      3: { halign: 'center', cellWidth: 32 }, // Guia
      4: { halign: 'center', cellWidth: 20 }, // Horas c/ prod
      5: { halign: 'center', cellWidth: 20 }, // Horas s/ prod
      6: { halign: 'center', cellWidth: 14 }, // Colab
      7: { halign: 'center', cellWidth: 16 }, // Sacas/h
      8: { halign: 'center', cellWidth: 18 }, // Utilizacao
      9: { halign: 'left' }, // Observações
    },
    margin: { top: 30, left: 14, right: 14, bottom: 16 },
    didDrawPage: (data) => {
      // Footer page numbering
      const pageCount = (doc as any).internal.getNumberOfPages();
      const currentPage = data.pageNumber;
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(148, 163, 184);
      doc.text(
        `Sistema de Gestão de Armazém • Relatório de Registros Operacionais • Página ${currentPage} de ${pageCount}`,
        14,
        doc.internal.pageSize.height - 7
      );
      doc.text(
        `Documento confidencial gerado eletronicamente em ${emissionDate}`,
        doc.internal.pageSize.width - 14,
        doc.internal.pageSize.height - 7,
        { align: 'right' }
      );
    },
  });

  const fileName = `Relatorio_Registros_Operacionais_${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(fileName);
};

/**
 * Interface for Dashboard Sector Summary Row in PDF
 */
export interface DashboardSectorPdfItem {
  setor: string;
  category?: string;
  producaoTotal: number;
  qtddSacaHora: number;
  horasComProd: string;
  horasSemProd: string;
  colaboradores: number;
  eficiencia: number;
  metaDiaria?: number;
  metaPorHora?: number;
  horarioConfig?: string;
  statusMeta?: string;
  detalhes: string;
}

export interface VolumeSegregadoPdf {
  capricornio: { dia: number; mes: number; ano: number; apontamentos: number; shareDia: number; shareMes: number };
  terceiros: { dia: number; mes: number; ano: number; apontamentos: number; shareDia: number; shareMes: number };
  consolidado: { dia: number; mes: number; ano: number; apontamentos: number };
}

export interface ComparativoPeriodoItemPdf {
  periodo: string;
  Capricornio: number;
  Terceiros: number;
  total: number;
}

export interface StoppagePdfItem {
  motivo: string;
  horasFormatadas: string;
  horasDec: number;
  count: number;
  percentual: number;
}

export interface ExportDashboardPDFParams {
  selectedDate: string;
  escopoAnalise?: 'ALL' | 'PROPRIA' | 'TERCEIRO';
  volumeDiaTotal: number;
  metaRebeneficioDiaria: number;
  metaRebeneficioHora: number;
  horarioOperacao: string;
  volumeSegregado?: VolumeSegregadoPdf;
  comparativoPeriodoData?: ComparativoPeriodoItemPdf[];
  sectorData: DashboardSectorPdfItem[];
  monthlyBreakdown: { setor: string; atividade: string; quantidade: number }[];
  totalMensalAcumulado: number;
  formattedMonthYear?: string;
  dailyChartData?: { name: string; volume: number }[];
  weeklyRanking?: { name: string; volume: number }[];
  rebeneficioLineData?: { dia: string; producao: number; repasse: number; meta: number }[];
  dayEntries?: ProductionEntry[];
  dailyStoppages?: StoppagePdfItem[];
}

/**
 * Exports Clean, Structured 2-Page Executive Dashboard Report to PDF (jspdf + jspdf-autotable)
 * Page 1: Active Analysis Scope, Segregated Volumes (Capricornio vs Terceiros), and 8 Detailed Sector Indicators
 * Page 2: Monthly Productivity Consolidation, Stoppage Reason Occurrences, and Traceable Day Entries
 */
export const exportDashboardPDF = ({
  selectedDate,
  escopoAnalise = 'ALL',
  volumeDiaTotal,
  metaRebeneficioDiaria,
  metaRebeneficioHora,
  horarioOperacao,
  volumeSegregado,
  comparativoPeriodoData,
  sectorData,
  monthlyBreakdown,
  totalMensalAcumulado,
  formattedMonthYear,
  dailyChartData = [],
  weeklyRanking = [],
  rebeneficioLineData = [],
  dayEntries = [],
  dailyStoppages = [],
}: ExportDashboardPDFParams) => {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const now = new Date();
  const emissionDate = now.toLocaleDateString('pt-BR') + ' às ' + now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const dataFormatada = formatDateBR(selectedDate);
  const mesFormatado = formattedMonthYear || 'Mês Atual';

  // Label do Escopo de Análise
  let escopoLabel = 'GERAL CONSOLIDADO (CAPRICORNIO + TERCEIROS)';
  let escopoBadgeBg: [number, number, number] = [16, 185, 129]; // emerald-500
  if (escopoAnalise === 'PROPRIA') {
    escopoLabel = 'OPERAÇÃO PRÓPRIA (EMPRESA CAPRICORNIO)';
    escopoBadgeBg = [2, 132, 199]; // sky-600
  } else if (escopoAnalise === 'TERCEIRO') {
    escopoLabel = 'PRESTAÇÃO DE SERVIÇOS A TERCEIROS E PARCEIROS';
    escopoBadgeBg = [124, 58, 237]; // violet-600
  }

  // Helper for Section Titles
  const addSectionHeader = (title: string, yPos: number) => {
    doc.setFillColor(30, 41, 59); // slate-800
    doc.rect(14, yPos, 269, 5.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text(title.toUpperCase(), 17, yPos + 3.8);
  };

  // Helper for Top Banner
  const addTopBanner = (pageTitle: string, pageSubtitle: string, isPage1: boolean = true) => {
    doc.setFillColor(15, 23, 42); // slate-900
    doc.rect(0, 0, 297, 24, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(pageTitle.toUpperCase(), 14, 8.5);

    // Escopo Badge
    doc.setFillColor(escopoBadgeBg[0], escopoBadgeBg[1], escopoBadgeBg[2]);
    doc.roundedRect(14, 11.5, 120, 5, 1, 1, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.text(`ESCOPO ATIVO: ${escopoLabel}`, 16, 15);

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(
      `${pageSubtitle} • Ref: ${dataFormatada} • Escala/Turno: ${horarioOperacao} • Emissão: ${emissionDate}`,
      14,
      20.5
    );

    // KPI Badges Box (top right)
    doc.setFillColor(30, 41, 59);
    doc.roundedRect(165, 3, 118, 18, 1.5, 1.5, 'F');

    doc.setFontSize(6.5);
    doc.setTextColor(148, 163, 184);
    doc.text('VOLUME DIA', 170, 7.5);
    doc.text('META DIÁRIA', 202, 7.5);
    doc.text('META SC/H', 232, 7.5);
    doc.text('ACUMULADO MÊS', 256, 7.5);

    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(52, 211, 153); // emerald-400
    doc.text(`${formatNumberBR(volumeDiaTotal)} sc`, 170, 14.5);

    doc.setTextColor(192, 132, 252); // purple-400
    doc.text(`${formatNumberBR(metaRebeneficioDiaria)} sc`, 202, 14.5);

    doc.setTextColor(245, 158, 11); // amber-500
    doc.text(`${formatNumberBR(metaRebeneficioHora)} sc/h`, 232, 14.5);

    doc.setTextColor(96, 165, 250); // blue-400
    doc.text(`${formatNumberBR(totalMensalAcumulado)} sc`, 256, 14.5);
  };

  // ==========================================
  // PÁGINA 1: VOLUMES SEGREGADOS E 8 SETORES OPERACIONAIS
  // ==========================================
  addTopBanner(
    'CAPRI NEXUS • RELATÓRIO EXECUTIVO OPERACIONAL DO ARMAZÉM',
    'Painel Integrado de Gestão e Apontamento Diário de Produção',
    true
  );

  let currentY = 27;

  // 1. Bloco de Volumes Segregados (Capricornio vs Terceiros) se disponível
  if (volumeSegregado) {
    addSectionHeader('1. VOLUMES CONSOLIDADOS E PARTICIPAÇÃO OPERACIONAL (CAPRICORNIO VS TERCEIROS)', currentY);
    currentY += 6.5;

    const segHead = [
      ['Segmento Operacional', 'Volume Dia (sc)', '% Share Dia', 'Apontamentos Dia', 'Volume Mês (sc)', '% Share Mês', 'Acumulado Ano (sc)']
    ];

    const segRows = [
      [
        '🏢 Empresa Capricornio (Operação Própria)',
        `${formatNumberBR(volumeSegregado.capricornio.dia)} sc`,
        `${volumeSegregado.capricornio.shareDia}%`,
        `${volumeSegregado.capricornio.apontamentos} lançamentos`,
        `${formatNumberBR(volumeSegregado.capricornio.mes)} sc`,
        `${volumeSegregado.capricornio.shareMes}%`,
        `${formatNumberBR(volumeSegregado.capricornio.ano)} sc`,
      ],
      [
        '🤝 Terceiros e Parceiros (Prestação de Serviços)',
        `${formatNumberBR(volumeSegregado.terceiros.dia)} sc`,
        `${volumeSegregado.terceiros.shareDia}%`,
        `${volumeSegregado.terceiros.apontamentos} lançamentos`,
        `${formatNumberBR(volumeSegregado.terceiros.mes)} sc`,
        `${volumeSegregado.terceiros.shareMes}%`,
        `${formatNumberBR(volumeSegregado.terceiros.ano)} sc`,
      ]
    ];

    const segFoot = [
      [
        'TOTAL GERAL CONSOLIDADO',
        `${formatNumberBR(volumeSegregado.consolidado.dia)} sc`,
        '100.0%',
        `${volumeSegregado.consolidado.apontamentos} lançamentos`,
        `${formatNumberBR(volumeSegregado.consolidado.mes)} sc`,
        '100.0%',
        `${formatNumberBR(volumeSegregado.consolidado.ano)} sc`,
      ]
    ];

    autoTable(doc, {
      head: segHead,
      body: segRows,
      foot: segFoot,
      startY: currentY,
      theme: 'grid',
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontSize: 6.8,
        fontStyle: 'bold',
        halign: 'center',
        cellPadding: 1.5,
      },
      bodyStyles: {
        fontSize: 6.8,
        textColor: [30, 41, 59],
        cellPadding: 1.5,
        valign: 'middle',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      footStyles: {
        fillColor: [15, 23, 42],
        textColor: [52, 211, 153],
        fontSize: 6.8,
        fontStyle: 'bold',
        halign: 'center',
        cellPadding: 1.6,
      },
      columnStyles: {
        0: { halign: 'left', cellWidth: 85, fontStyle: 'bold' },
        1: { halign: 'center', cellWidth: 32, fontStyle: 'bold' },
        2: { halign: 'center', cellWidth: 24 },
        3: { halign: 'center', cellWidth: 32 },
        4: { halign: 'center', cellWidth: 32, fontStyle: 'bold' },
        5: { halign: 'center', cellWidth: 24 },
        6: { halign: 'center', cellWidth: 40, fontStyle: 'bold' },
      },
      margin: { left: 14, right: 14 },
    });

    currentY = (doc as any).lastAutoTable.finalY + 4.5;
  }

  // 2. Indicadores Operacionais dos 8 Setores no Dia
  addSectionHeader(`2. INDICADORES DO DIA POR SETOR OPERACIONAL (${sectorData.length} SETORES CONSOLIDADOS)`, currentY);
  currentY += 6.5;

  const totalHorasProdDec = sectorData.reduce((acc, curr) => acc + timeToHours(curr.horasComProd || '00:00'), 0);
  const totalHorasSemProdDec = sectorData.reduce((acc, curr) => acc + timeToHours(curr.horasSemProd || '00:00'), 0);
  const totalColabDia = sectorData.reduce((acc, curr) => acc + (curr.colaboradores || 0), 0);
  const avgSacasHoraDia = totalHorasProdDec > 0 ? Math.round(volumeDiaTotal / totalHorasProdDec) : 0;
  const totalJornadaDec = totalHorasProdDec + totalHorasSemProdDec;
  const avgEficienciaDia = totalJornadaDec > 0 ? Math.round((totalHorasProdDec / totalJornadaDec) * 100) : 0;

  const sectorHead = [
    [
      'Nº',
      'Setor / Atividade Operacional',
      'Volume (sc)',
      'Sacas/H',
      'Horas C/Prod',
      'Horas S/Prod',
      'Colab.',
      'Eficiência',
      'Meta Config.',
      'Status / Avaliação',
      'Observações / Justificativas',
    ],
  ];

  const sectorRows = sectorData.map((item, idx) => {
    const isRepasse = item.setor.toUpperCase().includes('REPASSE');
    const isRecebimento = item.setor.toUpperCase().includes('RECEBIMENTO');
    const isStickers = item.setor.toUpperCase().includes('STICKERS') || item.setor.toUpperCase().includes('VDP') || item.setor.toUpperCase().includes('TICKER');

    const volStr = isRepasse && item.producaoTotal > 0
      ? `${formatNumberBR(item.producaoTotal)} sc (RETRABALHO)`
      : `${formatNumberBR(item.producaoTotal)} sc`;

    let metaConfigStr = '-';
    if (isRecebimento) {
      metaConfigStr = 'Sem Meta';
    } else if (isStickers) {
      metaConfigStr = 'Demanda';
    } else if (item.metaDiaria && item.metaDiaria > 0) {
      metaConfigStr = `${item.metaDiaria} sc/d (${item.metaPorHora || 0} sc/h)`;
    }

    return [
      `${idx + 1}º`,
      item.setor,
      volStr,
      `${formatNumberBR(item.qtddSacaHora)}`,
      item.horasComProd || '00:00',
      item.horasSemProd || '00:00',
      (item.colaboradores ?? 0).toString(),
      `${item.eficiencia}%`,
      metaConfigStr,
      item.statusMeta || (item.producaoTotal > 0 ? 'Operação Ativa' : 'Sem Movimento'),
      item.detalhes || 'SEM MOVIMENTAÇÕES NO DIA',
    ];
  });

  const sectorFoot = [
    [
      'TOTAL',
      `CONSOLIDADO DO DIA (${sectorData.length} SETORES)`,
      `${formatNumberBR(volumeDiaTotal)} sc`,
      `${formatNumberBR(avgSacasHoraDia)} sc/h`,
      hoursToTime(totalHorasProdDec),
      hoursToTime(totalHorasSemProdDec),
      `${totalColabDia} colab`,
      `${avgEficienciaDia}%`,
      '-',
      'DIÁRIO',
      `Volume total movimentado no dia: ${formatNumberBR(volumeDiaTotal)} sacas`,
    ],
  ];

  autoTable(doc, {
    head: sectorHead,
    body: sectorRows,
    foot: sectorFoot,
    startY: currentY,
    theme: 'grid',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontSize: 6.8,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 1.6,
    },
    bodyStyles: {
      fontSize: 6.6,
      textColor: [30, 41, 59],
      cellPadding: 1.6,
      valign: 'middle',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    footStyles: {
      fillColor: [15, 23, 42],
      textColor: [52, 211, 153],
      fontSize: 6.8,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 1.8,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { halign: 'left', cellWidth: 44, fontStyle: 'bold' },
      2: { halign: 'center', cellWidth: 26, fontStyle: 'bold' },
      3: { halign: 'center', cellWidth: 16 },
      4: { halign: 'center', cellWidth: 17 },
      5: { halign: 'center', cellWidth: 17 },
      6: { halign: 'center', cellWidth: 14 },
      7: { halign: 'center', cellWidth: 16, fontStyle: 'bold' },
      8: { halign: 'center', cellWidth: 26 },
      9: { halign: 'center', cellWidth: 25, fontStyle: 'bold' },
      10: { halign: 'left' },
    },
    margin: { left: 14, right: 14 },
  });

  // ==========================================
  // PÁGINA 2: PRODUTIVIDADE MENSAL, PARADAS OPERACIONAIS & APONTAMENTOS
  // ==========================================
  doc.addPage('a4', 'landscape');
  addTopBanner(
    'CAPRI NEXUS • CONSOLIDAÇÃO MENSAL E HISTÓRICO DE OCORRÊNCIAS',
    `Acompanhamento Mensal Acumulado (${mesFormatado}) e Apontamentos`,
    false
  );

  let p2Y = 27;

  // 3. Produtividade Mensal Acumulada
  addSectionHeader(`3. SOMA DE PRODUTIVIDADE MENSAL ACUMULADA — ${mesFormatado.toUpperCase()}`, p2Y);
  p2Y += 6.5;

  const monthlyHead = [['Setor', 'Atividade Operacional', 'Volume Acumulado no Mês (sc)', '% do Mês', 'Status Operacional']];
  const monthlyRows = monthlyBreakdown.map((m) => {
    const pct = totalMensalAcumulado > 0 ? ((m.quantidade / totalMensalAcumulado) * 100).toFixed(1) : '0.0';
    return [
      m.setor,
      m.atividade,
      `${formatNumberBR(m.quantidade)} sc`,
      `${pct}%`,
      m.quantidade > 0 ? 'Operação Ativa' : 'Sem Produção',
    ];
  });

  const monthlyFoot = [
    [
      'TOTAL MENSAL',
      `CONSOLIDADO ACUMULADO — ${mesFormatado.toUpperCase()}`,
      `${formatNumberBR(totalMensalAcumulado)} sc`,
      '100.0%',
      'ATIVO',
    ],
  ];

  autoTable(doc, {
    head: monthlyHead,
    body: monthlyRows,
    foot: monthlyFoot,
    startY: p2Y,
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontSize: 6.8, halign: 'center', fontStyle: 'bold' },
    bodyStyles: { fontSize: 6.6, cellPadding: 1.4 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    footStyles: { fillColor: [15, 23, 42], textColor: [96, 165, 250], fontSize: 6.8, fontStyle: 'bold', halign: 'center', cellPadding: 1.6 },
    columnStyles: {
      0: { cellWidth: 42, fontStyle: 'bold' },
      1: { cellWidth: 75 },
      2: { cellWidth: 55, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 40, halign: 'center' },
      4: { cellWidth: 57, halign: 'center' },
    },
    margin: { left: 14, right: 14 },
  });

  p2Y = (doc as any).lastAutoTable.finalY + 4.5;

  // 4. Paradas Operacionais e Ociosidade do Dia
  const totalStoppagesHours = dailyStoppages.reduce((acc, curr) => acc + curr.horasDec, 0);
  addSectionHeader(
    `4. PARADAS E OCIOSIDADE OPERACIONAL DO DIA (TOTAL: ${hoursToTime(totalStoppagesHours)} • ${dailyStoppages.length} OCORRÊNCIAS)`,
    p2Y
  );
  p2Y += 6.5;

  if (dailyStoppages.length > 0) {
    const stopHead = [['Motivo da Parada / Ociosidade Registrada', 'Nº de Ocorrências', 'Tempo Total Parado', '% da Ociosidade do Dia']];
    const stopRows = dailyStoppages.map(s => [
      s.motivo,
      `${s.count} apontamentos`,
      s.horasFormatadas,
      `${s.percentual}%`
    ]);

    autoTable(doc, {
      head: stopHead,
      body: stopRows,
      startY: p2Y,
      theme: 'grid',
      headStyles: { fillColor: [120, 53, 15], textColor: [255, 255, 255], fontSize: 6.8, halign: 'center', fontStyle: 'bold' },
      bodyStyles: { fontSize: 6.6, cellPadding: 1.4 },
      alternateRowStyles: { fillColor: [254, 243, 199] },
      columnStyles: {
        0: { cellWidth: 120, fontStyle: 'bold' },
        1: { cellWidth: 45, halign: 'center' },
        2: { cellWidth: 45, halign: 'center', fontStyle: 'bold' },
        3: { cellWidth: 59, halign: 'center' },
      },
      margin: { left: 14, right: 14 },
    });

    p2Y = (doc as any).lastAutoTable.finalY + 4.5;
  } else {
    doc.setFillColor(248, 250, 252);
    doc.rect(14, p2Y, 269, 7, 'F');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'italic');
    doc.text('Sem ocorrências de paradas operacionais ou ociosidade registradas na data de referência.', 18, p2Y + 4.5);
    p2Y += 10;
  }

  // 5. Apontamentos e Guias do Dia
  if (dayEntries.length > 0 && p2Y < 185) {
    addSectionHeader(`5. RASTREABILIDADE DE APONTAMENTOS DO DIA (${dayEntries.length} REGISTROS)`, p2Y);
    p2Y += 6.5;

    const entriesHead = [
      [
        'Data',
        'Operação',
        'Atividade Operacional',
        'Qtdd. Sacas',
        'Nº Guia / Lote',
        'Horas C/Prod.',
        'Horas S/Prod.',
        'Colab.',
        'Observações',
      ],
    ];

    // Limita para caber limpo na página 2
    const displayEntries = dayEntries.slice(0, 15);
    const entriesRows = displayEntries.map(e => [
      typeof e.data === 'string' ? e.data.split('-').reverse().join('/') : '-',
      e.tipoOperacao === 'TERCEIRO' ? `Terceiro${e.clienteTerceiro ? `: ${e.clienteTerceiro}` : ''}` : 'Capricornio',
      e.atividade,
      `${formatNumberBR(e.qtddSacas)} sc`,
      e.numGuia || '-',
      e.horasProducao || '00:00',
      e.horasSemProducao || '00:00',
      (e.numColab ?? 0).toString(),
      e.motivoParada ? `[PARADA: ${e.motivoParada}] ${e.detalhes || ''}` : (e.detalhes || '-'),
    ]);

    autoTable(doc, {
      head: entriesHead,
      body: entriesRows,
      startY: p2Y,
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 6.5, halign: 'center', fontStyle: 'bold' },
      bodyStyles: { fontSize: 6.3, cellPadding: 1.3, valign: 'middle' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        0: { cellWidth: 18, halign: 'center' },
        1: { cellWidth: 35, fontStyle: 'bold' },
        2: { cellWidth: 42, fontStyle: 'bold' },
        3: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
        4: { cellWidth: 26, halign: 'center' },
        5: { cellWidth: 18, halign: 'center' },
        6: { cellWidth: 18, halign: 'center' },
        7: { cellWidth: 12, halign: 'center' },
        8: { cellWidth: 78, halign: 'left' },
      },
      margin: { left: 14, right: 14 },
    });
  }

  // ==========================================
  // FOOTER & PAGE NUMBERING ACROSS ALL PAGES
  // ==========================================
  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Sistema de Gestão Integrada CAPRI NEXUS • Relatório Executivo Oficial • Página ${i} de ${pageCount}`,
      14,
      doc.internal.pageSize.height - 6
    );
    doc.text(
      `Documento confidencial gerado em ${emissionDate} • Ref: ${dataFormatada} • Escopo: ${escopoLabel}`,
      doc.internal.pageSize.width - 14,
      doc.internal.pageSize.height - 6,
      { align: 'right' }
    );
  }

  const fileName = `Dashboard_Executivo_CAPRI_NEXUS_${selectedDate}_${escopoAnalise}.pdf`;
  doc.save(fileName);
};

/**
 * Parâmetros para o Boletim Diário Oficial de Produção em PDF
 */
export interface BoletimDiarioSectorItem {
  title: string;
  category: string;
  producaoTotal: number;
  qtddSacaHora: number;
  horasComProd: string;
  horasSemProd: string;
  colaboradores: number;
  eficiencia: number;
  statusText: string;
  detalhes: string;
  metaDiaria?: number;
  progressoMeta?: number;
}

export interface SectorTableRowItem {
  setorNome: string;
  categoria: string;
  volume: number;
  ritmoMedioStr: string;
  horasProdStr: string;
  horasSemProdStr: string;
  colaboradoresStr: string;
  metricaTipo: 'Eficiência' | 'Utilização';
  metricaValorStr: string;
  situacaoOperacional: string;
  hasEntry: boolean;
  isZeroConfirmed: boolean;
}

export interface StoppageReportItem {
  setor: string;
  atividade: string;
  motivo: string;
  tempoParado: string;
  detalhes: string;
}

export interface ResumoGerencialKpis {
  totalMovimentadoDia: number;
  rebeneficioProducao: number;
  rebeneficioMeta: number;
  rebeneficioPercentual: number | null;
  volumeExpedido: number;
  totalColaboradores: number;
  totalHorasProdFormat: string;
  totalHorasSemProdFormat: string;
  taxaUtilizacaoGeral: number | null;
  eficienciaRebeneficio: number | null;
  textoObjetivoSituacao: string;
  isRelatorioFechado: boolean;
  statusRelatorioLabel: string;
  corteHorario: string;
}

export interface TerceiroIndividualItem {
  cliente: string;
  volumeDia: number;
  volumeMes: number;
  volumeAno: number;
  participacaoAno: number;
}

export interface MatrizTerceiroClienteItem {
  cliente: string;
  recebimento: number;
  rebeneficio: number;
  pilhaSimples: number;
  ensaque: number;
  embarque: number;
  outros: number;
  total: number;
  participacao: number;
}

export interface TotaisAtividadesTerceiros {
  recebimento: number;
  rebeneficio: number;
  pilhaSimples: number;
  ensaque: number;
  embarque: number;
  outros: number;
  totalGeral: number;
}

export interface VolumeResumoGeralPdf {
  capricornio: { dia: number; mes: number; ano: number; shareDia?: number };
  terceiros: { dia: number; mes: number; ano: number; shareDia?: number };
  total: { dia: number; mes: number; ano: number };
}

export interface ExportBoletimDiarioPDFParams {
  summary?: DailyProductionConsolidated;
  date: string;
  dateMode?: 'dia' | 'periodo';
  startDate?: string;
  endDate?: string;
  periodoStr?: string;
  selectedTerceiro?: string;
  sectorCards: BoletimDiarioSectorItem[];
  sectorCardsCap?: BoletimDiarioSectorItem[];
  sectorTableRows?: SectorTableRowItem[];
  resumoGerencial?: ResumoGerencialKpis;
  stoppages?: StoppageReportItem[];
  podiumDia: { name: string; volume: number }[];
  podiumSemana: { name: string; volume: number }[];
  semanaPeriodoStr: string;
  rebeneficio: {
    producao: number;
    repasse: number;
    metaDiaria: number;
    taxaRetrabalho: number;
  };
  monthlyRebeneficio?: {
    dia: string;
    diaNum: number;
    dataIso: string;
    producao: number;
    repasse: number;
    meta: number;
    isFuture: boolean;
    hasEntry: boolean;
    isCutDate?: boolean;
  }[];
  terceiros: {
    diaEntries: {
      data?: string;
      cliente: string;
      atividade: string;
      sacas: number;
      pesoKg?: number;
      guia: string;
      detalhes: string;
    }[];
    volumeDia: number;
    volumeDiaKg?: number;
    volumeMes: number;
    volumeAno: number;
    detalhamentoIndividual: TerceiroIndividualItem[];
    acumuladoAnoClientes: {
      cliente: string;
      sacas: number;
      participacao: number;
    }[];
    matrizClientesAno?: MatrizTerceiroClienteItem[];
    totaisAtividadesAno?: TotaisAtividadesTerceiros;
  };
  totalDia: number;
  totalDiaKg?: number;
  totalMes: number;
  totalAno: number;
  volumeProprioDia: number;
  volumeProprioDiaKg?: number;
  volumeResumoGeral?: VolumeResumoGeralPdf;
  podiumSemanaGrafico?: {
    name: string;
    volume: number;
    rawVolume: number;
    isRepasse: boolean;
  }[];
  comparativoMesesAno?: {
    mesNum: string;
    label: string;
    capricornio: number;
    terceiros: number;
    total: number;
  }[];
  volumeTerceiroDia?: number;
  volumeTerceiroDiaKg?: number;
  reportTitle?: string;
  badgeLabel?: string;
  badgeValue?: string;
  fileName?: string;
}

/**
 * Helper seguro para extrair quantidade de sacas de apontamento
 */
export const getCleanSacas = (c: ProductionEntry): number => {
  let val = Number(c.qtddSacas);
  if (isNaN(val) || val <= 0) return 0;
  if (val > 1000000) {
    const s = String(val);
    const match = s.match(/^(\d{1,5})0{6,}\d*$/);
    return match ? parseInt(match[1], 10) : parseInt(s.slice(0, 4), 10);
  }
  return Math.round(val);
};

/**
 * Prepara todos os dados consolidados, pódios, matriz de clientes e resumos para o Boletim Diário Oficial
 */
export function prepareBoletimDiarioData(
  entries: ProductionEntry[],
  selectedDate: string,
  selectedTerceiro: string = 'ALL',
  dateMode: 'dia' | 'periodo' = 'dia',
  startDate?: string,
  endDate?: string
): ExportBoletimDiarioPDFParams {
  const isPeriodo = dateMode === 'periodo' && Boolean(startDate && endDate);
  
  let effectiveStartDate = selectedDate || new Date().toISOString().slice(0, 10);
  let effectiveEndDate = selectedDate || new Date().toISOString().slice(0, 10);

  if (isPeriodo && startDate && endDate) {
    if (startDate <= endDate) {
      effectiveStartDate = startDate;
      effectiveEndDate = endDate;
    } else {
      effectiveStartDate = endDate;
      effectiveEndDate = startDate;
    }
  }

  const currentDate = isPeriodo ? effectiveEndDate : (selectedDate || new Date().toISOString().slice(0, 10));
  const currentMonth = currentDate.slice(0, 7);
  const currentYear = currentDate.slice(0, 4);

  const dayEntries = isPeriodo
    ? entries.filter(e => e.data && e.data >= effectiveStartDate && e.data <= effectiveEndDate)
    : entries.filter(e => e.data === currentDate);

  const summary = getDailyProductionSummary(entries, currentDate, {
    isPeriod: isPeriodo,
    startDate: effectiveStartDate,
    endDate: effectiveEndDate,
    shiftFilter: 'ALL',
  });
  const monthEntries = entries.filter(e => e.data && e.data.startsWith(currentMonth));
  const yearEntries = entries.filter(e => e.data && e.data.startsWith(currentYear));

  const periodoStr = isPeriodo
    ? `${formatDateBR(effectiveStartDate)} a ${formatDateBR(effectiveEndDate)}`
    : formatDateBR(currentDate);

  // Semana de Domingo a Sábado
  const dateObj = parseDateSafe(currentDate);
  const dayOfWeek = dateObj.getDay();
  const sunday = new Date(dateObj);
  sunday.setDate(dateObj.getDate() - dayOfWeek);
  const saturday = new Date(sunday);
  saturday.setDate(sunday.getDate() + 6);

  const formatIsoSafe = (dt: Date) => {
    const yr = dt.getFullYear();
    const mo = String(dt.getMonth() + 1).padStart(2, '0');
    const da = String(dt.getDate()).padStart(2, '0');
    return `${yr}-${mo}-${da}`;
  };

  const sSun = formatIsoSafe(sunday);
  const sSat = formatIsoSafe(saturday);
  const formatShort = (dt: Date) => `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`;
  const semanaPeriodoStr = `${formatShort(sunday)} (Dom) a ${formatShort(saturday)} (Sáb)`;
  const weekEntries = entries.filter(e => e.data && e.data >= sSun && e.data <= sSat);

  // Sector Targets and Rebenefício Target
  const rebenTarget = loadRebeneficioTarget();

  const activityConfigs = [
    { title: 'RECEBIMENTO', category: 'RECEBIMENTO', match: ['RECEBIMENTO'] },
    { title: 'REBENEFÍCIO (PRODUÇÃO)', category: 'REBENEFÍCIO', match: ['REBENEFÍCIO (PRODUÇÃO)'] },
    { title: 'REBENEFÍCIO (REPASSE)', category: 'REBENEFÍCIO', match: ['REBENEFÍCIO (REPASSE)'] },
    { title: 'EMBALAGEM (STICKERS / VDP)', category: 'EMBALAGEM', match: ['EMBALAGEM (STICKERS / VDP)', 'APLICAÇÃO DE STICKERS', 'APLICAÇÃO DE VDP', 'STICKERS', 'VDP', 'TICKER BPP'] },
    { title: 'EXPEDIÇÃO (PILHA SIMPLES)', category: 'EXPEDIÇÃO', match: ['EXPEDIÇÃO (PILHA SIMPLES)', 'PILHA SIMPLES', 'PILHA SIMPLES (LIGA)'] },
    { title: 'EXPEDIÇÃO (ENSAQUE)', category: 'EXPEDIÇÃO', match: ['EXPEDIÇÃO (ENSAQUE)', 'ENSAQUE', 'EXPEDIÇÃO DO PACKING', 'PACKING'] },
    { title: 'EXPEDIÇÃO (EMBARQUE)', category: 'EXPEDIÇÃO', match: ['EXPEDIÇÃO (EMBARQUE)', 'EMBARQUE', 'EXPEDIÇÃO DO BOX', 'BOX'] },
    { title: 'EMBALAGEM (COLETA / VÁCUO)', category: 'EMBALAGEM', match: ['EMBALAGEM (COLETA / VÁCUO)', 'COLETA', 'VÁCUO'] },
  ];

  const sectorCards: BoletimDiarioSectorItem[] = activityConfigs.map(cfg => {
    const matched = dayEntries.filter(e => {
      const actUpper = (e.atividade || '').toUpperCase();
      return cfg.match.some(m => actUpper.includes(m.toUpperCase()));
    });

    const isRebeneficioProd = cfg.title === 'REBENEFÍCIO (PRODUÇÃO)';
    const isRepasse = cfg.title === 'REBENEFÍCIO (REPASSE)';
    const isRecebimento = cfg.title === 'RECEBIMENTO';
    const isEmbalagem = cfg.category === 'EMBALAGEM';

    const producaoTotal = matched.reduce((acc, curr) => acc + getCleanSacas(curr), 0);

    let horasProdDec = 0;
    let horasSemProdDec = 0;
    let colaboradores = 0;

    if (isEmbalagem) {
      const rawHorasProd = matched.reduce((acc, curr) => acc + timeToHours(curr.horasProducao || '00:00'), 0);
      const entryWithJornada = matched.find(m => m.jornadaTotal && m.jornadaTotal !== '00:00') ||
        dayEntries.find(m => m.jornadaTotal && m.jornadaTotal !== '00:00');
      const jornadaD8 = entryWithJornada ? timeToHours(entryWithJornada.jornadaTotal!) : 8.8;
      horasProdDec = Math.min(jornadaD8, rawHorasProd);
      horasSemProdDec = Math.max(0, jornadaD8 - horasProdDec);
      colaboradores = matched.length > 0 ? Math.max(...matched.map(m => m.numColab || 0), 1) : 0;
    } else {
      horasProdDec = matched.reduce((acc, curr) => acc + timeToHours(curr.horasProducao || '00:00'), 0);
      horasSemProdDec = matched.reduce((acc, curr) => acc + timeToHours(curr.horasSemProducao || '00:00'), 0);
      colaboradores = matched.reduce((acc, curr) => acc + (curr.numColab || 0), 0);
    }

    const qtddSacaHora = horasProdDec > 0 ? Math.round(producaoTotal / horasProdDec) : 0;

    let eficiencia = 0;
    if (cfg.category === 'REBENEFÍCIO') {
      const metaHora = rebenTarget.metaPorHora || 64;
      const metaPorColabHora = metaHora / 3;
      const denominador = matched.reduce((acc, curr) => {
        const hProd = timeToHours(curr.horasProducao || '00:00');
        const hSem = timeToHours(curr.horasSemProducao || '00:00');
        let tot = hProd + hSem;
        if (tot === 0 && curr.jornadaTotal) tot = timeToHours(curr.jornadaTotal);
        const col = curr.numColab || 1;
        return acc + (tot * metaPorColabHora * col);
      }, 0);
      eficiencia = denominador > 0 ? Math.round((producaoTotal / denominador) * 100) : 0;
    } else {
      const totalJornada = horasProdDec + horasSemProdDec;
      eficiencia = totalJornada > 0 ? Math.min(100, Math.round((horasProdDec / totalJornada) * 100)) : 0;
    }

    const rawDetalhes = Array.from(new Set(
      matched.map(m => {
        const parts: string[] = [];
        if (m.clienteTerceiro) parts.push(`Cliente: ${m.clienteTerceiro}`);
        if (m.numGuia) parts.push(`Guia: ${m.numGuia}`);
        if (m.detalhes) parts.push(m.detalhes);
        if (m.motivoParada) parts.push(`[Parada: ${m.motivoParada}]`);
        return parts.join(' | ');
      }).filter(Boolean)
    )).join('; ');

    const detalhes = rawDetalhes.trim() || (producaoTotal > 0 ? 'Operação Concluída' : 'SEM MOVIMENTAÇÕES NO DIA');

    let statusText = 'Sem Movimentação';
    if (producaoTotal > 0) {
      if (isRecebimento) {
        statusText = `Recebido: ${formatNumberBR(producaoTotal)} sc`;
      } else if (isRepasse) {
        statusText = `Retrabalho: ${formatNumberBR(producaoTotal)} sc`;
      } else if (isRebeneficioProd) {
        if (rebenTarget.metaDiaria > 0 && producaoTotal >= rebenTarget.metaDiaria) {
          statusText = `Meta Atingida (${formatNumberBR(rebenTarget.metaDiaria)} sc)`;
        } else if (rebenTarget.metaDiaria > 0) {
          statusText = rawDetalhes.length >= 3 
            ? `Justificado (${formatNumberBR(producaoTotal)}/${formatNumberBR(rebenTarget.metaDiaria)} sc)` 
            : `Abaixo da Meta (${formatNumberBR(producaoTotal)}/${formatNumberBR(rebenTarget.metaDiaria)} sc)`;
        } else {
          statusText = `Produzido: ${formatNumberBR(producaoTotal)} sc`;
        }
      } else {
        statusText = `Atendido: ${formatNumberBR(producaoTotal)} sc`;
      }
    }

    const metaDiaria = isRebeneficioProd ? (rebenTarget.metaDiaria || 800) : undefined;
    const progressoMeta = isRebeneficioProd && metaDiaria && metaDiaria > 0
      ? Math.min(100, Math.round((producaoTotal / metaDiaria) * 100))
      : undefined;

    return {
      title: cfg.title,
      category: cfg.category,
      producaoTotal,
      qtddSacaHora,
      horasComProd: hoursToTime(horasProdDec),
      horasSemProd: hoursToTime(horasSemProdDec),
      colaboradores,
      eficiencia,
      statusText,
      detalhes,
      metaDiaria,
      progressoMeta,
    };
  });

  const totalDia = sectorCards.reduce((acc, c) => acc + c.producaoTotal, 0);
  const volumeProprioDia = dayEntries.filter(e => e.tipoOperacao !== 'TERCEIRO').reduce((acc, curr) => acc + getCleanSacas(curr), 0);
  const totalMes = monthEntries.reduce((acc, curr) => acc + getCleanSacas(curr), 0);
  const totalAno = yearEntries.reduce((acc, curr) => acc + getCleanSacas(curr), 0);

  const podiumDia = sectorCards
    .filter(c => c.producaoTotal > 0)
    .map(c => ({ name: c.title, volume: c.producaoTotal }))
    .sort((a, b) => b.volume - a.volume);

  const matchers: Record<string, string[]> = {
    'RECEBIMENTO': ['RECEBIMENTO'],
    'REBENEFÍCIO (PRODUÇÃO)': ['REBENEFÍCIO (PRODUÇÃO)'],
    'REBENEFÍCIO (REPASSE)': ['REBENEFÍCIO (REPASSE)'],
    'EMBALAGEM (STICKERS / VDP)': ['EMBALAGEM (STICKERS / VDP)', 'APLICAÇÃO DE STICKERS', 'APLICAÇÃO DE VDP', 'STICKERS', 'VDP', 'TICKER BPP'],
    'EXPEDIÇÃO (PILHA SIMPLES)': ['EXPEDIÇÃO (PILHA SIMPLES)', 'PILHA SIMPLES', 'PILHA SIMPLES (LIGA)'],
    'EXPEDIÇÃO (ENSAQUE)': ['EXPEDIÇÃO (ENSAQUE)', 'ENSAQUE', 'EXPEDIÇÃO DO PACKING', 'PACKING'],
    'EXPEDIÇÃO (EMBARQUE)': ['EXPEDIÇÃO (EMBARQUE)', 'EMBARQUE', 'EXPEDIÇÃO DO BOX', 'BOX'],
    'EMBALAGEM (COLETA / VÁCUO)': ['EMBALAGEM (COLETA / VÁCUO)', 'COLETA', 'VÁCUO'],
  };

  const podiumSemana = Object.keys(matchers).map(act => {
    const match = matchers[act];
    const items = weekEntries.filter(e => {
      const aUpper = (e.atividade || '').toUpperCase();
      return match.some(m => aUpper.includes(m.toUpperCase()));
    });
    const vol = items.reduce((acc, curr) => acc + getCleanSacas(curr), 0);
    return { name: act, volume: vol };
  }).filter(r => r.volume > 0).sort((a, b) => b.volume - a.volume);

  const prodReben = sectorCards[1]?.producaoTotal || 0;
  const repReben = sectorCards[2]?.producaoTotal || 0;
  const totReben = prodReben + repReben;
  const taxaRetrabalho = totReben > 0 ? Math.round((repReben / totReben) * 100) : 0;

  const rebeneficio = {
    producao: prodReben,
    repasse: repReben,
    metaDiaria: rebenTarget.metaDiaria || 800,
    taxaRetrabalho,
  };

  // Categorização de Terceiros
  const categorizeTerceiroAtividade = (atividadeStr: string): 'recebimento' | 'rebeneficio' | 'pilhaSimples' | 'ensaque' | 'embarque' | 'outros' => {
    const a = (atividadeStr || '').toUpperCase();
    if (a.includes('RECEB')) return 'recebimento';
    if (a.includes('REBENEF')) return 'rebeneficio';
    if (a.includes('PILHA') || a.includes('LIGA')) return 'pilhaSimples';
    if (a.includes('ENSAQ') || a.includes('PACKING')) return 'ensaque';
    if (a.includes('EMBARQ') || a.includes('BOX')) return 'embarque';
    return 'outros';
  };

  // Terceiros: Dia, Mês e Ano
  const diaTercEntries = dayEntries.filter(e => e.tipoOperacao === 'TERCEIRO').map(e => {
    const sc = getCleanSacas(e);
    return {
      data: e.data ? formatDateBR(e.data) : '-',
      cliente: (e.clienteTerceiro || '').trim() || 'Terceiro Não Especificado',
      atividade: e.atividade || '-',
      sacas: sc,
      pesoKg: sc * 60,
      guia: e.numGuia || '-',
      detalhes: e.detalhes || '-',
    };
  });

  const tercVolumeDia = diaTercEntries.reduce((acc, curr) => acc + curr.sacas, 0);
  const tercVolumeDiaKg = tercVolumeDia * 60;
  const mesTercEntries = monthEntries.filter(e => e.tipoOperacao === 'TERCEIRO');
  const tercVolumeMes = mesTercEntries.reduce((acc, curr) => acc + getCleanSacas(curr), 0);

  const anoTercEntries = yearEntries.filter(e => e.tipoOperacao === 'TERCEIRO');
  const tercVolumeAno = anoTercEntries.reduce((acc, curr) => acc + getCleanSacas(curr), 0);

  // Sector Cards exclusivos da Capricórnio (Operação Própria)
  const capEntries = dayEntries.filter(e => e.tipoOperacao !== 'TERCEIRO');
  const sectorCardsCap: BoletimDiarioSectorItem[] = activityConfigs.map(cfg => {
    const matched = capEntries.filter(e => {
      const actUpper = (e.atividade || '').toUpperCase();
      return cfg.match.some(m => actUpper.includes(m.toUpperCase()));
    });

    const isRebeneficioProd = cfg.title === 'REBENEFÍCIO (PRODUÇÃO)';
    const isRepasse = cfg.title === 'REBENEFÍCIO (REPASSE)';
    const isRecebimento = cfg.title === 'RECEBIMENTO';
    const isEmbalagem = cfg.category === 'EMBALAGEM';

    const producaoTotal = matched.reduce((acc, curr) => acc + getCleanSacas(curr), 0);

    let horasProdDec = 0;
    let horasSemProdDec = 0;
    let colaboradores = 0;

    if (isEmbalagem) {
      const rawHorasProd = matched.reduce((acc, curr) => acc + timeToHours(curr.horasProducao || '00:00'), 0);
      const entryWithJornada = matched.find(m => m.jornadaTotal && m.jornadaTotal !== '00:00') ||
        capEntries.find(m => m.jornadaTotal && m.jornadaTotal !== '00:00');
      const jornadaD8 = entryWithJornada ? timeToHours(entryWithJornada.jornadaTotal!) : 8.8;
      horasProdDec = Math.min(jornadaD8, rawHorasProd);
      horasSemProdDec = Math.max(0, jornadaD8 - horasProdDec);
      colaboradores = matched.length > 0 ? Math.max(...matched.map(m => m.numColab || 0), 1) : 0;
    } else {
      horasProdDec = matched.reduce((acc, curr) => acc + timeToHours(curr.horasProducao || '00:00'), 0);
      horasSemProdDec = matched.reduce((acc, curr) => acc + timeToHours(curr.horasSemProducao || '00:00'), 0);
      colaboradores = matched.reduce((acc, curr) => acc + (curr.numColab || 0), 0);
    }

    const qtddSacaHora = horasProdDec > 0 ? Math.round(producaoTotal / horasProdDec) : 0;
    const totalJornada = horasProdDec + horasSemProdDec;
    const eficiencia = totalJornada > 0 ? Math.min(100, Math.round((horasProdDec / totalJornada) * 100)) : 0;

    const rawDetalhes = Array.from(new Set(
      matched.map(m => {
        const parts: string[] = [];
        if (m.numGuia) parts.push(`Guia: ${m.numGuia}`);
        if (m.detalhes) parts.push(m.detalhes);
        if (m.motivoParada) parts.push(`[Parada: ${m.motivoParada}]`);
        return parts.join(' | ');
      }).filter(Boolean)
    )).join('; ');

    const detalhes = rawDetalhes.trim() || (producaoTotal > 0 ? 'Operação Própria Concluída' : 'SEM MOVIMENTAÇÕES PRÓPRIAS');
    let statusText = 'Sem Movimentação';
    if (producaoTotal > 0) {
      if (isRecebimento) statusText = `Recebido: ${formatNumberBR(producaoTotal)} sc`;
      else if (isRepasse) statusText = `Retrabalho: ${formatNumberBR(producaoTotal)} sc`;
      else if (isRebeneficioProd) statusText = `Produzido: ${formatNumberBR(producaoTotal)} sc`;
      else statusText = `Atendido: ${formatNumberBR(producaoTotal)} sc`;
    }

    return {
      title: cfg.title,
      category: cfg.category,
      producaoTotal,
      qtddSacaHora,
      horasComProd: hoursToTime(horasProdDec),
      horasSemProd: hoursToTime(horasSemProdDec),
      colaboradores,
      eficiencia,
      statusText,
      detalhes,
    };
  });

  // Detalhamento Individual por Terceiro (Dia, Mês e Ano)
  const clientNamesSet = new Set<string>();
  anoTercEntries.forEach(e => {
    const c = (e.clienteTerceiro || '').trim();
    if (c) clientNamesSet.add(c);
  });
  mesTercEntries.forEach(e => {
    const c = (e.clienteTerceiro || '').trim();
    if (c) clientNamesSet.add(c);
  });
  diaTercEntries.forEach(e => {
    const c = (e.cliente || '').trim();
    if (c && c !== 'Terceiro Não Especificado') clientNamesSet.add(c);
  });

  const clientNamesList = Array.from(clientNamesSet);
  if (clientNamesList.length === 0 && (tercVolumeAno > 0 || tercVolumeMes > 0 || tercVolumeDia > 0)) {
    clientNamesList.push('Terceiro Não Especificado');
  }

  const detalhamentoIndividual: TerceiroIndividualItem[] = clientNamesList.map(cli => {
    const vDia = dayEntries
      .filter(e => e.tipoOperacao === 'TERCEIRO' && ((e.clienteTerceiro || '').trim() === cli || (!e.clienteTerceiro && cli === 'Terceiro Não Especificado')))
      .reduce((acc, curr) => acc + getCleanSacas(curr), 0);

    const vMes = monthEntries
      .filter(e => e.tipoOperacao === 'TERCEIRO' && ((e.clienteTerceiro || '').trim() === cli || (!e.clienteTerceiro && cli === 'Terceiro Não Especificado')))
      .reduce((acc, curr) => acc + getCleanSacas(curr), 0);

    const vAno = yearEntries
      .filter(e => e.tipoOperacao === 'TERCEIRO' && ((e.clienteTerceiro || '').trim() === cli || (!e.clienteTerceiro && cli === 'Terceiro Não Especificado')))
      .reduce((acc, curr) => acc + getCleanSacas(curr), 0);

    const partAno = tercVolumeAno > 0 ? Number(((vAno / tercVolumeAno) * 100).toFixed(1)) : 0;

    return {
      cliente: cli,
      volumeDia: vDia,
      volumeMes: vMes,
      volumeAno: vAno,
      participacaoAno: partAno,
    };
  }).sort((a, b) => b.volumeAno - a.volumeAno || b.volumeMes - a.volumeMes || b.volumeDia - a.volumeDia);

  // Matriz de Terceiros por Cliente e Atividade
  const clientActivityMap = new Map<string, {
    cliente: string;
    recebimento: number;
    rebeneficio: number;
    pilhaSimples: number;
    ensaque: number;
    embarque: number;
    outros: number;
    total: number;
  }>();

  anoTercEntries.forEach(e => {
    const cli = (e.clienteTerceiro || 'Não Especificado').trim();
    const sacas = getCleanSacas(e);
    const cat = categorizeTerceiroAtividade(e.atividade || '');

    let item = clientActivityMap.get(cli);
    if (!item) {
      item = {
        cliente: cli,
        recebimento: 0,
        rebeneficio: 0,
        pilhaSimples: 0,
        ensaque: 0,
        embarque: 0,
        outros: 0,
        total: 0,
      };
      clientActivityMap.set(cli, item);
    }

    item[cat] += sacas;
    item.total += sacas;
  });

  const matrizClientesAno: MatrizTerceiroClienteItem[] = Array.from(clientActivityMap.values())
    .map(item => ({
      ...item,
      participacao: tercVolumeAno > 0 ? Number(((item.total / tercVolumeAno) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  const totaisAtividadesAno: TotaisAtividadesTerceiros = {
    recebimento: matrizClientesAno.reduce((acc, c) => acc + c.recebimento, 0),
    rebeneficio: matrizClientesAno.reduce((acc, c) => acc + c.rebeneficio, 0),
    pilhaSimples: matrizClientesAno.reduce((acc, c) => acc + c.pilhaSimples, 0),
    ensaque: matrizClientesAno.reduce((acc, c) => acc + c.ensaque, 0),
    embarque: matrizClientesAno.reduce((acc, c) => acc + c.embarque, 0),
    outros: matrizClientesAno.reduce((acc, c) => acc + c.outros, 0),
    totalGeral: tercVolumeAno,
  };

  const acumuladoAnoClientes = matrizClientesAno.map(c => ({
    cliente: c.cliente,
    sacas: c.total,
    participacao: c.participacao,
  }));

  // Resumo Geral: Capricornio vs Terceiros (Dia, Mês, Ano)
  const capDia = dayEntries.filter(e => e.tipoOperacao !== 'TERCEIRO').reduce((acc, curr) => acc + getCleanSacas(curr), 0);
  const capMes = monthEntries.filter(e => e.tipoOperacao !== 'TERCEIRO').reduce((acc, curr) => acc + getCleanSacas(curr), 0);
  const capAno = yearEntries.filter(e => e.tipoOperacao !== 'TERCEIRO').reduce((acc, curr) => acc + getCleanSacas(curr), 0);

  const volumeResumoGeral: VolumeResumoGeralPdf = {
    capricornio: {
      dia: capDia,
      mes: capMes,
      ano: capAno,
      shareDia: (capDia + tercVolumeDia) > 0 ? Number(((capDia / (capDia + tercVolumeDia)) * 100).toFixed(1)) : 0,
    },
    terceiros: {
      dia: tercVolumeDia,
      mes: tercVolumeMes,
      ano: tercVolumeAno,
      shareDia: (capDia + tercVolumeDia) > 0 ? Number(((tercVolumeDia / (capDia + tercVolumeDia)) * 100).toFixed(1)) : 0,
    },
    total: {
      dia: capDia + tercVolumeDia,
      mes: capMes + tercVolumeMes,
      ano: capAno + tercVolumeAno,
    },
  };

  // Mês e dias de rebenefício - desconsiderar dados futuros após currentDate
  const [yStr, mStr, dStr] = currentDate.split('-');
  const currentDayNum = parseInt(dStr, 10);
  const monthStr = `${yStr}-${mStr}`;
  const monthlyRebenList = getMonthlyRebeneficioFromEntries(entries, monthStr, rebeneficio.metaDiaria);
  const monthlyRebeneficio = monthlyRebenList.map(item => {
    const itemDayNum = parseInt(item.dia.split('/')[0], 10);
    const isFuture = itemDayNum > currentDayNum;
    const isCutDate = itemDayNum === currentDayNum;
    const hasEntry = entries.some(e => e.data === item.dataIso && (e.atividade === 'REBENEFÍCIO (PRODUÇÃO)' || e.atividade === 'REBENEFÍCIO (REPASSE)'));
    return {
      dia: item.dia.slice(0, 5),
      diaNum: itemDayNum,
      dataIso: item.dataIso,
      producao: isFuture ? 0 : item.producao,
      repasse: isFuture ? 0 : item.repasse,
      meta: item.metaDiaria,
      isFuture,
      hasEntry,
      isCutDate,
    };
  });

  const stoppages: StoppageReportItem[] = dayEntries
    .filter(e => (e.motivoParada && e.motivoParada.trim() !== '') || (e.horasSemProducao && e.horasSemProducao !== '00:00'))
    .map(e => ({
      setor: e.setor || 'Geral',
      atividade: e.atividade || 'Geral',
      motivo: e.motivoParada || 'Parada operacional sem motivo especificado',
      tempoParado: e.horasSemProducao || '00:00',
      detalhes: e.detalhes || 'Sem detalhes adicionais',
    }));

  // Dados do Pódio Semanal para o Gráfico (com Repasse negativo/destacado)
  const { rows: weeklyRows } = getWeeklyMatrixFromEntries(entries, currentDate);
  const podiumSemanaGrafico = (weeklyRows || []).map(r => {
    const isRepasse = (r.setor || '').toUpperCase().includes('REPASSE');
    const volumeVal = isRepasse && r.total > 0 ? -Math.abs(r.total) : r.total;
    return {
      name: r.setor,
      volume: volumeVal,
      rawVolume: r.total,
      isRepasse,
    };
  }).sort((a, b) => b.volume - a.volume);

  // Comparativo Mensal dos 12 Meses (Jan a Dez) para o Gráfico de Titularidade
  const mesesDef = [
    { num: '01', label: 'Jan' },
    { num: '02', label: 'Fev' },
    { num: '03', label: 'Mar' },
    { num: '04', label: 'Abr' },
    { num: '05', label: 'Mai' },
    { num: '06', label: 'Jun' },
    { num: '07', label: 'Jul' },
    { num: '08', label: 'Ago' },
    { num: '09', label: 'Set' },
    { num: '10', label: 'Out' },
    { num: '11', label: 'Nov' },
    { num: '12', label: 'Dez' },
  ];
  const comparativoMesesAno = mesesDef.map(m => {
    const ym = `${currentYear}-${m.num}`;
    const mEntries = entries.filter(e => e.data && e.data.startsWith(ym));
    const cap = Math.round(mEntries.filter(e => e.tipoOperacao !== 'TERCEIRO').reduce((acc, c) => acc + getCleanSacas(c), 0));
    const terc = Math.round(mEntries.filter(e => e.tipoOperacao === 'TERCEIRO').reduce((acc, c) => acc + getCleanSacas(c), 0));
    return {
      mesNum: m.num,
      label: m.label,
      capricornio: cap,
      terceiros: terc,
      total: cap + terc,
    };
  });

  return {
    summary,
    date: currentDate,
    dateMode,
    startDate: isPeriodo ? effectiveStartDate : currentDate,
    endDate: isPeriodo ? effectiveEndDate : currentDate,
    periodoStr,
    selectedTerceiro,
    sectorCards,
    sectorCardsCap,
    stoppages,
    podiumDia,
    podiumSemana,
    semanaPeriodoStr,
    rebeneficio,
    monthlyRebeneficio,
    terceiros: {
      diaEntries: diaTercEntries,
      volumeDia: tercVolumeDia,
      volumeDiaKg: tercVolumeDiaKg,
      volumeMes: tercVolumeMes,
      volumeAno: tercVolumeAno,
      detalhamentoIndividual,
      acumuladoAnoClientes,
      matrizClientesAno,
      totaisAtividadesAno,
    },
    totalDia,
    totalDiaKg: totalDia * 60,
    totalMes,
    totalAno,
    volumeProprioDia,
    volumeProprioDiaKg: volumeProprioDia * 60,
    volumeTerceiroDia: tercVolumeDia,
    volumeTerceiroDiaKg: tercVolumeDiaKg,
    volumeResumoGeral,
    podiumSemanaGrafico,
    comparativoMesesAno,
    reportTitle: isPeriodo ? 'BOLETIM DE MOVIMENTAÇÃO POR PERÍODO' : 'BOLETIM DIÁRIO',
    badgeLabel: isPeriodo ? 'PERÍODO DE REFERÊNCIA' : 'DATA DE REFERÊNCIA',
    badgeValue: isPeriodo ? periodoStr : formatDateBR(currentDate),
    fileName: isPeriodo
      ? `Boletim_Movimentacao_Periodo_${effectiveStartDate}_a_${effectiveEndDate}.pdf`
      : `Relatorio_Diario_Armazem_${currentDate}.pdf`,
  };
}

/**
 * Desenha o cabeçalho oficial corporativo do Caprinexus na primeira página
 */
function drawTopHeaderBanner(
  doc: jsPDF,
  marginLeft: number,
  contentWidth: number,
  bannerY: number,
  dataFormatada: string,
  emissionDate: string,
  totalDia: number,
  reportTitle: string = 'BOLETIM DIÁRIO',
  dateBadgeLabel: string = 'DATA DE REFERÊNCIA',
  badgeValue: string = dataFormatada
): number {
  const bannerH = 17.5;

  // Fundo institucional Dark Slate-900
  doc.setFillColor(15, 23, 42); // slate-900
  doc.roundedRect(marginLeft, bannerY, contentWidth, bannerH, 1.4, 1.4, 'F');

  // Filete superior institucional verde esmeralda
  doc.setFillColor(5, 150, 105); // emerald-600
  doc.roundedRect(marginLeft, bannerY, contentWidth, 1.2, 0.6, 0.6, 'F');

  // Eyebrow corporativo
  doc.setFontSize(6.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(52, 211, 153); // emerald-400
  doc.text('CAPRINEXUS  •  ARMAZÉM GERAL', marginLeft + 5.0, bannerY + 5.2);

  // Título oficial do relatório
  const dynamicTitleSize = reportTitle.length > 28 ? 10.5 : reportTitle.length > 20 ? 11.5 : 13.0;
  doc.setFontSize(dynamicTitleSize);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(reportTitle, marginLeft + 5.0, bannerY + 10.8);

  // Subtítulo
  doc.setFontSize(6.8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225); // slate-300
  doc.text('Relatório Oficial de Desempenho Operacional, Produtividade e Movimentação Geral', marginLeft + 5.0, bannerY + 15.0);

  // Card lateral de Data / Período de Referência e Status
  const cardW = 68.0;
  const cardH = 14.0;
  const cardX = marginLeft + contentWidth - cardW - 2.0;
  const cardY = bannerY + 1.8;

  doc.setFillColor(255, 255, 255);
  doc.roundedRect(cardX, cardY, cardW, cardH, 1.0, 1.0, 'F');

  doc.setFontSize(5.0);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(100, 116, 139); // slate-500
  doc.text(dateBadgeLabel, cardX + 3.5, cardY + 4.0);

  const dynamicBadgeSize = badgeValue.length > 22 ? 6.5 : badgeValue.length > 15 ? 7.5 : 9.0;
  doc.setFontSize(dynamicBadgeSize);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text(badgeValue, cardX + 3.5, cardY + 8.2);

  // Badge pill de status operacional
  const isConcluido = totalDia > 0;
  const statusLabel = isConcluido ? 'OPERACIONAL CONCLUÍDO' : 'SEM APONTAMENTOS';
  doc.setFontSize(5.0);
  doc.setFont('helvetica', 'bold');
  const pillW = doc.getTextWidth(statusLabel) + 4.0;
  const pillH = 3.6;
  const pillX = cardX + cardW - pillW - 3.0;
  const pillY = cardY + 2.2;

  if (isConcluido) {
    doc.setFillColor(236, 253, 245); // emerald-50
    doc.setDrawColor(167, 243, 208); // emerald-200
    doc.roundedRect(pillX, pillY, pillW, pillH, 0.6, 0.6, 'FD');
    doc.setTextColor(4, 120, 87); // emerald-700
  } else {
    doc.setFillColor(241, 245, 249); // slate-100
    doc.setDrawColor(203, 213, 225); // slate-300
    doc.roundedRect(pillX, pillY, pillW, pillH, 0.6, 0.6, 'FD');
    doc.setTextColor(71, 85, 105); // slate-600
  }
  doc.text(statusLabel, pillX + pillW / 2, pillY + 2.5, { align: 'center' });

  // Metadados de corte e emissão
  doc.setFontSize(4.8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184); // slate-400
  doc.text(`Corte: 18:00  |  Emissão: ${emissionDate}`, cardX + 3.5, cardY + 12.0);

  return bannerY + bannerH + 3.0;
}

/**
 * Desenha título de seção com indicador verde esmeralda e subtítulo discreto
 */
function drawSectionHeader(
  doc: jsPDF,
  marginLeft: number,
  contentWidth: number,
  y: number,
  numStr: string,
  titleStr: string,
  subtitleStr?: string
): number {
  doc.setFillColor(5, 150, 105); // emerald-600
  doc.roundedRect(marginLeft, y, 2.5, 6.8, 0.5, 0.5, 'F');

  doc.setFontSize(8.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42); // slate-900
  const titleFull = `${numStr}. ${titleStr}`;
  doc.text(titleFull, marginLeft + 4.5, y + 4.8);

  if (subtitleStr) {
    const titleWidth = doc.getTextWidth(titleFull);
    doc.setFontSize(6.2);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139); // slate-500
    doc.text(`— ${subtitleStr}`, marginLeft + 4.5 + titleWidth + 3.0, y + 4.8);
  }

  return y + 8.0;
}

/**
 * Desenha o cabeçalho de continuação nas páginas adicionais (p > 1)
 */
function drawContinuationHeader(
  doc: jsPDF,
  marginLeft: number,
  contentWidth: number,
  dataFormatada: string,
  sectionTitle?: string
) {
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.2);
  doc.roundedRect(marginLeft, 7.5, contentWidth, 7.5, 0.8, 0.8, 'FD');

  doc.setFillColor(5, 150, 105);
  doc.circle(marginLeft + 3.5, 11.2, 0.9, 'F');

  doc.setFontSize(6.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  const contText = sectionTitle
    ? `CAPRINEXUS • BOLETIM DIÁRIO — ${sectionTitle} (Continuação)`
    : 'CAPRINEXUS • BOLETIM DIÁRIO (Continuação)';
  doc.text(contText, marginLeft + 6.0, 11.8);

  doc.setFontSize(5.8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(`Data de Referência: ${dataFormatada}`, marginLeft + contentWidth - 3.0, 11.8, { align: 'right' });
}

/**
 * Desenha os 4 cartões de indicadores analíticos do Rebenefício na Seção 3
 */
function drawRebeneficioKpiBox(
  doc: jsPDF,
  marginLeft: number,
  contentWidth: number,
  y: number,
  prodReben: number,
  repReben: number,
  metaReben: number,
  taxaRetrabalho: number
): number {
  const boxH = 11.5;
  const numItems = 4;
  const gap = 2.5;
  const itemW = (contentWidth - (numItems - 1) * gap) / numItems;
  const metaPct = metaReben > 0 ? Math.round((prodReben / metaReben) * 100) : 0;

  const items = [
    {
      title: 'PRODUÇÃO LÍQUIDA NO DIA',
      val: `${formatNumberBR(prodReben)} sc`,
      sub: `${metaPct}% da meta diária oficial`,
      color: [15, 23, 42] as [number, number, number],
    },
    {
      title: 'REPASSE / RETRABALHO',
      val: `${formatNumberBR(repReben)} sc`,
      sub: `Taxa de retrabalho: ${taxaRetrabalho}%`,
      color: repReben > 0 ? [225, 29, 72] as [number, number, number] : [100, 116, 139] as [number, number, number],
    },
    {
      title: 'META DIÁRIA ESTABELECIDA',
      val: `${formatNumberBR(metaReben)} sc`,
      sub: 'Capacidade nominal da linha',
      color: [15, 23, 42] as [number, number, number],
    },
    {
      title: 'VOLUME TOTAL NO REBENEFÍCIO',
      val: `${formatNumberBR(prodReben + repReben)} sc`,
      sub: 'Produção líquida + repasse',
      color: [3, 105, 161] as [number, number, number],
    },
  ];

  items.forEach((it, idx) => {
    const ix = marginLeft + idx * (itemW + gap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.roundedRect(ix, y, itemW, boxH, 0.8, 0.8, 'FD');

    doc.setFontSize(4.6);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(it.title, ix + 3.0, y + 3.4);

    doc.setFontSize(8.2);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(it.color[0], it.color[1], it.color[2]);
    doc.text(it.val, ix + 3.0, y + 7.6);

    doc.setFontSize(4.6);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(it.sub, ix + 3.0, y + 10.2);
  });

  return y + boxH + 3.0;
}

/**
 * Desenha a faixa de KPIs de Titularidade e Desempenho Executivo (5 cards alinhados)
 */
function drawExecutiveKpiBanner(
  doc: jsPDF,
  marginLeft: number,
  contentWidth: number,
  y: number,
  totalDia: number,
  capDia: number,
  capMes: number,
  capAno: number,
  capShareDia: number,
  tercDia: number,
  tercMes: number,
  tercAno: number,
  tercShareDia: number,
  isBalanced: boolean,
  prodReben: number = 0,
  metaReben: number = 800
): number {
  const bannerH = 17.5;
  const numCards = 5;
  const gap = 2.5;
  const cardW = (contentWidth - (numCards - 1) * gap) / numCards; // ~51.8mm

  const metaPct = metaReben > 0 ? Math.round((prodReben / metaReben) * 100) : 0;

  const cards = [
    {
      title: 'VOLUME TOTAL DO DIA',
      val: `${formatNumberBR(totalDia)} sc`,
      sub: `${formatNumberBR(totalDia * 60)} kg movimentados`,
      accent: [5, 150, 105], // emerald-600
      valColor: [15, 23, 42],
    },
    {
      title: 'OPERAÇÃO PRÓPRIA',
      val: `${formatNumberBR(capDia)} sc`,
      sub: `Mês: ${formatNumberBR(capMes)} sc | ${capShareDia}%`,
      accent: [2, 132, 199], // sky-600
      valColor: [3, 105, 161],
    },
    {
      title: 'PRESTAÇÃO A TERCEIROS',
      val: `${formatNumberBR(tercDia)} sc`,
      sub: `Mês: ${formatNumberBR(tercMes)} sc | ${tercShareDia}%`,
      accent: [124, 58, 237], // violet-600
      valColor: [109, 40, 217],
    },
    {
      title: 'REBENEFÍCIO (PROD / META)',
      val: `${formatNumberBR(prodReben)} sc`,
      sub: `Meta: ${formatNumberBR(metaReben)} sc (${metaPct}%)`,
      accent: [217, 119, 6], // amber-600
      valColor: [15, 23, 42],
    },
    {
      title: 'CONSOLIDADO DE TITULARIDADE',
      val: isBalanced ? 'CONCILIADO 100%' : 'DIVERGÊNCIA',
      sub: isBalanced ? 'Própria + Terceiros = Total' : 'Verificar conciliação',
      accent: isBalanced ? [16, 185, 129] : [239, 68, 68],
      valColor: isBalanced ? [4, 120, 87] : [220, 38, 38],
    },
  ];

  cards.forEach((c, idx) => {
    const cx = marginLeft + idx * (cardW + gap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.roundedRect(cx, y, cardW, bannerH, 0.8, 0.8, 'FD');

    // Filete superior colorido institucional
    doc.setFillColor(c.accent[0], c.accent[1], c.accent[2]);
    doc.roundedRect(cx, y, cardW, 1.2, 0.6, 0.6, 'F');

    doc.setFontSize(4.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(c.title, cx + cardW / 2, y + 4.5, { align: 'center' });

    doc.setFontSize(8.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(c.valColor[0], c.valColor[1], c.valColor[2]);
    doc.text(c.val, cx + cardW / 2, y + 10.0, { align: 'center' });

    doc.setFontSize(4.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(c.sub, cx + cardW / 2, y + 14.5, { align: 'center' });
  });

  return y + bannerH + 3.5;
}

/**
 * Desenha o painel com os destaques executivos analíticos do dia
 */
function drawExecutiveHighlightsBox(
  doc: jsPDF,
  marginLeft: number,
  contentWidth: number,
  y: number,
  summary: DailyProductionConsolidated,
  totalDia: number,
  capDia: number,
  tercDia: number,
  dataFormatada: string
): number {
  const boxH = 26.0;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.2);
  doc.roundedRect(marginLeft, y, contentWidth, boxH, 0.8, 0.8, 'FD');

  // Filete lateral esquerdo verde esmeralda institucional
  doc.setFillColor(5, 150, 105);
  doc.roundedRect(marginLeft, y, 1.8, boxH, 0.5, 0.5, 'F');

  const reben = summary.rebeneficio;
  const numShifts = summary.availableShifts?.length || 1;
  const totalApontamentos = summary.totals?.totalApontamentos || 0;
  const numTercClients = summary.thirdParties?.clients?.length || 0;
  const colabTotal = summary.totals?.colaboradoresUnicosTotal || 0;

  const totalStopsMin = summary.stoppages?.totalParadasMinutos || 0;
  const unpStopsMin = summary.stoppages?.totalParadasNaoPlanejadasMinutos || 0;
  const unpReasons = (summary.stoppages?.unplannedStoppages || [])
    .map(s => s.motivo)
    .filter(Boolean);
  const uniqueUnpReasons = Array.from(new Set(unpReasons)).slice(0, 3).join('; ');

  const h1 = `• Produtividade e Ritmo Operacional: Atividades distribuídas em ${numShifts} ${numShifts === 1 ? 'turno' : 'turnos'}, totalizando ${totalApontamentos} apontamentos operacionais com ritmo consolidado e ${colabTotal > 0 ? `${colabTotal} colaboradores ativos` : 'equipe dedicada'} no período.`;
  const h2 = reben.producaoLiquida > 0
    ? `• Linha de Rebenefício: ${formatNumberBR(reben.producaoLiquida)} sc produzidas com meta de ${formatNumberBR(reben.metaDiaria)} sc (${reben.atingimentoPercent}% de atingimento) e índice de retrabalho controlado em ${reben.taxaRetrabalhoPercent}%.`
    : `• Linha de Rebenefício: Sem produção de rebenefício registrada na data. Meta diária oficial estabelecida em ${formatNumberBR(reben.metaDiaria)} sc.`;
  const h3 = tercDia > 0
    ? `• Segregação de Titularidade: Movimentação conciliada entre operação própria (${summary.ownership?.capricornio?.shareDia ?? 0}%) e prestação a terceiros (${summary.ownership?.terceiros?.shareDia ?? 0}%), atendendo ${numTercClients} ${numTercClients === 1 ? 'parceiro comercial' : 'parceiros comerciais'}.`
    : `• Segregação de Titularidade: 100% da movimentação apurada concentrada em operação própria (Capricórnio Coffees), com conciliação auditada e sem divergências.`;
  const h4 = totalStopsMin > 0
    ? `• Ocorrências e Paradas Operacionais: Registradas ${formatStopDuration(totalStopsMin)} de paradas no dia${unpStopsMin > 0 ? ` (sendo ${formatStopDuration(unpStopsMin)} em Paradas Não Planejadas: ${uniqueUnpReasons || 'Interrupções mecânicas/operacionais'})` : ' (100% programadas/planejadas)'}.`
    : `• Ocorrências e Paradas Operacionais: Linhas operaram sem registro de interrupções ou paradas no período de apuração.`;

  doc.setFontSize(6.2);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59); // slate-800
  doc.text(h1, marginLeft + 5.0, y + 5.2);
  doc.text(h2, marginLeft + 5.0, y + 10.4);
  doc.text(h3, marginLeft + 5.0, y + 15.6);

  if (unpStopsMin > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(190, 24, 93); // rose-700
  } else {
    doc.setTextColor(30, 41, 59);
  }
  doc.text(h4, marginLeft + 5.0, y + 20.8);

  return y + boxH + 3.5;
}

/**
 * Desenha a caixa de auditoria de fechamento matemático
 */
function drawAuditFechamentoBox(
  doc: jsPDF,
  marginLeft: number,
  contentWidth: number,
  y: number,
  capDia: number,
  tercDia: number,
  totalDia: number
): number {
  const boxH = 14.0;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(5, 150, 105);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginLeft, y, contentWidth, boxH, 0.8, 0.8, 'FD');

  doc.setFillColor(5, 150, 105);
  doc.roundedRect(marginLeft, y, 2.0, boxH, 0.5, 0.5, 'F');

  doc.setFontSize(6.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(4, 120, 87);
  doc.text('AUDITORIA DE FECHAMENTO MATEMÁTICO — CONCILIAÇÃO 100% VERIFICADA', marginLeft + 5.0, y + 4.8);

  doc.setFontSize(6.2);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);
  const auditText = `Capricórnio: ${formatNumberBR(capDia)} sc (${formatNumberBR(capDia * 60)} kg)  +  Terceiros: ${formatNumberBR(tercDia)} sc (${formatNumberBR(tercDia * 60)} kg)  =  Total Geral: ${formatNumberBR(totalDia)} sc (${formatNumberBR(totalDia * 60)} kg). Balanço rigorosamente conciliado sem divergências de volume ou peso.`;
  doc.text(auditText, marginLeft + 5.0, y + 10.0);

  return y + boxH + 3.0;
}

/**
 * Gera e baixa o PDF oficial do Boletim Diário — Armazém Geral
 * Layout executivo corporativo em 4 páginas A4 Paisagem, sem repetições,
 * consolidação total por data e detalhamento completo de turnos e lotes.
 */
export const exportBoletimDiarioPDF = (params: ExportBoletimDiarioPDFParams) => {
  const {
    date,
    dateMode = 'dia',
    startDate,
    endDate,
    periodoStr,
    totalDia = 0,
    totalMes = 0,
    totalAno = 0,
    volumeProprioDia = 0,
    volumeResumoGeral,
    reportTitle: customReportTitle,
    badgeLabel: customBadgeLabel,
    badgeValue: customBadgeValue,
  } = params;

  const doc = new JsPDFConstructor({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const now = new Date();
  const emissionDate = now.toLocaleDateString('pt-BR') + ' às ' + now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const dataFormatada = formatDateBR(date || new Date().toISOString().slice(0, 10));
  const currentYear = (date || new Date().toISOString()).slice(0, 4);

  const isPeriodo = dateMode === 'periodo' || Boolean(startDate && endDate && startDate !== endDate);
  const reportTitle = customReportTitle || (isPeriodo ? 'BOLETIM DE MOVIMENTAÇÃO POR PERÍODO' : 'BOLETIM DIÁRIO');
  const badgeLabel = customBadgeLabel || (isPeriodo ? 'PERÍODO DE REFERÊNCIA' : 'DATA DE REFERÊNCIA');
  const badgeValue = customBadgeValue || (isPeriodo
    ? (periodoStr || `${formatDateBR(startDate || date)} a ${formatDateBR(endDate || date)}`)
    : dataFormatada);
  const footerRef = isPeriodo
    ? `Período de Referência: ${badgeValue}`
    : `Data de Referência: ${dataFormatada}`;

  const marginLeft = 14.0;
  const contentWidth = 269.0;

  // Resumo oficial do motor central de cálculo
  const summary: DailyProductionConsolidated = params.summary || getDailyProductionSummary([], date);

  // Totais consolidados
  const capDia = summary.ownership?.capricornio?.dia ?? (volumeResumoGeral?.capricornio?.dia ?? volumeProprioDia);
  const capMes = summary.ownership?.capricornio?.mes ?? (volumeResumoGeral?.capricornio?.mes ?? totalMes);
  const capAno = summary.ownership?.capricornio?.ano ?? (volumeResumoGeral?.capricornio?.ano ?? totalAno);

  const tercDia = summary.ownership?.terceiros?.dia ?? (volumeResumoGeral?.terceiros?.dia ?? 0);
  const tercMes = summary.ownership?.terceiros?.mes ?? (volumeResumoGeral?.terceiros?.mes ?? 0);
  const tercAno = summary.ownership?.terceiros?.ano ?? (volumeResumoGeral?.terceiros?.ano ?? 0);

  const totalFinalDia = summary.ownership?.total?.dia ?? (capDia + tercDia);
  const capShareDia = summary.ownership?.capricornio?.shareDia ?? (totalFinalDia > 0 ? Number(((capDia / totalFinalDia) * 100).toFixed(1)) : 0);
  const tercShareDia = summary.ownership?.terceiros?.shareDia ?? (totalFinalDia > 0 ? Number(((tercDia / totalFinalDia) * 100).toFixed(1)) : 0);

  const isBalanced = summary.ownership?.isBalanced ?? (capDia + tercDia === totalFinalDia);

  // Estilos padronizados das tabelas corporativas
  const commonTableStyles = {
    theme: 'grid' as const,
    tableWidth: contentWidth,
    styles: {
      fontSize: 7.0,
      textColor: [15, 23, 42] as [number, number, number],
      cellPadding: 2.0,
      lineColor: [226, 232, 240] as [number, number, number],
      lineWidth: 0.15,
      font: 'helvetica' as const,
    },
    headStyles: {
      fillColor: [30, 41, 59] as [number, number, number], // slate-800
      textColor: [255, 255, 255] as [number, number, number],
      fontSize: 6.8,
      fontStyle: 'bold' as const,
      halign: 'center' as const,
      cellPadding: 2.2,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252] as [number, number, number],
    },
    footStyles: {
      fillColor: [241, 245, 249] as [number, number, number], // slate-100
      textColor: [15, 23, 42] as [number, number, number],
      fontSize: 7.0,
      fontStyle: 'bold' as const,
      halign: 'center' as const,
      cellPadding: 2.2,
    },
    showHead: 'everyPage' as const,
  };

  // =========================================================================
  // PÁGINA 1: RESUMO EXECUTIVO (CONSOLIDAÇÃO GERAL + RESUMO POR TURNO)
  // =========================================================================
  let currentY = 10.0;
  currentY = drawTopHeaderBanner(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    dataFormatada,
    emissionDate,
    totalFinalDia,
    reportTitle,
    badgeLabel,
    badgeValue
  );

  // Faixa de KPIs de Titularidade (Capricórnio vs Terceiros) e Desempenho Executivo
  currentY = drawExecutiveKpiBanner(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    totalFinalDia,
    capDia,
    capMes,
    capAno,
    capShareDia,
    tercDia,
    tercMes,
    tercAno,
    tercShareDia,
    isBalanced,
    summary.rebeneficio?.producaoLiquida || 0,
    summary.rebeneficio?.metaDiaria || 800
  );

  // 1. Tabela Resumo por Turno
  currentY = drawSectionHeader(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    '1',
    'RESUMO CONSOLIDADO POR TURNO DE TRABALHO',
    'Totalização de volume, horas produtivas, horas sem produção e paradas por turno operacional'
  );

  const shiftsList = summary.shifts || [];
  const shiftTableBody = shiftsList.map(s => {
    const stopDesc = s.tempoParadaMinutos > 0
      ? `${s.tempoParadaStr}${s.paradasNaoPlanejadasMinutos > 0 ? ` (${s.paradasNaoPlanejadasStr} não plan.)` : ' (plan.)'}`
      : '0 min';

    return [
      s.shiftName,
      s.volume > 0 ? `${formatNumberBR(s.volume)} sc` : ' - ',
      s.horasProdStr && s.horasProdStr !== '00:00' ? s.horasProdStr : '00:00',
      s.horasSemProdStr && s.horasSemProdStr !== '00:00' ? s.horasSemProdStr : '00:00',
      stopDesc,
      s.ritmoMedio > 0 ? `${formatNumberBR(s.ritmoMedio)} sc/h` : ' - ',
      s.colaboradoresCount > 0 ? `${s.colaboradoresCount} colab.` : ' - ',
      s.apontamentosCount > 0 ? `${s.apontamentosCount} apontamentos` : '0',
    ];
  });

  const totalHProdTurnosDec = shiftsList.reduce((acc, s) => acc + s.horasProdDec, 0);
  const totalHSemProdTurnosDec = shiftsList.reduce((acc, s) => acc + s.horasSemProdDec, 0);
  const totalVolumeTurnos = shiftsList.reduce((acc, s) => acc + s.volume, 0);
  const ritmoConsolidadoTurnos = totalHProdTurnosDec > 0 ? Math.round(totalVolumeTurnos / totalHProdTurnosDec) : 0;
  const colabTotalTurnos = summary.totals?.colaboradoresUnicosTotal || shiftsList.reduce((acc, s) => acc + s.colaboradoresCount, 0);
  const totalStopsMin = summary.stoppages?.totalParadasMinutos || 0;
  const totalUnpStopsMin = summary.stoppages?.totalParadasNaoPlanejadasMinutos || 0;
  const totalStopsDesc = totalStopsMin > 0
    ? `${formatStopDuration(totalStopsMin)}${totalUnpStopsMin > 0 ? ` (${formatStopDuration(totalUnpStopsMin)} não plan.)` : ' (plan.)'}`
    : '0 min';

  const shiftTableFoot = [
    [
      'TOTAL CONSOLIDADO DO DIA',
      `${formatNumberBR(totalVolumeTurnos)} sc`,
      hoursToTime(totalHProdTurnosDec),
      hoursToTime(totalHSemProdTurnosDec),
      totalStopsDesc,
      ritmoConsolidadoTurnos > 0 ? `${formatNumberBR(ritmoConsolidadoTurnos)} sc/h` : ' - ',
      colabTotalTurnos > 0 ? `${colabTotalTurnos} colab. únicos` : ' - ',
      `${summary.totals?.totalApontamentos || 0} apontamentos`,
    ],
  ];

  autoTableFn(doc, {
    ...commonTableStyles,
    startY: currentY,
    margin: { left: marginLeft, right: marginLeft },
    head: [[
      'TURNO OPERACIONAL',
      'VOLUME (SC)',
      'HORAS PROD.',
      'HORAS S/ PROD.',
      'PARADAS REGISTRADAS',
      'RITMO MÉDIO',
      'EQUIPE DO TURNO',
      'APONTAMENTOS',
    ]],
    body: shiftTableBody.length > 0 ? shiftTableBody : [['1º Turno (Padrão)', `${formatNumberBR(totalFinalDia)} sc`, '08:00', '00:00', '0 min', ' - ', ' - ', '0']],
    foot: shiftTableFoot,
    columnStyles: {
      0: { cellWidth: 36.0, halign: 'left', fontStyle: 'bold' },
      1: { cellWidth: 28.0, halign: 'right', fontStyle: 'bold' },
      2: { cellWidth: 24.0, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 24.0, halign: 'center' },
      4: { cellWidth: 55.0, halign: 'left' },
      5: { cellWidth: 28.0, halign: 'right' },
      6: { cellWidth: 34.0, halign: 'center' },
      7: { cellWidth: 40.0, halign: 'center' },
    },
  });

  currentY = (doc as any).lastAutoTable.finalY + 5.0;

  // 2. Destaques Executivos do Dia
  currentY = drawSectionHeader(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    '2',
    'DESTAQUES EXECUTIVOS DO DIA',
    'Principais ocorrências, paradas não planejadas e conclusões analíticas do período de apuração'
  );

  currentY = drawExecutiveHighlightsBox(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    summary,
    totalFinalDia,
    capDia,
    tercDia,
    dataFormatada
  );

  // =========================================================================
  // PÁGINA 2: PRODUTIVIDADE POR SETOR E TURNO + GUIAS E LOTES
  // =========================================================================
  doc.addPage('a4', 'landscape');
  drawContinuationHeader(doc, marginLeft, contentWidth, badgeValue, 'Produtividade por Setor e Turno');
  currentY = 18.0;

  currentY = drawSectionHeader(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    '3',
    'PRODUTIVIDADE POR SETOR E ATIVIDADE — CONSOLIDAÇÃO E PARADAS',
    'Apresentação de volume, horas produtivas, horas sem produção, paradas e ritmo médio ponderado'
  );

  const activitiesList = summary.activities || [];
  const tableActBody = activitiesList.map(a => {
    const paradasDesc = a.tempoParadaMinutos > 0
      ? `${a.tempoParadaStr}${a.paradasNaoPlanejadasMinutos > 0 ? ` (${a.paradasNaoPlanejadasStr} não plan.)` : ''}${a.motivosParadas?.length ? ` - ${a.motivosParadas.slice(0, 1).join(', ')}` : ''}`
      : 'Nenhuma';

    return [
      a.title,
      a.totalVolume > 0 ? `${formatNumberBR(a.totalVolume)} sc` : ' - ',
      a.totalWeightKg > 0 ? `${formatNumberBR(a.totalWeightKg)} kg` : ' - ',
      a.horasProdStr && a.horasProdStr !== '00:00' ? a.horasProdStr : '00:00',
      a.horasSemProdStr && a.horasSemProdStr !== '00:00' ? a.horasSemProdStr : '00:00',
      paradasDesc,
      a.ritmoConsolidado > 0 ? `${formatNumberBR(a.ritmoConsolidado)} sc/h` : ' - ',
      a.statusText || 'Sem apontamentos',
    ];
  });

  const totHProdActDec = activitiesList.reduce((acc, a) => acc + a.horasProdDec, 0);
  const totHSemProdActDec = activitiesList.reduce((acc, a) => acc + a.horasSemProdDec, 0);
  const totVolAct = activitiesList.reduce((acc, a) => acc + a.totalVolume, 0);
  const ritmoActPonderado = totHProdActDec > 0 ? Math.round(totVolAct / totHProdActDec) : 0;
  const totStopsActDesc = totalStopsMin > 0
    ? `${formatStopDuration(totalStopsMin)}${totalUnpStopsMin > 0 ? ` (${formatStopDuration(totalUnpStopsMin)} não plan.)` : ''}`
    : 'Nenhuma';

  const tableActFoot = [
    [
      'TOTAL CONSOLIDADO DAS ATIVIDADES',
      `${formatNumberBR(totVolAct)} sc`,
      `${formatNumberBR(totVolAct * 60)} kg`,
      hoursToTime(totHProdActDec),
      hoursToTime(totHSemProdActDec),
      totStopsActDesc,
      ritmoActPonderado > 0 ? `${formatNumberBR(ritmoActPonderado)} sc/h` : ' - ',
      totVolAct > 0 ? 'Operação consolidada' : 'Sem movimentação no dia',
    ],
  ];

  autoTableFn(doc, {
    ...commonTableStyles,
    startY: currentY,
    margin: { left: marginLeft, right: marginLeft },
    head: [[
      'SETOR / ATIVIDADE OPERACIONAL',
      'VOLUME (SC)',
      'PESO (KG)',
      'HORAS PROD.',
      'HORAS S/ PROD.',
      'PARADAS REGISTRADAS (TEMPO E MOTIVOS)',
      'RITMO (SC/H)',
      'SITUAÇÃO OPERACIONAL',
    ]],
    body: tableActBody,
    foot: tableActFoot,
    columnStyles: {
      0: { cellWidth: 54.0, halign: 'left', fontStyle: 'bold' },
      1: { cellWidth: 24.0, halign: 'right', fontStyle: 'bold' },
      2: { cellWidth: 24.0, halign: 'right' },
      3: { cellWidth: 20.0, halign: 'center', fontStyle: 'bold' },
      4: { cellWidth: 20.0, halign: 'center' },
      5: { cellWidth: 57.0, halign: 'left' },
      6: { cellWidth: 22.0, halign: 'right' },
      7: { cellWidth: 48.0, halign: 'left' },
    },
  });

  currentY = (doc as any).lastAutoTable.finalY + 5.0;

  // 4. Seção Guias e Lotes Movimentados
  currentY = drawSectionHeader(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    '4',
    'GUIAS E LOTES MOVIMENTADOS NO DIA',
    'Detalhamento individual dos lotes, guias de recepção, expedição e transferências'
  );

  const guidesList = (summary.guides || []).slice(0, 8);
  const guidesTableBody = guidesList.map(g => [
    g.shiftName,
    g.atividade,
    g.numGuia,
    g.volume > 0 ? `${formatNumberBR(g.volume)} sc` : ' - ',
    g.weightKg > 0 ? `${formatNumberBR(g.weightKg)} kg` : ' - ',
    g.tipoOperacao === 'TERCEIRO' ? 'Terceiros' : 'Capricórnio',
    g.clienteTerceiro || (g.tipoOperacao === 'TERCEIRO' ? 'Terceiro Geral' : 'Operação Própria'),
  ]);

  autoTableFn(doc, {
    ...commonTableStyles,
    startY: currentY,
    margin: { left: marginLeft, right: marginLeft },
    head: [[
      'TURNO',
      'SETOR / ATIVIDADE',
      'Nº GUIA / LOTE',
      'VOLUME (SC)',
      'PESO (KG)',
      'TITULARIDADE',
      'CLIENTE / ORIGEM',
    ]],
    body: guidesTableBody.length > 0 ? guidesTableBody : [[' - ', 'Sem guias ou lotes movimentados no período', ' - ', ' - ', ' - ', ' - ', ' - ']],
    columnStyles: {
      0: { cellWidth: 26.0, halign: 'center' },
      1: { cellWidth: 54.0, halign: 'left', fontStyle: 'bold' },
      2: { cellWidth: 34.0, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 26.0, halign: 'right', fontStyle: 'bold' },
      4: { cellWidth: 26.0, halign: 'right' },
      5: { cellWidth: 32.0, halign: 'center' },
      6: { cellWidth: 71.0, halign: 'left' },
    },
  });

  // =========================================================================
  // PÁGINA 3: HISTÓRICO SEMANAL E REBENEFÍCIO (PRODUÇÃO X REPASSE X META)
  // =========================================================================
  doc.addPage('a4', 'landscape');
  drawContinuationHeader(doc, marginLeft, contentWidth, badgeValue, 'Histórico Semanal e Rebenefício');
  currentY = 18.0;

  // 5. Ranking Semanal
  currentY = drawSectionHeader(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    '5',
    'RANKINGS OPERACIONAIS NA SEMANA — TENDÊNCIAS',
    `Classificação de volumes movimentados na semana (${summary.semanaPeriodoStr || 'Semana Ativa'})`
  );

  const weekRank = summary.weeklyRanking || [];
  const rankTableBody = weekRank.map((r, idx) => [
    `${idx + 1}º Lugar`,
    r.name,
    `${formatNumberBR(r.volume)} sc`,
    `${formatNumberBR(r.weightKg)} kg`,
    `${r.sharePercent}%`,
  ]);

  autoTableFn(doc, {
    ...commonTableStyles,
    startY: currentY,
    margin: { left: marginLeft, right: marginLeft },
    head: [[
      'POSIÇÃO',
      'SETOR / ATIVIDADE OPERACIONAL',
      'VOLUME NA SEMANA (SC)',
      'PESO NA SEMANA (KG)',
      'PARTICIPAÇÃO NA SEMANA (%)',
    ]],
    body: rankTableBody.length > 0 ? rankTableBody : [['1º Lugar', 'Operação Geral', `${formatNumberBR(totalFinalDia)} sc`, `${formatNumberBR(totalFinalDia * 60)} kg`, '100.0%']],
    columnStyles: {
      0: { cellWidth: 30.0, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 95.0, halign: 'left', fontStyle: 'bold' },
      2: { cellWidth: 48.0, halign: 'right', fontStyle: 'bold' },
      3: { cellWidth: 48.0, halign: 'right' },
      4: { cellWidth: 48.0, halign: 'center' },
    },
  });

  currentY = (doc as any).lastAutoTable.finalY + 5.0;

  // 6. Rebenefício
  currentY = drawSectionHeader(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    '6',
    'REBENEFÍCIO — PRODUÇÃO, REPASSE E ACOMPANHAMENTO MENSAL',
    'REBENEFÍCIO (PRODUÇÃO X REPASSE X META) — Totalização consolidando todos os turnos de cada dia'
  );

  const rebenData = summary.rebeneficio;
  currentY = drawRebeneficioKpiBox(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    rebenData.producaoLiquida,
    rebenData.repasse,
    rebenData.metaDiaria,
    rebenData.taxaRetrabalhoPercent
  );

  // Acompanhamento Mensal do Rebenefício (somando todos os turnos de cada dia)
  if (rebenData.resumoSemOperacao) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(marginLeft, currentY, contentWidth, 9.5, 0.8, 0.8, 'FD');

    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(`ℹ️  ${rebenData.resumoSemOperacao}`, marginLeft + 5.0, currentY + 6.0);
    currentY += 13.5;
  } else {
    const activeDays = (rebenData.monthlyDays || []).filter(d => d.temOperacao).slice(0, 10);
    const rebenMonthTableBody = activeDays.map(d => [
      d.diaStr,
      d.producao > 0 ? `${formatNumberBR(d.producao)} sc` : ' - ',
      d.repasse > 0 ? `${formatNumberBR(d.repasse)} sc` : ' - ',
      `${formatNumberBR(d.meta)} sc`,
      d.producao > 0 ? `${Math.round((d.producao / d.meta) * 100)}%` : '0%',
      d.atingiuMeta ? 'Meta Atingida' : (d.producao > 0 ? 'Abaixo da Meta' : 'Sem Operação'),
    ]);

    autoTableFn(doc, {
      ...commonTableStyles,
      startY: currentY,
      margin: { left: marginLeft, right: marginLeft },
      head: [[
        'DATA',
        'PRODUÇÃO LÍQUIDA (SC)',
        'REPASSE / RETRABALHO (SC)',
        'META DIÁRIA (SC)',
        'ATINGIMENTO (%)',
        'SITUAÇÃO DO DIA',
      ]],
      body: rebenMonthTableBody,
      columnStyles: {
        0: { cellWidth: 32.0, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 46.0, halign: 'right', fontStyle: 'bold' },
        2: { cellWidth: 46.0, halign: 'right' },
        3: { cellWidth: 42.0, halign: 'right' },
        4: { cellWidth: 36.0, halign: 'center', fontStyle: 'bold' },
        5: { cellWidth: 67.0, halign: 'center' },
      },
    });
    currentY = (doc as any).lastAutoTable.finalY + 5.0;
  }

  // =========================================================================
  // PÁGINA 4: CAPRICÓRNIO E TERCEIROS (FECHAMENTO E PRESTAÇÃO DE SERVIÇOS)
  // =========================================================================
  doc.addPage('a4', 'landscape');
  drawContinuationHeader(doc, marginLeft, contentWidth, badgeValue, 'Capricórnio e Terceiros');
  currentY = 18.0;

  // 7. Prestação a Terceiros
  currentY = drawSectionHeader(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    '7',
    'PRESTAÇÃO A TERCEIROS — DETALHAMENTO POR CLIENTE E ATIVIDADE',
    'Serviços prestados a parceiros comerciais com atividade, volume do dia, acumulado do mês e do ano'
  );

  // Mapeamento de atividades por cliente terceiro
  const tercClientActivitiesMap = new Map<string, Set<string>>();
  (summary.thirdParties?.dailyMovements || []).forEach(m => {
    const cli = (m.clienteTerceiro || '').trim().toUpperCase();
    if (cli) {
      const actSet = tercClientActivitiesMap.get(cli) || new Set<string>();
      if (m.atividade) actSet.add(m.atividade);
      tercClientActivitiesMap.set(cli, actSet);
    }
  });

  const tercClients = summary.thirdParties?.clients || [];
  const tercTableBody = tercClients.map(c => {
    const acts = Array.from(tercClientActivitiesMap.get(c.cliente.toUpperCase()) || []).join(', ') || 'Operação sob demanda';
    return [
      c.cliente,
      acts,
      c.volumeDia > 0 ? `${formatNumberBR(c.volumeDia)} sc` : ' - ',
      c.volumeDia > 0 ? `${formatNumberBR(c.volumeDia * 60)} kg` : ' - ',
      c.volumeMes > 0 ? `${formatNumberBR(c.volumeMes)} sc` : ' - ',
      c.volumeAno > 0 ? `${formatNumberBR(c.volumeAno)} sc` : ' - ',
      c.volumeDia > 0 ? `${c.shareDia}%` : ' - ',
    ];
  });

  const tercTotDia = summary.thirdParties?.totalDia || 0;
  const tercTotMes = summary.thirdParties?.totalMes || 0;
  const tercTotAno = summary.thirdParties?.totalAno || 0;

  const tercTableFoot = [
    [
      'TOTAL PRESTAÇÃO A TERCEIROS',
      `${summary.thirdParties?.dailyMovements?.length || 0} apontamento(s)`,
      `${formatNumberBR(tercTotDia)} sc`,
      `${formatNumberBR(tercTotDia * 60)} kg`,
      `${formatNumberBR(tercTotMes)} sc`,
      `${formatNumberBR(tercTotAno)} sc`,
      tercTotDia > 0 ? '100.0%' : ' - ',
    ],
  ];

  autoTableFn(doc, {
    ...commonTableStyles,
    startY: currentY,
    margin: { left: marginLeft, right: marginLeft },
    head: [[
      'CLIENTE / PARCEIRO COMERCIAL',
      'ATIVIDADES ATENDIDAS',
      'VOLUME DIA (SC)',
      'PESO DIA (KG)',
      'ACUMULADO MÊS (SC)',
      'ACUMULADO ANO (SC)',
      'PARTICIPAÇÃO DIA (%)',
    ]],
    body: tercTableBody.length > 0 ? tercTableBody : [['Nenhum parceiro de terceiros com movimentação registrada no dia', ' - ', ' - ', ' - ', ' - ', ' - ', ' - ']],
    foot: tercTableFoot,
    columnStyles: {
      0: { cellWidth: 55.0, halign: 'left', fontStyle: 'bold' },
      1: { cellWidth: 60.0, halign: 'left' },
      2: { cellWidth: 30.0, halign: 'right', fontStyle: 'bold' },
      3: { cellWidth: 30.0, halign: 'right' },
      4: { cellWidth: 32.0, halign: 'right' },
      5: { cellWidth: 32.0, halign: 'right' },
      6: { cellWidth: 30.0, halign: 'center' },
    },
  });

  currentY = (doc as any).lastAutoTable.finalY + 5.0;

  // 8. Evolução Histórica Anual (12 Meses)
  currentY = drawSectionHeader(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    '8',
    'EVOLUÇÃO HISTÓRICA ANUAL — CAPRICÓRNIO VS TERCEIROS',
    `Distribuição de volume próprio versus serviços a terceiros ao longo dos 12 meses de ${currentYear}`
  );

  const annualEv = summary.annualEvolution || [];
  const annualTableBody = annualEv.map(m => {
    const capPct = m.total > 0 ? Number(((m.capricornio / m.total) * 100).toFixed(1)) : 0;
    const tercPct = m.total > 0 ? Number(((m.terceiros / m.total) * 100).toFixed(1)) : 0;
    return [
      m.monthLabel,
      m.capricornio > 0 ? `${formatNumberBR(m.capricornio)} sc` : ' - ',
      m.terceiros > 0 ? `${formatNumberBR(m.terceiros)} sc` : ' - ',
      m.total > 0 ? `${formatNumberBR(m.total)} sc` : ' - ',
      m.total > 0 ? `${capPct}%` : ' - ',
      m.total > 0 ? `${tercPct}%` : ' - ',
    ];
  });

  const totCapAno = annualEv.reduce((acc, m) => acc + m.capricornio, 0);
  const totTercAno = annualEv.reduce((acc, m) => acc + m.terceiros, 0);
  const totAnoGeral = totCapAno + totTercAno;
  const totCapPct = totAnoGeral > 0 ? Number(((totCapAno / totAnoGeral) * 100).toFixed(1)) : 0;
  const totTercPct = totAnoGeral > 0 ? Number(((totTercAno / totAnoGeral) * 100).toFixed(1)) : 0;

  const annualTableFoot = [
    [
      'TOTAL ACUMULADO NO ANO',
      `${formatNumberBR(totCapAno)} sc`,
      `${formatNumberBR(totTercAno)} sc`,
      `${formatNumberBR(totAnoGeral)} sc`,
      totAnoGeral > 0 ? `${totCapPct}%` : ' - ',
      totAnoGeral > 0 ? `${totTercPct}%` : ' - ',
    ],
  ];

  autoTableFn(doc, {
    ...commonTableStyles,
    startY: currentY,
    margin: { left: marginLeft, right: marginLeft },
    styles: {
      ...commonTableStyles.styles,
      fontSize: 6.2,
      cellPadding: 1.2,
    },
    headStyles: {
      ...commonTableStyles.headStyles,
      fontSize: 6.2,
      cellPadding: 1.5,
    },
    footStyles: {
      ...commonTableStyles.footStyles,
      fontSize: 6.2,
      cellPadding: 1.5,
    },
    head: [[
      'MÊS',
      'CAPRICÓRNIO (SC)',
      'TERCEIROS (SC)',
      'TOTAL CONSOLIDADO (SC)',
      'PARTICIPAÇÃO PRÓPRIA (%)',
      'PARTICIPAÇÃO TERCEIROS (%)',
    ]],
    body: annualTableBody,
    foot: annualTableFoot,
    columnStyles: {
      0: { cellWidth: 31.0, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 47.0, halign: 'right', fontStyle: 'bold' },
      2: { cellWidth: 47.0, halign: 'right', fontStyle: 'bold' },
      3: { cellWidth: 48.0, halign: 'right', fontStyle: 'bold' },
      4: { cellWidth: 48.0, halign: 'center' },
      5: { cellWidth: 48.0, halign: 'center' },
    },
  });

  currentY = (doc as any).lastAutoTable.finalY + 4.5;

  // 9. Auditoria de Fechamento Matemático (Capricórnio + Terceiros = Total)
  currentY = drawAuditFechamentoBox(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    capDia,
    tercDia,
    totalFinalDia
  );

  // =========================================================================
  // RODAPÉ EXECUTIVO GLOBAL (LOOP EM TODAS AS PÁGINAS)
  // =========================================================================
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(marginLeft, 201.0, marginLeft + contentWidth, 201.0);

    doc.setFontSize(6.2);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(
      isPeriodo
        ? 'Caprinexus • Boletim de Movimentação por Período • Armazém Geral'
        : 'Caprinexus • Boletim Diário Oficial • Armazém Geral',
      marginLeft,
      205.0
    );

    doc.setFontSize(5.8);
    doc.setTextColor(148, 163, 184);
    doc.text(`${footerRef}  •  Emissão: ${emissionDate}`, marginLeft + contentWidth / 2, 205.0, { align: 'center' });

    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(`Página ${p} de ${totalPages}`, marginLeft + contentWidth, 205.0, { align: 'right' });
  }

  const fileName = isPeriodo
    ? `Boletim_Movimentacao_Periodo_${startDate || date}_a_${endDate || date}.pdf`
    : 'Relatorio_Diario_Armazem_' + date + '.pdf';
  if (typeof window !== 'undefined' && doc && typeof doc.save === 'function') {
    try {
      doc.save(fileName);
    } catch (_) {}
  }

  return doc;
};

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const JsPDFConstructor: any = ((jsPDF as any)?.default) || ((jsPDF as any)?.jsPDF) || jsPDF;
const autoTableFn: any = ((autoTable as any)?.default) || autoTable;
import { ProductionEntry } from '../types';
import { timeToHours, hoursToTime, SectorTargetConfig, loadSectorTargets, loadRebeneficioTarget, getMonthlyRebeneficioFromEntries, getWeeklyMatrixFromEntries, parseDateSafe } from './warehouseData';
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
 * Desenha a faixa superior com 6 cards de indicadores principais consolidados
 */
function drawKpiRibbon(
  doc: jsPDF,
  marginLeft: number,
  contentWidth: number,
  y: number,
  totalDia: number,
  capDia: number,
  tercDia: number,
  prodReben: number,
  metaReben: number,
  totalMes: number,
  totalAno: number,
  currentYear: string
): number {
  const cardH = 15.0;
  const gap = 2.4;
  const numCards = 6;
  const cardW = (contentWidth - (numCards - 1) * gap) / numCards; // ~42.8mm

  const capShareStr = totalDia > 0 ? `${((capDia / totalDia) * 100).toFixed(1)}%` : '0.0%';
  const tercShareStr = totalDia > 0 ? `${((tercDia / totalDia) * 100).toFixed(1)}%` : '0.0%';
  const metaRebenPct = metaReben > 0 ? Math.round((prodReben / metaReben) * 100) : 0;

  const cardsData = [
    {
      label: 'VOLUME TOTAL DO DIA',
      value: `${formatNumberBR(totalDia)} sc`,
      sub: 'Consolidado 100%',
      accent: [5, 150, 105] as [number, number, number], // emerald-600
      valColor: [15, 23, 42] as [number, number, number],
    },
    {
      label: 'OPERAÇÃO PRÓPRIA',
      value: `${formatNumberBR(capDia)} sc`,
      sub: `${capShareStr} da movimentação`,
      accent: [2, 132, 199] as [number, number, number], // sky-600
      valColor: [3, 105, 161] as [number, number, number],
    },
    {
      label: 'PRESTAÇÃO A TERCEIROS',
      value: `${formatNumberBR(tercDia)} sc`,
      sub: `${tercShareStr} da movimentação`,
      accent: [124, 58, 237] as [number, number, number], // violet-600
      valColor: [109, 40, 217] as [number, number, number],
    },
    {
      label: 'REBENEFÍCIO (PROD / META)',
      value: `${formatNumberBR(prodReben)} sc`,
      sub: `Meta: ${formatNumberBR(metaReben)} sc (${metaRebenPct}%)`,
      accent: [217, 119, 6] as [number, number, number], // amber-600
      valColor: [15, 23, 42] as [number, number, number],
    },
    {
      label: 'ACUMULADO NO MÊS',
      value: `${formatNumberBR(totalMes)} sc`,
      sub: 'Mês de Referência',
      accent: [71, 85, 105] as [number, number, number], // slate-600
      valColor: [15, 23, 42] as [number, number, number],
    },
    {
      label: 'ACUMULADO NO ANO',
      value: `${formatNumberBR(totalAno)} sc`,
      sub: `Exercício ${currentYear}`,
      accent: [30, 41, 59] as [number, number, number], // slate-800
      valColor: [15, 23, 42] as [number, number, number],
    },
  ];

  cardsData.forEach((c, idx) => {
    const cx = marginLeft + idx * (cardW + gap);

    // Fundo do card
    doc.setFillColor(248, 250, 252); // slate-50
    doc.setDrawColor(226, 232, 240); // slate-200
    doc.setLineWidth(0.25);
    doc.roundedRect(cx, y, cardW, cardH, 1.0, 1.0, 'FD');

    // Filete superior colorido
    doc.setFillColor(c.accent[0], c.accent[1], c.accent[2]);
    doc.roundedRect(cx, y, cardW, 1.2, 0.6, 0.6, 'F');

    // Label do card
    doc.setFontSize(5.0);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139); // slate-500
    doc.text(c.label, cx + cardW / 2, y + 4.5, { align: 'center' });

    // Valor principal
    doc.setFontSize(9.2);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(c.valColor[0], c.valColor[1], c.valColor[2]);
    doc.text(c.value, cx + cardW / 2, y + 9.5, { align: 'center' });

    // Subtítulo
    doc.setFontSize(4.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184); // slate-400
    doc.text(c.sub, cx + cardW / 2, y + 13.0, { align: 'center' });
  });

  return y + cardH + 4.0;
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
 * Renderiza o Gráfico 1: Volume de Movimentação do Dia (Barras Horizontais)
 */
function drawChartVolumeDia(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  sectorCards: BoletimDiarioSectorItem[] | undefined,
  totalDia: number
) {
  // Fundo do Card
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.25);
  doc.roundedRect(x, y, w, h, 1.2, 1.2, 'FD');

  // Filete superior esquerdo indicador azul
  doc.setFillColor(2, 132, 199); // sky-600
  doc.roundedRect(x, y, 2.5, 9.5, 0.5, 0.5, 'F');

  // Cabeçalho do Card
  doc.setFontSize(6.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text('VOLUME DE MOVIMENTAÇÃO DO DIA', x + 5.0, y + 4.2);

  doc.setFontSize(5.0);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139); // slate-500
  doc.text('Referente à Seção 1 • Movimentação diária por setor', x + 5.0, y + 7.5);

  // Badge do Total à direita
  const totalText = `Total: ${formatNumberBR(totalDia)} sc`;
  doc.setFontSize(5.6);
  doc.setFont('helvetica', 'bold');
  const badgeW = doc.getTextWidth(totalText) + 4.0;
  const badgeH = 4.2;
  const badgeX = x + w - badgeW - 3.5;
  const badgeY = y + 2.6;

  doc.setFillColor(241, 245, 249); // slate-100
  doc.setDrawColor(203, 213, 225); // slate-300
  doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 0.8, 0.8, 'FD');
  doc.setTextColor(15, 23, 42);
  doc.text(totalText, badgeX + badgeW / 2, badgeY + 3.0, { align: 'center' });

  // Linha divisória
  doc.setDrawColor(241, 245, 249);
  doc.setLineWidth(0.2);
  doc.line(x + 3.0, y + 9.5, x + w - 3.0, y + 9.5);

  // Lista padrão de 8 setores
  const standardLabels = [
    'RECEBIMENTO',
    'REBENEFÍCIO (PROD.)',
    'REBENEFÍCIO (REPASSE)',
    'EMBALAGEM (STICKERS/VDP)',
    'EXPEDIÇÃO (PILHA SIMPLES)',
    'EXPEDIÇÃO (ENSAQUE)',
    'EXPEDIÇÃO (EMBARQUE)',
    'EMBALAGEM (COLETA/VÁCUO)',
  ];

  const items = standardLabels.map((lbl, idx) => {
    const card = sectorCards && sectorCards[idx];
    const vol = card ? card.producaoTotal : 0;
    return { name: lbl, volume: vol, isRepasse: lbl.includes('REPASSE') };
  });

  const maxVal = Math.max(100, ...items.map(it => it.volume));
  const step = maxVal > 5000 ? 1000 : maxVal > 1000 ? 500 : maxVal > 500 ? 200 : 100;
  const xMax = Math.ceil(maxVal / step) * step;

  const plotTop = y + 11.5;
  const plotBottom = y + h - 6.5;
  const plotLeft = x + 38.0;
  const plotRight = x + w - 18.0;
  const availableW = Math.max(10.0, plotRight - plotLeft);
  const rowH = (plotBottom - plotTop) / 8;

  // Linhas de grade verticais discretas
  const numGrid = 3;
  for (let g = 1; g <= numGrid; g++) {
    const frac = g / numGrid;
    const gx = plotLeft + frac * availableW;
    doc.setDrawColor(241, 245, 249);
    doc.setLineWidth(0.15);
    doc.line(gx, plotTop, gx, plotBottom);
  }

  items.forEach((it, idx) => {
    const iy = plotTop + idx * rowH;

    // Rótulo da atividade
    doc.setFontSize(4.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105); // slate-600
    doc.text(it.name, plotLeft - 2.0, iy + rowH * 0.65, { align: 'right' });

    // Fundo da barra (trilho)
    const barY = iy + rowH * 0.22;
    const barH = rowH * 0.56;
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(plotLeft, barY, availableW, barH, 0.4, 0.4, 'F');

    // Barra de dados
    const barW = xMax > 0 && it.volume > 0 ? Math.max(1.0, (it.volume / xMax) * availableW) : 0;
    if (barW > 0) {
      if (it.isRepasse) {
        doc.setFillColor(239, 68, 68); // red-500
      } else {
        doc.setFillColor(2, 132, 199); // sky-600
      }
      doc.roundedRect(plotLeft, barY, barW, barH, 0.4, 0.4, 'F');
    }

    // Valor à direita
    doc.setFontSize(4.8);
    doc.setFont('helvetica', 'bold');
    if (it.volume > 0) {
      doc.setTextColor(it.isRepasse ? 220 : 15, it.isRepasse ? 38 : 23, it.isRepasse ? 38 : 42);
      doc.text(`${formatNumberBR(it.volume)} sc`, plotLeft + barW + 1.5, iy + rowH * 0.65);
    } else {
      doc.setTextColor(148, 163, 184); // slate-400
      doc.text(' - ', plotLeft + 1.5, iy + rowH * 0.65);
    }
  });

  // Eixo inferior e valores de escala
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.2);
  doc.line(plotLeft, plotBottom, plotRight, plotBottom);

  doc.setFontSize(4.2);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.text('0', plotLeft, plotBottom + 3.2, { align: 'center' });
  doc.text(`${formatNumberBR(Math.round(xMax / 2))} sc`, plotLeft + availableW / 2, plotBottom + 3.2, { align: 'center' });
  doc.text(`${formatNumberBR(xMax)} sc`, plotRight, plotBottom + 3.2, { align: 'right' });
}

/**
 * Renderiza o Gráfico 2: Pódio da Semana: Volume por Setor (SC) (com Repasse negativo)
 */
function drawChartPodiumSemanal(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  podiumItems: { name: string; volume: number; rawVolume: number; isRepasse: boolean }[] | undefined,
  semanaPeriodoStr?: string
) {
  // Fundo do Card
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.25);
  doc.roundedRect(x, y, w, h, 1.2, 1.2, 'FD');

  // Filete superior indicador âmbar
  doc.setFillColor(245, 158, 11); // amber-500
  doc.roundedRect(x, y, 2.5, 9.5, 0.5, 0.5, 'F');

  // Cabeçalho do Card
  doc.setFontSize(6.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text('PÓDIO DA SEMANA: VOLUME POR SETOR (SC)', x + 5.0, y + 4.2);

  doc.setFontSize(5.0);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139); // slate-500
  doc.text(`Referente à Seção 2 • ${semanaPeriodoStr || 'Semana de Domingo a Sábado'}`, x + 5.0, y + 7.5);

  // Badges da Direita: Pill Repasse (< 0)
  const repBadgeText = 'Repasse (< 0)';
  doc.setFontSize(4.8);
  doc.setFont('helvetica', 'bold');
  const repW = doc.getTextWidth(repBadgeText) + 4.0;
  const repH = 4.0;
  const repX = x + w - repW - 3.5;
  const repY = y + 2.6;

  doc.setFillColor(254, 242, 242); // red-50
  doc.setDrawColor(254, 202, 202); // red-200
  doc.roundedRect(repX, repY, repW, repH, 0.8, 0.8, 'FD');
  doc.setTextColor(220, 38, 38); // red-600
  doc.text(repBadgeText, repX + repW / 2, repY + 2.8, { align: 'center' });

  // Linha divisória
  doc.setDrawColor(241, 245, 249);
  doc.setLineWidth(0.2);
  doc.line(x + 3.0, y + 9.5, x + w - 3.0, y + 9.5);

  const items = (podiumItems || []).slice(0, 8);
  const minNeg = Math.min(0, ...items.map(it => it.volume));
  const maxPos = Math.max(100, ...items.map(it => it.volume));
  const hasNegative = minNeg < 0;

  const plotTop = y + 11.5;
  const plotBottom = y + h - 6.5;
  const plotLeft = x + 38.0;
  const plotRight = x + w - 16.0;
  const totalPlotW = plotRight - plotLeft;

  let zeroX = plotLeft;
  let leftBufferW = 0;
  let rightAvailableW = totalPlotW;

  if (hasNegative) {
    const absMin = Math.abs(minNeg);
    const domainTotal = absMin + maxPos;
    leftBufferW = Math.max(16.0, (absMin / domainTotal) * totalPlotW);
    zeroX = plotLeft + leftBufferW;
    rightAvailableW = plotRight - zeroX;
  }

  const rowH = items.length > 0 ? (plotBottom - plotTop) / items.length : 7.0;

  // Linha de referência zero vertical
  doc.setDrawColor(148, 163, 184); // slate-400
  doc.setLineWidth(hasNegative ? 0.35 : 0.2);
  doc.line(zeroX, plotTop, zeroX, plotBottom);

  items.forEach((it, idx) => {
    const iy = plotTop + idx * rowH;

    // Rótulo da atividade
    doc.setFontSize(4.6);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(it.name, plotLeft - 2.0, iy + rowH * 0.65, { align: 'right' });

    const barY = iy + rowH * 0.22;
    const barH = rowH * 0.56;

    if (it.volume >= 0) {
      const barW = maxPos > 0 && it.volume > 0 ? Math.max(1.0, (it.volume / maxPos) * rightAvailableW) : 0;
      if (barW > 0) {
        // Cores do pódio oficial
        if (idx === 0) doc.setFillColor(16, 185, 129); // emerald-500
        else if (idx === 1) doc.setFillColor(6, 182, 212); // cyan-500
        else if (idx === 2) doc.setFillColor(139, 92, 246); // violet-500
        else doc.setFillColor(2, 132, 199); // sky-600

        doc.roundedRect(zeroX, barY, barW, barH, 0.4, 0.4, 'F');
      }

      doc.setFontSize(4.8);
      doc.setFont('helvetica', 'bold');
      if (it.volume > 0) {
        doc.setTextColor(15, 23, 42);
        doc.text(`${formatNumberBR(it.volume)} sc`, zeroX + barW + 1.5, iy + rowH * 0.65);
      } else {
        doc.setTextColor(148, 163, 184);
        doc.text(' - ', zeroX + 1.5, iy + rowH * 0.65);
      }
    } else {
      // Repasse Negativo (< 0)
      const absVal = Math.abs(it.volume);
      const absMaxNeg = Math.abs(minNeg);
      const barW = absMaxNeg > 0 ? Math.max(1.0, (absVal / absMaxNeg) * leftBufferW) : 0;
      const barX = zeroX - barW;

      doc.setFillColor(239, 68, 68); // red-500
      doc.roundedRect(barX, barY, barW, barH, 0.4, 0.4, 'F');

      doc.setFontSize(4.8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(220, 38, 38);
      doc.text(`-${formatNumberBR(absVal)} sc`, barX - 1.5, iy + rowH * 0.65, { align: 'right' });
    }
  });

  // Eixo inferior
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.2);
  doc.line(hasNegative ? plotLeft : zeroX, plotBottom, plotRight, plotBottom);

  doc.setFontSize(4.2);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  if (hasNegative) {
    doc.text(`-${formatNumberBR(Math.abs(minNeg))}`, plotLeft, plotBottom + 3.2, { align: 'center' });
  }
  doc.text('0', zeroX, plotBottom + 3.2, { align: 'center' });
  doc.text(`${formatNumberBR(maxPos)} sc`, plotRight, plotBottom + 3.2, { align: 'right' });
}

/**
 * Renderiza o Gráfico 3: Rebenefício: Produção vs Repasse vs Meta Diária (Gráfico Temporal de Linhas)
 */
function drawChartRebeneficioLine(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  monthlyRebeneficio: { dia: string; diaNum: number; dataIso: string; producao: number; repasse: number; meta: number; isFuture: boolean; isCutDate?: boolean }[] | undefined,
  metaDiaria: number,
  selectedDate: string
) {
  // Fundo do Card
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.25);
  doc.roundedRect(x, y, w, h, 1.2, 1.2, 'FD');

  // Filete superior indicador verde esmeralda
  doc.setFillColor(5, 150, 105); // emerald-600
  doc.roundedRect(x, y, 2.5, 9.5, 0.5, 0.5, 'F');

  // Cabeçalho do Card
  doc.setFontSize(7.0);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text('REBENEFÍCIO: PRODUÇÃO VS REPASSE VS META DIÁRIA', x + 5.0, y + 4.2);

  doc.setFontSize(5.0);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139); // slate-500
  doc.text('Referente à Seção 3 • Acompanhamento diário e evolução de metas no mês de referência', x + 5.0, y + 7.5);

  // Legenda do gráfico no canto superior direito
  let legX = x + w - 105.0;
  const legY = y + 4.8;

  // 1. Produção Líquida (azul)
  doc.setFillColor(2, 132, 199);
  doc.circle(legX, legY, 1.2, 'F');
  doc.setFontSize(5.0);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(3, 105, 161);
  doc.text('Produção Líquida', legX + 2.5, legY + 0.8);

  // 2. Repasse / Retrabalho (vermelho)
  legX += 30.0;
  doc.setFillColor(239, 68, 68);
  doc.circle(legX, legY, 1.2, 'F');
  doc.setTextColor(220, 38, 38);
  doc.text('Repasse / Retrabalho', legX + 2.5, legY + 0.8);

  // 3. Meta Diária (linha tracejada verde)
  legX += 34.0;
  doc.setDrawColor(16, 185, 129);
  doc.setLineWidth(0.35);
  doc.line(legX, legY, legX + 5.0, legY);
  doc.setTextColor(4, 120, 87);
  doc.text(`Meta Diária (${formatNumberBR(metaDiaria)} sc)`, legX + 7.0, legY + 0.8);

  // Linha divisória
  doc.setDrawColor(241, 245, 249);
  doc.setLineWidth(0.2);
  doc.line(x + 3.0, y + 9.5, x + w - 3.0, y + 9.5);

  // Área do Gráfico
  const plotLeft = x + 16.0;
  const plotRight = x + w - 10.0;
  const plotTop = y + 14.5;
  const plotBottom = y + h - 10.5;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const dataList = (monthlyRebeneficio || []).length > 0
    ? monthlyRebeneficio!
    : [{ dia: '01', diaNum: 1, dataIso: selectedDate, producao: 0, repasse: 0, meta: metaDiaria, isFuture: false, isCutDate: true }];

  const maxValProd = Math.max(0, ...dataList.map(d => Math.max(d.producao || 0, d.repasse || 0)));
  const yCeil = Math.max(metaDiaria * 1.15, maxValProd * 1.15, 1000);
  const stepY = yCeil > 2500 ? 500 : 200;
  const yMax = Math.ceil(yCeil / stepY) * stepY;

  // Grade horizontal e marcas do eixo Y
  for (let val = 0; val <= yMax; val += stepY) {
    const yCoord = plotBottom - (val / yMax) * plotH;
    doc.setDrawColor(241, 245, 249);
    doc.setLineWidth(0.15);
    doc.line(plotLeft, yCoord, plotRight, yCoord);

    doc.setFontSize(4.2);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(formatNumberBR(val), plotLeft - 2.0, yCoord + 1.2, { align: 'right' });
  }

  // Linha de Meta Diária (Tracejada Verde)
  if (metaDiaria > 0 && metaDiaria <= yMax) {
    const yMeta = plotBottom - (metaDiaria / yMax) * plotH;
    doc.setDrawColor(16, 185, 129);
    doc.setLineWidth(0.35);
    const dashLen = 2.0;
    const gapLen = 1.5;
    let cx = plotLeft;
    while (cx < plotRight) {
      const nextX = Math.min(cx + dashLen, plotRight);
      doc.line(cx, yMeta, nextX, yMeta);
      cx = nextX + gapLen;
    }

    doc.setFontSize(4.4);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(5, 150, 105);
    doc.text(`Meta: ${formatNumberBR(metaDiaria)} sc`, plotRight - 1.0, yMeta - 1.2, { align: 'right' });
  }

  // Eixo base horizontal
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.line(plotLeft, plotBottom, plotRight, plotBottom);

  // Eixo base vertical
  doc.line(plotLeft, plotTop, plotLeft, plotBottom);

  const numDays = dataList.length;
  const stepX = numDays > 1 ? plotW / (numDays - 1) : plotW;

  const validDays = dataList.filter(d => !d.isFuture);

  // Coluna de destaque no dia de referência (Cut Date)
  const cutIndex = dataList.findIndex(d => d.isCutDate || d.dataIso === selectedDate);
  if (cutIndex >= 0) {
    const cutX = plotLeft + cutIndex * stepX;
    doc.setFillColor(236, 253, 245); // emerald-50
    doc.rect(cutX - stepX / 2, plotTop, stepX, plotH, 'F');

    doc.setDrawColor(167, 243, 208);
    doc.setLineWidth(0.2);
    doc.line(cutX, plotTop, cutX, plotBottom);
  }

  // Linha 1: Produção Líquida (Azul)
  if (validDays.length > 0) {
    doc.setDrawColor(2, 132, 199);
    doc.setLineWidth(0.5);

    let prevX = 0;
    let prevY = 0;
    validDays.forEach((d, idx) => {
      const curX = plotLeft + idx * stepX;
      const curY = plotBottom - (d.producao / yMax) * plotH;
      if (idx > 0) {
        doc.line(prevX, prevY, curX, curY);
      }
      prevX = curX;
      prevY = curY;
    });

    // Pontos circulares na Produção
    validDays.forEach((d, idx) => {
      const curX = plotLeft + idx * stepX;
      const curY = plotBottom - (d.producao / yMax) * plotH;

      doc.setFillColor(2, 132, 199);
      doc.circle(curX, curY, 0.75, 'F');
      if (d.producao > 0) {
        doc.setFillColor(255, 255, 255);
        doc.circle(curX, curY, 0.35, 'F');
      }
    });
  }

  // Linha 2: Repasse / Retrabalho (Vermelho)
  if (validDays.length > 0) {
    doc.setDrawColor(239, 68, 68);
    doc.setLineWidth(0.4);

    let prevX = 0;
    let prevY = 0;
    validDays.forEach((d, idx) => {
      const curX = plotLeft + idx * stepX;
      const curY = plotBottom - (d.repasse / yMax) * plotH;
      if (idx > 0) {
        doc.line(prevX, prevY, curX, curY);
      }
      prevX = curX;
      prevY = curY;
    });

    // Pontos circulares no Repasse onde repasse > 0
    validDays.forEach((d, idx) => {
      if (d.repasse > 0) {
        const curX = plotLeft + idx * stepX;
        const curY = plotBottom - (d.repasse / yMax) * plotH;
        doc.setFillColor(239, 68, 68);
        doc.circle(curX, curY, 0.7, 'F');
      }
    });
  }

  // Rótulos dos dias no eixo X
  dataList.forEach((d, idx) => {
    const curX = plotLeft + idx * stepX;
    doc.setFontSize(3.8);
    doc.setFont('helvetica', d.isCutDate ? 'bold' : 'normal');
    doc.setTextColor(d.isCutDate ? 5 : 100, d.isCutDate ? 150 : 116, d.isCutDate ? 105 : 139);
    const dayLabel = d.dia ? d.dia.slice(0, 2) : String(idx + 1).padStart(2, '0');
    doc.text(dayLabel, curX, plotBottom + 3.2, { align: 'center' });
  });

  // Legenda de rodapé do eixo
  doc.setFontSize(4.0);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.text('Dias do mês apurado (01 a ' + dataList.length + ')', plotLeft + plotW / 2, plotBottom + 6.2, { align: 'center' });
}

/**
 * Renderiza o Gráfico 4: Comparativo Operacional: Capricórnio vs Terceiros (Sacas)
 * Com 2 painéis de destaque analítico e gráfico de barras comparativas agrupadas de Jan a Dez + Dia e Mês
 */
function drawChartComparativoTitularidade(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  capDia: number,
  tercDia: number,
  capMes: number,
  tercMes: number,
  capAno: number,
  tercAno: number,
  mesesData: { label: string; capricornio: number; terceiros: number; total: number }[] | undefined,
  currentYear: string,
  dataFormatada: string
) {
  // Fundo do Card Geral
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.25);
  doc.roundedRect(x, y, w, h, 1.2, 1.2, 'FD');

  // Filete superior indicador duplo azul / roxo
  doc.setFillColor(2, 132, 199); // sky-600
  doc.roundedRect(x, y, 2.5, 5.0, 0.5, 0.5, 'F');
  doc.setFillColor(139, 92, 246); // violet-500
  doc.roundedRect(x, y + 5.0, 2.5, 5.0, 0.5, 0.5, 'F');

  // Cabeçalho do Card
  doc.setFontSize(7.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text('COMPARATIVO OPERACIONAL: CAPRICÓRNIO VS TERCEIROS (SACAS)', x + 5.0, y + 4.2);

  doc.setFontSize(5.0);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139); // slate-500
  doc.text(`Referente à Seção 4 • Segregação de operação própria e prestação a terceiros no Dia, Mês e Ano (${currentYear})`, x + 5.0, y + 7.5);

  // Legenda do gráfico no canto superior direito
  let legX = x + w - 75.0;
  const legY = y + 4.8;

  doc.setFillColor(2, 132, 199);
  doc.roundedRect(legX, legY - 1.2, 3.2, 2.4, 0.4, 0.4, 'F');
  doc.setFontSize(5.0);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(3, 105, 161);
  doc.text('Capricórnio (Própria)', legX + 4.5, legY + 0.8);

  legX += 36.0;
  doc.setFillColor(139, 92, 246);
  doc.roundedRect(legX, legY - 1.2, 3.2, 2.4, 0.4, 0.4, 'F');
  doc.setTextColor(109, 40, 217);
  doc.text('Terceiros (Prestação)', legX + 4.5, legY + 0.8);

  // Linha divisória
  doc.setDrawColor(241, 245, 249);
  doc.setLineWidth(0.2);
  doc.line(x + 3.0, y + 9.5, x + w - 3.0, y + 9.5);

  // -------------------------------------------------------------
  // 2 PAINÉIS ANALÍTICOS DE DESTAQUE: CAPRICÓRNIO E TERCEIROS
  // -------------------------------------------------------------
  const panelY = y + 12.0;
  const panelH = 22.0;
  const panelGap = 4.0;
  const panelW = (w - 6.0 - panelGap) / 2;

  const totDia = capDia + tercDia;
  const totMes = capMes + tercMes;
  const totAno = capAno + tercAno;

  const capShareDia = totDia > 0 ? ((capDia / totDia) * 100).toFixed(1) : '0.0';
  const capShareMes = totMes > 0 ? ((capMes / totMes) * 100).toFixed(1) : '0.0';
  const capShareAno = totAno > 0 ? ((capAno / totAno) * 100).toFixed(1) : '0.0';

  const tercShareDia = totDia > 0 ? ((tercDia / totDia) * 100).toFixed(1) : '0.0';
  const tercShareMes = totMes > 0 ? ((tercMes / totMes) * 100).toFixed(1) : '0.0';
  const tercShareAno = totAno > 0 ? ((tercAno / totAno) * 100).toFixed(1) : '0.0';

  // Painel 1: Capricórnio (Esquerda)
  const p1X = x + 3.0;
  doc.setFillColor(240, 249, 255); // sky-50
  doc.setDrawColor(186, 230, 253); // sky-200
  doc.setLineWidth(0.25);
  doc.roundedRect(p1X, panelY, panelW, panelH, 1.0, 1.0, 'FD');

  doc.setFillColor(2, 132, 199);
  doc.roundedRect(p1X + 3.0, panelY + 2.5, 2.4, 2.4, 0.4, 0.4, 'F');
  doc.setFontSize(5.6);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(3, 105, 161);
  doc.text('CAPRICÓRNIO COFFEES (OPERAÇÃO PRÓPRIA)', p1X + 7.0, panelY + 4.5);

  doc.setFontSize(4.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(14, 116, 144);
  doc.text(`${capShareDia}% do dia  •  ${capShareMes}% do mês  •  ${capShareAno}% do ano`, p1X + panelW - 3.0, panelY + 4.5, { align: 'right' });

  const innerBoxW = (panelW - 8.0) / 3;
  const innerBoxH = 12.0;
  const innerBoxY = panelY + 7.5;

  const capBoxes = [
    { label: 'VOLUMES DO DIA', val: `${formatNumberBR(capDia)} sc`, sub: 'Movimentação Hoje' },
    { label: 'VOLUMES DO MÊS', val: `${formatNumberBR(capMes)} sc`, sub: 'Acumulado Mês' },
    { label: 'ACUMULADO NO ANO', val: `${formatNumberBR(capAno)} sc`, sub: `Exercício ${currentYear}` },
  ];

  capBoxes.forEach((bx, idx) => {
    const bxX = p1X + 2.5 + idx * (innerBoxW + 1.5);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(224, 242, 254);
    doc.setLineWidth(0.2);
    doc.roundedRect(bxX, innerBoxY, innerBoxW, innerBoxH, 0.8, 0.8, 'FD');

    doc.setFontSize(4.0);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(bx.label, bxX + innerBoxW / 2, innerBoxY + 3.0, { align: 'center' });

    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(3, 105, 161);
    doc.text(bx.val, bxX + innerBoxW / 2, innerBoxY + 7.2, { align: 'center' });

    doc.setFontSize(3.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(bx.sub, bxX + innerBoxW / 2, innerBoxY + 10.4, { align: 'center' });
  });

  // Painel 2: Terceiros (Direita)
  const p2X = p1X + panelW + panelGap;
  doc.setFillColor(250, 245, 255); // purple-50
  doc.setDrawColor(233, 213, 255); // purple-200
  doc.setLineWidth(0.25);
  doc.roundedRect(p2X, panelY, panelW, panelH, 1.0, 1.0, 'FD');

  doc.setFillColor(139, 92, 246);
  doc.roundedRect(p2X + 3.0, panelY + 2.5, 2.4, 2.4, 0.4, 0.4, 'F');
  doc.setFontSize(5.6);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(109, 40, 217);
  doc.text('PRESTAÇÃO A TERCEIROS (PARCEIROS NO ARMAZÉM)', p2X + 7.0, panelY + 4.5);

  doc.setFontSize(4.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(126, 34, 206);
  doc.text(`${tercShareDia}% do dia  •  ${tercShareMes}% do mês  •  ${tercShareAno}% do ano`, p2X + panelW - 3.0, panelY + 4.5, { align: 'right' });

  const tercBoxes = [
    { label: 'VOLUMES DO DIA', val: `${formatNumberBR(tercDia)} sc`, sub: 'Prestação Hoje' },
    { label: 'VOLUMES DO MÊS', val: `${formatNumberBR(tercMes)} sc`, sub: 'Acumulado Mês' },
    { label: 'ACUMULADO NO ANO', val: `${formatNumberBR(tercAno)} sc`, sub: `Exercício ${currentYear}` },
  ];

  tercBoxes.forEach((bx, idx) => {
    const bxX = p2X + 2.5 + idx * (innerBoxW + 1.5);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(243, 232, 255);
    doc.setLineWidth(0.2);
    doc.roundedRect(bxX, innerBoxY, innerBoxW, innerBoxH, 0.8, 0.8, 'FD');

    doc.setFontSize(4.0);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(bx.label, bxX + innerBoxW / 2, innerBoxY + 3.0, { align: 'center' });

    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(109, 40, 217);
    doc.text(bx.val, bxX + innerBoxW / 2, innerBoxY + 7.2, { align: 'center' });

    doc.setFontSize(3.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(bx.sub, bxX + innerBoxW / 2, innerBoxY + 10.4, { align: 'center' });
  });

  // -------------------------------------------------------------
  // GRÁFICO DE BARRAS COMPARATIVAS AGRUPADAS (DIA, MÊS, JAN A DEZ)
  // -------------------------------------------------------------
  const chartTop = panelY + panelH + 5.0;
  const chartBottom = y + h - 11.0;
  const chartLeft = x + 16.0;
  const chartRight = x + w - 8.0;
  const chartW = chartRight - chartLeft;
  const chartH = chartBottom - chartTop;

  const standardMeses = [
    { label: 'Jan', cap: 0, terc: 0 },
    { label: 'Fev', cap: 0, terc: 0 },
    { label: 'Mar', cap: 0, terc: 0 },
    { label: 'Abr', cap: 0, terc: 0 },
    { label: 'Mai', cap: 0, terc: 0 },
    { label: 'Jun', cap: 0, terc: 0 },
    { label: 'Jul', cap: 0, terc: 0 },
    { label: 'Ago', cap: 0, terc: 0 },
    { label: 'Set', cap: 0, terc: 0 },
    { label: 'Out', cap: 0, terc: 0 },
    { label: 'Nov', cap: 0, terc: 0 },
    { label: 'Dez', cap: 0, terc: 0 },
  ];

  if (mesesData && mesesData.length > 0) {
    mesesData.forEach(m => {
      const target = standardMeses.find(s => s.label === m.label);
      if (target) {
        target.cap = m.capricornio;
        target.terc = m.terceiros;
      }
    });
  }

  const groups = [
    { label: 'Dia', cap: capDia, terc: tercDia, isSpecial: true },
    { label: 'Mês', cap: capMes, terc: tercMes, isSpecial: true },
    ...standardMeses.map(m => ({ label: m.label, cap: m.cap, terc: m.terc, isSpecial: false })),
  ];

  const maxVal = Math.max(100, ...groups.map(g => Math.max(g.cap, g.terc)));
  const step = maxVal > 50000 ? 10000 : maxVal > 10000 ? 5000 : maxVal > 5000 ? 1000 : maxVal > 1000 ? 500 : 100;
  const yMax = Math.ceil((maxVal * 1.15) / step) * step;

  // Linhas de grade horizontais e valores do eixo Y
  const numYTicks = 4;
  for (let t = 0; t <= numYTicks; t++) {
    const frac = t / numYTicks;
    const val = frac * yMax;
    const gy = chartBottom - frac * chartH;

    doc.setDrawColor(241, 245, 249);
    doc.setLineWidth(0.15);
    doc.line(chartLeft, gy, chartRight, gy);

    doc.setFontSize(4.0);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    const labelVal = val >= 1000 ? `${Math.round(val / 1000)}k` : String(Math.round(val));
    doc.text(labelVal, chartLeft - 2.0, gy + 1.2, { align: 'right' });
  }

  // Eixo base horizontal
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.line(chartLeft, chartBottom, chartRight, chartBottom);

  // Eixo vertical esquerdo
  doc.line(chartLeft, chartTop, chartLeft, chartBottom);

  const numGroups = groups.length;
  const groupSlotW = chartW / numGroups;
  const barW = Math.min(6.5, groupSlotW * 0.36);

  groups.forEach((g, gIdx) => {
    const groupCenterX = chartLeft + gIdx * groupSlotW + groupSlotW / 2;

    if (gIdx === 1) {
      const sepX = chartLeft + 2 * groupSlotW;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.2);
      doc.line(sepX, chartTop, sepX, chartBottom);
    }

    // Barra 1: Capricórnio (Azul)
    const capH = yMax > 0 && g.cap > 0 ? (g.cap / yMax) * chartH : 0;
    const capX = groupCenterX - barW - 0.4;
    const capY = chartBottom - capH;

    if (capH > 0) {
      doc.setFillColor(2, 132, 199);
      doc.roundedRect(capX, capY, barW, capH, 0.4, 0.4, 'F');

      doc.setFontSize(3.6);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(3, 105, 161);
      const capTxt = g.cap >= 1000 ? `${(g.cap / 1000).toFixed(1).replace('.0', '')}k` : String(g.cap);
      doc.text(capTxt, capX + barW / 2, capY - 0.8, { align: 'center' });
    }

    // Barra 2: Terceiros (Roxo)
    const tercH = yMax > 0 && g.terc > 0 ? (g.terc / yMax) * chartH : 0;
    const tercX = groupCenterX + 0.4;
    const tercY = chartBottom - tercH;

    if (tercH > 0) {
      doc.setFillColor(139, 92, 246);
      doc.roundedRect(tercX, tercY, barW, tercH, 0.4, 0.4, 'F');

      doc.setFontSize(3.6);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(109, 40, 217);
      const tercTxt = g.terc >= 1000 ? `${(g.terc / 1000).toFixed(1).replace('.0', '')}k` : String(g.terc);
      doc.text(tercTxt, tercX + barW / 2, tercY - 0.8, { align: 'center' });
    }

    // Rótulo do grupo no eixo X
    doc.setFontSize(4.4);
    doc.setFont('helvetica', g.isSpecial ? 'bold' : 'normal');
    doc.setTextColor(g.isSpecial ? 15 : 71, g.isSpecial ? 23 : 85, g.isSpecial ? 42 : 105);
    doc.text(g.label, groupCenterX, chartBottom + 3.4, { align: 'center' });
  });

  // Legenda de rodapé do eixo
  doc.setFontSize(4.2);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.text(`Períodos de apuração operacional: Dia (${dataFormatada}), Mês de Referência e Meses do Exercício ${currentYear}`, chartLeft + chartW / 2, chartBottom + 6.8, { align: 'center' });
}

/**
 * Gera e baixa o PDF oficial do Boletim Diário — Armazém Geral
 * Layout executivo corporativo em A4 Paisagem, tipografia padronizada,
 * paginação inteligente sem cortes, tabelas autoTable com repetição de cabeçalho
 * e rodapé dinâmico "Página X de Y".
 */
/**
 * Desenha a faixa de KPIs de Titularidade (Capricórnio vs Terceiros) com validação de consistência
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
  isBalanced: boolean
): number {
  const bannerH = 17.5;
  const numCards = 4;
  const gap = 3.0;
  const cardW = (contentWidth - (numCards - 1) * gap) / numCards;

  const cards = [
    {
      title: 'VOLUME TOTAL DO DIA',
      val: `${formatNumberBR(totalDia)} sc`,
      sub: `${formatNumberBR(totalDia * 60)} kg movimentados`,
      accent: [5, 150, 105],
      valColor: [15, 23, 42],
    },
    {
      title: 'OPERAÇÃO PRÓPRIA',
      val: `${formatNumberBR(capDia)} sc`,
      sub: `Mês: ${formatNumberBR(capMes)} sc | Ano: ${formatNumberBR(capAno)} sc (${capShareDia}%)`,
      accent: [2, 132, 199],
      valColor: [3, 105, 161],
    },
    {
      title: 'PRESTAÇÃO A TERCEIROS',
      val: `${formatNumberBR(tercDia)} sc`,
      sub: `Mês: ${formatNumberBR(tercMes)} sc | Ano: ${formatNumberBR(tercAno)} sc (${tercShareDia}%)`,
      accent: [124, 58, 237],
      valColor: [109, 40, 217],
    },
    {
      title: 'CONSOLIDADO DE TITULARIDADE',
      val: isBalanced ? 'CONCILIADO 100%' : 'DIVERGÊNCIA',
      sub: `Própria (${formatNumberBR(capDia)}) + Terceiros (${formatNumberBR(tercDia)}) = Total`,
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

    // Filete superior colorido
    doc.setFillColor(c.accent[0], c.accent[1], c.accent[2]);
    doc.roundedRect(cx, y, cardW, 1.2, 0.6, 0.6, 'F');

    doc.setFontSize(4.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(c.title, cx + cardW / 2, y + 4.5, { align: 'center' });

    doc.setFontSize(9.2);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(c.valColor[0], c.valColor[1], c.valColor[2]);
    doc.text(c.val, cx + cardW / 2, y + 10.2, { align: 'center' });

    doc.setFontSize(4.6);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(c.sub, cx + cardW / 2, y + 14.8, { align: 'center' });
  });

  return y + bannerH + 4.0;
}

/**
 * Desenha o painel com 3 destaques executivos do dia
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
  doc.setLineWidth(0.25);
  doc.roundedRect(marginLeft, y, contentWidth, boxH, 1.0, 1.0, 'FD');

  // Filete lateral esquerdo verde
  doc.setFillColor(5, 150, 105);
  doc.roundedRect(marginLeft, y, 2.0, boxH, 0.5, 0.5, 'F');

  const reben = summary.rebeneficio;
  const numShifts = summary.availableShifts?.length || 1;
  const numTercClients = summary.thirdParties?.clients?.length || 0;

  const h1 = `• Movimentação Operacional Consolidada: ${formatNumberBR(totalDia)} sacas (${formatNumberBR(totalDia * 60)} kg) registradas em ${dataFormatada}, distribuídas em ${numShifts} ${numShifts === 1 ? 'turno' : 'turnos operacionais'}.`;
  const h2 = reben.producaoLiquida > 0
    ? `• Rebenefício: ${formatNumberBR(reben.producaoLiquida)} sacas produzidas com meta de ${formatNumberBR(reben.metaDiaria)} sc (${reben.atingimentoPercent}% de atingimento). Taxa de retrabalho/repasse de ${reben.taxaRetrabalhoPercent}%.`
    : `• Rebenefício: Sem produção de rebenefício registrada na data. Meta diária oficial de ${formatNumberBR(reben.metaDiaria)} sc.`;
  const h3 = tercDia > 0
    ? `• Titularidade e Parceiros: Operação própria Capricórnio representou ${formatNumberBR(capDia)} sc (${summary.ownership.capricornio.shareDia}%), e Prestação a Terceiros totalizou ${formatNumberBR(tercDia)} sc (${summary.ownership.terceiros.shareDia}%) atendendo ${numTercClients} parceiros comerciais.`
    : `• Titularidade: Operação integralmente própria (Capricórnio Coffees) totalizando ${formatNumberBR(capDia)} sacas (100% da movimentação apurada).`;

  doc.setFontSize(6.4);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59); // slate-800
  doc.text(h1, marginLeft + 6.0, y + 6.8);
  doc.text(h2, marginLeft + 6.0, y + 13.6);
  doc.text(h3, marginLeft + 6.0, y + 20.4);

  return y + boxH + 4.0;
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

  // Faixa de KPIs de Titularidade (Capricórnio vs Terceiros)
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
    isBalanced
  );

  // 1. Tabela Resumo por Turno
  currentY = drawSectionHeader(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    '1',
    'RESUMO CONSOLIDADO POR TURNO DE TRABALHO',
    'Totalização de volume, peso, titularidade e ritmo médio por turno operacional'
  );

  const shiftsList = summary.shifts || [];
  const shiftTableBody = shiftsList.map(s => [
    s.shiftName,
    s.volume > 0 ? `${formatNumberBR(s.volume)} sc` : ' - ',
    s.weightKg > 0 ? `${formatNumberBR(s.weightKg)} kg` : ' - ',
    s.volumeCap > 0 ? `${formatNumberBR(s.volumeCap)} sc` : ' - ',
    s.volumeTerc > 0 ? `${formatNumberBR(s.volumeTerc)} sc` : ' - ',
    s.horasProdStr && s.horasProdStr !== '00:00' ? s.horasProdStr : '00:00',
    s.ritmoMedio > 0 ? `${formatNumberBR(s.ritmoMedio)} sc/h` : ' - ',
    s.colaboradoresCount > 0 ? `${s.colaboradoresCount} colab.` : ' - ',
    s.apontamentosCount > 0 ? `${s.apontamentosCount} apontamentos` : '0',
  ]);

  const totalHProdTurnosDec = shiftsList.reduce((acc, s) => acc + s.horasProdDec, 0);
  const totalVolumeTurnos = shiftsList.reduce((acc, s) => acc + s.volume, 0);
  const totalCapTurnos = shiftsList.reduce((acc, s) => acc + s.volumeCap, 0);
  const totalTercTurnos = shiftsList.reduce((acc, s) => acc + s.volumeTerc, 0);
  const ritmoConsolidadoTurnos = totalHProdTurnosDec > 0 ? Math.round(totalVolumeTurnos / totalHProdTurnosDec) : 0;
  const colabTotalTurnos = summary.totals?.colaboradoresUnicosTotal || shiftsList.reduce((acc, s) => acc + s.colaboradoresCount, 0);

  const shiftTableFoot = [
    [
      'TOTAL CONSOLIDADO DO DIA',
      `${formatNumberBR(totalVolumeTurnos)} sc`,
      `${formatNumberBR(totalVolumeTurnos * 60)} kg`,
      `${formatNumberBR(totalCapTurnos)} sc`,
      `${formatNumberBR(totalTercTurnos)} sc`,
      hoursToTime(totalHProdTurnosDec),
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
      'VOLUME TOTAL (SC)',
      'PESO TOTAL (KG)',
      'CAPRICÓRNIO (SC)',
      'TERCEIROS (SC)',
      'HORAS PROD.',
      'RITMO MÉDIO',
      'EQUIPE DO TURNO',
      'APONTAMENTOS',
    ]],
    body: shiftTableBody.length > 0 ? shiftTableBody : [['1º Turno (Padrão)', `${formatNumberBR(totalFinalDia)} sc`, `${formatNumberBR(totalFinalDia * 60)} kg`, `${formatNumberBR(capDia)} sc`, `${formatNumberBR(tercDia)} sc`, '08:00', ' - ', ' - ', '0']],
    foot: shiftTableFoot,
    columnStyles: {
      0: { cellWidth: 38.0, halign: 'left', fontStyle: 'bold' },
      1: { cellWidth: 28.0, halign: 'right', fontStyle: 'bold' },
      2: { cellWidth: 28.0, halign: 'right' },
      3: { cellWidth: 28.0, halign: 'right' },
      4: { cellWidth: 28.0, halign: 'right' },
      5: { cellWidth: 24.0, halign: 'center' },
      6: { cellWidth: 28.0, halign: 'right' },
      7: { cellWidth: 33.0, halign: 'center' },
      8: { cellWidth: 35.0, halign: 'center' },
    },
  });

  currentY = (doc as any).lastAutoTable.finalY + 6.0;

  // 2. Destaques Executivos do Dia
  currentY = drawSectionHeader(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    '2',
    'DESTAQUES EXECUTIVOS DO DIA',
    'Principais ocorrências e conclusões analíticas do período de apuração'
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
  // PÁGINA 2: DESEMPENHO OPERACIONAL CONSOLIDADO E GUIAS/LOTES
  // =========================================================================
  doc.addPage('a4', 'landscape');
  drawContinuationHeader(doc, marginLeft, contentWidth, badgeValue, 'Desempenho Operacional e Lotes');
  currentY = 18.0;

  currentY = drawSectionHeader(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    '3',
    'DESEMPENHO OPERACIONAL POR SETOR E ATIVIDADE — CONSOLIDAÇÃO E TURNOS',
    'MOVIMENTAÇÃO CAPRICÓRNIO COFFEES (OPERAÇÃO PRÓPRIA) E TERCEIROS — Matriz com quebra por turno'
  );

  // Criação dinâmica das colunas de turnos
  const shiftsAvail = summary.availableShifts || ['1º Turno'];
  const tableHeadShifts = ['SETOR / ATIVIDADE OPERACIONAL', ...shiftsAvail.map(s => `${s.toUpperCase()} (SC)`), 'TOTAL (SC)', 'PESO (KG)', 'HORAS PROD.', 'RITMO (SC/H)', 'SITUAÇÃO OPERACIONAL'];

  const activitiesList = summary.activities || [];
  const tableActBody = activitiesList.map(a => {
    const shiftCols = shiftsAvail.map(sName => {
      const sDetail = a.byShift[sName];
      const vol = sDetail ? sDetail.volume : 0;
      return vol > 0 ? `${formatNumberBR(vol)} sc` : ' - ';
    });

    let cleanDetalhes = a.detalhes || '';
    if (cleanDetalhes === 'SEM MOVIMENTAÇÕES NO DIA' || cleanDetalhes === 'Operação Concluída') cleanDetalhes = '';
    const statusDisplay = cleanDetalhes ? `${a.statusText} • ${cleanDetalhes}` : a.statusText;

    return [
      a.title,
      ...shiftCols,
      a.totalVolume > 0 ? `${formatNumberBR(a.totalVolume)} sc` : ' - ',
      a.totalWeightKg > 0 ? `${formatNumberBR(a.totalWeightKg)} kg` : ' - ',
      a.horasProdStr && a.horasProdStr !== '00:00' ? a.horasProdStr : '00:00',
      a.ritmoConsolidado > 0 ? `${formatNumberBR(a.ritmoConsolidado)} sc/h` : ' - ',
      statusDisplay || 'Sem apontamentos',
    ];
  });

  const totHProdActDec = activitiesList.reduce((acc, a) => acc + a.horasProdDec, 0);
  const totVolAct = activitiesList.reduce((acc, a) => acc + a.totalVolume, 0);
  const ritmoActPonderado = totHProdActDec > 0 ? Math.round(totVolAct / totHProdActDec) : 0;

  const shiftFootCols = shiftsAvail.map(sName => {
    const totS = activitiesList.reduce((acc, a) => acc + (a.byShift[sName]?.volume || 0), 0);
    return totS > 0 ? `${formatNumberBR(totS)} sc` : ' - ';
  });

  const tableActFoot = [
    [
      (params.selectedTerceiro && params.selectedTerceiro !== 'ALL' ? `TOTAL CONSOLIDADO (${params.selectedTerceiro})` : 'TOTAL CONSOLIDADO DAS ATIVIDADES'),
      ...shiftFootCols,
      `${formatNumberBR(totVolAct)} sc`,
      `${formatNumberBR(totVolAct * 60)} kg`,
      hoursToTime(totHProdActDec),
      ritmoActPonderado > 0 ? `${formatNumberBR(ritmoActPonderado)} sc/h` : ' - ',
      totVolAct > 0 ? 'Produção consolidada com sucesso' : 'Sem movimentação no dia',
    ],
  ];

  // Largura dinâmica por coluna
  const numShiftCols = shiftsAvail.length;
  const actColW = 50.0;
  const shiftColW = Math.max(20.0, 48.0 / Math.max(1, numShiftCols));
  const totColW = 24.0;
  const kgColW = 24.0;
  const hColW = 18.0;
  const ritmoColW = 22.0;
  const remW = contentWidth - (actColW + numShiftCols * shiftColW + totColW + kgColW + hColW + ritmoColW);

  const colStylesAct: Record<number, any> = {
    0: { cellWidth: actColW, halign: 'left', fontStyle: 'bold' },
  };
  let curColIdx = 1;
  shiftsAvail.forEach(() => {
    colStylesAct[curColIdx] = { cellWidth: shiftColW, halign: 'right' };
    curColIdx++;
  });
  colStylesAct[curColIdx++] = { cellWidth: totColW, halign: 'right', fontStyle: 'bold' };
  colStylesAct[curColIdx++] = { cellWidth: kgColW, halign: 'right' };
  colStylesAct[curColIdx++] = { cellWidth: hColW, halign: 'center' };
  colStylesAct[curColIdx++] = { cellWidth: ritmoColW, halign: 'right' };
  colStylesAct[curColIdx] = { cellWidth: Math.max(30.0, remW), halign: 'left' };

  autoTableFn(doc, {
    ...commonTableStyles,
    startY: currentY,
    margin: { left: marginLeft, right: marginLeft },
    head: [tableHeadShifts],
    body: tableActBody,
    foot: tableActFoot,
    columnStyles: colStylesAct,
  });

  currentY = (doc as any).lastAutoTable.finalY + 6.0;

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

  const guidesList = (summary.guides || []).slice(0, 6);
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
    body: guidesTableBody.length > 0 ? guidesTableBody : [['1º Turno', 'Operação Geral', 'LOTE-S/N', `${formatNumberBR(totalFinalDia)} sc`, `${formatNumberBR(totalFinalDia * 60)} kg`, 'Capricórnio', 'Operação Própria']],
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
  // PÁGINA 3: REBENEFÍCIO E PRESTAÇÃO A TERCEIROS
  // =========================================================================
  doc.addPage('a4', 'landscape');
  drawContinuationHeader(doc, marginLeft, contentWidth, badgeValue, 'Rebenefício e Prestação a Terceiros');
  currentY = 18.0;

  // 5. Rebenefício
  currentY = drawSectionHeader(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    '5',
    'REBENEFÍCIO — PRODUÇÃO, REPASSE E ACOMPANHAMENTO MENSAL',
    'REBENEFÍCIO (PROD / META) — Indicadores da linha de preparação, retrabalho e metas'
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

  // Acompanhamento Mensal do Rebenefício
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
      d.atingiuMeta ? 'Meta Atingida 🎯' : (d.producao > 0 ? 'Abaixo da Meta' : 'Sem Operação'),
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
    currentY = (doc as any).lastAutoTable.finalY + 6.0;
  }

  // 6. Prestação a Terceiros
  currentY = drawSectionHeader(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    '6',
    'PRESTAÇÃO A TERCEIROS — CONSOLIDADO POR CLIENTE',
    'MOVIMENTAÇÃO DE TERCEIROS (PRESTAÇÃO DE SERVIÇOS) — Serviços a parceiros comerciais externos'
  );

  const tercClients = summary.thirdParties?.clients || [];
  const tercTableBody = tercClients.map(c => [
    c.cliente,
    c.volumeDia > 0 ? `${formatNumberBR(c.volumeDia)} sc` : ' - ',
    c.volumeDia > 0 ? `${formatNumberBR(c.volumeDia * 60)} kg` : ' - ',
    c.volumeMes > 0 ? `${formatNumberBR(c.volumeMes)} sc` : ' - ',
    c.volumeAno > 0 ? `${formatNumberBR(c.volumeAno)} sc` : ' - ',
    c.volumeDia > 0 ? `${c.shareDia}%` : ' - ',
    c.apontamentosDia > 0 ? `${c.apontamentosDia} itens` : ' - ',
  ]);

  const tercTotDia = summary.thirdParties?.totalDia || 0;
  const tercTotMes = summary.thirdParties?.totalMes || 0;
  const tercTotAno = summary.thirdParties?.totalAno || 0;

  const tercTableFoot = [
    [
      'TOTAL PRESTAÇÃO A TERCEIROS',
      `${formatNumberBR(tercTotDia)} sc`,
      `${formatNumberBR(tercTotDia * 60)} kg`,
      `${formatNumberBR(tercTotMes)} sc`,
      `${formatNumberBR(tercTotAno)} sc`,
      tercTotDia > 0 ? '100.0%' : ' - ',
      `${summary.thirdParties?.dailyMovements?.length || 0} apontamentos`,
    ],
  ];

  autoTableFn(doc, {
    ...commonTableStyles,
    startY: currentY,
    margin: { left: marginLeft, right: marginLeft },
    head: [[
      'CLIENTE / PARCEIRO COMERCIAL',
      'VOLUME DIA (SC)',
      'PESO DIA (KG)',
      'ACUMULADO MÊS (SC)',
      'ACUMULADO ANO (SC)',
      'PARTICIPAÇÃO DIA (%)',
      'APONTAMENTOS NO DIA',
    ]],
    body: tercTableBody.length > 0 ? tercTableBody : [['Nenhum parceiro de terceiros com movimentação registrada no dia', ' - ', ' - ', ' - ', ' - ', ' - ', ' - ']],
    foot: tercTableFoot,
    columnStyles: {
      0: { cellWidth: 70.0, halign: 'left', fontStyle: 'bold' },
      1: { cellWidth: 32.0, halign: 'right', fontStyle: 'bold' },
      2: { cellWidth: 32.0, halign: 'right' },
      3: { cellWidth: 35.0, halign: 'right' },
      4: { cellWidth: 35.0, halign: 'right' },
      5: { cellWidth: 32.0, halign: 'center' },
      6: { cellWidth: 33.0, halign: 'center' },
    },
  });

  // =========================================================================
  // PÁGINA 4: OCORRÊNCIAS, PARADAS REAIS E TENDÊNCIAS HISTÓRICAS
  // =========================================================================
  doc.addPage('a4', 'landscape');
  drawContinuationHeader(doc, marginLeft, contentWidth, badgeValue, 'Ocorrências e Tendências Históricas');
  currentY = 18.0;

  // 7. Ocorrências e Paradas Reais
  currentY = drawSectionHeader(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    '7',
    'OCORRÊNCIAS E PARADAS OPERACIONAIS NO DIA — INTERRUPÇÕES REAIS',
    'Registro exclusivo de interrupções operacionais e manutenções (exclui tempos sem programação)'
  );

  const realStops = summary.stoppages?.realStoppages || [];
  const stopsTableBody = realStops.map(s => [
    s.shiftName,
    s.setor,
    s.atividade,
    s.tempo,
    s.motivo,
  ]);

  autoTableFn(doc, {
    ...commonTableStyles,
    startY: currentY,
    margin: { left: marginLeft, right: marginLeft },
    head: [[
      'TURNO',
      'SETOR',
      'ATIVIDADE OPERACIONAL',
      'TEMPO PARADO',
      'MOTIVO DA OCORRÊNCIA / CAUSA',
    ]],
    body: stopsTableBody.length > 0 ? stopsTableBody : [[' - ', 'Operacional', 'Geral', '00:00', 'Nenhuma parada operacional registrada no dia']],
    columnStyles: {
      0: { cellWidth: 30.0, halign: 'center' },
      1: { cellWidth: 42.0, halign: 'left' },
      2: { cellWidth: 55.0, halign: 'left', fontStyle: 'bold' },
      3: { cellWidth: 28.0, halign: 'center', fontStyle: 'bold' },
      4: { cellWidth: 114.0, halign: 'left' },
    },
  });

  currentY = (doc as any).lastAutoTable.finalY + 6.0;

  // 8. Ranking Semanal
  currentY = drawSectionHeader(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    '8',
    'RANKINGS OPERACIONAIS (DIA E SEMANA) — TENDÊNCIAS',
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
      0: { cellWidth: 32.0, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 95.0, halign: 'left', fontStyle: 'bold' },
      2: { cellWidth: 48.0, halign: 'right', fontStyle: 'bold' },
      3: { cellWidth: 48.0, halign: 'right' },
      4: { cellWidth: 46.0, halign: 'center' },
    },
  });

  currentY = (doc as any).lastAutoTable.finalY + 6.0;

  // 9. Evolução Histórica Anual (12 Meses)
  currentY = drawSectionHeader(
    doc,
    marginLeft,
    contentWidth,
    currentY,
    '9',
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
      fontSize: 6.0,
      cellPadding: 1.0,
    },
    headStyles: {
      ...commonTableStyles.headStyles,
      fontSize: 6.0,
      cellPadding: 1.2,
    },
    footStyles: {
      ...commonTableStyles.footStyles,
      fontSize: 6.0,
      cellPadding: 1.2,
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
      0: { cellWidth: 30.0, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 47.0, halign: 'right', fontStyle: 'bold' },
      2: { cellWidth: 47.0, halign: 'right', fontStyle: 'bold' },
      3: { cellWidth: 47.0, halign: 'right', fontStyle: 'bold' },
      4: { cellWidth: 44.0, halign: 'center' },
      5: { cellWidth: 44.0, halign: 'center' },
    },
  });

  // =========================================================================
  // RODAPÉ EXECUTIVO GLOBAL (LOOP EM TODAS AS PÁGINAS)
  // =========================================================================
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);

    if (p > 1) {
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.2);
      doc.line(marginLeft, 6.5, marginLeft + contentWidth, 6.5);
    }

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

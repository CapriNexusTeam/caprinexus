import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ProductionEntry } from '../types';
import { timeToHours, hoursToTime, SectorTargetConfig, loadSectorTargets, loadRebeneficioTarget } from './warehouseData';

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
  date: string;
  sectorCards: BoletimDiarioSectorItem[];
  podiumDia: { name: string; volume: number }[];
  podiumSemana: { name: string; volume: number }[];
  semanaPeriodoStr: string;
  rebeneficio: {
    producao: number;
    repasse: number;
    metaDiaria: number;
    taxaRetrabalho: number;
  };
  terceiros: {
    diaEntries: {
      cliente: string;
      atividade: string;
      sacas: number;
      guia: string;
      detalhes: string;
    }[];
    volumeDia: number;
    volumeMes: number;
    volumeAno: number;
    acumuladoAnoClientes: {
      cliente: string;
      sacas: number;
      participacao: number;
    }[];
    matrizClientesAno?: MatrizTerceiroClienteItem[];
    totaisAtividadesAno?: TotaisAtividadesTerceiros;
  };
  totalDia: number;
  totalMes: number;
  totalAno: number;
  volumeProprioDia: number;
  volumeResumoGeral?: VolumeResumoGeralPdf;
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
export function prepareBoletimDiarioData(entries: ProductionEntry[], selectedDate: string): ExportBoletimDiarioPDFParams {
  const currentDate = selectedDate || new Date().toISOString().slice(0, 10);
  const currentMonth = currentDate.slice(0, 7);
  const currentYear = currentDate.slice(0, 4);

  const dayEntries = entries.filter(e => e.data === currentDate);
  const monthEntries = entries.filter(e => e.data && e.data.startsWith(currentMonth));
  const yearEntries = entries.filter(e => e.data && e.data.startsWith(currentYear));

  // Semana de Domingo a Sábado
  const [y, m, d] = currentDate.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d, 12, 0, 0);
  const dayOfWeek = dateObj.getDay();
  const sunday = new Date(dateObj);
  sunday.setDate(dateObj.getDate() - dayOfWeek);
  const saturday = new Date(sunday);
  saturday.setDate(sunday.getDate() + 6);

  const sSun = sunday.toISOString().slice(0, 10);
  const sSat = saturday.toISOString().slice(0, 10);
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

    const producaoTotal = matched.reduce((acc, curr) => acc + getCleanSacas(curr), 0);
    const horasProdDec = matched.reduce((acc, curr) => acc + timeToHours(curr.horasProducao || '00:00'), 0);
    const horasSemProdDec = matched.reduce((acc, curr) => acc + timeToHours(curr.horasSemProducao || '00:00'), 0);
    const colaboradores = matched.reduce((acc, curr) => acc + (curr.numColab || 0), 0);
    const qtddSacaHora = horasProdDec > 0 ? Math.round(producaoTotal / horasProdDec) : 0;
    const totalJornada = horasProdDec + horasSemProdDec;
    const eficiencia = totalJornada > 0 ? Math.min(100, Math.round((horasProdDec / totalJornada) * 100)) : 0;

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
      if (cfg.title.includes('REPASSE')) {
        statusText = 'Retrabalho Realizado';
      } else if (cfg.title.includes('PRODUÇÃO')) {
        if (rebenTarget.metaDiaria > 0 && producaoTotal >= rebenTarget.metaDiaria) {
          statusText = `Meta Atingida (${rebenTarget.metaDiaria.toLocaleString('pt-BR')} sc)`;
        } else if (rebenTarget.metaDiaria > 0) {
          statusText = rawDetalhes.length >= 3 ? `Justificado (${producaoTotal.toLocaleString('pt-BR')}/${rebenTarget.metaDiaria.toLocaleString('pt-BR')} sc)` : `Abaixo da Meta (${producaoTotal.toLocaleString('pt-BR')}/${rebenTarget.metaDiaria.toLocaleString('pt-BR')} sc)`;
        } else {
          statusText = `Produzido: ${producaoTotal.toLocaleString('pt-BR')} sc`;
        }
      } else {
        statusText = `Atendido: ${producaoTotal.toLocaleString('pt-BR')} sc`;
      }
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
  const diaTercEntries = dayEntries.filter(e => e.tipoOperacao === 'TERCEIRO').map(e => ({
    cliente: e.clienteTerceiro || 'Terceiro Não Especificado',
    atividade: e.atividade || '-',
    sacas: getCleanSacas(e),
    guia: e.numGuia || '-',
    detalhes: e.detalhes || '-',
  }));

  const tercVolumeDia = diaTercEntries.reduce((acc, curr) => acc + curr.sacas, 0);
  const mesTercEntries = monthEntries.filter(e => e.tipoOperacao === 'TERCEIRO');
  const tercVolumeMes = mesTercEntries.reduce((acc, curr) => acc + getCleanSacas(curr), 0);

  const anoTercEntries = yearEntries.filter(e => e.tipoOperacao === 'TERCEIRO');
  const tercVolumeAno = anoTercEntries.reduce((acc, curr) => acc + getCleanSacas(curr), 0);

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

  return {
    date: currentDate,
    sectorCards,
    podiumDia,
    podiumSemana,
    semanaPeriodoStr,
    rebeneficio,
    terceiros: {
      diaEntries: diaTercEntries,
      volumeDia: tercVolumeDia,
      volumeMes: tercVolumeMes,
      volumeAno: tercVolumeAno,
      acumuladoAnoClientes,
      matrizClientesAno,
      totaisAtividadesAno,
    },
    totalDia,
    totalMes,
    totalAno,
    volumeProprioDia,
    volumeResumoGeral,
  };
}

/**
 * Helper interno para desenhar gráfico de barras horizontais vetorial
 */
function drawVectorBarChart(
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  title: string,
  items: { label: string; value: number; color: [number, number, number] }[]
) {
  // Cabeçalho da caixinha do gráfico
  doc.setFillColor(30, 41, 59);
  doc.rect(x, y, width, 5.2, 'F');
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(title.toUpperCase(), x + 2.5, y + 3.8);

  const startY = y + 7;
  const maxVal = Math.max(1, ...items.map(i => i.value));
  const barMaxWidth = width - 48;

  items.forEach((item, index) => {
    const rowY = startY + (index * 4.8);

    // Label à esquerda
    doc.setFontSize(6.2);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(51, 65, 85);
    const shortLabel = item.label.length > 20 ? item.label.slice(0, 19) + '…' : item.label;
    doc.text(shortLabel, x + 1.5, rowY + 3.2);

    // Fundo da barra
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(x + 32, rowY + 0.5, barMaxWidth, 3.2, 0.8, 0.8, 'F');

    // Barra preenchida proporcional
    const barWidth = item.value > 0 ? Math.max(2, (item.value / maxVal) * barMaxWidth) : 0;
    if (barWidth > 0) {
      doc.setFillColor(item.color[0], item.color[1], item.color[2]);
      doc.roundedRect(x + 32, rowY + 0.5, barWidth, 3.2, 0.8, 0.8, 'F');
    }

    // Valor à direita
    doc.setFontSize(6.2);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text(item.value > 0 ? `${formatNumberBR(item.value)} sc` : '0 sc', x + width - 1.5, rowY + 3.2, { align: 'right' });
  });
}

/**
 * Helper interno para desenhar o gráfico comparativo de Rebenefício (Produção vs Repasse vs Meta)
 */
function drawVectorRebeneficioChart(
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  rebeneficio: { producao: number; repasse: number; metaDiaria: number; taxaRetrabalho: number }
) {
  doc.setFillColor(30, 41, 59);
  doc.rect(x, y, width, 5.2, 'F');
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('REBENEFÍCIO • PRODUÇÃO vs REPASSE vs META DIÁRIA', x + 2.5, y + 3.8);

  const startY = y + 7.5;
  const maxVal = Math.max(rebeneficio.metaDiaria, rebeneficio.producao + rebeneficio.repasse, 1);
  const barMaxWidth = width - 48;

  const items = [
    { label: 'Produção Efetiva', value: rebeneficio.producao, color: [16, 185, 129] as [number, number, number] },
    { label: 'Repasse (Retrabalho)', value: rebeneficio.repasse, color: [244, 63, 94] as [number, number, number] },
    { label: 'Meta Diária Config.', value: rebeneficio.metaDiaria, color: [99, 102, 241] as [number, number, number] },
  ];

  items.forEach((item, index) => {
    const rowY = startY + (index * 6);

    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(51, 65, 85);
    doc.text(item.label, x + 1.5, rowY + 3.4);

    doc.setFillColor(241, 245, 249);
    doc.roundedRect(x + 34, rowY + 0.5, barMaxWidth, 3.8, 0.8, 0.8, 'F');

    const barWidth = item.value > 0 ? Math.max(2, (item.value / maxVal) * barMaxWidth) : 0;
    if (barWidth > 0) {
      doc.setFillColor(item.color[0], item.color[1], item.color[2]);
      doc.roundedRect(x + 34, rowY + 0.5, barWidth, 3.8, 0.8, 0.8, 'F');
    }

    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text(`${formatNumberBR(item.value)} sc`, x + width - 1.5, rowY + 3.4, { align: 'right' });
  });

  // Box informativo no rodapé do gráfico de rebenefício
  const boxY = y + 27;
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(x, boxY, width, 12, 1, 1, 'F');
  doc.setFontSize(6.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(51, 65, 85);
  doc.text(`Total Rebeneficiado no Dia: ${formatNumberBR(rebeneficio.producao + rebeneficio.repasse)} sc`, x + 2, boxY + 4);
  doc.text(`Taxa de Retrabalho (Repasse): ${rebeneficio.taxaRetrabalho}%`, x + 2, boxY + 8);

  const statusMeta = rebeneficio.metaDiaria > 0
    ? (rebeneficio.producao >= rebeneficio.metaDiaria ? '✅ Meta Diária Atingida!' : `⚠️ Desvio de ${formatNumberBR(rebeneficio.metaDiaria - rebeneficio.producao)} sc da Meta`)
    : 'Operação sob demanda';
  doc.setTextColor(rebeneficio.metaDiaria > 0 && rebeneficio.producao >= rebeneficio.metaDiaria ? 16 : 225, rebeneficio.metaDiaria > 0 && rebeneficio.producao >= rebeneficio.metaDiaria ? 185 : 29, rebeneficio.metaDiaria > 0 && rebeneficio.producao >= rebeneficio.metaDiaria ? 129 : 72);
  doc.text(statusMeta, x + width - 2, boxY + 6, { align: 'right' });
}

/**
 * Gera e baixa o PDF oficial do Boletim Diário de Produção Armazém
 * Refletindo com precisão visual os cards da Dashboard, resumos e matrizes
 */
export const exportBoletimDiarioPDF = ({
  date,
  sectorCards,
  podiumDia,
  podiumSemana,
  semanaPeriodoStr,
  rebeneficio,
  terceiros,
  totalDia,
  totalMes,
  totalAno,
  volumeProprioDia,
  volumeResumoGeral
}: ExportBoletimDiarioPDFParams) => {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const now = new Date();
  const emissionDate = now.toLocaleDateString('pt-BR') + ' às ' + now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const dataFormatada = formatDateBR(date);
  const anoRef = date.slice(0, 4);

  // ==========================================
  // PÁGINA 1: CABEÇALHO, RESUMO GERAL, OS 8 CARDS DA DASHBOARD E GRÁFICOS
  // ==========================================

  // Banner Superior Oficial: "BOLETIM DIÁRIO DE PRODUÇÃO ARMAZÉM"
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, 297, 22, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('BOLETIM DIÁRIO DE PRODUÇÃO ARMAZÉM', 14, 9.5);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184); // slate-400
  doc.text(`DATA DE REFERÊNCIA: ${dataFormatada} • EMISSÃO: ${emissionDate}`, 14, 16.5);

  // Badges Consolidados no Topo Direito
  doc.setFillColor(30, 41, 59); // slate-800
  doc.roundedRect(165, 3, 118, 16, 1.5, 1.5, 'F');

  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text('MOVIMENTAÇÃO DIA', 170, 7.5);
  doc.text('PRODUÇÃO PRÓPRIA', 202, 7.5);
  doc.text('TERCEIROS (DIA)', 234, 7.5);
  doc.text('ACUMULADO MÊS', 262, 7.5);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(52, 211, 153); // emerald-400
  doc.text(`${formatNumberBR(totalDia)} sc`, 170, 13.8);

  doc.setTextColor(56, 189, 248); // sky-400
  doc.text(`${formatNumberBR(volumeProprioDia)} sc`, 202, 13.8);

  doc.setTextColor(192, 132, 252); // purple-400
  doc.text(`${formatNumberBR(terceiros.volumeDia)} sc`, 234, 13.8);

  doc.setTextColor(251, 191, 36); // amber-400
  doc.text(`${formatNumberBR(totalMes)} sc`, 262, 13.8);

  let currentY = 24.5;

  // 1. Resumo Geral de Movimentações: Capricórnio vs Terceiros (Dia, Mês e Ano)
  doc.setFillColor(30, 41, 59);
  doc.rect(14, currentY, 269, 5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text('1. RESUMO GERAL DE MOVIMENTAÇÃO (CAPRICÓRNIO vs TERCEIROS — DIA, MÊS E ANO)', 16.5, currentY + 3.6);
  currentY += 6;

  const capDia = volumeResumoGeral?.capricornio.dia ?? volumeProprioDia;
  const capMes = volumeResumoGeral?.capricornio.mes ?? (totalMes - terceiros.volumeMes);
  const capAno = volumeResumoGeral?.capricornio.ano ?? (totalAno - terceiros.volumeAno);
  const capShareDia = totalDia > 0 ? ((capDia / totalDia) * 100).toFixed(1) : '0.0';

  const tercDia = volumeResumoGeral?.terceiros.dia ?? terceiros.volumeDia;
  const tercMes = volumeResumoGeral?.terceiros.mes ?? terceiros.volumeMes;
  const tercAno = volumeResumoGeral?.terceiros.ano ?? terceiros.volumeAno;
  const tercShareDia = totalDia > 0 ? ((tercDia / totalDia) * 100).toFixed(1) : '0.0';

  const totDia = capDia + tercDia;
  const totMes = capMes + tercMes;
  const totAno = capAno + tercAno;

  const resumoHead = [['Segmento Operacional', 'Volume Dia (sc)', '% Share Dia', 'Volume Mês (sc)', 'Acumulado Ano (sc)']];
  const resumoRows = [
    ['🏢 Empresa Capricornio (Operação Própria)', `${formatNumberBR(capDia)} sc`, `${capShareDia}%`, `${formatNumberBR(capMes)} sc`, `${formatNumberBR(capAno)} sc`],
    ['🤝 Terceiros e Parceiros (Prestação de Serviços)', `${formatNumberBR(tercDia)} sc`, `${tercShareDia}%`, `${formatNumberBR(tercMes)} sc`, `${formatNumberBR(tercAno)} sc`],
  ];
  const resumoFoot = [
    ['TOTAL GERAL CONSOLIDADO', `${formatNumberBR(totDia)} sc`, '100.0%', `${formatNumberBR(totMes)} sc`, `${formatNumberBR(totAno)} sc`]
  ];

  autoTable(doc, {
    head: resumoHead,
    body: resumoRows,
    foot: resumoFoot,
    startY: currentY,
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 6.8, fontStyle: 'bold', halign: 'center', cellPadding: 1.2 },
    bodyStyles: { fontSize: 6.8, cellPadding: 1.2, textColor: [30, 41, 59], valign: 'middle' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    footStyles: { fillColor: [15, 23, 42], textColor: [52, 211, 153], fontSize: 6.8, fontStyle: 'bold', halign: 'center', cellPadding: 1.3 },
    columnStyles: {
      0: { cellWidth: 105, fontStyle: 'bold' },
      1: { cellWidth: 41, halign: 'center', fontStyle: 'bold' },
      2: { cellWidth: 35, halign: 'center' },
      3: { cellWidth: 44, halign: 'center', fontStyle: 'bold' },
      4: { cellWidth: 44, halign: 'center', fontStyle: 'bold' }
    },
    margin: { left: 14, right: 14 }
  });

  currentY = (doc as any).lastAutoTable.finalY + 3.5;

  // 2. Os 8 Cards da Dashboard (Atividades do Dia)
  doc.setFillColor(30, 41, 59);
  doc.rect(14, currentY, 269, 5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`2. ATIVIDADES OPERACIONAIS DO DIA (${dataFormatada}) — OS 8 CARDS DA DASHBOARD`, 16.5, currentY + 3.6);
  currentY += 6;

  const sectorTableHead = [
    ['Setor / Atividade', 'Volume (sc)', 'Ritmo (sc/h)', 'Horas C/Prod.', 'Horas Parada', 'Colab.', 'Eficiência', 'Status / Situação', 'Observações / Lotes / Clientes']
  ];

  const sectorTableBody = sectorCards.map(s => [
    s.title,
    s.producaoTotal > 0 ? `${formatNumberBR(s.producaoTotal)} sc` : '-',
    s.qtddSacaHora > 0 ? `${formatNumberBR(s.qtddSacaHora)} sc/h` : '-',
    s.horasComProd || '00:00',
    s.horasSemProd || '00:00',
    s.colaboradores > 0 ? `${s.colaboradores}` : '-',
    s.eficiencia > 0 ? `${s.eficiencia}%` : '-',
    s.statusText || 'Sem Movimentação',
    s.detalhes !== 'SEM MOVIMENTAÇÕES NO DIA' ? s.detalhes : '-'
  ]);

  autoTable(doc, {
    head: sectorTableHead,
    body: sectorTableBody,
    startY: currentY,
    theme: 'grid',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontSize: 6.8,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 1.2
    },
    bodyStyles: {
      fontSize: 6.5,
      cellPadding: 1.1,
      textColor: [30, 41, 59],
      valign: 'middle'
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 50, fontStyle: 'bold' },
      1: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
      2: { cellWidth: 20, halign: 'center' },
      3: { cellWidth: 19, halign: 'center' },
      4: { cellWidth: 19, halign: 'center' },
      5: { cellWidth: 13, halign: 'center' },
      6: { cellWidth: 16, halign: 'center' },
      7: { cellWidth: 35, halign: 'left' },
      8: { cellWidth: 75, halign: 'left' }
    },
    margin: { left: 14, right: 14 }
  });

  currentY = (doc as any).lastAutoTable.finalY + 3.5;

  // 3. Gráficos da Dashboard (Volume por Atividade e Rebenefício Produção vs Repasse vs Meta)
  const chartWidth = 132;
  const chartHeight = 44;

  // Gráfico da Esquerda: Volume de Movimentações por Atividade no Dia
  const dailyChartItems = sectorCards.map(s => {
    let color: [number, number, number] = [14, 165, 233]; // default sky
    if (s.title.includes('RECEBIMENTO')) color = [16, 185, 129]; // emerald
    else if (s.title.includes('PRODUÇÃO')) color = [245, 158, 11]; // amber
    else if (s.title.includes('REPASSE')) color = [244, 63, 94]; // rose
    else if (s.title.includes('EMBALAGEM') || s.title.includes('STICKERS') || s.title.includes('COLETA')) color = [168, 85, 247]; // purple
    else if (s.title.includes('EXPEDIÇÃO') || s.title.includes('EMBARQUE') || s.title.includes('PILHA')) color = [20, 184, 166]; // teal

    return {
      label: s.title,
      value: s.producaoTotal,
      color
    };
  });

  drawVectorBarChart(
    doc,
    14,
    currentY,
    chartWidth,
    'VOLUME DE MOVIMENTAÇÕES POR ATIVIDADE NO DIA (sc)',
    dailyChartItems
  );

  // Gráfico da Direita: Rebenefício (Produção vs Repasse vs Meta Diária)
  drawVectorRebeneficioChart(
    doc,
    151,
    currentY,
    chartWidth,
    rebeneficio
  );

  // ==========================================
  // PÁGINA 2: MOVIMENTAÇÕES DE TERCEIROS (ANO ATUAL) E GRÁFICOS
  // ==========================================
  doc.addPage();

  // Banner Topo Página 2
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 297, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('BOLETIM DIÁRIO DE PRODUÇÃO ARMAZÉM — TERCEIROS E PARCEIROS', 14, 9.5);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.text(`DISCRIMINAÇÃO DE PRESTAÇÃO DE SERVIÇOS POR CLIENTE • REFERÊNCIA: ${dataFormatada} • ANO: ${anoRef}`, 14, 16.5);

  // Badges Terceiros Topo
  doc.setFillColor(30, 41, 59);
  doc.roundedRect(165, 3, 118, 16, 1.5, 1.5, 'F');

  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text('TERCEIROS NO DIA', 170, 7.5);
  doc.text('TERCEIROS NO MÊS', 205, 7.5);
  doc.text('ACUMULADO NO ANO', 242, 7.5);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(192, 132, 252); // purple-400
  doc.text(`${formatNumberBR(terceiros.volumeDia)} sc`, 170, 13.8);

  doc.setTextColor(56, 189, 248); // sky-400
  doc.text(`${formatNumberBR(terceiros.volumeMes)} sc`, 205, 13.8);

  doc.setTextColor(52, 211, 153); // emerald-400
  doc.text(`${formatNumberBR(terceiros.volumeAno)} sc`, 242, 13.8);

  let p2Y = 24.5;

  // 1. Tabela Matriz: Clientes de Terceiros na Lateral x Atividades Operacionais x Total (Ano Atual)
  doc.setFillColor(30, 41, 59);
  doc.rect(14, p2Y, 269, 5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`1. MOVIMENTAÇÕES DE TERCEIROS NO ANO (${anoRef}) — MATRIZ POR CLIENTE E ATIVIDADE`, 16.5, p2Y + 3.6);
  p2Y += 6;

  // Constrói matriz a partir de matrizClientesAno ou acumuladoAnoClientes
  const matrizData: MatrizTerceiroClienteItem[] = terceiros.matrizClientesAno && terceiros.matrizClientesAno.length > 0
    ? terceiros.matrizClientesAno
    : terceiros.acumuladoAnoClientes.map(c => ({
        cliente: c.cliente,
        recebimento: 0,
        rebeneficio: 0,
        pilhaSimples: 0,
        ensaque: 0,
        embarque: 0,
        outros: c.sacas,
        total: c.sacas,
        participacao: c.participacao
      }));

  const matrizHead = [
    ['Cliente / Parceiro Terceiro', 'Recebimento', 'Rebenefício', 'Pilha Simples', 'Ensaque', 'Embarque', 'Embal./Outros', 'Total Cliente', '% Share']
  ];

  const matrizRows = matrizData.map(m => [
    m.cliente,
    m.recebimento > 0 ? `${formatNumberBR(m.recebimento)}` : '-',
    m.rebeneficio > 0 ? `${formatNumberBR(m.rebeneficio)}` : '-',
    m.pilhaSimples > 0 ? `${formatNumberBR(m.pilhaSimples)}` : '-',
    m.ensaque > 0 ? `${formatNumberBR(m.ensaque)}` : '-',
    m.embarque > 0 ? `${formatNumberBR(m.embarque)}` : '-',
    m.outros > 0 ? `${formatNumberBR(m.outros)}` : '-',
    `${formatNumberBR(m.total)} sc`,
    `${m.participacao}%`
  ]);

  const totais = terceiros.totaisAtividadesAno || {
    recebimento: matrizData.reduce((acc, c) => acc + c.recebimento, 0),
    rebeneficio: matrizData.reduce((acc, c) => acc + c.rebeneficio, 0),
    pilhaSimples: matrizData.reduce((acc, c) => acc + c.pilhaSimples, 0),
    ensaque: matrizData.reduce((acc, c) => acc + c.ensaque, 0),
    embarque: matrizData.reduce((acc, c) => acc + c.embarque, 0),
    outros: matrizData.reduce((acc, c) => acc + c.outros, 0),
    totalGeral: matrizData.reduce((acc, c) => acc + c.total, 0)
  };

  const matrizFoot = [
    [
      'TOTAL GERAL DE TERCEIROS (TODOS OS CLIENTES)',
      totais.recebimento > 0 ? `${formatNumberBR(totais.recebimento)}` : '-',
      totais.rebeneficio > 0 ? `${formatNumberBR(totais.rebeneficio)}` : '-',
      totais.pilhaSimples > 0 ? `${formatNumberBR(totais.pilhaSimples)}` : '-',
      totais.ensaque > 0 ? `${formatNumberBR(totais.ensaque)}` : '-',
      totais.embarque > 0 ? `${formatNumberBR(totais.embarque)}` : '-',
      totais.outros > 0 ? `${formatNumberBR(totais.outros)}` : '-',
      `${formatNumberBR(totais.totalGeral)} sc`,
      '100.0%'
    ]
  ];

  autoTable(doc, {
    head: matrizHead,
    body: matrizRows.length > 0 ? matrizRows : [['Nenhum registro de terceiro', '-', '-', '-', '-', '-', '-', '0 sc', '0%']],
    foot: matrizFoot,
    startY: p2Y,
    theme: 'grid',
    headStyles: {
      fillColor: [124, 58, 237], // purple-600
      textColor: [255, 255, 255],
      fontSize: 6.8,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 1.2
    },
    bodyStyles: {
      fontSize: 6.5,
      cellPadding: 1.1,
      textColor: [30, 41, 59],
      valign: 'middle'
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    footStyles: {
      fillColor: [15, 23, 42],
      textColor: [192, 132, 252],
      fontSize: 6.8,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 1.3
    },
    columnStyles: {
      0: { cellWidth: 77, fontStyle: 'bold' },
      1: { cellWidth: 24, halign: 'center' },
      2: { cellWidth: 24, halign: 'center' },
      3: { cellWidth: 24, halign: 'center' },
      4: { cellWidth: 24, halign: 'center' },
      5: { cellWidth: 24, halign: 'center' },
      6: { cellWidth: 24, halign: 'center' },
      7: { cellWidth: 32, halign: 'center', fontStyle: 'bold' },
      8: { cellWidth: 16, halign: 'center' }
    },
    margin: { left: 14, right: 14 }
  });

  p2Y = (doc as any).lastAutoTable.finalY + 3.5;

  // 2. Gráficos de Terceiros: Volume por Cliente no Ano e Volume por Serviço no Ano
  const chartTercWidth = 132;

  // Gráfico 1: Top Clientes Terceiros no Ano
  const topClientesItems = matrizData.slice(0, 6).map(c => ({
    label: c.cliente,
    value: c.total,
    color: [124, 58, 237] as [number, number, number] // purple
  }));

  drawVectorBarChart(
    doc,
    14,
    p2Y,
    chartTercWidth,
    `VOLUME ACUMULADO POR CLIENTE NO ANO (${anoRef})`,
    topClientesItems.length > 0 ? topClientesItems : [{ label: 'Sem registros', value: 0, color: [124, 58, 237] }]
  );

  // Gráfico 2: Volume de Terceiros por Serviço no Ano
  const servicosItems = [
    { label: 'Recebimento', value: totais.recebimento, color: [16, 185, 129] as [number, number, number] },
    { label: 'Rebenefício', value: totais.rebeneficio, color: [245, 158, 11] as [number, number, number] },
    { label: 'Pilha Simples', value: totais.pilhaSimples, color: [20, 184, 166] as [number, number, number] },
    { label: 'Ensaque', value: totais.ensaque, color: [14, 165, 233] as [number, number, number] },
    { label: 'Embarque', value: totais.embarque, color: [99, 102, 241] as [number, number, number] },
    { label: 'Embalagem / Outros', value: totais.outros, color: [168, 85, 247] as [number, number, number] },
  ];

  drawVectorBarChart(
    doc,
    151,
    p2Y,
    chartTercWidth,
    `VOLUME DE TERCEIROS POR SERVIÇO NO ANO (${anoRef})`,
    servicosItems
  );

  p2Y += 38;

  // 3. Movimentações Específicas de Terceiros no Dia
  if (p2Y < 185) {
    doc.setFillColor(30, 41, 59);
    doc.rect(14, p2Y, 269, 5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.text(`2. MOVIMENTAÇÕES EXCLUSIVAS DE TERCEIROS NO DIA (${dataFormatada})`, 16.5, p2Y + 3.6);
    p2Y += 5.5;

    const tercDiaRows = terceiros.diaEntries.map(e => [
      e.cliente || 'Terceiro Não Especificado',
      e.atividade,
      `${formatNumberBR(e.sacas)} sc`,
      e.guia || '-',
      e.detalhes || '-'
    ]);

    autoTable(doc, {
      head: [['Cliente / Parceiro', 'Atividade Realizada', 'Volume (sc)', 'Guia / Lote', 'Detalhes da Operação']],
      body: tercDiaRows.length > 0 ? tercDiaRows : [['Nenhum terceiro', 'Sem movimentações de terceiros no dia', '0 sc', '-', 'Operação 100% própria']],
      startY: p2Y,
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 6.8, halign: 'center', fontStyle: 'bold', cellPadding: 1.2 },
      bodyStyles: { fontSize: 6.5, cellPadding: 1.1, valign: 'middle' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        0: { cellWidth: 60, fontStyle: 'bold' },
        1: { cellWidth: 50, fontStyle: 'bold' },
        2: { cellWidth: 26, halign: 'center', fontStyle: 'bold' },
        3: { cellWidth: 30, halign: 'center' },
        4: { cellWidth: 103, halign: 'left' }
      },
      margin: { left: 14, right: 14 }
    });
  }

  // ==========================================
  // RODAPÉ E NUMERAÇÃO DE PÁGINAS EM TODAS AS PÁGINAS
  // ==========================================
  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(
      `CAPRI NEXUS • Boletim Diário de Produção Armazém • Página ${i} de ${pageCount}`,
      14,
      doc.internal.pageSize.height - 6
    );
    doc.text(
      `Gerado eletronicamente em ${emissionDate} • Data Ref: ${dataFormatada}`,
      doc.internal.pageSize.width - 14,
      doc.internal.pageSize.height - 6,
      { align: 'right' }
    );
  }

  const fileName = `Boletim_Diario_Producao_Armazem_${date}.pdf`;
  doc.save(fileName);
};

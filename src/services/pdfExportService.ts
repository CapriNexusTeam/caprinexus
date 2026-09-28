import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ProductionEntry } from '../types';
import { timeToHours, hoursToTime, SectorTargetConfig, loadSectorTargets } from './warehouseData';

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
  };
  totalDia: number;
  totalMes: number;
  totalAno: number;
  volumeProprioDia: number;
}

/**
 * Gera e baixa o PDF oficial do Boletim Diário de Produção Operacional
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
  volumeProprioDia
}: ExportBoletimDiarioPDFParams) => {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const now = new Date();
  const emissionDate = now.toLocaleDateString('pt-BR') + ' às ' + now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const dataFormatada = formatDateBR(date);

  // ==========================================
  // PÁGINA 1: CABEÇALHO, ATIVIDADES DO DIA, PÓDIOS E REBENEFÍCIO
  // ==========================================

  // Banner Superior
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, 297, 24, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('BOLETIM DIÁRIO DE PRODUÇÃO OPERACIONAL', 14, 9);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184); // slate-400
  doc.text(`CAPRICORNIO COFFEES • SISTEMA TALOS • DATA DE REFERÊNCIA: ${dataFormatada} • EMISSÃO: ${emissionDate}`, 14, 16);

  // Badges Consolidados (Topo Direito)
  doc.setFillColor(30, 41, 59); // slate-800
  doc.roundedRect(165, 3.5, 118, 17, 2, 2, 'F');

  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text('MOVIMENTAÇÃO DIA', 170, 8.5);
  doc.text('PRODUÇÃO PRÓPRIA', 205, 8.5);
  doc.text('TERCEIROS (DIA)', 240, 8.5);
  doc.text('TOTAL NO MÊS', 265, 8.5);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(52, 211, 153); // emerald-400
  doc.text(`${formatNumberBR(totalDia)} sc`, 170, 15.5);

  doc.setTextColor(56, 189, 248); // sky-400
  doc.text(`${formatNumberBR(volumeProprioDia)} sc`, 205, 15.5);

  doc.setTextColor(192, 132, 252); // purple-400
  doc.text(`${formatNumberBR(terceiros.volumeDia)} sc`, 240, 15.5);

  doc.setTextColor(251, 191, 36); // amber-400
  doc.text(`${formatNumberBR(totalMes)} sc`, 265, 15.5);

  // TÍTULO DA SEÇÃO 1: ATIVIDADES DO DIA
  doc.setFillColor(30, 41, 59);
  doc.rect(14, 27, 269, 5.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text(`1. MOVIMENTAÇÕES E ATIVIDADES OPERACIONAIS DO DIA (${dataFormatada})`, 17, 30.8);

  // Tabela das 8 Atividades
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
    startY: 34,
    theme: 'grid',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontSize: 7,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 1.8
    },
    bodyStyles: {
      fontSize: 6.8,
      cellPadding: 1.5,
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

  const finalYPage1 = (doc as any).lastAutoTable.finalY + 5;

  // TÍTULO DA SEÇÃO 2: PÓDIOS DO DIA E DA SEMANA + REBENEFÍCIO
  doc.setFillColor(30, 41, 59);
  doc.rect(14, finalYPage1, 269, 5.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text(`2. PÓDIOS DE PRODUTIVIDADE E REBENEFÍCIO (PRODUÇÃO vs REPASSE)`, 17, finalYPage1 + 3.8);

  // Sub-tabela 1: Pódio do Dia (Top 5)
  const topDiaRows = podiumDia.slice(0, 5).map((p, idx) => [
    `${idx + 1}º`,
    p.name,
    `${formatNumberBR(p.volume)} sc`
  ]);

  autoTable(doc, {
    head: [['Pos.', 'Atividade no Dia', 'Volume']],
    body: topDiaRows.length > 0 ? topDiaRows : [['-', 'Sem movimentação no dia', '0 sc']],
    startY: finalYPage1 + 7,
    theme: 'grid',
    headStyles: { fillColor: [16, 185, 129], textColor: [255, 255, 255], fontSize: 6.8, halign: 'center', fontStyle: 'bold' },
    bodyStyles: { fontSize: 6.5, cellPadding: 1.3 },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 46, fontStyle: 'bold' },
      2: { cellWidth: 26, halign: 'center', fontStyle: 'bold' }
    },
    tableWidth: 84,
    margin: { left: 14 }
  });

  // Sub-tabela 2: Pódio da Semana (Domingo a Sábado)
  const topSemanaRows = podiumSemana.slice(0, 5).map((p, idx) => [
    `${idx + 1}º`,
    p.name,
    `${formatNumberBR(p.volume)} sc`
  ]);

  autoTable(doc, {
    head: [[`Pos.`, `Semana: ${semanaPeriodoStr}`, 'Volume']],
    body: topSemanaRows.length > 0 ? topSemanaRows : [['-', 'Sem movimentação na semana', '0 sc']],
    startY: finalYPage1 + 7,
    theme: 'grid',
    headStyles: { fillColor: [14, 165, 233], textColor: [255, 255, 255], fontSize: 6.8, halign: 'center', fontStyle: 'bold' },
    bodyStyles: { fontSize: 6.5, cellPadding: 1.3 },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 54, fontStyle: 'bold' },
      2: { cellWidth: 26, halign: 'center', fontStyle: 'bold' }
    },
    tableWidth: 92,
    margin: { left: 102 }
  });

  // Sub-tabela 3: Rebenefício (Produção vs Repasse)
  const rebenRows = [
    ['Produção Efetiva', `${formatNumberBR(rebeneficio.producao)} sc`, rebeneficio.metaDiaria > 0 ? `Meta: ${formatNumberBR(rebeneficio.metaDiaria)} sc` : 'Sob Demanda'],
    ['Repasse (Retrabalho)', `${formatNumberBR(rebeneficio.repasse)} sc`, `Taxa: ${rebeneficio.taxaRetrabalho}%`],
    ['Total Rebeneficiado', `${formatNumberBR(rebeneficio.producao + rebeneficio.repasse)} sc`, '100%']
  ];

  autoTable(doc, {
    head: [['Rebenefício', 'Volume', 'Indicador']],
    body: rebenRows,
    startY: finalYPage1 + 7,
    theme: 'grid',
    headStyles: { fillColor: [245, 158, 11], textColor: [255, 255, 255], fontSize: 6.8, halign: 'center', fontStyle: 'bold' },
    bodyStyles: { fontSize: 6.5, cellPadding: 1.3 },
    columnStyles: {
      0: { cellWidth: 38, fontStyle: 'bold' },
      1: { cellWidth: 26, halign: 'center', fontStyle: 'bold' },
      2: { cellWidth: 25, halign: 'center' }
    },
    tableWidth: 89,
    margin: { left: 198 }
  });

  // ==========================================
  // PÁGINA 2: SEÇÃO DE TERCEIROS E PARCEIROS
  // ==========================================
  doc.addPage();

  // Banner Topo Página 2
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 297, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('BOLETIM DIÁRIO - TERCEIROS E PARCEIROS', 14, 9);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.text(`DISCRIMINAÇÃO DE PRESTAÇÃO DE SERVIÇOS • REFERÊNCIA: ${dataFormatada} • ANO: ${date.slice(0, 4)}`, 14, 16);

  // Badges Terceiros Topo
  doc.setFillColor(30, 41, 59);
  doc.roundedRect(165, 3.5, 118, 17, 2, 2, 'F');

  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text('TERCEIROS NO DIA', 170, 8.5);
  doc.text('TERCEIROS NO MÊS', 205, 8.5);
  doc.text('ACUMULADO NO ANO', 242, 8.5);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(192, 132, 252); // purple-400
  doc.text(`${formatNumberBR(terceiros.volumeDia)} sc`, 170, 15.5);

  doc.setTextColor(56, 189, 248); // sky-400
  doc.text(`${formatNumberBR(terceiros.volumeMes)} sc`, 205, 15.5);

  doc.setTextColor(52, 211, 153); // emerald-400
  doc.text(`${formatNumberBR(terceiros.volumeAno)} sc`, 242, 15.5);

  // TÍTULO DA SEÇÃO 3: MOVIMENTAÇÃO DO DIA DE TERCEIROS
  doc.setFillColor(30, 41, 59);
  doc.rect(14, 27, 269, 5.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text(`3. MOVIMENTAÇÕES EXCLUSIVAS DE TERCEIROS NO DIA (${dataFormatada})`, 17, 30.8);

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
    startY: 34,
    theme: 'grid',
    headStyles: { fillColor: [124, 58, 237], textColor: [255, 255, 255], fontSize: 7, halign: 'center', fontStyle: 'bold' },
    bodyStyles: { fontSize: 6.8, cellPadding: 1.5, valign: 'middle' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 55, fontStyle: 'bold' },
      1: { cellWidth: 50, fontStyle: 'bold' },
      2: { cellWidth: 26, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 30, halign: 'center' },
      4: { cellWidth: 108, halign: 'left' }
    },
    margin: { left: 14, right: 14 }
  });

  const finalYTercDia = (doc as any).lastAutoTable.finalY + 6;

  // TÍTULO DA SEÇÃO 4: ACUMULADO DO ANO POR CLIENTE
  doc.setFillColor(30, 41, 59);
  doc.rect(14, finalYTercDia, 269, 5.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text(`4. ACUMULADO ANUAL DE TERCEIROS SEPARADO POR CLIENTE (${date.slice(0, 4)})`, 17, finalYTercDia + 3.8);

  const tercAnoRows = terceiros.acumuladoAnoClientes.map((c, idx) => [
    `${idx + 1}º`,
    c.cliente,
    `${formatNumberBR(c.sacas)} sc`,
    `${c.participacao}% do volume de terceiros`,
    c.sacas >= 10000 ? 'Parceiro Estratégico' : c.sacas >= 3000 ? 'Ativo Regular' : 'Operação Pontual'
  ]);

  autoTable(doc, {
    head: [['Pos.', 'Cliente Terceiro / Cooperativa / Parceiro', 'Total Acumulado no Ano', 'Participação (%)', 'Classificação']],
    body: tercAnoRows.length > 0 ? tercAnoRows : [['-', 'Nenhum registro de terceiro no ano', '0 sc', '0%', '-']],
    startY: finalYTercDia + 7,
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 7, halign: 'center', fontStyle: 'bold' },
    bodyStyles: { fontSize: 6.8, cellPadding: 1.5, valign: 'middle' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 14, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 95, fontStyle: 'bold' },
      2: { cellWidth: 45, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 50, halign: 'center' },
      4: { cellWidth: 65, halign: 'center' }
    },
    margin: { left: 14, right: 14 }
  });

  // ==========================================
  // RODAPÉ E NUMERAÇÃO DE PÁGINAS
  // ==========================================
  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(
      `TALOS CMMS • Capricornio Coffees • Boletim Diário de Produção • Página ${i} de ${pageCount}`,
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

  const fileName = `Boletim_Diario_Producao_${date}.pdf`;
  doc.save(fileName);
};

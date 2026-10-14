import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ProductionEntry } from '../types';
import { timeToHours, hoursToTime, SectorTargetConfig, loadSectorTargets, loadRebeneficioTarget, getMonthlyRebeneficioFromEntries } from './warehouseData';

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

  // Tabela Executiva dos 8 Setores
  const sectorTableRows: SectorTableRowItem[] = activityConfigs.map(cfg => {
    const matched = dayEntries.filter(e => {
      const actUpper = (e.atividade || '').toUpperCase();
      return cfg.match.some(m => actUpper.includes(m.toUpperCase()));
    });

    const hasEntry = matched.length > 0;
    const producaoTotal = matched.reduce((acc, curr) => acc + getCleanSacas(curr), 0);
    const horasProdDec = matched.reduce((acc, curr) => acc + timeToHours(curr.horasProducao || '00:00'), 0);
    const horasSemProdDec = matched.reduce((acc, curr) => acc + timeToHours(curr.horasSemProducao || '00:00'), 0);
    const colaboradores = matched.reduce((acc, curr) => acc + (curr.numColab || 0), 0);
    const totalJornada = horasProdDec + horasSemProdDec;

    const ritmoMedioStr = (hasEntry && horasProdDec > 0) ? `${Math.round(producaoTotal / horasProdDec)} sc/h` : ' — ';
    const horasProdStr = hasEntry ? hoursToTime(horasProdDec) : ' — ';
    const horasSemProdStr = hasEntry ? hoursToTime(horasSemProdDec) : ' — ';
    const colaboradoresStr = (hasEntry && colaboradores > 0) ? String(colaboradores) : ' — ';

    const isRebeneficioProd = cfg.title === 'REBENEFÍCIO (PRODUÇÃO)';
    const metricaTipo: 'Eficiência' | 'Utilização' = isRebeneficioProd ? 'Eficiência' : 'Utilização';
    let metricaValorStr = ' — · sem base';

    if (isRebeneficioProd) {
      if (rebenTarget.metaDiaria > 0 && (producaoTotal > 0 || hasEntry)) {
        const ef = Math.round((producaoTotal / rebenTarget.metaDiaria) * 100);
        metricaValorStr = `${ef}%`;
      } else if (hasEntry && producaoTotal === 0 && totalJornada === 0) {
        metricaValorStr = ' — · sem base';
      } else if (hasEntry && producaoTotal === 0) {
        metricaValorStr = '0%';
      } else {
        metricaValorStr = ' — · sem base';
      }
    } else {
      if (totalJornada > 0) {
        const util = Math.min(100, Math.round((horasProdDec / totalJornada) * 100));
        metricaValorStr = `${util}%`;
      } else {
        metricaValorStr = ' — · sem base';
      }
    }

    let situacaoOperacional = 'Sem Apontamento';
    if (!hasEntry) {
      situacaoOperacional = 'Sem Apontamento no dia';
    } else if (producaoTotal === 0 && totalJornada === 0) {
      situacaoOperacional = 'Sem Movimentação Registrada';
    } else if (producaoTotal === 0 && totalJornada > 0) {
      const stoppageReason = matched.find(m => m.motivoParada && m.motivoParada.trim() && m.motivoParada.trim() !== '-')?.motivoParada;
      situacaoOperacional = stoppageReason 
        ? `Jornada cumprida sem geração de sacas (Parada: ${stoppageReason})` 
        : 'Jornada cumprida sem geração de sacas';
    } else {
      if (isRebeneficioProd) {
        if (rebenTarget.metaDiaria > 0 && producaoTotal >= rebenTarget.metaDiaria) {
          situacaoOperacional = `Meta Atingida (${formatNumberBR(producaoTotal)}/${formatNumberBR(rebenTarget.metaDiaria)} sc)`;
        } else if (rebenTarget.metaDiaria > 0) {
          situacaoOperacional = `Abaixo da Meta (${formatNumberBR(producaoTotal)}/${formatNumberBR(rebenTarget.metaDiaria)} sc)`;
        } else {
          situacaoOperacional = `Produzido: ${formatNumberBR(producaoTotal)} sc`;
        }
      } else if (cfg.title.includes('REPASSE')) {
        situacaoOperacional = `Retrabalho: ${formatNumberBR(producaoTotal)} sc`;
      } else {
        situacaoOperacional = `Concluído: ${formatNumberBR(producaoTotal)} sc`;
      }
    }

    return {
      setorNome: cfg.title,
      categoria: cfg.category,
      volume: producaoTotal,
      ritmoMedioStr,
      horasProdStr,
      horasSemProdStr,
      colaboradoresStr,
      metricaTipo,
      metricaValorStr,
      situacaoOperacional,
      hasEntry,
      isZeroConfirmed: hasEntry && producaoTotal === 0,
    };
  });

  // Ocorrências / Paradas do Dia
  const stoppages: StoppageReportItem[] = dayEntries
    .filter(e => {
      const semProd = timeToHours(e.horasSemProducao || '00:00');
      const hasMotivo = Boolean(e.motivoParada && e.motivoParada.trim().length > 0 && e.motivoParada.trim() !== '-');
      return semProd > 0 || hasMotivo;
    })
    .map(e => ({
      setor: e.atividade || 'Geral',
      atividade: e.atividade || '-',
      motivo: e.motivoParada && e.motivoParada.trim() ? e.motivoParada.trim() : 'Parada Operacional',
      tempoParado: e.horasSemProducao || '00:00',
      detalhes: e.detalhes || (e.clienteTerceiro ? `Cliente: ${e.clienteTerceiro}` : 'Sem observações adicionais'),
    }));

  // Resumo Gerencial Executivo com 5 KPIs
  const totalHorasProdDecDia = dayEntries.reduce((acc, curr) => acc + timeToHours(curr.horasProducao || '00:00'), 0);
  const totalHorasSemProdDecDia = dayEntries.reduce((acc, curr) => acc + timeToHours(curr.horasSemProducao || '00:00'), 0);
  const totalJornadaDia = totalHorasProdDecDia + totalHorasSemProdDecDia;
  const taxaUtilizacaoGeral = totalJornadaDia > 0 ? Math.min(100, Math.round((totalHorasProdDecDia / totalJornadaDia) * 100)) : null;

  const metaReben = rebenTarget.metaDiaria || 800;
  const rebeneficioPercentual = metaReben > 0 && (prodReben > 0 || dayEntries.some(e => (e.atividade || '').toUpperCase().includes('PRODUÇÃO')))
    ? Math.round((prodReben / metaReben) * 100)
    : null;

  const volumeExpedido = sectorCards
    .filter(c => c.category === 'EXPEDIÇÃO')
    .reduce((acc, c) => acc + c.producaoTotal, 0);

  const totalColabDia = dayEntries.reduce((acc, curr) => acc + (curr.numColab || 0), 0);

  const isRelatorioFechado = dayEntries.length > 0 && dayEntries.some(e => (e as any).status === 'FECHADO' || (e as any).fechado);
  const statusRelatorioLabel = dayEntries.length === 0
    ? 'SEM REGISTROS'
    : (isRelatorioFechado ? 'FECHADO / CONCLUÍDO' : 'PARCIAL (EM ANDAMENTO)');

  const dataRefFormatada = `${dStr}/${mStr}/${yStr}`;

  let textoObjetivoSituacao = '';
  if (dayEntries.length === 0) {
    textoObjetivoSituacao = `Na data de referência (${dataRefFormatada}), não foram localizados apontamentos operacionais no armazém. O relatório reflete a ausência de registros para o período.`;
  } else {
    const descParts: string[] = [];
    if (prodReben > 0) {
      descParts.push(`Rebenefício registrou ${formatNumberBR(prodReben)} sc (${rebeneficioPercentual}% da meta diária de ${formatNumberBR(metaReben)} sc)`);
    } else {
      const hasRebenEntry = dayEntries.some(e => (e.atividade || '').toUpperCase().includes('REBENEFÍCIO'));
      if (hasRebenEntry) {
        descParts.push(`Rebenefício com produção zerada confirmada em apontamento`);
      } else {
        descParts.push(`Sem apontamento de Rebenefício registrado no dia`);
      }
    }

    if (repReben > 0) {
      descParts.push(`retrabalho de ${formatNumberBR(repReben)} sc (${taxaRetrabalho}%)`);
    }

    if (volumeExpedido > 0) {
      descParts.push(`expedição de ${formatNumberBR(volumeExpedido)} sc`);
    }

    const stoppagesCount = stoppages.length;
    if (stoppagesCount > 0) {
      descParts.push(`${stoppagesCount} registro(s) de parada operacional`);
    } else {
      descParts.push(`sem registro de paradas ou interrupções`);
    }

    textoObjetivoSituacao = `Operação em ${dataRefFormatada}: ${descParts.join(', ')}. Movimentação total consolidada no dia: ${formatNumberBR(totalDia)} sc.`;
  }

  const resumoGerencial: ResumoGerencialKpis = {
    totalMovimentadoDia: totalDia,
    rebeneficioProducao: prodReben,
    rebeneficioMeta: metaReben,
    rebeneficioPercentual,
    volumeExpedido,
    totalColaboradores: totalColabDia,
    totalHorasProdFormat: hoursToTime(totalHorasProdDecDia),
    totalHorasSemProdFormat: hoursToTime(totalHorasSemProdDecDia),
    taxaUtilizacaoGeral,
    eficienciaRebeneficio: rebeneficioPercentual,
    textoObjetivoSituacao,
    isRelatorioFechado,
    statusRelatorioLabel,
    corteHorario: '18:00',
  };

  return {
    date: currentDate,
    sectorCards,
    sectorTableRows,
    resumoGerencial,
    stoppages,
    podiumDia,
    podiumSemana,
    semanaPeriodoStr,
    rebeneficio,
    monthlyRebeneficio,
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
 * Helper interno para desenhar os dois gráficos de barras horizontais lado a lado
 * Layout profissional em fundo branco com bordas suaves e tipografia executiva
 */
function drawBoletimBarCharts(
  doc: jsPDF,
  x1: number,
  x2: number,
  y: number,
  w: number,
  h: number,
  totalDia: number,
  dayItems: { label: string; value: number }[],
  weekItems: { label: string; value: number }[],
  repasseSemana: number,
  semanaPeriodoStr?: string
) {
  // ==========================================
  // GRÁFICO 1 (ESQUERDA): VOLUME DE MOVIMENTAÇÃO DO DIA
  // ==========================================
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225); // slate-300
  doc.setLineWidth(0.3);
  doc.roundedRect(x1, y, w, h, 1.2, 1.2, 'FD');

  // Header caixinha esquerda
  doc.setFillColor(248, 250, 252); // slate-50
  doc.roundedRect(x1 + 0.3, y + 0.3, w - 0.6, 5.5, 1, 1, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.line(x1 + 0.3, y + 5.8, x1 + w - 0.3, y + 5.8);

  // Ícone de barras estilizado
  doc.setFillColor(136, 19, 55); // burgundy
  doc.rect(x1 + 3.0, y + 3.8, 1.0, 1.4, 'F');
  doc.rect(x1 + 4.4, y + 2.8, 1.0, 2.4, 'F');
  doc.rect(x1 + 5.8, y + 1.8, 1.0, 3.4, 'F');

  doc.setFontSize(7.0);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(136, 19, 55);
  doc.text('VOLUME POR ATIVIDADE NO DIA (SC)', x1 + 8.5, y + 4.0);

  // Badge Total do Dia
  doc.setFillColor(253, 242, 244); // rose-50
  doc.setDrawColor(254, 205, 211); // rose-200
  doc.setLineWidth(0.2);
  doc.roundedRect(x1 + w - 30, y + 1.2, 27, 3.4, 0.8, 0.8, 'FD');
  doc.setFontSize(5.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(136, 19, 55);
  doc.text(`Total: ${formatNumberBR(totalDia)} sc`, x1 + w - 16.5, y + 3.6, { align: 'center' });

  // Conteúdo do gráfico do dia
  const maxValDia = Math.max(1, ...dayItems.map(i => i.value));
  const barStartXD = x1 + 40;
  const barMaxWD = w - 62;
  const rowStartYD = y + 7.2;
  const rowStepD = (h - 13.5) / 8;

  const hasAnyDia = dayItems.some(i => i.value > 0);

  if (!hasAnyDia) {
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text('Sem movimentações operacionais no dia de referência.', x1 + w / 2, y + h / 2, { align: 'center' });
  } else {
    dayItems.slice(0, 8).forEach((item, index) => {
      const rowY = rowStartYD + index * rowStepD;

      // Label do setor
      doc.setFontSize(5.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(51, 65, 85); // slate-700
      const shortLabel = item.label.length > 22 ? item.label.slice(0, 21) + '…' : item.label;
      doc.text(shortLabel, x1 + 2.5, rowY + 2.4);

      // Track de fundo da barra
      doc.setFillColor(241, 245, 249); // slate-100
      doc.roundedRect(barStartXD, rowY + 0.4, barMaxWD, 2.5, 0.5, 0.5, 'F');

      // Barra preenchida
      const barWidth = item.value > 0 ? Math.max(1.5, (item.value / maxValDia) * barMaxWD) : 0;
      if (barWidth > 0) {
        doc.setFillColor(136, 19, 55); // burgundy
        doc.roundedRect(barStartXD, rowY + 0.4, barWidth, 2.5, 0.5, 0.5, 'F');
      }

      // Valor à direita
      doc.setFontSize(5.6);
      doc.setFont('helvetica', 'bold');
      if (item.value > 0) {
        doc.setTextColor(15, 23, 42);
        doc.text(formatNumberBR(item.value), x1 + w - 2.5, rowY + 2.4, { align: 'right' });
      } else {
        doc.setTextColor(148, 163, 184);
        doc.text('0', x1 + w - 2.5, rowY + 2.4, { align: 'right' });
      }
    });

    // Linha de base e ticks do gráfico esquerdo
    const axisYD = y + h - 4.5;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.2);
    doc.line(barStartXD, axisYD, barStartXD + barMaxWD, axisYD);
    doc.setFontSize(4.6);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text('0', barStartXD, axisYD + 2.5);
    doc.text(formatNumberBR(Math.round(maxValDia / 2)), barStartXD + barMaxWD / 2, axisYD + 2.5, { align: 'center' });
    doc.text(formatNumberBR(maxValDia), barStartXD + barMaxWD, axisYD + 2.5, { align: 'right' });
  }

  // ==========================================
  // GRÁFICO 2 (DIREITA): PÓDIO DA SEMANA: VOLUME POR SETOR (SC)
  // ==========================================
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(x2, y, w, h, 1.2, 1.2, 'FD');

  // Header caixinha direita
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(x2 + 0.3, y + 0.3, w - 0.6, 5.5, 1, 1, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.line(x2 + 0.3, y + 5.8, x2 + w - 0.3, y + 5.8);

  // Ícone de Troféu
  doc.setFillColor(217, 119, 6); // amber-600
  doc.rect(x2 + 3.0, y + 1.8, 3.2, 2.2, 'F');
  doc.rect(x2 + 4.1, y + 4.0, 1.0, 1.0, 'F');

  doc.setFontSize(7.0);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(136, 19, 55);
  doc.text('PÓDIO DA SEMANA: VOLUME POR ATIVIDADE (SC)', x2 + 8.5, y + 4.0);

  // Badge da semana à direita
  let badgeX = x2 + w - 2.5;
  if (semanaPeriodoStr) {
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.2);
    const semWidth = doc.getTextWidth(semanaPeriodoStr) + 4.0;
    doc.roundedRect(badgeX - semWidth, y + 1.2, semWidth, 3.4, 0.8, 0.8, 'FD');
    doc.setFontSize(5.0);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(semanaPeriodoStr, badgeX - semWidth / 2, y + 3.6, { align: 'center' });
    badgeX -= (semWidth + 2);
  }

  // Barras da semana
  const maxValSem = Math.max(1, ...weekItems.map(i => i.value));
  const barStartXW = x2 + 40;
  const barMaxWW = w - 62;
  const rowStartYW = y + 7.2;
  const rowStepW = (h - 13.5) / 8;

  const podiumColors: [number, number, number][] = [
    [136, 19, 55],   // Burgundy
    [37, 99, 235],   // Blue
    [16, 185, 129],  // Emerald
    [217, 119, 6],   // Amber
    [124, 58, 237],  // Purple
    [8, 145, 178],   // Cyan
    [79, 70, 229],   // Indigo
    [100, 116, 139], // Slate
  ];

  const hasAnySem = weekItems.some(i => i.value > 0);

  if (!hasAnySem) {
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text('Sem movimentações operacionais no período semanal selecionado.', x2 + w / 2, y + h / 2, { align: 'center' });
  } else {
    weekItems.slice(0, 8).forEach((item, index) => {
      const rowY = rowStartYW + index * rowStepW;

      // Label do setor
      doc.setFontSize(5.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(51, 65, 85);
      const shortLabel = item.label.length > 22 ? item.label.slice(0, 21) + '…' : item.label;
      doc.text(shortLabel, x2 + 2.5, rowY + 2.4);

      // Track de fundo da barra
      doc.setFillColor(241, 245, 249);
      doc.roundedRect(barStartXW, rowY + 0.4, barMaxWW, 2.5, 0.5, 0.5, 'F');

      // Barra preenchida
      const barWidth = item.value > 0 ? Math.max(1.5, (item.value / maxValSem) * barMaxWW) : 0;
      if (barWidth > 0) {
        const col = podiumColors[index % podiumColors.length];
        doc.setFillColor(col[0], col[1], col[2]);
        doc.roundedRect(barStartXW, rowY + 0.4, barWidth, 2.5, 0.5, 0.5, 'F');
      }

      // Valor à direita
      doc.setFontSize(5.6);
      doc.setFont('helvetica', 'bold');
      if (item.value > 0) {
        doc.setTextColor(15, 23, 42);
        doc.text(formatNumberBR(item.value), x2 + w - 2.5, rowY + 2.4, { align: 'right' });
      } else {
        doc.setTextColor(148, 163, 184);
        doc.text('0', x2 + w - 2.5, rowY + 2.4, { align: 'right' });
      }
    });

    // Linha de base e ticks do gráfico direito
    const axisYW = y + h - 4.5;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.2);
    doc.line(barStartXW, axisYW, barStartXW + barMaxWW, axisYW);
    doc.setFontSize(4.6);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text('0', barStartXW, axisYW + 2.5);
    doc.text(formatNumberBR(Math.round(maxValSem / 2)), barStartXW + barMaxWW / 2, axisYW + 2.5, { align: 'center' });
    doc.text(formatNumberBR(maxValSem), barStartXW + barMaxWW, axisYW + 2.5, { align: 'right' });
  }
}

/**
 * Helper interno para desenhar o gráfico mensal de Rebenefício (Produção vs Repasse vs Meta Diária)
 * Layout executivo com fundo branco, grid sutil e isolamento estrito de dias futuros sem movimentação
 */
function drawBoletimLineChart(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  monthlyData: { dia: string; diaNum?: number; producao: number; repasse: number; meta: number; isFuture?: boolean; hasEntry?: boolean; isCutDate?: boolean }[],
  metaDiaria: number
) {
  // Container
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(x, y, w, h, 1.2, 1.2, 'FD');

  // Header caixinha
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(x + 0.3, y + 0.3, w - 0.6, 6.0, 1, 1, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.line(x + 0.3, y + 6.3, x + w - 0.3, y + 6.3);

  // Ícone de Gráfico
  doc.setFillColor(136, 19, 55);
  doc.rect(x + 3.0, y + 2.2, 2.0, 3.2, 'F');
  doc.setFillColor(234, 88, 12);
  doc.rect(x + 5.5, y + 3.2, 2.0, 2.2, 'F');

  doc.setFontSize(7.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(136, 19, 55);
  doc.text('REBENEFÍCIO: EVOLUÇÃO DIÁRIA NO MÊS (PRODUÇÃO VS REPASSE VS META DIÁRIA)', x + 9.5, y + 4.3);

  // Legenda no canto direito superior
  let legendX = x + w - 3.0;

  // Meta (800 sc)
  doc.setFontSize(5.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(16, 185, 129); // emerald-600
  const metaLabel = `Meta Diária (${formatNumberBR(metaDiaria)} sc)`;
  doc.text(metaLabel, legendX, y + 4.2, { align: 'right' });
  const metaLabelWidth = doc.getTextWidth(metaLabel);
  legendX -= (metaLabelWidth + 2.0);
  doc.setDrawColor(16, 185, 129);
  doc.setLineWidth(0.5);
  doc.line(legendX - 4.0, y + 3.5, legendX, y + 3.5);
  legendX -= 6.5;

  // Repasse / Retrabalho
  doc.setTextColor(234, 88, 12); // orange-600
  const repLabel = 'Repasse / Retrabalho';
  doc.text(repLabel, legendX, y + 4.2, { align: 'right' });
  const repLabelWidth = doc.getTextWidth(repLabel);
  legendX -= (repLabelWidth + 2.0);
  doc.setFillColor(234, 88, 12);
  doc.rect(legendX - 3.0, y + 2.4, 2.4, 2.4, 'F');
  legendX -= 5.5;

  // Produção Líquida
  doc.setTextColor(136, 19, 55); // burgundy
  const prodLabel = 'Produção Líquida';
  doc.text(prodLabel, legendX, y + 4.2, { align: 'right' });
  const prodLabelWidth = doc.getTextWidth(prodLabel);
  legendX -= (prodLabelWidth + 2.0);
  doc.setFillColor(136, 19, 55);
  doc.rect(legendX - 3.0, y + 2.4, 2.4, 2.4, 'F');

  // Área de plotagem
  const plotLeft = x + 15.0;
  const plotTop = y + 8.5;
  const plotRight = x + w - 5.0;
  const plotBottom = y + h - 6.5;
  const plotWidth = plotRight - plotLeft;
  const plotHeight = plotBottom - plotTop;

  const validEntries = monthlyData.filter(d => !d.isFuture);
  const highestData = Math.max(metaDiaria, ...validEntries.map(d => Math.max(d.producao, d.repasse)), 1000);
  const yMax = Math.ceil(highestData / 200) * 200;
  const yTicks = [0, yMax * 0.25, yMax * 0.5, yMax * 0.75, yMax];

  // Grid Horizontal e Y Labels
  yTicks.forEach(tickVal => {
    const tickY = plotBottom - (tickVal / yMax) * plotHeight;
    doc.setDrawColor(241, 245, 249); // slate-100
    doc.setLineWidth(0.2);
    doc.line(plotLeft, tickY, plotRight, tickY);

    doc.setFontSize(4.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(formatNumberBR(tickVal), plotLeft - 2.0, tickY + 1.4, { align: 'right' });
  });

  // Linha tracejada da Meta Diária (800 sc)
  const metaY = plotBottom - (metaDiaria / yMax) * plotHeight;
  doc.setDrawColor(16, 185, 129); // emerald-500
  doc.setLineWidth(0.4);
  const dashLength = 2.5;
  const gapLength = 1.8;
  let curDashX = plotLeft;
  while (curDashX < plotRight) {
    const endX = Math.min(curDashX + dashLength, plotRight);
    doc.line(curDashX, metaY, endX, metaY);
    curDashX += dashLength + gapLength;
  }
  // Etiqueta Meta
  doc.setFillColor(236, 253, 245); // emerald-50
  doc.setDrawColor(167, 243, 208); // emerald-200
  doc.setLineWidth(0.2);
  doc.roundedRect(x + w / 2 - 12, metaY - 2.0, 24, 3.6, 0.6, 0.6, 'FD');
  doc.setFontSize(5.0);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(6, 95, 70); // emerald-800
  doc.text(`Meta: ${formatNumberBR(metaDiaria)} sc`, x + w / 2, metaY + 0.5, { align: 'center' });

  // Dias do mês ao longo do eixo X
  const numDays = Math.max(monthlyData.length, 1);
  const dayStepX = plotWidth / numDays;
  const barW = Math.min(2.8, dayStepX * 0.42);

  monthlyData.forEach((item, idx) => {
    const centerX = plotLeft + (idx + 0.5) * dayStepX;

    // Se for o dia de referência/corte, isola visualmente com coluna e indicador
    if (item.isCutDate) {
      doc.setFillColor(254, 242, 242); // rose-50
      doc.roundedRect(centerX - dayStepX * 0.46, plotTop, dayStepX * 0.92, plotHeight, 0.4, 0.4, 'F');
      doc.setDrawColor(254, 205, 211); // rose-200
      doc.setLineWidth(0.2);
      doc.line(centerX - dayStepX * 0.46, plotTop, centerX - dayStepX * 0.46, plotBottom);
      doc.line(centerX + dayStepX * 0.46, plotTop, centerX + dayStepX * 0.46, plotBottom);

      doc.setFontSize(3.8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(136, 19, 55);
      doc.text('CORTE', centerX, plotTop - 1.0, { align: 'center' });
    }

    // Tick e label no eixo X
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.2);
    doc.line(centerX, plotBottom, centerX, plotBottom + 1.2);

    const dayLabel = String(item.diaNum || (idx + 1)).padStart(2, '0');

    if (item.isCutDate) {
      doc.setFillColor(136, 19, 55); // burgundy
      doc.roundedRect(centerX - 3.2, plotBottom + 1.0, 6.4, 3.5, 0.6, 0.6, 'F');
      doc.setFontSize(4.6);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(255, 255, 255);
      doc.text(dayLabel, centerX, plotBottom + 3.5, { align: 'center' });
    } else {
      doc.setFontSize(4.6);
      doc.setFont('helvetica', item.isFuture ? 'normal' : 'bold');
      doc.setTextColor(item.isFuture ? 148 : 51, item.isFuture ? 163 : 65, item.isFuture ? 184 : 85);
      doc.text(dayLabel, centerX, plotBottom + 3.8, { align: 'center' });
    }

    // CRÍTICO: Se o dia for futuro em relação ao corte do relatório, NÃO plota barras
    if (item.isFuture) {
      return;
    }

    // Desenho de barras agrupadas: Produção (Vinho) e Repasse (Laranja)
    const prodHeight = (Math.min(item.producao, yMax) / yMax) * plotHeight;
    const repHeight = (Math.min(item.repasse, yMax) / yMax) * plotHeight;

    if (item.producao > 0) {
      const prodX = item.repasse > 0 ? centerX - barW - 0.2 : centerX - barW / 2;
      doc.setFillColor(136, 19, 55); // burgundy
      doc.roundedRect(prodX, plotBottom - prodHeight, barW, prodHeight, 0.4, 0.4, 'F');

      // Se atingiu a meta, detalhe no topo
      if (item.producao >= metaDiaria) {
        doc.setFillColor(16, 185, 129);
        doc.rect(prodX, plotBottom - prodHeight, barW, 0.6, 'F');
      }
    }

    if (item.repasse > 0) {
      const repX = item.producao > 0 ? centerX + 0.2 : centerX - barW / 2;
      doc.setFillColor(234, 88, 12); // orange-600
      doc.roundedRect(repX, plotBottom - repHeight, barW, repHeight, 0.4, 0.4, 'F');
    }
  });

  // Linha de base do eixo X
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.line(plotLeft, plotBottom, plotRight, plotBottom);
}



/**
 * Gera e baixa o PDF oficial do Relatório Diário — Armazém
 * Diagramação executiva em A4 Paisagem (2 Páginas), tipografia refinada e dados auditáveis
 */
export const exportBoletimDiarioPDF = ({
  date,
  sectorCards,
  sectorTableRows,
  resumoGerencial,
  stoppages,
  podiumDia,
  podiumSemana,
  semanaPeriodoStr,
  rebeneficio,
  monthlyRebeneficio,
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
  const marginLeft = 7.0;
  const contentWidth = 283.0;

  const capDia = volumeResumoGeral?.capricornio?.dia ?? volumeProprioDia ?? (totalDia - (terceiros?.volumeDia || 0));
  const capMes = volumeResumoGeral?.capricornio?.mes ?? (totalMes - (terceiros?.volumeMes || 0));
  const capAno = volumeResumoGeral?.capricornio?.ano ?? (totalAno - (terceiros?.volumeAno || 0));

  const tercDia = volumeResumoGeral?.terceiros?.dia ?? terceiros?.volumeDia ?? 0;
  const tercMes = volumeResumoGeral?.terceiros?.mes ?? terceiros?.volumeMes ?? 0;
  const tercAno = volumeResumoGeral?.terceiros?.ano ?? terceiros?.volumeAno ?? 0;

  const metaReben = rebeneficio?.metaDiaria || 800;
  const prodReben = resumoGerencial?.rebeneficioProducao ?? rebeneficio?.producao ?? 0;
  const repReben = rebeneficio?.repasse ?? 0;
  const taxaRetrabalho = rebeneficio?.taxaRetrabalho ?? 0;

  // =========================================================================
  // PÁGINA 1: CABEÇALHO, RESUMO GERENCIAL, TABELA 8 SETORES E GRÁFICOS DO DIA
  // =========================================================================
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, 297, 210, 'F');

  // Top Banner Vinho (H: 14mm)
  const bannerY = 6.0;
  const bannerH = 14.0;
  doc.setFillColor(136, 19, 55); // #881337
  doc.roundedRect(marginLeft, bannerY, contentWidth, bannerH, 1.2, 1.2, 'F');

  // Título e Subtítulo
  doc.setFontSize(13.0);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('RELATÓRIO DIÁRIO — ARMAZÉM', marginLeft + 4.5, bannerY + 6.0);

  doc.setFontSize(7.2);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(255, 228, 230); // rose-100
  doc.text('Painel Diário de Produção, Movimentação e Desempenho Operacional', marginLeft + 4.5, bannerY + 10.8);

  // Status Badge e Corte
  const statusLabel = resumoGerencial?.statusRelatorioLabel || (totalDia > 0 ? 'PARCIAL (EM ANDAMENTO)' : 'SEM APONTAMENTO');
  const isFechado = statusLabel.includes('FECHADO');
  const statusPillW = doc.getTextWidth(statusLabel) + 6.0;
  const statusX = marginLeft + 140.0;

  if (isFechado) {
    doc.setFillColor(5, 150, 105); // emerald-600
  } else if (statusLabel.includes('SEM')) {
    doc.setFillColor(100, 116, 139); // slate-500
  } else {
    doc.setFillColor(217, 119, 6); // amber-600
  }
  doc.roundedRect(statusX, bannerY + 2.5, statusPillW, 4.2, 0.8, 0.8, 'F');
  doc.setFontSize(5.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(statusLabel, statusX + statusPillW / 2, bannerY + 5.4, { align: 'center' });

  doc.setFontSize(5.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(255, 228, 230);
  doc.text(`Corte: ${dataFormatada} às ${resumoGerencial?.corteHorario || '18:00'} | Emissão: ${emissionDate}`, statusX, bannerY + 11.0);

  // Box Data Ref
  const dateCardW = 28.0;
  const dateCardH = 10.6;
  const dateCardX = marginLeft + contentWidth - dateCardW - 2.5;
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(dateCardX, bannerY + 1.7, dateCardW, dateCardH, 0.8, 0.8, 'F');

  doc.setFontSize(4.6);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(136, 19, 55);
  doc.text('DATA REF.', dateCardX + dateCardW / 2, bannerY + 4.8, { align: 'center' });

  doc.setFontSize(9.0);
  doc.setTextColor(15, 23, 42);
  doc.text(dataFormatada, dateCardX + dateCardW / 2, bannerY + 9.6, { align: 'center' });

  // 1. Resumo Gerencial Executivo
  const sec1Y = bannerY + bannerH + 4.0;
  doc.setFontSize(8.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(136, 19, 55);
  doc.text('1. RESUMO GERENCIAL EXECUTIVO', marginLeft, sec1Y);

  // 5 KPI Cards
  const kpiY = sec1Y + 2.2;
  const kpiH = 15.0;
  const kpiSpacing = 2.5;
  const kpiW = (contentWidth - 4 * kpiSpacing) / 5;

  const kpisData = [
    {
      title: 'VOLUME TOTAL DO DIA',
      val: formatNumberBR(totalDia),
      unit: 'sc',
      sub: 'Operação Própria + Terceiros',
      valColor: [15, 23, 42] as [number, number, number],
    },
    {
      title: 'REBENEFÍCIO (PRODUÇÃO)',
      val: formatNumberBR(prodReben),
      unit: 'sc',
      sub: `Meta: ${formatNumberBR(metaReben)} sc (${resumoGerencial?.rebeneficioPercentual !== null && resumoGerencial?.rebeneficioPercentual !== undefined ? resumoGerencial.rebeneficioPercentual + '%' : ' — '})`,
      valColor: [15, 23, 42] as [number, number, number],
    },
    {
      title: 'TAXA DE RETRABALHO',
      val: `${taxaRetrabalho}%`,
      unit: '',
      sub: `Repasse: ${formatNumberBR(repReben)} sc`,
      valColor: (taxaRetrabalho > 10 ? [185, 28, 28] : [15, 23, 42]) as [number, number, number],
    },
    {
      title: 'UTILIZAÇÃO DA JORNADA',
      val: resumoGerencial?.taxaUtilizacaoGeral !== null && resumoGerencial?.taxaUtilizacaoGeral !== undefined ? `${resumoGerencial.taxaUtilizacaoGeral}%` : ' — ',
      unit: '',
      sub: `${resumoGerencial?.totalHorasProdFormat || '00:00'} prod. / ${resumoGerencial?.totalHorasSemProdFormat || '00:00'} parada`,
      valColor: [15, 23, 42] as [number, number, number],
    },
    {
      title: 'ACUMULADO ANUAL',
      val: formatNumberBR(totalAno),
      unit: 'sc',
      sub: `Próprio: ${formatNumberBR(capAno)} | Terc: ${formatNumberBR(tercAno)}`,
      valColor: [15, 23, 42] as [number, number, number],
    },
  ];

  kpisData.forEach((kpi, idx) => {
    const cardX = marginLeft + idx * (kpiW + kpiSpacing);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.roundedRect(cardX, kpiY, kpiW, kpiH, 1.0, 1.0, 'FD');

    // Header do Card
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(cardX + 0.2, kpiY + 0.2, kpiW - 0.4, 4.4, 0.8, 0.8, 'F');
    doc.setFontSize(5.0);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(kpi.title, cardX + 2.5, kpiY + 3.2);

    // Número Grande
    doc.setFontSize(14.0);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(kpi.valColor[0], kpi.valColor[1], kpi.valColor[2]);
    doc.text(kpi.val, cardX + 2.5, kpiY + 9.8);

    if (kpi.unit) {
      const numW = doc.getTextWidth(kpi.val);
      doc.setFontSize(6.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(` ${kpi.unit}`, cardX + 2.5 + numW, kpiY + 9.8);
    }

    // Subtítulo do Card
    doc.setFontSize(4.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.sub, cardX + 2.5, kpiY + 13.5);
  });

  // Box Situacional Textual
  const sitY = kpiY + kpiH + 2.2;
  const sitH = 8.5;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.2);
  doc.roundedRect(marginLeft, sitY, contentWidth, sitH, 0.8, 0.8, 'FD');

  doc.setFontSize(5.4);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(71, 85, 105);
  doc.text('SITUAÇÃO OPERACIONAL CONSOLIDADA NO DIA:', marginLeft + 2.5, sitY + 3.2);

  doc.setFontSize(6.4);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);
  const textoSit = resumoGerencial?.textoObjetivoSituacao || `Operação consolidada na data de referência com movimentação total de ${formatNumberBR(totalDia)} sc.`;
  doc.text(textoSit, marginLeft + 2.5, sitY + 6.6);

  // 2. Desempenho por Setor e Atividade Operacional
  const sec2Y = sitY + sitH + 3.5;
  doc.setFontSize(8.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(136, 19, 55);
  doc.text('2. DESEMPENHO POR SETOR E ATIVIDADE OPERACIONAL', marginLeft, sec2Y);

  const tableRowsData = sectorTableRows && sectorTableRows.length > 0 ? sectorTableRows : sectorCards.map(c => ({
    setorNome: c.title,
    volume: c.producaoTotal,
    ritmoMedioStr: c.qtddSacaHora > 0 ? `${c.qtddSacaHora} sc/h` : ' — ',
    horasProdStr: c.horasComProd,
    horasSemProdStr: c.horasSemProd,
    colaboradoresStr: c.colaboradores > 0 ? String(c.colaboradores) : ' — ',
    metricaTipo: c.title.includes('PRODUÇÃO') ? 'Eficiência' : 'Utilização',
    metricaValorStr: `${c.eficiencia}%`,
    situacaoOperacional: c.statusText,
  }));

  const tableBody = tableRowsData.map(r => [
    r.setorNome,
    formatNumberBR(r.volume),
    r.ritmoMedioStr,
    r.horasProdStr,
    r.horasSemProdStr,
    r.colaboradoresStr,
    `${r.metricaTipo}: ${r.metricaValorStr}`,
    r.situacaoOperacional,
  ]);

  const totalColabDia = resumoGerencial?.totalColaboradores ?? sectorCards.reduce((acc, c) => acc + c.colaboradores, 0);
  const totalHorasProdFormat = resumoGerencial?.totalHorasProdFormat || '00:00';
  const totalHorasSemProdFormat = resumoGerencial?.totalHorasSemProdFormat || '00:00';
  const taxaUtilizacaoGeralStr = resumoGerencial?.taxaUtilizacaoGeral !== null && resumoGerencial?.taxaUtilizacaoGeral !== undefined ? `${resumoGerencial.taxaUtilizacaoGeral}%` : ' — ';

  const tableFoot = [
    [
      'TOTAL CONSOLIDADO',
      `${formatNumberBR(totalDia)} sc`,
      ' — ',
      totalHorasProdFormat,
      totalHorasSemProdFormat,
      totalColabDia > 0 ? String(totalColabDia) : ' — ',
      `Utilização: ${taxaUtilizacaoGeralStr}`,
      'Totalização dos apontamentos operacionais do dia',
    ],
  ];

  autoTable(doc, {
    startY: sec2Y + 2.0,
    margin: { left: marginLeft, right: marginLeft },
    head: [['SETOR / ATIVIDADE', 'VOLUME (SC)', 'PRODUTIVIDADE', 'HORAS PROD.', 'HORAS PARADA', 'COLAB.', 'INDICADOR', 'SITUAÇÃO OPERACIONAL']],
    body: tableBody,
    foot: tableFoot,
    theme: 'grid',
    styles: {
      fontSize: 9.0,
      textColor: [15, 23, 42],
      cellPadding: 1.6,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      font: 'helvetica',
    },
    headStyles: {
      fillColor: [136, 19, 55],
      textColor: [255, 255, 255],
      fontSize: 9.0,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 2.0,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [136, 19, 55],
      fontSize: 9.0,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 2.0,
    },
    columnStyles: {
      0: { cellWidth: 46.0, halign: 'left', fontStyle: 'bold' },
      1: { cellWidth: 24.0, halign: 'right', fontStyle: 'bold' },
      2: { cellWidth: 24.0, halign: 'right' },
      3: { cellWidth: 20.0, halign: 'center' },
      4: { cellWidth: 20.0, halign: 'center' },
      5: { cellWidth: 16.0, halign: 'center' },
      6: { cellWidth: 38.0, halign: 'center', fontStyle: 'bold' },
      7: { cellWidth: 95.0, halign: 'left' },
    },
  });

  // Gráficos de Volume (Dia e Semana)
  const chartsY = Math.max(136.0, (doc as any).lastAutoTable.finalY + 3.0);
  const chartsH = Math.min(62.0, 198.0 - chartsY);
  const chartW = (contentWidth - 3.0) / 2;

  const dayItems = (sectorCards || []).map(c => ({ label: c.title, value: c.producaoTotal }));
  const weekItems = (podiumSemana || []).map(p => ({ label: p.name, value: p.volume }));

  drawBoletimBarCharts(
    doc,
    marginLeft,
    marginLeft + chartW + 3.0,
    chartsY,
    chartW,
    chartsH,
    totalDia,
    dayItems,
    weekItems,
    repReben,
    semanaPeriodoStr
  );

  // =========================================================================
  // PÁGINA 2: GRÁFICO MENSAL REBENEFÍCIO, TITULARIDADE E OCORRÊNCIAS
  // =========================================================================
  doc.addPage('a4', 'landscape');
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, 297, 210, 'F');

  // Header Banner Página 2 (H: 12mm)
  const bannerP2H = 12.0;
  doc.setFillColor(136, 19, 55);
  doc.roundedRect(marginLeft, bannerY, contentWidth, bannerP2H, 1.2, 1.2, 'F');

  doc.setFontSize(11.0);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('RELATÓRIO DIÁRIO — ARMAZÉM | Painel Mensal e Rastreabilidade Operacional', marginLeft + 4.5, bannerY + 5.5);

  doc.setFontSize(6.8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(255, 228, 230);
  doc.text('Evolução Mensal do Rebenefício, Titularidade de Café e Registro de Ocorrências', marginLeft + 4.5, bannerY + 9.5);

  // Badge Página 2
  const p2BadgeW = 32.0;
  const p2BadgeX = marginLeft + contentWidth - p2BadgeW - 2.5;
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(p2BadgeX, bannerY + 1.8, p2BadgeW, 8.4, 0.8, 0.8, 'F');
  doc.setFontSize(5.0);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(136, 19, 55);
  doc.text('PAINEL CONSOLIDADO', p2BadgeX + p2BadgeW / 2, bannerY + 4.8, { align: 'center' });
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text(dataFormatada, p2BadgeX + p2BadgeW / 2, bannerY + 8.4, { align: 'center' });

  // Gráfico Mensal de Rebenefício (Y: 20.5mm, H: 58mm)
  const lineChartY = bannerY + bannerP2H + 2.5;
  const lineChartH = 58.0;
  drawBoletimLineChart(doc, marginLeft, lineChartY, contentWidth, lineChartH, monthlyRebeneficio || [], metaReben);

  // 3. Consolidação de Titularidade e Prestação de Serviços
  const sec3Y = lineChartY + lineChartH + 4.0;
  doc.setFontSize(8.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(136, 19, 55);
  doc.text('3. CONSOLIDAÇÃO DE TITULARIDADE E PRESTAÇÃO DE SERVIÇOS', marginLeft, sec3Y);

  doc.setFontSize(6.2);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Discriminação dos volumes de café de operação própria (Capricornio) e de prestação a terceiros', marginLeft, sec3Y + 3.2);

  const shareCapStr = totalDia > 0 ? `${((capDia / totalDia) * 100).toFixed(1)}%` : ' — · sem base de cálculo';
  const shareTercStr = totalDia > 0 ? `${((tercDia / totalDia) * 100).toFixed(1)}%` : ' — · sem base de cálculo';
  const shareTotStr = totalDia > 0 ? '100.0%' : ' — · sem base de cálculo';

  const titularidadeBody = [
    [
      'Empresa Capricornio (Operação Própria)',
      `${formatNumberBR(capDia)} sc`,
      shareCapStr,
      `${formatNumberBR(capMes)} sc`,
      `${formatNumberBR(capAno)} sc`,
    ],
    [
      'Terceiros & Parceiros (Prestação de Serviços)',
      `${formatNumberBR(tercDia)} sc`,
      shareTercStr,
      `${formatNumberBR(tercMes)} sc`,
      `${formatNumberBR(tercAno)} sc`,
    ],
  ];

  const titularidadeFoot = [
    [
      'TOTAL GERAL CONSOLIDADO',
      `${formatNumberBR(totalDia)} sc`,
      shareTotStr,
      `${formatNumberBR(totalMes)} sc`,
      `${formatNumberBR(totalAno)} sc`,
    ],
  ];

  autoTable(doc, {
    startY: sec3Y + 4.8,
    margin: { left: marginLeft, right: marginLeft },
    head: [['CATEGORIA / TITULARIDADE', 'VOLUME DIA (SC)', 'SHARE DIA (%)', 'VOLUME MÊS (SC)', 'VOLUME ANO (SC)']],
    body: titularidadeBody,
    foot: titularidadeFoot,
    theme: 'grid',
    styles: {
      fontSize: 9.0,
      textColor: [15, 23, 42],
      cellPadding: 1.8,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      font: 'helvetica',
    },
    headStyles: {
      fillColor: [136, 19, 55],
      textColor: [255, 255, 255],
      fontSize: 9.0,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 2.0,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [136, 19, 55],
      fontSize: 9.0,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 2.0,
    },
    columnStyles: {
      0: { cellWidth: 95.0, halign: 'left', fontStyle: 'bold' },
      1: { cellWidth: 45.0, halign: 'right', fontStyle: 'bold' },
      2: { cellWidth: 45.0, halign: 'center' },
      3: { cellWidth: 48.0, halign: 'right' },
      4: { cellWidth: 50.0, halign: 'right', fontStyle: 'bold' },
    },
  });

  // 4. Registro de Paradas Operacionais e Ocorrências no Dia
  const sec4Y = (doc as any).lastAutoTable.finalY + 4.0;
  doc.setFontSize(8.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(136, 19, 55);
  doc.text('4. REGISTRO DE PARADAS OPERACIONAIS E OCORRÊNCIAS NO DIA', marginLeft, sec4Y);

  if (stoppages && stoppages.length > 0) {
    const stoppagesBody = stoppages.map(s => [
      s.setor,
      s.tempoParado,
      s.motivo,
      s.detalhes,
    ]);

    autoTable(doc, {
      startY: sec4Y + 2.0,
      margin: { left: marginLeft, right: marginLeft },
      head: [['SETOR / ATIVIDADE', 'TEMPO PARADO', 'MOTIVO DA PARADA', 'AÇÕES E DETALHES OPERACIONAIS']],
      body: stoppagesBody,
      theme: 'grid',
      styles: {
        fontSize: 8.5,
        textColor: [15, 23, 42],
        cellPadding: 1.6,
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [71, 85, 105],
        textColor: [255, 255, 255],
        fontSize: 8.5,
        fontStyle: 'bold',
        halign: 'center',
        cellPadding: 1.8,
      },
      columnStyles: {
        0: { cellWidth: 55.0, halign: 'left', fontStyle: 'bold' },
        1: { cellWidth: 30.0, halign: 'center' },
        2: { cellWidth: 65.0, halign: 'left' },
        3: { cellWidth: 133.0, halign: 'left' },
      },
    });
  } else {
    // Card Elegante de Nenhuma Ocorrência
    const noStopY = sec4Y + 2.2;
    const noStopH = 18.0;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.roundedRect(marginLeft, noStopY, contentWidth, noStopH, 1.0, 1.0, 'FD');

    // Badge Verde
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(167, 243, 208);
    doc.setLineWidth(0.2);
    doc.roundedRect(marginLeft + contentWidth / 2 - 40, noStopY + 3.0, 80, 4.4, 0.8, 0.8, 'FD');

    doc.setFontSize(6.2);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(6, 95, 70);
    doc.text('● NENHUMA INTERRUPÇÃO OPERACIONAL REGISTRADA NO DIA', marginLeft + contentWidth / 2, noStopY + 6.0, { align: 'center' });

    doc.setFontSize(7.2);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(
      `A operação do armazém transcorreu normalmente na data de referência (${dataFormatada}), sem apontamento de tempo ocioso ou quebra de máquina nos setores.`,
      marginLeft + contentWidth / 2,
      noStopY + 12.5,
      { align: 'center' }
    );
  }

  // =========================================================================
  // RODAPÉ EXECUTIVO GLOBAL (LOOP EM TODAS AS PÁGINAS)
  // =========================================================================
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(marginLeft, 201.0, marginLeft + contentWidth, 201.0);

    doc.setFontSize(5.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text('CAPRI NEXUS — Armazém Geral | Relatório Diário Oficial', marginLeft, 204.5);
    doc.text(`Data de Referência: ${dataFormatada} | Emissão: ${emissionDate}`, marginLeft + contentWidth / 2, 204.5, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(136, 19, 55);
    doc.text(`Página ${p} de ${totalPages}`, marginLeft + contentWidth, 204.5, { align: 'right' });
  }

  const fileName = 'Relatorio_Diario_Armazem_' + date + '.pdf';
  doc.save(fileName);
};


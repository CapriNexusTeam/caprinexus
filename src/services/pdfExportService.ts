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
  monthlyRebeneficio?: {
    dia: string;
    producao: number;
    repasse: number;
    meta: number;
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

  const monthStr = currentDate.slice(0, 7);
  const monthlyRebenList = getMonthlyRebeneficioFromEntries(entries, monthStr, rebeneficio.metaDiaria);
  const monthlyRebeneficio = monthlyRebenList.map(item => ({
    dia: item.dia.slice(0, 5),
    producao: item.producao,
    repasse: item.repasse,
    meta: item.metaDiaria,
  }));

  return {
    date: currentDate,
    sectorCards,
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
  repasseSemana: number
) {
  // ==========================================
  // GRÁFICO 1 (ESQUERDA): VOLUME DE MOVIMENTAÇÃO DO DIA
  // ==========================================
  doc.setFillColor(15, 23, 42); // slate-900
  doc.setDrawColor(30, 41, 59); // slate-800
  doc.setLineWidth(0.3);
  doc.roundedRect(x1, y, w, h, 1.2, 1.2, 'FD');

  // Header caixinha esquerda
  doc.setFillColor(20, 29, 47);
  doc.roundedRect(x1 + 0.3, y + 0.3, w - 0.6, 5.0, 1, 1, 'F');

  // Ícone de barras estilizado
  doc.setFillColor(56, 189, 248); // sky-400
  doc.rect(x1 + 3.0, y + 3.4, 0.9, 1.4, 'F');
  doc.rect(x1 + 4.3, y + 2.4, 0.9, 2.4, 'F');
  doc.rect(x1 + 5.6, y + 1.6, 0.9, 3.2, 'F');

  doc.setFontSize(6.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('VOLUME DE MOVIMENTAÇÃO DO DIA', x1 + 8.5, y + 3.8);

  // Badge Total do Dia
  doc.setFillColor(12, 74, 110); // sky-900
  doc.roundedRect(x1 + w - 28, y + 1.2, 25, 3.2, 0.8, 0.8, 'F');
  doc.setFontSize(5.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(56, 189, 248);
  doc.text(`Total: ${formatNumberBR(totalDia)} sc`, x1 + w - 15.5, y + 3.5, { align: 'center' });

  // Barras do dia
  const maxValDia = Math.max(1, ...dayItems.map(i => i.value));
  const barStartXD = x1 + 38;
  const barMaxWD = w - 55;
  const rowStartYD = y + 6.2;
  const rowStepD = 3.2;

  dayItems.forEach((item, index) => {
    const rowY = rowStartYD + index * rowStepD;

    // Label do setor
    doc.setFontSize(5.2);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(203, 213, 225); // slate-300
    const shortLabel = item.label.length > 20 ? item.label.slice(0, 19) + '…' : item.label;
    doc.text(shortLabel, x1 + 2.5, rowY + 2.2);

    // Track de fundo da barra
    doc.setFillColor(26, 36, 56);
    doc.roundedRect(barStartXD, rowY + 0.4, barMaxWD, 2.3, 0.5, 0.5, 'F');

    // Barra preenchida
    const barWidth = item.value > 0 ? Math.max(1.5, (item.value / maxValDia) * barMaxWD) : 0;
    if (barWidth > 0) {
      doc.setFillColor(56, 189, 248); // sky-400
      doc.roundedRect(barStartXD, rowY + 0.4, barWidth, 2.3, 0.5, 0.5, 'F');
    }

    // Valor à direita
    doc.setFontSize(5.2);
    doc.setFont('helvetica', 'bold');
    if (item.value > 0) {
      doc.setTextColor(255, 255, 255);
      doc.text(formatNumberBR(item.value), x1 + w - 2.5, rowY + 2.2, { align: 'right' });
    } else {
      doc.setTextColor(71, 85, 105);
      doc.text('0', x1 + w - 2.5, rowY + 2.2, { align: 'right' });
    }
  });

  // Linha de base e ticks do gráfico esquerdo
  const axisYD = rowStartYD + 8 * rowStepD + 0.5;
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.2);
  doc.line(barStartXD, axisYD, barStartXD + barMaxWD, axisYD);
  doc.setFontSize(4.2);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('0', barStartXD, axisYD + 2.0);
  doc.text(formatNumberBR(Math.round(maxValDia / 2)), barStartXD + barMaxWD / 2, axisYD + 2.0, { align: 'center' });
  doc.text(formatNumberBR(maxValDia), barStartXD + barMaxWD, axisYD + 2.0, { align: 'right' });

  // ==========================================
  // GRÁFICO 2 (DIREITA): PÓDIO DA SEMANA: VOLUME POR SETOR (SC)
  // ==========================================
  doc.setFillColor(15, 23, 42); // slate-900
  doc.setDrawColor(30, 41, 59); // slate-800
  doc.setLineWidth(0.3);
  doc.roundedRect(x2, y, w, h, 1.2, 1.2, 'FD');

  // Header caixinha direita
  doc.setFillColor(20, 29, 47);
  doc.roundedRect(x2 + 0.3, y + 0.3, w - 0.6, 5.0, 1, 1, 'F');

  // Ícone de Troféu
  doc.setFillColor(245, 158, 11); // amber-500
  doc.rect(x2 + 3.0, y + 1.8, 3.2, 2.2, 'F');
  doc.rect(x2 + 4.1, y + 4.0, 1.0, 1.0, 'F');

  doc.setFontSize(6.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('PÓDIO DA SEMANA: VOLUME POR SETOR (SC)', x2 + 8.5, y + 3.8);

  // Badges da semana à direita
  let badgeX = x2 + w - 2.5;
  // Ranking Semanal badge
  doc.setFillColor(69, 26, 3); // amber-950
  doc.roundedRect(badgeX - 22, y + 1.2, 22, 3.2, 0.8, 0.8, 'F');
  doc.setFontSize(5.0);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(251, 191, 36);
  doc.text('Ranking Semanal', badgeX - 11, y + 3.5, { align: 'center' });
  badgeX -= 24;

  // Repasse badge
  doc.setFillColor(76, 5, 25); // rose-950
  doc.roundedRect(badgeX - 20, y + 1.2, 20, 3.2, 0.8, 0.8, 'F');
  doc.setTextColor(251, 113, 133);
  doc.text(`Repasse (${formatNumberBR(repasseSemana)})`, badgeX - 10, y + 3.5, { align: 'center' });

  // Barras da semana
  const maxValSem = Math.max(1, ...weekItems.map(i => i.value));
  const barStartXW = x2 + 38;
  const barMaxWW = w - 55;
  const rowStartYW = y + 6.2;
  const rowStepW = 3.2;

  const podiumColors: [number, number, number][] = [
    [16, 185, 129],  // Emerald
    [6, 182, 212],   // Cyan
    [168, 85, 247],  // Purple
    [56, 189, 248],  // Sky
    [59, 130, 246],  // Blue
    [99, 102, 241],  // Indigo
    [139, 92, 246],  // Violet
    [100, 116, 139], // Slate
  ];

  weekItems.slice(0, 8).forEach((item, index) => {
    const rowY = rowStartYW + index * rowStepW;

    // Label do setor
    doc.setFontSize(5.2);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(203, 213, 225);
    const shortLabel = item.label.length > 20 ? item.label.slice(0, 19) + '…' : item.label;
    doc.text(shortLabel, x2 + 2.5, rowY + 2.2);

    // Track de fundo da barra
    doc.setFillColor(26, 36, 56);
    doc.roundedRect(barStartXW, rowY + 0.4, barMaxWW, 2.3, 0.5, 0.5, 'F');

    // Barra preenchida
    const barWidth = item.value > 0 ? Math.max(1.5, (item.value / maxValSem) * barMaxWW) : 0;
    if (barWidth > 0) {
      const col = podiumColors[index % podiumColors.length];
      doc.setFillColor(col[0], col[1], col[2]);
      doc.roundedRect(barStartXW, rowY + 0.4, barWidth, 2.3, 0.5, 0.5, 'F');
    }

    // Valor à direita
    doc.setFontSize(5.2);
    doc.setFont('helvetica', 'bold');
    if (item.value > 0) {
      doc.setTextColor(255, 255, 255);
      doc.text(formatNumberBR(item.value), x2 + w - 2.5, rowY + 2.2, { align: 'right' });
    } else {
      doc.setTextColor(71, 85, 105);
      doc.text('0', x2 + w - 2.5, rowY + 2.2, { align: 'right' });
    }
  });

  // Linha de base e ticks do gráfico direito
  const axisYW = rowStartYW + 8 * rowStepW + 0.5;
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.2);
  doc.line(barStartXW, axisYW, barStartXW + barMaxWW, axisYW);
  doc.setFontSize(4.2);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('0', barStartXW, axisYW + 2.0);
  doc.text(formatNumberBR(Math.round(maxValSem / 2)), barStartXW + barMaxWW / 2, axisYW + 2.0, { align: 'center' });
  doc.text(formatNumberBR(maxValSem), barStartXW + barMaxWW, axisYW + 2.0, { align: 'right' });
}

/**
 * Helper interno para desenhar o gráfico mensal de Rebenefício (Produção vs Repasse vs Meta Diária)
 */
function drawBoletimLineChart(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  monthlyData: { dia: string; producao: number; repasse: number; meta: number }[],
  metaDiaria: number
) {
  // Container
  doc.setFillColor(15, 23, 42); // slate-900
  doc.setDrawColor(30, 41, 59); // slate-800
  doc.setLineWidth(0.3);
  doc.roundedRect(x, y, w, h, 1.2, 1.2, 'FD');

  // Header caixinha
  doc.setFillColor(20, 29, 47);
  doc.roundedRect(x + 0.3, y + 0.3, w - 0.6, 5.2, 1, 1, 'F');

  // Ícone de Linha
  doc.setDrawColor(59, 130, 246);
  doc.setLineWidth(0.6);
  doc.line(x + 3.0, y + 3.8, x + 4.5, y + 2.2);
  doc.line(x + 4.5, y + 2.2, x + 6.0, y + 3.2);
  doc.line(x + 6.0, y + 3.2, x + 7.5, y + 1.8);

  doc.setFontSize(7.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('REBENEFÍCIO: PRODUÇÃO VS REPASSE VS META DIÁRIA', x + 10.0, y + 3.8);

  // Legenda no canto direito superior
  let legendX = x + w - 3.0;

  // Meta (800 sc)
  doc.setFontSize(5.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(52, 211, 153); // emerald-400
  const metaLabel = `Meta (${formatNumberBR(metaDiaria)} sc)`;
  doc.text(metaLabel, legendX, y + 3.8, { align: 'right' });
  const metaLabelWidth = doc.getTextWidth(metaLabel);
  legendX -= (metaLabelWidth + 1.5);
  doc.setDrawColor(16, 185, 129);
  doc.setLineWidth(0.5);
  doc.line(legendX - 3.5, y + 3.2, legendX, y + 3.2);
  legendX -= 6.0;

  // Repasse / Retrabalho
  doc.setTextColor(248, 113, 113); // red-400
  const repLabel = 'Repasse / Retrabalho';
  doc.text(repLabel, legendX, y + 3.8, { align: 'right' });
  const repLabelWidth = doc.getTextWidth(repLabel);
  legendX -= (repLabelWidth + 1.5);
  doc.setFillColor(239, 68, 68);
  doc.circle(legendX - 1.2, y + 3.2, 0.7, 'F');
  legendX -= 4.5;

  // Produção Líquida
  doc.setTextColor(96, 165, 250); // blue-400
  const prodLabel = 'Produção Líquida';
  doc.text(prodLabel, legendX, y + 3.8, { align: 'right' });
  const prodLabelWidth = doc.getTextWidth(prodLabel);
  legendX -= (prodLabelWidth + 1.5);
  doc.setFillColor(37, 99, 235);
  doc.circle(legendX - 1.2, y + 3.2, 0.7, 'F');

  // Área de plotagem
  const plotLeft = x + 12.0;
  const plotTop = y + 7.5;
  const plotRight = x + w - 4.0;
  const plotBottom = y + h - 5.5;
  const plotWidth = plotRight - plotLeft;
  const plotHeight = plotBottom - plotTop;

  const highestData = Math.max(metaDiaria, ...monthlyData.map(d => Math.max(d.producao, d.repasse)), 1000);
  const yMax = Math.ceil(highestData / 200) * 200;
  const yTicks = [0, yMax * 0.25, yMax * 0.5, yMax * 0.75, yMax];

  // Grid Horizontal e Y Labels
  yTicks.forEach(tickVal => {
    const tickY = plotBottom - (tickVal / yMax) * plotHeight;
    doc.setDrawColor(26, 36, 56);
    doc.setLineWidth(0.2);
    doc.line(plotLeft, tickY, plotRight, tickY);

    doc.setFontSize(4.6);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184); // slate-400
    doc.text(formatNumberBR(tickVal), plotLeft - 1.5, tickY + 1.4, { align: 'right' });
  });

  // Linha pontilhada da Meta Diária
  const metaY = plotBottom - (metaDiaria / yMax) * plotHeight;
  doc.setDrawColor(16, 185, 129); // emerald-500
  doc.setLineWidth(0.4);
  const dashLength = 2.0;
  const gapLength = 1.5;
  let curDashX = plotLeft;
  while (curDashX < plotRight) {
    const endX = Math.min(curDashX + dashLength, plotRight);
    doc.line(curDashX, metaY, endX, metaY);
    curDashX += dashLength + gapLength;
  }
  // Etiqueta Meta
  doc.setFillColor(6, 78, 59);
  doc.roundedRect(x + w / 2 - 10, metaY - 2.0, 20, 3.2, 0.6, 0.6, 'F');
  doc.setFontSize(4.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(52, 211, 153);
  doc.text(`Meta: ${formatNumberBR(metaDiaria)}`, x + w / 2, metaY + 0.3, { align: 'center' });

  // Dias do mês ao longo do eixo X
  const numDays = Math.max(monthlyData.length, 1);
  const dayStepX = plotWidth / numDays;

  const prodPoints: { x: number; y: number; val: number }[] = [];
  const repPoints: { x: number; y: number; val: number }[] = [];

  monthlyData.forEach((item, idx) => {
    const ptX = plotLeft + (idx + 0.5) * dayStepX;
    const ptYProd = plotBottom - (Math.min(item.producao, yMax) / yMax) * plotHeight;
    const ptYRep = plotBottom - (Math.min(item.repasse, yMax) / yMax) * plotHeight;

    prodPoints.push({ x: ptX, y: ptYProd, val: item.producao });
    repPoints.push({ x: ptX, y: ptYRep, val: item.repasse });

    // Tick e label no eixo X
    doc.setDrawColor(30, 41, 59);
    doc.setLineWidth(0.2);
    doc.line(ptX, plotBottom, ptX, plotBottom + 1.0);

    doc.setFontSize(4.2);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    const dayOnly = item.dia.includes('/') ? item.dia.split('/')[0] : item.dia;
    doc.text(dayOnly, ptX, plotBottom + 3.2, { align: 'center' });
  });

  // Desenha linha de Repasse / Retrabalho (vermelha)
  if (repPoints.length > 1) {
    doc.setDrawColor(220, 38, 38); // red-600
    doc.setLineWidth(0.4);
    for (let i = 0; i < repPoints.length - 1; i++) {
      doc.line(repPoints[i].x, repPoints[i].y, repPoints[i + 1].x, repPoints[i + 1].y);
    }
  }
  repPoints.forEach(pt => {
    doc.setFillColor(239, 68, 68);
    doc.circle(pt.x, pt.y, 0.45, 'F');
  });

  // Desenha linha de Produção Líquida (azul)
  if (prodPoints.length > 1) {
    doc.setDrawColor(37, 99, 235); // blue-600
    doc.setLineWidth(0.6);
    for (let i = 0; i < prodPoints.length - 1; i++) {
      doc.line(prodPoints[i].x, prodPoints[i].y, prodPoints[i + 1].x, prodPoints[i + 1].y);
    }
  }
  prodPoints.forEach(pt => {
    doc.setFillColor(37, 99, 235);
    doc.circle(pt.x, pt.y, 0.6, 'F');
    if (pt.val >= metaDiaria && pt.val > 0) {
      doc.setDrawColor(52, 211, 153);
      doc.setLineWidth(0.2);
      doc.circle(pt.x, pt.y, 0.9, 'S');
    }
  });
}

/**
 * Helper interno para desenhar as duas caixas de resumo executivo: CAPRICORNIO e TERCEIROS
 */
function drawBoletimSummaryPanels(
  doc: jsPDF,
  x1: number,
  x2: number,
  y: number,
  w: number,
  h: number,
  cap: { dia: number; mes: number; ano: number; shareDia: number },
  terc: { dia: number; mes: number; ano: number; shareDia: number }
) {
  const subCardW = (w - 7.0) / 3;
  const subCardH = h - 9.5;
  const subCardY = y + 7.5;

  // ==========================================
  // PAINEL 1 (ESQUERDA): CAPRICORNIO (OPERAÇÃO PRÓPRIA)
  // ==========================================
  doc.setFillColor(15, 23, 42); // slate-900
  doc.setDrawColor(185, 28, 28); // red-700 borda vermelha destacada
  doc.setLineWidth(0.6);
  doc.roundedRect(x1, y, w, h, 1.2, 1.2, 'FD');

  // Header vinho
  doc.setFillColor(127, 29, 29); // red-900
  doc.roundedRect(x1 + 0.3, y + 0.3, w - 0.6, 6.0, 1, 1, 'F');

  doc.setFontSize(7.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('🏢 CAPRICORNIO (OPERAÇÃO PRÓPRIA)', x1 + 3.0, y + 4.3);

  // Badge Share
  doc.setFillColor(153, 27, 27);
  doc.roundedRect(x1 + w - 28, y + 1.2, 25, 3.6, 0.8, 0.8, 'F');
  doc.setFontSize(5.5);
  doc.setTextColor(254, 202, 202);
  doc.text(`Share Dia: ${cap.shareDia}%`, x1 + w - 15.5, y + 3.7, { align: 'center' });

  // 3 Sub-Cards de Métricas da Capricornio
  // 1. Volumes do Dia
  const c1X = x1 + 2.5;
  doc.setFillColor(9, 14, 26);
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.2);
  doc.roundedRect(c1X, subCardY, subCardW, subCardH, 0.8, 0.8, 'FD');
  doc.setFontSize(5.0);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(148, 163, 184);
  doc.text('VOLUMES DO DIA', c1X + 2.5, subCardY + 4.0);
  doc.setFontSize(10.5);
  doc.setTextColor(52, 211, 153); // emerald-400
  doc.text(`${formatNumberBR(cap.dia)}`, c1X + 2.5, subCardY + 11.0);
  doc.setFontSize(6.0);
  doc.text(' sc', c1X + 2.5 + doc.getTextWidth(formatNumberBR(cap.dia)), subCardY + 11.0);
  doc.setFontSize(4.6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(`${cap.shareDia}% da movimentação do dia`, c1X + 2.5, subCardY + 16.0);

  // 2. Volumes do Mês
  const c2X = c1X + subCardW + 1.0;
  doc.setFillColor(9, 14, 26);
  doc.roundedRect(c2X, subCardY, subCardW, subCardH, 0.8, 0.8, 'FD');
  doc.setFontSize(5.0);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(148, 163, 184);
  doc.text('VOLUMES DO MÊS', c2X + 2.5, subCardY + 4.0);
  doc.setFontSize(10.5);
  doc.setTextColor(56, 189, 248); // sky-400
  doc.text(`${formatNumberBR(cap.mes)}`, c2X + 2.5, subCardY + 11.0);
  doc.setFontSize(6.0);
  doc.text(' sc', c2X + 2.5 + doc.getTextWidth(formatNumberBR(cap.mes)), subCardY + 11.0);
  doc.setFontSize(4.6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Total acumulado no mês', c2X + 2.5, subCardY + 16.0);

  // 3. Acumulado Ano
  const c3X = c2X + subCardW + 1.0;
  doc.setFillColor(9, 14, 26);
  doc.roundedRect(c3X, subCardY, subCardW, subCardH, 0.8, 0.8, 'FD');
  doc.setFontSize(5.0);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(148, 163, 184);
  doc.text('ACUMULADO ANO', c3X + 2.5, subCardY + 4.0);
  doc.setFontSize(10.5);
  doc.setTextColor(251, 191, 36); // amber-400
  doc.text(`${formatNumberBR(cap.ano)}`, c3X + 2.5, subCardY + 11.0);
  doc.setFontSize(6.0);
  doc.text(' sc', c3X + 2.5 + doc.getTextWidth(formatNumberBR(cap.ano)), subCardY + 11.0);
  doc.setFontSize(4.6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Consolidado no ano vigente', c3X + 2.5, subCardY + 16.0);

  // ==========================================
  // PAINEL 2 (DIREITA): TERCEIROS (PRESTAÇÃO DE SERVIÇOS)
  // ==========================================
  doc.setFillColor(15, 23, 42); // slate-900
  doc.setDrawColor(185, 28, 28); // red-700 borda vermelha destacada
  doc.setLineWidth(0.6);
  doc.roundedRect(x2, y, w, h, 1.2, 1.2, 'FD');

  // Header vinho
  doc.setFillColor(127, 29, 29); // red-900
  doc.roundedRect(x2 + 0.3, y + 0.3, w - 0.6, 6.0, 1, 1, 'F');

  doc.setFontSize(7.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('🤝 TERCEIROS (PRESTAÇÃO DE SERVIÇOS)', x2 + 3.0, y + 4.3);

  // Badge Share
  doc.setFillColor(153, 27, 27);
  doc.roundedRect(x2 + w - 28, y + 1.2, 25, 3.6, 0.8, 0.8, 'F');
  doc.setFontSize(5.5);
  doc.setTextColor(254, 202, 202);
  doc.text(`Share Dia: ${terc.shareDia}%`, x2 + w - 15.5, y + 3.7, { align: 'center' });

  // 3 Sub-Cards de Métricas de Terceiros
  // 1. Volumes do Dia
  const t1X = x2 + 2.5;
  doc.setFillColor(9, 14, 26);
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.2);
  doc.roundedRect(t1X, subCardY, subCardW, subCardH, 0.8, 0.8, 'FD');
  doc.setFontSize(5.0);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(148, 163, 184);
  doc.text('VOLUMES DO DIA', t1X + 2.5, subCardY + 4.0);
  doc.setFontSize(10.5);
  doc.setTextColor(192, 132, 252); // purple-400
  doc.text(`${formatNumberBR(terc.dia)}`, t1X + 2.5, subCardY + 11.0);
  doc.setFontSize(6.0);
  doc.text(' sc', t1X + 2.5 + doc.getTextWidth(formatNumberBR(terc.dia)), subCardY + 11.0);
  doc.setFontSize(4.6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(`${terc.shareDia}% da movimentação do dia`, t1X + 2.5, subCardY + 16.0);

  // 2. Volumes do Mês
  const t2X = t1X + subCardW + 1.0;
  doc.setFillColor(9, 14, 26);
  doc.roundedRect(t2X, subCardY, subCardW, subCardH, 0.8, 0.8, 'FD');
  doc.setFontSize(5.0);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(148, 163, 184);
  doc.text('VOLUMES DO MÊS', t2X + 2.5, subCardY + 4.0);
  doc.setFontSize(10.5);
  doc.setTextColor(56, 189, 248); // sky-400
  doc.text(`${formatNumberBR(terc.mes)}`, t2X + 2.5, subCardY + 11.0);
  doc.setFontSize(6.0);
  doc.text(' sc', t2X + 2.5 + doc.getTextWidth(formatNumberBR(terc.mes)), subCardY + 11.0);
  doc.setFontSize(4.6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Total prestação no mês', t2X + 2.5, subCardY + 16.0);

  // 3. Acumulado Ano
  const t3X = t2X + subCardW + 1.0;
  doc.setFillColor(9, 14, 26);
  doc.roundedRect(t3X, subCardY, subCardW, subCardH, 0.8, 0.8, 'FD');
  doc.setFontSize(5.0);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(148, 163, 184);
  doc.text('ACUMULADO ANO', t3X + 2.5, subCardY + 4.0);
  doc.setFontSize(10.5);
  doc.setTextColor(251, 191, 36); // amber-400
  doc.text(`${formatNumberBR(terc.ano)}`, t3X + 2.5, subCardY + 11.0);
  doc.setFontSize(6.0);
  doc.text(' sc', t3X + 2.5 + doc.getTextWidth(formatNumberBR(terc.ano)), subCardY + 11.0);
  doc.setFontSize(4.6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Consolidado terceiros no ano', t3X + 2.5, subCardY + 16.0);
}



/**
 * Gera e baixa o PDF oficial do Boletim Diário de Produção Armazém
 * Refletindo com precisão visual os cards da Dashboard, resumos e gráficos
 */
export const exportBoletimDiarioPDF = ({
  date,
  sectorCards,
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

  // ==========================================
  // FUNDO GERAL ESCURO EXECUTIVO (SLATE-950)
  // ==========================================
  doc.setFillColor(11, 15, 25);
  doc.rect(0, 0, 297, 210, 'F');

  // ==========================================
  // CABEÇALHO OFICIAL: BANNER VINHO / BURGUNDY
  // ==========================================
  const bannerX = 6;
  const bannerY = 4;
  const bannerW = 285;
  const bannerH = 11;

  doc.setFillColor(92, 20, 29); // #5c141d vinho oficial
  doc.roundedRect(bannerX, bannerY, bannerW, bannerH, 1.2, 1.2, 'F');

  // Ícone de crescimento / gráfico financeiro no canto esquerdo
  doc.setFillColor(59, 130, 246); // blue
  doc.rect(bannerX + 2.5, bannerY + 6.8, 1.2, 2.5, 'F');
  doc.setFillColor(16, 185, 129); // green
  doc.rect(bannerX + 4.2, bannerY + 5.2, 1.2, 4.1, 'F');
  doc.setFillColor(245, 158, 11); // yellow
  doc.rect(bannerX + 5.9, bannerY + 3.4, 1.2, 5.9, 'F');
  doc.setFillColor(239, 68, 68); // red
  doc.rect(bannerX + 7.6, bannerY + 1.8, 1.2, 7.5, 'F');

  // Linha de tendência ascendente dourada
  doc.setDrawColor(251, 191, 36);
  doc.setLineWidth(0.4);
  doc.line(bannerX + 2.5, bannerY + 7.2, bannerX + 4.8, bannerY + 5.5);
  doc.line(bannerX + 4.8, bannerY + 5.5, bannerX + 6.5, bannerY + 3.8);
  doc.line(bannerX + 6.5, bannerY + 3.8, bannerX + 8.2, bannerY + 2.0);

  // Título Central
  doc.setFontSize(12.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('BOLETIM DIÁRIO DE PRODUÇÃO - ARMAZÉM', 148.5, bannerY + 7.2, { align: 'center' });

  // Logo da Marca
  doc.setFontSize(4.0);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(244, 208, 111); // gold
  doc.text('SPECIALTY RELATIONSHIPS BRAZIL', bannerX + bannerW - 28, bannerY + 3.8, { align: 'right' });

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('CAPRICORNIO', bannerX + bannerW - 28, bannerY + 7.0, { align: 'right' });

  doc.setFontSize(5.0);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(244, 208, 111);
  doc.text('coffees', bannerX + bannerW - 28, bannerY + 9.3, { align: 'right' });

  // Badge da DATA
  const badgeW = 24;
  const badgeH = 7.5;
  const badgeX = bannerX + bannerW - badgeW - 1.8;
  const badgeY = bannerY + 1.75;
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 1.2, 1.2, 'F');

  doc.setFontSize(4.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(153, 27, 27);
  doc.text('DATA', badgeX + badgeW / 2, badgeY + 2.8, { align: 'center' });

  doc.setFontSize(6.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(dataFormatada, badgeX + badgeW / 2, badgeY + 6.1, { align: 'center' });

  // ==========================================
  // CARDS DOS 8 SETORES (GRID 4 COLUNAS × 2 LINHAS)
  // ==========================================
  const startCardsY = 16.5;
  const cardW = 69.65; // (285 - 3 * 2.1) / 4
  const cardH = 22.0;
  const gapX = 2.1;
  const gapY = 2.0;

  // Setores padronizados na ordem oficial
  const sectorsConfig = [
    // Linha 1
    { key: 'recebimento', matchKey: 'RECEBIMENTO', label: 'RECEBIMENTO', resp: 'Octávio', accent: [59, 130, 246] },
    { key: 'rebeneficio_producao', matchKey: 'PRODUÇÃO', label: 'REBENEFÍCIO (PRODUÇÃO)', resp: 'Octávio', accent: [245, 158, 11] },
    { key: 'rebeneficio_repasse', matchKey: 'REPASSE', label: 'REBENEFÍCIO (REPASSE)', resp: 'Octávio', accent: [239, 68, 68] },
    { key: 'embalagem_stickers', matchKey: 'STICKERS', label: 'EMBALAGEM (STICKERS/VDP)', resp: '', accent: [168, 85, 247] },
    // Linha 2
    { key: 'expedicao_pilha', matchKey: 'PILHA', label: 'EXPEDIÇÃO (PILHA SIMPLES)', resp: '', accent: [16, 185, 129] },
    { key: 'expedicao_ensaque', matchKey: 'ENSAQUE', label: 'EXPEDIÇÃO (ENSAQUE)', resp: '', accent: [20, 184, 166] },
    { key: 'expedicao_embarque', matchKey: 'EMBARQUE', label: 'EXPEDIÇÃO (EMBARQUE)', resp: '', accent: [14, 165, 233] },
    { key: 'embalagem_vacuo', matchKey: 'VÁCUO', label: 'EMBALAGEM (COLETA/VÁCUO)', resp: '', accent: [192, 132, 252] },
  ];

  sectorsConfig.forEach((cfg, idx) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const cardX = bannerX + col * (cardW + gapX);
    const cardY = startCardsY + row * (cardH + gapY);

    const foundCard = Array.isArray(sectorCards)
      ? sectorCards.find(c => (c.title || '').toUpperCase().includes(cfg.matchKey))
      : (sectorCards as any)?.[cfg.key];

    const volumeTotal = foundCard?.producaoTotal || 0;
    const qtddSacaHora = foundCard?.qtddSacaHora || 0;
    const horasProd = foundCard?.horasComProd || '00:00';
    const horasImprod = foundCard?.horasSemProd || '00:00';
    const numTrabalhadores = foundCard?.colaboradores || 0;
    const taxaUtilizacao = foundCard?.eficiencia || 0;
    const statusOperacional = foundCard?.statusText || (volumeTotal > 0 ? 'Normal' : 'Sem Movimentação');
    const observacoes = foundCard?.detalhes || '';

    // Container do card
    doc.setFillColor(15, 23, 42); // slate-900
    doc.setDrawColor(30, 41, 59); // slate-800
    doc.setLineWidth(0.3);
    doc.roundedRect(cardX, cardY, cardW, cardH, 1.2, 1.2, 'FD');

    // Barra de destaque colorido no topo
    doc.setFillColor(cfg.accent[0], cfg.accent[1], cfg.accent[2]);
    doc.rect(cardX + 1.2, cardY, cardW - 2.4, 0.6, 'F');

    // 1. Cabeçalho do Card
    // Bolinha / Ícone
    doc.setFillColor(cfg.accent[0], cfg.accent[1], cfg.accent[2]);
    doc.circle(cardX + 3.0, cardY + 2.5, 0.8, 'F');

    // Título do Setor
    doc.setFontSize(4.7);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(241, 245, 249);
    doc.text(cfg.label, cardX + 4.8, cardY + 2.8);

    // Tag Responsável (ex: Octávio)
    if (cfg.resp) {
      const respW = doc.getTextWidth(cfg.resp) + 2.5;
      const respX = cardX + cardW - respW - 1.5;
      doc.setFillColor(30, 41, 59);
      doc.roundedRect(respX, cardY + 1.3, respW, 2.4, 0.6, 0.6, 'F');
      doc.setFontSize(3.6);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(148, 163, 184);
      doc.text(cfg.resp, respX + respW / 2, cardY + 3.0, { align: 'center' });
    }

    // 2. Linha Hero: Produção Total + Ritmo Médio
    const heroY = cardY + 4.2;
    // Left: Produção Total
    doc.setFontSize(4.2);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(148, 163, 184);
    const prodLabel = cfg.key.includes('repasse') ? 'REPASSE TOTAL' : (cfg.key.includes('recebimento') ? 'RECEBIMENTO TOTAL' : 'PRODUÇÃO TOTAL');
    doc.text(prodLabel, cardX + 2.8, heroY + 2.0);

    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    const prodStr = volumeTotal.toLocaleString('pt-BR');
    doc.text(prodStr, cardX + 2.8, heroY + 4.6);

    doc.setFontSize(4.2);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(' SACAS', cardX + 2.8 + doc.getTextWidth(prodStr), heroY + 4.6);

    // Right: Ritmo Médio
    doc.setFontSize(4.2);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(148, 163, 184);
    doc.text('RITMO MÉDIO', cardX + cardW - 3.0, heroY + 2.0, { align: 'right' });

    doc.setFontSize(7.2);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(qtddSacaHora > 0 ? 255 : 100, qtddSacaHora > 0 ? 255 : 116, qtddSacaHora > 0 ? 255 : 139);
    doc.text((qtddSacaHora > 0 ? qtddSacaHora : 0) + ' sc/h', cardX + cardW - 3.0, heroY + 4.6, { align: 'right' });

    // 3. Indicadores Operacionais (2 Linhas × 2 Colunas)
    const mColW = (cardW - 4.5) / 2;
    const mRow1Y = cardY + 10.3;
    const mRow2Y = cardY + 13.7;
    const mBoxH = 3.1;

    // Linha 1 - Coluna 1: Horas c/ Prod
    doc.setFillColor(9, 14, 26);
    doc.roundedRect(cardX + 1.5, mRow1Y, mColW, mBoxH, 0.6, 0.6, 'F');
    doc.setFontSize(3.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text('HORAS C/ PROD.', cardX + 2.5, mRow1Y + 2.1);
    doc.setFontSize(4.2);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(226, 232, 240);
    doc.text(horasProd || '00:00', cardX + 1.5 + mColW - 1.2, mRow1Y + 2.1, { align: 'right' });

    // Linha 1 - Coluna 2: Horas s/ Prod
    doc.setFillColor(9, 14, 26);
    doc.roundedRect(cardX + 1.5 + mColW + 1.5, mRow1Y, mColW, mBoxH, 0.6, 0.6, 'F');
    doc.setFontSize(3.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text('HORAS S/ PROD.', cardX + 1.5 + mColW + 2.5, mRow1Y + 2.1);
    doc.setFontSize(4.2);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(226, 232, 240);
    doc.text(horasImprod || '00:00', cardX + 1.5 + mColW + 1.5 + mColW - 1.2, mRow1Y + 2.1, { align: 'right' });

    // Linha 2 - Coluna 1: Colaboradores
    doc.setFillColor(9, 14, 26);
    doc.roundedRect(cardX + 1.5, mRow2Y, mColW, mBoxH, 0.6, 0.6, 'F');
    doc.setFontSize(3.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text('COLABORADORES', cardX + 2.5, mRow2Y + 2.1);
    doc.setFontSize(4.2);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(226, 232, 240);
    doc.text(numTrabalhadores + ' colab.', cardX + 1.5 + mColW - 1.2, mRow2Y + 2.1, { align: 'right' });

    // Linha 2 - Coluna 2: Taxa Utilização / Eficiência
    doc.setFillColor(9, 14, 26);
    doc.roundedRect(cardX + 1.5 + mColW + 1.5, mRow2Y, mColW, mBoxH, 0.6, 0.6, 'F');
    doc.setFontSize(3.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    const taxaLabel = cfg.key.includes('rebeneficio') ? 'EFICIÊNCIA' : 'TAXA UTILIZAÇÃO';
    doc.text(taxaLabel, cardX + 1.5 + mColW + 2.5, mRow2Y + 2.1);
    doc.setFontSize(4.2);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(taxaUtilizacao > 0 ? 52 : 100, taxaUtilizacao > 0 ? 211 : 116, taxaUtilizacao > 0 ? 153 : 139);
    doc.text(taxaUtilizacao.toFixed(0) + '%', cardX + 1.5 + mColW + 1.5 + mColW - 1.2, mRow2Y + 2.1, { align: 'right' });

    // 4. Rodapé do Card: Status Operacional
    const fY = cardY + 17.5;
    doc.setFontSize(3.6);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text('STATUS OPERACIONAL', cardX + 2.0, fY + 1.6);

    doc.setFontSize(3.6);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(148, 163, 184);
    doc.text(statusOperacional, cardX + cardW - 2.0, fY + 1.6, { align: 'right' });

    // Obs embaixo do status se houver
    doc.setFontSize(3.2);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(71, 85, 105);
    const obsText = observacoes ? observacoes.slice(0, 38) : 'Sem observações ou paradas no dia';
    doc.text(obsText, cardX + 2.0, fY + 3.4);
  });

  // ==========================================
  // GRÁFICOS LADO A LADO: VOLUME DO DIA & PÓDIO DA SEMANA
  // ==========================================
  const chartsY = 64.5;
  const chartW = 141.25; // (285 - 2.5) / 2
  const chartH = 34.0;
  const dayItems = (podiumDia || []).map(p => ({ label: p.name, value: p.volume }));
  const weekItems = (podiumSemana || []).map(p => ({ label: p.name, value: p.volume }));
  const repasseSemana = rebeneficio?.repasse || 0;

  drawBoletimBarCharts(
    doc,
    bannerX,
    bannerX + chartW + 2.5,
    chartsY,
    chartW,
    chartH,
    totalDia,
    dayItems,
    weekItems,
    repasseSemana
  );

  // ==========================================
  // GRÁFICO HORIZONTAL: REBENEFÍCIO PRODUÇÃO VS REPASSE VS META
  // ==========================================
  const lineY = 100.5;
  const lineH = 40.0;
  const lineW = 285;
  const metaDiaria = rebeneficio?.metaDiaria || 800;

  drawBoletimLineChart(
    doc,
    bannerX,
    lineY,
    lineW,
    lineH,
    monthlyRebeneficio || [],
    metaDiaria
  );

  // ==========================================
  // PAINÉIS DE RESUMO FINAL: CAPRICORNIO E TERCEIROS
  // ==========================================
  const summaryY = 142.5;
  const summaryH = 34.0;
  const capData = {
    dia: volumeProprioDia,
    mes: volumeResumoGeral?.capricornio?.mes || (totalMes - (terceiros?.volumeMes || 0)),
    ano: volumeResumoGeral?.capricornio?.ano || (totalAno - (terceiros?.volumeAno || 0)),
    shareDia: totalDia > 0 ? (volumeProprioDia / totalDia) * 100 : 0
  };
  const tercData = {
    dia: terceiros?.volumeDia || 0,
    mes: volumeResumoGeral?.terceiros?.mes || terceiros?.volumeMes || 0,
    ano: volumeResumoGeral?.terceiros?.ano || terceiros?.volumeAno || 0,
    shareDia: totalDia > 0 ? ((terceiros?.volumeDia || 0) / totalDia) * 100 : 0
  };

  drawBoletimSummaryPanels(
    doc,
    bannerX,
    bannerX + chartW + 2.5,
    summaryY,
    chartW,
    summaryH,
    capData,
    tercData
  );

  // ==========================================
  // RODAPÉ EXECUTIVO
  // ==========================================
  doc.setFontSize(4.0);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(
    'CAPRI NEXUS • Boletim Diário de Produção Armazém • Gerado eletronicamente em ' + emissionDate + ' • Data Ref: ' + dataFormatada,
    148.5,
    180.5,
    { align: 'center' }
  );

  const fileName = 'Boletim_Diario_Producao_Armazem_' + date + '.pdf';
  doc.save(fileName);
};


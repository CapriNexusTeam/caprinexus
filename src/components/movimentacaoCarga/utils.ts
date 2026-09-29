import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  CargoMovementRecord,
  ServicePriceItem,
  DayWeeklySummary,
  WeeklyCalculationResult
} from './types';
import { MASTER_PRICE_TABLE, roundUp4 } from './mockData';

export { roundUp4 };

export const formatCurrency4 = (val: number): string => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 4,
    maximumFractionDigits: 4
  }).format(val || 0);
};

export const formatCurrency = (val: number): string => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(val || 0);
};

export const formatNumber = (val: number, maxDecimals: number = 2): string => {
  return new Intl.NumberFormat('pt-BR', {
    maximumFractionDigits: maxDecimals
  }).format(val || 0);
};

export const getDayOfWeekLabel = (dateStr: string): string => {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const dayIndex = date.getDay();
  const days = [
    'Domingo',
    'Segunda-feira',
    'Terça-feira',
    'Quarta-feira',
    'Quinta-feira',
    'Sexta-feira',
    'Sábado'
  ];
  return days[dayIndex] || '';
};

export const formatDateBr = (dateStr: string): string => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
};

// ============================================================================
// REGRAS DE NEGÓCIO E CLASSIFICAÇÃO DE SERVIÇOS
// ============================================================================

// 1. Mapeamento Automático de Setor/Observação por serviço conforme especificação:
// Remoção → "REMOÇÃO" / 50% → "REMOÇÃO 50% +"
// Descarga sacaria → "DESCARGA SAC."
// Emalar → "EMALAR"
// Ensaque → "ENSAQUE" / 50% → "ENSAQUE 50% +"
// Carga sacaria → "EMBARQUE" / 50% → "EMBARQUE 50% +"
// Descarga a granel → "RECEBIMENTO" / 50% → "RECEBIMENTO 50% +"
// Diaristas → "JOEL / RUSSO" / 50% → "JOEL / RUSSO 50% +"
export const getServiceDefaultSectorObs = (serviceName: string): string => {
  const lower = (serviceName || '').toLowerCase();
  const is50 = lower.includes('50%') || lower.includes('extra 50%');

  if (lower.includes('remoção')) {
    return is50 ? 'REMOÇÃO 50% +' : 'REMOÇÃO';
  }
  if (lower.includes('descarga') && lower.includes('sacaria')) {
    return is50 ? 'DESCARGA SAC. 50% +' : 'DESCARGA SAC.';
  }
  if (lower.includes('emalar')) {
    return 'EMALAR';
  }
  if (lower.includes('ensaque')) {
    return is50 ? 'ENSAQUE 50% +' : 'ENSAQUE';
  }
  if (lower.includes('carga') && (lower.includes('sacaria') || lower.includes('container') || lower.includes('bloco'))) {
    return is50 ? 'EMBARQUE 50% +' : 'EMBARQUE';
  }
  if (lower.includes('granel')) {
    return is50 ? 'RECEBIMENTO 50% +' : 'RECEBIMENTO';
  }
  if (lower.includes('diarista') || lower.includes('movimentador')) {
    return is50 ? 'JOEL / RUSSO 50% +' : 'JOEL / RUSSO';
  }
  if (lower.includes('caixa')) {
    return is50 ? 'CAIXAS 50% +' : 'CAIXAS';
  }
  return 'OPERACIONAL';
};

// Verifica se o serviço é de categoria Diarista / Ajudante / Movimentador
export const isServiceDiarista = (serviceName: string): boolean => {
  const lower = (serviceName || '').toLowerCase();
  return lower.includes('diarista') || lower.includes('movimentador') || lower.includes('ganho mínimo');
};

// Verifica se o serviço é "cheio" elegível para compor o custo_base do complemento:
// Serviços "cheios" (não-50%, não-diarista): remoção, descarga sacaria, emalar, ensaque, carga sacaria, descarga a granel.
export const isServiceEligibleBase = (serviceName: string): boolean => {
  const lower = (serviceName || '').toLowerCase();
  const is50 = lower.includes('50%') || lower.includes('extra 50%');
  if (is50) return false;
  if (isServiceDiarista(serviceName)) return false;

  return (
    lower.includes('remoção') ||
    (lower.includes('descarga') && lower.includes('sacaria')) ||
    lower.includes('emalar') ||
    lower.includes('ensaque') ||
    (lower.includes('carga') && lower.includes('sacaria')) ||
    lower.includes('granel')
  );
};

// Obter os dias de uma semana de Segunda a Sexta (ou Sábado) baseando-se em uma data de referência
export const getWeekDaysRange = (referenceDateStr: string, includeSaturday: boolean = false): string[] => {
  const [year, month, day] = referenceDateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const dayOfWeek = date.getDay(); // 0 is Sun, 1 is Mon...
  
  // Distância até segunda-feira (se domingo, recua 6 dias)
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(date);
  monday.setDate(date.getDate() + diffToMonday);

  const daysCount = includeSaturday ? 6 : 5;
  const result: string[] = [];

  for (let i = 0; i < daysCount; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    result.push(`${yyyy}-${mm}-${dd}`);
  }

  return result;
};

// ============================================================================
// MOTOR DE APURAÇÃO SEMANAL (SEÇÃO 3 DA PLANILHA)
// ============================================================================
export const calculateWeeklyResult = (
  records: CargoMovementRecord[],
  weekDays: string[],
  priceTable: ServicePriceItem[] = MASTER_PRICE_TABLE,
  selectedYear: number = 2026,
  customDiaristaRate?: number
): WeeklyCalculationResult => {
  let totalProductionWeekly = 0;
  let totalComplementWeekly = 0;
  let totalGeneralWeekly = 0;
  let totalWorkersDaysWeekly = 0;
  let totalVolumeMovementWeekly = 0;

  // Valor unitário vigente do serviço "diarista movimentador" (serviço 15) no ano selecionado
  const diaristaMovimentadorSrv = priceTable.find(s => 
    s.name.toLowerCase().includes('diarista movimentador') && !s.name.toLowerCase().includes('hora extra') && !s.name.toLowerCase().includes('mínimo')
  );
  const valorDiariaMovimentador = customDiaristaRate !== undefined 
    ? customDiaristaRate 
    : (diaristaMovimentadorSrv ? (diaristaMovimentadorSrv.prices[selectedYear] || 213.2475) : 213.2475);

  const daysSummary: DayWeeklySummary[] = weekDays.map(dateStr => {
    const dayOfWeek = getDayOfWeekLabel(dateStr);
    const formattedDate = formatDateBr(dateStr);

    // Registros deste dia
    const dayRecords = records.filter(r => r.date === dateStr);

    // Contagem de colaboradores do dia
    const totalWorkersOnDay = dayRecords.reduce((max, r) => Math.max(max, r.collaboratorsCount || 0), 0);
    totalWorkersDaysWeekly += totalWorkersOnDay;

    let dayProduction = 0;
    let dayCustoBaseElegivel = 0;

    // Calcular por serviço pelo NOME (não por índice)
    const items = priceTable.map(srv => {
      const srvRecords = dayRecords.filter(r => 
        (r.serviceName && r.serviceName.trim().toLowerCase() === srv.name.trim().toLowerCase()) ||
        r.serviceCode === srv.code
      );

      const isDiarista = isServiceDiarista(srv.name);
      const isEligible = isServiceEligibleBase(srv.name);

      // qtd_dia(servico, dia) = SOMA(qtd_movimentada) dos registros do dia (ou n_colaboradores, para diaristas)
      const qtySum = srvRecords.reduce((acc, curr) => {
        const q = Number(curr.quantity) || 0;
        if (isDiarista && q === 0 && (curr.collaboratorsCount || 0) > 0) {
          return acc + curr.collaboratorsCount;
        }
        return acc + q;
      }, 0);

      const unitPrice = srv.prices[selectedYear] !== undefined ? srv.prices[selectedYear] : 0;
      const totalSrv = qtySum * unitPrice;

      dayProduction += totalSrv;
      totalVolumeMovementWeekly += qtySum;

      if (isEligible) {
        dayCustoBaseElegivel += totalSrv;
      }

      return {
        serviceCode: srv.code,
        serviceName: srv.name,
        unit: srv.unit,
        unitPrice,
        quantity: qtySum,
        total: totalSrv,
        isEligibleBase: isEligible,
        isDiarista
      };
    });

    // n_colaboradores_fora_diaria(dia) = MAIOR n_colaboradores entre registros do dia com serviço não-diarista
    const nonDiaristaRecords = dayRecords.filter(r => !isServiceDiarista(r.serviceName));
    const nColaboradoresForaDiaria = nonDiaristaRecords.length > 0
      ? nonDiaristaRecords.reduce((max, r) => Math.max(max, r.collaboratorsCount || 0), 0)
      : 0;

    // complemento_diaria(dia) = MAX(0; n_colaboradores_fora_diaria(dia) * valor_diária_movimentador - custo_base_elegivel(dia))
    const complementoDiaria = nColaboradoresForaDiaria > 0
      ? Math.max(0, nColaboradoresForaDiaria * valorDiariaMovimentador - dayCustoBaseElegivel)
      : 0;

    // total_dia_sem_complemento(dia) = soma de custo_dia de todos os serviços do dia
    // valor_final_dia(dia) = total_dia_sem_complemento(dia) + complemento_diaria(dia)
    const valorFinalDia = dayProduction + complementoDiaria;

    totalProductionWeekly += dayProduction;
    totalComplementWeekly += complementoDiaria;
    totalGeneralWeekly += valorFinalDia;

    return {
      date: dateStr,
      dayOfWeek,
      formattedDate,
      items,
      totalProduction: dayProduction,
      nColaboradoresForaDiaria,
      custoBaseElegivel: dayCustoBaseElegivel,
      valorDiariaMovimentador,
      dailyComplement: complementoDiaria,
      totalDayAmount: valorFinalDia,
      totalWorkersOnDay
    };
  });

  const startDate = weekDays[0] || '';
  const endDate = weekDays[weekDays.length - 1] || '';
  const weekIdentifier = startDate && endDate
    ? `${formatDateBr(startDate)} a ${formatDateBr(endDate)}`
    : 'Semana Selecionada';

  return {
    weekIdentifier,
    startDate,
    endDate,
    days: daysSummary,
    totalProductionWeekly,
    totalComplementWeekly,
    totalGeneralWeekly,
    totalWorkersDaysWeekly,
    totalVolumeMovementWeekly
  };
};

// ============================================================================
// EXPORTAÇÃO DE RELATÓRIO PDF FORMATADO (SEÇÃO 3)
// ============================================================================
export const exportWeeklyResultToPdf = (
  weeklyResult: WeeklyCalculationResult,
  selectedYear: number = 2026,
  supervisorName: string = 'Supervisão de Armazém & Logística'
) => {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  
  // Cabeçalho Oficial F_060
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 24, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text('CAPRICORNIO COFFEES • SISTEMA TALOS', 14, 10);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225); // slate-300
  doc.text(`F_060 • Apuração Semanal de Mão de Obra de Movimentação de Carga (${selectedYear})`, 14, 17);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(245, 158, 11); // amber-500
  doc.text(`Período: ${weeklyResult.weekIdentifier}`, pageWidth - 14, 17, { align: 'right' });

  // Tabela Serviços × Dias
  const tableHeaders = [
    'Nº',
    'Serviço / Atividade',
    'Unid.',
    'Unit. (R$)',
    ...weeklyResult.days.map(d => `${d.dayOfWeek.split('-')[0]}\n${d.formattedDate}`),
    'Total Geral'
  ];

  // Serviços a exibir (ordenados, filtrando apenas ativos ou com dados)
  const displayServices = MASTER_PRICE_TABLE;

  const tableBody = displayServices.map(srv => {
    const unitPrice = srv.prices[selectedYear] || 0;
    let srvTotalQty = 0;
    let srvTotalAmount = 0;

    const dayCells = weeklyResult.days.map(day => {
      const item = day.items.find(i => i.serviceName.trim().toLowerCase() === srv.name.trim().toLowerCase());
      const qty = item ? item.quantity : 0;
      const total = item ? item.total : 0;
      srvTotalQty += qty;
      srvTotalAmount += total;

      if (qty === 0) return '—';
      return `${formatNumber(qty)}\n${formatCurrency(total)}`;
    });

    const totalCell = srvTotalQty > 0
      ? `${formatNumber(srvTotalQty)} ${srv.unit}\n${formatCurrency(srvTotalAmount)}`
      : '—';

    return [
      srv.operationalNumber ? String(srv.operationalNumber) : srv.code,
      srv.name,
      srv.unit,
      formatCurrency4(unitPrice),
      ...dayCells,
      totalCell
    ];
  });

  // Linhas de Rodapé / Totais Oficiais
  const rowProdSemComplemento = [
    '',
    'TOTAL PRODUÇÃO DIÁRIA (SEM COMPLEMENTO)',
    '',
    '',
    ...weeklyResult.days.map(d => formatCurrency(d.totalProduction)),
    formatCurrency(weeklyResult.totalProductionWeekly)
  ];

  const rowColabForaDiaria = [
    '',
    'Nº Colaboradores Não-Diarista (Maior da Equipe)',
    '',
    '',
    ...weeklyResult.days.map(d => `${d.nColaboradoresForaDiaria} homem(ns)`),
    '—'
  ];

  const rowCustoBase = [
    '',
    'Custo Base Elegível (Serviços Cheios)',
    '',
    '',
    ...weeklyResult.days.map(d => formatCurrency(d.custoBaseElegivel)),
    '—'
  ];

  const rowComplemento = [
    '',
    'COMPLEMENTO DE DIÁRIA (PISO GARANTIDO)',
    '',
    '',
    ...weeklyResult.days.map(d => formatCurrency(d.dailyComplement)),
    formatCurrency(weeklyResult.totalComplementWeekly)
  ];

  const rowValorFinalDia = [
    '',
    'VALOR FINAL DO DIA A PAGAR',
    '',
    '',
    ...weeklyResult.days.map(d => formatCurrency(d.totalDayAmount)),
    formatCurrency(weeklyResult.totalGeneralWeekly)
  ];

  autoTable(doc, {
    startY: 28,
    head: [tableHeaders],
    body: [
      ...tableBody,
      rowProdSemComplemento,
      rowColabForaDiaria,
      rowCustoBase,
      rowComplemento,
      rowValorFinalDia
    ],
    theme: 'grid',
    styles: {
      fontSize: 6.5,
      cellPadding: 1.5,
      valign: 'middle'
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center'
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { cellWidth: 62 },
      2: { halign: 'center', cellWidth: 10 },
      3: { halign: 'right', cellWidth: 18 }
    },
    didParseCell: (data) => {
      const rowIndex = data.row.index;
      const totalRowsCount = tableBody.length + 5;
      
      // Destacar as últimas 5 linhas de totais
      if (rowIndex === totalRowsCount - 5) {
        data.cell.styles.fillColor = [241, 245, 249];
        data.cell.styles.fontStyle = 'bold';
      }
      if (rowIndex === totalRowsCount - 2) {
        // Complemento
        data.cell.styles.fillColor = [238, 242, 255];
        data.cell.styles.textColor = [67, 56, 202];
        data.cell.styles.fontStyle = 'bold';
      }
      if (rowIndex === totalRowsCount - 1) {
        // Valor Final
        data.cell.styles.fillColor = [254, 243, 199];
        data.cell.styles.textColor = [120, 53, 15];
        data.cell.styles.fontStyle = 'bold';
      }
    }
  });

  // Assinaturas no rodapé
  const finalY = (doc as any).lastAutoTable.finalY + 12;
  if (finalY < 190) {
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);

    doc.line(20, finalY + 10, 90, finalY + 10);
    doc.text('Encarregado / Conferente Doca', 30, finalY + 14);

    doc.line(pageWidth - 90, finalY + 10, pageWidth - 20, finalY + 10);
    doc.text(supervisorName, pageWidth - 80, finalY + 14);
  }

  doc.save(`apuracao_semanal_movimentacao_${weeklyResult.startDate}_${weeklyResult.endDate}.pdf`);
};

// Gerador de Texto Formatado de E-mail
export const generateWeeklyEmailText = (
  weeklyResult: WeeklyCalculationResult,
  senderName: string = 'Supervisão de Armazém & Operações'
): string => {
  const { weekIdentifier, days, totalProductionWeekly, totalComplementWeekly, totalGeneralWeekly, totalWorkersDaysWeekly } = weeklyResult;

  let text = `Prezados, bom dia.\n\n`;
  text += `Segue a apuração semanal para pagamento da equipe terceirizada de movimentação de carga e descarga da Capricornio Coffees (Formulário F_060):\n\n`;
  text += `📅 PERÍODO DE APURAÇÃO: ${weekIdentifier}\n`;
  text += `──────────────────────────────────────────────────────────\n`;
  text += `RESUMO DIÁRIO:\n\n`;

  days.forEach(day => {
    text += `• ${day.dayOfWeek} (${day.formattedDate}):\n`;
    text += `   - Colaboradores no dia: ${day.totalWorkersOnDay} homem(ns)\n`;
    text += `   - Produção por volume: ${formatCurrency(day.totalProduction)}\n`;
    if (day.dailyComplement > 0) {
      text += `   - Complemento de Diária Mínima: ${formatCurrency(day.dailyComplement)}\n`;
    }
    text += `   - Total a Pagar do Dia: ${formatCurrency(day.totalDayAmount)}\n\n`;
  });

  text += `──────────────────────────────────────────────────────────\n`;
  text += `📊 CONSOLIDAÇÃO SEMANAL:\n`;
  text += `• Total por Produção (Peça/Volume): ${formatCurrency(totalProductionWeekly)}\n`;
  text += `• Total Complemento de Diárias (Piso): ${formatCurrency(totalComplementWeekly)}\n`;
  text += `• Total Homem-Dia no Período: ${totalWorkersDaysWeekly} diárias\n`;
  text += `💰 VALOR TOTAL A PAGAR: ${formatCurrency(totalGeneralWeekly)}\n\n`;
  text += `Todos os apontamentos foram conferidos com as respectivas etiquetas físicas assinadas em campo na doca.\n`;
  text += `Ficamos no aguardo da aprovação para liberação do pagamento ao fornecedor.\n\n`;
  text += `Atenciosamente,\n`;
  text += `${senderName}\n`;
  text += `Capricornio Coffees • Armazém e Logística`;

  return text;
};

// Exportar registros para CSV
export const exportCargoRecordsToCsv = (records: CargoMovementRecord[]) => {
  const headers = [
    'ID',
    'Data',
    'Dia da Semana',
    'Setor/Observação',
    'Código Serviço',
    'Descrição do Serviço',
    'Quantidade',
    'Unidade',
    'Valor Unitário (R$)',
    'Valor Total (R$)',
    'Nº Colaboradores',
    'Após 17h',
    'Etiqueta Origem',
    'Nomes dos Diaristas',
    'Supervisor',
    'Observações'
  ];

  const rows = records.map(r => [
    r.id,
    r.date,
    r.dayOfWeek || '',
    r.sectorObservacao || r.sector || '',
    r.serviceCode,
    `"${(r.serviceName || '').replace(/"/g, '""')}"`,
    r.quantity,
    r.unit,
    r.unitPrice.toFixed(4),
    r.totalPrice.toFixed(2),
    r.collaboratorsCount,
    r.isAfter17h ? 'SIM' : 'NÃO',
    r.ticketOriginNumber || '',
    `"${(r.workerNames || '').replace(/"/g, '""')}"`,
    `"${(r.supervisorName || '').replace(/"/g, '""')}"`,
    `"${(r.observations || '').replace(/"/g, '""')}"`
  ]);

  const csvContent =
    'data:text/csv;charset=utf-8,\uFEFF' +
    [headers.join(';'), ...rows.map(e => e.join(';'))].join('\n');

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `movimentacao_carga_registros_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

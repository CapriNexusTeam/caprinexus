import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Expense, MileageRecord, RDVReport } from '../types/rdv';

const JsPDFConstructor: any = (jsPDF as any).default || (jsPDF as any).jsPDF || jsPDF;
const autoTableFn: any = (autoTable as any).default || autoTable;

const formatCurrencyBR = (value: number): string => {
  return `R$ ${(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

/**
 * Exports expenses of an RDV to a formatted CSV (compatible with Excel in PT-BR)
 */
export function exportExpensesToCSV(rdv: RDVReport, expenses: Expense[], mileage: MileageRecord[]): void {
  const rdvExpenses = expenses.filter(e => e.rdvId === rdv.id);
  const rdvMileage = mileage.filter(m => m.rdvId === rdv.id);

  const rows: string[][] = [
    ['RELATÓRIO DE DESPESAS DE VIAGEM (RDV)'],
    ['Código:', rdv.code],
    ['Título:', rdv.title],
    ['Colaborador:', rdv.employeeName],
    ['E-mail:', rdv.employeeEmail],
    ['Centro de Custo:', rdv.costCenter || 'Não informado'],
    ['Destino:', rdv.destination],
    ['Período:', `${rdv.departureDate} até ${rdv.returnDate}`],
    ['Status:', rdv.status],
    ['Adiantamento Recebido (R$):', (rdv.advanceAmount || 0).toFixed(2).replace('.', ',')],
    [''],
    ['DESPESAS COM COMPROVANTES'],
    ['Data', 'Categoria', 'Estabelecimento', 'CNPJ', 'Nº Nota Fiscal / Comprovante', 'Tipo Documento', 'Forma Pagamento', 'Valor (R$)', 'Observações']
  ];

  rdvExpenses.forEach(exp => {
    rows.push([
      exp.date,
      exp.category,
      `"${exp.establishment.replace(/"/g, '""')}"`,
      exp.cnpj || '-',
      exp.receiptNumber || '-',
      exp.isFiscalDocument ? 'Nota Fiscal (NFC-e/SAT/NFS-e)' : 'Recibo Comum',
      exp.paymentMethod,
      exp.totalAmount.toFixed(2).replace('.', ','),
      `"${(exp.notes || '').replace(/"/g, '""')}"`
    ]);
  });

  if (rdvMileage.length > 0) {
    rows.push(['']);
    rows.push(['DESLOCAMENTOS / QUILOMETRAGEM (KM RODADO)']);
    rows.push(['Data', 'Origem', 'Destino', 'Motivo', 'Distância (Km)', 'Tarifa/Km (R$)', 'Total (R$)']);
    rdvMileage.forEach(m => {
      rows.push([
        m.date,
        `"${m.origin.replace(/"/g, '""')}"`,
        `"${m.destination.replace(/"/g, '""')}"`,
        `"${m.purpose.replace(/"/g, '""')}"`,
        m.distanceKm.toString(),
        m.ratePerKm.toFixed(2).replace('.', ','),
        m.totalAmount.toFixed(2).replace('.', ',')
      ]);
    });
  }

  // Summary
  const totalExp = rdvExpenses.reduce((sum, e) => sum + e.totalAmount, 0);
  const totalMil = rdvMileage.reduce((sum, m) => sum + m.totalAmount, 0);
  const totalSpent = totalExp + totalMil;
  const advance = rdv.advanceAmount || 0;
  const balance = totalSpent - advance;

  rows.push(['']);
  rows.push(['RESUMO FINANCEIRO']);
  rows.push(['Total de Despesas:', totalExp.toFixed(2).replace('.', ',')]);
  rows.push(['Total de Km Rodado:', totalMil.toFixed(2).replace('.', ',')]);
  rows.push(['Total Geral Gasto:', totalSpent.toFixed(2).replace('.', ',')]);
  rows.push(['Adiantamento Concedido:', advance.toFixed(2).replace('.', ',')]);
  rows.push([
    balance >= 0 ? 'SALDO A REEMBOLSAR AO COLABORADOR:' : 'SALDO A DEVOLVER À EMPRESA:',
    Math.abs(balance).toFixed(2).replace('.', ',')
  ]);

  // Convert to CSV with semicolon delimiter and UTF-8 BOM
  const csvContent = '\uFEFF' + rows.map(r => r.join(';')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${rdv.code}_Despesas_${rdv.employeeName.replace(/\s+/g, '_')}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exports multiple RDVs and their consolidated expenses to a financial CSV report
 */
export function exportConsolidatedReportToCSV(
  rdvs: RDVReport[],
  expenses: Expense[],
  mileage: MileageRecord[] = []
): void {
  const rows: string[][] = [
    ['RELATÓRIO CONSOLIDADO DE RDVs - CAPRIFLOW FINANCEIRO'],
    ['Gerado em:', new Date().toLocaleString('pt-BR')],
    ['Total de RDVs:', rdvs.length.toString()],
    [''],
    [
      'Código RDV',
      'Título da Viagem',
      'Colaborador',
      'Centro de Custo',
      'Destino',
      'Período',
      'Status',
      'Adiantamento (R$)',
      'Total Despesas (R$)',
      'Total Km (R$)',
      'Total Geral (R$)',
      'Saldo Líquido (R$)',
      'Tipo Saldo'
    ]
  ];

  rdvs.forEach(rdv => {
    const rdvExp = expenses.filter(e => e.rdvId === rdv.id);
    const rdvMil = mileage.filter(m => m.rdvId === rdv.id);
    const totalExp = rdvExp.reduce((s, e) => s + e.totalAmount, 0);
    const totalMil = rdvMil.reduce((s, m) => s + m.totalAmount, 0);
    const totalSpent = totalExp + totalMil;
    const advance = rdv.advanceAmount || 0;
    const balance = totalSpent - advance;

    rows.push([
      rdv.code,
      `"${rdv.title.replace(/"/g, '""')}"`,
      `"${rdv.employeeName.replace(/"/g, '""')}"`,
      `"${(rdv.costCenter || '').replace(/"/g, '""')}"`,
      `"${rdv.destination.replace(/"/g, '""')}"`,
      `"${rdv.departureDate} a ${rdv.returnDate}"`,
      rdv.status,
      advance.toFixed(2).replace('.', ','),
      totalExp.toFixed(2).replace('.', ','),
      totalMil.toFixed(2).replace('.', ','),
      totalSpent.toFixed(2).replace('.', ','),
      Math.abs(balance).toFixed(2).replace('.', ','),
      balance >= 0 ? 'A Reembolsar' : 'A Devolver'
    ]);
  });

  const csvContent = '\uFEFF' + rows.map(r => r.join(';')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `CapriFlow_Consolidado_Financeiro_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Downloads an individual RDV report directly as a formatted A4 PDF file
 */
export function downloadRDVReportPDF(
  rdv: RDVReport,
  expenses: Expense[],
  mileage: MileageRecord[] = []
): void {
  const doc = new JsPDFConstructor({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const rdvExpenses = expenses.filter(e => e.rdvId === rdv.id);
  const rdvMileage = mileage.filter(m => m.rdvId === rdv.id);

  const totalExp = rdvExpenses.reduce((sum, e) => sum + (e.totalAmount || 0), 0);
  const totalMil = rdvMileage.reduce((sum, m) => sum + (m.totalAmount || 0), 0);
  const totalSpent = totalExp + totalMil;
  const advance = rdv.advanceAmount || 0;
  const balance = totalSpent - advance;

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(244, 63, 94);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('CAPRINEXUS • PRESTAÇÃO DE CONTAS CORPORATIVA', margin, 9);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text(`Relatório de Despesas de Viagem (${rdv.code})`, margin, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(`${rdv.title || 'Viagem Corporativa'} — Status: ${rdv.status}`, margin, 23);

  let currentY = 34;

  // Metadata Table
  autoTableFn(doc, {
    startY: currentY,
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: [30, 41, 59] },
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    head: [['Colaborador', 'E-mail', 'Centro de Custo / Dep.', 'Destino', 'Período']],
    body: [[
      rdv.employeeName || '-',
      rdv.employeeEmail || '-',
      rdv.costCenter || rdv.department || '-',
      rdv.destination || '-',
      `${rdv.departureDate} até ${rdv.returnDate}`
    ]],
    margin: { left: margin, right: margin }
  });

  currentY = (doc as any).lastAutoTable.finalY + 7;

  // Expenses Section
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`Despesas com Comprovantes (${rdvExpenses.length})`, margin, currentY);
  currentY += 3;

  if (rdvExpenses.length > 0) {
    autoTableFn(doc, {
      startY: currentY,
      theme: 'striped',
      styles: { fontSize: 8, cellPadding: 2.2, textColor: [30, 41, 59] },
      headStyles: { fillColor: [225, 29, 72], textColor: [255, 255, 255], fontStyle: 'bold' },
      head: [['Data', 'Categoria', 'Estabelecimento', 'CNPJ', 'Nº Nota', 'Forma Pagto', 'Valor (R$)']],
      body: rdvExpenses.map(exp => [
        exp.date || '-',
        exp.category || '-',
        exp.establishment || '-',
        exp.cnpj || '-',
        exp.receiptNumber || '-',
        exp.paymentMethod || '-',
        formatCurrencyBR(exp.totalAmount)
      ]),
      columnStyles: {
        6: { halign: 'right', fontStyle: 'bold' }
      },
      margin: { left: margin, right: margin }
    });
    currentY = (doc as any).lastAutoTable.finalY + 7;
  } else {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Nenhuma despesa com comprovante lançada neste relatório.', margin, currentY + 4);
    currentY += 10;
  }

  // Mileage Section
  if (rdvMileage.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(`Deslocamentos / Quilometragem (${rdvMileage.length})`, margin, currentY);
    currentY += 3;

    autoTableFn(doc, {
      startY: currentY,
      theme: 'striped',
      styles: { fontSize: 8, cellPadding: 2.2, textColor: [30, 41, 59] },
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
      head: [['Data', 'Origem', 'Destino', 'Motivo', 'Distância (Km)', 'Tarifa/Km', 'Total (R$)']],
      body: rdvMileage.map(m => [
        m.date || '-',
        m.origin || '-',
        m.destination || '-',
        m.purpose || '-',
        `${m.distanceKm} km`,
        formatCurrencyBR(m.ratePerKm),
        formatCurrencyBR(m.totalAmount)
      ]),
      columnStyles: {
        4: { halign: 'center' },
        5: { halign: 'right' },
        6: { halign: 'right', fontStyle: 'bold' }
      },
      margin: { left: margin, right: margin }
    });
    currentY = (doc as any).lastAutoTable.finalY + 7;
  }

  // Financial Summary Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Resumo Financeiro da Prestação de Contas', margin, currentY);
  currentY += 3;

  autoTableFn(doc, {
    startY: currentY,
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 2.8, textColor: [15, 23, 42] },
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    head: [['Total Despesas', 'Total Km Rodado', 'Total Geral Gasto', 'Adiantamento', balance >= 0 ? 'Saldo a Reembolsar' : 'Saldo a Devolver']],
    body: [[
      formatCurrencyBR(totalExp),
      formatCurrencyBR(totalMil),
      formatCurrencyBR(totalSpent),
      formatCurrencyBR(advance),
      formatCurrencyBR(Math.abs(balance))
    ]],
    columnStyles: {
      0: { halign: 'right' },
      1: { halign: 'right' },
      2: { halign: 'right', fontStyle: 'bold' },
      3: { halign: 'right' },
      4: { halign: 'right', fontStyle: 'bold' }
    },
    margin: { left: margin, right: margin }
  });

  const safeName = (rdv.employeeName || 'Colaborador').replace(/\s+/g, '_');
  doc.save(`${rdv.code}_Relatorio_${safeName}.pdf`);
}

/**
 * Downloads a consolidated PDF report with multiple RDVs and financial totals
 */
export function downloadConsolidatedReportPDF(
  rdvs: RDVReport[],
  expenses: Expense[],
  mileage: MileageRecord[] = []
): void {
  const doc = new JsPDFConstructor({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 26, 'F');

  doc.setTextColor(244, 63, 94);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('CAPRINEXUS • GESTÃO FINANCEIRA DE VIAGENS', margin, 9);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text('Relatório Consolidado de Despesas de Viagem (RDV)', margin, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')} • Total de relatórios: ${rdvs.length}`, margin, 22.5);

  let grandExp = 0;
  let grandMil = 0;
  let grandAdv = 0;

  const bodyRows = rdvs.map(rdv => {
    const rdvExp = expenses.filter(e => e.rdvId === rdv.id);
    const rdvMil = mileage.filter(m => m.rdvId === rdv.id);
    const totalExp = rdvExp.reduce((s, e) => s + (e.totalAmount || 0), 0);
    const totalMil = rdvMil.reduce((s, m) => s + (m.totalAmount || 0), 0);
    const totalSpent = totalExp + totalMil;
    const advance = rdv.advanceAmount || 0;
    const balance = totalSpent - advance;

    grandExp += totalExp;
    grandMil += totalMil;
    grandAdv += advance;

    return [
      rdv.code,
      rdv.title || '-',
      rdv.employeeName || '-',
      rdv.costCenter || rdv.department || '-',
      rdv.destination || '-',
      `${rdv.departureDate} a ${rdv.returnDate}`,
      rdv.status,
      formatCurrencyBR(advance),
      formatCurrencyBR(totalExp),
      formatCurrencyBR(totalMil),
      formatCurrencyBR(totalSpent),
      `${formatCurrencyBR(Math.abs(balance))} (${balance >= 0 ? 'Reembolsar' : 'Devolver'})`
    ];
  });

  const grandTotal = grandExp + grandMil;
  const grandBalance = grandTotal - grandAdv;

  autoTableFn(doc, {
    startY: 32,
    theme: 'striped',
    styles: { fontSize: 7.5, cellPadding: 2, textColor: [30, 41, 59] },
    headStyles: { fillColor: [225, 29, 72], textColor: [255, 255, 255], fontStyle: 'bold' },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    head: [[
      'Código',
      'Título da Viagem',
      'Colaborador',
      'Centro de Custo',
      'Destino',
      'Período',
      'Status',
      'Adiantamento',
      'Despesas',
      'Km Rodado',
      'Total Geral',
      'Saldo Líquido'
    ]],
    body: bodyRows,
    foot: [[
      'TOTAL',
      `${rdvs.length} relatório(s)`,
      '',
      '',
      '',
      '',
      '',
      formatCurrencyBR(grandAdv),
      formatCurrencyBR(grandExp),
      formatCurrencyBR(grandMil),
      formatCurrencyBR(grandTotal),
      `${formatCurrencyBR(Math.abs(grandBalance))} (${grandBalance >= 0 ? 'Reembolsar' : 'Devolver'})`
    ]],
    margin: { left: margin, right: margin }
  });

  doc.save(`Caprinexus_Consolidado_Viagens_${new Date().toISOString().slice(0, 10)}.pdf`);
}


import { Expense, MileageRecord, RDVReport } from '../types/rdv';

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


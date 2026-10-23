import { AssetRecord, MacroArea } from './types';
import { MACRO_AREAS_INFO } from './mockData';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export function calculateStats(assets: AssetRecord[]) {
  const total = assets.length;
  const active = assets.filter(a => a.status === 'ATIVO').length;
  const maintenance = assets.filter(a => a.status === 'EM_MANUTENCAO').length;
  const spare = assets.filter(a => a.status === 'SOBRESSALENTE').length;
  const stopped = assets.filter(a => a.status === 'PARADO' || a.status === 'SOBRESSALENTE').length;
  const deactivated = assets.filter(a => a.status === 'DESATIVADO' || a.status === 'BAIXADO' || a.status === 'INATIVO').length;

  // Motors count
  const motors = assets.filter(a => a.category === 'MOTOR_MAQUINA' || a.category === 'MOTOR_ELEVADOR').length;
  
  // Machines & Elevators
  const machines = assets.filter(a => a.category === 'MAQUINA' || a.category === 'EQUIPAMENTO_INDUSTRIAL').length;
  const elevators = assets.filter(a => a.category === 'ELEVADOR').length;
  const conveyors = assets.filter(a => a.category === 'CAIXA_ESTEIRA').length;
  
  // Financial totals
  let totalAcquisitionValue = 0;
  let totalMaintenanceCost = 0;
  let totalOSCount = 0;

  assets.forEach(a => {
    if (a.acquisitionValue && !isNaN(a.acquisitionValue)) totalAcquisitionValue += a.acquisitionValue;
    if (a.custoTotalManutencaoAcumulado && !isNaN(a.custoTotalManutencaoAcumulado)) totalMaintenanceCost += a.custoTotalManutencaoAcumulado;
    if (a.totalOsRealizadas && !isNaN(a.totalOsRealizadas)) totalOSCount += a.totalOsRealizadas;
  });

  // Power calculation (approximate from CV and kW)
  let totalCV = 0;
  assets.forEach(a => {
    if (a.power) {
      const matchCV = a.power.match(/([0-9.,]+)\s*CV/i);
      const matchHP = a.power.match(/([0-9.,]+)\s*HP/i);
      const matchKW = a.power.match(/([0-9.,]+)\s*kW/i);
      if (matchCV) {
        const val = parseFloat(matchCV[1].replace(',', '.'));
        if (!isNaN(val)) totalCV += val;
      } else if (matchHP) {
        const val = parseFloat(matchHP[1].replace(',', '.')) * 1.01387;
        if (!isNaN(val)) totalCV += val;
      } else if (matchKW) {
        const val = parseFloat(matchKW[1].replace(',', '.')) * 1.35962;
        if (!isNaN(val)) totalCV += val;
      }
    }
  });

  return {
    total,
    active,
    maintenance,
    spare,
    stopped,
    deactivated,
    motors,
    machines,
    elevators,
    conveyors,
    totalCV: Math.round(totalCV * 10) / 10,
    totalAcquisitionValue,
    totalMaintenanceCost,
    totalOSCount
  };
}

export function getMacroAreaLabel(macro: MacroArea): string {
  return MACRO_AREAS_INFO[macro]?.label || macro;
}

export function exportAssetsToCsv(assets: AssetRecord[], filename = 'inventario_patrimonial_talos.csv') {
  const headers = [
    'TAG/Código',
    'Descrição',
    'Fabricante',
    'Modelo',
    'Nº de Série',
    'Macro-Área',
    'Sala/Ambiente',
    'Categoria',
    'Equipamento Pai',
    'Tensão (V)',
    'Potência',
    'RPM',
    'Fabricação',
    'Instalação',
    'Garantia',
    'Status',
    'Observações'
  ];

  const rows = assets.map(a => [
    `"${a.tag || ''}"`,
    `"${(a.description || '').replace(/"/g, '""')}"`,
    `"${(a.manufacturer || '').replace(/"/g, '""')}"`,
    `"${(a.model || '').replace(/"/g, '""')}"`,
    `"${(a.serialNumber || '').replace(/"/g, '""')}"`,
    `"${getMacroAreaLabel(a.macroArea)}"`,
    `"${(a.room || '').replace(/"/g, '""')}"`,
    `"${a.category}"`,
    `"${(a.parentEquipment || '').replace(/"/g, '""')}"`,
    `"${a.voltage || ''}"`,
    `"${a.power || ''}"`,
    `"${a.rpm || ''}"`,
    `"${a.manufactureYear || ''}"`,
    `"${a.installationDate || ''}"`,
    `"${a.warrantyExpiry || ''}"`,
    `"${a.status}"`,
    `"${(a.notes || '').replace(/"/g, '""')}"`
  ]);

  const csvContent = '\uFEFF' + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportAssetsToPdf(
  assets: AssetRecord[],
  title = 'Relatório de Inventário Patrimonial & Auditoria de Campo',
  filterInfo = ''
) {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  const now = new Date();
  const dateFormatted = now.toLocaleDateString('pt-BR');
  const timeFormatted = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  // Header Banner
  doc.setFillColor(30, 41, 59); // slate-800
  doc.rect(0, 0, 297, 24, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Capricornio COFFEES — GESTÃO INDUSTRIAL E MANUTENÇÃO', 14, 10);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`${title} | CAPRI NEXUS ENTERPRISE`, 14, 17);

  doc.setFontSize(8);
  doc.text(`Emissão: ${dateFormatted} às ${timeFormatted} | Total: ${assets.length} Ativos`, 220, 17);

  // Subtitle / Filters info if any
  let startY = 30;
  if (filterInfo) {
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'italic');
    doc.text(`Filtros Aplicados na Auditoria: ${filterInfo}`, 14, startY);
    startY += 6;
  }

  // Summary Metrics Bar
  const activeCount = assets.filter(a => a.status === 'ATIVO').length;
  const maintenanceCount = assets.filter(a => a.status === 'EM_MANUTENCAO').length;
  const spareCount = assets.filter(a => a.status === 'SOBRESSALENTE').length;

  doc.setFillColor(241, 245, 249);
  doc.rect(14, startY, 269, 10, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(14, startY, 269, 10, 'S');

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text(`Total de Ativos: ${assets.length}`, 18, startY + 6.5);
  doc.text(`Ativos Operando: ${activeCount}`, 75, startY + 6.5);
  doc.text(`Em Manutenção: ${maintenanceCount}`, 135, startY + 6.5);
  doc.text(`Sobressalentes: ${spareCount}`, 195, startY + 6.5);

  startY += 15;

  // Table Data
  const tableData = assets.map((a, idx) => [
    idx + 1,
    a.tag || '-',
    a.description || '-',
    a.room || '-',
    getMacroAreaLabel(a.macroArea),
    a.manufacturer ? `${a.manufacturer} ${a.model || ''}` : '-',
    a.power || a.voltage || '-',
    a.status,
    '[  ] Conforme\n[  ] Irregular' // Checklist de Campo
  ]);

  autoTable(doc, {
    startY: startY,
    head: [[
      '#',
      'Código / TAG',
      'Descrição do Ativo',
      'Localização / Sala',
      'Macro-Área',
      'Fabricante / Modelo',
      'Potência / Tensão',
      'Status',
      'Rubrica / Vistoria de Campo'
    ]],
    body: tableData,
    theme: 'grid',
    styles: {
      fontSize: 7.5,
      cellPadding: 2,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2
    },
    headStyles: {
      fillColor: [79, 70, 229], // Indigo 600
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'left'
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 26, fontStyle: 'bold' },
      2: { cellWidth: 55 },
      3: { cellWidth: 35 },
      4: { cellWidth: 35 },
      5: { cellWidth: 35 },
      6: { cellWidth: 25 },
      7: { cellWidth: 22, fontStyle: 'bold' },
      8: { cellWidth: 28, fontSize: 6.5 }
    },
    didDrawPage: (data) => {
      // Footer
      const pageCount = (doc as any).internal.getNumberOfPages();
      const pageCurrent = data.pageNumber;
      
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `Capricornio Coffees • Relatório Oficial de Gestão de Ativos • Página ${pageCurrent} de ${pageCount}`,
        14,
        205
      );
      
      // Signature lines on bottom
      doc.text('Auditor / Técnico Responsável: ___________________________', 140, 205);
      doc.text(`Data: ____/____/${new Date().getFullYear()}`, 255, 205);
    },
    margin: { left: 14, right: 14, top: 28, bottom: 15 }
  });

  const fileClean = title.toLowerCase().replace(/[^a-z0-9]/gi, '_');
  doc.save(`${fileClean}_${dateFormatted.replace(/\//g, '-')}.pdf`);
}

export interface AssetVinculosInfo {
  hasVinculos: boolean;
  osCount: number;
  planosCount: number;
  osList: any[];
  planosList: any[];
  detalhes: string[];
}

/**
 * Verifica integridade referencial e vínculos impeditivos de um ativo patrimonial
 * (Ordens de Serviço e Planos de Manutenção Preventiva).
 */
export function getAssetVinculos(
  asset: AssetRecord | { id: string; tag?: string },
  allOs: any[],
  allPlanos: any[]
): AssetVinculosInfo {
  const targetId = asset.id;
  const targetTag = (asset.tag || '').toLowerCase().trim();

  const osVinculadas = (allOs || []).filter(os => {
    const matchId = os.ativoId && (os.ativoId === targetId || os.ativoId === asset.id);
    const matchTag = targetTag && os.ativoTag && os.ativoTag.toLowerCase().trim() === targetTag;
    const matchEquipTag = targetTag && os.equipamentoTag && os.equipamentoTag.toLowerCase().trim() === targetTag;
    return matchId || matchTag || matchEquipTag;
  });

  const planosVinculados = (allPlanos || []).filter(plan => {
    const matchId = plan.ativoId && (plan.ativoId === targetId || plan.ativoId === asset.id);
    const matchTag = targetTag && plan.ativoTag && plan.ativoTag.toLowerCase().trim() === targetTag;
    return matchId || matchTag;
  });

  const detalhes: string[] = [];
  if (osVinculadas.length > 0) {
    detalhes.push(`${osVinculadas.length} Ordem(ns) de Serviço vinculada(s)`);
  }
  if (planosVinculados.length > 0) {
    detalhes.push(`${planosVinculados.length} Plano(s) de Manutenção Preventiva vinculado(s)`);
  }

  return {
    hasVinculos: osVinculadas.length > 0 || planosVinculados.length > 0,
    osCount: osVinculadas.length,
    planosCount: planosVinculados.length,
    osList: osVinculadas,
    planosList: planosVinculados,
    detalhes
  };
}


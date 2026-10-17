// src/components/produtividadeOperacional/services/boletimOperacionalPdfService.ts
// Gerador Oficial de Boletim Operacional de Rebenefício em PDF (jsPDF + autoTable)
// Documento homologado para auditorias de certificações (RFA, UTZ, Fairtrade) e rastreabilidade

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { GuiaRebeneficio } from '../../classificacao/types';
import { RegistroOperacionalGuia } from '../types';

export const exportarBoletimOperacionalPdf = (
  guia: GuiaRebeneficio,
  registro: RegistroOperacionalGuia
) => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const now = new Date();
  const dataEmissao = now.toLocaleDateString('pt-BR') + ' às ' + now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const numeroGuiaFormatada = registro.abertura.guiaServicoFormatada || guia.numeroGuia;
  const isRfa = registro.certificacaoRfa || registro.abertura.certificadoRfaConfirmado;

  // =========================================================================
  // 1. CABEÇALHO OFICIAL DO DOCUMENTO (BANNER DARK SLATE)
  // =========================================================================
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, 210, 26, 'F');

  // Faixa de destaque verde esmeralda
  doc.setFillColor(16, 185, 129); // emerald-500
  doc.rect(0, 25, 210, 1.5, 'F');

  // Título e Identificação da Plataforma
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('CAPRI NEXUS — SISTEMA DE GESTÃO DE ARMAZÉM E CHÃO DE FÁBRICA', 14, 10);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184); // slate-400
  doc.text(`MÓDULO: REGISTRO OPERACIONAL DE CHÃO DE FÁBRICA • SETOR: USINAGEM E MAQUINAÇÃO`, 14, 16);
  doc.text(`EMISSÃO: ${dataEmissao} • STATUS GERAL: ${registro.statusGeral}`, 14, 21);

  // Badge da Guia no Topo Direito
  doc.setFillColor(30, 41, 59); // slate-800
  doc.roundedRect(138, 4, 58, 17, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(`GUIA: ${numeroGuiaFormatada}`, 142, 11);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(52, 211, 153); // emerald-400
  doc.text(isRfa ? 'CERTIFICAÇÃO: RFA CONFIRMADA' : 'CERTIFICAÇÃO: CONVENCIONAL', 142, 17);

  let currentY = 32;

  // =========================================================================
  // 2. DADOS PRINCIPAIS DA GUIA E CLIENTE (TABELA RESUMO)
  // =========================================================================
  autoTable(doc, {
    startY: currentY,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2, textColor: [30, 41, 59] },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
    head: [['Nº GUIA DE SERVIÇO', 'CLIENTE / DEPOSITANTE', 'VOLUME PROGRAMADO', 'CERTIFICAÇÃO RFA', 'OPERADOR RESPONSÁVEL']],
    body: [
      [
        numeroGuiaFormatada,
        guia.depositante || '-',
        `${Number(guia.quantidadeSacas).toLocaleString('pt-BR')} sacas`,
        isRfa ? 'SIM (RFA Certificado)' : 'NÃO (Convencional)',
        registro.abertura.usuarioAbertura || 'Operador de Linha'
      ]
    ]
  });

  currentY = (doc as any).lastAutoTable.finalY + 4;

  // =========================================================================
  // 3. INSTRUÇÕES OPERACIONAIS DE MAQUINAÇÃO E PCP
  // =========================================================================
  doc.setFillColor(241, 245, 249); // slate-100
  doc.roundedRect(14, currentY, 182, 16, 1.5, 1.5, 'F');
  doc.setDrawColor(203, 213, 225); // slate-300
  doc.roundedRect(14, currentY, 182, 16, 1.5, 1.5, 'D');

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('INSTRUÇÕES OPERACIONAIS DE MAQUINAÇÃO E PCP:', 17, currentY + 4.5);

  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  const instrucoesLinhas = doc.splitTextToSize(
    registro.abertura.instrucoesMaquinacao || 'Processamento padrão de rebenefício. Atentar para corte de peneiras e regulagem das mesas densimétricas conforme instrução técnica.',
    176
  );
  doc.text(instrucoesLinhas, 17, currentY + 8.5);

  currentY += 19;

  // Parâmetros da Qualidade
  autoTable(doc, {
    startY: currentY,
    theme: 'plain',
    styles: { fontSize: 7.5, cellPadding: 1.5 },
    body: [
      [
        `Tipo de Café: ${registro.abertura.parametrosReferencia?.tipoCafe || 'Arábica Bica Corrida'}`,
        `Umidade Alvo: ${registro.abertura.parametrosReferencia?.umidadeAlvo || 11.5}%`,
        `Defeitos Máximos Permitidos: ${registro.abertura.parametrosReferencia?.defeitosMaximos || 12}`,
        `Observações da Qualidade: ${registro.abertura.observacoesQualidade || 'Classificação padrão'}`
      ]
    ]
  });

  currentY = (doc as any).lastAutoTable.finalY + 3;

  // =========================================================================
  // 4. PARÂMETROS DO CLASSIFICADOR E MESAS DENSIMÉTRICAS
  // =========================================================================
  const classificadorItens = registro.abertura.classificadorPeneirasAlvo || [];
  const mesasItens = registro.abertura.mesasEletronicas || [];

  const headersClassificador = ['Posição 01', 'Posição 02', 'Posição 03', 'Posição 04', 'Posição 05', 'Posição 06', 'Posição 07'];
  const rowClassificador = classificadorItens.slice(0, 7).map(v => v || '-');

  autoTable(doc, {
    startY: currentY,
    theme: 'grid',
    styles: { fontSize: 7, cellPadding: 1.5, halign: 'center' },
    headStyles: { fillColor: [8, 145, 178], textColor: [255, 255, 255], fontStyle: 'bold' }, // cyan-600
    head: [['CLASSIFICADOR • PENEIRAS ALVO (MAIOR CONCENTRAÇÃO)', ...Array(6).fill('')]],
    body: [
      headersClassificador,
      rowClassificador
    ],
    didParseCell: (data) => {
      if (data.row.index === 0 && data.section === 'head') {
        data.cell.colSpan = 7;
      }
    }
  });

  currentY = (doc as any).lastAutoTable.finalY + 3;

  // Tabela Mesas Densimétricas e Eletrônicas
  if (mesasItens.length > 0) {
    const penHeaders = mesasItens.map(m => `Pen. ${m.peneira}`);
    const mesaRow = mesasItens.map(m => m.tipoMesa || '-');
    const eletRow = mesasItens.map(m => m.tipoEletronica || '-');

    autoTable(doc, {
      startY: currentY,
      theme: 'grid',
      styles: { fontSize: 7, cellPadding: 1.5, halign: 'center' },
      headStyles: { fillColor: [217, 119, 6], textColor: [255, 255, 255], fontStyle: 'bold' }, // amber-600
      head: [['REGULAGEM: MESA DENSIMÉTRICA E ELETRÔNICAS', ...Array(penHeaders.length).fill('')]],
      body: [
        ['Equipamento / Regra', ...penHeaders],
        ['Mesa Densimétrica (TIPO X - 1) =', ...mesaRow],
        ['Selecionadoras Eletrônicas (TIPO) =', ...eletRow]
      ],
      didParseCell: (data) => {
        if (data.row.index === 0 && data.section === 'head') {
          data.cell.colSpan = penHeaders.length + 1;
        }
      }
    });

    currentY = (doc as any).lastAutoTable.finalY + 4;
  }

  // =========================================================================
  // 5. INSPEÇÕES DE LIBERAÇÃO DE LINHA
  // =========================================================================
  const liberacoes = registro.inspecoes?.liberacaoLinha || [];
  const liberacaoRows = liberacoes.map(item => [
    item.data,
    item.hora,
    item.equipamento || '-',
    item.peneira || '-',
    item.conferente || '-',
    item.resultado || 'Conforme',
    item.acaoCorretiva || '-'
  ]);

  if (liberacaoRows.length > 0) {
    autoTable(doc, {
      startY: currentY,
      theme: 'grid',
      styles: { fontSize: 6.5, cellPadding: 1.5 },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
      head: [['DATA', 'HORA', 'EQUIPAMENTO', 'PENEIRA', 'CONFERENTE', 'RESULTADO', 'AÇÃO CORRETIVA']],
      body: liberacaoRows
    });

    currentY = (doc as any).lastAutoTable.finalY + 4;
  }

  // =========================================================================
  // 6. PRODUÇÃO DE BAGS E SACARIAS
  // =========================================================================
  const bags = registro.producao?.bags || [];
  if (bags.length > 0 && currentY < 230) {
    const totalKgBags = bags.reduce((acc, curr) => acc + (Number(curr.pesoKg) || 0), 0);
    const totalSacasBags = bags.reduce((acc, curr) => acc + (Number(curr.sacasEquivalentes) || 0), 0);

    const bagRows = bags.map(b => [
      b.data,
      b.turno || '-',
      b.numeroBag || '-',
      b.peneira || '-',
      `${Number(b.pesoKg).toLocaleString('pt-BR')} kg`,
      `${Number(b.sacasEquivalentes).toLocaleString('pt-BR')} scs`,
      b.conferido ? 'Sim' : 'Pendente',
      b.colaborador || '-'
    ]);

    autoTable(doc, {
      startY: currentY,
      theme: 'grid',
      styles: { fontSize: 6.5, cellPadding: 1.5 },
      headStyles: { fillColor: [16, 185, 129], textColor: [255, 255, 255], fontStyle: 'bold' }, // emerald-500
      head: [['DATA', 'TURNO', 'Nº BAG', 'PENEIRA', 'PESO (KG)', 'SACAS EQUIV.', 'CONFERIDO', 'OPERADOR']],
      body: bagRows,
      foot: [['TOTAL PRODUZIDO:', '', `${bags.length} bags`, '', `${totalKgBags.toLocaleString('pt-BR')} kg`, `${totalSacasBags.toLocaleString('pt-BR')} scs`, '', '']],
      footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' }
    });

    currentY = (doc as any).lastAutoTable.finalY + 4;
  }

  // =========================================================================
  // 7. REGISTRO DE PARADAS OPERACIONAIS
  // =========================================================================
  const paradas = registro.paradas || [];
  if (paradas.length > 0 && currentY < 240) {
    const totalMinParadas = paradas.reduce((acc, curr) => acc + (Number(curr.duracaoMinutos) || 0), 0);

    const paradasRows = paradas.map(p => [
      p.data,
      `${p.horaInicio} às ${p.horaTermino}`,
      `${p.duracaoMinutos} min`,
      p.categoria === 'GERAL' ? 'Parada Geral' : 'Rebenefício',
      p.motivo || '-',
      p.colaborador || '-'
    ]);

    autoTable(doc, {
      startY: currentY,
      theme: 'grid',
      styles: { fontSize: 6.5, cellPadding: 1.5 },
      headStyles: { fillColor: [180, 83, 9], textColor: [255, 255, 255], fontStyle: 'bold' }, // amber-700
      head: [['DATA', 'HORÁRIO', 'DURAÇÃO', 'CATEGORIA', 'MOTIVO DA PARADA', 'OPERADOR']],
      body: paradasRows,
      foot: [['TOTAL PARADAS:', `${paradas.length} parada(s)`, `${totalMinParadas} min (${(totalMinParadas / 60).toFixed(1)} h)`, '', '', '']],
      footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' }
    });

    currentY = (doc as any).lastAutoTable.finalY + 4;
  }

  // Se o documento estiver muito próximo do rodapé, avança para nova página para assinaturas
  if (currentY > 245) {
    doc.addPage();
    currentY = 20;
  }

  // =========================================================================
  // 8. ASSINATURAS E RESPONSABILIDADES TÉCNICAS
  // =========================================================================
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('CONFERÊNCIA, RESPONSABILIDADE OPERACIONAL E QUALIDADE:', 14, currentY + 6);

  const signY = currentY + 20;
  doc.setDrawColor(148, 163, 184); // slate-400
  doc.line(14, signY, 70, signY);
  doc.line(78, signY, 134, signY);
  doc.line(142, signY, 196, signY);

  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('OPERADOR RESPONSÁVEL', 25, signY + 3.5);
  doc.text('SUPERVISOR DE OPERAÇÕES', 87, signY + 3.5);
  doc.text('CLASSIFICADOR / PCP', 155, signY + 3.5);

  // Rodapé da Página
  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(6);
    doc.setTextColor(148, 163, 184);
    doc.text(`CAPRI NEXUS • Registro Operacional Digital de Rebenefício • Documento gerado eletronicamente em ${dataEmissao} • Página ${i} de ${pageCount}`, 14, 290);
  }

  // Download do arquivo PDF
  const nomeArquivo = `Boletim_Operacional_Guia_${guia.numeroGuia}_${now.toISOString().split('T')[0]}.pdf`;
  doc.save(nomeArquivo);
};

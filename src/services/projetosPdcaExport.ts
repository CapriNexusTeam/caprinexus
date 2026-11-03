// src/services/projetosPdcaExport.ts
// Serviços Oficiais de Exportação para Excel e PDF do Módulo Projetos e Melhoria Contínua (PDCA)

import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ProjetoPdca,
  AtividadePdca,
  IndicadorPdca,
  MedicaoPdca,
  PDCA_FASES
} from '../types/projetosPdcaTypes';
import {
  calcularResumoProjeto,
  calcularIndicador,
  formatBrDate,
  formatBrNumber,
  getBusinessDateStr
} from './projetosPdcaCalculos';

const JsPDFConstructor: any = (jsPDF as any).default || (jsPDF as any).jsPDF || jsPDF;
const autoTableFn: any = (autoTable as any).default || autoTable;

/**
 * Exporta todos os registros filtrados para uma planilha Excel estruturada e multi-abas.
 */
export function exportarProjetosPdcaExcel(
  projetos: ProjetoPdca[],
  atividades: AtividadePdca[],
  indicadores: IndicadorPdca[],
  medicoes: MedicaoPdca[]
): void {
  const hojeStr = getBusinessDateStr();
  const wb = XLSX.utils.book_new();

  // 1. Aba Projetos
  const projetosData = projetos.map(p => {
    const resumo = calcularResumoProjeto(p, atividades, indicadores, medicoes, hojeStr);
    return {
      'Código': p.codigo,
      'Projeto': p.nome,
      'Área / Setor': p.area,
      'Prioridade': p.prioridade,
      'Responsável Principal': p.responsavelNome,
      'Criador': p.criadorNome,
      'Data Início': formatBrDate(p.dataInicio),
      'Prazo Final': formatBrDate(p.prazoFinal),
      'Status': p.status,
      'Progresso Geral (%)': resumo.percentualTotalConcluido,
      'Fase Atual': resumo.faseAtual,
      'Situação do Prazo': resumo.situacaoPrazo,
      'Atividades Válidas': resumo.atividadesValidasTotal,
      'Atividades Concluídas': resumo.atividadesConcluidasTotal,
      'Atividades Atrasadas': resumo.atividadesAtrasadas,
      'Resultado Metas': resumo.resultadoMetasGeral,
      'Tipo': p.isDemonstrativo ? 'Demonstrativo' : 'Real'
    };
  });
  const wsProjetos = XLSX.utils.json_to_sheet(projetosData);
  XLSX.utils.book_append_sheet(wb, wsProjetos, 'Projetos');

  // 2. Aba Atividades PDCA
  const projMap = new Map(projetos.map(p => [p.id, p]));
  const ativsData = atividades.map(a => {
    const p = projMap.get(a.projetoId);
    return {
      'Projeto Código': p?.codigo || a.projetoCodigo || '-',
      'Projeto Nome': p?.nome || '-',
      'Fase PDCA': a.fase,
      'Descrição da Ação': a.descricao,
      'Responsável': a.responsavelNome,
      'Prioridade': a.prioridade,
      'Data Início': formatBrDate(a.dataInicio),
      'Prazo': formatBrDate(a.prazo),
      'Data Conclusão': formatBrDate(a.dataConclusao),
      'Status': a.status,
      'Como Executar': a.comoExecutar || '-',
      'Tipo': a.isDemonstrativo ? 'Demonstrativo' : 'Real'
    };
  });
  const wsAtivs = XLSX.utils.json_to_sheet(ativsData);
  XLSX.utils.book_append_sheet(wb, wsAtivs, 'Atividades PDCA');

  // 3. Aba Indicadores
  const indicsData = indicadores.map(i => {
    const p = projMap.get(i.projetoId);
    const c = calcularIndicador(i, medicoes, hojeStr);
    return {
      'Projeto Código': p?.codigo || i.projetoCodigo || '-',
      'Projeto Nome': p?.nome || '-',
      'Indicador': i.nome,
      'Sentido': i.sentido,
      'Unidade': i.unidade,
      'Linha de Base': i.linhaDeBase,
      'Meta': i.meta,
      'Frequência': i.frequencia,
      'Responsável': i.responsavelNome,
      'Início Acompanhamento': formatBrDate(i.dataInicioAcompanhamento),
      'Último Valor Medido': c.ultimoValor !== null ? c.ultimoValor : '-',
      'Data Última Medição': formatBrDate(c.dataUltimaMedicao),
      'Variação em Relação à Base': c.variacaoLinhaBase !== null ? c.variacaoLinhaBase : '-',
      'Progresso até a Meta (%)': c.percentualCaminhoMeta !== null ? c.percentualCaminhoMeta : '-',
      'Situação do Resultado': c.situacaoResultado,
      'Próxima Medição Prevista': formatBrDate(c.proximaMedicaoPrevista),
      'Tipo': i.isDemonstrativo ? 'Demonstrativo' : 'Real'
    };
  });
  const wsIndics = XLSX.utils.json_to_sheet(indicsData);
  XLSX.utils.book_append_sheet(wb, wsIndics, 'Indicadores');

  // 4. Aba Medições
  const indMap = new Map(indicadores.map(i => [i.id, i]));
  const medsData = medicoes.map(m => {
    const p = projMap.get(m.projetoId);
    const ind = indMap.get(m.indicadorId);
    return {
      'Projeto Código': p?.codigo || m.projetoCodigo || '-',
      'Indicador': ind?.nome || '-',
      'Unidade': ind?.unidade || '',
      'Data da Medição': formatBrDate(m.dataMedicao),
      'Valor Medido': m.valor,
      'Observações': m.observacoes || '-',
      'Responsável Lançamento': m.autorNome,
      'Data/Hora Registro': m.criadoEm ? m.criadoEm.replace('T', ' ').substring(0, 19) : '-',
      'Tipo': m.isDemonstrativo ? 'Demonstrativo' : 'Real'
    };
  });
  const wsMeds = XLSX.utils.json_to_sheet(medsData);
  XLSX.utils.book_append_sheet(wb, wsMeds, 'Medições');

  // Download do arquivo
  const fileName = `Projetos_PDCA_Caprinexus_${hojeStr}.xlsx`;
  XLSX.writeFile(wb, fileName);
}

/**
 * Gera e realiza o download do dossiê PDF completo de um projeto específico.
 */
export async function exportarProjetoPdf(
  projeto: ProjetoPdca,
  atividades: AtividadePdca[],
  indicadores: IndicadorPdca[],
  medicoes: MedicaoPdca[]
): Promise<void> {
  const hojeStr = getBusinessDateStr();
  const resumo = calcularResumoProjeto(projeto, atividades, indicadores, medicoes, hojeStr);

  const doc = new JsPDFConstructor({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let cursorY = 16;

  // Cabeçalho Corporativo
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(14, cursorY, pageWidth - 28, 22, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('CAPRINEXUS — SISTEMA DE GESTÃO INTEGRADA', 20, cursorY + 8);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225); // slate-300
  doc.text('Dossiê Metodológico de Projeto e Melhoria Contínua (PDCA)', 20, cursorY + 15);

  const dataEmissaoStr = `Emissão: ${formatBrDate(hojeStr)}`;
  doc.text(dataEmissaoStr, pageWidth - 20 - doc.getTextWidth(dataEmissaoStr), cursorY + 15);

  cursorY += 28;

  // Tarja de Demonstrativo se aplicável
  if (projeto.isDemonstrativo) {
    doc.setFillColor(245, 158, 11); // amber-500
    doc.rect(14, cursorY, pageWidth - 28, 8, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('PROJETO DEMONSTRATIVO — REGISTRO ILUSTRATIVO PARA ORIENTAÇÃO DA EQUIPE', 20, cursorY + 5.5);
    cursorY += 12;
  }

  // Seção 1: Dados do Projeto
  doc.setFillColor(241, 245, 249); // slate-100
  doc.rect(14, cursorY, pageWidth - 28, 7, 'F');
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`1. IDENTIFICAÇÃO DO PROJETO [${projeto.codigo}]`, 18, cursorY + 5);
  cursorY += 10;

  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);

  // Linha 1: Nome
  doc.setFont('helvetica', 'bold');
  doc.text('Nome do Projeto:', 16, cursorY);
  doc.setFont('helvetica', 'normal');
  doc.text(projeto.nome, 48, cursorY);
  cursorY += 6;

  // Linha 2: Área, Prioridade, Status
  doc.setFont('helvetica', 'bold');
  doc.text('Área/Setor:', 16, cursorY);
  doc.setFont('helvetica', 'normal');
  doc.text(projeto.area, 36, cursorY);

  doc.setFont('helvetica', 'bold');
  doc.text('Prioridade:', 85, cursorY);
  doc.setFont('helvetica', 'normal');
  doc.text(projeto.prioridade, 104, cursorY);

  doc.setFont('helvetica', 'bold');
  doc.text('Situação:', 140, cursorY);
  doc.setFont('helvetica', 'normal');
  doc.text(`${projeto.status} (${resumo.situacaoPrazo})`, 156, cursorY);
  cursorY += 6;

  // Linha 3: Responsável, Criador
  doc.setFont('helvetica', 'bold');
  doc.text('Responsável:', 16, cursorY);
  doc.setFont('helvetica', 'normal');
  doc.text(projeto.responsavelNome, 40, cursorY);

  doc.setFont('helvetica', 'bold');
  doc.text('Criador:', 110, cursorY);
  doc.setFont('helvetica', 'normal');
  doc.text(projeto.criadorNome, 126, cursorY);
  cursorY += 6;

  // Linha 4: Datas
  doc.setFont('helvetica', 'bold');
  doc.text('Data de Início:', 16, cursorY);
  doc.setFont('helvetica', 'normal');
  doc.text(formatBrDate(projeto.dataInicio), 42, cursorY);

  doc.setFont('helvetica', 'bold');
  doc.text('Prazo Final:', 85, cursorY);
  doc.setFont('helvetica', 'normal');
  doc.text(formatBrDate(projeto.prazoFinal), 106, cursorY);

  if (projeto.dataConclusao) {
    doc.setFont('helvetica', 'bold');
    doc.text('Conclusão:', 140, cursorY);
    doc.setFont('helvetica', 'normal');
    doc.text(formatBrDate(projeto.dataConclusao), 160, cursorY);
  }
  cursorY += 8;

  // Problema e Objetivo
  if (projeto.descricaoProblema) {
    doc.setFont('helvetica', 'bold');
    doc.text('Descrição do Problema / Oportunidade:', 16, cursorY);
    cursorY += 5;
    doc.setFont('helvetica', 'normal');
    const splitProb = doc.splitTextToSize(projeto.descricaoProblema, pageWidth - 32);
    doc.text(splitProb, 16, cursorY);
    cursorY += splitProb.length * 4.5 + 3;
  }

  if (projeto.objetivo) {
    doc.setFont('helvetica', 'bold');
    doc.text('Objetivo Declarado:', 16, cursorY);
    cursorY += 5;
    doc.setFont('helvetica', 'normal');
    const splitObj = doc.splitTextToSize(projeto.objetivo, pageWidth - 32);
    doc.text(splitObj, 16, cursorY);
    cursorY += splitObj.length * 4.5 + 4;
  }

  // Seção 2: Progresso do Ciclo PDCA
  doc.setFillColor(241, 245, 249);
  doc.rect(14, cursorY, pageWidth - 28, 7, 'F');
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`2. PROGRESSO METODOLÓGICO PDCA — CONCLUÍDO: ${resumo.percentualTotalConcluido}%`, 18, cursorY + 5);
  cursorY += 9;

  // Tabela de resumo por fase
  const fasesTableData = PDCA_FASES.map(f => {
    const rf = resumo.percentualPorFase[f.key];
    return [
      f.nomeCompleto,
      String(rf.totalValidas),
      String(rf.totalConcluidas),
      rf.percentual === null ? 'Sem atividades' : `${rf.percentual}%`
    ];
  });

  autoTableFn(doc, {
    startY: cursorY,
    head: [['Fase Metodológica', 'Atividades Válidas', 'Concluídas', 'Percentual Concluído']],
    body: fasesTableData,
    theme: 'striped',
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2 },
    margin: { left: 14, right: 14 },
    didDrawPage: (data: any) => {
      cursorY = data.cursor.y + 8;
    }
  });

  cursorY += 4;

  // Seção 3: Atividades PDCA
  doc.setFillColor(241, 245, 249);
  doc.rect(14, cursorY, pageWidth - 28, 7, 'F');
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('3. CRONOGRAMA DE ATIVIDADES E AÇÕES', 18, cursorY + 5);
  cursorY += 9;

  const ativsDoProjeto = atividades.filter(a => a.projetoId === projeto.id);
  const ativsTableRows = ativsDoProjeto.map(a => [
    a.fase,
    a.descricao,
    a.responsavelNome,
    formatBrDate(a.prazo),
    a.dataConclusao ? formatBrDate(a.dataConclusao) : '-',
    a.status
  ]);

  if (ativsTableRows.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Nenhuma atividade cadastrada para este projeto.', 18, cursorY + 4);
    cursorY += 10;
  } else {
    autoTableFn(doc, {
      startY: cursorY,
      head: [['Fase', 'Ação / Atividade', 'Responsável', 'Prazo', 'Conclusão', 'Status']],
      body: ativsTableRows,
      theme: 'grid',
      headStyles: { fillColor: [51, 65, 85], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
      styles: { fontSize: 7.5, cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 14, halign: 'center' },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 32 },
        3: { cellWidth: 20, halign: 'center' },
        4: { cellWidth: 20, halign: 'center' },
        5: { cellWidth: 24, halign: 'center' }
      },
      margin: { left: 14, right: 14 },
      didDrawPage: (data: any) => {
        cursorY = data.cursor.y + 8;
      }
    });
  }

  // Verifica espaço na página ou pula se necessário
  if (cursorY > pageHeight - 60) {
    doc.addPage();
    cursorY = 16;
  }

  // Seção 4: Indicadores de Resultado
  doc.setFillColor(241, 245, 249);
  doc.rect(14, cursorY, pageWidth - 28, 7, 'F');
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('4. INDICADORES DE RESULTADO E METAS', 18, cursorY + 5);
  cursorY += 9;

  const indicsDoProjeto = indicadores.filter(i => i.projetoId === projeto.id);
  const indicsTableRows = indicsDoProjeto.map(i => {
    const c = calcularIndicador(i, medicoes, hojeStr);
    return [
      i.nome,
      i.sentido,
      `${formatBrNumber(i.linhaDeBase)} ${i.unidade}`,
      `${formatBrNumber(i.meta)} ${i.unidade}`,
      c.ultimoValor !== null ? `${formatBrNumber(c.ultimoValor)} ${i.unidade}` : 'Sem medição',
      c.percentualCaminhoMeta !== null ? `${c.percentualCaminhoMeta}%` : '-',
      c.situacaoResultado
    ];
  });

  autoTableFn(doc, {
    startY: cursorY,
    head: [['Indicador', 'Sentido', 'Base', 'Meta', 'Último Valor', 'Progresso', 'Situação']],
    body: indicsTableRows,
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { fontSize: 7.5, cellPadding: 2 },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { cellWidth: 24 },
      2: { cellWidth: 20, halign: 'right' },
      3: { cellWidth: 20, halign: 'right' },
      4: { cellWidth: 24, halign: 'right' },
      5: { cellWidth: 20, halign: 'center' },
      6: { cellWidth: 26, halign: 'center' }
    },
    margin: { left: 14, right: 14 },
    didDrawPage: (data: any) => {
      cursorY = data.cursor.y + 8;
    }
  });

  // Rodapé em todas as páginas
  const totalPages = (doc.internal as any).getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184); // slate-400
    doc.setDrawColor(226, 232, 240);
    doc.line(14, pageHeight - 12, pageWidth - 14, pageHeight - 12);
    doc.text(`Caprinexus SGQ — Módulo Projetos e Melhoria Contínua • ${projeto.codigo}`, 16, pageHeight - 7);
    const pageStr = `Página ${p} de ${totalPages}`;
    doc.text(pageStr, pageWidth - 16 - doc.getTextWidth(pageStr), pageHeight - 7);
  }

  const cleanName = projeto.nome.replace(/[^a-zA-Z0-9_\-]/g, '_').substring(0, 30);
  doc.save(`Dossie_${projeto.codigo}_${cleanName}.pdf`);
}


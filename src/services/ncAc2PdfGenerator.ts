// src/services/ncAc2PdfGenerator.ts
// Gerador Oficial de Dossiê PDF da NC/AC 2 Integrada (Caprinexus SGQ)
// Formatação fidedigna conforme normas e padrões técnicos do SGQ / ISO 9001

import jsPDF from 'jspdf';
import autoTable, { RowInput } from 'jspdf-autotable';
import html2canvas from 'html2canvas';

const JsPDFConstructor: any = (jsPDF as any).default || (jsPDF as any).jsPDF || jsPDF;
const autoTableFn: any = (autoTable as any).default || autoTable;
const safeHtml2Canvas: any = (html2canvas as any)?.default || html2canvas;
import { NcAc2Record } from '../types/ncAc2Types';
import {
  formatLocalDateBr,
  formatDateTimeBr,
  calcularProximaEntrega,
  getExigenciasCriticidade,
  obterIdentificacaoAnalisePorques,
  formatNcAc2TipoLabel,
  formatNcAc2DisplayId,
  carregarNcAc2FotoCompleta,
  isCausaRaizConfirmada
} from './ncAc2Data';

/**
 * Converte dataUrl de imagem para formato compatível com jsPDF (JPEG ou PNG),
 * convertendo WEBP e outros formatos via Canvas no navegador se necessário.
 */
async function normalizarDataUrlParaJsPdf(dataUrl?: string): Promise<{ dataUrl?: string; format: 'JPEG' | 'PNG' }> {
  if (!dataUrl || !dataUrl.startsWith('data:image')) {
    return { dataUrl, format: 'JPEG' };
  }

  if (dataUrl.includes('image/png')) {
    return { dataUrl, format: 'PNG' };
  }
  if (dataUrl.includes('image/jpeg') || dataUrl.includes('image/jpg')) {
    return { dataUrl, format: 'JPEG' };
  }

  if (typeof Image !== 'undefined' && typeof document !== 'undefined') {
    try {
      const converted = await new Promise<string>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth || img.width;
            canvas.height = img.naturalHeight || img.height;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0);
              resolve(canvas.toDataURL('image/jpeg', 0.92));
              return;
            }
          } catch (_) { }
          resolve(dataUrl);
        };
        img.onerror = () => resolve(dataUrl);
        img.src = dataUrl;
      });
      return { dataUrl: converted, format: 'JPEG' };
    } catch (_) {
      return { dataUrl, format: 'JPEG' };
    }
  }

  return { dataUrl, format: 'JPEG' };
}

/**
 * Gera o documento jsPDF multipáginas completo e oficial do Relatório de Não Conformidade / Oportunidade de Melhoria.
 * Layout configurado em formato horizontal (paisagem) para máxima legibilidade sem cortes.
 */
export async function generateNcAc2DossiePdf(record: NcAc2Record): Promise<jsPDF> {
  const doc = new JsPDFConstructor({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });
  const pageWidth = doc.internal.pageSize.getWidth(); // 297mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 210mm
  const margin = 10;
  const contentWidth = pageWidth - (margin * 2); // 277mm
  const isOM =
    record.tipo === 'OM' ||
    record.tipoRegistro === 'OM' ||
    String(record.id || '').toUpperCase().startsWith('OM') ||
    String(record.numRegistro || '').toUpperCase().startsWith('OM');
  const displayCode = formatNcAc2DisplayId(record.numRegistro, isOM ? 'OM' : record.tipo);

  let currentY = margin;
  const renderedHeaderPages = new Set<number>();

  const drawHeaderBannerForPage = (pageNum: number, isFirstPage: boolean) => {
    if (renderedHeaderPages.has(pageNum)) return;
    renderedHeaderPages.add(pageNum);

    doc.setPage(pageNum);

    const bannerY = margin;
    const bannerH = isFirstPage ? 20 : 13;

    // Top banner slate-900
    doc.setFillColor(15, 23, 42);
    doc.rect(margin, bannerY, contentWidth, bannerH, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isFirstPage ? 12 : 9.5);
    doc.text(
      isOM ? 'CAPRINEXUS  |  GESTÃO DE OPORTUNIDADES DE MELHORIA' : 'CAPRINEXUS  |  SISTEMA DE GESTÃO DA QUALIDADE',
      margin + 4,
      bannerY + (isFirstPage ? 6.5 : 5.5)
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(isFirstPage ? 8 : 7);
    doc.setTextColor(203, 213, 225); // slate-300
    const subtitle = isFirstPage
      ? (isOM ? 'Relatório Oficial de Oportunidade de Melhoria (SGQ)' : 'Relatório Oficial da Ocorrência SGQ (Tratamento Sistemático de Não Conformidade)')
      : `${isOM ? 'Relatório de OM' : 'Relatório de NC'} ${record.numRegistro || ''} - Continuação`;
    doc.text(subtitle, margin + 4, bannerY + (isFirstPage ? 13 : 9.5));

    // Right tag: Registro e Auditoria
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isFirstPage ? 10.5 : 8.5);
    doc.setTextColor(52, 211, 153); // emerald-400
    doc.text(displayCode || record.numRegistro || (isOM ? 'OM' : 'NC/AC'), pageWidth - margin - 4, bannerY + (isFirstPage ? 6.5 : 5.5), { align: 'right' });
  };

  const drawSectionContinuation = (title: string, stepNumber: string) => {
    doc.setFillColor(241, 245, 249); // slate-100
    doc.rect(margin, 29, contentWidth, 6, 'F');

    doc.setFillColor(16, 185, 129); // emerald-500
    doc.rect(margin, 29, 3, 6, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42); // slate-900
    doc.text(`${stepNumber}. ${title.toUpperCase()} (CONTINUAÇÃO)`, margin + 5, 29 + 4.2);
  };

  const checkPageBreak = (neededHeight: number) => {
    if (currentY + neededHeight > pageHeight - 16) {
      doc.addPage();
      const newPage = doc.internal.pages.length - 1;
      drawHeaderBannerForPage(newPage, false);
      currentY = 30;
    }
  };

  const drawSectionHeader = (title: string, stepNumber: string, minContentHeight: number = 14) => {
    checkPageBreak(minContentHeight + 8);

    doc.setFillColor(241, 245, 249); // slate-100
    doc.rect(margin, currentY, contentWidth, 6.5, 'F');

    doc.setFillColor(16, 185, 129); // emerald-500
    doc.rect(margin, currentY, 3, 6.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42); // slate-900
    doc.text(`${stepNumber}. ${title.toUpperCase()}`, margin + 5, currentY + 4.6);

    currentY += 8;
  };

  const renderAutoTable = (
    options: any,
    sectionContext?: { title: string; stepNumber: string }
  ) => {
    const userDidDrawPage = options.didDrawPage;
    const effectiveTop = sectionContext ? 37 : 30;

    const mergedOptions = {
      ...options,
      margin: {
        top: effectiveTop,
        bottom: 16,
        left: margin,
        right: margin,
        ...(options.margin || {})
      },
      didDrawPage: (data: any) => {
        drawHeaderBannerForPage(data.pageNumber, data.pageNumber === 1);
        if (data.pageCount > 1 && sectionContext) {
          drawSectionContinuation(sectionContext.title, sectionContext.stepNumber);
        }
        if (typeof userDidDrawPage === 'function') {
          userDidDrawPage(data);
        }
      }
    };

    autoTableFn(doc, mergedOptions);
    currentY = (doc as any).lastAutoTable.finalY + 3;
  };

  // --- PRIMEIRA PÁGINA: BANNER INICIAL ---
  drawHeaderBannerForPage(1, true);
  currentY = margin + 23;

  // Status e Resumo Rápido
  const statusStr = record.status || (record.workflowStage === 'encerrada' ? 'ENCERRADA' : 'ABERTA');
  const gravidadeStr = record.gravidade || 'Média';
  const tipoStr = formatNcAc2TipoLabel(isOM ? 'OM' : record.tipo);
  const foiReclassificadaParaOM = isOM && record.tipoOriginal === 'NC';

  const resumoBody: RowInput[] = [
    [
      { content: `${isOM ? 'Título da Proposta:' : 'Título da Ocorrência:'} ${record.titulo || record.descricaoDesvio?.slice(0, 70) || '-'}`, colSpan: 3, styles: { fontStyle: 'bold', fontSize: 9, textColor: [15, 23, 42] } },
      { content: `Status: ${statusStr}`, styles: { fontStyle: 'bold', halign: 'right', fontSize: 9, textColor: statusStr === 'ENCERRADA' ? [16, 185, 129] : [225, 29, 72] } }
    ],
    [
      `Tipo: ${tipoStr}`,
      `${isOM ? 'Prioridade:' : 'Criticidade:'} ${gravidadeStr}`,
      `Data de Abertura: ${formatLocalDateBr(record.dataAbertura)}`,
      `Data do Ocorrido: ${formatLocalDateBr(record.dataOcorrido || record.dataAbertura)}`
    ]
  ];

  if (foiReclassificadaParaOM) {
    const origCode = formatNcAc2DisplayId(record.numRegistro, 'NC');
    const dataReclassStr = record.reclassificadoEm ? formatDateTimeBr(record.reclassificadoEm) : '-';
    resumoBody.push([
      {
        content: `Nota de Reclassificação: Aberto originalmente como Não Conformidade (${origCode}) e alterado para Oportunidade de Melhoria (${displayCode}) por ${record.reclassificadoPor || 'Usuário'} em ${dataReclassStr}. Motivo: ${record.motivoReclassificacao || 'Não informado'}. Numeração e ordem preservadas.`,
        colSpan: 4,
        styles: { fontStyle: 'italic', fontSize: 7.5, textColor: [49, 46, 129], fillColor: [238, 242, 255] }
      }
    ]);
  }

  renderAutoTable({
    startY: currentY,
    theme: 'plain',
    body: resumoBody,
    styles: { fontSize: 8, cellPadding: 1.5, textColor: [51, 65, 85] }
  });

  currentY += 1;

  // =========================================================================
  // SEÇÃO 1: ABERTURA DO DESVIO OU IDENTIFICAÇÃO DA MELHORIA
  // =========================================================================
  drawSectionHeader(isOM ? 'Identificação da Proposta de Melhoria' : 'Abertura do Desvio e Contenção Imediata', '1', 22);

  const aberturaData: RowInput[] = [
    [
      { content: 'Emitente:', styles: { fontStyle: 'bold', cellWidth: 38 } },
      { content: record.emitente || 'Não informado', styles: { cellWidth: 95 } },
      { content: 'Setor Emitente:', styles: { fontStyle: 'bold', cellWidth: 44 } },
      { content: record.setorEmitente || record.departamento || 'Não informado', styles: { cellWidth: 100 } }
    ],
    [
      { content: 'Origem:', styles: { fontStyle: 'bold' } },
      { content: `${record.origem || 'Interno'}${record.origemEmpresa ? ` (${record.origemEmpresa})` : ''}` },
      { content: 'Setor Destinatário:', styles: { fontStyle: 'bold' } },
      { content: record.setorDestino || record.departamento || 'Não informado' }
    ],
    [
      { content: 'Local / Área:', styles: { fontStyle: 'bold' } },
      { content: record.localOcorrido || record.localEspecifico || record.onde || 'Não informado' },
      { content: 'Atividade:', styles: { fontStyle: 'bold' } },
      { content: record.atividade || 'Não informada' }
    ],
    [
      { content: 'Lote / Safra:', styles: { fontStyle: 'bold' } },
      { content: record.lote || '-' },
      { content: isOM ? 'Volume / Escopo Aplicável:' : 'Quantidade Afetada:', styles: { fontStyle: 'bold' } },
      { content: record.quantidade || record.quantidadeLoteAfetado || '-' }
    ],
    [
      { content: isOM ? 'Disposição / Destino:' : 'Disposição do Lote:', styles: { fontStyle: 'bold' } },
      { content: `${record.disposicao || 'Não informada'}${record.disposicaoOutros ? ` (${record.disposicaoOutros})` : ''}` },
      { content: 'Equipamento / Tag:', styles: { fontStyle: 'bold' } },
      { content: record.equipamentoTag ? `${record.equipamentoTag} - ${record.equipamentoNome || ''}` : 'Não vinculado a máquina' }
    ]
  ];

  renderAutoTable({
    startY: currentY,
    body: aberturaData,
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2, textColor: [30, 41, 59], lineColor: [226, 232, 240] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    rowPageBreak: 'avoid'
  }, { title: isOM ? 'Identificação da Proposta de Melhoria' : 'Abertura do Desvio e Contenção Imediata', stepNumber: '1' });

  // Descrição do Desvio / Oportunidade e Contenção / Ação Inicial
  checkPageBreak(22);
  const desvioContencaoBody: RowInput[] = [
    [
      {
        content: isOM ? 'Descrição Detalhada da Oportunidade de Melhoria:' : 'Descrição Detalhada do Desvio:',
        styles: { fontStyle: 'bold', cellWidth: 55, fillColor: [241, 245, 249] }
      },
      { content: record.descricaoDesvio || (isOM ? 'Sem descrição da proposta cadastrada.' : 'Sem descrição cadastrada.'), styles: { textColor: [15, 23, 42] } }
    ],
    [
      {
        content: isOM ? 'Ação Inicial da Proposta:' : 'Ação Imediata de Contenção:',
        styles: { fontStyle: 'bold', fillColor: isOM ? [240, 253, 244] : [254, 242, 242] }
      },
      { content: record.acaoImediataContencao || (isOM ? 'Nenhuma ação inicial registrada.' : 'Nenhuma ação imediata registrada.'), styles: { textColor: [15, 23, 42] } }
    ]
  ];

  if (record.impactoCusto) {
    desvioContencaoBody.push([
      {
        content: isOM ? 'Investimento / Payback Previsto:' : 'Impacto Financeiro / Custo:',
        styles: { fontStyle: 'bold', fillColor: [241, 245, 249] }
      },
      { content: record.impactoCusto, styles: { textColor: [15, 23, 42] } }
    ]);
  }

  renderAutoTable({
    startY: currentY,
    theme: 'grid',
    body: desvioContencaoBody,
    styles: { fontSize: 7.5, cellPadding: 2.2, lineColor: [226, 232, 240] },
    rowPageBreak: 'avoid'
  }, { title: isOM ? 'Identificação da Proposta de Melhoria' : 'Abertura do Desvio e Contenção Imediata', stepNumber: '1' });

  // Fotos e Evidências Anexadas
  const fotosEvidencias = (record.evidencias || []).filter(e =>
    e.dataUrl?.startsWith('data:image') ||
    e.thumbnailUrl?.startsWith('data:image') ||
    e.urlOuDescricao?.startsWith('data:image') ||
    e.storagePath ||
    e.nomeArquivo
  );

  if (fotosEvidencias.length > 0 || record.evidenciasAnexo) {
    checkPageBreak(20);

    const evidenciaHeader: RowInput[] = [
      [
        {
          content: `Fotos e Evidências Anexadas (${fotosEvidencias.length} foto${fotosEvidencias.length === 1 ? '' : 's'} registrada${fotosEvidencias.length === 1 ? '' : 's'}):`,
          styles: { fontStyle: 'bold', fillColor: [241, 245, 249], textColor: [15, 23, 42] }
        }
      ]
    ];

    if (record.evidenciasAnexo) {
      evidenciaHeader.push([
        {
          content: `Link Externo de Evidências: ${record.evidenciasAnexo}`,
          styles: { textColor: [5, 150, 105], fontStyle: 'bold' }
        }
      ]);
    }

    renderAutoTable({
      startY: currentY,
      theme: 'grid',
      body: evidenciaHeader,
      styles: { fontSize: 7.5, cellPadding: 1.8, lineColor: [226, 232, 240] },
      rowPageBreak: 'avoid'
    });

    const fotosCarregadas = await Promise.all(
      fotosEvidencias.map(async (foto) => {
        const resultado = await carregarNcAc2FotoCompleta(foto, record.id || record.numRegistro);
        return {
          foto,
          dataUrl: resultado.dataUrl,
          isFull: resultado.isFull,
          mensagem: resultado.mensagem
        };
      })
    );

    for (let i = 0; i < fotosCarregadas.length; i++) {
      const { foto, dataUrl: imgData, isFull: isFullRes, mensagem: avisoResolucao } = fotosCarregadas[i];

      const boxX = margin;
      const boxW = contentWidth;
      const hasDesc = Boolean(foto.descricao && foto.descricao.trim());
      const boxH = hasDesc ? 49 : 44;

      checkPageBreak(boxH + 2.5);

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(boxX, currentY, boxW, boxH, 2, 2, 'FD');

      const containerX = boxX + 3.5;
      const containerY = currentY + 3.5;
      const containerW = 58;
      const containerH = boxH - 7;

      doc.setFillColor(241, 245, 249);
      doc.setDrawColor(203, 213, 225);
      doc.rect(containerX, containerY, containerW, containerH, 'FD');

      if (imgData) {
        try {
          let origW = 4;
          let origH = 3;
          let format: 'JPEG' | 'PNG' = imgData.includes('image/png') ? 'PNG' : 'JPEG';

          try {
            const props = (doc as any).getImageProperties(imgData);
            if (props && props.width > 0 && props.height > 0) {
              origW = props.width;
              origH = props.height;
              if (props.fileType === 'PNG' || props.fileType === 'JPEG') {
                format = props.fileType;
              }
            }
          } catch (_) { }

          const aspect = origW / origH;
          const containerAspect = containerW / containerH;
          let renderW = containerW;
          let renderH = containerH;

          if (aspect > containerAspect) {
            renderW = containerW;
            renderH = containerW / aspect;
          } else {
            renderH = containerH;
            renderW = containerH * aspect;
          }

          const offsetX = (containerW - renderW) / 2;
          const offsetY = (containerH - renderH) / 2;

          doc.addImage(
            imgData,
            format,
            containerX + offsetX,
            containerY + offsetY,
            renderW,
            renderH,
            undefined,
            'FAST'
          );
        } catch (_) {
          doc.setFontSize(7);
          doc.setTextColor(100, 116, 139);
          doc.text('[Erro ao renderizar imagem]', containerX + 11, containerY + (containerH / 2));
        }
      } else {
        doc.setFontSize(7);
        doc.setTextColor(225, 29, 72);
        doc.text('[Arquivo indisponível]', containerX + 13, containerY + (containerH / 2));
      }

      const textX = containerX + containerW + 4;
      let textY = currentY + 7;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      const etapaLabel = foto.etapa === 'plano_5w2h' ? ' [Ação 5W2H]' : foto.etapa === 'validacao_eficacia' ? ' [Eficácia]' : foto.etapa === 'analise_causa' ? ' [Investigação]' : '';
      const tituloFoto = doc.splitTextToSize(`Foto ${i + 1}: ${foto.nomeArquivo || 'Evidência Fotográfica'}${etapaLabel}`, boxW - 68);
      doc.text(tituloFoto.slice(0, 1), textX, textY);

      textY += 4.8;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text(`Registrada por: ${foto.autor || record.emitente || '-'}`, textX, textY);

      textY += 4.5;
      const dtInfo = formatDateTimeBr(foto.dataHora);
      doc.text(`${dtInfo.label}: ${dtInfo.text}`, textX, textY);

      textY += 4.5;
      if (isFullRes) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(16, 185, 129);
        doc.text('Resolução: Alta Resolução (Original Persistida)', textX, textY);
      } else if (imgData) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(225, 29, 72);
        doc.text('Aviso: Miniatura (baixa resolução) - Alta resolução indisponível no servidor', textX, textY);
      } else {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(225, 29, 72);
        doc.text(`Falha: ${avisoResolucao || 'Arquivo não encontrado'}`, textX, textY);
      }

      if (hasDesc) {
        textY += 4.5;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.2);
        doc.setTextColor(15, 23, 42);
        doc.text('Descrição / Observações:', textX, textY);

        textY += 3.8;
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7.2);
        doc.setTextColor(51, 65, 85);
        const descLines = doc.splitTextToSize(foto.descricao!.trim(), boxW - 70);
        doc.text(descLines.slice(0, 2), textX, textY);
      }

      currentY += boxH + 2.5;
    }
  }

  currentY += 1.5;

  // =========================================================================
  // SEÇÃO 2: CONDUÇÃO E ATRIBUIÇÃO
  // =========================================================================
  drawSectionHeader(isOM ? 'Condução e Atribuição da Melhoria' : 'Condução e Atribuição da Tratativa', '2', 26);

  const isEncerrada = record.status === 'ENCERRADA' || record.workflowStage === 'encerrada';
  const liderConducao = record.responsavelTratamento || record.responsavelEtapaAtual || record.responsavelInicial || (isEncerrada ? 'Conduzida e concluída' : 'Pendente');

  let atribuicaoConfirmadaStr = record.atribuicaoConfirmada ? 'Confirmada pela liderança' : 'Aguardando confirmação da liderança';
  if (isEncerrada) {
    if (record.dispensaInvestigacao || record.dispensaEficacia || (record as any).tratamentoSimplificado) {
      atribuicaoConfirmadaStr = 'Tratamento simplificado concluído';
    } else {
      atribuicaoConfirmadaStr = record.atribuicaoConfirmada ? 'Confirmada pela liderança' : 'Condução finalizada';
    }
  }

  // Prazo da Etapa Atual: se encerrada, exibir conclusão sem manter prazo em aberto
  let prazoEtapaTexto = formatLocalDateBr(record.prazoEtapaAtual || record.prazoInicial);
  if (isEncerrada) {
    prazoEtapaTexto = record.dataEncerramento ? `Concluído em ${formatLocalDateBr(record.dataEncerramento)}` : 'Concluído';
  }

  const proximaEntregaTexto = isEncerrada
    ? (isOM ? 'Oportunidade de melhoria concluída (Sem pendências)' : 'Ocorrência concluída e encerrada (Sem pendências)')
    : (calcularProximaEntrega ? calcularProximaEntrega(record) : (record.proximaEntrega || 'Em condução'));

  const atribuicaoBody: RowInput[] = [
    [
      { content: 'Liderança Responsável:', styles: { fontStyle: 'bold', cellWidth: 45 } },
      { content: liderConducao, styles: { cellWidth: 90 } },
      { content: 'Status da Atribuição:', styles: { fontStyle: 'bold', cellWidth: 45 } },
      { content: atribuicaoConfirmadaStr, styles: { cellWidth: 97 } }
    ],
    [
      { content: 'Prazo da Etapa Atual:', styles: { fontStyle: 'bold' } },
      { content: prazoEtapaTexto },
      { content: 'Próxima Entrega SGQ:', styles: { fontStyle: 'bold' } },
      { content: proximaEntregaTexto }
    ]
  ];

  renderAutoTable({
    startY: currentY,
    theme: 'grid',
    body: atribuicaoBody,
    styles: { fontSize: 7.5, cellPadding: 2, textColor: [30, 41, 59], lineColor: [226, 232, 240] },
    rowPageBreak: 'avoid'
  }, { title: isOM ? 'Condução e Atribuição da Melhoria' : 'Condução e Atribuição da Tratativa', stepNumber: '2' });

  // Histórico de Passagens de Bastão
  if (record.historicoPassagens && record.historicoPassagens.length > 0) {
    renderAutoTable({
      startY: currentY,
      head: [['Data e Hora', 'De', 'Para', 'Área', 'Motivo da Transferência']],
      body: record.historicoPassagens.map(p => [
        p.dataHora ? new Date(p.dataHora).toLocaleString('pt-BR') : '-',
        p.de || '-',
        p.para || '-',
        p.area || '-',
        p.motivo || '-'
      ]),
      theme: 'grid',
      headStyles: { fillColor: [51, 65, 85], fontSize: 7, textColor: [255, 255, 255] },
      styles: { fontSize: 7, cellPadding: 1.8, lineColor: [226, 232, 240] },
      showHead: 'everyPage',
      rowPageBreak: 'avoid'
    }, { title: isOM ? 'Condução e Atribuição da Melhoria' : 'Condução e Atribuição da Tratativa', stepNumber: '2' });
  }

  // =========================================================================
  // SEÇÃO 3: INVESTIGAÇÃO E ANÁLISE DE CAUSA RAIZ / ANÁLISE DA OPORTUNIDADE
  // =========================================================================
  drawSectionHeader(isOM ? 'Análise da Oportunidade e Causa Fundamental' : 'Investigação e Análise de Causa Raiz', '3', 28);

  const ish = record.ishikawa || {} as any;
  const causasConfirmadasList = ish.causasConfirmadas || [];
  const dimensoes6M: { nome: string; itens: any[] }[] = [
    { nome: 'Método', itens: ish.metodo || [] },
    { nome: 'Máquina', itens: ish.maquina || [] },
    { nome: 'Mão de Obra', itens: ish.maoDeObra || [] },
    { nome: 'Material', itens: ish.material || [] },
    { nome: 'Medição', itens: ish.medicao || [] },
    { nome: 'Meio Ambiente', itens: ish.meioAmbiente || [] }
  ];

  const tabela6MRows: any[] = [];
  const causasProcessadas = new Set<string>();

  dimensoes6M.forEach(dim => {
    if (dim.itens && dim.itens.length > 0) {
      dim.itens.forEach((item: any) => {
        const texto = typeof item === 'string' ? item : (item.hipotese || item.descricaoCausa || item.texto || '');
        if (!texto || !texto.trim()) return;

        const confirmadaObj = causasConfirmadasList.find((cc: any) =>
          (cc.descricaoCausa && cc.descricaoCausa.toLowerCase() === texto.toLowerCase() && cc.categoria === dim.nome) ||
          (cc.hipotese && cc.hipotese.toLowerCase() === texto.toLowerCase() && cc.categoria === dim.nome) ||
          (cc.descricaoCausa && cc.descricaoCausa.toLowerCase() === texto.toLowerCase())
        );

        const isConfirmada = Boolean(confirmadaObj || (typeof item === 'object' && item.confirmada));
        let evidencia = '-';
        if (confirmadaObj) {
          evidencia = confirmadaObj.evidenciaComprobatoria || confirmadaObj.evidenciaOuJustificativa || (isOM ? 'Evidência confirmada da melhoria' : 'Evidência confirmada no sistema');
        } else if (typeof item === 'object') {
          evidencia = item.evidenciaConfirmacao || item.evidenciaDescarte || item.evidenciaComprobatoria || '-';
        }

        const statusDesc = isConfirmada
          ? (isOM ? 'Oportunidade Confirmada' : 'Causa Confirmada')
          : (record.status === 'ENCERRADA' || record.status === 'EM EXECUÇÃO' || record.status === 'AGUARDANDO EFICÁCIA'
            ? (isOM ? 'Ideia Não Priorizada' : 'Hipótese Não Confirmada')
            : (isOM ? 'Em Análise / Descartada' : 'Em Análise / Descartada'));

        tabela6MRows.push([
          dim.nome,
          texto,
          statusDesc,
          evidencia
        ]);

        causasProcessadas.add(`${dim.nome}::${texto.toLowerCase()}`);
      });
    }
  });

  causasConfirmadasList.forEach((cc: any) => {
    const texto = cc.descricaoCausa || cc.hipotese;
    if (!texto) return;
    const cat = cc.categoria || 'Método';
    const key = `${cat}::${texto.toLowerCase()}`;
    if (!causasProcessadas.has(key)) {
      tabela6MRows.push([
        cat,
        texto,
        isOM ? 'Oportunidade Confirmada' : 'Causa Confirmada',
        cc.evidenciaComprobatoria || cc.evidenciaOuJustificativa || (isOM ? 'Evidência confirmada da melhoria' : 'Evidência confirmada no sistema')
      ]);
      causasProcessadas.add(key);
    }
  });

  if (tabela6MRows.length > 0) {
    renderAutoTable({
      startY: currentY,
      head: [[isOM ? 'Dimensão Operacional' : 'Dimensão 6M', isOM ? 'Hipótese / Oportunidade Levantada' : 'Hipótese Levantada', 'Status', isOM ? 'Evidência / Justificativa da Melhoria' : 'Evidência / Justificativa Técnica']],
      body: tabela6MRows,
      theme: 'grid',
      headStyles: { fillColor: [71, 85, 105], fontSize: 7, textColor: [255, 255, 255], fontStyle: 'bold' },
      styles: { fontSize: 7, cellPadding: 2, lineColor: [226, 232, 240], overflow: 'linebreak' },
      columnStyles: {
        0: { cellWidth: 35 },
        1: { cellWidth: 100 },
        2: { cellWidth: 42 },
        3: { cellWidth: 100 }
      },
      showHead: 'everyPage',
      rowPageBreak: 'avoid',
      didParseCell: (data: any) => {
        if (data.section === 'body' && data.column.index === 2) {
          if (data.cell.raw === 'Causa Confirmada' || data.cell.raw === 'Oportunidade Confirmada') {
            data.cell.styles.textColor = [16, 185, 129];
            data.cell.styles.fontStyle = 'bold';
          }
        }
      }
    }, { title: isOM ? 'Análise da Oportunidade e Causa Fundamental' : 'Investigação e Análise de Causa Raiz', stepNumber: '3' });
  }

  // Investigação nos Porquês (com adequação semântica estrita para OM vs NC)
  const cp = record.cincoPorques || record.ishikawa?.cincoPorques;
  const identificacaoPorques = obterIdentificacaoAnalisePorques(cp, record);
  const cpList: { num: number; p: string; r: string }[] = [];
  if (cp) {
    const limitePerguntas = (cp.metodoEscolhido === 3 || (record.nivel === 'INTERMEDIÁRIA' && !cp.metodoEscolhido)) ? 3 : 5;

    const getPerguntaDefault = (num: number) => {
      if (isOM) {
        switch (num) {
          case 1: return 'Por que esta oportunidade foi identificada?';
          case 2: return 'Por que esta condição existe no processo?';
          case 3: return 'Por que esta melhoria não foi adotada anteriormente?';
          case 4: return 'Por que o padrão atual permite essa oportunidade?';
          case 5: return 'Por que a gestão ou sistema pode evoluir nesse ponto?';
          default: return `Por que (${num}º)?`;
        }
      }
      switch (num) {
        case 1: return 'Por que este desvio aconteceu?';
        case 2: return 'Por que isso ocorreu?';
        case 3: return 'Por que a condição anterior persistiu?';
        case 4: return 'Por que isso não foi evitado?';
        case 5: return 'Por que o processo permitiu a ocorrência?';
        default: return `Por que (${num}º)?`;
      }
    };

    const normalizePergunta = (p: string | undefined, num: number) => {
      const defNC = num === 1 ? 'Por que este desvio aconteceu?'
        : num === 2 ? 'Por que isso ocorreu?'
          : num === 3 ? 'Por que a condição anterior persistiu?'
            : num === 4 ? 'Por que isso não foi evitado?'
              : 'Por que o processo permitiu a ocorrência?';
      if (!p || !p.trim() || (isOM && p.trim() === defNC)) {
        return getPerguntaDefault(num);
      }
      return p.trim();
    };

    if ((cp.r1 || '').trim()) cpList.push({ num: 1, p: normalizePergunta(cp.p1, 1), r: cp.r1.trim() });
    if ((cp.r2 || '').trim()) cpList.push({ num: 2, p: normalizePergunta(cp.p2, 2), r: cp.r2.trim() });
    if ((cp.r3 || '').trim()) cpList.push({ num: 3, p: normalizePergunta(cp.p3, 3), r: cp.r3.trim() });
    if (limitePerguntas >= 4 && (cp.r4 || '').trim()) cpList.push({ num: 4, p: normalizePergunta(cp.p4, 4), r: cp.r4.trim() });
    if (limitePerguntas >= 5 && (cp.r5 || '').trim()) cpList.push({ num: 5, p: normalizePergunta(cp.p5, 5), r: cp.r5.trim() });
  }

  if (cpList.length > 0) {
    checkPageBreak(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text(identificacaoPorques, margin, currentY + 3);
    currentY += 4.5;

    renderAutoTable({
      startY: currentY,
      head: [['Etapa', isOM ? 'Pergunta da Oportunidade' : 'Pergunta Investigativa', isOM ? 'Resposta / Causa Fundamental' : 'Resposta / Causa Identificada']],
      body: cpList.map(item => [
        `${item.num}º Porquê:`,
        item.p,
        item.r
      ]),
      theme: 'grid',
      headStyles: { fillColor: [100, 116, 139], fontSize: 7, textColor: [255, 255, 255] },
      styles: { fontSize: 7, cellPadding: 1.8, lineColor: [226, 232, 240] },
      showHead: 'everyPage',
      rowPageBreak: 'avoid'
    }, { title: isOM ? 'Análise da Oportunidade e Causa Fundamental' : 'Investigação e Análise de Causa Raiz', stepNumber: '3' });
  } else {
    checkPageBreak(8);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(isOM ? 'Análise de Porquês da Oportunidade não registrada' : 'Análise de Porquês não registrada', margin, currentY + 2.5);
    currentY += 4.5;
  }

  // FMEA
  if (record.fmea && record.fmea.length > 0) {
    renderAutoTable({
      startY: currentY,
      head: [['Item / Processo', 'Modo de Falha', 'Efeito Potencial da Falha', 'Causa Potencial', 'S', 'O', 'D', 'NPR', 'Ação Proposta']],
      body: record.fmea.map(f => [
        f.processo || '-',
        f.modoFalha || '-',
        f.efeitoPotencial || (f as any).efeito || '-',
        f.causaPotencial || '-',
        String(f.severidade ?? '-'),
        String(f.ocorrencia ?? '-'),
        String(f.deteccao ?? '-'),
        String(f.rpn ?? '-'),
        f.acaoRecomendada || '-'
      ]),
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], fontSize: 6.5, textColor: [255, 255, 255], fontStyle: 'bold' },
      styles: { fontSize: 6.5, cellPadding: 1.5, lineColor: [226, 232, 240], overflow: 'linebreak' },
      columnStyles: {
        0: { cellWidth: 20 },
        1: { cellWidth: 28 },
        2: { cellWidth: 32 },
        3: { cellWidth: 28 },
        4: { cellWidth: 8, halign: 'center' },
        5: { cellWidth: 8, halign: 'center' },
        6: { cellWidth: 8, halign: 'center' },
        7: { cellWidth: 12, halign: 'center', fontStyle: 'bold' },
        8: { cellWidth: 38 }
      },
      showHead: 'everyPage',
      rowPageBreak: 'avoid'
    }, { title: isOM ? 'Análise da Oportunidade e Causa Fundamental' : 'Investigação e Análise de Causa Raiz', stepNumber: '3' });
  }

  // Causa Raiz Conclusiva ou Causa Fundamental da Melhoria
  const causaConfirmadaValida = isCausaRaizConfirmada(record);
  let causaRaizFinal = '';
  let labelCausa = isOM ? 'Causa Fundamental / Oportunidade Homologada:' : 'Causa Raiz Conclusiva Homologada:';

  if (causaConfirmadaValida) {
    causaRaizFinal = record.causaRaizFinal || record.ishikawa?.causaRaizConclusiva || record.cincoPorques?.causaRaizFinal || '';
    if (record.dispensaInvestigacao || (record as any).tratamentoSimplificado) {
      causaRaizFinal = record.justificativaDispensaInvestigacao
        ? `Dispensada formalmente (Tratamento simplificado): ${record.justificativaDispensaInvestigacao}`
        : 'Dispensada formalmente (Tratamento simplificado)';
    }
  } else {
    labelCausa = isEncerrada
      ? (isOM ? 'Causa Fundamental na Conclusão:' : 'Causa Raiz no Encerramento:')
      : (isOM ? 'Situação da Análise:' : 'Situação da Causa Raiz:');
    if (isEncerrada) {
      causaRaizFinal = isOM ? 'Não informada na conclusão' : 'Não informada no encerramento';
    } else {
      causaRaizFinal = isOM ? 'Análise em andamento (Causa fundamental ainda não homologada).' : 'Investigação em andamento (Causa Raiz não homologada).';
    }
  }

  const causaRaizBody: RowInput[] = [
    [
      { content: labelCausa, styles: { fontStyle: 'bold', cellWidth: 45, fillColor: [240, 253, 244] } },
      { content: causaRaizFinal, styles: { fontStyle: 'bold', textColor: [15, 23, 42] } }
    ]
  ];

  renderAutoTable({
    startY: currentY,
    theme: 'grid',
    body: causaRaizBody,
    styles: { fontSize: 8, cellPadding: 2.5, lineColor: [187, 247, 208] },
    rowPageBreak: 'avoid'
  });

  currentY += 2;

  // =========================================================================
  // SEÇÃO: EVIDÊNCIAS DA INVESTIGAÇÃO (PROVA E CONTRAPROVA)
  // =========================================================================
  const todasEvidencias = Array.isArray(record.evidencias) ? record.evidencias : [];

  const evidInternas: any[] = (
    Array.isArray(record.evidenciasInternas) && record.evidenciasInternas.length > 0
      ? record.evidenciasInternas
      : Array.isArray((record as any).evidencias_internas) && (record as any).evidencias_internas.length > 0
        ? (record as any).evidencias_internas
        : todasEvidencias.filter(e => e.tipoEvidencia === 'interna' || (!e.tipoEvidencia && (e.etapa === 'investigacao' || e.etapa === 'analise_causa')))
  );

  const evidExternas: any[] = (
    Array.isArray(record.evidenciasExternas) && record.evidenciasExternas.length > 0
      ? record.evidenciasExternas
      : Array.isArray((record as any).evidencias_externas) && (record as any).evidencias_externas.length > 0
        ? (record as any).evidencias_externas
        : todasEvidencias.filter(e => e.tipoEvidencia === 'externa')
  );

  const renderItemEvidencia = async (
    evid: any,
    itemNum: number,
    categoriaLabel: string
  ) => {
    const isPdf =
      evid.formato === 'pdf' ||
      evid.tipoArquivo?.includes('pdf') ||
      evid.nomeArquivo?.toLowerCase().endsWith('.pdf') ||
      (typeof evid.url === 'string' && evid.url.toLowerCase().includes('.pdf')) ||
      (typeof evid.urlOuDescricao === 'string' && evid.urlOuDescricao.toLowerCase().includes('.pdf')) ||
      (typeof evid.dataUrl === 'string' && evid.dataUrl.startsWith('data:application/pdf'));

    const boxX = margin;
    const boxW = contentWidth;

    if (isPdf) {
      const boxH = 24;
      checkPageBreak(boxH + 3);

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(boxX, currentY, boxW, boxH, 2, 2, 'FD');

      // Badge PDF
      const badgeX = boxX + 3.5;
      const badgeY = currentY + 3.5;
      const badgeW = 24;
      const badgeH = boxH - 7;

      doc.setFillColor(254, 242, 242); // red-50
      doc.setDrawColor(254, 202, 202); // red-200
      doc.rect(badgeX, badgeY, badgeW, badgeH, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(220, 38, 38); // red-600
      doc.text('PDF', badgeX + (badgeW / 2), badgeY + (badgeH / 2) + 3, { align: 'center' });

      // Detalhes à direita do badge
      const textX = badgeX + badgeW + 5;
      let textY = currentY + 6;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`${categoriaLabel} #${itemNum}: ${evid.nomeArquivo || 'Documento PDF'}`, textX, textY);

      textY += 4.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      const dtInfo = formatDateTimeBr(evid.dataHora);
      const tamanhoStr = evid.tamanhoBytes ? ` • ${(evid.tamanhoBytes / 1024).toFixed(0)} KB` : '';
      doc.text(`Data e Horário: ${dtInfo.text} | Responsável: ${evid.autor || '-'}${tamanhoStr}`, textX, textY);

      textY += 4.5;
      const targetUrl = evid.url || evid.urlOuDescricao || evid.dataUrl || evid.storagePath || '';
      if (targetUrl && (targetUrl.startsWith('http') || targetUrl.startsWith('data:'))) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(2, 132, 199); // sky-600
        try {
          (doc as any).textWithLink('[Clique aqui para visualizar / baixar o arquivo PDF]', textX, textY, { url: targetUrl });
        } catch (_) {
          doc.text(`Link: ${targetUrl.slice(0, 80)}...`, textX, textY);
        }
      } else {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);
        doc.text(`Documento PDF arquivado no repositório seguro do sistema.`, textX, textY);
      }

      currentY += boxH + 2.5;
    } else {
      // Arquivo de Imagem
      const evToLoad = {
        ...evid,
        urlOuDescricao: evid.urlOuDescricao || evid.url || evid.storagePath
      };

      const loaded = await carregarNcAc2FotoCompleta(evToLoad, record.id || record.numRegistro);
      let rawDataUrl = loaded?.dataUrl || evid.thumbnailUrl || evid.miniaturaBase64 || evid.dataUrl;
      let finalDataUrl: string | undefined;
      let imgFormat: 'JPEG' | 'PNG' = 'JPEG';

      if (rawDataUrl && rawDataUrl.startsWith('data:image')) {
        const norm = await normalizarDataUrlParaJsPdf(rawDataUrl);
        finalDataUrl = norm.dataUrl;
        imgFormat = norm.format;
      }

      const maxImgW = 140;
      const maxImgH = 75;
      let imgW = maxImgW;
      let imgH = 60;

      if (finalDataUrl) {
        let origW = 4;
        let origH = 3;
        try {
          const props = (doc as any).getImageProperties(finalDataUrl);
          if (props && props.width > 0 && props.height > 0) {
            origW = props.width;
            origH = props.height;
            if (props.fileType === 'PNG' || props.fileType === 'JPEG') {
              imgFormat = props.fileType;
            }
          }
        } catch (_) { }

        const aspect = origW / origH;
        imgW = maxImgW;
        imgH = imgW / aspect;
        if (imgH > maxImgH) {
          imgH = maxImgH;
          imgW = imgH * aspect;
        }
        if (imgW < 20) imgW = 20;
        if (imgH < 15) imgH = 15;
      }

      const hasDesc = !!(evid.descricao && evid.descricao.trim());
      const boxH = finalDataUrl ? (3.5 + imgH + 3.5 + 4 + 3.8 + (hasDesc ? 3.8 : 0) + 3) : 26;

      checkPageBreak(boxH + 3);

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(boxX, currentY, boxW, boxH, 2, 2, 'FD');

      const innerX = boxX + 4;

      if (finalDataUrl) {
        const imgY = currentY + 3.5;

        // Fundo e moldura da imagem
        doc.setFillColor(241, 245, 249);
        doc.setDrawColor(203, 213, 225);
        doc.rect(innerX, imgY, imgW, imgH, 'FD');

        try {
          doc.addImage(finalDataUrl, imgFormat, innerX, imgY, imgW, imgH, undefined, 'FAST');
        } catch (_) {
          doc.setFontSize(7.5);
          doc.setTextColor(148, 163, 184);
          doc.text('[Erro ao renderizar imagem]', innerX + 4, imgY + (imgH / 2));
        }

        // Legenda logo abaixo da imagem
        let captionY = imgY + imgH + 3.8;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        doc.text(`${categoriaLabel} #${itemNum}: ${evid.nomeArquivo || 'Evidência Fotográfica'}`, innerX, captionY);

        captionY += 3.8;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(71, 85, 105);
        const dtInfo = formatDateTimeBr(evid.dataHora);
        doc.text(`Data e Horário: ${dtInfo.text} | Responsável: ${evid.autor || '-'}`, innerX, captionY);

        if (hasDesc) {
          captionY += 3.8;
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(7);
          doc.setTextColor(100, 116, 139);
          const descSafe = doc.splitTextToSize(`Descrição: ${evid.descricao.trim()}`, boxW - 12);
          doc.text(descSafe[0], innerX, captionY);
        }
      } else {
        const dtInfo = formatDateTimeBr(evid.dataHora);
        let textY = currentY + 6;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        doc.text(`${categoriaLabel} #${itemNum}: ${evid.nomeArquivo || 'Evidência Fotográfica'}`, innerX, textY);

        textY += 4.5;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(71, 85, 105);
        doc.text(`Data e Horário: ${dtInfo.text} | Responsável: ${evid.autor || '-'}`, innerX, textY);

        textY += 4.5;
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7);
        doc.setTextColor(148, 163, 184);
        doc.text('[Imagem arquivada remotamente ou miniatura não disponível offline]', innerX, textY);

        if (hasDesc) {
          textY += 4.5;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7);
          doc.setTextColor(100, 116, 139);
          const descSafe = doc.splitTextToSize(`Descrição: ${evid.descricao.trim()}`, boxW - 12);
          doc.text(descSafe[0], innerX, textY);
        }
      }

      currentY += boxH + 2.5;
    }
  };

  // Cabeçalho da Seção de Evidências
  checkPageBreak(25);

  doc.setFillColor(241, 245, 249); // slate-100
  doc.rect(margin, currentY, contentWidth, 6.5, 'F');
  doc.setFillColor(16, 185, 129); // emerald-500
  doc.rect(margin, currentY, 3, 6.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('EVIDÊNCIAS (PROVA E CONTRAPROVA)', margin + 5, currentY + 4.6);
  currentY += 8.5;

  // Subseção 1: Evidências Internas
  checkPageBreak(12);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, currentY, contentWidth, 5.5, 1, 1, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(5, 150, 105); // emerald-600
  doc.text(
    `1. Evidências Internas (registros e comprovações internas)${evidInternas.length > 0 ? ` — ${evidInternas.length} anexo${evidInternas.length === 1 ? '' : 's'}` : ''}`,
    margin + 4,
    currentY + 3.8
  );
  currentY += 7.5;

  if (evidInternas.length === 0) {
    checkPageBreak(8);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(241, 245, 249);
    doc.roundedRect(margin, currentY, contentWidth, 7, 1, 1, 'FD');
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text('Nenhuma evidência anexada nesta categoria.', margin + 4, currentY + 4.6);
    currentY += 9;
  } else {
    for (let i = 0; i < evidInternas.length; i++) {
      await renderItemEvidencia(evidInternas[i], i + 1, 'Evidência Interna');
    }
  }

  currentY += 2;

  // Subseção 2: Evidências Externas
  checkPageBreak(12);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, currentY, contentWidth, 5.5, 1, 1, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(2, 132, 199); // sky-600
  doc.text(
    `2. Evidências Externas (justificativas, provas e contraprovas de terceiros)${evidExternas.length > 0 ? ` — ${evidExternas.length} anexo${evidExternas.length === 1 ? '' : 's'}` : ''}`,
    margin + 4,
    currentY + 3.8
  );
  currentY += 7.5;

  if (evidExternas.length === 0) {
    checkPageBreak(8);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(241, 245, 249);
    doc.roundedRect(margin, currentY, contentWidth, 7, 1, 1, 'FD');
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text('Nenhuma evidência anexada nesta categoria.', margin + 4, currentY + 4.6);
    currentY += 9;
  } else {
    for (let i = 0; i < evidExternas.length; i++) {
      await renderItemEvidencia(evidExternas[i], i + 1, 'Evidência Externa');
    }
  }

  currentY += 2;

  // =========================================================================
  // SEÇÃO 4: PLANO DE AÇÃO 5W2H
  // =========================================================================
  drawSectionHeader(isOM ? 'Plano de Ação de Melhoria (5W2H)' : 'Plano de Ação Corretiva (5W2H)', '4', 26);

  const planos = record.planos5W2H || [];
  if (planos.length === 0) {
    renderAutoTable({
      startY: currentY,
      body: [['Nenhuma ação cadastrada no plano de ação.']],
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 2, textColor: [100, 116, 139] }
    });
  } else {
    renderAutoTable({
      startY: currentY,
      head: [['O quê (What)', 'Por quê (Why)', 'Quem (Who)', 'Onde (Where)', 'Prazo (When)', 'Evidência / Conclusão', 'Status']],
      body: planos.map(p => [
        p.what?.trim() || 'Não informado',
        p.why?.trim() || 'Não informado',
        p.who?.trim() || 'Não informado',
        p.where?.trim() || 'Não informado',
        formatLocalDateBr(p.whenDeadline),
        p.evidenciaConclusao?.trim()
          ? `Evidência: ${p.evidenciaConclusao.trim()}`
          : (p.justificativaDispensa?.trim() ? `Dispensa: ${p.justificativaDispensa.trim()}` : (p.status === 'Concluído' ? 'Evidência não anexada' : 'Pendente')),
        p.status || 'Pendente'
      ]),
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], fontSize: 7, textColor: [255, 255, 255], fontStyle: 'bold' },
      styles: { fontSize: 7, cellPadding: 2, lineColor: [226, 232, 240], overflow: 'linebreak' },
      columnStyles: {
        0: { cellWidth: 48 },
        1: { cellWidth: 44 },
        2: { cellWidth: 28 },
        3: { cellWidth: 30 },
        4: { cellWidth: 24 },
        5: { cellWidth: 75 },
        6: { cellWidth: 28 }
      },
      showHead: 'everyPage',
      rowPageBreak: 'avoid',
      didParseCell: (data: any) => {
        if (data.section === 'body' && data.column.index === 6) {
          const st = String(data.cell.raw);
          if (st === 'Concluído' || st === 'Concluída') {
            data.cell.styles.textColor = [16, 185, 129];
            data.cell.styles.fontStyle = 'bold';
          } else if (st === 'Atrasado' || st === 'Atrasada') {
            data.cell.styles.textColor = [225, 29, 72];
            data.cell.styles.fontStyle = 'bold';
          }
        }
      }
    }, { title: isOM ? 'Plano de Ação de Melhoria (5W2H)' : 'Plano de Ação Corretiva (5W2H)', stepNumber: '4' });
  }

  // =========================================================================
  // SEÇÃO 5: EFICÁCIA E APROVAÇÃO FORMAL
  // =========================================================================
  drawSectionHeader(isOM ? 'Avaliação de Eficácia e Ganhos da Proposta' : 'Avaliação de Eficácia e Aprovação Formal', '5', 38);

  const ef = record.eficacia || {} as any;
  const isDispensada = Boolean(record.dispensaEficacia);

  let eficaciaBody: RowInput[] = [];

  if (isDispensada) {
    eficaciaBody = [
      [
        { content: 'Situação da Eficácia:', styles: { fontStyle: 'bold', cellWidth: 45 } },
        { content: 'DISPENSA FORMAL AUTORIZADA', styles: { fontStyle: 'bold', textColor: [59, 130, 246], cellWidth: 90 } },
        { content: 'Dispensado Por:', styles: { fontStyle: 'bold', cellWidth: 45 } },
        { content: record.dispensadoPor || 'Gestor Autorizado', styles: { cellWidth: 97 } }
      ],
      [
        { content: 'Data da Dispensa:', styles: { fontStyle: 'bold' } },
        { content: formatLocalDateBr(record.dispensadoEm) },
        { content: isOM ? 'Prioridade da Proposta:' : 'Criticidade do Desvio:', styles: { fontStyle: 'bold' } },
        { content: `${record.gravidade} (Dispensa fundamentada conforme política do SGQ)` }
      ],
      [
        { content: 'Justificativa Técnica da Dispensa:', styles: { fontStyle: 'bold', fillColor: [239, 246, 255] } },
        { content: record.justificativaDispensaEficacia?.trim() || 'Justificativa técnica formal registrada.', colSpan: 3, styles: { textColor: [15, 23, 42] } }
      ]
    ];
  } else {
    const statusEficaz = ef.status || 'Pendente';
    const dataVerificacaoStr = ef.dataValidacao ? formatLocalDateBr(ef.dataValidacao) : (ef.dataVerificacao ? formatLocalDateBr(ef.dataVerificacao) : 'Não informado');
    const parecerTexto = ef.parecer?.trim() || 'Não informado';
    const evidenciaTexto = ef.evidencias?.trim() || ef.evidenciaEficacia?.trim() || ef.resultadoObservado?.trim() || 'Não informado';

    eficaciaBody = [
      [
        { content: 'Parecer de Eficácia:', styles: { fontStyle: 'bold', cellWidth: 45 } },
        {
          content: statusEficaz,
          styles: {
            fontStyle: 'bold',
            textColor: statusEficaz === 'Eficaz' ? [16, 185, 129] : (statusEficaz === 'Ineficaz' ? [225, 29, 72] : [217, 119, 6]),
            cellWidth: 90
          }
        },
        { content: 'Responsável pela Verificação:', styles: { fontStyle: 'bold', cellWidth: 45 } },
        { content: ef.responsavel?.trim() || 'Não avaliado', styles: { cellWidth: 97 } }
      ],
      [
        { content: 'Data da Verificação:', styles: { fontStyle: 'bold' } },
        { content: dataVerificacaoStr },
        { content: 'Próxima Verificação:', styles: { fontStyle: 'bold' } },
        { content: ef.proximaVerificacao ? formatLocalDateBr(ef.proximaVerificacao) : 'Não aplicável' }
      ],
      [
        { content: 'Parecer Técnico da Eficácia:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
        { content: parecerTexto, colSpan: 3 }
      ],
      [
        { content: 'Evidências Comprobatórias:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
        { content: evidenciaTexto, colSpan: 3 }
      ]
    ];

    if (ef.criteriosAvaliacao && ef.criteriosAvaliacao.trim()) {
      eficaciaBody.push([
        { content: 'Critérios de Avaliação:', styles: { fontStyle: 'bold' } },
        { content: ef.criteriosAvaliacao.trim(), colSpan: 3 }
      ]);
    }
  }

  renderAutoTable({
    startY: currentY,
    body: eficaciaBody,
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2, textColor: [30, 41, 59], lineColor: [226, 232, 240] },
    rowPageBreak: 'avoid'
  }, { title: isOM ? 'Avaliação de Eficácia e Ganhos da Proposta' : 'Avaliação de Eficácia e Aprovação Formal', stepNumber: '5' });

  // Histórico de Reavaliações de Eficácia
  if (ef.historicoPareceres && ef.historicoPareceres.length > 0) {
    renderAutoTable({
      startY: currentY,
      head: [['Data da Reavaliação', 'Responsável', 'Resultado Anterior', 'Parecer Arquivado', 'Motivo da Nova Avaliação']],
      body: ef.historicoPareceres.map((h: any) => [
        formatLocalDateBr(h.data),
        h.responsavel || '-',
        h.status || '-',
        h.parecer || '-',
        h.motivo || '-'
      ]),
      theme: 'grid',
      headStyles: { fillColor: [100, 116, 139], fontSize: 7, textColor: [255, 255, 255] },
      styles: { fontSize: 7, cellPadding: 1.8, lineColor: [226, 232, 240] },
      showHead: 'everyPage',
      rowPageBreak: 'avoid'
    }, { title: isOM ? 'Avaliação de Eficácia e Ganhos da Proposta' : 'Avaliação de Eficácia e Aprovação Formal', stepNumber: '5' });
  }

  // Aprovação Formal da Eficácia / Liderança
  const exigencias = getExigenciasCriticidade(record.gravidade || 'Média');
  const requerAprovacao = exigencias.requerAprovacaoFormal; // Exigida exclusivamente para criticidade Crítica (ISO 9001 / SGQ)
  const temAprovacaoRegistrada = Boolean(record.aprovacao && (record.aprovacao.status || record.aprovacao.aprovador || record.aprovacao.parecer));
  const isEncerradaOcorrencia = isEncerrada || record.status === 'ENCERRADA' || record.workflowStage === 'encerrada';
  const temAditivo = Boolean(record.retificacoesPosEncerramento && record.retificacoesPosEncerramento.length > 0);

  // A aprovação NÃO é exigida se o status explicitamente for NaoExigida OU se a regra da criticidade não a exigir
  const isNaoExigida = record.aprovacao?.status === 'NaoExigida' || (!record.aprovacao && !requerAprovacao);

  let statusAprovacao = 'Não Exigida (SGQ)';
  let corStatus: [number, number, number] = [71, 85, 105]; // slate-600

  if (record.aprovacao?.status === 'Aprovado') {
    statusAprovacao = 'Aprovado Formalmente';
    corStatus = [16, 185, 129]; // emerald-500
  } else if (record.aprovacao?.status === 'Rejeitado') {
    statusAprovacao = 'Rejeitado';
    corStatus = [225, 29, 72]; // rose-600
  } else if (isNaoExigida) {
    statusAprovacao = 'Não Exigida (SGQ)';
    corStatus = [71, 85, 105]; // slate-600
  } else if (isEncerradaOcorrencia || temAditivo) {
    // Se a ocorrência já foi formalmente encerrada ou retificada por aditivo
    statusAprovacao = 'Homologado no Encerramento';
    corStatus = [16, 185, 129]; // emerald-500
  } else {
    statusAprovacao = record.aprovacao?.status || 'Pendente de Aprovação';
    corStatus = [217, 119, 6]; // amber-600
  }

  const aprovadorNome = record.aprovacao?.aprovador?.trim()
    || (record.aprovacao as any)?.aprovadoPor
    || (isNaoExigida ? 'Não exigido' : (isEncerradaOcorrencia || temAditivo ? (record.encerradoPor || record.atualizadoPor || 'Liderança SGQ') : 'Pendente'));

  const dataAprovacaoStr = record.aprovacao?.dataAprovacao
    ? formatLocalDateBr(record.aprovacao.dataAprovacao)
    : (isNaoExigida ? 'N/A' : (isEncerradaOcorrencia && record.dataEncerramento ? formatLocalDateBr(record.dataEncerramento) : 'N/A'));

  const parecerAprovacao = isNaoExigida
    ? `Aprovação formal de liderança não exigida para ${isOM ? 'proposta' : 'ocorrência'} de ${isOM ? 'prioridade' : 'criticidade'} ${record.gravidade || 'Média'}.`
    : (record.aprovacao?.parecer?.trim()
      || (record.aprovacao?.status === 'Aprovado' || isEncerradaOcorrencia || temAditivo
        ? 'Aprovação e homologação formal registradas no encerramento da ocorrência.'
        : 'Aguardando parecer formal da liderança.'));

  const regraHomologacao = requerAprovacao
    ? 'Obrigatória (Criticidade Crítica)'
    : `Não exigida para Criticidade ${record.gravidade || 'Média'} (SGQ)`;

  const aprovacaoBody: RowInput[] = [
    [
      { content: 'Aprovação Formal Liderança / SGQ:', styles: { fontStyle: 'bold', cellWidth: 45 } },
      {
        content: statusAprovacao,
        styles: {
          fontStyle: 'bold',
          textColor: corStatus,
          cellWidth: 90
        }
      },
      { content: 'Aprovador Responsável:', styles: { fontStyle: 'bold', cellWidth: 45 } },
      { content: aprovadorNome, styles: { cellWidth: 97 } }
    ],
    [
      { content: 'Data da Aprovação:', styles: { fontStyle: 'bold' } },
      { content: dataAprovacaoStr },
      { content: 'Regra de Homologação:', styles: { fontStyle: 'bold' } },
      { content: regraHomologacao }
    ],
    [
      { content: 'Parecer da Aprovação:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
      { content: parecerAprovacao, colSpan: 3 }
    ]
  ];

  renderAutoTable({
    startY: currentY,
    body: aprovacaoBody,
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2, textColor: [30, 41, 59], lineColor: [226, 232, 240] },
    rowPageBreak: 'avoid'
  }, { title: isOM ? 'Avaliação de Eficácia e Ganhos da Proposta' : 'Avaliação de Eficácia e Aprovação Formal', stepNumber: '5' });

  // =========================================================================
  // SEÇÃO 6: ENCERRAMENTO E AUDITORIA / CONCLUSÃO DA MELHORIA
  // =========================================================================
  drawSectionHeader(isOM ? 'Conclusão e Trilha de Auditoria SGQ' : 'Encerramento e Trilha de Auditoria SGQ', '6', 24);

  const isEfetivamenteEncerrada = (record.status === 'ENCERRADA' || record.workflowStage === 'encerrada') && Boolean(record.dataEncerramento || record.encerradoPor);

  let dataEncerramentoTexto = isOM ? 'Não concluída' : 'Não encerrada';
  let autorEncerramentoTexto = isOM ? 'Não concluída' : 'Não encerrada';

  if (isEfetivamenteEncerrada) {
    dataEncerramentoTexto = record.dataEncerramento ? formatLocalDateBr(record.dataEncerramento) : 'Data não informada';
    autorEncerramentoTexto = record.encerradoPor || (record.status === 'ENCERRADA' && record.atualizadoPor ? record.atualizadoPor : 'Autor não informado');
  } else {
    dataEncerramentoTexto = isOM ? 'Não concluída' : 'Não encerrada';
    autorEncerramentoTexto = isOM ? 'Não concluída' : 'Não encerrada';
  }

  const abrangenciaTexto = record.abrangenciaAvaliada
    ? `Sim - ${record.abrangenciaOndeMais?.trim() || (isOM ? 'Sem outras áreas com oportunidade similar identificada' : 'Sem desvios similares em outras áreas')}`
    : 'Não avaliada';

  const encerramentoData: RowInput[] = [
    [
      { content: isOM ? 'Data da Conclusão:' : 'Data do Encerramento:', styles: { fontStyle: 'bold', cellWidth: 45 } },
      { content: dataEncerramentoTexto, styles: { cellWidth: 90 } },
      { content: isOM ? 'Autoria da Conclusão:' : 'Autoria do Encerramento:', styles: { fontStyle: 'bold', cellWidth: 45 } },
      { content: autorEncerramentoTexto, styles: { cellWidth: 97 } }
    ],
    [
      { content: 'Status Geral:', styles: { fontStyle: 'bold' } },
      { content: record.statusGeral || (isEfetivamenteEncerrada ? 'Concluído' : 'Em Andamento') },
      { content: 'Abrangência Avaliada:', styles: { fontStyle: 'bold' } },
      { content: abrangenciaTexto }
    ]
  ];

  renderAutoTable({
    startY: currentY,
    body: encerramentoData,
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2, textColor: [30, 41, 59], lineColor: [226, 232, 240] },
    rowPageBreak: 'avoid'
  }, { title: isOM ? 'Conclusão e Trilha de Auditoria SGQ' : 'Encerramento e Trilha de Auditoria SGQ', stepNumber: '6' });

  // =========================================================================
  // SEÇÃO 7: ADITIVOS E RETIFICAÇÕES AUDITADAS (HISTÓRICO PÓS-ENCERRAMENTO)
  // =========================================================================
  drawSectionHeader('Aditivos e Retificações Auditadas (Histórico Pós-Encerramento)', '7', 24);

  if (record.retificacoesPosEncerramento && record.retificacoesPosEncerramento.length > 0) {
    renderAutoTable({
      startY: currentY,
      head: [['Data e Hora', 'Autor da Retificação', 'Seção / Campo Afetado', 'Motivo do Aditivo', 'Descrição da Alteração']],
      body: record.retificacoesPosEncerramento.map(r => {
        let dataHoraFormatada = '-';
        if (r.dataHora) {
          const dt = new Date(r.dataHora);
          dataHoraFormatada = isNaN(dt.getTime()) ? r.dataHora : dt.toLocaleString('pt-BR');
        }
        return [
          dataHoraFormatada,
          r.responsavel || (r as any).usuario || '-',
          r.campoAfetado || (r as any).campoAlterado || 'Geral / Pós-Encerramento',
          (r.motivo || '').trim() || '-',
          (r.descricaoAlteracao || (r as any).descricao || (r as any).justificativa || '').trim() || '-'
        ];
      }),
      theme: 'grid',
      headStyles: { fillColor: [147, 51, 234], fontSize: 7, textColor: [255, 255, 255], fontStyle: 'bold' },
      styles: { fontSize: 6.8, cellPadding: 2, lineColor: [226, 232, 240], overflow: 'linebreak' },
      columnStyles: {
        0: { cellWidth: 35 },
        1: { cellWidth: 35 },
        2: { cellWidth: 45 },
        3: { cellWidth: 81 },
        4: { cellWidth: 81 }
      },
      showHead: 'everyPage',
      rowPageBreak: 'auto'
    }, { title: 'Aditivos e Retificações Auditadas (Histórico Pós-Encerramento)', stepNumber: '7' });
  } else {
    renderAutoTable({
      startY: currentY,
      body: [
        [{ content: 'Nenhum aditivo ou retificação pós-encerramento registrado para esta ocorrência.', styles: { fontStyle: 'italic', textColor: [100, 116, 139] } }]
      ],
      theme: 'grid',
      styles: { fontSize: 7.2, cellPadding: 2.5, lineColor: [226, 232, 240] }
    }, { title: 'Aditivos e Retificações Auditadas (Histórico Pós-Encerramento)', stepNumber: '7' });
  }

  // --- CABEÇALHO E RODAPÉ COM PAGINAÇÃO EM TODAS AS PÁGINAS ---
  const totalPages = doc.internal.pages.length - 1;
  const dataEmissaoStr = new Date().toLocaleString('pt-BR');

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    // 1. Garantir que o cabeçalho existe em absolutamente todas as páginas
    drawHeaderBannerForPage(i, i === 1);

    // 2. Linha divisória do rodapé
    doc.setDrawColor(203, 213, 225); // slate-300
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139); // slate-500
    doc.text(
      `Caprinexus SGQ  |  ${isOM ? 'Relatório de OM' : 'Relatório de NC'} ${record.numRegistro || ''}  |  Emitido em: ${dataEmissaoStr}`,
      margin,
      pageHeight - 7
    );

    doc.text(
      `Página ${i} de ${totalPages}`,
      pageWidth - margin,
      pageHeight - 7,
      { align: 'right' }
    );
  }

  return doc;
}

/**
 * Formata o nome do arquivo de exportação e impressão de acordo com o padrão homologado:
 * [TIPO] [NÚMERO] - [TÍTULO DA OCORRÊNCIA].pdf
 * Exemplos:
 * "NC 01 - Lote de entrada contaminado - EISA - 23/343FEX/26.pdf"
 * "OM 01 - Manutenção Preventiva do Moinho.pdf"
 */
export function formatNcAc2DossieFileName(record: NcAc2Record, extension: string = '.pdf'): string {
  const isOM =
    record.tipo === 'OM' ||
    record.tipoRegistro === 'OM' ||
    String(record.id || '').toUpperCase().startsWith('OM') ||
    String(record.numRegistro || '').toUpperCase().startsWith('OM');
  const displayCode = formatNcAc2DisplayId(record.numRegistro, isOM ? 'OM' : record.tipo);

  const tipoPrefix = isOM ? 'OM' : 'NC';

  // Extrair o número sequencial (ex.: "01" a partir de "NC01", "NC 01", "NC/AC-2026-001", etc.)
  let numeroStr = '01';
  const numLimpo = String(record.numRegistro || record.id || '').trim();
  const matchNum = numLimpo.match(/(\d+)/);
  if (matchNum) {
    const parsed = parseInt(matchNum[1], 10);
    if (!isNaN(parsed)) {
      numeroStr = String(parsed).padStart(2, '0');
    }
  }

  const codigo = `${tipoPrefix} ${numeroStr}`;

  // Tratar apenas caracteres estritamente proibidos em nomes de arquivo (\ / : * ? " < > |)
  const rawTitulo = (record.titulo || '').trim() || `Ocorrência ${record.numRegistro || numeroStr}`;
  const tituloSanitizado = rawTitulo
    .replace(/[/\\?%*:|"<>]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

  const ext = extension ? (extension.startsWith('.') ? extension : `.${extension}`) : '';
  return `${codigo} - ${tituloSanitizado}${ext}`;
}

/**
 * Exporta o elemento DOM imprimível diretamente para PDF A4 multipáginas,
 * garantindo exatamente a mesma fidelidade visual, cores, margens e diagramação do modo de impressão.
 */
export async function exportDossieHtmlToPdf(
  element: HTMLElement,
  fileName: string,
  record: NcAc2Record
): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    await downloadNcAc2DossiePdf(record);
    return;
  }

  // Capturar o elemento com alta resolução (scale: 2) forçando tema claro e margens adequadas
  const canvas = await safeHtml2Canvas(element, {
    scale: 2,
    useCORS: true,
    logging: false,
    backgroundColor: '#ffffff',
    windowWidth: 1024,
    onclone: (clonedDoc: Document) => {
      clonedDoc.documentElement.classList.remove('dark');
      if (clonedDoc.body) {
        clonedDoc.body.classList.remove('dark');
        clonedDoc.body.style.backgroundColor = '#ffffff';
      }
      const cloneCard = clonedDoc.getElementById('ncac2-dossie-card');
      if (cloneCard) {
        cloneCard.classList.remove('dark');
        cloneCard.style.backgroundColor = '#ffffff';
        cloneCard.style.color = '#0f172a';
        cloneCard.style.boxShadow = 'none';
        cloneCard.style.border = 'none';
      }
      const clonePrintable = clonedDoc.getElementById('ncac2-dossie-printable');
      if (clonePrintable) {
        clonePrintable.classList.remove('dark');
        clonePrintable.style.backgroundColor = '#ffffff';
        clonePrintable.style.color = '#0f172a';
        clonePrintable.style.padding = '24px';
        clonePrintable.style.paddingTop = '32px';
        clonePrintable.style.overflow = 'visible';
        clonePrintable.style.maxHeight = 'none';
        clonePrintable.style.height = 'auto';
        clonePrintable.style.width = '800px';
      }
    }
  });

  const pdf = new JsPDFConstructor({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth(); // 210mm
  const pageHeight = pdf.internal.pageSize.getHeight(); // 297mm
  const marginX = 12; // 12mm margem lateral
  const marginY = 12; // 12mm margem superior e inferior
  const contentWidth = pageWidth - (marginX * 2); // 186mm
  const contentHeight = pageHeight - (marginY * 2); // 273mm

  const pxToMm = contentWidth / canvas.width;
  const pageHeightPx = contentHeight / pxToMm;

  if (canvas.height <= pageHeightPx) {
    // Cabe em uma única página
    const imgData = canvas.toDataURL('image/jpeg', 0.98);
    const renderedHeightMm = canvas.height * pxToMm;
    pdf.addImage(imgData, 'JPEG', marginX, marginY, contentWidth, renderedHeightMm);
    pdf.save(fileName);
    return;
  }

  // Multipáginas: calcular pontos de corte evitando quebrar elementos no meio
  const blocks = Array.from(
    element.querySelectorAll('h1, h2, h3, .grid, .rounded-xl, section, tr, .p-3, .p-3\\.5, .p-4')
  ) as HTMLElement[];

  const containerRect = element.getBoundingClientRect();
  const ratio = canvas.width / element.offsetWidth;

  const blockBoundaries: { top: number; bottom: number }[] = blocks.map(b => {
    const r = b.getBoundingClientRect();
    const top = (r.top - containerRect.top) * ratio;
    const bottom = (r.bottom - containerRect.top) * ratio;
    return { top, bottom };
  });

  let currentY = 0;
  let pageIdx = 0;

  while (currentY < canvas.height) {
    let targetY = currentY + pageHeightPx;
    if (targetY >= canvas.height) {
      targetY = canvas.height;
    } else {
      for (const block of blockBoundaries) {
        if (block.top < targetY && block.bottom > targetY) {
          if (block.top > currentY + 150) {
            targetY = block.top;
          }
          break;
        }
      }
    }

    const sliceHeight = targetY - currentY;
    if (sliceHeight <= 0) break;

    const sliceCanvas = document.createElement('canvas');
    sliceCanvas.width = canvas.width;
    sliceCanvas.height = sliceHeight;
    const ctx = sliceCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      ctx.drawImage(
        canvas,
        0, currentY, canvas.width, sliceHeight,
        0, 0, canvas.width, sliceHeight
      );
    }

    if (pageIdx > 0) {
      pdf.addPage();
    }

    const imgData = sliceCanvas.toDataURL('image/jpeg', 0.98);
    const sliceHeightMm = sliceHeight * pxToMm;
    pdf.addImage(imgData, 'JPEG', marginX, marginY, contentWidth, sliceHeightMm);

    currentY = targetY;
    pageIdx++;
  }

  pdf.save(fileName);
}

/**
 * Dispara o download automático do PDF estruturado do Dossiê.
 */
export async function downloadNcAc2DossiePdf(record: NcAc2Record): Promise<void> {
  const doc = await generateNcAc2DossiePdf(record);
  const fileName = formatNcAc2DossieFileName(record, '.pdf');
  doc.save(fileName);
}

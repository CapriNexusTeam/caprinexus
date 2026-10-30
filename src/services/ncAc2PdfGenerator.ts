// src/services/ncAc2PdfGenerator.ts
// Gerador Oficial de Dossiê da Ocorrência NC/AC em PDF Multipáginas (jsPDF + autoTable)
// Marca Oficial: Caprinexus | Terminologia Oficial SGQ ISO 9001 / Metodologia 8D

import jsPDF from 'jspdf';
import autoTable, { RowInput } from 'jspdf-autotable';

const JsPDFConstructor: any = (jsPDF as any).default || (jsPDF as any).jsPDF || jsPDF;
const autoTableFn: any = (autoTable as any).default || autoTable;
import { NcAc2Record } from '../types/ncAc2Types';
import { 
  formatLocalDateBr, 
  formatDateTimeBr,
  calcularProximaEntrega, 
  getExigenciasCriticidade, 
  obterIdentificacaoAnalisePorques, 
  formatNcAc2TipoLabel,
  carregarNcAc2FotoCompleta
} from './ncAc2Data';

/**
 * Gera o documento jsPDF multipáginas completo e oficial do Dossiê de Não Conformidade.
 */
export async function generateNcAc2DossiePdf(record: NcAc2Record): Promise<jsPDF> {
  const doc = new JsPDFConstructor({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - (margin * 2);

  let currentY = margin;

  const checkPageBreak = (neededHeight: number) => {
    // pageHeight - 14mm protege a margem da linha do rodapé em 285mm
    if (currentY + neededHeight > pageHeight - 14) {
      doc.addPage();
      currentY = margin;
      drawHeaderBanner(false);
    }
  };

  const drawHeaderBanner = (isFirstPage: boolean) => {
    // Top banner
    doc.setFillColor(15, 23, 42); // slate-900
    doc.rect(margin, currentY, contentWidth, isFirstPage ? 20 : 13, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isFirstPage ? 12 : 9.5);
    doc.text('CAPRINEXUS  |  SISTEMA DE GESTÃO DA QUALIDADE', margin + 4, currentY + (isFirstPage ? 6.5 : 5.5));

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(isFirstPage ? 8 : 7);
    doc.setTextColor(203, 213, 225); // slate-300
    const subtitle = isFirstPage 
      ? 'Dossiê Oficial da Ocorrência SGQ (Metodologia 8D / ISO 9001)'
      : `Dossiê ${record.numRegistro} - Continuação`;
    doc.text(subtitle, margin + 4, currentY + (isFirstPage ? 13 : 9.5));

    // Right tag: Registro e Auditoria
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isFirstPage ? 10.5 : 8.5);
    doc.setTextColor(52, 211, 153); // emerald-400
    doc.text(record.numRegistro || 'NC/AC', pageWidth - margin - 4, currentY + (isFirstPage ? 6.5 : 5.5), { align: 'right' });

    currentY += (isFirstPage ? 23 : 15);
  };

  const drawSectionHeader = (title: string, stepNumber: string, minContentHeight: number = 14) => {
    // Protege contra cabeçalhos órfãos no rodapé da página (cabeçalho + espaço mínimo de conteúdo)
    checkPageBreak(minContentHeight + 7);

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

  // --- PRIMEIRA PÁGINA: BANNER INICIAL ---
  drawHeaderBanner(true);

  // Status e Resumo Rápido
  const statusStr = record.status || (record.workflowStage === 'encerrada' ? 'ENCERRADA' : 'ABERTA');
  const gravidadeStr = record.gravidade || 'Média';
  const tipoStr = formatNcAc2TipoLabel(record.tipo);

  const resumoBody: RowInput[] = [
    [
      { content: `Título da Ocorrência: ${record.titulo || record.descricaoDesvio?.slice(0, 70) || '-'}`, colSpan: 3, styles: { fontStyle: 'bold', fontSize: 9, textColor: [15, 23, 42] } },
      { content: `Status: ${statusStr}`, styles: { fontStyle: 'bold', halign: 'right', fontSize: 9, textColor: statusStr === 'ENCERRADA' ? [16, 185, 129] : [225, 29, 72] } }
    ],
    [
      `Tipo: ${tipoStr}`,
      `Criticidade: ${gravidadeStr}`,
      `Data de Abertura: ${formatLocalDateBr(record.dataAbertura)}`,
      `Data do Ocorrido: ${formatLocalDateBr(record.dataOcorrido || record.dataAbertura)}`
    ]
  ];

  autoTableFn(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: 'plain',
    body: resumoBody,
    styles: { fontSize: 8, cellPadding: 1.5, textColor: [51, 65, 85] }
  });

  currentY = (doc as any).lastAutoTable.finalY + 4;

  // =========================================================================
  // SEÇÃO 1: ABERTURA DO DESVIO E CONTENÇÃO IMEDIATA
  // =========================================================================
  drawSectionHeader('Abertura do Desvio e Contenção Imediata', '1', 15);

  const aberturaData: RowInput[] = [
    [
      { content: 'Emitente:', styles: { fontStyle: 'bold', cellWidth: 28 } },
      { content: record.emitente || 'Não informado', styles: { cellWidth: 62 } },
      { content: 'Setor Emitente:', styles: { fontStyle: 'bold', cellWidth: 32 } },
      { content: record.setorEmitente || record.departamento || 'Não informado', styles: { cellWidth: 60 } }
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
      { content: 'Quantidade Afetada:', styles: { fontStyle: 'bold' } },
      { content: record.quantidade || record.quantidadeLoteAfetado || '-' }
    ],
    [
      { content: 'Disposição do Lote:', styles: { fontStyle: 'bold' } },
      { content: `${record.disposicao || 'Não informada'}${record.disposicaoOutros ? ` (${record.disposicaoOutros})` : ''}` },
      { content: 'Equipamento / Tag:', styles: { fontStyle: 'bold' } },
      { content: record.equipamentoTag ? `${record.equipamentoTag} - ${record.equipamentoNome || ''}` : 'Não vinculado a máquina' }
    ]
  ];

  autoTableFn(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    body: aberturaData,
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2, textColor: [30, 41, 59], lineColor: [226, 232, 240] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    rowPageBreak: 'avoid'
  });

  currentY = (doc as any).lastAutoTable.finalY + 3;

  // Descrição do Desvio e Contenção Imediata
  const desvioContencaoBody: RowInput[] = [
    [
      { content: 'Descrição Detalhada do Desvio:', styles: { fontStyle: 'bold', cellWidth: 45, fillColor: [241, 245, 249] } },
      { content: record.descricaoDesvio || 'Sem descrição cadastrada.', styles: { textColor: [15, 23, 42] } }
    ],
    [
      { content: 'Ação Imediata de Contenção:', styles: { fontStyle: 'bold', fillColor: [254, 242, 242] } },
      { content: record.acaoImediataContencao || 'Nenhuma ação imediata registrada.', styles: { textColor: [15, 23, 42] } }
    ]
  ];

  autoTableFn(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    body: desvioContencaoBody,
    styles: { fontSize: 7.5, cellPadding: 2.2, lineColor: [226, 232, 240] },
    rowPageBreak: 'avoid'
  });

  currentY = (doc as any).lastAutoTable.finalY + 3;

  // Fotos e Evidências Anexadas (Item 1 dos Requisitos Operacionais)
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

    autoTableFn(doc, {
      startY: currentY,
      margin: { left: margin, right: margin },
      theme: 'grid',
      body: evidenciaHeader,
      styles: { fontSize: 7.5, cellPadding: 1.8, lineColor: [226, 232, 240] },
      rowPageBreak: 'avoid'
    });

    currentY = (doc as any).lastAutoTable.finalY + 2.5;

    // Carrega em paralelo as imagens em alta resolução persistidas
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

    // Renderizar fotos com proporção calculada matematicamente, centralizadas e com paginação protegida
    for (let i = 0; i < fotosCarregadas.length; i++) {
      const { foto, dataUrl: imgData, isFull: isFullRes, mensagem: avisoResolucao } = fotosCarregadas[i];

      const boxX = margin;
      const boxW = contentWidth;
      const hasDesc = Boolean(foto.descricao && foto.descricao.trim());
      const boxH = hasDesc ? 49 : 44;

      checkPageBreak(boxH + 2.5);

      // Moldura externa do card da evidência
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(boxX, currentY, boxW, boxH, 2, 2, 'FD');

      // Área do container da imagem à esquerda
      const containerX = boxX + 3.5;
      const containerY = currentY + 3.5;
      const containerW = 58;
      const containerH = boxH - 7;

      // Fundo e borda interna suave para emoldurar a evidência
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
          } catch (_) {}

          // Proporção matemática exata sem esticar nem cortar
          const aspect = origW / origH;
          const containerAspect = containerW / containerH;
          let renderW = containerW;
          let renderH = containerH;

          if (aspect > containerAspect) {
            // Imagem horizontal (largura é o fator limitante)
            renderW = containerW;
            renderH = containerW / aspect;
          } else {
            // Imagem vertical / quadrada (altura é o fator limitante)
            renderH = containerH;
            renderW = containerH * aspect;
          }

          // Centralização precisa no espaço disponível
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

      // Painel de metadados à direita
      const textX = containerX + containerW + 4;
      let textY = currentY + 7;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      const tituloFoto = doc.splitTextToSize(`Foto ${i + 1}: ${foto.nomeArquivo || 'Evidência Fotográfica'}`, boxW - 68);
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
        doc.setTextColor(16, 185, 129); // emerald-600
        doc.text('Resolução: Alta Resolução (Original Persistida)', textX, textY);
      } else if (imgData) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(225, 29, 72); // rose-600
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
  drawSectionHeader('Condução e Atribuição da Tratativa', '2', 14);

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

  // Próxima entrega dinâmica coerente com o estado vigente
  const proximaEntregaTexto = isEncerrada
    ? 'Ocorrência concluída e encerrada (Sem pendências)'
    : (calcularProximaEntrega ? calcularProximaEntrega(record) : (record.proximaEntrega || 'Em condução'));

  const atribuicaoBody: RowInput[] = [
    [
      { content: 'Liderança Responsável:', styles: { fontStyle: 'bold', cellWidth: 35 } },
      { content: liderConducao, styles: { cellWidth: 55 } },
      { content: 'Status da Atribuição:', styles: { fontStyle: 'bold', cellWidth: 35 } },
      { content: atribuicaoConfirmadaStr, styles: { cellWidth: 57 } }
    ],
    [
      { content: 'Prazo da Etapa Atual:', styles: { fontStyle: 'bold' } },
      { content: prazoEtapaTexto },
      { content: 'Próxima Entrega SGQ:', styles: { fontStyle: 'bold' } },
      { content: proximaEntregaTexto }
    ]
  ];

  autoTableFn(doc, {
    startY: currentY,
    margin: { top: 30, bottom: 14, left: margin, right: margin },
    theme: 'grid',
    body: atribuicaoBody,
    styles: { fontSize: 7.5, cellPadding: 2, textColor: [30, 41, 59], lineColor: [226, 232, 240] },
    rowPageBreak: 'avoid'
  });

  currentY = (doc as any).lastAutoTable.finalY + 3;

  // Histórico de Passagens de Bastão (se houver)
  if (record.historicoPassagens && record.historicoPassagens.length > 0) {
    autoTableFn(doc, {
      startY: currentY,
      margin: { left: margin, right: margin },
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
    });
    currentY = (doc as any).lastAutoTable.finalY + 4;
  }

  // =========================================================================
  // SEÇÃO 3: INVESTIGAÇÃO E ANÁLISE DE CAUSA RAIZ (ISHIKAWA 6M + 5 PORQUÊS)
  // =========================================================================
  drawSectionHeader('Investigação e Análise de Causa Raiz', '3', 16);

  // Coleta fiel de Hipóteses 6M cruzando com causas confirmadas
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

        // Verificar se foi confirmada na lista oficial de causas confirmadas
        const confirmadaObj = causasConfirmadasList.find((cc: any) => 
          (cc.descricaoCausa && cc.descricaoCausa.toLowerCase() === texto.toLowerCase() && cc.categoria === dim.nome) ||
          (cc.hipotese && cc.hipotese.toLowerCase() === texto.toLowerCase() && cc.categoria === dim.nome) ||
          (cc.descricaoCausa && cc.descricaoCausa.toLowerCase() === texto.toLowerCase())
        );

        const isConfirmada = Boolean(confirmadaObj || (typeof item === 'object' && item.confirmada));
        let evidencia = '-';
        if (confirmadaObj) {
          evidencia = confirmadaObj.evidenciaComprobatoria || confirmadaObj.evidenciaOuJustificativa || 'Evidência confirmada no sistema';
        } else if (typeof item === 'object') {
          evidencia = item.evidenciaConfirmacao || item.evidenciaDescarte || item.evidenciaComprobatoria || '-';
        }

        const statusDesc = isConfirmada
          ? 'Causa Confirmada'
          : (record.status === 'ENCERRADA' || record.status === 'EM EXECUÇÃO' || record.status === 'AGUARDANDO EFICÁCIA'
              ? 'Hipótese Não Confirmada'
              : 'Em Análise / Descartada');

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

  // Também incluir causas confirmadas cadastradas que não estejam nas listas brutas de strings
  causasConfirmadasList.forEach((cc: any) => {
    const texto = cc.descricaoCausa || cc.hipotese;
    if (!texto) return;
    const cat = cc.categoria || 'Método';
    const key = `${cat}::${texto.toLowerCase()}`;
    if (!causasProcessadas.has(key)) {
      tabela6MRows.push([
        cat,
        texto,
        'Causa Confirmada',
        cc.evidenciaComprobatoria || cc.evidenciaOuJustificativa || 'Evidência confirmada no sistema'
      ]);
      causasProcessadas.add(key);
    }
  });

  if (tabela6MRows.length > 0) {
    autoTableFn(doc, {
      startY: currentY,
      margin: { left: margin, right: margin },
      head: [['Dimensão 6M', 'Hipótese Levantada', 'Status', 'Evidência / Justificativa Técnica']],
      body: tabela6MRows,
      theme: 'grid',
      headStyles: { fillColor: [71, 85, 105], fontSize: 7, textColor: [255, 255, 255], fontStyle: 'bold' },
      styles: { fontSize: 7, cellPadding: 2, lineColor: [226, 232, 240], overflow: 'linebreak' },
      columnStyles: {
        0: { cellWidth: 26 },
        1: { cellWidth: 64 },
        2: { cellWidth: 32 },
        3: { cellWidth: 60 }
      },
      showHead: 'everyPage',
      rowPageBreak: 'avoid',
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 2) {
          if (data.cell.raw === 'Causa Confirmada') {
            data.cell.styles.textColor = [16, 185, 129];
            data.cell.styles.fontStyle = 'bold';
          }
        }
      }
    });
    currentY = (doc as any).lastAutoTable.finalY + 3;
  }

  // Investigação nos Porquês (se houver)
  const cp = record.cincoPorques || record.ishikawa?.cincoPorques;
  const identificacaoPorques = obterIdentificacaoAnalisePorques(cp, record);
  const cpList: { num: number; p: string; r: string }[] = [];
  if (cp) {
    const limitePerguntas = (cp.metodoEscolhido === 3 || (record.nivel === 'INTERMEDIÁRIA' && !cp.metodoEscolhido)) ? 3 : 5;
    if ((cp.r1 || '').trim()) cpList.push({ num: 1, p: cp.p1 || 'Por que este desvio aconteceu?', r: cp.r1.trim() });
    if ((cp.r2 || '').trim()) cpList.push({ num: 2, p: cp.p2 || 'Por que isso ocorreu?', r: cp.r2.trim() });
    if ((cp.r3 || '').trim()) cpList.push({ num: 3, p: cp.p3 || 'Por que a condição anterior persistiu?', r: cp.r3.trim() });
    if (limitePerguntas >= 4 && (cp.r4 || '').trim()) cpList.push({ num: 4, p: cp.p4 || 'Por que isso não foi evitado?', r: cp.r4.trim() });
    if (limitePerguntas >= 5 && (cp.r5 || '').trim()) cpList.push({ num: 5, p: cp.p5 || 'Por que o processo permitiu a ocorrência?', r: cp.r5.trim() });
  }

  if (cpList.length > 0) {
    checkPageBreak(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text(identificacaoPorques, margin, currentY + 3);
    currentY += 4.5;

    autoTableFn(doc, {
      startY: currentY,
      margin: { top: 30, bottom: 14, left: margin, right: margin },
      head: [['Etapa', 'Pergunta Investigativa', 'Resposta / Causa Identificada']],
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
    });
    currentY = (doc as any).lastAutoTable.finalY + 3;
  } else {
    // Sem respostas: apresentar "Análise de Porquês não registrada", sem criar conteúdo fictício
    checkPageBreak(8);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text('Análise de Porquês não registrada', margin, currentY + 2.5);
    currentY += 4.5;
  }

  // FMEA (se houver)
  if (record.fmea && record.fmea.length > 0) {
    autoTableFn(doc, {
      startY: currentY,
      margin: { top: 30, bottom: 14, left: margin, right: margin },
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
    });
    currentY = (doc as any).lastAutoTable.finalY + 3;
  }

  // Causa Raiz Conclusiva
  let causaRaizFinal = record.causaRaizFinal || record.ishikawa?.causaRaizConclusiva;
  if (!causaRaizFinal || !causaRaizFinal.trim()) {
    if (isEncerrada) {
      if (record.dispensaInvestigacao || (record as any).tratamentoSimplificado) {
        causaRaizFinal = record.justificativaDispensaInvestigacao 
          ? `Dispensada formalmente (Tratamento simplificado): ${record.justificativaDispensaInvestigacao}`
          : 'Dispensada formalmente (Tratamento simplificado)';
      } else {
        causaRaizFinal = 'Não informada no encerramento';
      }
    } else {
      causaRaizFinal = 'Investigação em andamento.';
    }
  }

  const causaRaizBody: RowInput[] = [
    [
      { content: 'Causa Raiz Conclusiva Homologada:', styles: { fontStyle: 'bold', cellWidth: 45, fillColor: [240, 253, 244] } },
      { content: causaRaizFinal, styles: { fontStyle: 'bold', textColor: [15, 23, 42] } }
    ]
  ];

  autoTableFn(doc, {
    startY: currentY,
    margin: { top: 30, bottom: 14, left: margin, right: margin },
    theme: 'grid',
    body: causaRaizBody,
    styles: { fontSize: 8, cellPadding: 2.5, lineColor: [187, 247, 208] },
    rowPageBreak: 'avoid'
  });

  currentY = (doc as any).lastAutoTable.finalY + 5;

  // =========================================================================
  // SEÇÃO 4: PLANO DE AÇÃO 5W2H
  // =========================================================================
  drawSectionHeader('Plano de Ação Corretiva (5W2H)', '4', 14);

  const planos = record.planos5W2H || [];
  if (planos.length === 0) {
    autoTableFn(doc, {
      startY: currentY,
      margin: { left: margin, right: margin },
      body: [['Nenhuma ação cadastrada no plano de ação.']],
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 2, textColor: [100, 116, 139] }
    });
    currentY = (doc as any).lastAutoTable.finalY + 4;
  } else {
    autoTableFn(doc, {
      startY: currentY,
      margin: { top: 30, bottom: 14, left: margin, right: margin },
      head: [['O quê (What)', 'Por quê (Why)', 'Onde / Quem', 'Quando (Prazo)', 'Como (How)', 'Custo (R$)', 'Status', 'Evidência / Justificativa']],
      body: planos.map(p => [
        p.what?.trim() || 'Não informado',
        p.why?.trim() || 'Não informado',
        `${p.where?.trim() || 'Não informado'}\nResp: ${p.who?.trim() || 'Não informado'}`,
        formatLocalDateBr(p.whenDeadline),
        p.how?.trim() || 'Não informado',
        typeof p.howMuch === 'number' && p.howMuch > 0 ? `R$ ${p.howMuch.toFixed(2)}` : 'Sem custo',
        p.status || 'Pendente',
        p.evidenciaConclusao?.trim() 
          ? `Evidência: ${p.evidenciaConclusao.trim()}` 
          : (p.justificativaDispensa?.trim() ? `Dispensa: ${p.justificativaDispensa.trim()}` : (p.status === 'Concluído' ? 'Evidência não anexada' : 'Pendente'))
      ]),
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], fontSize: 7, textColor: [255, 255, 255], fontStyle: 'bold' },
      styles: { fontSize: 7, cellPadding: 2, lineColor: [226, 232, 240], overflow: 'linebreak' },
      columnStyles: {
        0: { cellWidth: 26 },
        1: { cellWidth: 24 },
        2: { cellWidth: 24 },
        3: { cellWidth: 16 },
        4: { cellWidth: 28 },
        5: { cellWidth: 16 },
        6: { cellWidth: 18 },
        7: { cellWidth: 30 }
      },
      showHead: 'everyPage',
      rowPageBreak: 'avoid',
      didParseCell: (data) => {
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
    });
    currentY = (doc as any).lastAutoTable.finalY + 5;
  }

  // =========================================================================
  // SEÇÃO 5: EFICÁCIA E APROVAÇÃO FORMAL
  // =========================================================================
  drawSectionHeader('Avaliação de Eficácia e Aprovação Formal', '5', 16);

  const ef = record.eficacia || {} as any;
  const isDispensada = Boolean(record.dispensaEficacia);

  let eficaciaBody: RowInput[] = [];

  if (isDispensada) {
    eficaciaBody = [
      [
        { content: 'Situação da Eficácia:', styles: { fontStyle: 'bold', cellWidth: 38 } },
        { content: 'DISPENSA FORMAL AUTORIZADA', styles: { fontStyle: 'bold', textColor: [59, 130, 246], cellWidth: 52 } },
        { content: 'Dispensado Por:', styles: { fontStyle: 'bold', cellWidth: 32 } },
        { content: record.dispensadoPor || 'Gestor Autorizado', styles: { cellWidth: 60 } }
      ],
      [
        { content: 'Data da Dispensa:', styles: { fontStyle: 'bold' } },
        { content: formatLocalDateBr(record.dispensadoEm) },
        { content: 'Criticidade do Desvio:', styles: { fontStyle: 'bold' } },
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
        { content: 'Parecer de Eficácia:', styles: { fontStyle: 'bold', cellWidth: 38 } },
        { 
          content: statusEficaz, 
          styles: { 
            fontStyle: 'bold', 
            textColor: statusEficaz === 'Eficaz' ? [16, 185, 129] : (statusEficaz === 'Ineficaz' ? [225, 29, 72] : [217, 119, 6]), 
            cellWidth: 52 
          } 
        },
        { content: 'Responsável pela Verificação:', styles: { fontStyle: 'bold', cellWidth: 32 } },
        { content: ef.responsavel?.trim() || 'Não avaliado', styles: { cellWidth: 60 } }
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

  autoTableFn(doc, {
    startY: currentY,
    margin: { top: 30, bottom: 14, left: margin, right: margin },
    body: eficaciaBody,
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2, textColor: [30, 41, 59], lineColor: [226, 232, 240] },
    rowPageBreak: 'avoid'
  });

  currentY = (doc as any).lastAutoTable.finalY + 3;

  // Histórico de Reavaliações de Eficácia (se houver rastreabilidade)
  if (ef.historicoPareceres && ef.historicoPareceres.length > 0) {
    autoTableFn(doc, {
      startY: currentY,
      margin: { top: 30, bottom: 14, left: margin, right: margin },
      head: [['Data da Reavaliação', 'Responsável', 'Resultado Anterior', 'Parecer Arquivado', 'Motivo da Nova Avaliação']],
      body: ef.historicoPareceres.map((h: any) => [
        formatLocalDateBr(h.data),
        h.responsavel || '-',
        h.status || '-',
        h.parecer || '-',
        h.motivoInvalidacao || h.motivoReavaliacao || 'Ajuste ou complementação no plano de ação'
      ]),
      theme: 'grid',
      headStyles: { fillColor: [100, 116, 139], fontSize: 6.5, textColor: [255, 255, 255] },
      styles: { fontSize: 6.5, cellPadding: 1.5, lineColor: [226, 232, 240] },
      showHead: 'everyPage',
      rowPageBreak: 'avoid'
    });
    currentY = (doc as any).lastAutoTable.finalY + 3;
  }

  // Bloco de Aprovação Formal da Liderança / SGQ
  const exigencias = getExigenciasCriticidade(record.gravidade || 'Média');
  const temAprovacaoRegistrada = !!record.aprovacao && (!!record.aprovacao.status || !!record.aprovacao.aprovador || !!record.aprovacao.parecer);
  const requerAprovacao = exigencias.requerAprovacaoFormal;

  if (temAprovacaoRegistrada || requerAprovacao) {
    const isNaoExigida = record.aprovacao?.status === 'NaoExigida' || (!record.aprovacao && !requerAprovacao);
    let statusAprovacao = isNaoExigida ? 'Não Exigida (SGQ)' : (record.aprovacao?.status || 'Pendente de Aprovação');
    if (statusAprovacao === 'Aprovado') statusAprovacao = 'Aprovado Formalmente';

    const aprovadorNome = record.aprovacao?.aprovador?.trim() || (isNaoExigida ? 'Não exigido' : 'Pendente');
    const dataAprovacaoStr = record.aprovacao?.dataAprovacao ? formatLocalDateBr(record.aprovacao.dataAprovacao) : (isNaoExigida ? 'N/A' : 'Pendente');
    const parecerAprovacao = isNaoExigida
      ? `Aprovação formal de liderança não exigida para ocorrência de criticidade ${record.gravidade || 'Média'}.`
      : (record.aprovacao?.parecer?.trim() || (record.aprovacao?.status === 'Aprovado' ? 'Aprovação registrada formalmente pela liderança.' : 'Aguardando parecer formal da liderança.'));

    const aprovacaoBody: RowInput[] = [
      [
        { content: 'Aprovação Formal Liderança / SGQ:', styles: { fontStyle: 'bold', cellWidth: 38 } },
        { 
          content: statusAprovacao, 
          styles: { 
            fontStyle: 'bold', 
            textColor: record.aprovacao?.status === 'Aprovado' ? [16, 185, 129] : (record.aprovacao?.status === 'Rejeitado' ? [225, 29, 72] : [217, 119, 6]),
            cellWidth: 52 
          } 
        },
        { content: 'Aprovador Responsável:', styles: { fontStyle: 'bold', cellWidth: 32 } },
        { content: aprovadorNome, styles: { cellWidth: 60 } }
      ],
      [
        { content: 'Data da Aprovação:', styles: { fontStyle: 'bold' } },
        { content: dataAprovacaoStr },
        { content: 'Regra de Homologação:', styles: { fontStyle: 'bold' } },
        { content: requerAprovacao ? 'Obrigatória (Criticidade Alta / Crítica)' : 'Simplificada (Baixa / Média)' }
      ],
      [
        { content: 'Parecer Técnico da Aprovação:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
        { content: parecerAprovacao, colSpan: 3, styles: { textColor: [15, 23, 42] } }
      ]
    ];

    autoTableFn(doc, {
      startY: currentY,
      margin: { top: 30, bottom: 14, left: margin, right: margin },
      body: aprovacaoBody,
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 2, textColor: [30, 41, 59], lineColor: [226, 232, 240] },
      rowPageBreak: 'avoid'
    });
    currentY = (doc as any).lastAutoTable.finalY + 3;
  }

  // =========================================================================
  // SEÇÃO 6: ENCERRAMENTO E AUDITORIA
  // =========================================================================
  drawSectionHeader('Encerramento e Trilha de Auditoria SGQ', '6', 14);

  const isEfetivamenteEncerrada = (record.status === 'ENCERRADA' || record.workflowStage === 'encerrada') && Boolean(record.dataEncerramento || record.encerradoPor);

  let dataEncerramentoTexto = 'Não encerrada';
  let autorEncerramentoTexto = 'Não encerrada';

  if (isEfetivamenteEncerrada) {
    dataEncerramentoTexto = record.dataEncerramento ? formatLocalDateBr(record.dataEncerramento) : 'Data não informada';
    // Usar exclusivamente autor e data registrados no evento correspondente, sem recorrer ao emitente ou responsável atual
    autorEncerramentoTexto = record.encerradoPor || (record.status === 'ENCERRADA' && record.atualizadoPor ? record.atualizadoPor : 'Autor não informado');
  } else {
    dataEncerramentoTexto = 'Não encerrada';
    autorEncerramentoTexto = 'Não encerrada';
  }

  const abrangenciaTexto = record.abrangenciaAvaliada
    ? `Sim - ${record.abrangenciaOndeMais?.trim() || 'Sem desvios similares em outras áreas'}`
    : 'Não avaliada';

  const encerramentoData: RowInput[] = [
    [
      { content: 'Data do Encerramento:', styles: { fontStyle: 'bold', cellWidth: 38 } },
      { content: dataEncerramentoTexto, styles: { cellWidth: 52 } },
      { content: 'Autoria do Encerramento:', styles: { fontStyle: 'bold', cellWidth: 32 } },
      { content: autorEncerramentoTexto, styles: { cellWidth: 60 } }
    ],
    [
      { content: 'Status Geral:', styles: { fontStyle: 'bold' } },
      { content: record.statusGeral || (isEfetivamenteEncerrada ? 'Concluído' : 'Em Andamento') },
      { content: 'Abrangência Avaliada:', styles: { fontStyle: 'bold' } },
      { content: abrangenciaTexto }
    ]
  ];

  autoTableFn(doc, {
    startY: currentY,
    margin: { top: 30, bottom: 14, left: margin, right: margin },
    body: encerramentoData,
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2, textColor: [30, 41, 59], lineColor: [226, 232, 240] },
    rowPageBreak: 'avoid'
  });

  currentY = (doc as any).lastAutoTable.finalY + 3;

  // Retificações pós-encerramento (se houver)
  if (record.retificacoesPosEncerramento && record.retificacoesPosEncerramento.length > 0) {
    checkPageBreak(25);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105); // slate-600
    doc.text('ADITIVOS E RETIFICAÇÕES AUDITADAS PÓS-ENCERRAMENTO', margin, currentY);
    currentY += 4;

    autoTableFn(doc, {
      startY: currentY,
      margin: { top: 30, bottom: 14, left: margin, right: margin },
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
        0: { cellWidth: 26 },
        1: { cellWidth: 26 },
        2: { cellWidth: 28 },
        3: { cellWidth: 51 },
        4: { cellWidth: 51 }
      },
      showHead: 'everyPage',
      rowPageBreak: 'auto'
    });
    currentY = (doc as any).lastAutoTable.finalY + 4;
  }

  // --- RODAPÉ COM PAGINAÇÃO EM TODAS AS PÁGINAS ---
  const totalPages = (doc as any).internal.pages.length - 1;
  const dataEmissaoStr = new Date().toLocaleString('pt-BR');

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    // Linha divisória do rodapé
    doc.setDrawColor(203, 213, 225); // slate-300
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139); // slate-500
    doc.text(
      `Caprinexus SGQ  |  Ocorrência ${record.numRegistro}  |  Emitido em: ${dataEmissaoStr}`,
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
 * Dispara o download automático do PDF estruturado do Dossiê.
 */
export async function downloadNcAc2DossiePdf(record: NcAc2Record): Promise<void> {
  const doc = await generateNcAc2DossiePdf(record);
  const cleanId = (record.numRegistro || 'NCAC').replace(/[^a-zA-Z0-9-_]/g, '_');
  doc.save(`Dossie_${cleanId}.pdf`);
}

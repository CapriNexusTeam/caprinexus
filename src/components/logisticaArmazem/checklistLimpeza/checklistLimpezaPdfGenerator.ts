import jsPDFModule, { jsPDF } from 'jspdf';

// Construtor compatível tanto com bundle Vite de produção quanto execução de testes em Node
const SafeJsPDF =
  (typeof jsPDF === 'function' ? jsPDF : undefined) ||
  (typeof jsPDFModule === 'function' ? jsPDFModule : undefined) ||
  (jsPDFModule as any)?.jsPDF ||
  (jsPDFModule as any)?.default;
import {
  ChecklistLimpezaLinha,
  ETAPAS_LIMPEZA_CONFIG,
  getEtapasLimpezaConfigPorLinha,
  getFotosEtapa,
  normalizarLinhaOperacao
} from './types';
import {
  ChecklistLimpezaService,
  formatarDuracaoLimpeza
} from './checklistLimpezaService';

async function resolverImagemParaPdf(url: string): Promise<string> {
  if (!url) return '';
  if (url.startsWith('data:image/')) return url;
  if (typeof fetch !== 'function' || typeof FileReader === 'undefined') return url;
  try {
    const resp = await fetch(url);
    if (!resp.ok) return url;
    const blob = await resp.blob();
    return await new Promise<string>(resolve => {
      const reader = new FileReader();
      reader.onload = () => resolve((reader.result as string) || url);
      reader.onerror = () => resolve(url);
      reader.readAsDataURL(blob);
    });
  } catch {
    return url;
  }
}

/**
 * Converte data ISO ou YYYY-MM-DD para formato brasileiro dd/mm/aaaa
 */
function formatarDataBR(dataStr?: string): string {
  if (!dataStr) return '—';
  if (dataStr.includes('T')) {
    const d = new Date(dataStr);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('pt-BR');
    }
  }
  const parts = dataStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dataStr;
}

/**
 * Converte data e hora para formato brasileiro dd/mm/aaaa HH:mm
 */
function formatarDataHoraBR(dataStr?: string): string {
  if (!dataStr) return '—';
  const d = new Date(dataStr);
  if (isNaN(d.getTime())) return dataStr;
  return `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
}

/**
 * Traduz status do checklist para português amigável
 */
function formatarStatus(status: string): { label: string; cor: [number, number, number] } {
  switch (status) {
    case 'APROVADO':
      return { label: 'Aprovado e Linha Liberada', cor: [16, 185, 129] }; // emerald-500
    case 'AGUARDANDO_APROVACAO':
      return { label: 'Aguardando Aprovação (Etapa 8)', cor: [245, 158, 11] }; // amber-500
    case 'REPROVADO':
      return { label: 'Correção Solicitada', cor: [239, 68, 68] }; // rose-500
    case 'EM_ANDAMENTO':
    default:
      return { label: 'Em Andamento', cor: [14, 165, 233] }; // sky-500
  }
}

/**
 * Traduz o status da etapa
 */
function formatarStatusEtapa(statusEtapa?: string, concluida?: boolean): { label: string; cor: [number, number, number] } {
  if (concluida) {
    return { label: 'CONCLUÍDA', cor: [16, 185, 129] };
  }
  if (statusEtapa === 'REPROVADA') {
    return { label: 'CORREÇÃO SOLICITADA', cor: [239, 68, 68] };
  }
  if (statusEtapa === 'EM_ANDAMENTO') {
    return { label: 'EM ANDAMENTO', cor: [14, 165, 233] };
  }
  return { label: 'PENDENTE', cor: [100, 116, 139] };
}

/**
 * Gerador de Relatório Oficial em PDF do Checklist de Limpeza da Linha
 */
export async function gerarRelatorioLimpezaLinhaPDF(checklist: ChecklistLimpezaLinha): Promise<void> {
  const doc = new SafeJsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const maxY = pageHeight - margin - 10; // Espaço reservado para o rodapé

  let currentY = margin;

  // Função para desenhar o rodapé em todas as páginas ao final
  const desenharRodapes = () => {
    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, pageHeight - 12, contentWidth, 0.5, 'F');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184); // slate-400
      doc.text(
        `Caprinexus • Sistema de Gestão Operacional de Armazém • Limpeza da Linha (${checklist.linha || 'Armazém'})`,
        margin,
        pageHeight - 6
      );
      doc.text(`Página ${p} de ${totalPages}`, pageWidth - margin, pageHeight - 6, { align: 'right' });
    }
  };

  // Função auxiliar para verificar quebra de página
  const checkPageBreak = (neededHeight: number) => {
    if (currentY + neededHeight > maxY) {
      doc.addPage();
      currentY = margin;
      desenharCabecalhoSecundario();
    }
  };

  const desenharCabecalhoSecundario = () => {
    doc.setFillColor(15, 23, 42); // slate-900
    doc.rect(margin, currentY, contentWidth, 10, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);
    doc.text(`CAPRINEXUS — ${checklist.linha.toUpperCase()} (CONTINUAÇÃO)`, margin + 4, currentY + 6.5);
    currentY += 14;
  };

  // ==========================================
  // 1. CABEÇALHO PRINCIPAL
  // ==========================================
  doc.setFillColor(15, 23, 42); // slate-900
  doc.roundedRect(margin, currentY, contentWidth, 24, 2, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('CAPRINEXUS — RELATÓRIO DE LIMPEZA DA LINHA', margin + 6, currentY + 9);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225); // slate-300
  doc.text(
    `Linha: ${checklist.linha} • Lote: ${checklist.lote || '—'} • Execução: ${formatarDataBR(checklist.dataExecucao)} • Emissão: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`,
    margin + 6,
    currentY + 16.5
  );

  currentY += 28;

  // ==========================================
  // 2. PAINEL DE DADOS GERAIS DO CHECKLIST
  // ==========================================
  const st = formatarStatus(checklist.status);
  doc.setFillColor(248, 250, 252); // slate-50
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.roundedRect(margin, currentY, contentWidth, 22, 2, 2, 'FD');

  // Coluna 1: Linha e Responsável
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('RESPONSÁVEL PELA LIMPEZA:', margin + 4, currentY + 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(checklist.responsavelLimpeza || 'Não informado', margin + 4, currentY + 11.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Lote: ${checklist.lote || 'Não informado'} • Início: ${checklist.horarioInicio || '—'} • Conclusão: ${checklist.horarioConclusao || '—'}`, margin + 4, currentY + 17.5);

  // Coluna 2: Status Geral e Ciclo
  const col2X = margin + 110;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('STATUS DO CHECKLIST:', col2X, currentY + 6);

  // Badge Status
  doc.setFillColor(st.cor[0], st.cor[1], st.cor[2]);
  doc.roundedRect(col2X, currentY + 8, 66, 6.5, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text(st.label.toUpperCase(), col2X + 33, currentY + 12.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Ciclo de Avaliação: ${checklist.cicloAprovacao || 1}`, col2X, currentY + 18.5);

  currentY += 26;

  // ==========================================
  // 3. PARECER TÉCNICO DE APROVAÇÃO (SE HOUVER)
  // ==========================================
  if (checklist.aprovacaoFinal) {
    const ap = checklist.aprovacaoFinal;
    const isAprov = ap.decisao === 'APROVADO';

    checkPageBreak(30);

    doc.setFillColor(isAprov ? 236 : 254, isAprov ? 253 : 242, isAprov ? 245 : 242); // emerald-50 ou rose-50
    doc.setDrawColor(isAprov ? 16 : 239, isAprov ? 185 : 68, isAprov ? 129 : 68);
    doc.roundedRect(margin, currentY, contentWidth, 24, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(isAprov ? 6 : 159, isAprov ? 95 : 18, isAprov ? 70 : 57);
    doc.text(
      isAprov ? 'CONFERÊNCIA TÉCNICA FINAL: LINHA APROVADA' : 'CONFERÊNCIA TÉCNICA: CORREÇÃO SOLICITADA',
      margin + 4,
      currentY + 6.5
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text(`Aprovador: ${ap.nomeAprovador} • Data/Hora: ${formatarDataHoraBR(ap.dataHora)}`, margin + 4, currentY + 12);

    if (ap.parecer) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      const splitParecer = doc.splitTextToSize(`Parecer: "${ap.parecer}"`, contentWidth - 8);
      doc.text(splitParecer, margin + 4, currentY + 17.5);
    }

    currentY += 28;
  }

  // ==========================================
  // 3.5. TEMPO DE EXECUÇÃO DA LIMPEZA
  // ==========================================
  const tempos = ChecklistLimpezaService.calcularTemposChecklist(checklist);
  checkPageBreak(82);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('TEMPO DE EXECUÇÃO DA LIMPEZA', margin, currentY);
  currentY += 4.5;

  // Painel resumo início / conclusão / tempo total
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, currentY, contentWidth, 14, 1.5, 1.5, 'FD');

  const inicioTexto = tempos.inicioRealIso
    ? formatarDataHoraBR(tempos.inicioRealIso)
    : `${formatarDataBR(checklist.dataExecucao)} às ${checklist.horarioInicio || '—'}`;
  const conclusaoTexto = tempos.conclusaoRealIso
    ? formatarDataHoraBR(tempos.conclusaoRealIso)
    : checklist.horarioConclusao
      ? `${formatarDataBR(checklist.dataExecucao)} às ${checklist.horarioConclusao}`
      : 'Em andamento';
  const totalTexto =
    tempos.tempoTotalMs !== undefined
      ? formatarDuracaoLimpeza(tempos.tempoTotalMs, 'total')
      : 'Em andamento';

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('INÍCIO:', margin + 4, currentY + 5.5);
  doc.text('CONCLUSÃO:', margin + 68, currentY + 5.5);
  doc.text('TEMPO TOTAL:', margin + 132, currentY + 5.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(inicioTexto, margin + 4, currentY + 10.5);
  doc.text(conclusaoTexto, margin + 68, currentY + 10.5);
  doc.setTextColor(13, 148, 136); // teal-600
  doc.text(totalTexto, margin + 132, currentY + 10.5);

  currentY += 17;

  // Cabeçalho da tabela de tempos por etapa
  doc.setFillColor(15, 23, 42);
  doc.rect(margin, currentY, contentWidth, 6.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  doc.text('ETAPA', margin + 4, currentY + 4.5);
  doc.text('DESCRIÇÃO', margin + 22, currentY + 4.5);
  doc.text('TEMPO GASTO', margin + contentWidth - 4, currentY + 4.5, { align: 'right' });
  currentY += 6.5;

  tempos.etapas.forEach((etTempo, idxRow) => {
    checkPageBreak(7);
    if (idxRow % 2 === 0) {
      doc.setFillColor(248, 250, 252);
    } else {
      doc.setFillColor(255, 255, 255);
    }
    doc.setDrawColor(226, 232, 240);
    doc.rect(margin, currentY, contentWidth, 6, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`${etTempo.numero}`, margin + 6, currentY + 4.2);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const descSplit = doc.splitTextToSize(etTempo.titulo, contentWidth - 62);
    doc.text(descSplit[0] || etTempo.titulo, margin + 22, currentY + 4.2);

    const textoTempo =
      etTempo.tempoGastoMs !== undefined
        ? formatarDuracaoLimpeza(etTempo.tempoGastoMs, 'tabela')
        : etTempo.concluida
          ? 'Não registrado'
          : 'Pendente';

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(etTempo.tempoGastoMs !== undefined ? 13 : 100, etTempo.tempoGastoMs !== undefined ? 148 : 116, etTempo.tempoGastoMs !== undefined ? 136 : 139);
    doc.text(textoTempo, margin + contentWidth - 4, currentY + 4.2, { align: 'right' });
    currentY += 6;
  });

  // Linha de destaque do Tempo Total
  doc.setFillColor(240, 253, 250);
  doc.setDrawColor(20, 184, 166);
  doc.rect(margin, currentY, contentWidth, 7, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 118, 110);
  doc.text(`Tempo total: ${totalTexto}.`, margin + 4, currentY + 4.8);
  currentY += 12;

  // ==========================================
  // 4. DETALHAMENTO DE TODAS AS 8 ETAPAS
  // ==========================================
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('ETAPAS DO CHECKLIST E REGISTROS FOTOGRÁFICOS', margin, currentY);
  currentY += 5;

  for (const etapaDef of getEtapasLimpezaConfigPorLinha(checklist.linha)) {
    const reg = checklist.etapas[etapaDef.numero];
    const isConcluida = Boolean(reg?.concluida);
    const fotos = getFotosEtapa(reg, checklist.id, etapaDef.numero);
    const stEtapa = formatarStatusEtapa(reg?.statusEtapa, isConcluida);
    const tempoEtapaInfo = tempos.etapas.find(t => t.numero === etapaDef.numero);

    // Estima altura base do bloco da etapa (sem fotos)
    const baseHeight = 18;
    checkPageBreak(baseHeight + (fotos.length > 0 ? 55 : 0));

    // Cabeçalho da Etapa
    doc.setFillColor(241, 245, 249); // slate-100
    doc.setDrawColor(203, 213, 225); // slate-300
    doc.roundedRect(margin, currentY, contentWidth, 8, 1, 1, 'FD');

    // Número e Título
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    const tituloEtapa = `Etapa ${etapaDef.numero}: ${etapaDef.titulo}`;
    doc.text(tituloEtapa, margin + 3, currentY + 5.5);

    // Badge Situação
    doc.setFillColor(stEtapa.cor[0], stEtapa.cor[1], stEtapa.cor[2]);
    doc.roundedRect(margin + contentWidth - 36, currentY + 1.5, 33, 5, 1, 1, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(255, 255, 255);
    doc.text(stEtapa.label, margin + contentWidth - 19.5, currentY + 5, { align: 'center' });

    currentY += 10;

    // Descrição da Etapa
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    const splitDesc = doc.splitTextToSize(etapaDef.descricao, contentWidth - 6);
    doc.text(splitDesc, margin + 2, currentY + 2);
    currentY += splitDesc.length * 3.5 + 2;

    // Informações de conclusão / responsável / tempo gasto
    if (isConcluida) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(16, 185, 129); // emerald-600
      const tempoStr =
        tempoEtapaInfo?.tempoGastoMs !== undefined
          ? ` • Tempo gasto: ${formatarDuracaoLimpeza(tempoEtapaInfo.tempoGastoMs, 'tabela')}`
          : '';
      const isRecebimentoEtapa5SemFoto =
        normalizarLinhaOperacao(checklist.linha) === 'Recebimento' &&
        etapaDef.numero === 5 &&
        !etapaDef.fotoObrigatoria &&
        fotos.length === 0;
      const modoConfirmacaoStr = isRecebimentoEtapa5SemFoto
        ? ' • Confirmação por flag (sem foto)'
        : '';
      const dataConclusaoStr = reg?.dataHoraConclusao
        ? ` em ${formatarDataHoraBR(reg.dataHoraConclusao)}`
        : '';
      doc.text(
        `✓ Concluída por ${reg?.responsavel || checklist.responsavelLimpeza}${dataConclusaoStr}${tempoStr}${modoConfirmacaoStr}`,
        margin + 2,
        currentY + 2
      );
      currentY += 5;
    }

    // Observações ou ressalvas da etapa
    if (reg?.observacoes) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.5);
      doc.setTextColor(51, 65, 85);
      const splitObs = doc.splitTextToSize(`Obs: ${reg.observacoes}`, contentWidth - 6);
      doc.text(splitObs, margin + 2, currentY + 2);
      currentY += splitObs.length * 3.5 + 2;
    }

    if (reg?.motivoReprovacao) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(239, 68, 68);
      const splitMotivo = doc.splitTextToSize(`Ressalva da Conferência: ${reg.motivoReprovacao}`, contentWidth - 6);
      doc.text(splitMotivo, margin + 2, currentY + 2);
      currentY += splitMotivo.length * 3.5 + 2;
    }

    // ==========================================
    // RENDERIZAÇÃO DAS FOTOS DA ETAPA
    // ==========================================
    if (fotos.length > 0) {
      currentY += 2;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`EVIDÊNCIAS FOTOGRÁFICAS (${fotos.length} foto${fotos.length > 1 ? 's' : ''}):`, margin + 2, currentY + 2);
      currentY += 5;

      // Layout em grid de 2 colunas para excelente visualização e detalhamento
      const imgWidth = (contentWidth - 6) / 2; // ~88mm
      const imgHeight = 56; // proporção 3:2 aproximadamente

      for (let i = 0; i < fotos.length; i += 2) {
        // Verifica se o par de imagens cabe na página atual (com 2 linhas de legenda)
        checkPageBreak(imgHeight + 16);

        const f1 = fotos[i];
        const f2 = fotos[i + 1];

        // Foto 1
        try {
          const imgData1 = await resolverImagemParaPdf(f1.url);
          doc.setDrawColor(203, 213, 225);
          doc.rect(margin, currentY, imgWidth, imgHeight, 'S');
          doc.addImage(imgData1, undefined, margin + 0.5, currentY + 0.5, imgWidth - 1, imgHeight - 1);

          // Linha 1 de legenda: Etapa e Lote
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6.8);
          doc.setTextColor(15, 23, 42);
          doc.text(
            `Etapa ${etapaDef.numero}: ${etapaDef.titulo} • Lote: ${checklist.lote || '—'}`,
            margin + 1,
            currentY + imgHeight + 3.8
          );

          // Linha 2 de legenda: Data e horário reais de captura da foto
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(6.5);
          doc.setTextColor(71, 85, 105);
          doc.text(
            `Foto ${i + 1} capturada em: ${formatarDataHoraBR(f1.enviadoEm)}`,
            margin + 1,
            currentY + imgHeight + 7.2
          );
        } catch (err) {
          console.warn('Erro ao inserir foto no PDF:', err);
        }

        // Foto 2 (se houver)
        if (f2) {
          try {
            const imgData2 = await resolverImagemParaPdf(f2.url);
            const x2 = margin + imgWidth + 6;
            doc.setDrawColor(203, 213, 225);
            doc.rect(x2, currentY, imgWidth, imgHeight, 'S');
            doc.addImage(imgData2, undefined, x2 + 0.5, currentY + 0.5, imgWidth - 1, imgHeight - 1);

            // Linha 1 de legenda: Etapa e Lote
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(6.8);
            doc.setTextColor(15, 23, 42);
            doc.text(
              `Etapa ${etapaDef.numero}: ${etapaDef.titulo} • Lote: ${checklist.lote || '—'}`,
              x2 + 1,
              currentY + imgHeight + 3.8
            );

            // Linha 2 de legenda: Data e horário reais de captura da foto
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(6.5);
            doc.setTextColor(71, 85, 105);
            doc.text(
              `Foto ${i + 2} capturada em: ${formatarDataHoraBR(f2.enviadoEm)}`,
              x2 + 1,
              currentY + imgHeight + 7.2
            );
          } catch (err) {
            console.warn('Erro ao inserir foto no PDF:', err);
          }
        }

        currentY += imgHeight + 11;
      }
    }

    currentY += 4;

    // Após a Etapa 8: Confirmação oficial de liberação da linha
    if (etapaDef.numero === 8 && (checklist.linhaAptaParaRecebimento || checklist.status === 'APROVADO')) {
      checkPageBreak(22);
      doc.setFillColor(236, 253, 245); // emerald-50
      doc.setDrawColor(16, 185, 129); // emerald-500
      doc.roundedRect(margin, currentY, contentWidth, 16, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(6, 95, 70); // emerald-800
      doc.text('LINHA APROVADA E LIBERADA PARA OPERAÇÃO', margin + 4, currentY + 6.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(4, 120, 87); // emerald-700
      const lib = checklist.liberacaoRecebimento;
      const descLib = lib
        ? `Aprovada por ${lib.aprovadoPor} em ${formatarDataHoraBR(lib.dataHora)}. Linha oficialmente liberada para operação de recebimento.`
        : 'Linha oficialmente aprovada na Etapa 8 e apta para operação.';
      doc.text(descLib, margin + 4, currentY + 12);
      currentY += 20;
    }
  }

  // ==========================================
  // 5. HISTÓRICO DE AUDITORIA DO CHECKLIST
  // ==========================================
  if (checklist.historico && checklist.historico.length > 0) {
    checkPageBreak(35);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('TRILHA DE AUDITORIA E EVENTOS', margin, currentY);
    currentY += 5;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, currentY, contentWidth, 6, 1, 1, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text('DATA/HORA', margin + 3, currentY + 4);
    doc.text('USUÁRIO', margin + 38, currentY + 4);
    doc.text('AÇÃO E DETALHES', margin + 80, currentY + 4);

    currentY += 8;

    for (const evt of checklist.historico.slice(0, 12)) {
      checkPageBreak(8);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(51, 65, 85);

      doc.text(formatarDataHoraBR(evt.dataHora), margin + 3, currentY + 3);
      doc.text(evt.usuario || 'Sistema', margin + 38, currentY + 3);

      const textoAcao = `${evt.acao}${evt.detalhes ? ` — ${evt.detalhes}` : ''}`;
      const splitAcao = doc.splitTextToSize(textoAcao, contentWidth - 82);
      doc.text(splitAcao[0] || '', margin + 80, currentY + 3);

      currentY += 5.5;
    }
  }

  // Desenha os rodapés com numeração de páginas em todo o documento
  desenharRodapes();

  // Salva o documento com nome descritivo e seguro
  const nomeLimpoLinha = checklist.linha.replace(/[^a-zA-Z0-9]/g, '_');
  const nomeArquivo = `Relatorio_Limpeza_${nomeLimpoLinha}_${checklist.dataExecucao}.pdf`;
  doc.save(nomeArquivo);
}

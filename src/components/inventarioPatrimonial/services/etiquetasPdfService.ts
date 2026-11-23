// src/components/inventarioPatrimonial/services/etiquetasPdfService.ts
// Gerador Oficial de Etiquetas e Plaquetas Patrimoniais em PDF
// Formato A4 Vertical (Retrato) com até 5 etiquetas por página + Formato Térmico

import jsPDF from 'jspdf';
import QRCode from 'qrcode';
import { AssetRecord } from '../types';
import { getMacroAreaLabel } from '../utils';

export type EtiquetaPdfFormat = 'A4_PORTRAIT_5' | 'THERMAL_100x60';

interface GerarEtiquetasOptions {
  assets: AssetRecord[];
  format?: EtiquetaPdfFormat;
  unidadePadrao?: string;
  onProgress?: (current: number, total: number) => void;
}

export async function gerarEtiquetasPdfHorizontal({
  assets,
  format = 'A4_PORTRAIT_5',
  unidadePadrao = 'Matriz Capricornio',
  onProgress
}: GerarEtiquetasOptions): Promise<void> {
  if (!assets || assets.length === 0) {
    throw new Error('Nenhum ativo selecionado para geração de etiquetas.');
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://talos-capricornio-app.web.app';

  // 1. Pré-gerar QR codes de todos os ativos de forma assíncrona
  const qrCodesMap = new Map<string, string>();
  for (let i = 0; i < assets.length; i++) {
    const asset = assets[i];
    const publicUrl = `${origin}/#/ativo/${encodeURIComponent(asset.tag)}`;
    try {
      const qrDataUrl = await QRCode.toDataURL(publicUrl, {
        width: 350,
        margin: 1,
        color: {
          dark: '#0f172a',
          light: '#ffffff'
        }
      });
      qrCodesMap.set(asset.id, qrDataUrl);
    } catch (err) {
      console.error(`Erro ao gerar QR Code para ${asset.tag}:`, err);
    }
    if (onProgress) {
      onProgress(i + 1, assets.length);
    }
  }

  if (format === 'THERMAL_100x60') {
    // Formato Rolo Térmico / Bobina: 100mm x 60mm Horizontal por página
    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: [60, 100] // altura 60mm, largura 100mm
    });

    assets.forEach((asset, index) => {
      if (index > 0) doc.addPage([60, 100], 'landscape');
      renderPlaquetaThermal(doc, asset, 0, 0, 100, 60, qrCodesMap.get(asset.id), unidadePadrao);
    });

    doc.save(`etiquetas_termicas_${assets.length}_ativos.pdf`);
  } else {
    // Formato Folha A4 Retrato (Vertical): 210mm x 297mm
    // Exatamente até 5 etiquetas por página empilhadas verticalmente
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const marginX = 14;
    const marginY = 12;
    const labelWidth = 182;
    const labelHeight = 49;
    const gapY = 3.5;
    const labelsPerPage = 5;

    assets.forEach((asset, index) => {
      const posOnPage = index % labelsPerPage;

      if (index > 0 && posOnPage === 0) {
        doc.addPage('a4', 'portrait');
      }

      const x = marginX;
      const y = marginY + posOnPage * (labelHeight + gapY);

      renderPlaquetaA4Vertical(
        doc,
        asset,
        x,
        y,
        labelWidth,
        labelHeight,
        qrCodesMap.get(asset.id),
        unidadePadrao
      );
    });

    doc.save(`etiquetas_a4_vertical_${assets.length}_ativos.pdf`);
  }
}

/**
 * Renderiza uma plaqueta industrial horizontal (190mm x 52mm) na folha A4 Vertical (Retrato)
 */
function renderPlaquetaA4Vertical(
  doc: jsPDF,
  asset: AssetRecord,
  x: number,
  y: number,
  w: number,
  h: number,
  qrDataUrl: string | undefined,
  unidadePadrao: string
) {
  // Borda guia de corte pontilhada
  doc.setDrawColor(203, 213, 225); // slate-300
  doc.setLineDashPattern([2, 2], 0);
  doc.rect(x, y, w, h);
  doc.setLineDashPattern([], 0); // reset

  // Padding interno da plaqueta
  const p = 1.5;
  const px = x + p;
  const py = y + p;
  const pw = w - (p * 2);
  const ph = h - (p * 2);

  // Moldura principal com cantos suavemente arredondados
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(15, 23, 42); // slate-900
  doc.setLineWidth(0.6);
  doc.roundedRect(px, py, pw, ph, 2, 2, 'FD');

  // Cabeçalho da Plaqueta (Faixa superior escura)
  const headerHeight = 8;
  doc.setFillColor(15, 23, 42); // slate-900
  doc.roundedRect(px, py, pw, headerHeight, 2, 2, 'F');
  // Retângulo nos cantos inferiores do header para ficarem retos
  doc.rect(px, py + 3, pw, headerHeight - 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('Capricornio COFFEES • PLANTA INDUSTRIAL', px + 3.5, py + 4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.5);
  doc.setTextColor(226, 232, 240);
  doc.text('CADASTRO PATRIMONIAL E IDENTIFICAÇÃO TÉCNICA', px + 3.5, py + 6.8);

  // Badge da Unidade
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(251, 191, 36); // amber-400
  const unidadeText = asset.unidade || unidadePadrao;
  doc.text(unidadeText.toUpperCase(), px + pw - 3.5, py + 5.5, { align: 'right' });

  // Linha divisória após cabeçalho
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.4);
  doc.line(px, py + headerHeight, px + pw, py + headerHeight);

  // Área útil interna
  const contentTop = py + headerHeight + 2;
  const qrSize = 27; // 27mm x 27mm
  const qrX = px + pw - qrSize - 3;
  const qrY = contentTop + 0.5;
  const dataWidth = qrX - px - 4;

  // Destaque do TAG (Código Principal)
  doc.setFillColor(241, 245, 249); // slate-100
  doc.setDrawColor(148, 163, 184); // slate-400
  doc.setLineWidth(0.3);
  const tagBoxHeight = 10;
  const tagBoxWidth = 72;
  doc.roundedRect(px + 2.5, contentTop, tagBoxWidth, tagBoxHeight, 1.2, 1.2, 'FD');

  doc.setTextColor(100, 116, 139); // slate-500
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.5);
  doc.text('CÓDIGO PATRIMONIAL (TAG):', px + 4.5, contentTop + 3.2);

  doc.setTextColor(15, 23, 42); // slate-900
  doc.setFont('courier', 'bold');
  doc.setFontSize(12.5);
  doc.text(asset.tag, px + 4.5, contentTop + 8.5);

  // Status Badge ao lado do TAG
  const statusX = px + tagBoxWidth + 4;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(statusX, contentTop, dataWidth - tagBoxWidth - 2, tagBoxHeight, 1.2, 1.2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.5);
  doc.setTextColor(100, 116, 139);
  doc.text('STATUS OPERACIONAL:', statusX + 2.5, contentTop + 3.2);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  const statusLabel = asset.status === 'ATIVO' ? 'OPERANDO' : asset.status;
  doc.text(statusLabel, statusX + 2.5, contentTop + 8.5);

  // Denominação / Descrição do Equipamento
  let currentY = contentTop + tagBoxHeight + 3.5;
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.5);
  doc.text('DENOMINAÇÃO DO EQUIPAMENTO:', px + 3, currentY);

  currentY += 3;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  const descLines = doc.splitTextToSize(asset.description || 'Não especificado', dataWidth - 2);
  doc.text(descLines.slice(0, 1), px + 3, currentY);

  currentY += 4.5;

  // Grade de Especificações Técnicas (Fabricante, Modelo, Nº Série, Elétrica)
  const colWidth = (dataWidth - 2) / 4;
  const c1 = px + 3;
  const c2 = c1 + colWidth;
  const c3 = c2 + colWidth;
  const c4 = c3 + colWidth;

  doc.setFontSize(5);
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.text('FABRICANTE:', c1, currentY);
  doc.text('MODELO:', c2, currentY);
  doc.text('Nº DE SÉRIE:', c3, currentY);
  doc.text('ELÉTRICA / POT.:', c4, currentY);

  currentY += 2.8;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.text((asset.manufacturer || '—').substring(0, 18), c1, currentY);
  doc.text((asset.model || '—').substring(0, 18), c2, currentY);
  doc.text((asset.serialNumber || 'S/N').substring(0, 16), c3, currentY);
  const eletricaStr = `${asset.voltage || 'N/A'}${asset.power ? ` • ${asset.power}` : ''}`;
  doc.text(eletricaStr.substring(0, 18), c4, currentY);

  // Rodapé do Ativo: Setor e Sala
  const bottomY = py + ph - 7;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.2);
  doc.roundedRect(px + 2.5, bottomY, dataWidth, 6, 1, 1, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.5);
  doc.setTextColor(71, 85, 105);
  const setorLabel = getMacroAreaLabel(asset.macroArea) || asset.setor || 'GERAL';
  const localText = `SETOR: ${setorLabel.toUpperCase()}  |  SALA: ${(asset.room || 'GERAL').toUpperCase()}`;
  doc.text(localText, px + 4.5, bottomY + 4);

  // Renderizar QR Code na coluna direita
  if (qrDataUrl) {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.3);
    doc.roundedRect(qrX - 1, qrY - 1, qrSize + 2, qrSize + 2, 1.2, 1.2, 'FD');

    doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

    // Instrução atualizada conforme solicitação expressa do usuário
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.5);
    doc.setTextColor(15, 23, 42);
    doc.text('FICHA E O.S MOBILE', qrX + (qrSize / 2), qrY + qrSize + 2.8, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(4.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Aponte a câmera para abrir O.S e Ficha', qrX + (qrSize / 2), qrY + qrSize + 5.2, { align: 'center' });
  }

  // Rodapé técnico discreto no canto inferior direito
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(4);
  doc.setTextColor(148, 163, 184);
  doc.text('CAPRI NEXUS • RASTREABILIDADE OPERACIONAL', px + pw - 3, py + ph - 1.2, { align: 'right' });
}

/**
 * Renderiza uma plaqueta individual para bobina térmica (100mm x 60mm)
 */
function renderPlaquetaThermal(
  doc: jsPDF,
  asset: AssetRecord,
  x: number,
  y: number,
  w: number,
  h: number,
  qrDataUrl: string | undefined,
  unidadePadrao: string
) {
  const p = 2;
  const px = x + p;
  const py = y + p;
  const pw = w - (p * 2);
  const ph = h - (p * 2);

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.6);
  doc.roundedRect(px, py, pw, ph, 1.5, 1.5, 'FD');

  // Cabeçalho
  doc.setFillColor(0, 0, 0);
  doc.rect(px, py, pw, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text('Capricornio COFFEES • PATRIMÔNIO', px + 2.5, py + 4.5);

  const qrSize = 25;
  const qrX = px + pw - qrSize - 2;
  const qrY = py + 9;
  const dataW = qrX - px - 3;

  // TAG
  doc.setTextColor(0, 0, 0);
  doc.setFont('courier', 'bold');
  doc.setFontSize(14);
  doc.text(asset.tag, px + 2.5, py + 15);

  // Descrição
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  const desc = doc.splitTextToSize(asset.description || '', dataW);
  doc.text(desc.slice(0, 2), px + 2.5, py + 21);

  // Setor e Sala
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6);
  const setor = getMacroAreaLabel(asset.macroArea) || asset.setor || 'Geral';
  doc.text(`Setor: ${setor} | Sala: ${asset.room || 'Geral'}`, px + 2.5, py + 34);

  // QR Code
  if (qrDataUrl) {
    doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5);
    doc.text('FICHA E O.S MOBILE', qrX + (qrSize / 2), qrY + qrSize + 3, { align: 'center' });
    doc.setFontSize(4);
    doc.text('Aponte a câmera para abrir O.S e Ficha', qrX + (qrSize / 2), qrY + qrSize + 5.5, { align: 'center' });
  }
}


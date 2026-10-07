// src/components/patioLogistica/capriPdfGenerator.ts
// Gerador Oficial de PDF Padrão Capricornio Coffees (100% Client-Side com pdf-lib)

import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { DocumentacaoEmbarque, FotoEvidencia } from './types';

const BURGUNDY = rgb(0.596, 0.106, 0.251); // #981b40 oficial da Capricornio Coffees
const LIGHT_BURGUNDY = rgb(0.965, 0.929, 0.941); // #F6EDF0 fundo das labels
const GRAY_TEXT = rgb(0.32, 0.32, 0.32);
const BORDER_COLOR = rgb(0.55, 0.55, 0.55);
const DARK_TEXT = rgb(0.1, 0.1, 0.1);
const WHITE = rgb(1, 1, 1);

const FIELDS: [string, keyof DocumentacaoEmbarque | string][] = [
  ['Movement type / Tipo de movimentação', 'movementType'],
  ['Contract / Contrato', 'contract'],
  ['Reference / Referência', 'reference'],
  ['Booking / Reserva', 'booking'],
  ['Vessel / Navio', 'vessel'],
  ['Destination / Destino', 'destination'],
  ['OIC', 'oic'],
  ['Container / Contêiner', 'container'],
  ['Temporary seal / Lacre provisório', 'temporarySeal'],
  ['Final seal / Lacre definitivo', 'finalSeal'],
  ['Truck / Cavalo', 'truck'],
  ['Trailer / Carreta', 'trailer'],
  ['Quantity / Quantidade', 'quantity'],
  ['Unit / Unidade', 'unit'],
  ['Net weight / Peso líquido', 'netWeight'],
  ['Carrier / Transportadora', 'carrier'],
  ['Driver / Motorista', 'driver'],
  ['Client e-mail / E-mail do cliente', 'customerEmail']
];

const clean = (val: any): string => {
  if (val === undefined || val === null) return '';
  return String(val).trim().slice(0, 500);
};

export const sanitizeFileName = (val: string): string => {
  return clean(val || 'checklist')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-|-$/g, '') || 'checklist';
};

/**
 * Quebra texto em múltiplas linhas para não ultrapassar a largura da célula
 */
function wrapPdfText(
  value: string,
  font: any,
  size: number,
  maxWidth: number
): string[] {
  const words = clean(value).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (!currentLine || font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      currentLine = candidate;
      continue;
    }
    lines.push(currentLine);
    currentLine = word;
  }
  if (currentLine) lines.push(currentLine);
  return lines.length ? lines : [''];
}

/**
 * Converte qualquer imagem (URL, DataURL, blob) em bytes JPEG comprimidos
 */
async function processImageToJpegBytes(
  imageSource: string
): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const origW = img.naturalWidth || img.width || 800;
      const origH = img.naturalHeight || img.height || 600;
      
      // Limitar dimensão máxima a 1600px para manter o PDF leve e rápido
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(origW, origH));
      const w = Math.round(origW * scale);
      const h = Math.round(origH * scale);

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas 2D indisponível'));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Falha ao converter foto para JPEG'));
          return;
        }
        blob.arrayBuffer().then(buf => {
          resolve({
            bytes: new Uint8Array(buf),
            width: w,
            height: h
          });
        }).catch(reject);
      }, 'image/jpeg', 0.85);
    };
    img.onerror = () => reject(new Error('Falha ao carregar foto do checklist'));
    img.src = imageSource;
  });
}

/**
 * Carrega a folha timbrada oficial da Capricornio Coffees
 */
async function loadLetterheadBytes(): Promise<Uint8Array | null> {
  try {
    const resp = await fetch('/assets/documents/letterhead.png');
    if (!resp.ok) return null;
    const buf = await resp.arrayBuffer();
    return new Uint8Array(buf);
  } catch (err) {
    console.warn('Papel timbrado não carregado via fetch, usando fallback:', err);
    return null;
  }
}

/**
 * Gera o documento PDF oficial padrão Capricornio Coffees idêntico ao CapriFlow
 */
export async function generateCapricornioChecklistPdf(
  doc: DocumentacaoEmbarque,
  fotosCustom?: FotoEvidencia[]
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const regularFont = await pdf.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdf.embedFont(StandardFonts.HelveticaBold);

  const backgroundBytes = await loadLetterheadBytes();
  let embeddedBackground: any = null;
  if (backgroundBytes) {
    try {
      embeddedBackground = await pdf.embedPng(backgroundBytes);
    } catch (e) {
      console.warn('Erro ao embutir background PNG:', e);
    }
  }

  // PÁGINA 1: SHIPMENT DATA
  const PAGE_WIDTH = 595.28;
  const PAGE_HEIGHT = 841.89;
  const page1 = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);

  if (embeddedBackground) {
    page1.drawImage(embeddedBackground, {
      x: 0,
      y: 0,
      width: PAGE_WIDTH,
      height: PAGE_HEIGHT
    });
  }

  // Título oficial
  const title = "CONTAINER LOADING CHECKLIST / CHECKLIST DE EMBARQUE DE CONTÊINER";
  const titleWidth = boldFont.widthOfTextAtSize(title, 11);
  page1.drawText(title, {
    x: (PAGE_WIDTH - titleWidth) / 2,
    y: 728,
    size: 11,
    font: boldFont,
    color: BURGUNDY
  });

  // Local e data
  const meta = [doc.location || 'Ourinhos - SP', doc.date || new Date().toISOString().split('T')[0]]
    .filter(Boolean)
    .join('  |  ');
  const metaWidth = regularFont.widthOfTextAtSize(meta, 8);
  page1.drawText(meta, {
    x: (PAGE_WIDTH - metaWidth) / 2,
    y: 708,
    size: 8,
    font: regularFont,
    color: GRAY_TEXT
  });

  // Tabela: SHIPMENT DATA / DADOS DO EMBARQUE
  let tableTop = 655;
  const tableX = 53;
  const tableWidth = 489;
  const labelColWidth = 193;
  const valueColWidth = 296;

  // Header da tabela
  page1.drawRectangle({
    x: tableX,
    y: tableTop,
    width: tableWidth,
    height: 20,
    color: BURGUNDY
  });
  
  const headerText = "SHIPMENT DATA / DADOS DO EMBARQUE";
  const headerTextWidth = boldFont.widthOfTextAtSize(headerText, 8);
  page1.drawText(headerText, {
    x: (PAGE_WIDTH - headerTextWidth) / 2,
    y: tableTop + 6,
    size: 8,
    font: boldFont,
    color: WHITE
  });

  // Linhas de dados
  for (const [label, key] of FIELDS) {
    let rawVal = (doc as any)[key];
    if (key === 'quantity' && rawVal) rawVal = String(rawVal);
    if (key === 'netWeight' && rawVal) rawVal = `${rawVal} kg`;
    if (key === 'movementType' && rawVal) {
      if (rawVal.includes('Exit') || rawVal.includes('Saída')) rawVal = 'Exit / Saída';
      else if (rawVal.includes('Entry') || rawVal.includes('Entrada')) rawVal = 'Entry / Entrada';
    }

    const lines = wrapPdfText(clean(rawVal), regularFont, 7.6, 285);
    const lineHeight = 9;
    const rowHeight = Math.max(20, 8 + lines.length * lineHeight);
    const bottom = tableTop - rowHeight;

    // Fundo da coluna de label (rosa claro)
    page1.drawRectangle({
      x: tableX,
      y: bottom,
      width: labelColWidth,
      height: rowHeight,
      color: LIGHT_BURGUNDY,
      borderColor: BORDER_COLOR,
      borderWidth: 0.4
    });

    // Fundo da coluna de valor (branco)
    page1.drawRectangle({
      x: tableX + labelColWidth,
      y: bottom,
      width: valueColWidth,
      height: rowHeight,
      borderColor: BORDER_COLOR,
      borderWidth: 0.4
    });

    // Texto da label (bordô negrito)
    page1.drawText(label, {
      x: tableX + 5,
      y: bottom + (rowHeight - 7.2) / 2,
      size: 7.2,
      font: boldFont,
      color: BURGUNDY
    });

    // Texto do valor (preto, quebra de linha)
    const firstBaseline = bottom + rowHeight - 11;
    lines.forEach((line, idx) => {
      page1.drawText(line, {
        x: tableX + labelColWidth + 5,
        y: firstBaseline - idx * lineHeight,
        size: 7.6,
        font: regularFont,
        color: DARK_TEXT
      });
    });

    tableTop = bottom;
  }

  // PÁGINAS 2+: REGISTROS FOTOGRÁFICOS
  const listaFotos = (fotosCustom && fotosCustom.length > 0) ? fotosCustom : (doc.photos || []);

  for (let i = 0; i < listaFotos.length; i++) {
    const foto = listaFotos[i];
    if (!foto.url) continue;

    try {
      const { bytes, width: imgW, height: imgH } = await processImageToJpegBytes(foto.url);
      const photoPage = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);

      if (embeddedBackground) {
        photoPage.drawImage(embeddedBackground, {
          x: 0,
          y: 0,
          width: PAGE_WIDTH,
          height: PAGE_HEIGHT
        });
      }

      // Título da página de foto
      const heading = `PHOTO RECORD / REGISTRO FOTOGRÁFICO - ${String(i + 1).padStart(2, '0')}`;
      const headingWidth = boldFont.widthOfTextAtSize(heading, 10);
      photoPage.drawText(heading, {
        x: (PAGE_WIDTH - headingWidth) / 2,
        y: 728,
        size: 10,
        font: boldFont,
        color: BURGUNDY
      });

      // Embedda a imagem JPEG
      const embeddedPhoto = await photoPage.doc.embedJpg(bytes);
      
      // Escalar mantendo proporções (área útil: largura 490pt x altura 540pt)
      const maxW = 490;
      const maxH = 540;
      const scale = Math.min(maxW / imgW, maxH / imgH);
      const w = imgW * scale;
      const h = imgH * scale;

      // Centraliza a foto vertical e horizontalmente
      photoPage.drawImage(embeddedPhoto, {
        x: (PAGE_WIDTH - w) / 2,
        y: 170 + (maxH - h) / 2,
        width: w,
        height: h
      });

      // Legenda opcional da foto
      if (foto.descricao) {
        const caption = clean(foto.descricao).slice(0, 100);
        photoPage.drawText(caption, {
          x: 55,
          y: 145,
          size: 8,
          font: boldFont,
          color: GRAY_TEXT,
          maxWidth: 485
        });
      }
    } catch (photoErr) {
      console.warn(`Erro ao processar foto ${i + 1}:`, photoErr);
    }
  }

  // Gera os bytes finais do PDF
  return await pdf.save({ useObjectStreams: true });
}

/**
 * Dispara o download automático do PDF gerado no navegador do usuário
 */
export function downloadPdfBlob(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

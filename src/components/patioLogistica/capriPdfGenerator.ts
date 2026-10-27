// src/components/patioLogistica/capriPdfGenerator.ts
// Gerador Oficial de PDFs Padrão Capricornio Coffees (100% Client-Side com pdf-lib)
// Aplica Folha Timbrada Homologada (Cabeçalho, Think Different, Faixa Colorida, Watermark e Rodapé)

import { PDFDocument, StandardFonts, rgb, PDFPage, PDFFont } from 'pdf-lib';
import { DocumentacaoEmbarque, FotoEvidencia } from './types';

// Paleta de Cores Oficial da Capricornio Coffees
export const BURGUNDY = rgb(0.596, 0.106, 0.251);       // #981b40
export const LIGHT_BURGUNDY = rgb(0.965, 0.929, 0.941); // #F6EDF0 fundo das labels
export const GRAY_TEXT = rgb(0.32, 0.32, 0.32);
export const BORDER_COLOR = rgb(0.55, 0.55, 0.55);
export const DARK_TEXT = rgb(0.1, 0.1, 0.1);
export const WHITE = rgb(1, 1, 1);
export const GREEN_OK = rgb(0.11, 0.55, 0.24);
export const RED_ALERT = rgb(0.78, 0.15, 0.15);

// Dimensões A4 Padrão (Pontos tipográficos a 72 DPI: 210mm x 297mm)
export const PAGE_WIDTH = 595.28;
export const PAGE_HEIGHT = 841.89;

// Campos Oficiais da Tabela de Embarque (Página 1)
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

// Perguntas Oficiais do Checklist de Contêiner (Página 2)
export const CHECKLIST_ITEMS_CONTAINER = [
  { id: 'check_clean_residues', grupo: 'Limpeza', grupoEn: 'Cleaning', pt: 'Existem resíduos sólidos ou líquidos dentro do container?', en: 'Are there any solid or liquid residues inside the container?' },
  { id: 'check_clean_odor', grupo: 'Limpeza', grupoEn: 'Cleaning', pt: 'Existe cheiro no interior do container (tinta fresca e outros)?', en: 'Is there a smell inside the container (fresh paint and others)?' },
  { id: 'check_clean_oil', grupo: 'Limpeza', grupoEn: 'Cleaning', pt: 'Existem manchas de óleo no interior do container?', en: 'Are there any oil stains inside the container?' },
  { id: 'check_structure_holes', grupo: 'Estrutura', grupoEn: 'Structure', pt: 'Com a porta do container fechada, existem furos?', en: 'With the container door closed, are there any holes?' },
  { id: 'check_structure_seals', grupo: 'Estrutura', grupoEn: 'Structure', pt: 'As borrachas estão em bom estado, garantindo que não entre água?', en: 'Are the rubbers in good condition, ensuring water does not enter?' },
  { id: 'check_structure_rings', grupo: 'Estrutura', grupoEn: 'Structure', pt: 'As argolas para prender o liner estão bem soldadas?', en: 'Are the rings to hold the liner well welded?' },
  { id: 'check_structure_vents', grupo: 'Estrutura', grupoEn: 'Structure', pt: 'Os suspiros do container estão livres de fita ou papel?', en: 'Are the container sighs free of tape or paper?' },
  { id: 'check_final_approved', grupo: 'Considerações finais', grupoEn: 'Final considerations', pt: 'Após a inspeção, o container está apto para o carregamento?', en: 'After inspection, is the container suitable for loading?' },
  { id: 'check_final_lining', grupo: 'Considerações finais', grupoEn: 'Final considerations', pt: 'Container com Kit Forração?', en: 'Container with Lining Kit?' },
  { id: 'check_corrugated_lining', grupo: 'Considerações finais', grupoEn: 'Final considerations', pt: 'Kit Forração corrugado?', en: 'Corrugated Paper Lining?' }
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
    .replace(/^-|-$/g, '') || 'documento';
};

/**
 * Formata as respostas do checklist para exibição bilíngue no padrão "Sim / Yes" e "Não / No"
 * Suporta formatos 'Sim', 'Não', 'Yes', 'No', true, false, maiúsculas ou minúsculas.
 */
export function formatChecklistResponse(rawVal: any): { text: string; isSim: boolean; isNao: boolean } {
  if (rawVal === undefined || rawVal === null || rawVal === '') {
    return { text: '-', isSim: false, isNao: false };
  }

  if (rawVal === true) {
    return { text: 'Sim / Yes', isSim: true, isNao: false };
  }
  if (rawVal === false) {
    return { text: 'Não / No', isSim: false, isNao: true };
  }

  const str = String(rawVal).trim().toLowerCase();

  // Caso já esteja formatado como bilíngue (evita duplicidades como "Sim / Sim / Yes")
  if (str === 'sim / yes' || str === 'sim/yes' || str === 'yes / sim' || str === 'yes/sim') {
    return { text: 'Sim / Yes', isSim: true, isNao: false };
  }
  if (
    str === 'não / no' ||
    str === 'nao / no' ||
    str === 'não/no' ||
    str === 'nao/no' ||
    str === 'no / não' ||
    str === 'no / nao' ||
    str === 'no/não' ||
    str === 'no/nao'
  ) {
    return { text: 'Não / No', isSim: false, isNao: true };
  }

  // Respostas positivas
  if (str === 'sim' || str === 'yes' || str === 's' || str === 'y' || str === 'true' || str === '1') {
    return { text: 'Sim / Yes', isSim: true, isNao: false };
  }

  // Respostas negativas
  if (str === 'não' || str === 'nao' || str === 'no' || str === 'n' || str === 'false' || str === '0') {
    return { text: 'Não / No', isSim: false, isNao: true };
  }

  // Casos de campos não respondidos ou traço
  if (str === '-' || str === 'n/a' || str === 'na') {
    return { text: '-', isSim: false, isNao: false };
  }

  // Preserva valor original sem alteração de pergunta ou duplicidade
  return { text: String(rawVal).trim(), isSim: false, isNao: false };
}

/**
 * Quebra texto em múltiplas linhas respeitando a largura máxima em pontos
 */
function wrapPdfText(
  value: string,
  font: PDFFont,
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
    img.onerror = () => reject(new Error('Falha ao carregar foto'));
    img.src = imageSource;
  });
}

// Cache em memória para o papel timbrado oficial não ser baixado repetidas vezes
let cachedLetterheadBytes: Uint8Array | null = null;

/**
 * Carrega a folha timbrada oficial da Capricornio Coffees (A4 300 DPI)
 */
async function loadLetterheadBytes(): Promise<Uint8Array | null> {
  if (cachedLetterheadBytes) return cachedLetterheadBytes;

  const candidateUrls = [
    '/assets/documents/letterhead.png',
    'assets/documents/letterhead.png',
    './assets/documents/letterhead.png'
  ];

  if (typeof window !== 'undefined' && window.location?.origin) {
    candidateUrls.push(`${window.location.origin}/assets/documents/letterhead.png`);
  }

  for (const url of candidateUrls) {
    try {
      const resp = await fetch(url, { cache: 'force-cache' });
      if (resp.ok) {
        const buf = await resp.arrayBuffer();
        if (buf.byteLength > 1000) {
          cachedLetterheadBytes = new Uint8Array(buf);
          return cachedLetterheadBytes;
        }
      }
    } catch {
      // Tenta a próxima URL
    }
  }

  return null;
}

/**
 * Desenha o cabeçalho e rodapé oficial em vetor caso a imagem timbrada PNG falhe
 */
function drawVectorLetterheadFallback(page: PDFPage, boldFont: PDFFont, regularFont: PDFFont) {
  // CABEÇALHO SUPERIOR ESQUERDO: Logotipo Capricornio
  page.drawText('SPECIALTY RELATIONSHIPS BRAZIL', {
    x: 53,
    y: 805,
    size: 6.5,
    font: boldFont,
    color: BURGUNDY
  });
  page.drawText('CAPRICORNIO', {
    x: 53,
    y: 791,
    size: 15,
    font: boldFont,
    color: BURGUNDY
  });
  page.drawText('coffees', {
    x: 53,
    y: 779,
    size: 10,
    font: regularFont,
    color: BURGUNDY
  });

  // CABEÇALHO SUPERIOR DIREITO: THINK DIFFERENT & FAIXA COLORIDA
  const slogan1 = 'THINK DIFFERENT,';
  const slogan2 = 'THINK CAPRICORNIO COFFEES';
  const s1W = boldFont.widthOfTextAtSize(slogan1, 7.5);
  const s2W = boldFont.widthOfTextAtSize(slogan2, 7.5);
  const rightX = 542;

  page.drawText(slogan1, {
    x: rightX - s1W,
    y: 803,
    size: 7.5,
    font: boldFont,
    color: DARK_TEXT
  });
  page.drawText(slogan2, {
    x: rightX - s2W,
    y: 792,
    size: 7.5,
    font: boldFont,
    color: DARK_TEXT
  });

  // Faixa de 6 retângulos coloridos oficiais
  const colors = [
    rgb(0.91, 0.35, 0.13), // Laranja
    rgb(0.99, 0.72, 0.07), // Amarelo
    rgb(0.16, 0.23, 0.56), // Azul Marinho
    rgb(0.29, 0.56, 0.88), // Azul Claro
    rgb(0.59, 0.10, 0.25), // Bordô / Magenta
    rgb(0.92, 0.63, 0.60)  // Salmão / Pêssego
  ];
  const barW = 18;
  const barH = 3.5;
  const barGap = 3;
  const totalBarW = 6 * barW + 5 * barGap;
  let barStart = rightX - totalBarW;

  colors.forEach(col => {
    page.drawRectangle({
      x: barStart,
      y: 781,
      width: barW,
      height: barH,
      color: col
    });
    barStart += barW + barGap;
  });

  // RODAPÉ ESQUERDO: Endereço oficial
  page.drawText('Rua Hugo Luz, 361 - Vila Santos Dumont, Ourinhos, SP', {
    x: 53,
    y: 46,
    size: 6.8,
    font: boldFont,
    color: DARK_TEXT
  });
  page.drawText('CEP 19908-120 | CNPJ 23.015.840/0003-95 | I.E. 495246177114', {
    x: 53,
    y: 36,
    size: 6.5,
    font: regularFont,
    color: GRAY_TEXT
  });

  // RODAPÉ DIREITO: Contatos
  page.drawText('capricorniocoffees.com.br', {
    x: 430,
    y: 54,
    size: 6.5,
    font: regularFont,
    color: GRAY_TEXT
  });
  page.drawText('traffic@capricorniocoffees.com.br', {
    x: 430,
    y: 44,
    size: 6.5,
    font: regularFont,
    color: GRAY_TEXT
  });
  page.drawText('+55 (14) 3161-9060', {
    x: 430,
    y: 34,
    size: 6.5,
    font: regularFont,
    color: GRAY_TEXT
  });
}

/**
 * Aplica o fundo timbrado oficial da Capricornio Coffees na página
 */
function applyLetterheadToPage(
  page: PDFPage,
  embeddedBackground: any,
  boldFont: PDFFont,
  regularFont: PDFFont
) {
  if (embeddedBackground) {
    page.drawImage(embeddedBackground, {
      x: 0,
      y: 0,
      width: PAGE_WIDTH,
      height: PAGE_HEIGHT
    });
  } else {
    drawVectorLetterheadFallback(page, boldFont, regularFont);
  }
}

/**
 * Resolve o nome oficial completo do conferente a partir da estrutura de usuários do sistema,
 * garantindo rastreabilidade sem cair em UIDs, logins técnicos ou valores fixos.
 */
export function resolverNomeCompletoConferente(user: any, usersList?: any[]): string {
  if (!user) return '';

  // 1. Campo explícito de nome no usuário
  if (user.fullName && typeof user.fullName === 'string' && user.fullName.trim()) {
    return user.fullName.trim();
  }
  if (user.name && typeof user.name === 'string' && user.name.trim()) {
    return user.name.trim();
  }

  // 2. Busca na lista de usuários cadastrados no CapriNexus
  if (usersList && Array.isArray(usersList) && usersList.length > 0) {
    const match = usersList.find(u =>
      (u.id && user.id && u.id === user.id) ||
      (u.email && user.email && u.email.toLowerCase() === user.email.toLowerCase()) ||
      (u.username && user.username && u.username.toLowerCase() === user.username.toLowerCase())
    );
    if (match) {
      if (match.fullName && typeof match.fullName === 'string' && match.fullName.trim()) {
        return match.fullName.trim();
      }
      if (match.name && typeof match.name === 'string' && match.name.trim()) {
        return match.name.trim();
      }
      if (match.username && match.username.includes(' ') && match.username.trim().length > 3) {
        return match.username.trim();
      }
    }
  }

  // 3. Usuários institucionais homologados
  const userIdentifier = (user.username || user.email || '').toLowerCase().trim();
  if (userIdentifier.includes('wilian')) return 'Wilian Junior';
  if (userIdentifier.includes('pedro.silv') || userIdentifier.includes('pedro.fonseca')) return 'Pedro Silvério';
  if (userIdentifier.includes('sergio')) return 'Sérgio TI';
  if (userIdentifier.includes('luis') || userIdentifier.includes('luís')) return 'Luís Henrique dos Santos';

  // 4. Se o username contiver espaços (ex: "Luís Henrique dos Santos", "Pedro Silvério")
  if (user.username && typeof user.username === 'string' && user.username.includes(' ')) {
    return user.username.trim();
  }

  // 5. Se o username for "nome.sobrenome", formata em Nome Próprio
  if (user.username && typeof user.username === 'string' && user.username.includes('.')) {
    return user.username
      .split('.')
      .filter(Boolean)
      .map((part: string) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join(' ');
  }

  // 6. Se tiver e-mail corporativo, formata o prefixo
  if (user.email && typeof user.email === 'string' && user.email.includes('@')) {
    const alias = user.email.split('@')[0];
    if (alias.includes('.')) {
      return alias
        .split('.')
        .filter(Boolean)
        .map((part: string) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
        .join(' ');
    }
  }

  return user.username || (user.email ? user.email.split('@')[0] : '');
}

/**
 * GERAÇÃO OFICIAL 01: CONTAINER LOADING CHECKLIST
 * Reproduz 100% o padrão oficial Capricornio Coffees (Shipment Data + Inspeção + Fotos)
 */
export async function generateCapricornioChecklistPdf(
  doc: DocumentacaoEmbarque,
  fotosCustom?: FotoEvidencia[],
  conferenteNomeParam?: string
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
      console.warn('Erro ao embutir background PNG timbrado:', e);
    }
  }

  // --------------------------------------------------------------------------
  // PÁGINA 1: SHIPMENT DATA / DADOS DO EMBARQUE
  // --------------------------------------------------------------------------
  const page1 = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  applyLetterheadToPage(page1, embeddedBackground, boldFont, regularFont);

  // Título oficial centralizado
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

  // 18 Linhas oficiais de dados
  for (const [label, key] of FIELDS) {
    let rawVal = (doc as any)[key];
    if (key === 'quantity' && rawVal) rawVal = String(rawVal);
    if (key === 'netWeight' && rawVal) rawVal = `${rawVal} kg`;
    if (key === 'unit' && !rawVal) rawVal = 'Bags / Sacas';
    if (key === 'movementType') {
      if (!rawVal || String(rawVal).includes('Exit') || String(rawVal).includes('Saída')) rawVal = 'Exit / Saída';
      else if (String(rawVal).includes('Entry') || String(rawVal).includes('Entrada')) rawVal = 'Entry / Entrada';
    }

    const lines = wrapPdfText(clean(rawVal), regularFont, 7.6, 285);
    const lineHeight = 9;
    const rowHeight = Math.max(20, 8 + lines.length * lineHeight);
    const bottom = tableTop - rowHeight;

    // Fundo da coluna de label (rosa claro timbrado)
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

    // Texto do valor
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

  // --------------------------------------------------------------------------
  // PÁGINAS SEGUINTES: PHOTO RECORD / REGISTRO FOTOGRÁFICO (1 Foto por página)
  // Exibição direta das fotos sem a legenda "Evidências"
  // --------------------------------------------------------------------------
  const listaFotos = (fotosCustom && fotosCustom.length > 0) ? fotosCustom : (doc.photos || []);

  for (let i = 0; i < listaFotos.length; i++) {
    const foto = listaFotos[i];
    if (!foto.url) continue;

    try {
      const { bytes, width: imgW, height: imgH } = await processImageToJpegBytes(foto.url);
      const photoPage = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      applyLetterheadToPage(photoPage, embeddedBackground, boldFont, regularFont);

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
      
      // Escalar mantendo proporções na área útil: largura 490pt x altura 540pt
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


    } catch (photoErr) {
      console.warn(`Erro ao processar foto ${i + 1}:`, photoErr);
    }
  }

  // --------------------------------------------------------------------------
  // ÚLTIMA SEÇÃO: CONTAINER CHECKLIST FOR LOADING (SEMPRE NO FINAL DO PDF)
  // Iniciado em nova página após todas as fotos e dados de embarque
  // --------------------------------------------------------------------------
  const temChecklist = doc.containerChecklist && Object.keys(doc.containerChecklist).length > 0;
  const temObservacoesOuAssinaturas = !!(doc.comments || doc.checkerName || doc.driverSignName);

  if (temChecklist || temObservacoesOuAssinaturas || true) {
    const checklistPage = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    applyLetterheadToPage(checklistPage, embeddedBackground, boldFont, regularFont);

    const title2 = "CONTAINER CHECKLIST FOR LOADING / CHECKLIST DE CONTAINER PARA CARREGAMENTO";
    const title2Width = boldFont.widthOfTextAtSize(title2, 9.8);
    checklistPage.drawText(title2, {
      x: (PAGE_WIDTH - title2Width) / 2,
      y: 728,
      size: 9.8,
      font: boldFont,
      color: BURGUNDY
    });

    const meta2 = [
      doc.location || 'Ourinhos - SP',
      doc.container ? `Container: ${doc.container}` : '',
      doc.reference ? `Ref: ${doc.reference}` : ''
    ].filter(Boolean).join('  |  ');
    const meta2Width = regularFont.widthOfTextAtSize(meta2, 7.8);
    checklistPage.drawText(meta2, {
      x: (PAGE_WIDTH - meta2Width) / 2,
      y: 710,
      size: 7.8,
      font: regularFont,
      color: GRAY_TEXT
    });

    let topInspect = 680;

    // Header da tabela de verificação
    checklistPage.drawRectangle({
      x: tableX,
      y: topInspect,
      width: tableWidth,
      height: 18,
      color: BURGUNDY
    });

    const hTitle = "CONTAINER INSPECTION / VERIFICAÇÃO DO CONTÊINER";
    const hTitleW = boldFont.widthOfTextAtSize(hTitle, 8);
    checklistPage.drawText(hTitle, {
      x: (PAGE_WIDTH - hTitleW) / 2,
      y: topInspect + 5,
      size: 8,
      font: boldFont,
      color: WHITE
    });

    // Grupos
    const grupos = ['Limpeza', 'Estrutura', 'Considerações finais'] as const;

    for (const g of grupos) {
      const itens = CHECKLIST_ITEMS_CONTAINER.filter(i => i.grupo === g);
      if (!itens.length) continue;

      const grupoEn = itens[0].grupoEn.toUpperCase();
      const grupoPt = g.toUpperCase();

      // Linha de Cabeçalho do Grupo
      topInspect -= 16;
      checklistPage.drawRectangle({
        x: tableX,
        y: topInspect,
        width: tableWidth,
        height: 16,
        color: LIGHT_BURGUNDY,
        borderColor: BORDER_COLOR,
        borderWidth: 0.4
      });

      checklistPage.drawText(`${grupoPt} / ${grupoEn}`, {
        x: tableX + 6,
        y: topInspect + 4.5,
        size: 7.2,
        font: boldFont,
        color: BURGUNDY
      });

      // Linhas das perguntas
      for (const item of itens) {
        topInspect -= 21;
        const formattedResp = formatChecklistResponse(doc.containerChecklist?.[item.id]);
        const isSim = formattedResp.isSim;
        const isNao = formattedResp.isNao;

        // Coluna Pergunta (400pt)
        checklistPage.drawRectangle({
          x: tableX,
          y: topInspect,
          width: 400,
          height: 21,
          borderColor: BORDER_COLOR,
          borderWidth: 0.4
        });

        // Coluna Resposta (89pt - espaço perfeito para "Sim / Yes" e "Não / No")
        checklistPage.drawRectangle({
          x: tableX + 400,
          y: topInspect,
          width: 89,
          height: 21,
          color: isSim ? rgb(0.95, 1, 0.95) : isNao ? rgb(1, 0.95, 0.95) : WHITE,
          borderColor: BORDER_COLOR,
          borderWidth: 0.4
        });

        // Texto da Pergunta
        checklistPage.drawText(item.pt, {
          x: tableX + 6,
          y: topInspect + 11,
          size: 6.8,
          font: boldFont,
          color: DARK_TEXT
        });
        checklistPage.drawText(`(${item.en})`, {
          x: tableX + 6,
          y: topInspect + 3.5,
          size: 5.8,
          font: regularFont,
          color: GRAY_TEXT
        });

        // Valor da Resposta Formatado ("Sim / Yes", "Não / No" ou "-")
        const respText = formattedResp.text;
        const respW = boldFont.widthOfTextAtSize(respText, 7.2);
        checklistPage.drawText(respText, {
          x: tableX + 400 + (89 - respW) / 2,
          y: topInspect + 6.5,
          size: 7.2,
          font: boldFont,
          color: isSim ? GREEN_OK : isNao ? RED_ALERT : GRAY_TEXT
        });
      }
    }

    // Seção de Observações / Comments
    topInspect -= 46;
    checklistPage.drawRectangle({
      x: tableX,
      y: topInspect,
      width: tableWidth,
      height: 40,
      borderColor: BORDER_COLOR,
      borderWidth: 0.4
    });
    checklistPage.drawText('COMMENTS / OBSERVAÇÕES:', {
      x: tableX + 6,
      y: topInspect + 28,
      size: 6.8,
      font: boldFont,
      color: BURGUNDY
    });

    const commentLines = wrapPdfText(doc.comments || 'Nenhuma irregularidade observada na inspeção do contêiner.', regularFont, 6.8, 475);
    commentLines.slice(0, 2).forEach((cl, cIdx) => {
      checklistPage.drawText(cl, {
        x: tableX + 6,
        y: topInspect + 17 - cIdx * 9,
        size: 6.8,
        font: regularFont,
        color: DARK_TEXT
      });
    });

    // Seção de Assinaturas: Conferente e Motorista
    topInspect -= 54;
    const boxW = (tableWidth - 10) / 2;

    // Box Conferente
    checklistPage.drawRectangle({
      x: tableX,
      y: topInspect,
      width: boxW,
      height: 48,
      borderColor: BORDER_COLOR,
      borderWidth: 0.4
    });
    checklistPage.drawText('CHECKER / CONFERENTE:', {
      x: tableX + 6,
      y: topInspect + 36,
      size: 6.8,
      font: boldFont,
      color: BURGUNDY
    });
    const nomeConferenteBruto = (conferenteNomeParam || doc.checkerName || '').trim();
    const nomeConferenteFinal = (nomeConferenteBruto && nomeConferenteBruto !== 'Pedro Fonseca')
      ? nomeConferenteBruto
      : (conferenteNomeParam?.trim() || '__________________________________');

    checklistPage.drawText(`Nome: ${nomeConferenteFinal}`, {
      x: tableX + 6,
      y: topInspect + 22,
      size: 6.8,
      font: regularFont,
      color: DARK_TEXT
    });
    checklistPage.drawText('Assinatura: _____________________________', {
      x: tableX + 6,
      y: topInspect + 8,
      size: 6.5,
      font: regularFont,
      color: GRAY_TEXT
    });

    // Box Motorista
    checklistPage.drawRectangle({
      x: tableX + boxW + 10,
      y: topInspect,
      width: boxW,
      height: 48,
      borderColor: BORDER_COLOR,
      borderWidth: 0.4
    });
    checklistPage.drawText('DRIVER / MOTORISTA:', {
      x: tableX + boxW + 16,
      y: topInspect + 36,
      size: 6.8,
      font: boldFont,
      color: BURGUNDY
    });
    checklistPage.drawText(`Nome: ${doc.driverSignName || doc.driver || '__________________________________'}`, {
      x: tableX + boxW + 16,
      y: topInspect + 22,
      size: 6.8,
      font: regularFont,
      color: DARK_TEXT
    });
    checklistPage.drawText('Assinatura: _____________________________', {
      x: tableX + boxW + 16,
      y: topInspect + 8,
      size: 6.5,
      font: regularFont,
      color: GRAY_TEXT
    });
  }

  // Gera os bytes finais do PDF com streams comprimidos
  return await pdf.save({ useObjectStreams: true });
}

// ----------------------------------------------------------------------------
// GERAÇÃO OFICIAL 02: EXPORT CONTAINER SPECIFICATION (CALCULADORA DE EXPORTAÇÃO)
// ----------------------------------------------------------------------------
export interface ExportacaoPdfData {
  containerTipo: string;
  embalagemTipo: string;
  totalSacas: number;
  pesoSacasKg: number;
  taraContainerKg: number;
  vgmKg: number;
  pesoMaximoPermitidoKg?: number;
  percentualPayload: number;
  percentualVolume: number;
  cbmTotal?: number;
  linerForracao: string;
  dessecantesRecomendados?: string;
  data?: string;
  responsavel?: string;
  observacoes?: string;
  sobraEspacoSacas?: number;
  vacuoComplementar?: {
    tipoCaixa: string;
    qtdCaixas: number;
    pesoLiquidoKg: number;
    pesoBrutoKg: number;
  };
  paletesDetalhamento?: Array<{
    numero: number;
    volumes: number;
    camadas: number;
    alturaMetros: number;
    pesoTotalKg: number;
    status: string;
  }>;
}

export async function generateCapricornioExportacaoPdf(data: ExportacaoPdfData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const regularFont = await pdf.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdf.embedFont(StandardFonts.HelveticaBold);

  const backgroundBytes = await loadLetterheadBytes();
  let embeddedBackground: any = null;
  if (backgroundBytes) {
    try {
      embeddedBackground = await pdf.embedPng(backgroundBytes);
    } catch (e) {
      console.warn('Erro ao embutir background PNG timbrado:', e);
    }
  }

  const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  applyLetterheadToPage(page, embeddedBackground, boldFont, regularFont);

  // Título oficial
  const title = "EXPORT CONTAINER SPECIFICATION / ESPECIFICAÇÃO DE CONTÊINER DE EXPORTAÇÃO";
  const titleW = boldFont.widthOfTextAtSize(title, 9.8);
  page.drawText(title, {
    x: (PAGE_WIDTH - titleW) / 2,
    y: 728,
    size: 9.8,
    font: boldFont,
    color: BURGUNDY
  });

  const subtitle = `Capricornio Coffees  |  Ourinhos - SP  |  Data: ${data.data || new Date().toISOString().split('T')[0]}`;
  const subW = regularFont.widthOfTextAtSize(subtitle, 8);
  page.drawText(subtitle, {
    x: (PAGE_WIDTH - subW) / 2,
    y: 708,
    size: 8,
    font: regularFont,
    color: GRAY_TEXT
  });

  let top = 655;
  const tableX = 53;
  const tableWidth = 489;
  const labelColW = 200;
  const valueColW = 289;

  // Header
  page.drawRectangle({
    x: tableX,
    y: top,
    width: tableWidth,
    height: 20,
    color: BURGUNDY
  });
  const hText = "CONTAINER & CARGO SPECIFICATION / DADOS DO CONTÊINER E CARGA";
  const hW = boldFont.widthOfTextAtSize(hText, 8);
  page.drawText(hText, {
    x: (PAGE_WIDTH - hW) / 2,
    y: top + 6,
    size: 8,
    font: boldFont,
    color: WHITE
  });

  const rows: [string, string][] = [
    ['Container Type / Tipo de Contêiner', data.containerTipo],
    ['Packaging / Tipo de Embalagem Principal', data.embalagemTipo],
    ['Total Bags / Volume de Sacaria', `${data.totalSacas} sacas`],
    ['Net Bag Weight / Peso Líq. Sacas', `${data.pesoSacasKg.toLocaleString('pt-BR')} kg`],
  ];

  if (data.vacuoComplementar && data.vacuoComplementar.qtdCaixas > 0) {
    rows.push(
      ['Vacuum Cargo / Carga a Vácuo Complementar', `${data.vacuoComplementar.qtdCaixas} caixas (${data.vacuoComplementar.tipoCaixa})`],
      ['Net Vacuum Weight / Peso Líq. Vácuo', `${data.vacuoComplementar.pesoLiquidoKg.toLocaleString('pt-BR')} kg`],
      ['Total Net Coffee / Total Líq. Geral de Café', `${(data.pesoSacasKg + data.vacuoComplementar.pesoLiquidoKg).toLocaleString('pt-BR')} kg`]
    );
  }

  if (data.sobraEspacoSacas !== undefined) {
    rows.push([
      'Remaining Capacity / Sobra de Espaço',
      data.sobraEspacoSacas > 0 ? `Espaço livre para mais +${data.sobraEspacoSacas} sacas` : 'Contêiner com capacidade máxima preenchida'
    ]);
  }

  rows.push(
    ['Container Tare / Tara do Contêiner', `${data.taraContainerKg.toLocaleString('pt-BR')} kg`],
    ['Estimated VGM / Massa Bruta Verificada', `${data.vgmKg.toLocaleString('pt-BR')} kg`],
    ['Max Gross Allowed / Limite Rodoviário/Porto', `${(data.pesoMaximoPermitidoKg || 30480).toLocaleString('pt-BR')} kg`],
    ['Payload Utilization / Ocupação de Carga', `${data.percentualPayload.toFixed(1)}%`],
    ['Volume Utilization / Ocupação CBM', `${data.percentualVolume.toFixed(1)}% ${data.cbmTotal ? `(~${data.cbmTotal.toFixed(1)} m³)` : ''}`],
    ['Lining Kit / Kit Forração', data.linerForracao || 'Liner Bag Completo para Café'],
    ['Desiccants / Dessecantes Recomendados', data.dessecantesRecomendados || 'Polos dessecantes de alta absorção para contêiner marítimo'],
    ['Status de Conformidade', data.percentualPayload <= 100 ? '✓ CONFORME (Dentro dos limites técnicos e rodoviários)' : '⚠ ATENÇÃO (Excesso de peso estimado)']
  );

  for (const [label, val] of rows) {
    const rowH = 20;
    const bottom = top - rowH;

    page.drawRectangle({
      x: tableX,
      y: bottom,
      width: labelColW,
      height: rowH,
      color: LIGHT_BURGUNDY,
      borderColor: BORDER_COLOR,
      borderWidth: 0.4
    });

    page.drawRectangle({
      x: tableX + labelColW,
      y: bottom,
      width: valueColW,
      height: rowH,
      borderColor: BORDER_COLOR,
      borderWidth: 0.4
    });

    page.drawText(label, {
      x: tableX + 6,
      y: bottom + 6,
      size: 7.2,
      font: boldFont,
      color: BURGUNDY
    });

    page.drawText(clean(val), {
      x: tableX + labelColW + 6,
      y: bottom + 6,
      size: 7.5,
      font: regularFont,
      color: DARK_TEXT
    });

    top = bottom;
  }

  // Box de Responsabilidade / Assinatura
  top -= 45;
  page.drawRectangle({
    x: tableX,
    y: top,
    width: tableWidth,
    height: 40,
    borderColor: BORDER_COLOR,
    borderWidth: 0.4
  });
  page.drawText('RESPONSÁVEL TÉCNICO / LOGÍSTICA CAPRICORNIO COFFEES:', {
    x: tableX + 6,
    y: top + 26,
    size: 7,
    font: boldFont,
    color: BURGUNDY
  });
  page.drawText(`Responsável: ${data.responsavel || 'Operador de Logística / Balança CapriNexus'}  |  Assinatura: __________________________________`, {
    x: tableX + 6,
    y: top + 10,
    size: 7,
    font: regularFont,
    color: DARK_TEXT
  });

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
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Abre o PDF em uma nova aba do navegador para visualização ou impressão direta, com suporte pleno a celulares
 */
export function visualizarOuImprimirPdf(bytes: Uint8Array, titulo?: string): void {
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const nomeArquivo = `${titulo || 'Documento-Embarque'}.pdf`;

  const isMobile = typeof window !== 'undefined' && (
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    ('ontouchstart' in window && window.innerWidth < 800)
  );

  // Tentativa 1: Abrir via âncora segura (melhor compatibilidade com mobile)
  try {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return;
  } catch (_) {}

  // Tentativa 2: window.open direto
  const newWin = window.open(url, '_blank');
  if (newWin) return;

  // Tentativa 3: Se em celular ou se popups estiverem bloqueados, baixa o arquivo para o usuário não ficar sem o PDF
  if (isMobile) {
    downloadPdfBlob(bytes, nomeArquivo);
    return;
  }

  // Fallback desktop com iframe
  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.src = url;
    document.body.appendChild(iframe);
    setTimeout(() => {
      try {
        iframe.contentWindow?.print();
      } catch (_) {}
    }, 1000);
  } catch (_) {
    downloadPdfBlob(bytes, nomeArquivo);
  }
}

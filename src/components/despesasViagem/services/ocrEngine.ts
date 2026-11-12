import { createWorker, Worker } from 'tesseract.js';
import { extractFiscalFieldsFromText, PDFProcessResult } from './pdfService';
import { recordReceiptTechnicalLog } from './receiptScanner';
import { ReceiptTechnicalLog } from '../types/rdv';

export interface OcrProcessResult {
  text: string;
  confidence: number;
  rotationApplied: number;
  stageReached: 'DIRECT_OCR' | 'ROTATION_RECOVERY' | 'CONTRAST_ENHANCED';
  attemptsCount: number;
  parsedFields: PDFProcessResult['parsedFields'];
}

let sharedWorker: Worker | null = null;
let sharedJapaneseWorker: Worker | null = null;
let isInitializingWorker = false;
let isInitializingJpWorker = false;

/**
 * Obtém ou inicializa uma instância reutilizável do Worker Tesseract (PT, EN, ES) com timeout de segurança
 */
async function getOcrWorker(): Promise<Worker> {
  if (sharedWorker) return sharedWorker;
  if (isInitializingWorker) {
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, 250));
      if (sharedWorker) return sharedWorker;
    }
  }

  isInitializingWorker = true;
  try {
    const initPromise = createWorker(['por', 'eng', 'spa']);
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Timeout de inicialização do motor OCR (25s)')), 25000)
    );
    const worker = await Promise.race([initPromise, timeoutPromise]);
    sharedWorker = worker;
    return worker;
  } finally {
    isInitializingWorker = false;
  }
}

/**
 * Worker dedicado para documentos em Japonês (Hiragana, Katakana, Kanji + números arábicos),
 * carregado sob demanda para não atrasar leituras em PT/EN/ES.
 */
async function getJapaneseOcrWorker(): Promise<Worker | null> {
  if (sharedJapaneseWorker) return sharedJapaneseWorker;
  if (isInitializingJpWorker) {
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, 250));
      if (sharedJapaneseWorker) return sharedJapaneseWorker;
    }
  }

  isInitializingJpWorker = true;
  try {
    const initPromise = createWorker(['jpn', 'eng']);
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Timeout ao carregar pacote OCR Japonês (30s)')), 30000)
    );
    const worker = await Promise.race([initPromise, timeoutPromise]);
    sharedJapaneseWorker = worker;
    return worker;
  } catch (err) {
    recordReceiptTechnicalLog({
      level: 'WARN',
      stage: 'OCR_EXTRACTION',
      message: 'Pacote OCR Japonês indisponível no momento; mantendo melhor resultado latino.',
      details: err instanceof Error ? err.message : String(err)
    });
    return null;
  } finally {
    isInitializingJpWorker = false;
  }
}

/**
 * Aplica rotação, redimensionamento proporcional e/ou aumento de contraste em imagem via Canvas
 */
export async function preprocessImageCanvas(
  source: string,
  options: {
    rotationDegrees?: number;
    enhanceContrast?: boolean;
    grayscale?: boolean;
    binarize?: boolean;
    sharpen?: boolean;
    scale?: number;
    maxDimension?: number;
  } = {}
): Promise<string> {
  if (typeof document === 'undefined') {
    return source;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const degrees = options.rotationDegrees || 0;
        const rads = (degrees * Math.PI) / 180;
        const isOrthogonal = degrees === 90 || degrees === 270;
        const baseWidth = isOrthogonal ? img.height : img.width;
        const baseHeight = isOrthogonal ? img.width : img.height;

        // Limita dimensão máxima a 1600px para economizar memória e acelerar OCR em celulares
        const maxDim = Math.max(baseWidth, baseHeight);
        const limitDim = options.maxDimension || 1600;
        const autoScale = maxDim > limitDim ? limitDim / maxDim : 1.0;
        const scale = (options.scale || 1.0) * autoScale;

        const targetWidth = Math.max(1, Math.round(baseWidth * scale));
        const targetHeight = Math.max(1, Math.round(baseHeight * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(source);
          return;
        }

        ctx.translate(canvas.width / 2, canvas.height / 2);
        if (degrees !== 0) {
          ctx.rotate(rads);
        }
        ctx.drawImage(
          img,
          -Math.round((img.width * scale) / 2),
          -Math.round((img.height * scale) / 2),
          Math.round(img.width * scale),
          Math.round(img.height * scale)
        );

        // Pré-processamento: escala de cinza, normalização adaptativa e contraste térmico
        if (options.grayscale || options.enhanceContrast || options.sharpen) {
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const data = imgData.data;
          const w = canvas.width;
          const h = canvas.height;
          const grayBuf = new Uint8ClampedArray(w * h);

          let minL = 255;
          let maxL = 0;
          for (let p = 0, i = 0; i < data.length; i += 4, p++) {
            const g = Math.round(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
            grayBuf[p] = g;
            if (g < minL) minL = g;
            if (g > maxL) maxL = g;
          }

          const span = Math.max(1, maxL - minL);
          const contrast = options.enhanceContrast ? 1.55 : 1.0;
          const factor = (259 * (contrast * 255 + 255)) / (255 * (259 - contrast * 255));

          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const p = y * w + x;
              // Normalização de histograma para melhorar fotos escuras ou lavadas
              let val = options.enhanceContrast
                ? ((grayBuf[p] - minL) * 255) / span
                : grayBuf[p];

              // Nitidez leve (unsharp 3x3) para letras pequenas de cupom térmico
              if (options.sharpen && x > 0 && x < w - 1 && y > 0 && y < h - 1) {
                const center = val * 5;
                const neighbors =
                  grayBuf[p - 1] +
                  grayBuf[p + 1] +
                  grayBuf[p - w] +
                  grayBuf[p + w];
                val = center - neighbors * 0.95;
              }

              let enhanced = factor * (val - 128) + 128;
              if (options.binarize) {
                enhanced = enhanced > 135 ? 255 : 0;
              } else {
                if (enhanced < 0) enhanced = 0;
                if (enhanced > 255) enhanced = 255;
              }

              const idx = p * 4;
              data[idx] = enhanced;
              data[idx + 1] = enhanced;
              data[idx + 2] = enhanced;
            }
          }
          ctx.putImageData(imgData, 0, 0);
        }

        resolve(canvas.toDataURL('image/jpeg', 0.94));
      } catch (err) {
        console.warn('[OcrEngine] Erro no pré-processamento de canvas:', err);
        resolve(source);
      }
    };
    img.onerror = () => resolve(source);
    img.src = source;
  });
}

/**
 * Calcula a pontuação de relevância fiscal de um texto extraído
 */
export function scoreFiscalExtraction(fields: PDFProcessResult['parsedFields'], text: string): number {
  let score = 0;
  if (fields.totalAmount && fields.totalAmount > 0) score += 35;
  if (fields.cnpj || fields.taxId) score += 30;
  if (fields.establishment && fields.establishment.trim().length >= 3) score += 25;
  if (fields.date) score += 15;
  if (fields.receiptNumber) score += 15;
  if (fields.items && fields.items.length > 0) score += Math.min(fields.items.length * 6, 25);

  // Densidade de palavras-chave fiscais no texto bruto
  if (/(?:DANFE|NFC\-e|SAT|CUPOM|INVOICE|RECEIPT|RECHNUNG|FACTURE|FATTURA|FACTUUR|发票|領収書)/i.test(text)) score += 15;
  if (/(?:R\$|US\$|EUR|BRL|TOTAL|SUBTOTAL|VALOR|PAGAMENTO|EMISS[ÃA]O|CONSUMIDOR)/i.test(text)) score += 10;

  return score;
}

/**
 * Avalia se o resultado textual contém os campos fiscais essenciais
 */
function hasKeyFiscalData(fields: PDFProcessResult['parsedFields'], text: string = ''): boolean {
  const score = scoreFiscalExtraction(fields, text);
  const hasCnpjOrTax = Boolean(fields.cnpj || fields.taxId);
  const hasAmount = Boolean(fields.totalAmount && fields.totalAmount > 0);
  const hasEstablishment = Boolean(fields.establishment && fields.establishment.trim().length >= 3);
  const hasDate = Boolean(fields.date);
  const hasNumber = Boolean(fields.receiptNumber);

  return score >= 50 || (hasAmount && (hasCnpjOrTax || hasEstablishment)) || (hasEstablishment && (hasDate || hasNumber));
}

/**
 * Executa a leitura OCR inteligente com ciclo de recuperação automática de rotação e pré-processamento
 */
export async function recognizeReceiptWithOcr(
  imageSource: string,
  options: {
    fileName?: string;
    onProgress?: (progress: number, stageLabel: string) => void;
    maxAttempts?: number;
  } = {}
): Promise<OcrProcessResult> {
  const maxAttempts = options.maxAttempts || 3;
  let attemptsCount = 0;

  recordReceiptTechnicalLog({
    level: 'INFO',
    stage: 'OCR_EXTRACTION',
    message: `Iniciando motor nativo de visão/OCR para ${options.fileName || 'documento'}.`
  });

  const worker = await getOcrWorker();

  // Função auxiliar para rodar reconhecimento em uma imagem específica
  const runWorker = async (imgUri: string): Promise<{ text: string; confidence: number }> => {
    const res = await worker.recognize(imgUri);
    return {
      text: res.data.text || '',
      confidence: (res.data.confidence || 0) / 100
    };
  };

  // 1. TENTATIVA 1: Orientação Nativa (0 graus) com redimensionamento proporcional preventivo
  attemptsCount++;
  if (options.onProgress) options.onProgress(20, 'Otimizando resolução e analisando imagem (0°)...');

  let currentImg = await preprocessImageCanvas(imageSource, { maxDimension: 1600 });
  let ocrResult = await runWorker(currentImg);
  let parsedFields = extractFiscalFieldsFromText(ocrResult.text);
  let bestScore = scoreFiscalExtraction(parsedFields, ocrResult.text);
  let bestRotation = 0;

  if (hasKeyFiscalData(parsedFields, ocrResult.text)) {
    recordReceiptTechnicalLog({
      level: 'INFO',
      stage: 'OCR_EXTRACTION',
      message: 'Campos fiscais essenciais extraídos com sucesso na orientação original.',
      details: `CNPJ: ${parsedFields.cnpj || 'N/A'}, Total: R$ ${parsedFields.totalAmount?.toFixed(2) || '0.00'}`
    });

    return {
      text: ocrResult.text,
      confidence: ocrResult.confidence,
      rotationApplied: 0,
      stageReached: 'DIRECT_OCR',
      attemptsCount,
      parsedFields
    };
  }

  // 2. TENTATIVA 2: Recuperação Automática de Orientação (Rotação 90°, 270°, 180°)
  // Fotografias tiradas por celulares frequentemente chegam viradas em 90 ou 270 graus
  const rotationCandidates = [90, 270, 180];

  for (const deg of rotationCandidates) {
    attemptsCount++;
    if (options.onProgress) options.onProgress(35 + deg / 10, `Ajustando orientação do documento (${deg}°)...`);

    recordReceiptTechnicalLog({
      level: 'INFO',
      stage: 'OCR_EXTRACTION',
      message: `Orientação padrão incompleta. Executando rotação automática de ${deg}° para leitura de comprovante.`
    });

    const rotatedImg = await preprocessImageCanvas(imageSource, {
      rotationDegrees: deg,
      maxDimension: 1600
    });
    const rotResult = await runWorker(rotatedImg);
    const rotParsed = extractFiscalFieldsFromText(rotResult.text);
    const rotScore = scoreFiscalExtraction(rotParsed, rotResult.text);

    if (hasKeyFiscalData(rotParsed, rotResult.text)) {
      recordReceiptTechnicalLog({
        level: 'INFO',
        stage: 'OCR_EXTRACTION',
        message: `Leitura concluída com sucesso após autocorreção de rotação em ${deg}°.`,
        details: `CNPJ: ${rotParsed.cnpj || 'N/A'}, Total: R$ ${rotParsed.totalAmount?.toFixed(2) || '0.00'}`
      });

      return {
        text: rotResult.text,
        confidence: rotResult.confidence,
        rotationApplied: deg,
        stageReached: 'ROTATION_RECOVERY',
        attemptsCount,
        parsedFields: rotParsed
      };
    }

    // Se extraiu melhor pontuação fiscal ou mais texto válido, salva como candidata principal
    if (rotScore > bestScore || rotResult.text.length > ocrResult.text.length) {
      bestScore = rotScore;
      bestRotation = deg;
      ocrResult = rotResult;
      parsedFields = rotParsed;
      currentImg = rotatedImg;
    }
  }

  // 3. TENTATIVA 3: Pré-processamento com Aumento de Contraste e Escala de Cinza
  // Indicado para papéis térmicos desgastados ou fotos tiradas em baixa luminosidade
  if (options.onProgress) options.onProgress(85, 'Aplicando filtros de nitidez e contraste térmico...');

  recordReceiptTechnicalLog({
    level: 'INFO',
    stage: 'OCR_EXTRACTION',
    message: 'Aplicando realce de contraste adaptativo e escala de cinza para leitura térmica.'
  });

  const enhancedImg = await preprocessImageCanvas(currentImg, {
    enhanceContrast: true,
    grayscale: true,
    sharpen: true,
    maxDimension: 1800
  });
  const enhResult = await runWorker(enhancedImg);
  const enhParsed = extractFiscalFieldsFromText(enhResult.text);
  const enhScore = scoreFiscalExtraction(enhParsed, enhResult.text);

  if (hasKeyFiscalData(enhParsed, enhResult.text) || enhScore > bestScore) {
    bestScore = enhScore;
    ocrResult = enhResult;
    parsedFields = enhParsed;
    if (hasKeyFiscalData(enhParsed, enhResult.text)) {
      return {
        text: enhResult.text,
        confidence: enhResult.confidence,
        rotationApplied: bestRotation,
        stageReached: 'CONTRAST_ENHANCED',
        attemptsCount: attemptsCount + 1,
        parsedFields: enhParsed
      };
    }
  }

  // 4. TENTATIVA 4: Fallback para OCR Japonês quando pontuação latina foi baixa ou há indício de CJK/¥
  const looksJapaneseOrWeak =
    bestScore < 65 ||
    /[¥円]|[\u3040-\u30FF\u4E00-\u9FAF]|JPY|JAPAN|TOKYO|OSAKA/i.test(ocrResult.text);
  if (looksJapaneseOrWeak) {
    const jpWorker = await getJapaneseOcrWorker();
    if (jpWorker) {
      try {
        const jpRes = await jpWorker.recognize(enhancedImg);
        const jpText = jpRes.data.text || '';
        const jpParsed = extractFiscalFieldsFromText(jpText);
        const jpScore = scoreFiscalExtraction(jpParsed, jpText);
        if (jpScore > bestScore || (/[\u3040-\u30FF\u4E00-\u9FAF]/.test(jpText) && jpScore >= 30)) {
          return {
            text: jpText,
            confidence: (jpRes.data.confidence || 0) / 100,
            rotationApplied: bestRotation,
            stageReached: 'CONTRAST_ENHANCED',
            attemptsCount: attemptsCount + 2,
            parsedFields: jpParsed
          };
        }
      } catch (_) {}
    }
  }

  // Retorna o melhor resultado apurado nas tentativas
  return {
    text: ocrResult.text,
    confidence: ocrResult.confidence,
    rotationApplied: bestRotation,
    stageReached: 'DIRECT_OCR',
    attemptsCount,
    parsedFields
  };
}


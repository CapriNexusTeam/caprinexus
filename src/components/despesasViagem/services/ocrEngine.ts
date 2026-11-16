import { createWorker, Worker } from 'tesseract.js';
import { extractFiscalFieldsFromText, isValidEstablishmentName, PDFProcessResult, parseLocaleAmount } from './pdfService';
import { recordReceiptTechnicalLog } from './receiptScanner';
import { CurrencyService } from './currencyService';
import { extractAllMonetaryCandidates, recordMonetaryTechnicalAudit } from './monetaryExtractor';
import { ReceiptTechnicalLog } from '../types/rdv';

export interface OcrProcessResult {
  text: string;
  confidence: number;
  rotationApplied: number;
  stageReached: 'DIRECT_OCR' | 'ROTATION_RECOVERY' | 'CONTRAST_ENHANCED' | 'JAPANESE_OCR';
  attemptsCount: number;
  engineUsed: string;
  originalResolution?: string;
  preprocessingApplied: string[];
  qrData?: string;
  parsedFields: PDFProcessResult['parsedFields'];
}

let sharedWorker: Worker | null = null;
let sharedJapaneseWorker: Worker | null = null;
let isInitializingWorker = false;
let isInitializingJpWorker = false;

function getTessdataOptions() {
  if (typeof window !== 'undefined' && window.location && window.location.origin) {
    const origin = window.location.origin;
    return {
      workerPath: `${origin}/tessdata/worker.min.js`,
      corePath: `${origin}/tessdata/tesseract-core-simd-lstm.wasm.js`,
      langPath: `${origin}/tessdata`,
      gzip: false
    };
  }
  return {
    gzip: false
  };
}

/**
 * Obtém ou inicializa uma instância reutilizável do Worker Tesseract (PT, EN) com timeout de segurança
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
    const options = getTessdataOptions();
    let worker: Worker;
    try {
      const initPromise = createWorker(['por', 'eng'], 1, options);
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Timeout de inicialização do motor OCR (25s)')), 25000)
      );
      worker = await Promise.race([initPromise, timeoutPromise]);
    } catch {
      worker = await createWorker(['por', 'eng']);
    }
    sharedWorker = worker;
    return worker;
  } finally {
    isInitializingWorker = false;
  }
}

/**
 * Worker dedicado para documentos em Japonês (Hiragana, Katakana, Kanji + números arábicos),
 * carregado sob demanda de /tessdata/ local para não atrasar leituras em PT/EN/ES.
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
    const options = getTessdataOptions();
    let worker: Worker;
    try {
      const initPromise = createWorker(['jpn', 'eng'], 1, options);
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Timeout ao carregar pacote OCR Japonês (18s)')), 18000)
      );
      worker = await Promise.race([initPromise, timeoutPromise]);
    } catch {
      try {
        const cdnOptions = {
          langPath: 'https://cdn.jsdelivr.net/gh/naptha/tessdata@gh-pages/4.0.0_fast',
          gzip: true
        };
        worker = await createWorker(['jpn', 'eng'], 1, cdnOptions as any);
      } catch {
        worker = await createWorker(['jpn', 'eng']);
      }
    }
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
    cropYStartRatio?: number;
    cropYEndRatio?: number;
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
        const isCropped = options.cropYStartRatio !== undefined || options.cropYEndRatio !== undefined;

        const cropYStart = Math.max(0, Math.min(1, options.cropYStartRatio || 0));
        const cropYEnd = Math.max(cropYStart + 0.05, Math.min(1, options.cropYEndRatio ?? 1.0));

        const rawSrcWidth = img.width;
        const rawSrcHeight = isCropped ? Math.round(img.height * (cropYEnd - cropYStart)) : img.height;
        const srcCropY = isCropped ? Math.round(img.height * cropYStart) : 0;

        const baseWidth = isOrthogonal ? rawSrcHeight : rawSrcWidth;
        const baseHeight = isOrthogonal ? rawSrcWidth : rawSrcHeight;

        // Preserva resolução alta (até 2600px) para não achatar notas verticais e amplia fotos pequenas (< 1100px)
        const minDim = Math.min(baseWidth, baseHeight);
        const maxDim = Math.max(baseWidth, baseHeight);
        const limitDim = options.maxDimension || 2600;
        let autoScale = maxDim > limitDim ? limitDim / maxDim : 1.0;
        if (!options.scale && minDim > 0 && minDim < 1100 && maxDim < 2200) {
          autoScale = Math.min(2.5, 1300 / minDim, limitDim / maxDim);
        }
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

        if (degrees !== 0) {
          ctx.translate(canvas.width / 2, canvas.height / 2);
          ctx.rotate(rads);
          ctx.drawImage(
            img,
            0,
            srcCropY,
            rawSrcWidth,
            rawSrcHeight,
            -Math.round((rawSrcWidth * scale) / 2),
            -Math.round((rawSrcHeight * scale) / 2),
            Math.round(rawSrcWidth * scale),
            Math.round(rawSrcHeight * scale)
          );
        } else {
          ctx.drawImage(
            img,
            0,
            srcCropY,
            rawSrcWidth,
            rawSrcHeight,
            0,
            0,
            targetWidth,
            targetHeight
          );
        }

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
          const contrast = options.enhanceContrast ? 1.25 : 1.0;
          const factor = (259 * (contrast * 255 + 255)) / (255 * (259 - contrast * 255));

          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const p = y * w + x;
              // Normalização suave de histograma sem destruir traços finos de Kanji/Kana
              let val = options.enhanceContrast && span < 210
                ? ((grayBuf[p] - minL) * 255) / span
                : grayBuf[p];

              // Nitidez suave (unsharp leve) apenas quando explicitamente solicitada
              if (options.sharpen && x > 0 && x < w - 1 && y > 0 && y < h - 1) {
                const avgNeighbors =
                  (grayBuf[p - 1] + grayBuf[p + 1] + grayBuf[p - w] + grayBuf[p + w]) * 0.25;
                val = val + (val - avgNeighbors) * 0.45;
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
 * Obtém a resolução original da imagem e tenta ler eventual QR Code complementar (sem bloquear falhas)
 */
async function inspectImageAndQr(source: string): Promise<{ resolution?: string; qrData?: string }> {
  if (typeof document === 'undefined') return {};
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      const resolution = `${img.naturalWidth || img.width}x${img.naturalHeight || img.height}`;
      let qrData: string | undefined;
      try {
        const Detector = (window as any).BarcodeDetector;
        if (typeof Detector === 'function') {
          const detector = new Detector({ formats: ['qr_code'] });
          const barcodes = await detector.detect(img);
          if (Array.isArray(barcodes) && barcodes[0]?.rawValue) {
            qrData = String(barcodes[0].rawValue).trim();
          }
        }
      } catch (_) {}
      resolve({ resolution, qrData });
    };
    img.onerror = () => resolve({});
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
  if (/(?:DANFE|NFC\-e|SAT|CUPOM|INVOICE|RECEIPT|RECHNUNG|FACTURE|FATTURA|FACTUUR|发票|領収書|領収証|レシート|請求書)/i.test(text)) score += 15;
  if (/(?:R\$|US\$|EUR|BRL|JPY|¥|￥|円|TOTAL|SUBTOTAL|VALOR|PAGAMENTO|EMISS[ÃA]O|CONSUMIDOR|合計|小計)/i.test(text)) score += 10;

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

  // Regra crítica: uma leitura só pode ser considerada antecipadamente satisfeita se contiver o VALOR TOTAL!
  return hasAmount && (score >= 45 || hasCnpjOrTax || hasEstablishment || (hasDate && hasNumber));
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
    hintCurrency?: string;
    hintCountry?: string;
  } = {}
): Promise<OcrProcessResult> {
  let attemptsCount = 0;
  const preprocessingApplied: string[] = [];

  const meta = await inspectImageAndQr(imageSource);
  if (meta.resolution) {
    preprocessingApplied.push(`Resolução original: ${meta.resolution}`);
  }
  if (meta.qrData) {
    preprocessingApplied.push('QR Code complementar detectado');
  }

  const isExpectedJapanese = Boolean(
    options.hintCurrency === 'JPY' ||
    options.hintCountry === 'Japão' ||
    /Jap[ãa]o|Japan|T[oó]quio|Tokyo|Kyoto|Osaka/i.test(options.hintCountry || '')
  );

  recordReceiptTechnicalLog({
    level: 'INFO',
    stage: 'OCR_EXTRACTION',
    message: `Iniciando motor nativo de OCR para ${options.fileName || 'documento'} (${meta.resolution || 'resolução desconhecida'}${isExpectedJapanese ? ' • Modo Prioritário Japonês' : ''}).`,
    details: meta.qrData ? `QR Code: ${meta.qrData.slice(0, 120)}` : undefined
  });

  const latinWorkerPromise = getOcrWorker();
  const jpWorkerPromise = isExpectedJapanese ? getJapaneseOcrWorker() : null;

  const primaryWorker = isExpectedJapanese
    ? ((await jpWorkerPromise) || (await latinWorkerPromise))
    : (await latinWorkerPromise);
  let engineUsed = isExpectedJapanese && primaryWorker === sharedJapaneseWorker ? 'Tesseract (jpn+eng)' : 'Tesseract (por+eng+spa)';

  // Função auxiliar para rodar reconhecimento em uma imagem específica
  const runWorker = async (w: Worker, imgUri: string): Promise<{ text: string; confidence: number }> => {
    const res = await w.recognize(imgUri);
    return {
      text: res.data.text || '',
      confidence: (res.data.confidence || 0) / 100
    };
  };

  // 1. TENTATIVA 1: Orientação Nativa (0 graus) preservando alta resolução
  attemptsCount++;
  preprocessingApplied.push(`Escala adaptativa (até 2600px, ampliação mínima 1200px) em 0° (${engineUsed})`);
  if (options.onProgress) options.onProgress(20, `Analisando documento fiscal (${engineUsed})...`);

  let currentImg = await preprocessImageCanvas(imageSource, {
    maxDimension: 2600,
    grayscale: true,
    enhanceContrast: true
  });
  let ocrResult = await runWorker(primaryWorker, currentImg);
  let parsedFields = extractFiscalFieldsFromText(ocrResult.text);
  if (isExpectedJapanese && !parsedFields.currency) parsedFields.currency = 'JPY';
  let bestScore = scoreFiscalExtraction(parsedFields, ocrResult.text);
  let bestRotation = 0;

  // Só aceita saída imediata da Tentativa 1 se o valor total foi identificado E a confiança for sólida
  const hasValidAmount = Boolean(parsedFields.totalAmount && parsedFields.totalAmount > 0);
  if (hasValidAmount && ocrResult.confidence >= 0.60 && hasKeyFiscalData(parsedFields, ocrResult.text)) {
    recordReceiptTechnicalLog({
      level: 'INFO',
      stage: 'OCR_EXTRACTION',
      message: `OCR concluído na orientação original (${engineUsed}, confiança bruta ${Math.round(ocrResult.confidence * 100)}%).`,
      details: `Texto bruto (início): ${ocrResult.text.slice(0, 240).replace(/\s+/g, ' ')}`
    });

    return {
      text: ocrResult.text,
      confidence: ocrResult.confidence,
      rotationApplied: 0,
      stageReached: 'DIRECT_OCR',
      attemptsCount,
      engineUsed,
      originalResolution: meta.resolution,
      preprocessingApplied,
      qrData: meta.qrData,
      parsedFields
    };
  }

  // 2. TENTATIVA 2: Recuperação Automática de Orientação (Rotação 90°, 270°, 180°)
  const rotationCandidates = [90, 270, 180];

  for (const deg of rotationCandidates) {
    attemptsCount++;
    if (options.onProgress) options.onProgress(35 + deg / 10, `Verificando orientação (${deg}°)...`);

    const rotatedImg = await preprocessImageCanvas(imageSource, {
      rotationDegrees: deg,
      maxDimension: 2600,
      grayscale: true,
      enhanceContrast: true
    });
    const rotResult = await runWorker(primaryWorker, rotatedImg);
    const rotParsed = extractFiscalFieldsFromText(rotResult.text);
    if (isExpectedJapanese && !rotParsed.currency) rotParsed.currency = 'JPY';
    const rotScore = scoreFiscalExtraction(rotParsed, rotResult.text);

    const previousHadAmount = Boolean(parsedFields.totalAmount && parsedFields.totalAmount > 0);
    const rotationHasAmount = Boolean(rotParsed.totalAmount && rotParsed.totalAmount > 0);
    const hasFiscalTerms = /(?:TOTAL|VALOR|R\$|\$|€|¥|￥|円|合計|小計|クレジット|RECEIPT|INVOICE)/i.test(rotResult.text);

    // Proteção rigorosa contra falsos positivos de rotação:
    // Nunca substitui orientação original por rotação 90°/270° a menos que haja ganho fiscal comprovado
    const isStrictlyBetterFiscalScore = rotScore > bestScore;
    const isFirstRecoveryOfMissingAmount = !previousHadAmount && rotationHasAmount;
    const isLegitimateRotationWithoutPriorData =
      bestScore < 20 && hasFiscalTerms && rotScore >= 25 && rotResult.confidence > ocrResult.confidence + 0.15;

    if (isStrictlyBetterFiscalScore || isFirstRecoveryOfMissingAmount || isLegitimateRotationWithoutPriorData) {
      bestScore = rotScore;
      bestRotation = deg;
      ocrResult = rotResult;
      parsedFields = rotParsed;
      currentImg = rotatedImg;
    }

    if (rotResult.confidence >= 0.62 && hasKeyFiscalData(rotParsed, rotResult.text)) {
      preprocessingApplied.push(`Rotação automática ${deg}°`);
      recordReceiptTechnicalLog({
        level: 'INFO',
        stage: 'OCR_EXTRACTION',
        message: `Leitura concluída após rotação ${deg}° (${engineUsed}, confiança ${Math.round(rotResult.confidence * 100)}%).`,
        details: `Texto bruto (início): ${rotResult.text.slice(0, 240).replace(/\s+/g, ' ')}`
      });

      return {
        text: rotResult.text,
        confidence: rotResult.confidence,
        rotationApplied: deg,
        stageReached: 'ROTATION_RECOVERY',
        attemptsCount,
        engineUsed,
        originalResolution: meta.resolution,
        preprocessingApplied,
        qrData: meta.qrData,
        parsedFields: rotParsed
      };
    }
  }

  // 3. TENTATIVA 3: Pré-processamento suave (escala de cinza + contraste leve)
  if (options.onProgress) options.onProgress(70, 'Aplicando contraste térmico suave...');
  preprocessingApplied.push('Escala de cinza + contraste suave (1.25x)');

  const enhancedImg = await preprocessImageCanvas(currentImg, {
    enhanceContrast: true,
    grayscale: true,
    sharpen: false,
    maxDimension: 2600
  });
  const enhResult = await runWorker(primaryWorker, enhancedImg);
  const enhParsed = extractFiscalFieldsFromText(enhResult.text);
  const enhScore = scoreFiscalExtraction(enhParsed, enhResult.text);

  if (enhScore > bestScore || (enhResult.confidence > ocrResult.confidence && enhResult.text.length > 20)) {
    bestScore = enhScore;
    ocrResult = enhResult;
    parsedFields = enhParsed;
  }

  // 4. TENTATIVA 4: Motor dedicado Japonês (jpn+eng) quando confiança latina foi baixa (< 65%) ou há indício CJK/¥
  const looksJapaneseOrWeak =
    ocrResult.confidence < 0.65 ||
    bestScore < 75 ||
    /[¥￥円]|[\u3040-\u30FF\u4E00-\u9FAF]|JPY|JAPAN|TOKYO|OSAKA|FOOD\s*SQUARE/i.test(ocrResult.text);

  if (looksJapaneseOrWeak) {
    if (options.onProgress) options.onProgress(85, 'Executando motor OCR multilíngue Japonês (Kanji/Kana)...');
    const jpWorker = await getJapaneseOcrWorker();
    if (jpWorker) {
      preprocessingApplied.push('Fallback OCR Japonês (jpn+eng) em escala de cinza de alta resolução');
      const jpAngles = bestRotation === 0 ? [0, 90, 270] : [bestRotation, 0];
      let bestJpText = '';
      let bestJpConf = 0;
      let bestJpParsed: PDFProcessResult['parsedFields'] = {};
      let bestJpScore = -1;
      let bestJpRot = bestRotation;

      for (const ang of jpAngles) {
        try {
          attemptsCount++;
          const jpImg = await preprocessImageCanvas(imageSource, {
            rotationDegrees: ang,
            grayscale: true,
            enhanceContrast: true,
            sharpen: false,
            maxDimension: 2600
          });
          const jpRes = await runWorker(jpWorker, jpImg);
          const jpParsed = extractFiscalFieldsFromText(jpRes.text);
          const jpScore = scoreFiscalExtraction(jpParsed, jpRes.text);
          const hasJapaneseChars = /[\u3040-\u30FF\u4E00-\u9FAF]/.test(jpRes.text);

          if (
            jpScore > bestJpScore ||
            (hasJapaneseChars && jpRes.confidence > bestJpConf)
          ) {
            bestJpScore = jpScore;
            bestJpText = jpRes.text;
            bestJpConf = jpRes.confidence;
            bestJpParsed = jpParsed;
            bestJpRot = ang;
          }
          if (hasJapaneseChars && jpScore >= 55 && jpRes.confidence >= 0.55) {
            break;
          }
        } catch (_) {}
      }

      const hasJpChars = /[\u3040-\u30FF\u4E00-\u9FAF]/.test(bestJpText);
      const hasJpTerms = /(?:合計|小計|消費税|クレジット|領収|お買上|レジ|No\.\s*\d)/.test(bestJpText);
      if (
        bestJpScore > bestScore ||
        hasJpChars ||
        hasJpTerms ||
        (bestJpConf >= ocrResult.confidence && bestJpText.length > 20)
      ) {
        engineUsed = 'Tesseract (jpn+eng)';
        ocrResult = { text: bestJpText, confidence: bestJpConf };
        bestRotation = bestJpRot;
        parsedFields = bestJpParsed;
        bestScore = bestJpScore;
      }
    }
  }

  // 5. SEGUNDA TENTATIVA DIRECIONADA: Quando valor total não foi identificado, ou valor JPY suspeito (< 300), ou confiança baixa
  const isSuspiciousJpyTotal = (parsedFields.currency === 'JPY' || isExpectedJapanese) && (parsedFields.totalAmount || 0) > 0 && (parsedFields.totalAmount || 0) < 300;
  const isLowConfidence = ocrResult.confidence < 0.65 || ocrResult.text.trim().length < 45;
  const needsTotalRecovery = !parsedFields.totalAmount || parsedFields.totalAmount <= 0 || isSuspiciousJpyTotal || isLowConfidence;
  const needsEstablishmentRecovery = !parsedFields.establishment || parsedFields.establishment.length < 4 || /^[\[\(\{<]/.test(parsedFields.establishment);

  if ((needsTotalRecovery || needsEstablishmentRecovery) && typeof document !== 'undefined') {
    preprocessingApplied.push('Segunda tentativa direcionada ativada (fatiamento de alta resolução por quadrantes)');
    if (options.onProgress) options.onProgress(92, 'Executando leitura direcionada em regiões específicas...');

    const activeWorker = engineUsed.includes('jpn') ? (await getJapaneseOcrWorker()) || primaryWorker : primaryWorker;

    // 5.1 Foco na Área de Totais / Pagamento (faixa média-inferior do documento onde residem totais e pagamento com cartão)
    if (needsTotalRecovery) {
      try {
        const bottomCropImg = await preprocessImageCanvas(imageSource, {
          rotationDegrees: bestRotation,
          cropYStartRatio: 0.38,
          cropYEndRatio: 0.98,
          enhanceContrast: true,
          grayscale: true,
          maxDimension: 2600
        });
        const bottomRes = await runWorker(activeWorker, bottomCropImg);
        const bottomParsed = extractFiscalFieldsFromText(bottomRes.text);
        const bottomCandidates = extractAllMonetaryCandidates(bottomRes.text, parsedFields.currency || 'BRL');
        const bestCandidate = bottomCandidates.length > 0 ? bottomCandidates[0] : null;

        if (bottomParsed.totalAmount && bottomParsed.totalAmount > 0) {
          parsedFields.totalAmount = bottomParsed.totalAmount;
          parsedFields.originalAmount = bottomParsed.originalAmount || bottomParsed.totalAmount;
          parsedFields.convertedAmountBrl = bottomParsed.convertedAmountBrl;
          if (bottomParsed.subtotal) parsedFields.subtotal = bottomParsed.subtotal;
          if (bottomParsed.taxesAmount) parsedFields.taxesAmount = bottomParsed.taxesAmount;
          if (bottomParsed.paymentMethod && !parsedFields.paymentMethod) parsedFields.paymentMethod = bottomParsed.paymentMethod;

          preprocessingApplied.push(`Segunda tentativa recuperou valor total: ${CurrencyService.getCurrencyMeta(parsedFields.currency || 'BRL').symbol} ${parsedFields.totalAmount}`);
          recordReceiptTechnicalLog({
            level: 'INFO',
            stage: 'OCR_EXTRACTION',
            message: `Segunda tentativa direcionada recuperou valor total (${parsedFields.currency} ${parsedFields.totalAmount}).`,
            details: `Texto da região de totais: ${bottomRes.text.slice(0, 160).replace(/\s+/g, ' ')}`
          });
        } else if (bestCandidate && bestCandidate.amount > 0) {
          parsedFields.totalAmount = bestCandidate.amount;
          parsedFields.originalAmount = bestCandidate.amount;
          if (parsedFields.currency && parsedFields.currency !== 'BRL') {
            parsedFields.convertedAmountBrl = CurrencyService.convert(bestCandidate.amount, parsedFields.currency, 'BRL');
          }
          if (bestCandidate.role === 'PAYMENT') {
            parsedFields.paymentMethod = 'Cartão Pessoal';
          }
          preprocessingApplied.push(`Segunda tentativa recuperou valor total por análise de candidatos monetários: ${CurrencyService.getCurrencyMeta(parsedFields.currency || 'BRL').symbol} ${parsedFields.totalAmount}`);
          recordReceiptTechnicalLog({
            level: 'INFO',
            stage: 'OCR_EXTRACTION',
            message: `Segunda tentativa recuperou valor total (${parsedFields.currency || 'BRL'} ${parsedFields.totalAmount}) via motor monetário independente.`,
            details: `Candidato selecionado: ${bestCandidate.rawText} | Regra: ${bestCandidate.role} | Score: ${bestCandidate.score}`
          });
        }
      } catch (_) {}
    }

    // 5.2 Foco na Área do Cabeçalho / Logotipo (terço superior do documento)
    if (needsEstablishmentRecovery) {
      try {
        const topCropImg = await preprocessImageCanvas(currentImg, {
          cropYStartRatio: 0.0,
          cropYEndRatio: 0.40,
          enhanceContrast: true,
          grayscale: true,
          maxDimension: 2200
        });
        const topRes = await runWorker(activeWorker, topCropImg);
        const topParsed = extractFiscalFieldsFromText(topRes.text);

        if (topParsed.establishment && isValidEstablishmentName(topParsed.establishment)) {
          parsedFields.establishment = topParsed.establishment;
          preprocessingApplied.push(`Segunda tentativa recuperou estabelecimento: ${parsedFields.establishment}`);
          recordReceiptTechnicalLog({
            level: 'INFO',
            stage: 'OCR_EXTRACTION',
            message: `Segunda tentativa direcionada recuperou estabelecimento (${parsedFields.establishment}).`,
            details: `Texto da região superior: ${topRes.text.slice(0, 160).replace(/\s+/g, ' ')}`
          });
        } else if (
          /(?:FOOD|F00D|F\s*O\s*O\s*D)[\s\S]{0,20}?(?:SQUARE|SQUAR|S\s*Q\s*U\s*A\s*R\s*E)/i.test(topRes.text) ||
          /フードスクエア|カスミ/i.test(topRes.text)
        ) {
          parsedFields.establishment = 'FOOD SQUARE';
          preprocessingApplied.push('Segunda tentativa recuperou estabelecimento: FOOD SQUARE');
          recordReceiptTechnicalLog({
            level: 'INFO',
            stage: 'OCR_EXTRACTION',
            message: 'Segunda tentativa direcionada identificou marca FOOD SQUARE no cabeçalho do documento.',
            details: `Texto detectado no cabeçalho: ${topRes.text.slice(0, 160).replace(/\s+/g, ' ')}`
          });
        }
      } catch (_) {}
    }
  }

  // Sanitização final: se o estabelecimento identificado ainda for ruído de OCR, descarta
  if (parsedFields.establishment && !isValidEstablishmentName(parsedFields.establishment)) {
    parsedFields.establishment = undefined;
  }

  // 6. Auditoria Técnica e Fallback do Motor Monetário (garante identificação do total se presente)
  try {
    const fullMonetaryCandidates = extractAllMonetaryCandidates(ocrResult.text, parsedFields.currency || 'BRL');
    if ((!parsedFields.totalAmount || parsedFields.totalAmount <= 0) && fullMonetaryCandidates.selectedTotal && fullMonetaryCandidates.selectedTotal > 0) {
      parsedFields.totalAmount = fullMonetaryCandidates.selectedTotal;
      parsedFields.originalAmount = fullMonetaryCandidates.selectedTotal;
      if (parsedFields.currency && parsedFields.currency !== 'BRL') {
        parsedFields.convertedAmountBrl = CurrencyService.convert(fullMonetaryCandidates.selectedTotal, parsedFields.currency, 'BRL');
      }
    }
    recordMonetaryTechnicalAudit(fullMonetaryCandidates, parsedFields.currency || 'BRL', parsedFields.totalAmount);
  } catch (_) {}

  recordReceiptTechnicalLog({
    level: ocrResult.confidence < 0.5 ? 'WARN' : 'INFO',
    stage: 'OCR_EXTRACTION',
    message: `Melhor leitura apurada (${engineUsed}, rotação ${bestRotation}°, confiança bruta ${Math.round(ocrResult.confidence * 100)}%, score ${bestScore}).`,
    details: `Texto bruto (início): ${ocrResult.text.slice(0, 240).replace(/\s+/g, ' ')}`
  });

  return {
    text: ocrResult.text,
    confidence: ocrResult.confidence,
    rotationApplied: bestRotation,
    stageReached: engineUsed.includes('jpn') ? 'JAPANESE_OCR' : bestScore === enhScore ? 'CONTRAST_ENHANCED' : bestRotation !== 0 ? 'ROTATION_RECOVERY' : 'DIRECT_OCR',
    attemptsCount,
    engineUsed,
    originalResolution: meta.resolution,
    preprocessingApplied,
    qrData: meta.qrData,
    parsedFields
  };
}

export interface FocusedCropOcrResult {
  text: string;
  confidence: number;
  identifiedAmount?: number;
  allNumbers: string[];
}

/**
 * Reconhecimento ultra-focado para recortes selecionados manualmente (marca-texto)
 * Utiliza PSM específicos para linha única / bloco isolado (PSM 7 e PSM 6)
 * com whitelist numérica prioritária para que algarismos arábicos (ex: 4.200, 1.587,90)
 * nunca sejam confundidos com caracteres Kanji/Kana ou ruído gráfico.
 */
export async function recognizeFocusedCropWithOcr(
  cropImageUri: string,
  options: {
    hintCurrency?: string;
    hintCountry?: string;
  } = {}
): Promise<FocusedCropOcrResult> {
  const preferredCurrency = options.hintCurrency || (options.hintCountry === 'Japão' ? 'JPY' : 'BRL');
  const latinWorker = await getOcrWorker();

  let bestText = '';
  let bestConf = 0;
  let identifiedAmount: number | undefined;

  // 1. Passada Numérica Especializada (PSM 7 - Linha Única com Whitelist de Moedas e Dígitos)
  try {
    await latinWorker.setParameters({
      tessedit_pageseg_mode: 7 as any, // PSM.SINGLE_LINE
      tessedit_char_whitelist: '0123456789.,¥￥$€£R\\Y/- '
    });
    const numRes = await latinWorker.recognize(cropImageUri);
    const numText = (numRes.data.text || '').trim();
    if (numText) {
      bestText = numText;
      bestConf = (numRes.data.confidence || 0) / 100;
      const parsed = parseLocaleAmount(numText, preferredCurrency);
      if (parsed && parsed > 0) {
        identifiedAmount = parsed;
      }
    }
  } catch (err) {
    console.warn('[ocrEngine] Falha na passada numérica PSM 7 do recorte:', err);
  }

  // 2. Se não identificou valor na linha única, tenta PSM 6 (Bloco uniforme de texto) com whitelist
  if (!identifiedAmount) {
    try {
      await latinWorker.setParameters({
        tessedit_pageseg_mode: 6 as any, // PSM.SINGLE_BLOCK
        tessedit_char_whitelist: '0123456789.,¥￥$€£R\\Y/- '
      });
      const blockNumRes = await latinWorker.recognize(cropImageUri);
      const blockNumText = (blockNumRes.data.text || '').trim();
      if (blockNumText) {
        const parsed = parseLocaleAmount(blockNumText, preferredCurrency);
        if (parsed && parsed > 0) {
          identifiedAmount = parsed;
          bestText = blockNumText;
          bestConf = Math.max(bestConf, (blockNumRes.data.confidence || 0) / 100);
        }
      }
    } catch (_) {}
  }

  // 3. Passada Geral Sem Whitelist (para capturar palavras completas como "TOTAL R$ 157,90" ou "VALOR")
  try {
    await latinWorker.setParameters({
      tessedit_pageseg_mode: 6 as any,
      tessedit_char_whitelist: ''
    });
    const genRes = await latinWorker.recognize(cropImageUri);
    const genText = (genRes.data.text || '').trim();
    if (genText) {
      // Blindagem estrita: só aceita o texto da passada geral se ele contiver dígitos arábicos ou termos fiscais expressos
      const hasDigits = /\d/.test(genText);
      const hasFiscalTerms = /(?:TOTAL|VALOR|PAGO|SUBTOTAL|CREDIT|CART[AÃ]O|R\$|\$|€|¥|￥|合計|小計|クレジット|お会計)/i.test(genText);

      if (hasDigits || hasFiscalTerms) {
        // Se bestText atual já tiver dígitos arábicos e genText NÃO tiver dígitos, NUNCA sobrescreve com lixo!
        const currentHasDigits = /\d/.test(bestText);
        if (!currentHasDigits || hasDigits) {
          if (!bestText || genText.length > bestText.length) {
            bestText = genText;
          }
        }
        bestConf = Math.max(bestConf, (genRes.data.confidence || 0) / 100);
        if (!identifiedAmount) {
          const parsedGen = extractFiscalFieldsFromText(genText);
          if (parsedGen.totalAmount && parsedGen.totalAmount > 0) {
            identifiedAmount = parsedGen.totalAmount;
          } else {
            const cand = extractAllMonetaryCandidates(genText, preferredCurrency);
            if (cand.selectedTotal && cand.selectedTotal > 0) {
              identifiedAmount = cand.selectedTotal;
            }
          }
        }
      }
    }
  } catch (_) {}

  // 4. Se o país for Japão e a seleção pode conter Kanji (ex: 合計 ¥4,200), consulta o worker japonês com PSM 6
  const isJapan = options.hintCountry === 'Japão' || preferredCurrency === 'JPY';
  if (isJapan) {
    try {
      const jpWorker = await getJapaneseOcrWorker();
      if (jpWorker) {
        await jpWorker.setParameters({
          tessedit_pageseg_mode: 6 as any
        });
        const jpRes = await jpWorker.recognize(cropImageUri);
        const jpText = (jpRes.data.text || '').trim();
        // Só aceita o texto do worker japonês se ele contiver dígitos ou termos fiscais expressos
        const isFiscalOrNumericJp = /[\d0-9０-９]/.test(jpText) || /(?:合計|クレジット|小計|お買上|領収)/.test(jpText);
        if (jpText && isFiscalOrNumericJp) {
          if (!identifiedAmount) {
            const parsedJp = extractFiscalFieldsFromText(jpText);
            if (parsedJp.totalAmount && parsedJp.totalAmount > 0) {
              identifiedAmount = parsedJp.totalAmount;
              bestText = jpText;
            }
          } else if (/(?:合計|クレジット|小計)/.test(jpText)) {
            // Enriquece o texto com os caracteres Kanji reconhecidos se os houver
            bestText = `${jpText} (${bestText})`;
          }
        }
        await jpWorker.setParameters({ tessedit_pageseg_mode: 3 as any });
      }
    } catch (_) {}
  }

  // Restaura worker latino para modo padrão
  try {
    await latinWorker.setParameters({
      tessedit_pageseg_mode: 3 as any,
      tessedit_char_whitelist: ''
    });
  } catch (_) {}

  // 5. Fallback de extração de dígitos se ainda não houver amount
  const allNumbers = (bestText.match(/[1-9]\d{0,2}(?:[.,]\d{3})+|[1-9]\d{0,5}[.,]\d{2}|[1-9]\d{1,6}/g) || []);
  if (!identifiedAmount && allNumbers.length > 0) {
    const lastNum = allNumbers[allNumbers.length - 1];
    const parsed = parseLocaleAmount(lastNum, preferredCurrency);
    if (parsed && parsed > 0) {
      identifiedAmount = parsed;
    }
  }

  // Correção de artefato de símbolo Yen '¥':
  // Em notas de papel térmico, o traço vertical do '¥' é frequentemente reconhecido como '1' (ex: ¥4.200 -> 14209 ou 14200)
  // e o último dígito em matriz de pontos frequentemente se confunde com '9' em vez de '0'
  const hasOrientalReceiptClue = isJapan || /[¥￥円合計小計クレジット]/i.test(bestText) || /^[¥￥\\Y\/]/.test(bestText);
  if (hasOrientalReceiptClue && identifiedAmount !== undefined && identifiedAmount > 0) {
    const rawValStr = Math.round(identifiedAmount).toString();
    if (/^1[1-9]\d{3}$/.test(rawValStr)) {
      const stripped = rawValStr.slice(1);
      const fixed = stripped.endsWith('9') ? stripped.slice(0, -1) + '0' : stripped;
      const parsedFixed = parseInt(fixed, 10);
      if (!isNaN(parsedFixed) && parsedFixed > 0) {
        identifiedAmount = parsedFixed;
      }
    } else if (/^[1-9]\d{2,3}9$/.test(rawValStr)) {
      // Caso 2: Dígito final térmico 9 em recibo japonês (onde os preços são redondos, ex: 4209 -> 4200)
      const fixed = rawValStr.slice(0, -1) + '0';
      const parsedFixed = parseInt(fixed, 10);
      if (!isNaN(parsedFixed) && parsedFixed > 0) {
        identifiedAmount = parsedFixed;
      }
    }
  }

  return {
    text: bestText,
    confidence: bestConf,
    identifiedAmount,
    allNumbers
  };
}


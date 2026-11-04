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
let isInitializingWorker = false;

/**
 * Obtém ou inicializa uma instância reutilizável do Worker Tesseract
 */
async function getOcrWorker(): Promise<Worker> {
  if (sharedWorker) return sharedWorker;
  if (isInitializingWorker) {
    // Aguarda inicialização em andamento
    for (let i = 0; i < 20; i++) {
      await new Promise(r => setTimeout(r, 200));
      if (sharedWorker) return sharedWorker;
    }
  }

  isInitializingWorker = true;
  try {
    const worker = await createWorker('por');
    sharedWorker = worker;
    return worker;
  } finally {
    isInitializingWorker = false;
  }
}

/**
 * Aplica rotação e/ou aumento de contraste em um elemento de imagem via Canvas
 */
export async function preprocessImageCanvas(
  source: string,
  options: {
    rotationDegrees?: number;
    enhanceContrast?: boolean;
    grayscale?: boolean;
    scale?: number;
  } = {}
): Promise<string> {
  if (typeof document === 'undefined') {
    // Ambiente sem DOM (ex: Node unit test com mock)
    return source;
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const degrees = options.rotationDegrees || 0;
        const scale = options.scale || 1.0;
        const rads = (degrees * Math.PI) / 180;

        const canvas = document.createElement('canvas');
        const isOrthogonal = degrees === 90 || degrees === 270;
        const targetWidth = Math.round((isOrthogonal ? img.height : img.width) * scale);
        const targetHeight = Math.round((isOrthogonal ? img.width : img.height) * scale);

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

        // Pré-processamento: escala de cinza e contraste para notas térmicas
        if (options.grayscale || options.enhanceContrast) {
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const data = imgData.data;
          const contrast = options.enhanceContrast ? 1.45 : 1.0;
          const factor = (259 * (contrast * 255 + 255)) / (255 * (259 - contrast * 255));

          for (let i = 0; i < data.length; i += 4) {
            // Conversão Luminance Rec. 709
            const gray = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
            let enhanced = factor * (gray - 128) + 128;
            if (enhanced < 0) enhanced = 0;
            if (enhanced > 255) enhanced = 255;

            data[i] = enhanced;
            data[i + 1] = enhanced;
            data[i + 2] = enhanced;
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
 * Avalia se o resultado textual contém os campos fiscais essenciais
 */
function hasKeyFiscalData(fields: PDFProcessResult['parsedFields']): boolean {
  const hasCnpjOrTax = Boolean(fields.cnpj || fields.taxId);
  const hasAmount = Boolean(fields.totalAmount && fields.totalAmount > 0);
  const hasEstablishment = Boolean(fields.establishment && fields.establishment.trim().length >= 3);
  const hasDate = Boolean(fields.date);
  const hasNumber = Boolean(fields.receiptNumber);

  // Considerado satisfatório se tem Valor Total e (CNPJ ou Estabelecimento)
  return hasAmount && (hasCnpjOrTax || hasEstablishment);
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

  // 1. TENTATIVA 1: Orientação Nativa (0 graus)
  attemptsCount++;
  if (options.onProgress) options.onProgress(25, 'Processando imagem original (0°)...');

  let currentImg = imageSource;
  let ocrResult = await runWorker(currentImg);
  let parsedFields = extractFiscalFieldsFromText(ocrResult.text);

  if (hasKeyFiscalData(parsedFields)) {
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

  // 2. TENTATIVA 2: Recuperação Automática de Orientação (Rotação 90° e 270°)
  // Fotografias tiradas por celulares costumam vir giradas em 90 graus
  if (attemptsCount < maxAttempts) {
    const rotationCandidates = [90, 270];

    for (const deg of rotationCandidates) {
      attemptsCount++;
      if (options.onProgress) options.onProgress(50, `Ajustando orientação do documento (${deg}°)...`);

      recordReceiptTechnicalLog({
        level: 'INFO',
        stage: 'OCR_EXTRACTION',
        message: `Orientação padrão incompleta. Executando rotação automática de ${deg}° para leitura de comprovante.`
      });

      const rotatedImg = await preprocessImageCanvas(imageSource, { rotationDegrees: deg });
      const rotResult = await runWorker(rotatedImg);
      const rotParsed = extractFiscalFieldsFromText(rotResult.text);

      if (hasKeyFiscalData(rotParsed)) {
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

      // Se extraiu mais texto ou valor total nessa rotação, guardamos como melhor candidata
      if ((rotParsed.totalAmount || 0) > 0 || rotResult.text.length > ocrResult.text.length) {
        ocrResult = rotResult;
        parsedFields = rotParsed;
        currentImg = rotatedImg;
      }
    }
  }

  // 3. TENTATIVA 3: Pré-processamento com Aumento de Contraste e Escala de Cinza
  // Indicado para papéis térmicos desgastados ou fotos com pouca iluminação
  if (attemptsCount < maxAttempts) {
    attemptsCount++;
    if (options.onProgress) options.onProgress(75, 'Aplicando filtros de nitidez e contraste térmico...');

    recordReceiptTechnicalLog({
      level: 'INFO',
      stage: 'OCR_EXTRACTION',
      message: 'Aplicando realce de contraste adaptativo e escala de cinza para leitura térmica.'
    });

    const enhancedImg = await preprocessImageCanvas(currentImg, {
      enhanceContrast: true,
      grayscale: true
    });
    const enhResult = await runWorker(enhancedImg);
    const enhParsed = extractFiscalFieldsFromText(enhResult.text);

    if (hasKeyFiscalData(enhParsed) || enhResult.text.length > ocrResult.text.length) {
      return {
        text: enhResult.text,
        confidence: enhResult.confidence,
        rotationApplied: 0,
        stageReached: 'CONTRAST_ENHANCED',
        attemptsCount,
        parsedFields: enhParsed
      };
    }
  }

  // Retorna o melhor resultado apurado nas tentativas
  return {
    text: ocrResult.text,
    confidence: ocrResult.confidence,
    rotationApplied: 0,
    stageReached: 'DIRECT_OCR',
    attemptsCount,
    parsedFields
  };
}


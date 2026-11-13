// src/components/despesasViagem/services/cropOcrService.ts
import { recognizeReceiptWithOcr } from './ocrEngine';
import { extractFiscalFieldsFromText } from './pdfService';
import { extractAllMonetaryCandidates } from './monetaryExtractor';
import { CurrencyService } from './currencyService';

export interface CropNormalizedRect {
  /** Posição X inicial normalizada de 0 a 1 em relação à largura total da imagem */
  x: number;
  /** Posição Y inicial normalizada de 0 a 1 em relação à altura total da imagem */
  y: number;
  /** Largura normalizada de 0 a 1 */
  width: number;
  /** Altura normalizada de 0 a 1 */
  height: number;
}

export interface CropOcrResult {
  text: string;
  identifiedAmount?: number;
  formattedAmount?: string;
  detectedCurrency: string;
  confidence: number;
  croppedImageDataUrl: string;
  candidatesCount: number;
}

/**
 * Recorta com precisão milimétrica a região retangular da imagem original em alta resolução,
 * aplicando upscaling e aprimoramento de nitidez/contraste em Canvas independente.
 */
export async function cropImageRegion(
  sourceImageUri: string,
  normalizedRect: CropNormalizedRect,
  options: {
    enhanceContrast?: boolean;
    minDimension?: number;
  } = {}
): Promise<string> {
  if (typeof document === 'undefined') {
    return sourceImageUri;
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const origWidth = img.naturalWidth || img.width;
        const origHeight = img.naturalHeight || img.height;

        // Garante limites seguros dentro de 0..1
        const normX = Math.max(0, Math.min(1, normalizedRect.x));
        const normY = Math.max(0, Math.min(1, normalizedRect.y));
        const normW = Math.max(0.01, Math.min(1 - normX, normalizedRect.width));
        const normH = Math.max(0.01, Math.min(1 - normY, normalizedRect.height));

        const srcX = Math.round(normX * origWidth);
        const srcY = Math.round(normY * origHeight);
        const srcW = Math.max(1, Math.round(normW * origWidth));
        const srcH = Math.max(1, Math.round(normH * origHeight));

        // Se a região for pequena (ex: linha de valor com menos de 250px de altura), aplica upscaling para máxima legibilidade no OCR
        const minTargetDim = options.minDimension || 400;
        let scale = 1.0;
        if (srcH < minTargetDim || srcW < minTargetDim) {
          scale = Math.min(3.5, minTargetDim / Math.min(srcW, srcH));
        }

        const targetW = Math.round(srcW * scale);
        const targetH = Math.round(srcH * scale);

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(sourceImageUri);
          return;
        }

        // Fundo branco limpo para evitar artefatos de transparência
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);

        // Renderiza o recorte ampliado
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, targetW, targetH);

        // Aplica contraste adaptativo para documentos claros ou com dobra
        if (options.enhanceContrast !== false) {
          const imgData = ctx.getImageData(0, 0, targetW, targetH);
          const data = imgData.data;

          let minVal = 255;
          let maxVal = 0;
          for (let i = 0; i < data.length; i += 4) {
            const gray = Math.round(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
            if (gray < minVal) minVal = gray;
            if (gray > maxVal) maxVal = gray;
          }

          const span = Math.max(1, maxVal - minVal);
          for (let i = 0; i < data.length; i += 4) {
            const gray = Math.round(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
            const normalized = ((gray - minVal) * 255) / span;
            const factor = 1.35;
            let enhanced = factor * (normalized - 128) + 128;
            if (enhanced < 0) enhanced = 0;
            if (enhanced > 255) enhanced = 255;

            data[i] = enhanced;
            data[i + 1] = enhanced;
            data[i + 2] = enhanced;
          }
          ctx.putImageData(imgData, 0, 0);
        }

        resolve(canvas.toDataURL('image/jpeg', 0.95));
      } catch (err) {
        console.warn('[CropOcrService] Falha ao recortar região da imagem:', err);
        resolve(sourceImageUri);
      }
    };

    img.onerror = () => reject(new Error('Não foi possível carregar a imagem original para recorte.'));
    img.src = sourceImageUri;
  });
}

/**
 * Executa o OCR assistido focado exclusivamente na região retangular selecionada pelo usuário
 */
export async function processCropRegionOcr(
  sourceImageUri: string,
  normalizedRect: CropNormalizedRect,
  contextOptions: {
    hintCurrency?: string;
    hintCountry?: string;
    targetField?: 'totalAmount' | 'date' | 'establishment' | 'receiptNumber';
  } = {}
): Promise<CropOcrResult> {
  const croppedDataUrl = await cropImageRegion(sourceImageUri, normalizedRect, {
    enhanceContrast: true,
    minDimension: 450
  });

  const preferredCurrency = contextOptions.hintCurrency || (contextOptions.hintCountry === 'Japão' ? 'JPY' : 'BRL');

  const ocrResult = await recognizeReceiptWithOcr(croppedDataUrl, {
    fileName: 'crop_selection.jpg',
    maxAttempts: 2,
    hintCurrency: preferredCurrency,
    hintCountry: contextOptions.hintCountry
  });

  const rawText = ocrResult.text.trim();
  const parsedFields = extractFiscalFieldsFromText(rawText);
  const candidatesResult = extractAllMonetaryCandidates(rawText, preferredCurrency);

  let identifiedAmount: number | undefined = undefined;

  // 1. Prioridade para total direto extraído pela análise estruturada
  if (parsedFields.totalAmount && parsedFields.totalAmount > 0) {
    identifiedAmount = parsedFields.totalAmount;
  } else if (candidatesResult.selectedTotal && candidatesResult.selectedTotal > 0) {
    identifiedAmount = candidatesResult.selectedTotal;
  } else if (candidatesResult.candidates.length > 0) {
    // Se a seleção foi pequena e contém apenas o número (ex: "1.587,90" ou "¥4,200" sem rótulo)
    identifiedAmount = candidatesResult.candidates[0].amount;
  } else {
    // Fallback de extração direta de qualquer sequência numérica formatada presente no recorte
    const cleanNumbers = rawText.match(/[1-9]\d{0,2}(?:[.,]\d{3})+(?:[.,]\d{2})?|[1-9]\d{0,5}[.,]\d{2}|[1-9]\d{1,6}/g);
    if (cleanNumbers && cleanNumbers.length > 0) {
      const lastNum = cleanNumbers[cleanNumbers.length - 1];
      const parsed = preferredCurrency === 'JPY'
        ? parseInt(lastNum.replace(/[.,]/g, ''), 10)
        : parseFloat(lastNum.replace(/\./g, '').replace(',', '.'));
      if (!isNaN(parsed) && parsed > 0) {
        identifiedAmount = parsed;
      }
    }
  }

  const finalCurrency = parsedFields.currency || candidatesResult.detectedCurrency || preferredCurrency;
  let formattedAmount = '';
  if (identifiedAmount !== undefined) {
    const symbol = CurrencyService.getCurrencyMeta(finalCurrency).symbol;
    formattedAmount = finalCurrency === 'JPY'
      ? `${symbol} ${Math.round(identifiedAmount).toLocaleString('pt-BR')}`
      : `${symbol} ${identifiedAmount.toFixed(2).replace('.', ',')}`;
  }

  return {
    text: rawText,
    identifiedAmount,
    formattedAmount,
    detectedCurrency: finalCurrency,
    confidence: Math.max(0.60, ocrResult.confidence || 0.85),
    croppedImageDataUrl: croppedDataUrl,
    candidatesCount: candidatesResult.candidates.length
  };
}


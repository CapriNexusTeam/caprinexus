// src/components/despesasViagem/services/cropOcrService.ts
import { recognizeFocusedCropWithOcr } from './ocrEngine';
import { extractFiscalFieldsFromText, parseLocaleAmount } from './pdfService';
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
  suggestedAlternatives?: number[];
}

/**
 * Recorta com precisão milimétrica a região retangular da imagem original em alta resolução,
 * aplicando upscaling (altura mínima otimizada de 220px para dígtos nítidos), contraste adaptativo
 * e borda branca de respiro (padding de 32px) essencial para o motor Tesseract.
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
        const normX = Math.max(0, Math.min(0.99, normalizedRect.x));
        const normY = Math.max(0, Math.min(0.99, normalizedRect.y));
        const normW = Math.max(0.01, Math.min(1.0 - normX, normalizedRect.width));
        const normH = Math.max(0.01, Math.min(1.0 - normY, normalizedRect.height));

        const srcX = Math.round(normX * origWidth);
        const srcY = Math.round(normY * origHeight);
        const srcW = Math.max(1, Math.round(normW * origWidth));
        const srcH = Math.max(1, Math.round(normH * origHeight));

        // Dimensionamento ideal para Tesseract: a altura do texto recortado deve ter entre 180px e 300px
        let scale = 1.0;
        if (srcH < 180) {
          scale = Math.max(1.0, Math.min(8.0, 220 / Math.max(12, srcH)));
        } else if (srcH > 1000) {
          scale = 1000 / srcH;
        }

        const targetW = Math.round(srcW * scale);
        const targetH = Math.round(srcH * scale);

        const innerCanvas = document.createElement('canvas');
        innerCanvas.width = targetW;
        innerCanvas.height = targetH;

        const innerCtx = innerCanvas.getContext('2d', { willReadFrequently: true });
        if (!innerCtx) {
          resolve(sourceImageUri);
          return;
        }

        // Fundo branco limpo para evitar artefatos de transparência
        innerCtx.fillStyle = '#FFFFFF';
        innerCtx.fillRect(0, 0, targetW, targetH);

        // Renderiza o recorte ampliado com suavização de alta fidelidade
        innerCtx.imageSmoothingEnabled = true;
        innerCtx.imageSmoothingQuality = 'high';
        innerCtx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, targetW, targetH);

        // Aplica contraste adaptativo para documentos claros ou com dobra térmica
        if (options.enhanceContrast !== false) {
          const imgData = innerCtx.getImageData(0, 0, targetW, targetH);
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
          innerCtx.putImageData(imgData, 0, 0);
        }

        // Borda de respiro branca (Padding de 32px) para que caracteres que tocam a borda do recorte
        // não sejam descartados ou fundidos com artefatos de contorno pelo Tesseract
        const padding = 32;
        const paddedCanvas = document.createElement('canvas');
        paddedCanvas.width = targetW + padding * 2;
        paddedCanvas.height = targetH + padding * 2;
        const paddedCtx = paddedCanvas.getContext('2d');
        if (!paddedCtx) {
          resolve(innerCanvas.toDataURL('image/png'));
          return;
        }

        paddedCtx.fillStyle = '#FFFFFF';
        paddedCtx.fillRect(0, 0, paddedCanvas.width, paddedCanvas.height);
        paddedCtx.drawImage(innerCanvas, padding, padding);

        resolve(paddedCanvas.toDataURL('image/png'));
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

  const focusedResult = await recognizeFocusedCropWithOcr(croppedDataUrl, {
    hintCurrency: preferredCurrency,
    hintCountry: contextOptions.hintCountry
  });

  const rawText = focusedResult.text.trim();
  let identifiedAmount: number | undefined = focusedResult.identifiedAmount;

  const parsedFields = extractFiscalFieldsFromText(rawText);
  const candidatesResult = extractAllMonetaryCandidates(rawText, preferredCurrency);

  // Determinação rigorosa da Moeda:
  // Se o contexto informou hintCurrency (ex: JPY, USD, EUR) ou hintCountry ('Japão'),
  // preservamos essa moeda, a menos que o recorte contenha explicitamente o símbolo de outra moeda (ex: R$, $, €).
  const hasExplicitBrl = /R\$|\bBRL\b|CNPJ|SEFAZ|DANFE/i.test(rawText);
  const hasExplicitJpy = /[¥￥円]|\bJPY\b|合計|内税|小計|クレジット|領収/i.test(rawText) || /^[¥￥\\Y\/]\s*\d/.test(rawText);
  const hasExplicitUsd = /\bUS\$|\bUSD\b|\$\s*\d/i.test(rawText) && !hasExplicitBrl;
  const hasExplicitEur = /€|\bEUR\b/i.test(rawText);

  let finalCurrency = preferredCurrency;
  if (hasExplicitJpy || preferredCurrency === 'JPY' || contextOptions.hintCountry === 'Japão') {
    finalCurrency = 'JPY';
  } else if (hasExplicitBrl) {
    finalCurrency = 'BRL';
  } else if (hasExplicitUsd) {
    finalCurrency = 'USD';
  } else if (hasExplicitEur) {
    finalCurrency = 'EUR';
  } else if (candidatesResult.detectedCurrency && candidatesResult.detectedCurrency !== 'BRL') {
    finalCurrency = candidatesResult.detectedCurrency;
  }

  // 1. Se o motor focado identificou diretamente o valor com whitelist
  if (!identifiedAmount) {
    if (parsedFields.totalAmount && parsedFields.totalAmount > 0) {
      identifiedAmount = parsedFields.totalAmount;
    } else if (candidatesResult.selectedTotal && candidatesResult.selectedTotal > 0) {
      identifiedAmount = candidatesResult.selectedTotal;
    } else if (candidatesResult.candidates.length > 0) {
      identifiedAmount = candidatesResult.candidates[0].amount;
    } else if (focusedResult.allNumbers.length > 0) {
      const lastNum = focusedResult.allNumbers[focusedResult.allNumbers.length - 1];
      const parsed = parseLocaleAmount(lastNum, finalCurrency);
      if (parsed && parsed > 0) {
        identifiedAmount = parsed;
      }
    }
  }

  // 2. Alternativas sugeridas e correção avançada para artefatos de símbolo Yen '¥':
  // Em notas fiscais japonesas, a haste vertical do '¥' é frequentemente lida como '1' (ex: ¥4.200 -> 14.209 ou 14.200)
  // e o último dígito em matriz térmica pode ter uma falha que parece '9' em vez de '0'.
  const suggestedAlternatives: number[] = [];
  const isJp = finalCurrency === 'JPY' || preferredCurrency === 'JPY' || contextOptions.hintCountry === 'Japão' || hasExplicitJpy;

  if (identifiedAmount !== undefined && identifiedAmount > 0) {
    const rawValStr = Math.round(identifiedAmount).toString();

    // Se possui 5 dígitos começando com 1 (ex: 14209 ou 14200 ou 12100) -> provém de '¥' colado ao valor de 4 dígitos
    if (/^1[1-9]\d{3}$/.test(rawValStr)) {
      const stripped = rawValStr.slice(1);
      const fixedZero = stripped.endsWith('9') ? stripped.slice(0, -1) + '0' : stripped;
      const numStripped = parseInt(stripped, 10);
      const numFixedZero = parseInt(fixedZero, 10);

      if (numFixedZero > 0) suggestedAlternatives.push(numFixedZero);
      if (numStripped > 0 && numStripped !== numFixedZero) suggestedAlternatives.push(numStripped);
      suggestedAlternatives.push(identifiedAmount);

      if (isJp) {
        // Em contexto japonês, define como valor principal a interpretação corrigida
        identifiedAmount = numFixedZero || numStripped || identifiedAmount;
      }
    } else if (/^[1-9]\d{2,3}9$/.test(rawValStr) && isJp) {
      // Caso 2: Termina com 9 em recibo japonês (onde os preços são redondos ex: 4209 -> 4200)
      const fixed = rawValStr.slice(0, -1) + '0';
      const numFixed = parseInt(fixed, 10);
      if (numFixed > 0) {
        suggestedAlternatives.push(numFixed);
        suggestedAlternatives.push(identifiedAmount);
        identifiedAmount = numFixed;
      }
    } else {
      suggestedAlternatives.push(identifiedAmount);
    }
  } else if (identifiedAmount !== undefined && identifiedAmount > 0) {
    suggestedAlternatives.push(identifiedAmount);
  }

  // Adiciona outros candidatos encontrados se houver
  for (const c of candidatesResult.candidates) {
    if (!suggestedAlternatives.includes(c.amount)) {
      suggestedAlternatives.push(c.amount);
    }
  }

  let formattedAmount = '';
  if (identifiedAmount !== undefined && identifiedAmount > 0) {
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
    confidence: Math.max(0.70, focusedResult.confidence || 0.88),
    croppedImageDataUrl: croppedDataUrl,
    candidatesCount: candidatesResult.candidates.length || (identifiedAmount ? 1 : 0),
    suggestedAlternatives
  };
}


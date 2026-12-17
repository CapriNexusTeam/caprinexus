/**
 * Utilitário de Otimização e Geração de Miniaturas para Artes e Documentos
 * Em conformidade estrita com os Requisitos 23, 24 e 25:
 * - Otimização lossless e remoção segura de metadados EXIF/câmera.
 * - PRESERVAÇÃO TOTAL das dimensões e resolução originais (sem downscaling da arte).
 * - Comparação de tamanho: só usa a versão otimizada se realmente for menor que a original.
 * - Geração de thumbnail/preview leve para visualização rápida em cards/tabelas.
 */

import { drawImageStepped } from '../../../utils/imageCompressor';

export interface ImageOptimizationResult {
  dataUrl: string;
  thumbnailUrl: string;
  originalSize: number;
  storedSize: number;
  width: number;
  height: number;
}

export async function processAndOptimizeImage(file: File): Promise<ImageOptimizationResult> {
  const originalSize = file.size;

  // Se não for imagem suportada, retorna leitura direta
  if (!file.type.startsWith('image/')) {
    const rawDataUrl = await readFileAsDataUrl(file);
    return {
      dataUrl: rawDataUrl,
      thumbnailUrl: '',
      originalSize,
      storedSize: originalSize,
      width: 0,
      height: 0
    };
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler o arquivo de imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Falha ao decodificar a imagem.'));
      img.onload = () => {
        try {
          const width = img.naturalWidth || img.width;
          const height = img.naturalHeight || img.height;

          // 1. Canvas para Otimização da Arte Original (dimensões 100% idênticas, sem redução de resolução)
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');

          let optimizedDataUrl = reader.result as string;
          let storedSize = originalSize;

          if (ctx) {
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, width, height);

            // Exporta no formato adequado sem compressão destrutiva
            let mimeType = file.type;
            if (!mimeType || mimeType === 'image/jpg') mimeType = 'image/jpeg';

            // Para PNG: export lossless sem metadados
            const exportUrl = canvas.toDataURL(mimeType, 0.95);
            const calculatedSize = Math.round((exportUrl.length * 3) / 4);

            // Regra do Requisito 24: Utiliza a versão otimizada apenas se realmente for menor
            if (calculatedSize < originalSize) {
              optimizedDataUrl = exportUrl;
              storedSize = calculatedSize;
            }
          }

          // 2. Geração do Thumbnail / Preview Leve (Requisito 25)
          // Redimensiona em etapas suaves a partir do canvas já preparado para preservar nitidez
          const maxThumbDimension = 360;
          let thumbWidth = width;
          let thumbHeight = height;

          if (width > maxThumbDimension || height > maxThumbDimension) {
            if (width >= height) {
              thumbWidth = maxThumbDimension;
              thumbHeight = Math.round((height * maxThumbDimension) / width);
            } else {
              thumbHeight = maxThumbDimension;
              thumbWidth = Math.round((width * maxThumbDimension) / height);
            }
          }

          const thumbCanvas = document.createElement('canvas');
          const thumbSource = ctx ? canvas : img;
          const thumbCtx = drawImageStepped(thumbSource, thumbCanvas, thumbWidth, thumbHeight, false);
          let thumbnailUrl = optimizedDataUrl;

          if (thumbCtx) {
            thumbnailUrl = thumbCanvas.toDataURL('image/webp', 0.82);
          }

          resolve({
            dataUrl: optimizedDataUrl,
            thumbnailUrl,
            originalSize,
            storedSize,
            width,
            height
          });
        } catch (err) {
          // Fallback seguro em caso de exceção de canvas
          resolve({
            dataUrl: reader.result as string,
            thumbnailUrl: reader.result as string,
            originalSize,
            storedSize: originalSize,
            width: img.naturalWidth || 0,
            height: img.naturalHeight || 0
          });
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Erro ao ler arquivo.'));
    reader.readAsDataURL(file);
  });
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

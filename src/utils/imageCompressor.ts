// src/utils/imageCompressor.ts
// Compressor sequencial de imagens no navegador (evita sobrecarga de RAM no celular e payloads > 4,5 MB)

export interface ImageCompressOptions {
  maxDimension?: number;
  quality?: number;
}

/**
 * Redimensiona uma imagem/canvas em etapas suaves (reduzindo pela metade quando > 2x o alvo)
 * para preservar nitidez em textos, placas e etiquetas sem serrilhamento.
 */
export function drawImageStepped(
  source: HTMLImageElement | HTMLCanvasElement,
  targetCanvas: HTMLCanvasElement,
  targetWidth: number,
  targetHeight: number,
  fillWhiteBackground = false
): CanvasRenderingContext2D | null {
  const safeTargetW = Math.max(1, Math.round(targetWidth));
  const safeTargetH = Math.max(1, Math.round(targetHeight));
  targetCanvas.width = safeTargetW;
  targetCanvas.height = safeTargetH;

  const targetCtx = targetCanvas.getContext('2d');
  if (!targetCtx) return null;

  const srcW = source instanceof HTMLImageElement ? (source.naturalWidth || source.width) : source.width;
  const srcH = source instanceof HTMLImageElement ? (source.naturalHeight || source.height) : source.height;

  targetCtx.imageSmoothingEnabled = true;
  targetCtx.imageSmoothingQuality = 'high';
  if (fillWhiteBackground) {
    targetCtx.fillStyle = '#ffffff';
    targetCtx.fillRect(0, 0, safeTargetW, safeTargetH);
  }

  if (srcW <= safeTargetW * 2 && srcH <= safeTargetH * 2) {
    targetCtx.drawImage(source, 0, 0, safeTargetW, safeTargetH);
    return targetCtx;
  }

  let curSource: HTMLImageElement | HTMLCanvasElement = source;
  let curW = srcW;
  let curH = srcH;
  const tempCanvases: HTMLCanvasElement[] = [];

  try {
    while (curW * 0.5 > safeTargetW && curH * 0.5 > safeTargetH) {
      const nextW = Math.max(safeTargetW, Math.round(curW * 0.5));
      const nextH = Math.max(safeTargetH, Math.round(curH * 0.5));
      const stepCanvas = document.createElement('canvas');
      stepCanvas.width = nextW;
      stepCanvas.height = nextH;
      const stepCtx = stepCanvas.getContext('2d');
      if (!stepCtx) break;
      stepCtx.imageSmoothingEnabled = true;
      stepCtx.imageSmoothingQuality = 'high';
      stepCtx.drawImage(curSource, 0, 0, nextW, nextH);
      tempCanvases.push(stepCanvas);
      curSource = stepCanvas;
      curW = nextW;
      curH = nextH;
    }

    targetCtx.drawImage(curSource, 0, 0, safeTargetW, safeTargetH);
  } finally {
    for (const c of tempCanvases) {
      c.width = 0;
      c.height = 0;
    }
  }

  return targetCtx;
}

export async function compressImageFile(
  file: File,
  options: ImageCompressOptions = {}
): Promise<string> {
  const maxDimension = options.maxDimension ?? 1280;
  const quality = options.quality ?? 0.78;

  return new Promise((resolve) => {
    let objectUrl = '';
    try {
      objectUrl = URL.createObjectURL(file);
      const img = new Image();

      img.onload = () => {
        const canvas = document.createElement('canvas');
        try {
          URL.revokeObjectURL(objectUrl);
          objectUrl = '';

          let width = img.width;
          let height = img.height;
          if (width > height && width > maxDimension) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else if (height > maxDimension) {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }

          const hasAlphaSource = file.type === 'image/png' || file.type === 'image/webp';
          const ctx = drawImageStepped(img, canvas, width, height, hasAlphaSource);
          if (ctx) {
            const dataUrl = canvas.toDataURL('image/jpeg', quality);
            resolve(dataUrl);
          } else {
            resolve('');
          }
        } catch {
          resolve('');
        } finally {
          // Libera memória do canvas imediatamente após cada foto
          canvas.width = 0;
          canvas.height = 0;
        }
      };

      img.onerror = () => {
        if (objectUrl) {
          URL.revokeObjectURL(objectUrl);
          objectUrl = '';
        }
        const reader = new FileReader();
        reader.onload = (ev) => resolve((ev.target?.result as string) || '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      };

      img.src = objectUrl;
    } catch {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
      const reader = new FileReader();
      reader.onload = (ev) => resolve((ev.target?.result as string) || '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    }
  });
}

export async function compressImagesSequentially(
  files: FileList | File[],
  options: ImageCompressOptions & { onProgress?: (done: number, total: number) => void } = {}
): Promise<Array<{ file: File; dataUrl: string }>> {
  const list = Array.from(files || []);
  const results: Array<{ file: File; dataUrl: string }> = [];

  for (let i = 0; i < list.length; i++) {
    const file = list[i];
    const dataUrl = await compressImageFile(file, options);
    if (dataUrl) {
      results.push({ file, dataUrl });
    }
    options.onProgress?.(i + 1, list.length);
  }

  return results;
}

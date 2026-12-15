// src/utils/imageCompressor.ts
// Compressor sequencial de imagens no navegador (evita sobrecarga de RAM no celular e payloads > 4,5 MB)

export interface ImageCompressOptions {
  maxDimension?: number;
  quality?: number;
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

          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            if (file.type === 'image/png' || file.type === 'image/webp') {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
            }
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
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

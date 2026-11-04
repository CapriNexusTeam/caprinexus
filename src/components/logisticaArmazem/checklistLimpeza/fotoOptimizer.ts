/**
 * Utilitário de Otimização e Compressão de Fotografias Mobile
 * Desenvolvido especificamente para captura direta de câmera em celulares Android e iOS.
 * Reduz imagens de alta resolução (4MB - 15MB) para um payload ultraleve (~60KB - 95KB),
 * evitando estouro de cota do localStorage/IndexedDB e garantindo exibição instantânea.
 */

export async function otimizarFotoMobile(
  file: File,
  maxDim: number = 1200,
  qualidade: number = 0.75
): Promise<string> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      // Fallback para ambiente Node (testes automatizados)
      const reader = new FileReader();
      reader.onload = (e) => resolve((e.target?.result as string) || '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
      return;
    }

    // Tenta usar createObjectURL + Canvas para máxima eficiência de memória
    try {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();

      img.onload = () => {
        try {
          URL.revokeObjectURL(objectUrl);
          let width = img.width;
          let height = img.height;

          // Se a imagem for maior que a dimensão máxima (1200px), redimensiona proporcionalmente
          if (width > height && width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else if (height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');

          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const optimized = canvas.toDataURL('image/jpeg', qualidade);
            resolve(optimized);
          } else {
            fallbackFileReader(file, resolve);
          }
        } catch (_) {
          fallbackFileReader(file, resolve);
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        fallbackFileReader(file, resolve);
      };

      img.src = objectUrl;
    } catch (_) {
      fallbackFileReader(file, resolve);
    }
  });
}

function fallbackFileReader(file: File, resolve: (val: string) => void) {
  try {
    const reader = new FileReader();
    reader.onload = (e) => resolve((e.target?.result as string) || '');
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  } catch (_) {
    resolve('');
  }
}


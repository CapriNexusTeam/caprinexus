// src/components/despesasViagem/services/receiptVaultService.ts
/**
 * Serviço de Cofre de Documentos e Comprovantes Fiscais (IndexedDB)
 * 
 * Permite persistir fotos e PDFs de comprovantes em alta resolução sem estourar
 * o limite rígido de 5MB do localStorage, garantindo que os anexos continuem
 * disponíveis após recarregar a página e durante a auditoria financeira.
 */

const DB_NAME = 'caprinexus_receipts_db';
const DB_VERSION = 1;
const STORE_NAME = 'receipt_images';

let dbInstance: IDBDatabase | null = null;
let isOpeningDb = false;

function openReceiptDb(): Promise<IDBDatabase> {
  if (dbInstance) return Promise.resolve(dbInstance);

  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('IndexedDB não suportado no ambiente'));
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = (event) => {
      dbInstance = (event.target as IDBOpenDBRequest).result;
      resolve(dbInstance);
    };

    request.onerror = (event) => {
      reject((event.target as IDBOpenDBRequest).error);
    };
  });
}

/**
 * Salva a imagem ou PDF do comprovante no IndexedDB associada ao ID da despesa
 */
export async function saveReceiptImageToVault(expenseId: string, imageBase64: string): Promise<boolean> {
  if (!expenseId || !imageBase64) return false;

  try {
    const db = await openReceiptDb();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(imageBase64, expenseId);

      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    });
  } catch (err) {
    console.warn('[ReceiptVault] Falha ao salvar no IndexedDB, mantendo fallback:', err);
    return false;
  }
}

/**
 * Recupera o comprovante original completo em alta resolução do IndexedDB
 */
export async function getReceiptImageFromVault(expenseId: string): Promise<string | null> {
  if (!expenseId) return null;

  try {
    const db = await openReceiptDb();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(expenseId);

      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch (err) {
    return null;
  }
}

/**
 * Remove o comprovante do cofre quando a despesa for excluída
 */
export async function deleteReceiptImageFromVault(expenseId: string): Promise<boolean> {
  if (!expenseId) return false;

  try {
    const db = await openReceiptDb();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(expenseId);

      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

/**
 * Gera uma miniatura ultra-leve (15-20 KB) para armazenar no estado e no localStorage
 * garantindo renderização instantânea a 0ms sem consumir cota de armazenamento.
 */
export async function createLightweightThumbnail(
  base64OrDataUrl: string,
  maxDimension = 260,
  quality = 0.65
): Promise<string> {
  if (!base64OrDataUrl || typeof window === 'undefined' || !base64OrDataUrl.startsWith('data:image')) {
    return base64OrDataUrl;
  }

  // Se já for muito pequena (ex: SVG ou miniatura prévia < 25KB), retorna diretamente
  if (base64OrDataUrl.length < 25000) return base64OrDataUrl;

  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.onload = () => {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (width > height) {
          if (width > maxDimension) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          }
        } else {
          if (height > maxDimension) {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(base64OrDataUrl);
          return;
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const thumbUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(thumbUrl);
      };

      img.onerror = () => resolve(base64OrDataUrl);
      img.src = base64OrDataUrl;
    } catch {
      resolve(base64OrDataUrl);
    }
  });
}

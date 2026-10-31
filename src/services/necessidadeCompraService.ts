import { db } from './firebaseConfig';
import { 
  NecessidadeCompraImportRecord, 
  NecessidadeCompraChunkRecord, 
  NecessidadeCompraDatasetType 
} from '../components/classificacao/necessidadeCompra/types';

const COLS = {
  IMPORTS: 'necessidade_compra_importacoes',
  DATA: 'necessidade_compra_dados'
};

const STORAGE_KEYS = {
  IMPORTS: 'talos_necessidade_compra_imports_v1',
  DATA_PREFIX: 'talos_necessidade_compra_data_'
};

const CHUNK_SIZE = 200; // Máximo de 200 linhas por documento para performance e nunca estourar 1MB

// Cache em memória na sessão
let memoryImportsCache: NecessidadeCompraImportRecord[] | null = null;
const memoryRowsCache = new Map<string, Record<string, any>[]>();

function loadLocalImports(): NecessidadeCompraImportRecord[] {
  if (memoryImportsCache) return memoryImportsCache;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.IMPORTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memoryImportsCache = parsed;
        return parsed;
      }
    }
  } catch (_) {}
  return [];
}

function saveLocalImports(imports: NecessidadeCompraImportRecord[]) {
  memoryImportsCache = imports;
  try {
    localStorage.setItem(STORAGE_KEYS.IMPORTS, JSON.stringify(imports));
  } catch (_) {}
}

function loadLocalRows(importId: string): Record<string, any>[] | null {
  if (memoryRowsCache.has(importId)) {
    return memoryRowsCache.get(importId)!;
  }
  try {
    const raw = localStorage.getItem(`${STORAGE_KEYS.DATA_PREFIX}${importId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memoryRowsCache.set(importId, parsed);
        return parsed;
      }
    }
  } catch (_) {}
  return null;
}

function saveLocalRows(importId: string, rows: Record<string, any>[]) {
  memoryRowsCache.set(importId, rows);
  try {
    localStorage.setItem(`${STORAGE_KEYS.DATA_PREFIX}${importId}`, JSON.stringify(rows));
  } catch (e) {
    // Se o localStorage encher com dados grandes, mantém apenas na memória
    console.warn('[necessidadeCompraService] Não foi possível persistir no localStorage (quota excedida). Mantido em memória.', e);
  }
}

export const necessidadeCompraService = {
  /**
   * Obtém todas as importações (ordenadas da mais recente para a mais antiga)
   */
  async getImports(): Promise<NecessidadeCompraImportRecord[]> {
    const local = loadLocalImports();
    try {
      const snapshot = await db.collection(COLS.IMPORTS)
        .where('status', 'in', ['active', 'superseded'])
        .get();

      if (!snapshot.empty) {
        const firestoreImports: NecessidadeCompraImportRecord[] = [];
        snapshot.forEach(doc => {
          firestoreImports.push(doc.data() as NecessidadeCompraImportRecord);
        });

        // Ordena por referenceDate desc e importedAt desc
        firestoreImports.sort((a, b) => {
          if (b.referenceDate !== a.referenceDate) {
            return b.referenceDate.localeCompare(a.referenceDate);
          }
          return b.importedAt.localeCompare(a.importedAt);
        });

        saveLocalImports(firestoreImports);
        return firestoreImports;
      }
    } catch (err) {
      console.warn('[necessidadeCompraService] Offline ou erro ao consultar Firestore. Usando cache local:', err);
    }
    return local;
  },

  /**
   * Assina atualizações em tempo real das importações
   */
  subscribeImports(callback: (imports: NecessidadeCompraImportRecord[]) => void): () => void {
    // Emite o cache local imediatamente (0ms)
    const initial = loadLocalImports();
    callback(initial);

    try {
      const unsubscribe = db.collection(COLS.IMPORTS)
        .onSnapshot(snapshot => {
          const items: NecessidadeCompraImportRecord[] = [];
          snapshot.forEach(doc => {
            const data = doc.data() as NecessidadeCompraImportRecord;
            if (data.status !== 'deleted') {
              items.push(data);
            }
          });

          items.sort((a, b) => {
            if (b.referenceDate !== a.referenceDate) {
              return b.referenceDate.localeCompare(a.referenceDate);
            }
            return b.importedAt.localeCompare(a.importedAt);
          });

          saveLocalImports(items);
          callback(items);
        }, err => {
          console.warn('[necessidadeCompraService] Erro no listener do Firestore:', err);
        });

      return unsubscribe;
    } catch (e) {
      console.warn('[necessidadeCompraService] Falha ao configurar onSnapshot:', e);
      return () => {};
    }
  },

  /**
   * Verifica se já existe uma importação ativa para a Data de Referência e Tipo
   */
  async findActiveImport(
    referenceDate: string,
    datasetType: NecessidadeCompraDatasetType
  ): Promise<NecessidadeCompraImportRecord | null> {
    const all = await this.getImports();
    const match = all.find(
      imp => imp.referenceDate === referenceDate && 
             imp.datasetType === datasetType && 
             imp.status === 'active'
    );
    return match || null;
  },

  /**
   * Salva uma nova importação no sistema com particionamento seguro (chunks) e versionamento
   */
  async saveImport(params: {
    referenceDate: string;
    datasetType: NecessidadeCompraDatasetType;
    headers: string[];
    rows: Record<string, any>[];
    importedBy: string;
    observacao?: string;
    replace?: boolean;
  }): Promise<NecessidadeCompraImportRecord> {
    const { referenceDate, datasetType, headers, rows, importedBy, observacao, replace } = params;

    // 1. Verifica duplicidade
    const existing = await this.findActiveImport(referenceDate, datasetType);
    if (existing && !replace) {
      throw new Error(`Já existe uma importação ativa de ${datasetType === 'STOCK_POSITION' ? 'Posição do Estoque' : 'CS Exportação'} para ${referenceDate}.`);
    }

    const now = new Date().toISOString();
    const version = existing ? existing.version + 1 : 1;
    const importId = `imp_${datasetType}_${referenceDate}_v${version}_${Date.now()}`;

    // 2. Particionamento em Chunks
    const chunks: NecessidadeCompraChunkRecord[] = [];
    const totalChunks = Math.ceil(rows.length / CHUNK_SIZE) || 1;

    for (let i = 0; i < totalChunks; i++) {
      const start = i * CHUNK_SIZE;
      const end = start + CHUNK_SIZE;
      const chunkRows = rows.slice(start, end);
      chunks.push({
        id: `${importId}_chunk_${i}`,
        importId,
        referenceDate,
        datasetType,
        chunkIndex: i,
        rows: chunkRows,
        createdAt: now
      });
    }

    // 3. Monta registro mestre
    const newRecord: NecessidadeCompraImportRecord = {
      id: importId,
      referenceDate,
      datasetType,
      importedAt: now,
      importedBy,
      rowCount: rows.length,
      columnCount: headers.length,
      headers,
      version,
      status: 'active',
      sampleRows: rows.slice(0, 10), // primeiras 10 para visualização imediata
      chunkCount: totalChunks,
      observacao: observacao || '',
      createdAt: now,
      updatedAt: now
    };

    // 4. Se for substituição, atualiza a anterior para 'superseded'
    if (existing) {
      try {
        await db.collection(COLS.IMPORTS).doc(existing.id).update({
          status: 'superseded',
          updatedAt: now
        });
      } catch (e) {
        console.warn('[necessidadeCompraService] Aviso ao marcar versão anterior como substituída no Firestore:', e);
      }
    }

    // 5. Salva os chunks no Firestore em lote ou individualmente
    try {
      const batch = db.batch();
      chunks.forEach(chunk => {
        const docRef = db.collection(COLS.DATA).doc(chunk.id);
        batch.set(docRef, chunk);
      });
      // Salva o documento mestre
      const masterRef = db.collection(COLS.IMPORTS).doc(importId);
      batch.set(masterRef, newRecord);
      await batch.commit();
    } catch (err) {
      console.warn('[necessidadeCompraService] Falha ao persistir no Firestore. Gravando em contingência local:', err);
    }

    // 6. Atualiza Cache Local
    saveLocalRows(importId, rows);
    const currentLocal = loadLocalImports();
    const updatedList = currentLocal.map(item => {
      if (existing && item.id === existing.id) {
        return { ...item, status: 'superseded' as const, updatedAt: now };
      }
      return item;
    });
    updatedList.unshift(newRecord);
    saveLocalImports(updatedList);

    return newRecord;
  },

  /**
   * Carrega todas as linhas de registros de uma importação
   */
  async loadDatasetRows(importRecord: NecessidadeCompraImportRecord): Promise<Record<string, any>[]> {
    // 1. Tenta cache local
    const cached = loadLocalRows(importRecord.id);
    if (cached && cached.length > 0) {
      return cached;
    }

    // 2. Se tiver sampleRows e chunkCount for 1 e rowCount for pequeno
    if (importRecord.rowCount <= 10 && importRecord.sampleRows && importRecord.sampleRows.length === importRecord.rowCount) {
      saveLocalRows(importRecord.id, importRecord.sampleRows);
      return importRecord.sampleRows;
    }

    // 3. Busca os chunks no Firestore
    try {
      const snapshot = await db.collection(COLS.DATA)
        .where('importId', '==', importRecord.id)
        .get();

      if (!snapshot.empty) {
        const chunks: NecessidadeCompraChunkRecord[] = [];
        snapshot.forEach(doc => {
          chunks.push(doc.data() as NecessidadeCompraChunkRecord);
        });

        chunks.sort((a, b) => a.chunkIndex - b.chunkIndex);

        const allRows: Record<string, any>[] = [];
        chunks.forEach(c => {
          if (Array.isArray(c.rows)) {
            allRows.push(...c.rows);
          }
        });

        saveLocalRows(importRecord.id, allRows);
        return allRows;
      }
    } catch (err) {
      console.warn('[necessidadeCompraService] Erro ao carregar chunks do Firestore:', err);
    }

    return importRecord.sampleRows || [];
  },

  /**
   * Exclusão com confirmação (soft delete)
   */
  async deleteImport(importId: string): Promise<void> {
    const now = new Date().toISOString();
    try {
      await db.collection(COLS.IMPORTS).doc(importId).update({
        status: 'deleted',
        updatedAt: now
      });
    } catch (err) {
      console.warn('[necessidadeCompraService] Erro ao marcar como deleted no Firestore:', err);
    }

    // Atualiza cache local
    const current = loadLocalImports();
    const filtered = current.filter(imp => imp.id !== importId);
    saveLocalImports(filtered);
    memoryRowsCache.delete(importId);
    try {
      localStorage.removeItem(`${STORAGE_KEYS.DATA_PREFIX}${importId}`);
    } catch (_) {}
  },

  /**
   * Obtém a lista de datas de referência distintas existentes nos registros ativos
   */
  getDistinctReferenceDates(imports: NecessidadeCompraImportRecord[]): string[] {
    const dates = new Set<string>();
    imports.forEach(imp => {
      if (imp.status === 'active' && imp.referenceDate) {
        dates.add(imp.referenceDate);
      }
    });
    // Ordena da mais recente para a mais antiga (ISO strings ordenam naturalmente)
    return Array.from(dates).sort((a, b) => b.localeCompare(a));
  }
};


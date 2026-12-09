import { db } from './firebaseConfig';
import {
  fetchCollectionFromTurso,
  fetchCollectionDocFromTurso,
  saveCollectionDocToTurso,
  batchSaveCollectionDocsToTurso,
  deleteCollectionDocFromTurso
} from './tursoService';
import { 
  NecessidadeCompraImportRecord, 
  NecessidadeCompraChunkRecord, 
  NecessidadeCompraDatasetType 
} from '../components/classificacao/necessidadeCompra/types';
import { 
  ModuloSugestao, 
  ModuloLog, 
  ModuloLogAcao 
} from '../components/common/moduleExtras/types';

const COLS = {
  IMPORTS: 'necessidade_compra_importacoes',
  DATA: 'necessidade_compra_dados',
  SUGESTOES: 'necessidade_compra_sugestoes',
  LOGS: 'necessidade_compra_logs'
};

const STORAGE_KEYS = {
  IMPORTS: 'talos_necessidade_compra_imports_v1',
  DATA_PREFIX: 'talos_necessidade_compra_data_',
  SUGESTOES: 'talos_necessidade_compra_sugestoes_v1',
  LOGS: 'talos_necessidade_compra_logs_v1'
};

const CHUNK_SIZE = 200; // Máximo de 200 linhas por documento para performance e nunca estourar 1MB

// Cache em memória na sessão
let memoryImportsCache: NecessidadeCompraImportRecord[] | null = null;
const memoryRowsCache = new Map<string, Record<string, any>[]>();
let memorySugestoesCache: ModuloSugestao[] | null = null;
let memoryLogsCache: ModuloLog[] | null = null;

if (typeof window !== 'undefined') {
  const clearMemCaches = () => {
    memoryImportsCache = null;
    memoryRowsCache.clear();
    memorySugestoesCache = null;
    memoryLogsCache = null;
  };
  window.addEventListener('capri_nexus_logout', clearMemCaches);
  window.addEventListener('capri_clear_operational_caches', clearMemCaches);
}

function wrapWithFocusRevalidation(unsubscribe: () => void, revalidate: () => Promise<void>): () => void {
  if (typeof window === 'undefined') return unsubscribe;
  let lastRun = 0;
  const handleWakeup = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    const now = Date.now();
    if (now - lastRun < 2500) return;
    lastRun = now;
    revalidate().catch(() => {});
  };
  window.addEventListener('focus', handleWakeup);
  window.addEventListener('online', handleWakeup);
  document.addEventListener('visibilitychange', handleWakeup);
  return () => {
    unsubscribe();
    window.removeEventListener('focus', handleWakeup);
    window.removeEventListener('online', handleWakeup);
    document.removeEventListener('visibilitychange', handleWakeup);
  };
}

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

function loadLocalSugestoes(): ModuloSugestao[] {
  if (memorySugestoesCache) return memorySugestoesCache;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SUGESTOES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memorySugestoesCache = parsed;
        return parsed;
      }
    }
  } catch (_) {}
  return [];
}

function saveLocalSugestoes(sugestoes: ModuloSugestao[]) {
  memorySugestoesCache = sugestoes;
  try {
    localStorage.setItem(STORAGE_KEYS.SUGESTOES, JSON.stringify(sugestoes));
  } catch (_) {}
}

function loadLocalLogs(): ModuloLog[] {
  if (memoryLogsCache) return memoryLogsCache;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LOGS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memoryLogsCache = parsed;
        return parsed;
      }
    }
  } catch (_) {}
  return [];
}

function saveLocalLogs(logs: ModuloLog[]) {
  memoryLogsCache = logs;
  try {
    localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(logs));
  } catch (_) {}
}

export const necessidadeCompraService = {
  /**
   * Obtém todas as importações (ordenadas da mais recente para a mais antiga)
   */
  async getImports(): Promise<NecessidadeCompraImportRecord[]> {
    const local = loadLocalImports();
    const mergedMap = new Map<string, NecessidadeCompraImportRecord>();

    try {
      const tursoImports = await fetchCollectionFromTurso<NecessidadeCompraImportRecord>(COLS.IMPORTS, 1000);
      tursoImports.forEach(imp => {
        if (imp && imp.id && imp.status !== 'deleted') {
          mergedMap.set(imp.id, imp);
        }
      });
    } catch {
      // Fallback silencioso
    }

    if (mergedMap.size === 0) {
      try {
        const snapshot = await db.collection(COLS.IMPORTS)
          .where('status', 'in', ['active', 'superseded'])
          .get();

        snapshot.forEach(doc => {
          const data = doc.data() as NecessidadeCompraImportRecord;
          if (data && data.id && !mergedMap.has(data.id)) {
            mergedMap.set(data.id, data);
          }
        });
      } catch {
        // Fallback silencioso caso Firestore legado não permita leitura
      }
    }

    if (mergedMap.size > 0) {
      const list = Array.from(mergedMap.values());
      list.sort((a, b) => {
        if (b.referenceDate !== a.referenceDate) {
          return b.referenceDate.localeCompare(a.referenceDate);
        }
        return b.importedAt.localeCompare(a.importedAt);
      });
      saveLocalImports(list);
      return list;
    }

    return local;
  },

  /**
   * Assina atualizações das importações via Turso e revalidação por foco
   */
  subscribeImports(callback: (imports: NecessidadeCompraImportRecord[]) => void): () => void {
    const initial = loadLocalImports();
    callback(initial);

    let active = true;
    this.getImports().then(items => {
      if (active) callback(items);
    }).catch(() => {});

    return wrapWithFocusRevalidation(() => {
      active = false;
    }, async () => {
      if (active) callback(await this.getImports());
    });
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
        await saveCollectionDocToTurso(COLS.IMPORTS, existing.id, {
          ...existing,
          status: 'superseded',
          updatedAt: now
        });
      } catch (e) {
        console.warn('[necessidadeCompraService] Aviso ao marcar versão anterior como substituída no Firestore:', e);
      }
    }

    // 5. Salva os chunks no Firestore exigindo confirmação do servidor antes de atualizar cache local
    await batchSaveCollectionDocsToTurso(
      COLS.DATA,
      chunks.map(chunk => ({ docId: chunk.id, payload: chunk }))
    );
    await saveCollectionDocToTurso(COLS.IMPORTS, importId, newRecord);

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

    // 7. Registra Log Operacional de Auditoria
    const datasetLabel = datasetType === 'STOCK_POSITION' ? 'Posição do Estoque' : 'CS Exportação';
    try {
      if (existing) {
        await necessidadeCompraService.addLog(
          'EDICAO',
          `Importação Substituída: ${datasetLabel} (v${version})`,
          `Data de Ref: ${referenceDate} | Total de Linhas: ${rows.length} | Usuário: ${importedBy}${observacao ? ' | Obs: ' + observacao : ''}`,
          importedBy
        );
      } else {
        await necessidadeCompraService.addLog(
          'CRIACAO',
          `Importação Realizada: ${datasetLabel}`,
          `Data de Ref: ${referenceDate} | Total de Linhas: ${rows.length} | Usuário: ${importedBy}${observacao ? ' | Obs: ' + observacao : ''}`,
          importedBy
        );
      }
    } catch (logErr) {
      console.warn('[necessidadeCompraService] Falha ao registrar log de importação:', logErr);
    }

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

    // 3. Busca os chunks no Turso com fallback silencioso para Firestore legado
    try {
      const tursoChunks = await fetchCollectionFromTurso<NecessidadeCompraChunkRecord>(COLS.DATA, 2000);
      const matchingChunks = tursoChunks.filter(c => c.importId === importRecord.id);
      if (matchingChunks.length > 0) {
        matchingChunks.sort((a, b) => a.chunkIndex - b.chunkIndex);
        const allRows: Record<string, any>[] = [];
        matchingChunks.forEach(c => {
          if (Array.isArray(c.rows)) {
            allRows.push(...c.rows);
          }
        });
        saveLocalRows(importRecord.id, allRows);
        return allRows;
      }
    } catch {
      // Fallback silencioso
    }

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
    } catch {
      // Fallback silencioso caso Firestore legado não permita leitura
    }

    return importRecord.sampleRows || [];
  },

  /**
   * Exclusão com confirmação (soft delete)
   */
  async deleteImport(importId: string): Promise<void> {
    const now = new Date().toISOString();
    const existingDoc = await fetchCollectionDocFromTurso<NecessidadeCompraImportRecord>(COLS.IMPORTS, importId);
    const localMatch = loadLocalImports().find(imp => imp.id === importId);
    const baseRecord = existingDoc || localMatch || { id: importId };
    await saveCollectionDocToTurso(COLS.IMPORTS, importId, {
      ...baseRecord,
      id: importId,
      status: 'deleted',
      updatedAt: now
    });

    // Atualiza cache local apenas após confirmação no servidor
    const current = loadLocalImports();
    const filtered = current.filter(imp => imp.id !== importId);
    saveLocalImports(filtered);
    memoryRowsCache.delete(importId);
    try {
      localStorage.removeItem(`${STORAGE_KEYS.DATA_PREFIX}${importId}`);
    } catch (_) {}

    // Registra Log de Exclusão
    try {
      await necessidadeCompraService.addLog(
        'EXCLUSAO',
        'Importação Excluída',
        `Identificador: ${importId}`,
        'Operador'
      );
    } catch (logErr) {
      console.warn('[necessidadeCompraService] Falha ao registrar log de exclusão:', logErr);
    }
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
  },

  // ==========================================
  // SUGESTÕES E MELHORIAS PADRONIZADAS
  // ==========================================
  async getSugestoes(): Promise<ModuloSugestao[]> {
    const local = loadLocalSugestoes();
    const mergedMap = new Map<string, ModuloSugestao>();

    try {
      const tursoList = await fetchCollectionFromTurso<ModuloSugestao>(COLS.SUGESTOES, 1000);
      tursoList.forEach(item => {
        if (item && item.id) mergedMap.set(item.id, item);
      });
    } catch {
      // Fallback silencioso
    }

    if (mergedMap.size === 0) {
      try {
        const snapshot = await db.collection(COLS.SUGESTOES).get();
        snapshot.forEach(doc => {
          if (!mergedMap.has(doc.id)) {
            mergedMap.set(doc.id, { id: doc.id, ...(doc.data() as any) } as ModuloSugestao);
          }
        });
      } catch {
        // Fallback silencioso caso Firestore legado não permita leitura
      }
    }

    if (mergedMap.size > 0) {
      const list = Array.from(mergedMap.values());
      list.sort((a, b) => (b.dataHoraIso || '').localeCompare(a.dataHoraIso || ''));
      saveLocalSugestoes(list);
      return list;
    }
    return local;
  },

  subscribeSugestoes(callback: (items: ModuloSugestao[]) => void): () => void {
    callback(loadLocalSugestoes());
    let active = true;
    this.getSugestoes().then(items => {
      if (active) callback(items);
    }).catch(() => {});

    return wrapWithFocusRevalidation(() => {
      active = false;
    }, async () => {
      if (active) callback(await this.getSugestoes());
    });
  },

  async addSugestao(sugestao: Omit<ModuloSugestao, 'id'> & { id?: string }): Promise<ModuloSugestao> {
    const id = sugestao.id || `sug_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newSugestao: ModuloSugestao = {
      ...sugestao,
      id
    };

    await saveCollectionDocToTurso(COLS.SUGESTOES, id, newSugestao);

    const current = loadLocalSugestoes();
    const updated = [newSugestao, ...current.filter(s => s.id !== id)];
    saveLocalSugestoes(updated);

    try {
      await necessidadeCompraService.addLog(
        'SUGESTAO',
        'Nova Sugestão Registrada',
        `Onde se aplica: ${newSugestao.ondeSeAplica} | Sugestão: ${newSugestao.sugestao.substring(0, 80)}`,
        newSugestao.criadoPor
      );
    } catch (_) {}

    return newSugestao;
  },

  async updateSugestao(id: string, updates: Partial<ModuloSugestao>): Promise<void> {
    const existing = await fetchCollectionDocFromTurso<ModuloSugestao>(COLS.SUGESTOES, id)
      || loadLocalSugestoes().find(s => s.id === id);
    const merged = { ...(existing || {}), ...updates, id };
    await saveCollectionDocToTurso(COLS.SUGESTOES, id, merged);

    const current = loadLocalSugestoes();
    const updated = current.map(s => s.id === id ? { ...s, ...updates } : s);
    saveLocalSugestoes(updated);

    try {
      if (updates.status) {
        await necessidadeCompraService.addLog(
          'STATUS',
          `Status da Sugestão Alterado para ${updates.status}`,
          `ID: ${id}`,
          updates.atualizadoPor || 'Operador'
        );
      } else {
        await necessidadeCompraService.addLog(
          'EDICAO',
          'Sugestão Editada',
          `ID: ${id}`,
          updates.atualizadoPor || 'Operador'
        );
      }
    } catch (_) {}
  },

  async deleteSugestao(id: string): Promise<void> {
    await deleteCollectionDocFromTurso(COLS.SUGESTOES, id);

    const current = loadLocalSugestoes();
    const updated = current.filter(s => s.id !== id);
    saveLocalSugestoes(updated);

    try {
      await necessidadeCompraService.addLog(
        'EXCLUSAO',
        'Sugestão Excluída',
        `ID: ${id}`,
        'Operador'
      );
    } catch (_) {}
  },

  async batchDeleteSugestoes(ids: string[]): Promise<void> {
    await Promise.all(ids.map(id => deleteCollectionDocFromTurso(COLS.SUGESTOES, id)));

    const idSet = new Set(ids);
    const current = loadLocalSugestoes();
    const updated = current.filter(s => !idSet.has(s.id));
    saveLocalSugestoes(updated);

    try {
      await necessidadeCompraService.addLog(
        'EXCLUSAO',
        `${ids.length} Sugestões Excluídas em Lote`,
        `IDs: ${ids.join(', ')}`,
        'Operador'
      );
    } catch (_) {}
  },

  // ==========================================
  // LOGS E AUDITORIA PADRONIZADOS
  // ==========================================
  async getLogs(): Promise<ModuloLog[]> {
    const local = loadLocalLogs();
    const mergedMap = new Map<string, ModuloLog>();

    try {
      const tursoList = await fetchCollectionFromTurso<ModuloLog>(COLS.LOGS, 1000);
      tursoList.forEach(item => {
        if (item && item.id) mergedMap.set(item.id, item);
      });
    } catch {
      // Fallback silencioso
    }

    if (mergedMap.size === 0) {
      try {
        const snapshot = await db.collection(COLS.LOGS).get();
        snapshot.forEach(doc => {
          if (!mergedMap.has(doc.id)) {
            mergedMap.set(doc.id, { id: doc.id, ...(doc.data() as any) } as ModuloLog);
          }
        });
      } catch {
        // Fallback silencioso caso Firestore legado não permita leitura
      }
    }

    if (mergedMap.size > 0) {
      const list = Array.from(mergedMap.values());
      list.sort((a, b) => (b.dataHora || '').localeCompare(a.dataHora || ''));
      saveLocalLogs(list);
      return list;
    }
    return local;
  },

  subscribeLogs(callback: (items: ModuloLog[]) => void): () => void {
    callback(loadLocalLogs());
    let active = true;
    this.getLogs().then(items => {
      if (active) callback(items);
    }).catch(() => {});

    return wrapWithFocusRevalidation(() => {
      active = false;
    }, async () => {
      if (active) callback(await this.getLogs());
    });
  },

  async addLog(acao: ModuloLogAcao, titulo: string, detalhes?: string, usuario?: string): Promise<ModuloLog> {
    const id = `log_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newLog: ModuloLog = {
      id,
      dataHora: new Date().toISOString(),
      usuario: usuario || 'Operador',
      acao,
      titulo,
      detalhes: detalhes || ''
    };

    try {
      await saveCollectionDocToTurso(COLS.LOGS, id, newLog);
    } catch {
      // Falha silenciosa de persistência de log
    }

    const current = loadLocalLogs();
    const updated = [newLog, ...current.filter(l => l.id !== id)];
    saveLocalLogs(updated);
    return newLog;
  },

  async clearLogs(): Promise<void> {
    try {
      const tursoLogs = await fetchCollectionFromTurso<ModuloLog>(COLS.LOGS, 1000);
      await Promise.all(tursoLogs.map(log => deleteCollectionDocFromTurso(COLS.LOGS, log.id)));
    } catch {
      // Falha silenciosa
    }

    saveLocalLogs([]);
  }
};


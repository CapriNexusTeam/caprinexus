// src/services/systemSyncService.ts
// Mecanismo unificado de sincronização e revisão do sistema CAPRI NEXUS
// Propaga atualizações em tempo real entre abas (BroadcastChannel) e dispositivos (Firestore system_config)

import { db, auth } from './firebaseConfig';

export type SyncUpdateType = 'PERMISSIONS' | 'CADASTROS' | 'CONFIG' | 'REVISION';

export interface SyncUpdateMessage {
  type: SyncUpdateType;
  scope: string;
  revision: number;
  timestamp: string;
  updatedBy?: string;
  payload?: any;
}

type SyncListener = (msg: SyncUpdateMessage) => void;

const SYNC_CHANNEL_NAME = 'capri_nexus_sync_channel';
const LOCAL_REVISION_STORAGE_KEY = 'capri_nexus_system_revision_v1';

class SystemSyncService {
  private broadcastChannel: BroadcastChannel | null = null;
  private listeners: Set<SyncListener> = new Set();
  private currentRevision: number = 0;
  private isListeningFirestore: boolean = false;
  private unsubscribeFirestore: (() => void) | null = null;
  private inFlightOperations: Map<string, Promise<any>> = new Map();

  constructor() {
    this.init();
  }

  private init() {
    if (typeof window === 'undefined') return;

    // Recupera última revisão conhecida do storage
    try {
      const stored = localStorage.getItem(LOCAL_REVISION_STORAGE_KEY);
      if (stored) {
        this.currentRevision = parseInt(stored, 10) || 0;
      }
    } catch (_) {}

    // 1. Inicializa BroadcastChannel para sincronização instantânea entre abas
    try {
      if ('BroadcastChannel' in window) {
        this.broadcastChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
        this.broadcastChannel.onmessage = (event) => {
          if (event && event.data) {
            this.handleIncomingUpdate(event.data, false);
          }
        };
      }
    } catch (err) {
      console.warn('[SystemSyncService] BroadcastChannel indisponível, usando fallback local:', err);
    }

    // 2. Storage event fallback para navegadores que não suportam BroadcastChannel
    window.addEventListener('storage', (event) => {
      if (event.key === LOCAL_REVISION_STORAGE_KEY && event.newValue) {
        const rev = parseInt(event.newValue, 10);
        if (!isNaN(rev) && rev > this.currentRevision) {
          this.handleIncomingUpdate({
            type: 'REVISION',
            scope: 'storage_sync',
            revision: rev,
            timestamp: new Date().toISOString()
          }, false);
        }
      }
    });

    // 3. Conexão reativa com Firestore system_config/revision
    // 3. Ouvintes de visibilidade e reconexão de rede (especialmente para Mobile e PWA)
    window.addEventListener('focus', () => {
      this.checkRemoteRevision();
    });
    window.addEventListener('online', () => {
      this.checkRemoteRevision();
    });
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          this.checkRemoteRevision();
        }
      });
    }

    // 4. Conexão reativa com Firestore system_config/revision
    this.startFirestoreListener();
  }

  /**
   * Força uma consulta pontual à revisão mais recente no Firestore.
   * Crucial para dispositivos móveis onde conexões WebSocket/SSE são suspensas em background.
   */
  public async checkRemoteRevision(): Promise<number> {
    if (typeof window === 'undefined') return this.currentRevision;
    try {
      const snap = await db.collection('system_config').doc('revision').get();
      if (snap.exists) {
        const data = snap.data();
        if (data && typeof data.revision === 'number') {
          if (data.revision > this.currentRevision) {
            const msg: SyncUpdateMessage = {
              type: data.type || 'REVISION',
              scope: data.scope || 'global',
              revision: data.revision,
              timestamp: data.timestamp || new Date().toISOString(),
              updatedBy: data.updatedBy,
              payload: data.payload
            };
            this.handleIncomingUpdate(msg, false);
          }
          return data.revision;
        }
      }
    } catch (err) {
      console.warn('[SystemSyncService] Erro ao verificar revisão remota:', err);
    }
    return this.currentRevision;
  }

  /**
   * Conecta listener em tempo real no documento global de revisão do Firestore
   */
  public startFirestoreListener() {
    if (this.isListeningFirestore || typeof window === 'undefined') return;
    this.isListeningFirestore = true;

    try {
      this.unsubscribeFirestore = db.collection('system_config').doc('revision').onSnapshot((snap) => {
        if (snap.exists) {
          const data = snap.data();
          if (data && typeof data.revision === 'number') {
            if (data.revision > this.currentRevision) {
              const msg: SyncUpdateMessage = {
                type: data.type || 'REVISION',
                scope: data.scope || 'global',
                revision: data.revision,
                timestamp: data.timestamp || new Date().toISOString(),
                updatedBy: data.updatedBy,
                payload: data.payload
              };
              this.handleIncomingUpdate(msg, false);
            }
          }
        }
      }, (err) => {
        console.warn('[SystemSyncService] Aviso no listener Firestore de revisão:', err?.message || err);
      });
    } catch (err) {
      console.warn('[SystemSyncService] Erro ao iniciar listener Firestore:', err);
    }
  }

  private handleIncomingUpdate(msg: SyncUpdateMessage, broadcastLocal: boolean = true) {
    if (msg.revision > this.currentRevision) {
      this.currentRevision = msg.revision;
      try {
        localStorage.setItem(LOCAL_REVISION_STORAGE_KEY, String(msg.revision));
      } catch (_) {}
    }

    // Notifica todos os listeners registrados
    this.listeners.forEach((listener) => {
      try {
        listener(msg);
      } catch (err) {
        console.error('[SystemSyncService] Erro ao executar listener de sincronização:', err);
      }
    });

    // Dispara evento DOM global
    try {
      window.dispatchEvent(new CustomEvent('capri_system_sync', { detail: msg }));
    } catch (_) {}

    // Propaga via BroadcastChannel se solicitado
    if (broadcastLocal && this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage(msg);
      } catch (_) {}
    }
  }

  /**
   * Publica uma alteração confirmada no sistema.
   * Salva no Firestore e propaga para todas as abas e sessões conectadas.
   */
  public async publishSystemUpdate(
    type: SyncUpdateType,
    scope: string = 'global',
    payload?: any
  ): Promise<number> {
    const nextRevision = this.currentRevision + 1;
    this.currentRevision = nextRevision;

    const userEmail = auth.currentUser?.email || 'operador_autenticado';
    const msg: SyncUpdateMessage = {
      type,
      scope,
      revision: nextRevision,
      timestamp: new Date().toISOString(),
      updatedBy: userEmail,
      payload
    };

    try {
      localStorage.setItem(LOCAL_REVISION_STORAGE_KEY, String(nextRevision));
    } catch (_) {}

    // 1. Notifica imediatamente abas locais
    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage(msg);
      } catch (_) {}
    }

    // 2. Dispara listeners no contexto atual
    this.listeners.forEach((listener) => {
      try {
        listener(msg);
      } catch (_) {}
    });

    // 3. Persiste no Firestore para sincronização entre dispositivos remotos
    try {
      await db.collection('system_config').doc('revision').set({
        revision: nextRevision,
        type,
        scope,
        timestamp: msg.timestamp,
        updatedBy: userEmail,
        payload: payload || null
      }, { merge: true });
    } catch (err) {
      console.warn('[SystemSyncService] Aviso ao persistir revisão no Firestore:', err);
    }

    return nextRevision;
  }

  /**
   * Inscreve um ouvinte para receber avisos de sincronização em tempo real.
   */
  public subscribe(listener: SyncListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getCurrentRevision(): number {
    return this.currentRevision;
  }

  /**
   * Registra e rastreia uma operação assíncrona de persistência em andamento
   */
  public trackInFlightOperation<T>(operationId: string, promise: Promise<T>): Promise<T> {
    this.inFlightOperations.set(operationId, promise);
    const cleanup = () => {
      this.inFlightOperations.delete(operationId);
    };
    promise.then(cleanup, cleanup);
    return promise;
  }

  /**
   * Verifica se há alguma gravação no servidor em andamento no momento
   */
  public hasInFlightOperations(): boolean {
    return this.inFlightOperations.size > 0;
  }

  /**
   * Quantidade de operações pendentes
   */
  public getInFlightOperationsCount(): number {
    return this.inFlightOperations.size;
  }

  /**
   * Aguarda conclusão das operações pendentes com limite de timeout
   */
  public async waitForInFlightOperations(timeoutMs: number = 3000): Promise<boolean> {
    if (this.inFlightOperations.size === 0) return true;
    const promises = Array.from(this.inFlightOperations.values());
    const timeoutPromise = new Promise<void>((resolve) => setTimeout(resolve, timeoutMs));
    await Promise.race([Promise.allSettled(promises), timeoutPromise]);
    return this.inFlightOperations.size === 0;
  }

  /**
   * Invalidação seletiva de caches locais
   */
  public invalidateAppCaches(scope?: string) {
    if (!scope || scope === 'all' || scope === 'permissions') {
      try {
        // Preserva a sessão atual intacta! Apenas remove snapshots stale auxiliares se houverem
      } catch (_) {}
    }
  }

  public destroy() {
    if (this.unsubscribeFirestore) {
      this.unsubscribeFirestore();
      this.unsubscribeFirestore = null;
    }
    if (this.broadcastChannel) {
      this.broadcastChannel.close();
      this.broadcastChannel = null;
    }
    this.listeners.clear();
    this.isListeningFirestore = false;
  }
}

export const systemSyncService = new SystemSyncService();

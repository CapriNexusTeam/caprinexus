import firebase from 'firebase/compat/app';
import { db } from './firebaseConfig';
import { TalosNotification, NotificationPriority, NotificationSeverity, AppUser, View } from '../types';

export interface EmitNotificationParams {
  deduplicationKey: string; // Ex: "os:123:created", "he:pending_batch", "almox:critical:DISJ-63A"
  tipo: string;
  prioridade?: NotificationPriority;
  titulo: string;
  mensagem: string;
  modulo?: string;
  moduloLabel?: string;
  entityType: 'os' | 'he' | 'nc_ac' | 'plano_acao' | 'almoxarifado' | 'fog' | 'sistema' | 'patio';
  entityId: string;
  destinatarios?: string[]; // Ex: ['admin', 'manutencao'] ou ['user@email.com']
  recipientType?: 'user' | 'role' | 'all';
  recipientId?: string;
  targetView?: View;
  targetTab?: string;
  prazo?: string;
  diasRestantes?: number;
  dadosRelacionados?: Record<string, any>;
  acoes?: { label: string; action: string }[];
}

const NOTIFICATIONS_COLLECTION = 'notifications';
const LOCAL_CACHE_KEY = 'talos_system_notifications_cache_v3';

// Mapeamento de gravidade para prioridade padronizada
const PRIORITY_TO_SEVERITY: Record<NotificationPriority, NotificationSeverity> = {
  'CRÍTICA': 'critica',
  'IMPORTANTE': 'alta',
  'ATENÇÃO': 'media',
  'INFO': 'baixa',
};

const PRIORITY_ORDER: Record<NotificationPriority, number> = {
  'CRÍTICA': 4,
  'IMPORTANTE': 3,
  'ATENÇÃO': 2,
  'INFO': 1,
};

class NotificationEngineService {
  private localCache: Map<string, TalosNotification> = new Map();
  private isInitialized = false;

  constructor() {
    this.loadLocalCache();
    this.cleanLegacyStorage();
  }

  private cleanLegacyStorage(): void {
    try {
      localStorage.removeItem('talos_read_notifications_v2');
      localStorage.removeItem('talos_dismissed_notifications_v2');
      localStorage.removeItem('talos_system_notifications_cache_v2');
    } catch (_) {}
  }

  private loadLocalCache(): void {
    try {
      const raw = localStorage.getItem(LOCAL_CACHE_KEY);
      if (raw) {
        const parsed: TalosNotification[] = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach(n => this.localCache.set(n.id, n));
        }
      }
    } catch (_) {}
  }

  private saveLocalCache(notifications: TalosNotification[]): void {
    try {
      localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(notifications.slice(0, 100)));
    } catch (_) {}
  }

  /**
   * Sanitiza a chave de desduplicação para gerar um ID determinístico e estável
   */
  public generateDeterministicId(key: string): string {
    return 'notif_' + key.toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 80);
  }

  /**
   * Ponto central e único para emissão de eventos que merecem notificação.
   * Valida regras, calcula a deduplicationKey e persiste no backend sem duplicar.
   */
  public async emitEvent(params: EmitNotificationParams): Promise<string | null> {
    if (!params.deduplicationKey || !params.titulo || !params.mensagem) {
      console.warn('[NotificationEngine] Descarte de evento: Parâmetros obrigatórios ausentes.');
      return null;
    }

    const docId = this.generateDeterministicId(params.deduplicationKey);
    const priority = params.prioridade || 'INFO';
    const severity = PRIORITY_TO_SEVERITY[priority] || 'baixa';

    const notificationData: TalosNotification = {
      id: docId,
      deduplicationKey: params.deduplicationKey,
      tipo: params.tipo,
      modulo: params.modulo || 'SISTEMA',
      moduloLabel: params.moduloLabel || params.modulo || 'Sistema',
      titulo: params.titulo,
      mensagem: params.mensagem,
      prioridade: priority,
      priority,
      gravidade: severity,
      destinatarios: params.destinatarios || ['all'],
      dataCriacao: new Date().toISOString(),
      prazo: params.prazo,
      diasRestantes: params.diasRestantes,
      lida: false,
      readByUsers: [],
      dismissedByUsers: [],
      targetView: params.targetView,
      targetTab: params.targetTab,
      dadosRelacionados: {
        entityType: params.entityType,
        entityId: params.entityId,
        recipientType: params.recipientType || 'all',
        recipientId: params.recipientId,
        ...(params.dadosRelacionados || {}),
      },
      acoes: params.acoes || [{ label: 'Visualizar', action: 'VIEW' }],
    };

    try {
      const docRef = db.collection(NOTIFICATIONS_COLLECTION).doc(docId);
      const existingDoc = await docRef.get();

      if (existingDoc.exists) {
        const existing = existingDoc.data() as TalosNotification;
        // Se a notificação já existe e ainda está ativa, atualiza apenas mensagem e metadados se necessário
        await docRef.update({
          titulo: notificationData.titulo,
          mensagem: notificationData.mensagem,
          prioridade: notificationData.prioridade,
          priority: notificationData.priority,
          gravidade: notificationData.gravidade,
          diasRestantes: notificationData.diasRestantes,
          prazo: notificationData.prazo,
          updatedAt: new Date(),
        });
        return docId;
      }

      // Se é inédito, cria o documento com id determinístico
      await docRef.set({
        ...notificationData,
        createdAt: new Date(),
      });

      // Atualiza cache local
      this.localCache.set(docId, notificationData);
      this.saveLocalCache(Array.from(this.localCache.values()));

      return docId;
    } catch (err) {
      console.warn('[NotificationEngine] Erro ao persistir no Firestore, utilizando cache offline:', err);
      // Fallback local se estiver offline
      this.localCache.set(docId, notificationData);
      this.saveLocalCache(Array.from(this.localCache.values()));
      return docId;
    }
  }

  /**
   * Assina as notificações em tempo real para o usuário logado via Firestore onSnapshot
   */
  public subscribeToNotifications(
    user: AppUser | null,
    callback: (notifications: TalosNotification[]) => void
  ): () => void {
    const userEmail = user?.email || '';
    const userRole = user?.role || 'requester';

    // Se não há Firestore ativo ou sem usuário, entrega cache local
    if (!user) {
      callback([]);
      return () => {};
    }

    try {
      const query = db.collection(NOTIFICATIONS_COLLECTION).limit(80);

      const unsubscribe = query.onSnapshot(
        (snapshot) => {
          const rawItems: TalosNotification[] = [];

          snapshot.forEach((doc) => {
            const data = doc.data() as any;
            const notif: TalosNotification = {
              ...data,
              id: doc.id,
              dataCriacao: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : (data.dataCriacao || new Date().toISOString()),
              readByUsers: Array.isArray(data.readByUsers) ? data.readByUsers : [],
              dismissedByUsers: Array.isArray(data.dismissedByUsers) ? data.dismissedByUsers : [],
            };

            // 1. Filtrar descartadas pelo usuário
            if (notif.dismissedByUsers?.includes(userEmail)) return;

            // 2. Filtrar por destinatário / permissões
            const destinatarios = notif.destinatarios || ['all'];
            const recipientId = notif.dadosRelacionados?.recipientId;
            const recipientType = notif.dadosRelacionados?.recipientType;

            const isForUser = 
              destinatarios.includes('all') ||
              destinatarios.includes(userRole) ||
              destinatarios.includes(userEmail) ||
              recipientId === userEmail ||
              recipientId === userRole ||
              userRole === 'admin'; // Admin visualiza todas para supervisão

            if (!isForUser) return;

            // 3. Determinar estado de leitura real do usuário
            const isRead = notif.readByUsers?.includes(userEmail) || false;
            notif.lida = isRead;

            rawItems.push(notif);
          });

          // 4. Ordenação determinística: Não lidas primeiro, depois por prioridade, depois data decrescente
          rawItems.sort((a, b) => {
            if (!a.lida && b.lida) return -1;
            if (a.lida && !b.lida) return 1;

            const prioA = PRIORITY_ORDER[(a.priority || a.prioridade) as NotificationPriority] || 1;
            const prioB = PRIORITY_ORDER[(b.priority || b.prioridade) as NotificationPriority] || 1;
            if (prioA !== prioB) return prioB - prioA;

            const timeA = new Date(a.dataCriacao).getTime() || 0;
            const timeB = new Date(b.dataCriacao).getTime() || 0;
            return timeB - timeA;
          });

          this.saveLocalCache(rawItems);
          callback(rawItems);
        },
        (err) => {
          console.warn('[NotificationEngine] Erro no listener Firestore, retornando cache local:', err);
          const cached = Array.from(this.localCache.values());
          callback(cached);
        }
      );

      return unsubscribe;
    } catch (err) {
      console.warn('[NotificationEngine] Falha ao iniciar subscrição:', err);
      const cached = Array.from(this.localCache.values());
      callback(cached);
      return () => {};
    }
  }

  /**
   * Marca uma notificação como lida no banco de dados para o usuário especificado
   */
  public async markAsRead(notificationId: string, userEmail: string): Promise<void> {
    if (!notificationId || !userEmail) return;

    try {
      const docRef = db.collection(NOTIFICATIONS_COLLECTION).doc(notificationId);
      await docRef.update({
        readByUsers: firebase.firestore.FieldValue.arrayUnion(userEmail),
        updatedAt: new Date(),
      });
    } catch (err) {
      console.warn('[NotificationEngine] Erro ao marcar leitura no Firestore:', err);
    }
  }

  /**
   * Marca todas as notificações como lidas no banco de dados para o usuário especificado
   */
  public async markAllAsRead(notificationIds: string[], userEmail: string): Promise<void> {
    if (!notificationIds.length || !userEmail) return;

    try {
      const chunkSize = 400;
      for (let i = 0; i < notificationIds.length; i += chunkSize) {
        const chunk = notificationIds.slice(i, i + chunkSize);
        const batch = db.batch();
        chunk.forEach((id) => {
          const ref = db.collection(NOTIFICATIONS_COLLECTION).doc(id);
          batch.update(ref, {
            readByUsers: firebase.firestore.FieldValue.arrayUnion(userEmail),
            updatedAt: new Date(),
          });
        });
        await batch.commit();
      }
    } catch (err) {
      console.warn('[NotificationEngine] Erro ao marcar todas como lidas no Firestore:', err);
    }
  }

  /**
   * Descarta / Oculta uma notificação para o usuário atual
   */
  public async dismissNotification(notificationId: string, userEmail: string): Promise<void> {
    if (!notificationId || !userEmail) return;

    try {
      const docRef = db.collection(NOTIFICATIONS_COLLECTION).doc(notificationId);
      await docRef.update({
        dismissedByUsers: firebase.firestore.FieldValue.arrayUnion(userEmail),
        updatedAt: new Date(),
      });
    } catch (err) {
      console.warn('[NotificationEngine] Erro ao descartar notificação:', err);
    }
  }
}

export const notificationEngine = new NotificationEngineService();

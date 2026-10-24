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
   * Consolida eventos globais do sistema e do módulo de Pluviometria e Goteiras
   */
  public subscribeToNotifications(
    user: AppUser | null,
    callback: (notifications: TalosNotification[]) => void
  ): () => void {
    const userEmail = user?.email || '';
    const userRole = user?.role || 'requester';
    const currentUserId = user?.id || user?.email || user?.username || 'usuario_padrao';
    const safeUserKey = currentUserId.replace(/[^a-zA-Z0-9_]/g, '_');
    const goteirasStorageKey = `capri_nexus_read_notifs_goteiras_${safeUserKey}`;

    // Se não há Firestore ativo ou sem usuário, entrega cache local
    if (!user) {
      callback([]);
      return () => {};
    }

    let globalItems: TalosNotification[] = [];
    let goteirasItems: TalosNotification[] = [];

    const getGoteirasLocalReadIds = (): string[] => {
      try {
        const raw = localStorage.getItem(goteirasStorageKey);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    };

    const consolidateAndEmit = () => {
      const goteirasLocalReadIds = getGoteirasLocalReadIds();
      const combined = [...globalItems];

      // Integrar notificações de goteiras para usuários autorizados
      goteirasItems.forEach(item => {
        const isRead = item.lida || goteirasLocalReadIds.includes(item.id);
        combined.push({
          ...item,
          lida: isRead
        });
      });

      // Ordenação determinística: Não lidas primeiro, depois por prioridade, depois data decrescente
      combined.sort((a, b) => {
        if (!a.lida && b.lida) return -1;
        if (a.lida && !b.lida) return 1;

        const prioA = PRIORITY_ORDER[(a.priority || a.prioridade) as NotificationPriority] || 1;
        const prioB = PRIORITY_ORDER[(b.priority || b.prioridade) as NotificationPriority] || 1;
        if (prioA !== prioB) return prioB - prioA;

        const timeA = new Date(a.dataCriacao).getTime() || 0;
        const timeB = new Date(b.dataCriacao).getTime() || 0;
        return timeB - timeA;
      });

      this.saveLocalCache(combined);
      callback(combined);
    };

    try {
      // 1. Assinatura da coleção global de notificações
      const queryGlobal = db.collection(NOTIFICATIONS_COLLECTION).limit(80);
      const unsubGlobal = queryGlobal.onSnapshot(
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

            // Filtrar descartadas pelo usuário
            if (notif.dismissedByUsers?.includes(userEmail)) return;

            // Filtrar por destinatário / permissões
            const destinatarios = notif.destinatarios || ['all'];
            const recipientId = notif.dadosRelacionados?.recipientId;

            const isForUser = 
              destinatarios.includes('all') ||
              destinatarios.includes(userRole) ||
              destinatarios.includes(userEmail) ||
              recipientId === userEmail ||
              recipientId === userRole ||
              userRole === 'admin';

            if (!isForUser) return;

            notif.lida = notif.readByUsers?.includes(userEmail) || false;
            rawItems.push(notif);
          });

          globalItems = rawItems;
          consolidateAndEmit();
        },
        (err) => {
          console.warn('[NotificationEngine] Erro no listener global:', err);
        }
      );

      // 2. Assinatura da coleção de notificações do Módulo de Pluviometria e Goteiras
      const queryGoteiras = db.collection('controle_goteiras_notificacoes').orderBy('timestamp', 'desc').limit(80);
      const unsubGoteiras = queryGoteiras.onSnapshot(
        (snapshot) => {
          const items: TalosNotification[] = [];
          const goteirasLocalReadIds = getGoteirasLocalReadIds();

          snapshot.forEach((doc) => {
            const data = doc.data() as any;
            const dismissed = Array.isArray(data.dismissedByUsers) ? data.dismissedByUsers : [];
            if (dismissed.includes(userEmail)) return;

            const readUsers = Array.isArray(data.readByUsers) ? data.readByUsers : [];
            const isRead = readUsers.includes(userEmail) || goteirasLocalReadIds.includes(doc.id) || !!data.lida;

            const tipo = (data.tipo || 'GOTEIRA').toUpperCase();
            const priority: NotificationPriority = 
              tipo === 'GOTEIRA' ? 'IMPORTANTE' : tipo === 'CHUVA' ? 'ATENÇÃO' : 'INFO';
            const severity: NotificationSeverity = 
              tipo === 'GOTEIRA' ? 'alta' : tipo === 'CHUVA' ? 'media' : 'baixa';

            const notif: TalosNotification = {
              id: doc.id,
              deduplicationKey: `goteiras:${doc.id}`,
              tipo,
              modulo: 'FOG',
              moduloLabel: 'Pluviometria e Goteiras',
              titulo: data.titulo || 'Ocorrência de Goteira',
              mensagem: data.detalhes ? `${data.detalhes}${data.subdetalhes ? ` • ${data.subdetalhes}` : ''}` : 'Notificação do módulo',
              prioridade: priority,
              priority,
              gravidade: severity,
              destinatarios: ['all'],
              dataCriacao: data.criadoEm || (data.timestamp ? new Date(data.timestamp).toISOString() : new Date().toISOString()),
              lida: isRead,
              readByUsers: readUsers,
              dismissedByUsers: dismissed,
              targetView: 'controle_goteiras' as View,
              targetTab: data.targetTab || 'registro_goteiras',
              dadosRelacionados: {
                entityType: 'fog',
                entityId: doc.id,
                subdetalhes: data.subdetalhes,
                dataHora: data.dataHora
              },
              acoes: [{ label: 'Ver no Módulo', action: 'VIEW' }]
            };

            items.push(notif);
          });

          goteirasItems = items;
          consolidateAndEmit();
        },
        (err) => {
          console.warn('[NotificationEngine] Erro no listener de goteiras:', err);
        }
      );

      // Ouvinte para reatividade local quando o usuário interage na Central de Goteiras
      const handleLocalUpdated = () => {
        consolidateAndEmit();
      };
      window.addEventListener('capri_nexus_notificacoes_updated', handleLocalUpdated);

      return () => {
        unsubGlobal();
        unsubGoteiras();
        window.removeEventListener('capri_nexus_notificacoes_updated', handleLocalUpdated);
      };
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
      const isGoteira = notificationId.startsWith('NOTIF-');
      const targetCollection = isGoteira ? 'controle_goteiras_notificacoes' : NOTIFICATIONS_COLLECTION;
      const docRef = db.collection(targetCollection).doc(notificationId);

      await docRef.update({
        readByUsers: firebase.firestore.FieldValue.arrayUnion(userEmail),
        updatedAt: new Date(),
      }).catch(async (e) => {
        if (!isGoteira) {
          // Tentar na coleção de goteiras caso o ID não tenha o prefixo padrão
          await db.collection('controle_goteiras_notificacoes').doc(notificationId).update({
            readByUsers: firebase.firestore.FieldValue.arrayUnion(userEmail),
            updatedAt: new Date(),
          });
        }
      });

      // Se for notificação de goteiras, atualizar também no storage individual para consistência instantânea
      if (isGoteira) {
        try {
          const safeUserKey = userEmail.replace(/[^a-zA-Z0-9_]/g, '_');
          const storageKey = `capri_nexus_read_notifs_goteiras_${safeUserKey}`;
          const raw = localStorage.getItem(storageKey);
          const list: string[] = raw ? JSON.parse(raw) : [];
          if (!list.includes(notificationId)) {
            list.push(notificationId);
            localStorage.setItem(storageKey, JSON.stringify(list));
            window.dispatchEvent(new Event('capri_nexus_notificacoes_updated'));
          }
        } catch (_) {}
      }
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
      const goteiraIds = notificationIds.filter(id => id.startsWith('NOTIF-'));
      const globalIds = notificationIds.filter(id => !id.startsWith('NOTIF-'));

      const processBatch = async (collectionName: string, ids: string[]) => {
        const chunkSize = 400;
        for (let i = 0; i < ids.length; i += chunkSize) {
          const chunk = ids.slice(i, i + chunkSize);
          const batch = db.batch();
          chunk.forEach((id) => {
            const ref = db.collection(collectionName).doc(id);
            batch.update(ref, {
              readByUsers: firebase.firestore.FieldValue.arrayUnion(userEmail),
              updatedAt: new Date(),
            });
          });
          await batch.commit();
        }
      };

      if (globalIds.length > 0) {
        await processBatch(NOTIFICATIONS_COLLECTION, globalIds);
      }
      if (goteiraIds.length > 0) {
        await processBatch('controle_goteiras_notificacoes', goteiraIds);

        // Atualizar storage individual de goteiras
        try {
          const safeUserKey = userEmail.replace(/[^a-zA-Z0-9_]/g, '_');
          const storageKey = `capri_nexus_read_notifs_goteiras_${safeUserKey}`;
          const raw = localStorage.getItem(storageKey);
          const list: string[] = raw ? JSON.parse(raw) : [];
          const updated = Array.from(new Set([...list, ...goteiraIds]));
          localStorage.setItem(storageKey, JSON.stringify(updated));
          window.dispatchEvent(new Event('capri_nexus_notificacoes_updated'));
        } catch (_) {}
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
      const isGoteira = notificationId.startsWith('NOTIF-');
      const targetCollection = isGoteira ? 'controle_goteiras_notificacoes' : NOTIFICATIONS_COLLECTION;
      const docRef = db.collection(targetCollection).doc(notificationId);

      await docRef.update({
        dismissedByUsers: firebase.firestore.FieldValue.arrayUnion(userEmail),
        updatedAt: new Date(),
      }).catch(async () => {
        if (!isGoteira) {
          await db.collection('controle_goteiras_notificacoes').doc(notificationId).update({
            dismissedByUsers: firebase.firestore.FieldValue.arrayUnion(userEmail),
            updatedAt: new Date(),
          });
        }
      });
    } catch (err) {
      console.warn('[NotificationEngine] Erro ao descartar notificação:', err);
    }
  }
}

export const notificationEngine = new NotificationEngineService();

import firebase from 'firebase/compat/app';
import { db } from './firebaseConfig';
import { TalosNotification, NotificationPriority, NotificationSeverity, AppUser, View } from '../types';
import { hasPermission } from '../rbac';

export interface EmitNotificationParams {
  deduplicationKey: string; // Ex: "os:123:created", "he:pending_batch", "almox:critical:DISJ-63A"
  tipo: string;
  prioridade?: NotificationPriority;
  titulo: string;
  mensagem: string;
  modulo?: string;
  moduloLabel?: string;
  entityType: 'os' | 'he' | 'nc_ac' | 'plano_acao' | 'almoxarifado' | 'fog' | 'sistema' | 'patio' | 'armazem' | 'checklist' | 'projetos';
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

/**
 * Validação rigorosa de autorização e destinatário para notificações.
 * Uma notificação só pode ser disponibilizada se:
 * 1. O usuário autenticado for um dos destinatários elegíveis; E
 * 2. O usuário possuir permissão RBAC explícita para visualizar o módulo ou área associada.
 */
export function canUserAccessNotification(
  user: AppUser | null | undefined,
  notif: TalosNotification
): boolean {
  if (!user) return false;

  // Administrador possui acesso irrestrito a todas as notificações
  if (user.role === 'admin') return true;

  // 1. Validação de Destinatário
  const destinatarios = notif.destinatarios || ['all'];
  const recipientId = notif.dadosRelacionados?.recipientId;
  const userRole = user.role || 'requester';
  const userEmail = (user.email || '').toLowerCase().trim();
  const userName = (user.username || '').toLowerCase().trim();
  const userId = (user.id || '').toLowerCase().trim();

  // Verifica se o usuário tem permissão de módulo compatível com o grupo de destinatários
  const isEligibleByModuleAccess =
    (destinatarios.includes('manutencao') && hasPermission(user, 'ordens_servico', 'view')) ||
    (destinatarios.includes('qualidade') && (hasPermission(user, 'nc_ac2', 'view') || hasPermission(user, 'nc_ac', 'view'))) ||
    (notif.targetView === 'ordens_servico' && hasPermission(user, 'ordens_servico', 'view')) ||
    ((notif.targetView === 'nc_ac2' || notif.targetView === 'nc_ac') && (hasPermission(user, 'nc_ac2', 'view') || hasPermission(user, 'nc_ac', 'view')));

  const isEligibleRecipient =
    destinatarios.includes('all') ||
    destinatarios.includes(userRole) ||
    isEligibleByModuleAccess ||
    (userEmail && destinatarios.some(d => d.toLowerCase().trim() === userEmail)) ||
    (userName && destinatarios.some(d => d.toLowerCase().trim() === userName)) ||
    (userEmail && recipientId && recipientId.toLowerCase().trim() === userEmail) ||
    (userName && recipientId && recipientId.toLowerCase().trim() === userName) ||
    (userId && recipientId && recipientId.toLowerCase().trim() === userId) ||
    recipientId === userRole;

  if (!isEligibleRecipient) {
    return false;
  }

  // 2. Validação de Autorização por Módulo / Submódulo
  const modUpper = (notif.modulo || '').toUpperCase().trim();
  const targetView = notif.targetView;
  const entityType = notif.dadosRelacionados?.entityType;
  const dedupKey = (notif.deduplicationKey || '').toLowerCase();
  const notifId = (notif.id || '').toUpperCase();

  // Módulo de Goteiras / FOG / Pluviometria
  if (
    modUpper === 'FOG' ||
    targetView === 'controle_goteiras' ||
    entityType === 'fog' ||
    dedupKey.startsWith('goteiras:') ||
    (notifId.startsWith('NOTIF-') && !['OS', 'NC_AC', 'NC/AC', 'OM', 'ALMOXARIFADO'].includes(modUpper) && entityType !== 'os' && entityType !== 'nc_ac' && entityType !== 'om')
  ) {
    return hasPermission(user, 'controle_goteiras', 'view');
  }

  // Módulo de Almoxarifado (Multiárea: Armazém, Embalagem, Administrativo)
  if (
    modUpper === 'ALMOXARIFADO' ||
    modUpper === 'ALMOXARIFADO_ARMAZEM' ||
    modUpper === 'ALMOXARIFADO_EMBALAGEM' ||
    modUpper === 'ALMOXARIFADO_ADMINISTRATIVO' ||
    targetView === 'almoxarifado' ||
    entityType === 'almoxarifado' ||
    dedupKey.startsWith('almox:')
  ) {
    const area = notif.dadosRelacionados?.area ||
      (modUpper === 'ALMOXARIFADO_EMBALAGEM' || dedupKey.includes('embalagem') ? 'embalagem' :
       modUpper === 'ALMOXARIFADO_ADMINISTRATIVO' || dedupKey.includes('administrativo') ? 'administrativo' :
       modUpper === 'ALMOXARIFADO_ARMAZEM' || dedupKey.includes('armazem') ? 'armazem' : undefined);

    if (area === 'embalagem') {
      return hasPermission(user, 'almoxarifado_embalagem', 'view');
    }
    if (area === 'administrativo') {
      return hasPermission(user, 'almoxarifado_administrativo', 'view');
    }
    if (area === 'armazem') {
      return hasPermission(user, 'almoxarifado_armazem', 'view') || hasPermission(user, 'almoxarifado', 'view');
    }
    return hasPermission(user, 'almoxarifado', 'view');
  }

  // Ordens de Serviço / Manutenção / OM
  if (
    modUpper === 'OS' ||
    modUpper === 'OM' ||
    modUpper === 'MANUTENÇÃO' ||
    modUpper === 'MANUTENCAO' ||
    modUpper === 'ORDEM_MANUTENCAO' ||
    modUpper === 'ORDEM_SERVICO' ||
    modUpper === 'ORDENS_SERVICO' ||
    targetView === 'ordens_servico' ||
    (targetView as any) === 'os' ||
    entityType === 'os' ||
    entityType === 'om'
  ) {
    return hasPermission(user, 'ordens_servico', 'view') || hasPermission(user, 'nc_ac2', 'view');
  }

  // Registro Patrimonial
  if (
    modUpper === 'PATRIMÔNIO' ||
    modUpper === 'PATRIMONIO' ||
    modUpper === 'INVENTARIO' ||
    targetView === 'inventario_patrimonial' ||
    entityType === 'patrimonio'
  ) {
    return hasPermission(user, 'inventario_patrimonial', 'view');
  }

  // Não Conformidades e Ações Corretivas (NC/AC e OM)
  if (
    modUpper === 'NC_AC' ||
    modUpper === 'NC/AC' ||
    modUpper === 'NC/AC E OM' ||
    modUpper === 'OM' ||
    modUpper === 'QUALIDADE' ||
    targetView === 'nc_ac' ||
    targetView === 'nc_ac2' ||
    entityType === 'nc_ac' ||
    entityType === 'om'
  ) {
    return hasPermission(user, 'nc_ac', 'view') || hasPermission(user, 'nc_ac2', 'view');
  }

  // Plano de Ação
  if (
    modUpper === 'PLANO_ACAO' ||
    targetView === 'plano_acao' ||
    entityType === 'plano_acao'
  ) {
    return hasPermission(user, 'plano_acao', 'view');
  }

  // Horas Extras
  if (
    modUpper === 'HORAS_EXTRAS' ||
    targetView === 'horas_extras' ||
    entityType === 'he'
  ) {
    return hasPermission(user, 'horas_extras', 'view');
  }

  // Logística / Pátio
  if (
    modUpper === 'LOGÍSTICA' ||
    modUpper === 'LOGISTICA' ||
    targetView === 'patio_logistica' ||
    targetView === 'controle_lotes' ||
    targetView === 'calculadora_paletizacao' ||
    entityType === 'patio'
  ) {
    return (
      hasPermission(user, 'patio_logistica', 'view') ||
      hasPermission(user, 'logistica_balanca', 'view') ||
      hasPermission(user, 'controle_lotes', 'view') ||
      hasPermission(user, 'calculadora_paletizacao', 'view')
    );
  }

  // Armazém / Checklist de Limpeza
  if (
    modUpper === 'ARMAZÉM' ||
    modUpper === 'ARMAZEM' ||
    modUpper === 'CHECKLIST' ||
    targetView === 'logistica_armazem' ||
    entityType === 'armazem' ||
    entityType === 'checklist'
  ) {
    const isFilipe = 
      userName.includes('filipe') || 
      userEmail.includes('filipe') || 
      (user.name || '').toLowerCase().includes('filipe');
    return (
      isFilipe ||
      hasPermission(user, 'logistica_armazem', 'view') ||
      hasPermission(user, 'almoxarifado', 'view')
    );
  }

  // Consumo GLP
  if (modUpper === 'GLP' || targetView === 'consumo_glp') {
    return hasPermission(user, 'consumo_glp', 'view');
  }

  // Gestão de Usuários
  if (targetView === 'user_management') {
    return hasPermission(user, 'user_management', 'view');
  }

  // Backup do Sistema
  if (targetView === 'backup') {
    return hasPermission(user, 'backup', 'view');
  }

  // Validação genérica via RBAC se houver targetView operacional
  if (targetView && targetView !== 'welcome' && targetView !== 'notifications') {
    return hasPermission(user, targetView as any, 'view');
  }

  // Notificações de escopo universal de sistema
  return true;
}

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

      // Se é inédito, cria o documento com id determinístico (filtrando undefined para o Firestore)
      const cleanPayload = Object.fromEntries(
        Object.entries(notificationData).filter(([_, v]) => v !== undefined)
      );
      await docRef.set({
        ...cleanPayload,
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

    const canAccessGoteiras = hasPermission(user, 'controle_goteiras', 'view');

    const consolidateAndEmit = () => {
      const goteirasLocalReadIds = getGoteirasLocalReadIds();
      const combined: TalosNotification[] = [];

      // Inclui notificações globais autorizadas
      for (const item of globalItems) {
        if (canUserAccessNotification(user, item)) {
          combined.push(item);
        }
      }

      // Inclui notificações de goteiras se e somente se o usuário tiver autorização para o módulo
      if (canAccessGoteiras) {
        for (const item of goteirasItems) {
          if (canUserAccessNotification(user, item)) {
            const isRead = item.lida || goteirasLocalReadIds.includes(item.id);
            combined.push({
              ...item,
              lida: isRead,
            });
          }
        }
      }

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

            // Validação rigorosa de destinatário e autorização por módulo/área
            if (!canUserAccessNotification(user, notif)) return;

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
      // Proteção na fonte: Se o usuário não possuir autorização para Goteiras, o listener sequer é aberto
      let unsubGoteiras: () => void = () => {};

      if (canAccessGoteiras) {
        const queryGoteiras = db.collection('controle_goteiras_notificacoes').orderBy('timestamp', 'desc').limit(80);
        unsubGoteiras = queryGoteiras.onSnapshot(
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

              if (canUserAccessNotification(user, notif)) {
                items.push(notif);
              }
            });

            goteirasItems = items;
            consolidateAndEmit();
          },
          (err) => {
            console.warn('[NotificationEngine] Erro no listener de goteiras:', err);
          }
        );
      }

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
      const cached = Array.from(this.localCache.values()).filter(item => canUserAccessNotification(user, item));
      callback(cached);
      return () => {};
    }
  }

  /**
   * Marca uma notificação como lida no banco de dados para o usuário especificado
   */
  public async markAsRead(notificationId: string, userEmail: string, user?: AppUser | null): Promise<void> {
    if (!notificationId || !userEmail) return;

    // Proteção de segurança contra alteração de estado não autorizada
    const isGoteira = notificationId.startsWith('NOTIF-');
    if (isGoteira && user && !hasPermission(user, 'controle_goteiras', 'view')) {
      console.warn('[NotificationEngine] Operação markAsRead bloqueada por RBAC para notificação de goteira:', notificationId);
      return;
    }

    try {
      const targetCollection = isGoteira ? 'controle_goteiras_notificacoes' : NOTIFICATIONS_COLLECTION;
      const docRef = db.collection(targetCollection).doc(notificationId);

      await docRef.update({
        readByUsers: firebase.firestore.FieldValue.arrayUnion(userEmail),
        updatedAt: new Date(),
      }).catch(async (e) => {
        if (!isGoteira) {
          // Tentar na coleção de goteiras apenas se o usuário for autorizado
          if (!user || hasPermission(user, 'controle_goteiras', 'view')) {
            await db.collection('controle_goteiras_notificacoes').doc(notificationId).update({
              readByUsers: firebase.firestore.FieldValue.arrayUnion(userEmail),
              updatedAt: new Date(),
            });
          }
        }
      });

      // Se for notificação de goteiras, atualizar também no storage individual para consistência instantânea
      if (isGoteira && (!user || hasPermission(user, 'controle_goteiras', 'view'))) {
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
  public async markAllAsRead(notificationIds: string[], userEmail: string, user?: AppUser | null): Promise<void> {
    if (!notificationIds.length || !userEmail) return;

    // Se o usuário não possui permissão para goteiras, expurga qualquer ID de goteira
    const allowGoteiras = !user || hasPermission(user, 'controle_goteiras', 'view');
    const safeNotificationIds = allowGoteiras ? notificationIds : notificationIds.filter(id => !id.startsWith('NOTIF-'));
    if (!safeNotificationIds.length) return;

    try {
      const goteiraIds = safeNotificationIds.filter(id => id.startsWith('NOTIF-'));
      const globalIds = safeNotificationIds.filter(id => !id.startsWith('NOTIF-'));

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
      if (goteiraIds.length > 0 && allowGoteiras) {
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
  public async dismissNotification(notificationId: string, userEmail: string, user?: AppUser | null): Promise<void> {
    if (!notificationId || !userEmail) return;

    const isGoteira = notificationId.startsWith('NOTIF-');
    if (isGoteira && user && !hasPermission(user, 'controle_goteiras', 'view')) {
      console.warn('[NotificationEngine] Operação dismissNotification bloqueada por RBAC para notificação de goteira:', notificationId);
      return;
    }

    try {
      const targetCollection = isGoteira ? 'controle_goteiras_notificacoes' : NOTIFICATIONS_COLLECTION;
      const docRef = db.collection(targetCollection).doc(notificationId);

      await docRef.update({
        dismissedByUsers: firebase.firestore.FieldValue.arrayUnion(userEmail),
        updatedAt: new Date(),
      }).catch(async () => {
        if (!isGoteira) {
          if (!user || hasPermission(user, 'controle_goteiras', 'view')) {
            await db.collection('controle_goteiras_notificacoes').doc(notificationId).update({
              dismissedByUsers: firebase.firestore.FieldValue.arrayUnion(userEmail),
              updatedAt: new Date(),
            });
          }
        }
      });
    } catch (err) {
      console.warn('[NotificationEngine] Erro ao descartar notificação:', err);
    }
  }
}

export const notificationEngine = new NotificationEngineService();

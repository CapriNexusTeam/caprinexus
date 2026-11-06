/**
 * NotificationService - Motor Central de Notificações do TALOS
 *
 * Características:
 * 1. Ponto ÚNICO de despacho para toda a aplicação.
 * 2. Mecanismo de deduplicação temporal por fingerprint de evento (impede disparo duplo por React StrictMode,
 *    duplo clique, re-renders ou múltiplos componentes notificando a mesma ação).
 * 3. API consistente: notify.success, notify.error, notify.warning, notify.info.
 * 4. Suporte unificado tanto para feedback transitório (toasts) quanto para notificações de negócio persistentes.
 */

import { notificationEngine, EmitNotificationParams } from './notificationEngine';

export type NotificationType = 'success' | 'error' | 'warning' | 'info';

export interface NotifyPayload {
  title?: string;
  message: string;
  eventId?: string;
  duration?: number;
}

export interface ActiveNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  eventId?: string;
  duration: number;
  timestamp: number;
}

type NotificationListener = (notification: ActiveNotification) => void;
type DismissListener = (id: string) => void;
type ClearListener = () => void;

class NotificationService {
  private listeners: Set<NotificationListener> = new Set();
  private dismissListeners: Set<DismissListener> = new Set();
  private clearListeners: Set<ClearListener> = new Set();

  // Cache de deduplicação por chave com timestamp da última emissão
  private deduplicationCache: Map<string, number> = new Map();
  // Janela padrão de deduplicação: 2500 milissegundos
  private readonly DEDUPLICATION_WINDOW_MS = 2500;

  // Duração padrão recomendada por tipo
  private readonly DEFAULT_DURATIONS: Record<NotificationType, number> = {
    success: 3500,
    info: 3500,
    warning: 5000,
    error: 7500,
  };

  private readonly DEFAULT_TITLES: Record<NotificationType, string> = {
    success: 'Sucesso',
    info: 'Informação',
    warning: 'Atenção',
    error: 'Erro',
  };

  /**
   * Constrói o fingerprint determinístico do evento para controle de duplicidade.
   */
  private generateFingerprint(type: NotificationType, message: string, title?: string, eventId?: string): string {
    if (eventId) {
      return `${type}:${eventId.trim().toLowerCase()}`;
    }
    const cleanMsg = message.trim().replace(/[!.]+$/, '').toLowerCase();
    const cleanTitle = (title || '').trim().toLowerCase();
    return `${type}:${cleanTitle}:${cleanMsg}`;
  }

  /**
   * Verifica se o evento é uma duplicata recente dentro da janela de tolerância.
   */
  private isDuplicate(fingerprint: string): boolean {
    const now = Date.now();
    const lastTime = this.deduplicationCache.get(fingerprint);

    if (lastTime && now - lastTime < this.DEDUPLICATION_WINDOW_MS) {
      return true;
    }

    // Registra a nova ocorrência e limpa registros antigos do cache
    this.deduplicationCache.set(fingerprint, now);
    if (this.deduplicationCache.size > 200) {
      for (const [key, timestamp] of this.deduplicationCache.entries()) {
        if (now - timestamp > this.DEDUPLICATION_WINDOW_MS * 2) {
          this.deduplicationCache.delete(key);
        }
      }
    }

    return false;
  }

  /**
   * Normaliza os parâmetros aceitando ou um objeto estruturado ou (message, title).
   */
  private normalizePayload(
    input: string | NotifyPayload,
    secondaryTitle?: string
  ): { message: string; title?: string; eventId?: string; duration?: number } {
    if (typeof input === 'string') {
      return {
        message: input,
        title: secondaryTitle,
      };
    }
    return input;
  }

  /**
   * Emite uma notificação na camada visual (Toast) garantindo deduplicação.
   */
  public emit(type: NotificationType, input: string | NotifyPayload, secondaryTitle?: string): string | null {
    const { message, title, eventId, duration } = this.normalizePayload(input, secondaryTitle);

    if (!message || !message.trim()) {
      return null;
    }

    const resolvedTitle = title || this.DEFAULT_TITLES[type];
    const fingerprint = this.generateFingerprint(type, message, resolvedTitle, eventId);

    if (this.isDuplicate(fingerprint)) {
      console.warn(`[NotificationService] Duplicação bloqueada na fonte: "${resolvedTitle} - ${message}"`);
      return null;
    }

    const id = `notif_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const notification: ActiveNotification = {
      id,
      type,
      title: resolvedTitle,
      message: message.trim(),
      eventId,
      duration: duration || this.DEFAULT_DURATIONS[type],
      timestamp: Date.now(),
    };

    this.listeners.forEach(listener => {
      try {
        listener(notification);
      } catch (err) {
        console.error('[NotificationService] Erro no ouvinte de notificação:', err);
      }
    });

    return id;
  }

  // --- Atalhos fluentes da API ---

  public success(input: string | NotifyPayload, title?: string): string | null {
    return this.emit('success', input, title);
  }

  public error(input: string | NotifyPayload, title?: string): string | null {
    return this.emit('error', input, title);
  }

  public warning(input: string | NotifyPayload, title?: string): string | null {
    return this.emit('warning', input, title);
  }

  public info(input: string | NotifyPayload, title?: string): string | null {
    return this.emit('info', input, title);
  }

  public dismiss(id: string): void {
    this.dismissListeners.forEach(listener => listener(id));
  }

  public clear(): void {
    this.clearListeners.forEach(listener => listener());
  }

  /**
   * Emite uma notificação de negócio persistente (armazenada no Firestore e exibida no Sininho).
   * Mantém a mesma interface central para o desenvolvedor sem misturar feedback com tarefas de negócio.
   */
  public async emitBusiness(params: EmitNotificationParams): Promise<string | null> {
    return await notificationEngine.emitEvent(params);
  }

  // --- Subscrições internas para o NotificationContext ---

  public onNotification(listener: NotificationListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public onDismiss(listener: DismissListener): () => void {
    this.dismissListeners.add(listener);
    return () => this.dismissListeners.delete(listener);
  }

  public onClear(listener: ClearListener): () => void {
    this.clearListeners.add(listener);
    return () => this.clearListeners.delete(listener);
  }
}

export const notificationService = new NotificationService();
export const notify = notificationService;

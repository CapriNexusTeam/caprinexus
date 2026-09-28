// src/services/pushNotificationService.ts - Gerenciamento de Web Push e Permissões do TALOS

import { db } from './firebaseConfig';
import { notificationService } from './notificationService';

const DISMISS_KEY = 'talos_push_prompt_dismissed_v1';

export class PushNotificationService {
  /**
   * Verifica se o navegador suporta notificações Web Push
   */
  public isSupported(): boolean {
    return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;
  }

  /**
   * Retorna o estado atual da permissão de notificação
   */
  public getPermissionState(): NotificationPermission {
    if (!this.isSupported()) return 'denied';
    return Notification.permission;
  }

  /**
   * Determina se o prompt amigável deve ser oferecido ao usuário
   */
  public shouldShowPrompt(): boolean {
    if (!this.isSupported()) return false;
    if (Notification.permission === 'granted' || Notification.permission === 'denied') return false;

    try {
      const dismissed = localStorage.getItem(DISMISS_KEY);
      if (dismissed) {
        const time = parseInt(dismissed, 10);
        // Não incomodar se recusou nas últimas 72 horas
        if (!isNaN(time) && Date.now() - time < 72 * 60 * 60 * 1000) {
          return false;
        }
      }
    } catch {}

    return true;
  }

  /**
   * Solicita a permissão nativa do navegador e salva no Cloud Firestore
   */
  public async requestPermission(userEmail?: string): Promise<boolean> {
    if (!this.isSupported()) {
      return false;
    }

    try {
      const permission = await Notification.requestPermission();
      
      if (permission === 'granted') {
        console.log('[TALOS Push] Permissão concedida pelo usuário.');

        // Registra subscription no service worker
        await this.registerSubscriptionInFirestore(userEmail);

        notificationService.success({
          title: 'Notificações Ativadas',
          message: 'Você receberá alertas de O.S e atualizações operacionais em tempo real.'
        });
        return true;
      } else {
        this.dismissPrompt();
        return false;
      }
    } catch (err) {
      console.warn('[TALOS Push] Erro ao solicitar permissão de notificações:', err);
      this.dismissPrompt();
      return false;
    }
  }

  /**
   * Guarda a recusa amigável para não reexibir repetidamente
   */
  public dismissPrompt() {
    try {
      localStorage.setItem(DISMISS_KEY, Date.now().toString());
    } catch {}
  }

  /**
   * Registra a assinatura no Cloud Firestore associada ao e-mail do usuário
   */
  private async registerSubscriptionInFirestore(userEmail?: string) {
    try {
      const registration = await navigator.serviceWorker.ready;
      
      // Tenta obter subscription existente ou criar nova se houver suporte
      let subscription = await registration.pushManager.getSubscription();

      const userDocId = (userEmail || 'usuario_anonimo').replace(/[@.]/g, '_');
      const subscriptionPayload = {
        userEmail: userEmail || 'sistema@capricorniocoffees.com.br',
        endpoint: subscription?.endpoint || 'web-notification-native-granted',
        userAgent: navigator.userAgent,
        platform: navigator.platform,
        createdAt: new Date().toISOString(),
        ativo: true
      };

      await db.collection('user_push_subscriptions').doc(userDocId).set(subscriptionPayload, { merge: true });
      console.log('[TALOS Push] Subscrição vinculada no Cloud Firestore para:', userEmail);
    } catch (e) {
      console.warn('[TALOS Push] Aviso ao vincular subscrição no Firestore (permissão local permanece ativa):', e);
    }
  }
}

export const pushNotificationService = new PushNotificationService();

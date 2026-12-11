// src/services/pushNotificationService.ts - Gerenciamento de Web Push e Permissões do TALOS / CAPRI NEXUS

import { saveCollectionDocToTurso } from './tursoService';
import { notificationService } from './notificationService';

export class PushNotificationService {
  /**
   * Verifica se o navegador suporta notificações Web Push
   */
  public isSupported(): boolean {
    return typeof window !== 'undefined' && 'Notification' in window;
  }

  /**
   * Retorna o estado atual da permissão de notificação
   */
  public getPermissionState(): NotificationPermission {
    if (!this.isSupported()) return 'denied';
    return Notification.permission;
  }

  /**
   * Determina se o prompt deve insistir com o usuário até ativar
   */
  public shouldShowPrompt(): boolean {
    if (!this.isSupported()) return false;
    return Notification.permission !== 'granted';
  }

  /**
   * Solicita a permissão nativa do navegador imediatamente sem travamentos
   */
  public async requestPermission(userEmail?: string): Promise<boolean> {
    if (!this.isSupported()) {
      return false;
    }

    try {
      // Solicita permissão diretamente ao navegador de forma instantânea
      const permission = await Notification.requestPermission();
      
      if (permission === 'granted') {
        console.log('[Push] Permissão concedida pelo usuário com sucesso.');

        notificationService.success({
          title: 'Notificações Ativadas',
          message: 'Você receberá alertas operacionais e chamados em tempo real.'
        });

        // Tenta registrar subscrição em background de forma segura (timeout de 2s para nunca travar a tela)
        this.registerSubscriptionInBackground(userEmail).catch(err => {
          console.warn('[Push] Registro em background finalizado:', err);
        });

        return true;
      } else {
        return false;
      }
    } catch (err) {
      console.warn('[Push] Erro ao solicitar permissão:', err);
      return false;
    }
  }

  /**
   * Registra a assinatura em segundo plano sem bloquear a interface
   */
  private async registerSubscriptionInBackground(userEmail?: string): Promise<void> {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    try {
      // Limita a espera do service worker a 2 segundos para nunca congelar
      const swReadyPromise = navigator.serviceWorker.ready;
      const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000));
      const registration = await Promise.race([swReadyPromise, timeoutPromise]);

      if (!registration) {
        console.log('[Push] ServiceWorker não pronto ou sem suporte a push nativo.');
        return;
      }

      let subscription = null;
      if (registration.pushManager) {
        subscription = await registration.pushManager.getSubscription();
      }

      const userDocId = (userEmail || 'usuario_operacional').replace(/[@.]/g, '_');
      const subscriptionPayload = {
        userEmail: userEmail || 'operacao@capricorniocoffees.com.br',
        endpoint: subscription?.endpoint || 'web-notification-native-granted',
        userAgent: navigator.userAgent,
        platform: navigator.platform,
        createdAt: new Date().toISOString(),
        ativo: true
      };

      await saveCollectionDocToTurso('user_push_subscriptions', userDocId, subscriptionPayload);
      console.log('[Push] Subscrição registrada com sucesso.');
    } catch (e) {
      console.warn('[Push] Aviso ao registrar subscrição (notificações locais ativas):', e);
    }
  }
}

export const pushNotificationService = new PushNotificationService();

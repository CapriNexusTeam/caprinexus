// src/services/updateCheckerService.ts
// Monitoramento ativo e detecção em tempo real de novas versões publicadas no sistema

import { TALOS_BUILD_ID } from '../version';

export interface RemoteVersionInfo {
  version: string;
  buildId: string;
  buildTime: string;
  description?: string;
}

type UpdateListener = (info: RemoteVersionInfo) => void;

class UpdateCheckerService {
  private listeners: Set<UpdateListener> = new Set();
  private checkIntervalId: any = null;
  private hasDetectedUpdate: boolean = false;
  private detectedVersionInfo: RemoteVersionInfo | null = null;

  constructor() {
    this.init();
  }

  private init() {
    if (typeof window === 'undefined') return;

    // 1. Verificação inicial após 5 segundos da inicialização da página
    setTimeout(() => {
      this.checkForUpdates();
    }, 5000);

    // 2. Verificação periódica a cada 60 segundos
    this.checkIntervalId = setInterval(() => {
      this.checkForUpdates();
    }, 60000);

    // 3. Verificação ao focar na aba do navegador ou quando a página volta a ficar visível
    window.addEventListener('focus', () => this.checkForUpdates());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.checkForUpdates();
      }
    });

    // 4. Integração com Service Worker updatefound
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then((reg) => {
        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                this.triggerUpdate({
                  version: 'Nova Versão PWA',
                  buildId: 'SW-UPDATE',
                  buildTime: new Date().toISOString(),
                  description: 'Novo pacote de recursos baixado pelo Service Worker.'
                });
              }
            });
          }
        });
      }).catch(() => {});
    }
  }

  public subscribe(listener: UpdateListener): () => void {
    this.listeners.add(listener);
    if (this.hasDetectedUpdate && this.detectedVersionInfo) {
      listener(this.detectedVersionInfo);
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  public async checkForUpdates(): Promise<boolean> {
    if (this.hasDetectedUpdate) return true;

    try {
      // Busca version.json com timestamp para impedir qualquer cache de CDN/navegador
      const response = await fetch(`/version.json?_t=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache'
        }
      });

      if (!response.ok) return false;

      const remoteInfo: RemoteVersionInfo = await response.json();

      if (remoteInfo.buildId && remoteInfo.buildId !== TALOS_BUILD_ID) {
        console.log(`[UpdateChecker] 🚀 Nova versão detectada! Local: ${TALOS_BUILD_ID} -> Remota: ${remoteInfo.buildId}`);
        this.triggerUpdate(remoteInfo);
        return true;
      }
    } catch (err) {
      // Ignora erros de rede silenciosamente
    }

    return false;
  }

  private triggerUpdate(info: RemoteVersionInfo) {
    this.hasDetectedUpdate = true;
    this.detectedVersionInfo = info;
    this.listeners.forEach((listener) => {
      try {
        listener(info);
      } catch (e) {
        console.error('[UpdateChecker] Erro no listener:', e);
      }
    });
    window.dispatchEvent(new CustomEvent('talos_update_available', { detail: info }));
  }

  /**
   * Limpa integralmente caches, service workers e força reload da aplicação na nova versão
   */
  public async forceUpdateAndReload(): Promise<void> {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        for (const reg of regs) {
          if (reg.waiting) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
          await reg.unregister();
        }
      }
    } catch (e) {
      console.warn('[UpdateChecker] Erro ao purgar cache:', e);
    }

    // Recarrega compulsoriamente a página
    window.location.reload();
  }
}

export const updateCheckerService = new UpdateCheckerService();

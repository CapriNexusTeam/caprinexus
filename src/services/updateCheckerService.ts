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
  private lastActivityCheck: number = 0;

  constructor() {
    this.init();
  }

  private init() {
    if (typeof window === 'undefined') return;

    // 1. Verificação inicial após 4 segundos da inicialização da página
    setTimeout(() => {
      this.checkForUpdates();
    }, 4000);

    // 2. Verificação periódica a cada 30 segundos (alta frequência para atualização em tempo real)
    this.checkIntervalId = setInterval(() => {
      this.checkForUpdates();
    }, 30000);

    // 3. Verificação ao focar na aba do navegador ou quando a página volta a ficar visível
    window.addEventListener('focus', () => this.checkForUpdates());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.checkForUpdates();
      }
    });

    // 4. Verificação em interação do usuário (throttled a cada 60s)
    const handleUserActivity = () => {
      const now = Date.now();
      if (now - this.lastActivityCheck > 60000) {
        this.lastActivityCheck = now;
        this.checkForUpdates();
      }
    };
    window.addEventListener('pointerdown', handleUserActivity, { passive: true });
    window.addEventListener('keydown', handleUserActivity, { passive: true });

    // 5. Interceptação de vite:preloadError nativo do Vite (disparado quando novo deploy altera hashes de chunks)
    window.addEventListener('vite:preloadError', (event: any) => {
      console.warn('[UpdateChecker] Evento vite:preloadError interceptado:', event);
      if (event && typeof event.preventDefault === 'function') {
        event.preventDefault();
      }
      this.handleChunkLoadFailure('vite:preloadError');
    });

    // 6. Interceptação global de unhandledrejection para capturar dynamic imports que falham por hash desatualizado
    window.addEventListener('unhandledrejection', (event: PromiseRejectionEvent) => {
      const reason = event?.reason;
      const msg = String(reason?.message || reason || '');
      if (
        msg.includes('Failed to fetch dynamically imported module') ||
        msg.includes('Importing a module script failed') ||
        msg.includes('error loading dynamically imported module') ||
        msg.includes('Loading chunk') ||
        reason?.name === 'ChunkLoadError'
      ) {
        console.warn('[UpdateChecker] Falha de import dinâmico capturada via unhandledrejection:', reason);
        if (typeof event.preventDefault === 'function') {
          event.preventDefault();
        }
        this.handleChunkLoadFailure('unhandledrejection');
      }
    });

    // 7. Integração com Service Worker updatefound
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
                  description: 'Novo pacote de recursos instalado. Clique em Atualizar para sincronizar.'
                });
              }
            });
          }
        });
      }).catch(() => {});
    }
  }

  /**
   * Tratamento inteligente e auto-recuperação de erros de chunks desatualizados
   */
  public handleChunkLoadFailure(source: string = 'unknown') {
    const storageKey = 'talos_last_chunk_autoreload';
    const lastReload = sessionStorage.getItem(storageKey);
    const now = Date.now();

    // Se não recarregou nos últimos 15 segundos, executa auto-recuperação silenciosa imediata
    if (!lastReload || now - Number(lastReload) > 15000) {
      console.log(`[UpdateChecker] Auto-recuperando aplicação após alteração de versão (${source})...`);
      try {
        sessionStorage.setItem(storageKey, String(now));
      } catch (_) {}
      this.forceUpdateAndReload();
    } else {
      // Se já recarregou recentemente e ainda assim houve falha, exibe o popup proeminente com botão
      this.triggerUpdate({
        version: 'Nova Versão Publicada',
        buildId: 'CHUNK-UPDATE',
        buildTime: new Date().toISOString(),
        description: 'Uma nova versão do TALOS foi publicada no servidor. Atualize o sistema para acessar os novos módulos.'
      });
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

  public triggerUpdate(info: RemoteVersionInfo) {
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

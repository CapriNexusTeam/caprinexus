// src/services/updateCheckerService.ts
// Monitoramento ativo, detecção em tempo real e controle manual oficial de atualizações do CAPRI NEXUS.
// REGRA DO SISTEMA: Separação absoluta entre dados de runtime e atualização de versão do aplicativo.
// A nova versão JAMAIS deve ser aplicada automaticamente ao abrir navegador, aba, PWA ou recarregar página.
// O botão ATUALIZAR é o único gatilho para autorizar a nova versão.

import { TALOS_BUILD_ID } from '../version';

export type UpdateState =
  | 'SISTEMA_ATUALIZADO'
  | 'ATUALIZACAO_DISPONIVEL'
  | 'APLICANDO_ATUALIZACAO'
  | 'ATUALIZACAO_CONCLUIDA'
  | 'ERRO_AO_ATUALIZAR';

export interface RemoteVersionInfo {
  version: string;
  buildId: string;
  buildTime: string;
  description?: string;
}

export interface UpdateStatusPayload {
  state: UpdateState;
  currentVersion: string;
  availableVersion?: string;
  versionInfo: RemoteVersionInfo | null;
  hasWaitingWorker: boolean;
}

type UpdateListener = (status: UpdateStatusPayload) => void;

class UpdateCheckerService {
  private listeners: Set<UpdateListener> = new Set();
  private checkIntervalId: any = null;
  private currentState: UpdateState = 'SISTEMA_ATUALIZADO';
  private detectedVersionInfo: RemoteVersionInfo | null = null;
  private lastActivityCheck: number = 0;
  private waitingWorker: ServiceWorker | null = null;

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

    // 5. Interceptação de vite:preloadError nativo do Vite (novo deploy alterou hashes de chunks)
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

    // 7. Integração estrita com ciclo de vida do Service Worker (espera em WAITING)
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then((reg) => {
        // Se já existir um worker esperando (waiting), ele é preservado sem ativação automática
        if (reg.waiting) {
          this.waitingWorker = reg.waiting;
          this.triggerUpdate({
            version: 'Nova Versão PWA',
            buildId: 'SW-WAITING',
            buildTime: new Date().toISOString(),
            description: 'Novo pacote do aplicativo pronto. Clique em Atualizar para aplicar.'
          });
        }

        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              // Quando o novo worker terminar a instalação, ele entra em 'installed' / waiting
              // REGRA FUNDAMENTAL: Não chamar skipWaiting()! Apenas notificar a interface.
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                this.waitingWorker = newWorker;
                this.triggerUpdate({
                  version: 'Nova Versão PWA',
                  buildId: 'SW-UPDATE',
                  buildTime: new Date().toISOString(),
                  description: 'Novo pacote de recursos disponível. Clique em Atualizar para sincronizar.'
                });
              }
            });
          }
        });
      }).catch(() => { });
    }
  }

  /**
   * Tratamento de erros de chunks desatualizados:
   * REGRA DO SISTEMA: Não recarregar a interface automaticamente.
   * O sistema exibe o aviso com ação explícita para o operador decidir quando atualizar.
   */
  public handleChunkLoadFailure(source: string = 'unknown') {
    console.warn(`[UpdateChecker] Módulo com hash desatualizado detectado (${source}). Notificando operador para atualização explícita.`);
    this.triggerUpdate({
      version: 'Nova Versão Publicada',
      buildId: 'CHUNK-UPDATE',
      buildTime: new Date().toISOString(),
      description: 'Uma nova versão do Caprinexus está disponível no servidor. Atualize quando desejar para carregar os novos módulos.'
    });
  }

  public subscribe(listener: UpdateListener): () => void {
    this.listeners.add(listener);
    // Notifica imediatamente o ouvinte sobre o estado atual
    try {
      listener(this.getStatusPayload());
    } catch (_) { }
    return () => {
      this.listeners.delete(listener);
    };
  }

  public get state(): UpdateState {
    return this.currentState;
  }

  public get isUpdateAvailable(): boolean {
    return this.currentState === 'ATUALIZACAO_DISPONIVEL';
  }

  public get currentVersion(): string {
    return TALOS_BUILD_ID;
  }

  public get availableVersion(): string {
    return this.detectedVersionInfo?.buildId || this.detectedVersionInfo?.version || TALOS_BUILD_ID;
  }

  public get versionInfo(): RemoteVersionInfo | null {
    return this.detectedVersionInfo;
  }

  public getStatusPayload(): UpdateStatusPayload {
    return {
      state: this.currentState,
      currentVersion: this.currentVersion,
      availableVersion: this.availableVersion,
      versionInfo: this.detectedVersionInfo,
      hasWaitingWorker: Boolean(this.waitingWorker)
    };
  }

  private notifyListeners() {
    const payload = this.getStatusPayload();
    this.listeners.forEach((listener) => {
      try {
        listener(payload);
      } catch (e) {
        console.error('[UpdateChecker] Erro no listener:', e);
      }
    });
  }

  public async checkForUpdates(): Promise<boolean> {
    // Se já estiver aplicando a atualização, não interrompe
    if (this.currentState === 'APLICANDO_ATUALIZACAO') return true;

    let waitingRegWorker: ServiceWorker | null = null;

    // 1. Solicita verificação de novo sw.js e inspeciona workers em espera sem curto-circuitar /version.json
    if ('serviceWorker' in navigator) {
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((reg) => reg.update().catch(() => { })));
        for (const reg of regs) {
          if (reg.waiting) {
            waitingRegWorker = reg.waiting;
            this.waitingWorker = reg.waiting;
            break;
          }
        }
      } catch (_) { }
    }

    // 2. Consulta o version.json do servidor com no-cache
    try {
      const response = await fetch(`/version.json?_t=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          Pragma: 'no-cache'
        }
      });

      if (response.ok) {
        const remoteInfo: RemoteVersionInfo = await response.json();

        if (remoteInfo.buildId && remoteInfo.buildId !== TALOS_BUILD_ID) {
          console.log(`[UpdateChecker] 🚀 Nova versão detectada! Atual: ${TALOS_BUILD_ID} -> Remota: ${remoteInfo.buildId}`);
          this.triggerUpdate(remoteInfo);
          return true;
        }
      }
    } catch (_) {
      // Ignora erros momentâneos de rede sem quebrar a execução
    }

    // 3. Fallback caso exista SW em espera mas version.json ainda não diferenciou (ou offline)
    if (waitingRegWorker) {
      this.triggerUpdate({
        version: 'Nova Versão PWA',
        buildId: 'SW-WAITING',
        buildTime: new Date().toISOString(),
        description: 'Nova versão instalada e aguardando confirmação.'
      });
      return true;
    }

    return false;
  }

  public triggerUpdate(info: RemoteVersionInfo) {
    this.currentState = 'ATUALIZACAO_DISPONIVEL';
    this.detectedVersionInfo = info;
    this.notifyListeners();

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('talos_update_available', { detail: info }));
    }
  }

  /**
   * Gatilho oficial e exclusivo de ativação da nova versão.
   * Acionado apenas pelo clique do operador no botão ATUALIZAR.
   */
  public async applyUpdateAndActivate(options?: {
    confirmUnsavedPrompt?: () => Promise<boolean> | boolean;
  }): Promise<void> {
    // 1. Verificação de alterações não salvas antes de prosseguir
    if (options?.confirmUnsavedPrompt) {
      const proceed = await options.confirmUnsavedPrompt();
      if (!proceed) {
        console.log('[UpdateChecker] Atualização adiada pelo operador para preservar dados não salvos.');
        return;
      }
    }

    this.currentState = 'APLICANDO_ATUALIZACAO';
    this.notifyListeners();

    try {
      // 2. Autoriza o novo Service Worker a assumir controle (SKIP_WAITING explícito)
      // Coordena via flag global para evitar reload duplo do listener controllerchange em main.tsx
      if (typeof window !== 'undefined') {
        (window as any).__CAPRI_APPLYING_UPDATE__ = true;
      }

      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        let hasWaitingOrInstalling = false;

        const waitForController = navigator.serviceWorker.controller
          ? new Promise<void>((resolve) => {
            let settled = false;
            const onControllerChange = () => {
              if (!settled) {
                settled = true;
                navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
                resolve();
              }
            };
            navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
            setTimeout(() => {
              if (!settled) {
                settled = true;
                navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
                resolve();
              }
            }, 1200);
          })
          : Promise.resolve();

        for (const reg of regs) {
          if (reg.waiting) {
            hasWaitingOrInstalling = true;
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
          if (reg.installing) {
            hasWaitingOrInstalling = true;
            reg.installing.postMessage({ type: 'SKIP_WAITING' });
          }
        }

        if (hasWaitingOrInstalling) {
          await waitForController;
        }
      }

      // 3. Expurga caches de assets antigos da aplicação
      if ('caches' in window) {
        try {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        } catch (cacheErr) {
          console.warn('[UpdateChecker] Aviso ao limpar caches:', cacheErr);
        }
      }

      this.currentState = 'ATUALIZACAO_CONCLUIDA';
      this.notifyListeners();

      // 4. Aguarda breve intervalo para finalização da escrita e recarrega de forma controlada com cache-busting
      await new Promise((resolve) => setTimeout(resolve, 250));
      try {
        const currentUrl = new URL(window.location.href);
        currentUrl.searchParams.set('_v', Date.now().toString());
        window.location.replace(currentUrl.toString());
      } catch (_) {
        window.location.reload();
      }
    } catch (err) {
      console.error('[UpdateChecker] Erro ao aplicar atualização:', err);
      this.currentState = 'ERRO_AO_ATUALIZAR';
      this.notifyListeners();
    }
  }

  /**
   * Mantido para compatibilidade retroativa com ErrorBoundary
   */
  public async forceUpdateAndReload(): Promise<void> {
    return this.applyUpdateAndActivate();
  }
}

export const updateCheckerService = new UpdateCheckerService();

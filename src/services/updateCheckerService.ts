// src/services/updateCheckerService.ts
// Monitoramento ativo, detecção em tempo real e atualização 100% SILENCIOSA E AUTOMÁTICA do CAPRI NEXUS.
// REGRA DO SISTEMA: Atualização transparente sem popups, banners ou botões manuais de confirmação.
// A nova versão é aplicada automaticamente em background ou na próxima navegação de rota,
// preservando os dados caso o operador esteja preenchendo formulários na tela.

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
  private pendingUpdate: RemoteVersionInfo | null = null;
  private isApplying: boolean = false;

  constructor() {
    this.init();
  }

  private init() {
    if (typeof window === 'undefined') return;

    // 1. Verificação inicial após 4 segundos da inicialização da página
    setTimeout(() => {
      this.checkForUpdates();
    }, 4000);

    // 2. Verificação periódica a cada 30 segundos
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

    // 5. Interceptação de eventos de navegação para aplicar atualização pendente de forma transparente
    window.addEventListener('talos_navigation_change', () => this.onNavigationChange());
    window.addEventListener('popstate', () => this.onNavigationChange());

    // 6. Interceptação de vite:preloadError nativo do Vite (novo deploy alterou hashes de chunks)
    window.addEventListener('vite:preloadError', (event: any) => {
      console.warn('[UpdateChecker] Evento vite:preloadError interceptado:', event);
      if (event && typeof event.preventDefault === 'function') {
        event.preventDefault();
      }
      this.handleChunkLoadFailure('vite:preloadError');
    });

    // 7. Interceptação global de unhandledrejection para capturar dynamic imports que falham por hash desatualizado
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

    // 8. Integração automática com o ciclo de vida do Service Worker (ativação imediata em background)
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then((reg) => {
        // Se houver worker em waiting, envia SKIP_WAITING imediatamente
        if (reg.waiting) {
          this.waitingWorker = reg.waiting;
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          this.handleUpdateAvailable({
            version: 'Nova Versão PWA',
            buildId: 'SW-WAITING',
            buildTime: new Date().toISOString()
          });
        }

        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed') {
                this.waitingWorker = newWorker;
                newWorker.postMessage({ type: 'SKIP_WAITING' });
                this.handleUpdateAvailable({
                  version: 'Nova Versão PWA',
                  buildId: 'SW-UPDATE',
                  buildTime: new Date().toISOString()
                });
              }
            });
          }
        });
      }).catch(() => { });
    }
  }

  public isPresentationModeActive(): boolean {
    try {
      return typeof document !== 'undefined' && document.body?.dataset?.presentationMode === 'true';
    } catch (_) {
      return false;
    }
  }

  /**
   * Verifica se o usuário está ativamente preenchendo campos de formulário, com modal aberto ou no Modo Apresentação
   */
  public isUserInteractingWithForm(): boolean {
    try {
      if (typeof document === 'undefined') return false;
      if (this.isPresentationModeActive()) {
        return true;
      }
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT') &&
        (activeEl as HTMLInputElement).type !== 'button' &&
        (activeEl as HTMLInputElement).type !== 'submit'
      ) {
        return true;
      }
      // Se houver um modal interativo aberto no momento
      const hasOpenModal = Boolean(
        document.querySelector('[role="dialog"]') ||
        document.querySelector('.fixed.inset-0.z-50')
      );
      if (hasOpenModal) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  /**
   * Trata detecção de nova versão: aplica de imediato se o operador estiver ocioso,
   * ou enfileira para a próxima troca de tela caso esteja editando um formulário.
   */
  public handleUpdateAvailable(info: RemoteVersionInfo) {
    this.currentState = 'ATUALIZACAO_DISPONIVEL';
    this.detectedVersionInfo = info;
    this.pendingUpdate = info;
    this.notifyListeners();

    if (!this.isUserInteractingWithForm()) {
      // Aplicação 100% silenciosa e automática
      this.applyUpdateSilently();
    } else {
      console.log('[UpdateChecker] Nova versão detectada em segundo plano. Aplicação postergada até a próxima navegação para não interromper a edição.');
    }
  }

  /**
   * Chamado quando o usuário troca de rota/tela ou aba no sistema
   */
  public onNavigationChange() {
    if (this.isPresentationModeActive()) {
      return;
    }
    if (this.pendingUpdate || this.currentState === 'ATUALIZACAO_DISPONIVEL') {
      this.applyUpdateSilently();
    } else {
      this.checkForUpdates().then((hasUpdate) => {
        if (hasUpdate && !this.isUserInteractingWithForm()) {
          this.applyUpdateSilently();
        }
      }).catch(() => {});
    }
  }

  /**
   * Tratamento de erros de chunks desatualizados (quando um arquivo JS antigo é removido no servidor)
   */
  public handleChunkLoadFailure(source: string = 'unknown') {
    console.warn(`[UpdateChecker] Módulo com hash desatualizado detectado (${source}). Aplicando atualização automática imediatamente.`);
    this.applyUpdateSilently(true);
  }

  public subscribe(listener: UpdateListener): () => void {
    this.listeners.add(listener);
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
    return this.currentState === 'ATUALIZACAO_DISPONIVEL' || Boolean(this.pendingUpdate);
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
    if (this.isApplying) return true;

    let waitingRegWorker: ServiceWorker | null = null;

    // 1. Verifica Service Worker
    if ('serviceWorker' in navigator) {
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((reg) => reg.update().catch(() => { })));
        for (const reg of regs) {
          if (reg.waiting) {
            waitingRegWorker = reg.waiting;
            this.waitingWorker = reg.waiting;
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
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
          this.handleUpdateAvailable(remoteInfo);
          return true;
        }
      }
    } catch (_) {
      // Ignora falhas pontuais de rede sem exibir erros
    }

    // 3. Fallback caso exista SW em espera
    if (waitingRegWorker) {
      this.handleUpdateAvailable({
        version: 'Nova Versão PWA',
        buildId: 'SW-WAITING',
        buildTime: new Date().toISOString()
      });
      return true;
    }

    return false;
  }

  /**
   * Aplicação 100% silenciosa e automática da nova versão
   */
  public async applyUpdateSilently(forceImmediate: boolean = false): Promise<void> {
    if (this.isApplying) return;

    if (this.isPresentationModeActive()) {
      console.log('[UpdateChecker] Modo Apresentação ativo: reload automático bloqueado e atualização adiada.');
      return;
    }

    if (!forceImmediate && this.isUserInteractingWithForm()) {
      return;
    }

    this.isApplying = true;
    this.currentState = 'APLICANDO_ATUALIZACAO';
    this.notifyListeners();

    try {
      if (typeof window !== 'undefined') {
        (window as any).__CAPRI_APPLYING_UPDATE__ = true;
      }

      // Envia SKIP_WAITING a todos os Service Workers registrados
      if ('serviceWorker' in navigator) {
        try {
          const regs = await navigator.serviceWorker.getRegistrations();
          for (const reg of regs) {
            if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            if (reg.installing) reg.installing.postMessage({ type: 'SKIP_WAITING' });
          }
        } catch (_) {}
      }

      // Expurga caches de assets legados
      if (typeof window !== 'undefined' && 'caches' in window) {
        try {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        } catch (_) {}
      }

      this.currentState = 'ATUALIZACAO_CONCLUIDA';
      this.notifyListeners();

      // Recarrega silenciosamente com cache-busting
      await new Promise((resolve) => setTimeout(resolve, 200));
      if (typeof window !== 'undefined') {
        try {
          const currentUrl = new URL(window.location.href);
          currentUrl.searchParams.set('_v', Date.now().toString());
          window.location.replace(currentUrl.toString());
        } catch (_) {
          window.location.reload();
        }
      }
    } catch (err) {
      console.error('[UpdateChecker] Erro ao aplicar atualização silenciosa:', err);
      this.isApplying = false;
      this.currentState = 'ERRO_AO_ATUALIZAR';
      this.notifyListeners();
    }
  }

  /**
   * Método mantido para compatibilidade retroativa
   */
  public async applyUpdateAndActivate(): Promise<void> {
    return this.applyUpdateSilently(true);
  }

  /**
   * Mantido para compatibilidade retroativa com ErrorBoundary
   */
  public async forceUpdateAndReload(): Promise<void> {
    return this.applyUpdateSilently(true);
  }
}

export const updateCheckerService = new UpdateCheckerService();

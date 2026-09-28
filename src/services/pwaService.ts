// src/services/pwaService.ts - Gerenciador central de instalação e status PWA do TALOS

export type PwaPlatform = 'android' | 'ios' | 'desktop' | 'other';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

type PwaListener = () => void;

class PwaService {
  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private listeners: Set<PwaListener> = new Set();
  private readonly DISMISS_KEY = 'talos_pwa_install_dismissed_v1';

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        this.deferredPrompt = e as BeforeInstallPromptEvent;
        this.notifyListeners();
      });

      window.addEventListener('appinstalled', () => {
        this.deferredPrompt = null;
        try {
          localStorage.setItem(this.DISMISS_KEY, 'installed');
        } catch {}
        this.notifyListeners();
        console.log('[TALOS PWA] Aplicativo instalado com sucesso pelo usuário.');
      });
    }
  }

  public subscribe(listener: PwaListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notifyListeners() {
    this.listeners.forEach(cb => {
      try { cb(); } catch (err) { console.error(err); }
    });
  }

  /**
   * Verifica se a aplicação já está rodando em modo aplicativo instalado (standalone)
   */
  public isStandalone(): boolean {
    if (typeof window === 'undefined') return false;
    const isStandaloneDisplay = window.matchMedia('(display-mode: standalone)').matches;
    const isIOSStandalone = (window.navigator as any).standalone === true;
    return isStandaloneDisplay || isIOSStandalone;
  }

  /**
   * Detecta se o dispositivo é iOS (iPhone/iPad/iPod)
   */
  public isIOS(): boolean {
    if (typeof window === 'undefined') return false;
    const ua = window.navigator.userAgent.toLowerCase();
    return /iphone|ipad|ipod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  /**
   * Detecta se o navegador é Safari
   */
  public isSafari(): boolean {
    if (typeof window === 'undefined') return false;
    const ua = window.navigator.userAgent.toLowerCase();
    return ua.includes('safari') && !ua.includes('chrome') && !ua.includes('crios') && !ua.includes('android');
  }

  /**
   * Retorna a plataforma operacional detectada
   */
  public getPlatform(): PwaPlatform {
    if (this.isIOS()) return 'ios';
    if (typeof window !== 'undefined' && /android/.test(window.navigator.userAgent.toLowerCase())) return 'android';
    return 'desktop';
  }

  /**
   * Indica se a API programática de instalação nativa está pronta para ser disparada
   */
  public canInstallNatively(): boolean {
    return !!this.deferredPrompt;
  }

  /**
   * Determina se o prompt de instalação deve ser apresentado ao usuário
   */
  public shouldShowInstallPrompt(): boolean {
    if (typeof window === 'undefined') return false;
    if (this.isStandalone()) return false;

    try {
      const dismissed = localStorage.getItem(this.DISMISS_KEY);
      if (dismissed === 'installed') return false;
      // Se dispensou recentemente (últimas 48 horas), não incomodar
      if (dismissed) {
        const dismissedTime = parseInt(dismissed, 10);
        if (!isNaN(dismissedTime) && Date.now() - dismissedTime < 48 * 60 * 60 * 1000) {
          return false;
        }
      }
    } catch {}

    // Suporta instalação nativa OU é dispositivo iOS no navegador
    return this.canInstallNatively() || (this.isIOS() && this.isSafari());
  }

  /**
   * Dispara o fluxo nativo de instalação
   */
  public async promptInstall(): Promise<'accepted' | 'dismissed' | 'unsupported'> {
    if (!this.deferredPrompt) {
      return 'unsupported';
    }

    try {
      await this.deferredPrompt.prompt();
      const choice = await this.deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        try {
          localStorage.setItem(this.DISMISS_KEY, 'installed');
        } catch {}
      } else {
        this.dismissPrompt();
      }
      this.deferredPrompt = null;
      this.notifyListeners();
      return choice.outcome;
    } catch (err) {
      console.error('[TALOS PWA] Erro ao disparar prompt de instalação:', err);
      return 'unsupported';
    }
  }

  /**
   * Guarda recusa temporária do usuário
   */
  public dismissPrompt() {
    try {
      localStorage.setItem(this.DISMISS_KEY, Date.now().toString());
    } catch {}
    this.notifyListeners();
  }
}

export const pwaService = new PwaService();

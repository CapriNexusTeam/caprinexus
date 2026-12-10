import React, { ErrorInfo, ReactNode } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { Wrench, RefreshCw, Database } from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import { DataProvider } from './context/DataContext';
import { UIProvider } from './context/UIContext';
import { NotificationProvider } from './context/NotificationContext';
import { HashRouter } from 'react-router-dom';
import { installStorageQuotaGuard, purgeDisposableStorage } from './services/storageQuotaService';

// Garante proteção de cota do localStorage antes de qualquer outro módulo
installStorageQuotaGuard();

import { preloadAllModuleImages } from './services/imagePreloader';

// Preload all background images into browser cache on startup
preloadAllModuleImages();

// Registro oficial do Service Worker do TALOS PWA apenas em produção real (HTTPS fora do ambiente dev)
const isLocalDevHost =
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1' ||
  window.location.hostname.startsWith('10.') ||
  window.location.hostname.startsWith('192.168.') ||
  window.location.port === '3000' ||
  Boolean((import.meta as any).env?.DEV);

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && !isLocalDevHost) {
  let isRefreshing = false;
  // Registra se já existia um controller ativo no momento da carga inicial
  const hadControllerOnLoad = Boolean(navigator.serviceWorker.controller);

  // Recarrega de forma transparente quando o novo Service Worker assumir o controle,
  // adiando se o usuário estiver digitando em formulário ou com modal aberto.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if ((window as any).__CAPRI_APPLYING_UPDATE__) {
      return;
    }
    if (hadControllerOnLoad && !isRefreshing) {
      const activeEl = document.activeElement;
      const isTyping = Boolean(
        activeEl &&
        (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT') &&
        (activeEl as HTMLInputElement).type !== 'button' &&
        (activeEl as HTMLInputElement).type !== 'submit'
      );
      const isPresentationMode = document.body?.dataset?.presentationMode === 'true';
      const hasModal = Boolean(document.querySelector('[role="dialog"], .fixed.inset-0.z-50'));

      if (isPresentationMode || isTyping || hasModal) {
        console.log('[TALOS PWA] Novo Service Worker ativo. Atualização enfileirada para próxima navegação para não interromper a edição ou Modo Apresentação.');
        const handleDeferredReload = () => {
          if (document.body?.dataset?.presentationMode === 'true') {
            return;
          }
          if (!isRefreshing) {
            isRefreshing = true;
            window.location.reload();
          }
        };
        window.addEventListener('talos_navigation_change', handleDeferredReload, { once: true });
        window.addEventListener('popstate', handleDeferredReload, { once: true });
        window.addEventListener('hashchange', handleDeferredReload, { once: true });
        return;
      }

      isRefreshing = true;
      console.log('[TALOS PWA] Novo Service Worker assumiu o controle. Recarregando de forma transparente...');
      window.location.reload();
    }
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' })
      .then((reg) => {
        console.log('[TALOS PWA] Service Worker registrado com sucesso no escopo:', reg.scope);

        // Forçar verificação imediata de atualizações no servidor
        reg.update().catch(() => {});

        // Checar por nova versão periodicamente ao focar na janela
        window.addEventListener('focus', () => {
          reg.update().catch(() => {});
        });

        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed') {
                console.log('[TALOS PWA] Nova versão do Service Worker instalada em segundo plano.');
              }
            });
          }
        });
      })
      .catch((err) => {
        console.warn('[TALOS PWA] Falha ao registrar Service Worker:', err);
      });
  });
}

// --- Error Boundary Component ---
// This component catches errors anywhere in the component tree below it.
interface ErrorBoundaryProps {
  children?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

const isMainChunkError = (error: Error | null): boolean => {
  if (!error) return false;
  const msg = String(error.message || error);
  return (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('Loading chunk') ||
    error.name === 'ChunkLoadError'
  );
};

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
    const errText = String(error?.message || error || '').toLowerCase();
    const isQuotaOrFirestoreCrash =
      errText.includes('quotaexceedederror') ||
      errText.includes('quota') ||
      (errText.includes('firestore') && (errText.includes('assertion failed') || errText.includes('b515') || errText.includes('b615')));

    if (isMainChunkError(error) || isQuotaOrFirestoreCrash) {
      const storageKey = isQuotaOrFirestoreCrash ? 'talos_main_eb_quota_reload' : 'talos_main_eb_chunk_reload';
      const lastReload = sessionStorage.getItem(storageKey);
      const now = Date.now();
      if (!lastReload || now - Number(lastReload) > 10000) {
        try {
          sessionStorage.setItem(storageKey, String(now));
          purgeDisposableStorage();
        } catch (_) {}
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.getRegistrations().then((regs) => {
            regs.forEach((reg) => {
              if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            });
          }).catch(() => {});
        }
        if ('caches' in window) {
          caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k)))).catch(() => {});
        }
        window.location.reload();
      }
    }
  }

  handleReload = async () => {
    try {
      purgeDisposableStorage();
    } catch (_) {}

    if ('serviceWorker' in navigator) {
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        regs.forEach((reg) => {
          if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        });
      } catch (_) {}
    }
    if ('caches' in window) {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      } catch (_) {}
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      const isChunk = isMainChunkError(this.state.error);
      return (
        <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 text-white">
          <div className="bg-slate-900/90 border border-sky-500/40 p-8 rounded-2xl shadow-2xl max-w-md w-full text-center backdrop-blur-xl">
            <div className="w-16 h-16 bg-gradient-to-br from-sky-500 to-blue-600 text-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-sky-500/30">
              <RefreshCw size={30} className={isChunk ? "animate-spin" : ""} />
            </div>
            <h1 className="text-2xl font-bold mb-2 text-white">
              {isChunk ? "Atualização de Versão" : "Ops! Algo deu errado."}
            </h1>
            <p className="text-slate-300 text-sm mb-6">
              {isChunk
                ? "Uma versão atualizada do Caprinexus foi publicada. O sistema precisa recarregar para carregar os recursos mais recentes."
                : "Ocorreu um erro inesperado e a aplicação precisou ser interrompida para segurança."}
            </p>
            {this.state.error && !isChunk && (
              <div className="bg-slate-950 p-3 rounded-lg text-left text-xs font-mono text-red-400 mb-6 overflow-auto max-h-32 border border-red-900/30">
                {this.state.error?.toString()}
              </div>
            )}
            <button
              onClick={this.handleReload}
              className="w-full bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-slate-950 font-black py-3 px-4 rounded-xl flex items-center justify-center transition-all cursor-pointer shadow-lg shadow-sky-500/30"
            >
              <RefreshCw size={18} className="mr-2" />
              {isChunk ? "Atualizar Sistema Agora" : "Recarregar Aplicação"}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

import { wipeAllData, bulkDeleteCollections } from './services/firebaseService';

// Expose wipe utility to window for production testing
(window as any).bulkDeleteCollections = async (collections?: string[]) => {
    return await bulkDeleteCollections(collections);
};

(window as any).wipeDatabase = async () => {
    if (window.confirm("ATENÇÃO: ISSO IRÁ APAGAR TODOS OS REGISTROS DO SISTEMA NO FIREBASE E LOCALSTORAGE.\n\nTem certeza?")) {
        try {
            await wipeAllData();
            localStorage.clear();
            alert("Banco de dados apagado com sucesso! Recarregando...");
            window.location.reload();
        } catch (e) {
            alert('Erro ao apagar dados: ' + e);
        }
    }
};

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <AuthProvider>
        <DataProvider>
          <HashRouter>
            <NotificationProvider>
              <UIProvider>
                <App />
              </UIProvider>
            </NotificationProvider>
          </HashRouter>
        </DataProvider>
      </AuthProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
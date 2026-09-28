import React, { ErrorInfo, ReactNode } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { Wrench, RefreshCw } from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import { DataProvider } from './context/DataContext';
import { UIProvider } from './context/UIContext';
import { NotificationProvider } from './context/NotificationContext';
import { HashRouter } from 'react-router-dom';

import { preloadAllModuleImages } from './services/imagePreloader';

// Preload all background images into browser cache on startup
preloadAllModuleImages();

// Registro oficial do Service Worker do TALOS PWA apenas fora do localhost para não interferir no HMR
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
  let isRefreshing = false;
  // Registra se já existia um controller ativo no momento da carga inicial
  const hadControllerOnLoad = Boolean(navigator.serviceWorker.controller);

  // Recarrega apenas se for uma atualização de versão sobre um controller pré-existente,
  // evitando o duplo load na primeira visita ou primeira instalação do Service Worker.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadControllerOnLoad && !isRefreshing) {
      isRefreshing = true;
      console.log('[TALOS PWA] Novo Service Worker assumiu o controle. Recarregando para aplicar atualizações...');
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
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                console.log('[TALOS PWA] Nova versão disponível detectada. Ativando skipWaiting...');
                newWorker.postMessage({ type: 'SKIP_WAITING' });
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
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 text-slate-800">
          <div className="bg-white p-8 rounded-xl shadow-xl max-w-md w-full text-center border border-slate-200">
            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <Wrench size={32} />
            </div>
            <h1 className="text-2xl font-bold mb-2">Ops! Algo deu errado.</h1>
            <p className="text-slate-500 mb-6">
              Ocorreu um erro inesperado e a aplicação precisou ser interrompida para segurança.
            </p>
            <div className="bg-slate-100 p-3 rounded text-left text-xs font-mono text-slate-600 mb-6 overflow-auto max-h-32">
              {this.state.error?.toString()}
            </div>
            <button
              onClick={() => window.location.reload()}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-lg flex items-center justify-center transition-colors"
            >
              <RefreshCw size={18} className="mr-2" />
              Recarregar Aplicação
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
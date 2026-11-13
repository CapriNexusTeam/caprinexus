// src/components/ErrorBoundary.tsx
import * as React from 'react';
import { ErrorInfo, ReactNode } from 'react';
import { Card, Button } from './ui';
import { AlertTriangle, RotateCcw, RefreshCw, Sparkles, ShieldCheck, Database } from 'lucide-react';
import { updateCheckerService } from '../services/updateCheckerService';
import { purgeDisposableStorage } from '../services/storageQuotaService';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  isReloading: boolean;
}

const isChunkLoadError = (error: Error | null): boolean => {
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

const isStorageQuotaError = (error: Error | null): boolean => {
  if (!error) return false;
  const msg = String(error.message || error);
  return (
    msg.includes('QuotaExceededError') ||
    msg.includes('exceeded the quota') ||
    msg.includes('firestore_mutations_') ||
    (msg.includes('FIRESTORE') && msg.includes('INTERNAL ASSERTION FAILED'))
  );
};

class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      isReloading: false
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, isReloading: false };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ErrorBoundary] Erro capturado:', error, errorInfo);

    if (isChunkLoadError(error)) {
      console.warn('[ErrorBoundary] Chunk desatualizado detectado. Operador deve confirmar atualização.');
    } else if (isStorageQuotaError(error)) {
      console.warn('[ErrorBoundary] Quota de armazenamento excedida. Executando purga de emergência.');
      try {
        purgeDisposableStorage();
      } catch (_) {}
    }
  }

  private handleReset = () => {
    try {
      purgeDisposableStorage();
    } catch (_) {}
    this.setState({ hasError: false, error: null, isReloading: false });
    window.location.reload();
  };

  private handleStorageRecover = () => {
    this.setState({ isReloading: true });
    try {
      purgeDisposableStorage();
    } catch (_) {}
    window.location.reload();
  };

  private handleUpdateNow = async () => {
    this.setState({ isReloading: true });
    await updateCheckerService.forceUpdateAndReload();
  };

  public render() {
    if (this.state.hasError) {
      const isChunkError = isChunkLoadError(this.state.error);
      const isQuotaError = isStorageQuotaError(this.state.error);

      // Card customizado para Atualização de Versão / Chunks
      if (isChunkError) {
        return (
          <div className="min-h-[420px] flex items-center justify-center p-6">
            <div className="relative overflow-hidden rounded-2xl bg-slate-900/95 text-white max-w-lg w-full p-8 border border-sky-500/40 shadow-2xl shadow-sky-950/80 backdrop-blur-xl text-center space-y-6">
              <div className="w-16 h-16 bg-gradient-to-br from-sky-500 to-blue-600 rounded-2xl flex items-center justify-center text-white mx-auto shadow-lg shadow-sky-500/30 ring-2 ring-sky-300/30">
                <RefreshCw size={30} className={this.state.isReloading ? "animate-spin" : "animate-[spin_8s_linear_infinite]"} />
              </div>

              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-sky-500/20 text-sky-300 border border-sky-500/30 mb-2">
                  <Sparkles size={13} />
                  Nova Versão do Sistema Disponível
                </div>
                <h2 className="text-2xl font-black text-white tracking-tight">
                  Atualização Publicada no Servidor
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed max-w-md mx-auto">
                  Uma nova versão do Caprinexus foi publicada com melhorias e correções nos módulos.
                  Seus dados continuam 100% seguros. Clique abaixo para carregar a versão mais recente.
                </p>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center items-center">
                <button
                  type="button"
                  onClick={this.handleUpdateNow}
                  disabled={this.state.isReloading}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-sky-500/30 transition-all transform active:scale-95 cursor-pointer disabled:opacity-70"
                >
                  <RefreshCw size={16} className={this.state.isReloading ? "animate-spin" : ""} />
                  {this.state.isReloading ? "Sincronizando Nova Versão..." : "Atualizar Sistema Agora"}
                </button>
              </div>

              <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400">
                <ShieldCheck size={14} className="text-emerald-400" />
                <span>Atualização automática e segura do Caprinexus</span>
              </div>
            </div>
          </div>
        );
      }

      // Card customizado para Erro de Cota de Armazenamento Local / Firestore
      if (isQuotaError) {
        return (
          <div className="min-h-[420px] flex items-center justify-center p-6">
            <div className="relative overflow-hidden rounded-2xl bg-slate-900/95 text-white max-w-lg w-full p-8 border border-amber-500/40 shadow-2xl shadow-amber-950/80 backdrop-blur-xl text-center space-y-6">
              <div className="w-16 h-16 bg-gradient-to-br from-amber-500 to-orange-600 rounded-2xl flex items-center justify-center text-white mx-auto shadow-lg shadow-amber-500/30 ring-2 ring-amber-300/30">
                <Database size={30} className={this.state.isReloading ? "animate-spin" : ""} />
              </div>

              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30 mb-2">
                  <ShieldCheck size={13} />
                  Memória Temporária Otimizada
                </div>
                <h2 className="text-2xl font-black text-white tracking-tight">
                  Armazenamento Local Saturado
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed max-w-md mx-auto">
                  O navegador atingiu a cota de memória local de sincronização. Seus dados cadastrados na nuvem continuam 100% preservados e seguros.
                </p>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center items-center">
                <button
                  type="button"
                  onClick={this.handleStorageRecover}
                  disabled={this.state.isReloading}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/30 transition-all transform active:scale-95 cursor-pointer disabled:opacity-70"
                >
                  <RotateCcw size={16} className={this.state.isReloading ? "animate-spin" : ""} />
                  {this.state.isReloading ? "Restaurando Acesso..." : "Liberar Memória e Restaurar Sistema"}
                </button>
              </div>

              <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400">
                <ShieldCheck size={14} className="text-emerald-400" />
                <span>Restauração automática e segura sem perda de dados</span>
              </div>
            </div>
          </div>
        );
      }

      // Card padrão para outros erros não relacionados a versões
      return (
        <div className="min-h-[400px] flex items-center justify-center p-6">
          <Card className="max-w-md w-full p-8 text-center space-y-6 shadow-xl border-red-100 dark:border-red-900/30">
            <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center text-red-600 dark:text-red-400 mx-auto">
              <AlertTriangle size={32} />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Algo deu errado</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Ocorreu um erro inesperado nesta parte do sistema.
              </p>
              {this.state.error && (
                <div className="mt-4 p-3 bg-slate-50 dark:bg-slate-950 rounded-lg text-xs font-mono text-red-500 dark:text-red-400 text-left overflow-auto max-h-32">
                  {this.state.error.toString()}
                </div>
              )}
            </div>
            <Button onClick={this.handleReset} className="w-full">
              <RotateCcw size={18} className="mr-2" />
              Recarregar Sistema
            </Button>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;

import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ModuleErrorBoundaryProps {
  moduleName?: string;
  children: React.ReactNode;
}

interface ModuleErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Isola falhas de renderização em um módulo específico para evitar que o sistema inteiro caia.
 */
export class ModuleErrorBoundary extends React.Component<ModuleErrorBoundaryProps, ModuleErrorBoundaryState> {
  constructor(props: ModuleErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ModuleErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erro inesperado ao carregar este módulo.'
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(`[ModuleErrorBoundary:${this.props.moduleName || 'modulo'}]`, error, info);
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 max-w-2xl mx-auto my-10 rounded-2xl border border-rose-500/30 bg-white dark:bg-slate-900 shadow-lg text-slate-800 dark:text-slate-100">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-rose-500/10 text-rose-500 shrink-0">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-lg font-semibold">
                Não foi possível exibir {this.props.moduleName || 'este módulo'}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                O restante do Caprinexus continua funcionando normalmente. Você pode tentar recarregar este módulo abaixo.
              </p>
              {this.state.errorMessage && (
                <p className="mt-2 text-xs font-mono text-rose-600 dark:text-rose-400 break-words">
                  {this.state.errorMessage}
                </p>
              )}
              <button
                type="button"
                onClick={this.handleRetry}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium hover:opacity-90 transition-opacity"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Tentar novamente
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

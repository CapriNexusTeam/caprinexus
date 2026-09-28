
import * as React from 'react';
import { ErrorInfo, ReactNode } from 'react';
import { Card, Button } from './ui';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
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

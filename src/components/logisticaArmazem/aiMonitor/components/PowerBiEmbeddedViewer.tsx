// src/components/logisticaArmazem/aiMonitor/components/PowerBiEmbeddedViewer.tsx
import React, { useState } from 'react';
import { 
  BarChart2, 
  ExternalLink, 
  Maximize2, 
  Minimize2, 
  RefreshCw, 
  Settings, 
  ChevronDown, 
  ChevronUp,
  ShieldCheck
} from 'lucide-react';

interface PowerBiEmbeddedViewerProps {
  linkPowerBi: string;
  onOpenConfig: () => void;
  ultimaAtualizacao?: string;
}

export const PowerBiEmbeddedViewer: React.FC<PowerBiEmbeddedViewerProps> = ({
  linkPowerBi,
  onOpenConfig,
  ultimaAtualizacao
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [iframeKey, setIframeKey] = useState<number>(Date.now());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const handleRefreshIframe = () => {
    setIsLoading(true);
    setIframeKey(Date.now());
    setTimeout(() => setIsLoading(false), 1200);
  };

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  return (
    <div className={`transition-all duration-300 ${
      isFullscreen 
        ? 'fixed inset-4 z-50 bg-slate-900/95 backdrop-blur-md rounded-2xl shadow-2xl border border-indigo-500/30 p-4 flex flex-col' 
        : 'bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-lg overflow-hidden'
    }`}>
      {/* Header da Barra de Ferramentas do Power BI */}
      <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/60 dark:border-slate-800/60 bg-gradient-to-r from-slate-50/70 via-indigo-50/30 to-purple-50/20 dark:from-slate-900/90 dark:via-indigo-950/20 dark:to-purple-950/10">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-600 text-white shadow-md shadow-amber-500/20">
            <BarChart2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
                Painel Integrado Power BI
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800/50">
                  <ShieldCheck className="w-3 h-3" /> Live Feed
                </span>
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-md">
              {linkPowerBi ? linkPowerBi : 'Nenhum link do Power BI configurado'}
            </p>
          </div>
        </div>

        {/* Controles do Visualizador */}
        <div className="flex items-center gap-2">
          {ultimaAtualizacao && (
            <span className="hidden sm:inline-block text-[11px] font-medium text-slate-400 dark:text-slate-500 mr-2">
              Sync: {new Date(ultimaAtualizacao).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}

          <button
            onClick={handleRefreshIframe}
            disabled={isLoading}
            className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
            title="Recarregar Dashboard Power BI"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-indigo-500' : ''}`} />
          </button>

          <button
            onClick={() => window.open(linkPowerBi, '_blank')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors shadow-sm"
            title="Abrir no Power BI Web (Nova Aba)"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Abrir Externo</span>
          </button>

          <button
            onClick={toggleFullscreen}
            className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
            title={isFullscreen ? 'Reduzir tamanho' : 'Expandir tela inteira'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            onClick={onOpenConfig}
            className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
            title="Configurar Link e Parâmetros"
          >
            <Settings className="w-4 h-4" />
          </button>

          {!isFullscreen && (
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={isExpanded ? 'Recolher Painel' : 'Expandir Painel'}
            >
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* Conteúdo do Iframe */}
      {isExpanded && (
        <div className={`relative w-full ${isFullscreen ? 'flex-1 min-h-0' : 'h-[580px] sm:h-[680px] lg:h-[750px]'} bg-slate-950`}>
          {linkPowerBi ? (
            <iframe
              key={iframeKey}
              src={linkPowerBi}
              title="Power BI Logística Dashboard"
              className="w-full h-full border-0"
              allowFullScreen
              sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-center p-8 bg-slate-900 text-slate-300">
              <BarChart2 className="w-16 h-16 text-slate-600 mb-4 stroke-1" />
              <h4 className="text-lg font-semibold text-white mb-1">Nenhum Link do Power BI Cadastrado</h4>
              <p className="text-sm text-slate-400 max-w-md mb-6">
                Informe a URL pública de incorporação (Publish to Web) do seu dashboard nas configurações para habilitar o monitoramento visual.
              </p>
              <button
                onClick={onOpenConfig}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-semibold transition-colors shadow-lg shadow-indigo-500/20"
              >
                Configurar Link Agora
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

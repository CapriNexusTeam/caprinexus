// src/components/logisticaArmazem/aiMonitor/components/PowerBiActiveSourceBar.tsx
// Barra Corporativa de Fonte Ativa com status de integração Microsoft 365 e Power BI REST API

import React from 'react';
import { 
  Server, 
  Layers, 
  FileSpreadsheet, 
  Trash2, 
  RefreshCw, 
  ShieldCheck, 
  History,
  ExternalLink,
  Sparkles
} from 'lucide-react';
import { FonteDadosPowerBi } from '../types';

interface PowerBiActiveSourceBarProps {
  fonteDados?: FonteDadosPowerBi;
  totalContratos: number;
  onAbrirConexaoMicrosoft: () => void;
  onAbrirAuditoria: () => void;
  onSincronizarAgora: () => void;
  onLimparDados: () => void;
  isSincronizando?: boolean;
}

export const PowerBiActiveSourceBar: React.FC<PowerBiActiveSourceBarProps> = ({
  fonteDados,
  totalContratos,
  onAbrirConexaoMicrosoft,
  onAbrirAuditoria,
  onSincronizarAgora,
  onLimparDados,
  isSincronizando = false
}) => {
  const isPowerBi = fonteDados?.tipo === 'POWERBI_REST_API';
  const isGraph = fonteDados?.tipo === 'MICROSOFT_GRAPH';
  const origemPrimaria = fonteDados?.origemPrimaria;

  return (
    <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800/80 px-5 py-3.5 shadow-sm flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className={`p-2.5 rounded-xl text-white shadow-sm ${
          isPowerBi 
            ? 'bg-gradient-to-br from-indigo-600 to-indigo-700 shadow-indigo-500/20' 
            : isGraph 
            ? 'bg-gradient-to-br from-emerald-600 to-emerald-700 shadow-emerald-500/20' 
            : 'bg-gradient-to-br from-slate-600 to-slate-700'
        }`}>
          {isPowerBi ? <Layers className="w-4 h-4" /> : isGraph ? <FileSpreadsheet className="w-4 h-4" /> : <Server className="w-4 h-4" />}
        </div>

        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-800 dark:text-white">
              {isPowerBi && `Power BI REST API: ${fonteDados?.datasetName || fonteDados?.nomeArquivo || 'Dataset Oficial'}`}
              {isGraph && `Microsoft Graph API: ${fonteDados?.nomeArquivo || 'SharePoint / Excel Online'}`}
              {!isPowerBi && !isGraph && 'Conexão Corporativa Microsoft'}
            </span>

            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-800">
              <ShieldCheck className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
              {isPowerBi ? 'REST API' : isGraph ? 'GRAPH M365' : 'AZURE AD'}
            </span>

            {origemPrimaria && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                Origem: {origemPrimaria.tipo}
              </span>
            )}
          </div>

          <p className="text-[11px] text-slate-400 mt-0.5">
            {fonteDados?.usuarioM365 && <span className="font-medium text-slate-600 dark:text-slate-300 mr-2">👤 {fonteDados.usuarioM365}</span>}
            <span>{totalContratos} contratos reais auditados</span>
            {fonteDados?.ultimaSincronizacao && (
              <span> • Sincronizado às {new Date(fonteDados.ultimaSincronizacao).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
            )}
          </p>
        </div>
      </div>

      {/* Ações da Fonte */}
      <div className="flex items-center gap-2">
        <button
          onClick={onSincronizarAgora}
          disabled={isSincronizando}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer disabled:opacity-50"
          title="Sincronizar dados agora"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-indigo-500 ${isSincronizando ? 'animate-spin' : ''}`} />
          <span>Sincronizar</span>
        </button>

        <button
          onClick={onAbrirAuditoria}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800/50 transition-colors cursor-pointer"
          title="Ver trilha de auditoria e resoluções"
        >
          <History className="w-3.5 h-3.5" />
          <span>Auditoria</span>
        </button>

        <button
          onClick={onAbrirConexaoMicrosoft}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
          title="Alterar Workspace, Dataset, Link ou importar novo Arquivo"
        >
          <Server className="w-3.5 h-3.5 text-amber-500" />
          <span>Alterar Fonte / Arquivo</span>
        </button>

        <button
          onClick={onLimparDados}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800/50 transition-colors cursor-pointer"
          title="Desconectar fonte e limpar dados"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Desconectar</span>
        </button>
      </div>
    </div>
  );
};

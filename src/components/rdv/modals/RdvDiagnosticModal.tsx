// src/components/rdv/modals/RdvDiagnosticModal.tsx
// Modal de Diagnóstico e Resgate Completo de Lançamentos Locais de RDV (localStorage, sessionStorage, IndexedDB -> Turso)

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  X,
  Database,
  CloudUpload,
  Download,
  Upload,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  HardDrive,
  FileCode,
  Layers,
  Search,
  Check,
  Loader2
} from 'lucide-react';
import { RdvRecord } from '../types/rdv';
import { getApiSessionHeaders } from '../../../shared/services/httpClient';
import {
  scanAllBrowserStorageForRdvs,
  StorageScanResult,
  StorageInspectionEntry,
  exportLocalRdvsAsJsonFile,
  parseRdvJsonBackup,
  getTursoRdvStats,
  formatLocalDateBr,
  isWilianRelatedRdv
} from '../services/rdvService';

interface RdvDiagnosticModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: any;
  onSyncCompleted: () => Promise<void>;
}

export const RdvDiagnosticModal: React.FC<RdvDiagnosticModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onSyncCompleted
}) => {
  const [isScanning, setIsScanning] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [scanResult, setScanResult] = useState<StorageScanResult | null>(null);
  const [tursoCount, setTursoCount] = useState<number | null>(null);
  const [tursoStatus, setTursoStatus] = useState<'checking' | 'online' | 'error'>('checking');
  const [tursoError, setTursoError] = useState<string | null>(null);
  const [filterOnlyWilian, setFilterOnlyWilian] = useState<boolean>(false);
  const [syncFeedback, setSyncFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
    details?: string[];
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const wilianCount = useMemo(() => {
    return (scanResult?.records || []).filter(isWilianRelatedRdv).length;
  }, [scanResult]);

  const displayedRecords = useMemo(() => {
    if (!scanResult) return [];
    if (filterOnlyWilian) {
      return scanResult.records.filter(isWilianRelatedRdv);
    }
    return scanResult.records;
  }, [scanResult, filterOnlyWilian]);

  // Executa o escaneamento do navegador e a consulta de estatísticas do Turso
  const runDiagnostics = useCallback(async () => {
    setIsScanning(true);
    setSyncFeedback(null);
    setTursoStatus('checking');

    try {
      // 1. Consulta status e contagem do servidor Turso
      const stats = await getTursoRdvStats();
      if (stats.success) {
        setTursoCount(stats.totalRecordsInTurso);
        setTursoStatus('online');
        setTursoError(null);
      } else {
        setTursoStatus('error');
        setTursoError(stats.error || 'Não foi possível obter resposta da API do Turso.');
      }
    } catch (err: any) {
      setTursoStatus('error');
      setTursoError(err?.message || 'Falha de comunicação com o servidor.');
    }

    try {
      // 2. Varredura universal do navegador
      const result = await scanAllBrowserStorageForRdvs();
      setScanResult(result);
    } catch (err: any) {
      setSyncFeedback({
        type: 'error',
        message: `Falha na varredura do armazenamento local: ${err?.message || err}`
      });
    } finally {
      setIsScanning(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      runDiagnostics();
    }
  }, [isOpen, runDiagnostics]);

  // Forçar envio de todos os registros encontrados para o Turso
  const handleForceUpload = async () => {
    if (!scanResult || scanResult.records.length === 0 || isSyncing) return;

    setIsSyncing(true);
    setSyncFeedback(null);

    try {
      const response = await fetch('/api/rdv', {
        method: 'POST',
        headers: getApiSessionHeaders(),
        body: JSON.stringify({
          action: 'sync_local_rdvs',
          records: scanResult.records,
          user: currentUser
        })
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok && data.success) {
        setSyncFeedback({
          type: 'success',
          message: data.message || `${data.count || scanResult.records.length} lançamento(s) enviado(s) com sucesso para o banco Turso!`,
          details: data.errors && data.errors.length > 0 ? data.errors : undefined
        });
        await onSyncCompleted();
        // Atualiza estatísticas do Turso
        const stats = await getTursoRdvStats();
        if (stats.success) setTursoCount(stats.totalRecordsInTurso);
      } else {
        setSyncFeedback({
          type: 'error',
          message: data.error || 'O servidor retornou um erro ao processar os registros.',
          details: data.errors && data.errors.length > 0 ? data.errors : undefined
        });
      }
    } catch (err: any) {
      setSyncFeedback({
        type: 'error',
        message: `Erro de rede ao enviar para /api/rdv: ${err?.message || err}`
      });
    } finally {
      setIsSyncing(false);
    }
  };

  // Exportar backup JSON
  const handleExportJson = () => {
    if (!scanResult || scanResult.records.length === 0) return;
    try {
      exportLocalRdvsAsJsonFile(scanResult.records);
    } catch (err: any) {
      setSyncFeedback({
        type: 'error',
        message: err?.message || 'Falha ao gerar arquivo de backup.'
      });
    }
  };

  // Importar backup JSON
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = String(event.target?.result || '');
        const imported = parseRdvJsonBackup(text);
        if (imported.length === 0) {
          setSyncFeedback({
            type: 'error',
            message: 'Nenhum lançamento válido de RDV foi identificado no arquivo JSON selecionado.'
          });
          return;
        }

        // Mesclar com o scanResult atual
        setScanResult(prev => {
          const map = new Map<string, RdvRecord>();
          (prev?.records || []).forEach(r => map.set(r.id, r));
          imported.forEach(r => map.set(r.id, r));
          const merged = Array.from(map.values());
          return {
            records: merged,
            inspectedEntries: [
              ...(prev?.inspectedEntries || []),
              {
                source: 'localStorage',
                key: `Arquivo Importado: ${file.name}`,
                itemCount: imported.length,
                sample: imported[0]
              }
            ],
            totalKeysScanned: prev?.totalKeysScanned || 0,
            totalRdvsFound: merged.length,
            errors: prev?.errors || []
          };
        });

        setSyncFeedback({
          type: 'info',
          message: `${imported.length} registro(s) carregado(s) com sucesso do arquivo. Clique em "Forçar Envio para o Servidor" para gravá-los no Turso.`
        });
      } catch (err: any) {
        setSyncFeedback({
          type: 'error',
          message: err?.message || 'Erro ao ler arquivo JSON.'
        });
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-4xl w-full shadow-2xl text-slate-100 max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Cabeçalho */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/30 flex items-center justify-center text-teal-400">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>Escanear Lançamentos Locais (Resgate Wilian)</span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-teal-300 border border-teal-500/20">
                  RDV Caprinexus
                </span>
                {wilianCount > 0 && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    {wilianCount} do Wilian
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-400">
                Auditoria universal do navegador (localStorage, sessionStorage, IndexedDB) com identificação prioritária de dados do Wilian.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Fechar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo com Rolagem */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          
          {/* Cards de Status */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            
            {/* Card 1: Servidor Turso */}
            <div className="p-4 rounded-xl bg-slate-950/50 border border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400">Banco Remoto (Turso)</span>
                {tursoStatus === 'checking' && <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />}
                {tursoStatus === 'online' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                {tursoStatus === 'error' && <AlertCircle className="w-4 h-4 text-rose-400" />}
              </div>
              <div className="mt-2 text-2xl font-black text-white font-mono">
                {tursoCount !== null ? `${tursoCount} viagens` : '—'}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                {tursoStatus === 'online' && 'Conexão ativa e tabelas prontas'}
                {tursoStatus === 'checking' && 'Verificando conexão...'}
                {tursoStatus === 'error' && (tursoError || 'Falha de comunicação')}
              </div>
            </div>

            {/* Card 2: Armazenamento Local */}
            <div className="p-4 rounded-xl bg-slate-950/50 border border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400">Varredura do Navegador</span>
                <HardDrive className="w-4 h-4 text-teal-400" />
              </div>
              <div className="mt-2 text-2xl font-black text-teal-300 font-mono">
                {scanResult ? `${scanResult.totalRdvsFound} detectados` : (isScanning ? 'Lendo...' : '0')}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                {scanResult ? `${scanResult.totalKeysScanned} chaves de armazenamento checadas` : 'Aguardando verificação'}
              </div>
            </div>

            {/* Card 3: Fontes Identificadas */}
            <div className="p-4 rounded-xl bg-slate-950/50 border border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400">Chaves com Lançamentos</span>
                <Layers className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="mt-2 text-2xl font-black text-cyan-300 font-mono">
                {scanResult ? scanResult.inspectedEntries.length : 0} fontes
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                localStorage, sessionStorage e IndexedDB
              </div>
            </div>

          </div>

          {/* Alerta de Lançamentos do Wilian Detectados */}
          {wilianCount > 0 && (
            <div className="p-4 rounded-xl bg-amber-950/70 border border-amber-500/50 text-amber-200 flex items-start gap-3 shadow-lg animate-in fade-in slide-in-from-top-2">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1 flex-1">
                <p className="font-bold text-sm text-white flex items-center gap-2">
                  <span>Lançamentos do Wilian localizados no navegador!</span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 font-black text-[11px]">
                    {wilianCount} registro(s)
                  </span>
                </p>
                <p className="text-amber-200/90">
                  Encontramos registros de viagens associados ao Wilian no armazenamento local deste dispositivo. Clique em "Sincronizar Todos Agora com o Servidor" para persistir no banco Turso.
                </p>
              </div>
            </div>
          )}

          {/* Feedback de Sincronização / Alertas */}
          {syncFeedback && (
            <div className={`p-4 rounded-xl border flex items-start gap-3 ${
              syncFeedback.type === 'success' ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200' :
              syncFeedback.type === 'error' ? 'bg-rose-950/60 border-rose-500/40 text-rose-200' :
              'bg-blue-950/60 border-blue-500/40 text-blue-200'
            }`}>
              {syncFeedback.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />}
              {syncFeedback.type === 'error' && <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />}
              {syncFeedback.type === 'info' && <AlertTriangle className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />}
              <div className="text-xs space-y-1 flex-1">
                <p className="font-semibold">{syncFeedback.message}</p>
                {syncFeedback.details && syncFeedback.details.length > 0 && (
                  <ul className="list-disc pl-4 space-y-0.5 opacity-90">
                    {syncFeedback.details.slice(0, 5).map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                    {syncFeedback.details.length > 5 && (
                      <li>...e mais {syncFeedback.details.length - 5} aviso(s).</li>
                    )}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Lista de Fontes e Chaves Inspecionadas */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-teal-400" />
                <span>Locais de Armazenamento com Dados Detectados</span>
              </h4>
              <button
                type="button"
                onClick={runDiagnostics}
                disabled={isScanning}
                className="text-xs text-teal-400 hover:text-teal-300 flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                <span>Reescanear</span>
              </button>
            </div>

            {isScanning ? (
              <div className="p-8 text-center bg-slate-950/30 rounded-xl border border-slate-800 text-slate-400 text-xs flex flex-col items-center gap-2">
                <Loader2 className="w-6 h-6 animate-spin text-teal-400" />
                <span>Examinando todas as chaves de localStorage, sessionStorage e IndexedDB...</span>
              </div>
            ) : (!scanResult || scanResult.inspectedEntries.length === 0) ? (
              <div className="p-6 text-center bg-slate-950/30 rounded-xl border border-slate-800 text-slate-400 text-xs">
                Nenhum lançamento histórico de RDV foi localizado na memória deste navegador específico.
                <br />
                <span className="text-slate-500 mt-1 inline-block">
                  Se o operador realizou os lançamentos em outro dispositivo ou aba anônima, é necessário abrir o sistema naquele mesmo computador ou utilizar o botão de importação de arquivo JSON abaixo.
                </span>
              </div>
            ) : (
              <div className="border border-slate-800 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-950/60 text-slate-400 font-semibold border-b border-slate-800">
                    <tr>
                      <th className="p-2.5">Origem</th>
                      <th className="p-2.5">Chave / Tabela Local</th>
                      <th className="p-2.5 text-right">Lançamentos</th>
                      <th className="p-2.5">Amostra Encontrada</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {scanResult.inspectedEntries.map((entry, idx) => (
                      <tr key={idx} className="hover:bg-slate-800/30">
                        <td className="p-2.5 font-mono text-teal-300">{entry.source}</td>
                        <td className="p-2.5 font-mono text-slate-200">{entry.key}</td>
                        <td className="p-2.5 text-right font-black text-white">{entry.itemCount}</td>
                        <td className="p-2.5 text-slate-400 truncate max-w-[240px]">
                          {entry.sample ? (
                            `${entry.sample.destination || 'Destino'} • ${entry.sample.collaboratorName || 'Colaborador'} • ${entry.sample.distanceKm || 0} km`
                          ) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Pré-visualização dos Lançamentos Detectados */}
          {scanResult && scanResult.records.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                  <span>Pré-visualização dos Registros Prontos para Envio ({displayedRecords.length})</span>
                  <span className="text-[11px] text-teal-400 font-normal">Normalizados para Turso</span>
                </h4>

                {wilianCount > 0 && (
                  <div className="flex items-center gap-1.5 bg-slate-950/80 p-1 rounded-xl border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setFilterOnlyWilian(false)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        !filterOnlyWilian ? 'bg-teal-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Todos ({scanResult.records.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterOnlyWilian(true)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        filterOnlyWilian ? 'bg-amber-500 text-slate-950 font-bold' : 'text-amber-300 hover:text-amber-200'
                      }`}
                    >
                      Apenas Wilian ({wilianCount})
                    </button>
                  </div>
                )}
              </div>

              <div className="border border-slate-800 rounded-xl overflow-hidden max-h-56 overflow-y-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-950/60 text-slate-400 font-semibold sticky top-0 border-b border-slate-800">
                    <tr>
                      <th className="p-2">Data</th>
                      <th className="p-2">Número RDV</th>
                      <th className="p-2">Colaborador</th>
                      <th className="p-2">Destino</th>
                      <th className="p-2 text-right">Km</th>
                      <th className="p-2">Veículo</th>
                      <th className="p-2">Vínculo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono">
                    {displayedRecords.map((r, i) => {
                      const isWil = isWilianRelatedRdv(r);
                      return (
                        <tr key={i} className={`hover:bg-slate-800/30 ${isWil ? 'bg-amber-950/20' : ''}`}>
                          <td className="p-2 text-slate-300">{formatLocalDateBr(r.date)}</td>
                          <td className="p-2 text-teal-300 font-bold">{r.numRdv || 'Sem número'}</td>
                          <td className="p-2 text-slate-200 truncate max-w-[150px]">{r.collaboratorName}</td>
                          <td className="p-2 text-slate-300 truncate max-w-[150px]">{r.destination}</td>
                          <td className="p-2 text-right text-emerald-400 font-black">{r.distanceKm} km</td>
                          <td className="p-2 text-slate-400">{r.vehicleType || r.vehicle}</td>
                          <td className="p-2">
                            {isWil ? (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                                Wilian
                              </span>
                            ) : (
                              <span className="text-slate-500 text-[10px]">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>

        {/* Rodapé de Ações */}
        <div className="px-5 py-4 border-t border-slate-800 bg-slate-950/60 flex flex-wrap items-center justify-between gap-3">
          
          {/* Botões Secundários: Exportar / Importar JSON */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              disabled={!scanResult || scanResult.records.length === 0}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Baixar arquivo JSON com os lançamentos deste navegador"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar Backup JSON</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Importar arquivo JSON de outro computador"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Importar Backup JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {/* Botão Primário: Sincronizar Todos Agora com o Servidor */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleForceUpload}
              disabled={!scanResult || scanResult.records.length === 0 || isSyncing}
              className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              {isSyncing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Sincronizando com o Turso...</span>
                </>
              ) : (
                <>
                  <CloudUpload className="w-4 h-4" />
                  <span>Sincronizar Todos Agora com o Servidor ({scanResult?.records.length || 0})</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
            >
              Fechar
            </button>
          </div>

        </div>

      </div>
    </div>
  );
};

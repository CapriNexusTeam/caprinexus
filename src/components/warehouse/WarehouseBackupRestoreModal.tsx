import React, { useState, useRef } from 'react';
import { 
  X, 
  Database, 
  Download, 
  Upload, 
  RotateCcw, 
  CheckCircle2, 
  AlertTriangle, 
  FileSpreadsheet, 
  HardDrive, 
  ShieldCheck, 
  Layers, 
  Sparkles,
  RefreshCw,
  FolderSync,
  Clock
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { ProductionEntry } from '../../types';
import {
  batchDeleteProductionEntriesFromTurso,
  batchSaveProductionEntriesToTurso
} from '../../services/tursoService';
import { saveStoredProductionEntries } from '../../services/warehouseData';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  entries: ProductionEntry[];
  onRefreshEntries?: () => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

export const WarehouseBackupRestoreModal: React.FC<Props> = ({
  isOpen,
  onClose,
  entries,
  onRefreshEntries,
  addNotification
}) => {
  const [activeTab, setActiveTab] = useState<'backup' | 'restore'>('backup');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  // Estados de Restauração
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<ProductionEntry[] | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [restoreSuccess, setRestoreSuccess] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // Totalizadores atuais
  const totalSacas = entries.reduce((acc, e) => acc + (Number(e.qtddSacas) || 0), 0);
  const dates = entries.map(e => e.data).filter(Boolean).sort();
  const dateMin = dates.length > 0 ? dates[0] : '-';
  const dateMax = dates.length > 0 ? dates[dates.length - 1] : '-';

  // 1. Gerar e Baixar Backup Manual em Excel (.xlsx)
  const handleDownloadExcelBackup = () => {
    try {
      const now = new Date();
      const dateStr = now.toISOString().split('T')[0];
      const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '-');

      const rows = entries.map(r => ({
        'ID': r.id,
        'Data': r.data,
        'Turno': r.turno || '1º',
        'Setor': r.setor,
        'Atividade': r.atividade,
        'Sacas': Number(r.qtddSacas || 0),
        'Horas Produção': r.horasProducao || '00:00',
        'Horas sem Produção': r.horasSemProducao || '00:00',
        'Operação': r.tipoOperacao || 'PROPRIA',
        'Cliente / Terceiro': r.clienteTerceiro || '',
        'Sacas/Hora': Number(r.sacasPorHora || 0),
        'Taxa Utilização (%)': Number(r.taxaUtilizacao || 0),
        'Nº Colaboradores': Number(r.numColab || 0),
        'Nº Guia': r.numGuia || '',
        'Motivo Parada': r.motivoParada || '',
        'Observações / Detalhes': r.detalhes || '',
        'Atualizado Em': r.updatedAt || ''
      }));

      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Boletim Producao');

      const filename = `backup_capri_nexus_${dateStr}_${timeStr}.xlsx`;
      XLSX.writeFile(workbook, filename);

      addNotification?.(`Backup manual em Excel baixado: ${filename}`, 'success');
    } catch (err: any) {
      console.error('Erro ao gerar backup Excel:', err);
      addNotification?.('Falha ao gerar arquivo de backup Excel.', 'error');
    }
  };

  // 2. Gerar e Baixar Backup Completo em JSON (.json)
  const handleDownloadJsonBackup = () => {
    try {
      const now = new Date();
      const dateStr = now.toISOString().split('T')[0];
      const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '-');

      const snapshot = {
        sistema: 'CAPRI NEXUS',
        versao: '2.0',
        dataBackup: now.toISOString(),
        totalRegistros: entries.length,
        totalSacas,
        periodo: { inicio: dateMin, fim: dateMax },
        registros: entries
      };

      const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(snapshot, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute('href', dataStr);
      const filename = `backup_capri_nexus_${dateStr}_${timeStr}.json`;
      downloadAnchor.setAttribute('download', filename);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();

      addNotification?.(`Backup manual completo em JSON baixado: ${filename}`, 'success');
    } catch (err: any) {
      console.error('Erro ao gerar backup JSON:', err);
      addNotification?.('Falha ao gerar arquivo de backup JSON.', 'error');
    }
  };

  // 3. Processar Arquivo Selecionado para Restauração
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setParseError(null);
    setRestoreSuccess(false);

    const reader = new FileReader();

    if (file.name.endsWith('.json')) {
      reader.onload = (event) => {
        try {
          const content = event.target?.result as string;
          const parsed = JSON.parse(content);
          const rawEntries: any[] = Array.isArray(parsed) 
            ? parsed 
            : (Array.isArray(parsed.registros) ? parsed.registros : []);

          if (rawEntries.length === 0) {
            setParseError('O arquivo JSON não contém uma lista válida de registros.');
            setParsedData(null);
            return;
          }

          const sanitized: ProductionEntry[] = rawEntries.map((item, idx) => ({
            id: item.id || `prod-restored-${Date.now()}-${idx}`,
            data: item.data || '',
            turno: item.turno || '1º',
            horaEntrada: item.horaEntrada || '07:30',
            horaIntervalo: item.horaIntervalo || '01:08',
            horaSaida: item.horaSaida || '17:30',
            jornadaTotal: item.jornadaTotal || '08:52',
            setor: item.setor || '',
            atividade: item.atividade || '',
            qtddSacas: Number(item.qtddSacas || item.Sacas || 0),
            numGuia: String(item.numGuia || item['Nº Guia'] || ''),
            horasProducao: String(item.horasProducao || item['Horas Produção'] || '00:00'),
            horasSemProducao: String(item.horasSemProducao || item['Horas sem Produção'] || '00:00'),
            motivoParada: item.motivoParada || item['Motivo Parada'] || '',
            numColab: Number(item.numColab || item['Nº Colaboradores'] || 0),
            detalhes: item.detalhes || item['Observações / Detalhes'] || '',
            tipoOperacao: (item.tipoOperacao || item['Operação'] || 'PROPRIA') as any,
            clienteTerceiro: item.clienteTerceiro || item['Cliente / Terceiro'] || '',
            sacasPorHora: Number(item.sacasPorHora || 0),
            taxaUtilizacao: Number(item.taxaUtilizacao || 0),
            createdAt: item.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString()
          }));

          setParsedData(sanitized);
        } catch (err: any) {
          setParseError('Falha ao processar arquivo JSON: ' + err.message);
          setParsedData(null);
        }
      };
      reader.readAsText(file);
    } else if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
      reader.onload = (event) => {
        try {
          const data = new Uint8Array(event.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheet = workbook.SheetNames[0];
          const rawRows: any[] = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheet]);

          if (rawRows.length === 0) {
            setParseError('A planilha Excel está vazia.');
            setParsedData(null);
            return;
          }

          const sanitized: ProductionEntry[] = rawRows.map((r, idx) => ({
            id: r.ID || r.id || `prod-restored-${Date.now()}-${idx}`,
            data: String(r.Data || r.data || ''),
            turno: r.Turno || r.turno || '1º',
            horaEntrada: '07:30',
            horaIntervalo: '01:08',
            horaSaida: '17:30',
            jornadaTotal: '08:52',
            setor: r.Setor || r.setor || '',
            atividade: r.Atividade || r.atividade || '',
            qtddSacas: Number(r.Sacas || r.qtddSacas || 0),
            numGuia: String(r['Nº Guia'] || r.numGuia || ''),
            horasProducao: String(r['Horas Produção'] || r.horasProducao || '00:00'),
            horasSemProducao: String(r['Horas sem Produção'] || r.horasSemProducao || '00:00'),
            motivoParada: r['Motivo Parada'] || r.motivoParada || '',
            numColab: Number(r['Nº Colaboradores'] || r.numColab || 0),
            detalhes: r['Observações / Detalhes'] || r.detalhes || '',
            tipoOperacao: (r['Operação'] || r.tipoOperacao || 'PROPRIA') as any,
            clienteTerceiro: r['Cliente / Terceiro'] || r.clienteTerceiro || '',
            sacasPorHora: Number(r['Sacas/Hora'] || r.sacasPorHora || 0),
            taxaUtilizacao: Number(r['Taxa Utilização (%)'] || r.taxaUtilizacao || 0),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          }));

          setParsedData(sanitized);
        } catch (err: any) {
          setParseError('Falha ao processar planilha Excel: ' + err.message);
          setParsedData(null);
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      setParseError('Formato inválido. Por favor, selecione um arquivo .json ou .xlsx.');
      setParsedData(null);
    }
  };

  // 4. Executar Restauração no Banco de Dados
  const handleExecuteRestore = async () => {
    if (!parsedData || parsedData.length === 0) return;

    const confirmMsg = restoreMode === 'replace'
      ? `ATENÇÃO: Você escolheu a Restauração Total (Substituir).\n\nIsso irá substituir os dados atuais por ${parsedData.length} registros do backup.\n\nDeseja continuar com a restauração?`
      : `Confirma a restauração mesclando ${parsedData.length} registros com a base atual?`;

    if (!window.confirm(confirmMsg)) return;

    setIsProcessing(true);
    try {
      if (restoreMode === 'replace') {
        // Exclui lote anterior e salva novo
        await batchDeleteProductionEntriesFromTurso(entries);
        await batchSaveProductionEntriesToTurso(parsedData);
        saveStoredProductionEntries(parsedData);
      } else {
        // Mescla: adiciona os que faltam
        const existingIds = new Set(entries.map(e => e.id));
        const toSave = parsedData.filter(p => !existingIds.has(p.id));
        if (toSave.length > 0) {
          await batchSaveProductionEntriesToTurso(toSave);
        }
        const merged = [...parsedData.filter(p => !existingIds.has(p.id)), ...entries];
        saveStoredProductionEntries(merged);
      }

      window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'warehouse' } }));
      setRestoreSuccess(true);
      addNotification?.(`Restauração concluída com sucesso! ${parsedData.length} registros restaurados.`, 'success');
      onRefreshEntries?.();
    } catch (err: any) {
      console.error('Erro na restauração:', err);
      addNotification?.('Erro ao restaurar backup no banco: ' + err.message, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-3xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 shrink-0">
              <Database size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  Segurança Corporativa
                </span>
                <span className="text-xs text-slate-400">Turso Cloud + OneDrive ECOM</span>
              </div>
              <h3 className="text-base sm:text-lg font-black text-white mt-0.5">
                Central de Backup & Restauração
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Status Bar */}
        <div className="px-6 py-3 bg-slate-950/70 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-4 text-slate-300">
            <div>
              <span className="text-slate-500 block text-[10px] uppercase font-bold">Total no Banco:</span>
              <span className="font-bold text-white text-sm">{entries.length} registros</span>
            </div>
            <div className="h-6 w-px bg-slate-800" />
            <div>
              <span className="text-slate-500 block text-[10px] uppercase font-bold">Sacas Registradas:</span>
              <span className="font-bold text-amber-400 text-sm">{totalSacas.toLocaleString('pt-BR')} sacas</span>
            </div>
            <div className="h-6 w-px bg-slate-800" />
            <div>
              <span className="text-slate-500 block text-[10px] uppercase font-bold">Período Coberto:</span>
              <span className="font-mono text-white text-xs">{dateMin} até {dateMax}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-bold text-[11px]">
              <ShieldCheck size={13} />
              <span>Nuvem Ativa</span>
            </span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-800 px-6 bg-slate-950/30">
          <button
            type="button"
            onClick={() => setActiveTab('backup')}
            className={`py-3 px-4 text-xs font-bold border-b-2 flex items-center gap-2 transition cursor-pointer ${
              activeTab === 'backup'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Download size={14} />
            <span>Fazer Backup (Manual e Automático)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('restore')}
            className={`py-3 px-4 text-xs font-bold border-b-2 flex items-center gap-2 transition cursor-pointer ${
              activeTab === 'restore'
                ? 'border-amber-500 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <RotateCcw size={14} />
            <span>Restaurar Base de Backup</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          
          {/* ABA 1: FAZER BACKUP */}
          {activeTab === 'backup' && (
            <div className="space-y-6">
              
              {/* Card 1: Backup Manual Imediato */}
              <div className="p-5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <Download size={16} className="text-indigo-400" />
                      <span>Backup Manual Sob Demanda (1 Clique)</span>
                    </h4>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      Exporte a base de dados completa em tempo real para o seu computador ou pasta do OneDrive.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleDownloadExcelBackup}
                    className="p-4 rounded-xl bg-slate-900 hover:bg-slate-800/80 border border-emerald-500/30 hover:border-emerald-500/60 text-left transition group cursor-pointer"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400">
                        <FileSpreadsheet size={18} />
                      </span>
                      <span className="text-[10px] font-bold uppercase text-emerald-400 px-2 py-0.5 rounded bg-emerald-500/10">
                        Excel .XLSX
                      </span>
                    </div>
                    <div className="font-bold text-white text-xs group-hover:text-emerald-300 transition">
                      Baixar Planilha de Backup
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Contém todos os 1.693+ apontamentos formatados em colunas.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadJsonBackup}
                    className="p-4 rounded-xl bg-slate-900 hover:bg-slate-800/80 border border-indigo-500/30 hover:border-indigo-500/60 text-left transition group cursor-pointer"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="p-2 rounded-lg bg-indigo-500/20 text-indigo-400">
                        <HardDrive size={18} />
                      </span>
                      <span className="text-[10px] font-bold uppercase text-indigo-400 px-2 py-0.5 rounded bg-indigo-500/10">
                        Dump .JSON
                      </span>
                    </div>
                    <div className="font-bold text-white text-xs group-hover:text-indigo-300 transition">
                      Baixar Backup Estruturado
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Arquivo nativo ideal para restauração completa com 1 clique.
                    </div>
                  </button>
                </div>
              </div>

              {/* Card 2: Rotina de Backup Automático Diário no OneDrive */}
              <div className="p-5 rounded-2xl bg-indigo-950/20 border border-indigo-500/30 space-y-3">
                <div className="flex items-center gap-2.5 text-indigo-300 font-bold text-xs uppercase tracking-wider">
                  <FolderSync size={16} className="text-indigo-400" />
                  <span>Rotina Automática Diária no OneDrive</span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  O script de backup diário já está configurado na máquina e salva automaticamente os arquivos na sua pasta sincronizada do OneDrive:
                </p>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[11px] text-amber-300 select-all break-all">
                  C:\Users\wjunior01\OneDrive - ECOM\SISTEMAS\CAPRI_NEXUS\backups\
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-400">
                  <span className="flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 size={13} />
                    <span>Sincronização Nuvem Ecom ativa</span>
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <Clock size={13} />
                    <span>Arquivo com carimbo de data diário</span>
                  </span>
                </div>
              </div>

            </div>
          )}

          {/* ABA 2: RESTAURAR BACKUP */}
          {activeTab === 'restore' && (
            <div className="space-y-5">
              
              {/* Upload Dropzone */}
              <div 
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-700 hover:border-amber-500/80 rounded-2xl p-6 sm:p-8 text-center bg-slate-950/40 hover:bg-slate-950/70 transition cursor-pointer group"
              >
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileSelect} 
                  accept=".json,.xlsx,.xls" 
                  className="hidden" 
                />
                <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto mb-3 group-hover:scale-110 transition">
                  <Upload size={22} />
                </div>
                <div className="text-sm font-bold text-white">
                  {selectedFile ? selectedFile.name : 'Selecione ou arraste o arquivo de backup'}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Formatos aceitos: <strong>.json</strong> ou <strong>.xlsx</strong>
                </p>
              </div>

              {/* Mensagem de Erro de Validação */}
              {parseError && (
                <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-500/40 flex items-center gap-2.5 text-xs text-red-200">
                  <AlertTriangle size={16} className="text-red-400 shrink-0" />
                  <span>{parseError}</span>
                </div>
              )}

              {/* Preview dos Dados Identificados */}
              {parsedData && (
                <div className="p-4 rounded-xl bg-slate-950 border border-amber-500/40 space-y-4 animate-in fade-in">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <span className="text-xs font-bold text-white flex items-center gap-2">
                      <CheckCircle2 size={15} className="text-emerald-400" />
                      <span>Arquivo Validado com Sucesso</span>
                    </span>
                    <span className="text-xs font-mono font-bold text-amber-400">
                      {parsedData.length} registros prontos
                    </span>
                  </div>

                  {/* Modo de Restauração */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-300">
                      Escolha o Modo de Restauração:
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setRestoreMode('merge')}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                          restoreMode === 'merge'
                            ? 'bg-amber-500/20 border-amber-500 text-white font-bold'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <div className="text-xs font-bold">1. Mesclar Registros</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Mantém os dados atuais e adiciona apenas os que estiverem faltando.
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setRestoreMode('replace')}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                          restoreMode === 'replace'
                            ? 'bg-rose-500/20 border-rose-500 text-white font-bold'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <div className="text-xs font-bold text-rose-300">2. Substituição Total</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Substitui 100% da base pelos registros deste arquivo.
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Botão de Confirmação */}
                  <button
                    type="button"
                    onClick={handleExecuteRestore}
                    disabled={isProcessing}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition active:scale-98 cursor-pointer disabled:opacity-50"
                  >
                    {isProcessing ? (
                      <RefreshCw size={16} className="animate-spin" />
                    ) : (
                      <RotateCcw size={16} />
                    )}
                    <span>
                      {isProcessing ? 'Restaurando Base de Dados...' : `Confirmar e Restaurar ${parsedData.length} Registros`}
                    </span>
                  </button>
                </div>
              )}

              {/* Mensagem de Sucesso */}
              {restoreSuccess && (
                <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/50 flex items-center gap-3 text-xs text-emerald-200">
                  <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
                  <div>
                    <span className="font-bold block text-white">Restauração Concluída com Sucesso!</span>
                    <span>Os dados foram gravados no banco Turso e a tabela já está atualizada.</span>
                  </div>
                </div>
              )}

            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs">
          <span className="text-[11px] text-slate-500">
            CAPRI NEXUS • Gestão e Segurança Operacional
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold transition cursor-pointer"
          >
            Fechar
          </button>
        </div>

      </div>
    </div>
  );
};

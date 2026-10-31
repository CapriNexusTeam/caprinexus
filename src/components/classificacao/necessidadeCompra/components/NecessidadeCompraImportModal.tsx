import React, { useState, useMemo, useEffect } from 'react';
import { 
  X, 
  Upload, 
  FileSpreadsheet, 
  AlertTriangle, 
  CheckCircle2, 
  Table, 
  Calendar, 
  Layers, 
  Info,
  Loader2
} from 'lucide-react';
import { 
  NecessidadeCompraDatasetType, 
  NecessidadeCompraImportRecord 
} from '../types';
import { 
  parseExcelClipboardText, 
  formatReferenceDate,
  parseDateToIso 
} from '../../../../services/purchaseNeedEngine';
import { necessidadeCompraService } from '../../../../services/necessidadeCompraService';

interface NecessidadeCompraImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (imported: NecessidadeCompraImportRecord) => void;
  currentUserEmail?: string;
  defaultReferenceDate?: string;
}

export const NecessidadeCompraImportModal: React.FC<NecessidadeCompraImportModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  currentUserEmail = 'operador@caprinexus.com.br',
  defaultReferenceDate
}) => {
  const [referenceDate, setReferenceDate] = useState<string>(() => {
    if (defaultReferenceDate) return defaultReferenceDate;
    const now = new Date();
    return now.toISOString().split('T')[0];
  });
  
  const [datasetType, setDatasetType] = useState<NecessidadeCompraDatasetType>('STOCK_POSITION');
  const [rawText, setRawText] = useState<string>('');
  const [observacao, setObservacao] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [existingImport, setExistingImport] = useState<NecessidadeCompraImportRecord | null>(null);
  const [isCheckingExisting, setIsCheckingExisting] = useState<boolean>(false);
  const [confirmReplace, setConfirmReplace] = useState<boolean>(false);

  // Efeito para verificar se já existe importação para a data e tipo selecionados
  useEffect(() => {
    let isCurrent = true;
    if (!referenceDate) {
      setExistingImport(null);
      return;
    }
    setIsCheckingExisting(true);
    necessidadeCompraService.findActiveImport(referenceDate, datasetType)
      .then(found => {
        if (isCurrent) {
          setExistingImport(found);
          setIsCheckingExisting(false);
          setConfirmReplace(false);
        }
      })
      .catch(() => {
        if (isCurrent) setIsCheckingExisting(false);
      });
    return () => { isCurrent = false; };
  }, [referenceDate, datasetType]);

  // Parser em tempo real
  const parseResult = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseExcelClipboardText(rawText);
  }, [rawText]);

  if (!isOpen) return null;

  const datasetLabel = datasetType === 'STOCK_POSITION' ? 'Posição do Estoque' : 'CS Exportação';
  const hasError = parseResult?.error !== undefined;
  const isValid = parseResult && !hasError && parseResult.validRows > 0 && !!referenceDate;

  const handleConfirmImport = async () => {
    if (!isValid || !parseResult) return;
    if (existingImport && !confirmReplace) {
      alert(`Já existe uma importação ativa de ${datasetLabel} para ${formatReferenceDate(referenceDate)}. Confirme a substituição antes de continuar.`);
      return;
    }

    try {
      setIsSubmitting(true);
      const saved = await necessidadeCompraService.saveImport({
        referenceDate,
        datasetType,
        headers: parseResult.headers,
        rows: parseResult.rows,
        importedBy: currentUserEmail,
        observacao,
        replace: !!existingImport
      });

      onSuccess(saved);
      onClose();
    } catch (err: any) {
      alert(err.message || 'Erro ao processar e salvar a importação.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        {/* Cabeçalho */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-slate-900/90 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <FileSpreadsheet size={22} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Nova Importação de Dados
              </h2>
              <p className="text-xs text-slate-400">
                Copie os dados diretamente da planilha Excel (Ctrl+C) e cole no campo abaixo.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            title="Fechar"
            aria-label="Fechar modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* Corpo do Modal com Scroll */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1 text-slate-200 text-sm">
          {/* 1. Seleção de Data de Referência e Tipo */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Data de Referência */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Calendar size={14} className="text-emerald-400" />
                Data de Referência operacional *
              </label>
              <input
                type="date"
                value={referenceDate}
                onChange={(e) => setReferenceDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-750 focus:border-emerald-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                required
              />
              <p className="text-[11px] text-slate-400">
                Data à qual os dados pertencem (ex: 25/10/2026), independente do momento da importação.
              </p>
            </div>

            {/* Tipo de Importação */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Layers size={14} className="text-emerald-400" />
                Tipo de Fonte *
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDatasetType('STOCK_POSITION')}
                  className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                    datasetType === 'STOCK_POSITION'
                      ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300 shadow-sm'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span>Posição do Estoque</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDatasetType('EXPORT_CS')}
                  className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                    datasetType === 'EXPORT_CS'
                      ? 'bg-blue-600/20 border-blue-500 text-blue-300 shadow-sm'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span>CS Exportação</span>
                </button>
              </div>
            </div>
          </div>

          {/* Alerta de Existência / Substituição Versionada */}
          {existingImport && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-3">
              <AlertTriangle size={18} className="shrink-0 text-amber-400 mt-0.5" />
              <div className="space-y-2 flex-1">
                <div>
                  <span className="font-bold">Já existe uma importação ativa de {datasetLabel} para {formatReferenceDate(referenceDate)}.</span>
                  <p className="text-slate-300 text-[11px] mt-0.5">
                    Versão atual: v{existingImport.version} ({existingImport.rowCount} linhas, importada em {new Date(existingImport.importedAt).toLocaleDateString('pt-BR')} por {existingImport.importedBy}).
                  </p>
                </div>
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-amber-200 bg-amber-950/40 p-2 rounded-lg border border-amber-800/40">
                  <input
                    type="checkbox"
                    checked={confirmReplace}
                    onChange={(e) => setConfirmReplace(e.target.checked)}
                    className="w-4 h-4 text-amber-500 rounded border-slate-700 focus:ring-amber-500"
                  />
                  <span>Desejo substituir e criar a Versão {existingImport.version + 1} (a versão anterior será arquivada no histórico)</span>
                </label>
              </div>
            </div>
          )}

          {/* 2. Área de Colagem */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Upload size={14} className="text-emerald-400" />
                Cole aqui os dados copiados do Excel *
              </label>
              {rawText && (
                <button
                  type="button"
                  onClick={() => setRawText('')}
                  className="text-[11px] text-slate-400 hover:text-rose-400 transition-colors"
                >
                  Limpar colagem
                </button>
              )}
            </div>

            <textarea
              rows={7}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Clique aqui e pressione Ctrl+V para colar as linhas e colunas copiadas do Excel (incluindo a linha de cabeçalho)..."
              className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl p-3 text-xs font-mono text-slate-200 placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 leading-relaxed"
            />
            <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <Info size={12} />
              A primeira linha copiada será interpretada como cabeçalho. As linhas seguintes formarão os registros.
            </p>
          </div>

          {/* 3. Feedback do Parser e Validação */}
          {parseResult && (
            <div className="space-y-4">
              {parseResult.error ? (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5">
                  <AlertTriangle size={16} className="shrink-0 text-rose-400 mt-0.5" />
                  <div>
                    <span className="font-bold">Inconsistência identificada:</span>
                    <p className="mt-0.5">{parseResult.error}</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Cards de Métricas do Parser */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="bg-slate-950/70 border border-slate-800 p-2.5 rounded-lg text-center">
                      <span className="text-[10px] text-slate-400 uppercase font-semibold">Tipo</span>
                      <p className="text-xs font-bold text-white truncate">{datasetLabel}</p>
                    </div>
                    <div className="bg-slate-950/70 border border-slate-800 p-2.5 rounded-lg text-center">
                      <span className="text-[10px] text-slate-400 uppercase font-semibold">Data Ref.</span>
                      <p className="text-xs font-bold text-emerald-400">{formatReferenceDate(referenceDate)}</p>
                    </div>
                    <div className="bg-slate-950/70 border border-slate-800 p-2.5 rounded-lg text-center">
                      <span className="text-[10px] text-slate-400 uppercase font-semibold">Colunas</span>
                      <p className="text-xs font-bold text-white">{parseResult.headers.length}</p>
                    </div>
                    <div className="bg-slate-950/70 border border-slate-800 p-2.5 rounded-lg text-center">
                      <span className="text-[10px] text-slate-400 uppercase font-semibold">Linhas de Dados</span>
                      <p className="text-xs font-bold text-emerald-400">{parseResult.validRows}</p>
                    </div>
                  </div>

                  {/* Amostra Tabular de Pré-visualização */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                      <Table size={13} className="text-emerald-400" />
                      Pré-visualização da Importação (primeiras linhas)
                    </span>
                    <div className="border border-slate-800 rounded-xl overflow-hidden max-h-52 overflow-x-auto bg-slate-950">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-slate-900 sticky top-0 text-[11px] text-slate-400 font-bold border-b border-slate-800">
                          <tr>
                            <th className="p-2 border-r border-slate-800 text-center w-10">#</th>
                            {parseResult.headers.map((col, idx) => (
                              <th key={idx} className="p-2 border-r border-slate-800 whitespace-nowrap">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60 font-mono text-[11px] text-slate-300">
                          {parseResult.rows.slice(0, 5).map((row, rIdx) => (
                            <tr key={rIdx} className="hover:bg-slate-900/40">
                              <td className="p-2 border-r border-slate-800 text-center text-slate-500 text-[10px]">
                                {rIdx + 1}
                              </td>
                              {parseResult.headers.map((col, cIdx) => (
                                <td key={cIdx} className="p-2 border-r border-slate-800 whitespace-nowrap max-w-[200px] truncate">
                                  {row[col] !== undefined && row[col] !== '' ? String(row[col]) : <span className="text-slate-600 italic">vazio</span>}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {parseResult.validRows > 5 && (
                      <p className="text-[11px] text-slate-500 text-right">
                        Exibindo amostra de 5 de {parseResult.validRows} linhas.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Observação opcional */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-400">
              Observação ou descrição do lote (opcional)
            </label>
            <input
              type="text"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Ex: Posição extraída às 08h pelo setor de exportação..."
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* Rodapé com Ações */}
        <div className="p-4 sm:p-5 border-t border-slate-800 bg-slate-900/95 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleConfirmImport}
            disabled={!isValid || isSubmitting || (!!existingImport && !confirmReplace)}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-emerald-950/40 flex items-center gap-2 transition-all"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>Processando e salvando...</span>
              </>
            ) : (
              <>
                <CheckCircle2 size={16} />
                <span>Confirmar Importação</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

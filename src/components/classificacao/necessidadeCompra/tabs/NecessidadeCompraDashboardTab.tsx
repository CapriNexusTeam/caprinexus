import React, { useState, useMemo, useEffect } from 'react';
import {
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Table,
  Search,
  FileSpreadsheet,
  ArrowRight,
  Boxes,
  Truck,
  Info,
  Plus,
  Eye,
  RefreshCw,
  Cpu,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import {
  NecessidadeCompraImportRecord,
  NecessidadeCompraDatasetType
} from '../types';
import {
  formatReferenceDate,
  consolidateSources,
  calculatePurchaseNeed
} from '../../../../services/purchaseNeedEngine';
import { necessidadeCompraService } from '../../../../services/necessidadeCompraService';

interface NecessidadeCompraDashboardTabProps {
  imports: NecessidadeCompraImportRecord[];
  onOpenImport: (defaultType?: NecessidadeCompraDatasetType, defaultDate?: string) => void;
  onViewDetails: (record: NecessidadeCompraImportRecord) => void;
  onRefresh: () => void;
}

export const NecessidadeCompraDashboardTab: React.FC<NecessidadeCompraDashboardTabProps> = ({
  imports,
  onOpenImport,
  onViewDetails,
  onRefresh
}) => {
  // Lista de datas distintas disponíveis
  const availableDates = useMemo(() => {
    return necessidadeCompraService.getDistinctReferenceDates(imports);
  }, [imports]);

  // Data de referência selecionada (padrão: a mais recente, ou hoje se nenhuma)
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    if (availableDates.length > 0) return availableDates[0];
    return new Date().toISOString().split('T')[0];
  });

  // Atualiza a data se a lista de datas mudar e a atual não existir
  useEffect(() => {
    if (availableDates.length > 0 && !availableDates.includes(selectedDate)) {
      setSelectedDate(availableDates[0]);
    }
  }, [availableDates, selectedDate]);

  // Importações correspondentes à data selecionada
  const importsForDate = useMemo(() => {
    return imports.filter(imp => imp.referenceDate === selectedDate && imp.status === 'active');
  }, [imports, selectedDate]);

  // Consolidação das fontes
  const consolidation = useMemo(() => {
    return consolidateSources(selectedDate, importsForDate);
  }, [selectedDate, importsForDate]);

  // Motor de cálculo (preparado para receber o modelo futuro)
  const engineResult = useMemo(() => {
    return calculatePurchaseNeed([], []);
  }, []);

  // Visualização de dados de amostra da aba ativa no dashboard
  const [activePreviewSource, setActivePreviewSource] = useState<NecessidadeCompraDatasetType>('STOCK_POSITION');
  const [previewRows, setPreviewRows] = useState<Record<string, any>[]>([]);
  const [loadingPreview, setLoadingPreview] = useState<boolean>(false);
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [previewPage, setPreviewPage] = useState<number>(1);
  const pageSize = 15;

  const activeImportRecord = activePreviewSource === 'STOCK_POSITION'
    ? consolidation.stockStatus.activeImport
    : consolidation.exportStatus.activeImport;

  useEffect(() => {
    if (!activeImportRecord) {
      setPreviewRows([]);
      return;
    }
    setLoadingPreview(true);
    setPreviewPage(1);
    necessidadeCompraService.loadDatasetRows(activeImportRecord)
      .then(rows => {
        setPreviewRows(rows);
        setLoadingPreview(false);
      })
      .catch(() => {
        setPreviewRows(activeImportRecord.sampleRows || []);
        setLoadingPreview(false);
      });
  }, [activeImportRecord]);

  const filteredPreviewRows = useMemo(() => {
    if (!searchFilter.trim()) return previewRows;
    const term = searchFilter.toLowerCase();
    return previewRows.filter(r =>
      Object.values(r).some(v => String(v || '').toLowerCase().includes(term))
    );
  }, [previewRows, searchFilter]);

  const totalPreviewPages = Math.ceil(filteredPreviewRows.length / pageSize) || 1;
  const paginatedPreviewRows = useMemo(() => {
    const start = (previewPage - 1) * pageSize;
    return filteredPreviewRows.slice(start, start + pageSize);
  }, [filteredPreviewRows, previewPage, pageSize]);

  return (
    <div className="space-y-6">
      {/* 1. Barra Superior com Filtro de Data de Referência e Ações */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-slate-300 font-bold text-sm">
            <Calendar size={18} className="text-emerald-400" />
            <span>Data de Referência:</span>
          </div>

          {availableDates.length > 0 ? (
            <select
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-slate-950 border border-slate-750 rounded-xl px-3.5 py-2 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer shadow-inner"
            >
              {availableDates.map(d => (
                <option key={d} value={d}>
                  {formatReferenceDate(d)} {d === availableDates[0] ? '(Mais recente)' : ''}
                </option>
              ))}
            </select>
          ) : (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-slate-950 border border-slate-750 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <span className="text-xs text-slate-500 italic">Nenhum histórico registrado</span>
            </div>
          )}

          <button
            type="button"
            onClick={onRefresh}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            title="Atualizar dados"
            aria-label="Atualizar dados"
          >
            <RefreshCw size={15} />
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenImport('STOCK_POSITION', selectedDate)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-emerald-300 bg-emerald-950/60 border border-emerald-800/60 hover:bg-emerald-900/60 transition-colors flex items-center gap-1.5"
          >
            <Plus size={14} />
            <span>Importar Estoque</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenImport('EXPORT_CS', selectedDate)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-blue-300 bg-blue-950/60 border border-blue-800/60 hover:bg-blue-900/60 transition-colors flex items-center gap-1.5"
          >
            <Plus size={14} />
            <span>Importar CS Exportação</span>
          </button>
        </div>
      </div>

      {/* 2. Status das Fontes para a Data Selecionada */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Posição do Estoque - Card com fundo sólido para bloquear a imagem de fundo */}
        <div className={`p-4 sm:p-5 rounded-2xl border transition-all shadow-md ${consolidation.stockStatus.isImported
            ? 'bg-slate-900 border-emerald-500/40 ring-1 ring-emerald-500/10'
            : 'bg-slate-900 border-slate-800 hover:border-slate-700'
          }`}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${consolidation.stockStatus.isImported
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                  : 'bg-slate-800 text-slate-500 border border-slate-700/50'
                }`}>
                <Boxes size={22} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  Posição do Estoque
                  {consolidation.stockStatus.isImported && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-bold border border-emerald-500/30">
                      v{consolidation.stockStatus.activeImport?.version}
                    </span>
                  )}
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  {consolidation.stockStatus.isImported
                    ? `${consolidation.stockStatus.rowCount} registros importados em ${new Date(consolidation.stockStatus.activeImport!.importedAt).toLocaleDateString('pt-BR')}`
                    : 'Nenhuma base importada para esta data de referência.'}
                </p>
              </div>
            </div>

            {consolidation.stockStatus.isImported ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300 bg-emerald-950 px-2.5 py-1 rounded-full border border-emerald-700/80">
                <CheckCircle2 size={13} />
                Importada
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 bg-amber-950 px-2.5 py-1 rounded-full border border-amber-700/80">
                <AlertTriangle size={13} />
                Não importada
              </span>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between">
            {consolidation.stockStatus.isImported ? (
              <button
                type="button"
                onClick={() => onViewDetails(consolidation.stockStatus.activeImport!)}
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1.5 transition-colors"
              >
                <Eye size={13} />
                <span>Visualizar registros completos</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenImport('STOCK_POSITION', selectedDate)}
                className="text-xs font-bold text-emerald-400 hover:underline flex items-center gap-1"
              >
                <span>Importar Posição do Estoque agora</span>
                <ArrowRight size={13} />
              </button>
            )}
            <span className="text-[11px] text-slate-500">
              Ref: {formatReferenceDate(selectedDate)}
            </span>
          </div>
        </div>

        {/* CS Exportação - Card com fundo sólido para bloquear a imagem de fundo */}
        <div className={`p-4 sm:p-5 rounded-2xl border transition-all shadow-md ${consolidation.exportStatus.isImported
            ? 'bg-slate-900 border-blue-500/40 ring-1 ring-blue-500/10'
            : 'bg-slate-900 border-slate-800 hover:border-slate-700'
          }`}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${consolidation.exportStatus.isImported
                  ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                  : 'bg-slate-800 text-slate-500 border border-slate-700/50'
                }`}>
                <Truck size={22} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  CS Exportação
                  {consolidation.exportStatus.isImported && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 font-bold border border-blue-500/30">
                      v{consolidation.exportStatus.activeImport?.version}
                    </span>
                  )}
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  {consolidation.exportStatus.isImported
                    ? `${consolidation.exportStatus.rowCount} registros importados em ${new Date(consolidation.exportStatus.activeImport!.importedAt).toLocaleDateString('pt-BR')}`
                    : 'Nenhuma base importada para esta data de referência.'}
                </p>
              </div>
            </div>

            {consolidation.exportStatus.isImported ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-300 bg-blue-950 px-2.5 py-1 rounded-full border border-blue-700/80">
                <CheckCircle2 size={13} />
                Importada
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 bg-amber-950 px-2.5 py-1 rounded-full border border-amber-700/80">
                <AlertTriangle size={13} />
                Não importada
              </span>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between">
            {consolidation.exportStatus.isImported ? (
              <button
                type="button"
                onClick={() => onViewDetails(consolidation.exportStatus.activeImport!)}
                className="text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-1.5 transition-colors"
              >
                <Eye size={13} />
                <span>Visualizar registros completos</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenImport('EXPORT_CS', selectedDate)}
                className="text-xs font-bold text-blue-400 hover:underline flex items-center gap-1"
              >
                <span>Importar CS Exportação agora</span>
                <ArrowRight size={13} />
              </button>
            )}
            <span className="text-[11px] text-slate-500">
              Ref: {formatReferenceDate(selectedDate)}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Banner Informativo de Consolidação */}
      {consolidation.isComplete ? (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
            <div>
              <span className="font-bold text-emerald-200">
                Bases de dados completas para {formatReferenceDate(selectedDate)}.
              </span>
              <p className="text-slate-300 text-[11px]">
                Posição do Estoque ({consolidation.totalStockRows} linhas) e CS Exportação ({consolidation.totalExportRows} linhas) consolidadas com sucesso.
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800 uppercase tracking-wider">
            Consolidação Ativa
          </span>
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle size={18} className="text-amber-400 shrink-0" />
            <div>
              <span className="font-bold text-amber-200">
                Dados incompletos para {formatReferenceDate(selectedDate)}.
              </span>
              <p className="text-slate-300 text-[11px]">
                Fonte pendente: <strong>{consolidation.missingSources.join(' e ')}</strong>. A consolidação integral exige a importação de ambos os conjuntos.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const missingType = consolidation.missingSources[0] === 'Posição do Estoque' ? 'STOCK_POSITION' : 'EXPORT_CS';
              onOpenImport(missingType, selectedDate);
            }}
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors shrink-0"
          >
            Importar {consolidation.missingSources[0]}
          </button>
        </div>
      )}

      {/* 4. Bloco Oficial do Motor de Cálculo e Regras de Negócio */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2 text-slate-300 font-bold text-sm">
          <Cpu size={18} className="text-emerald-400" />
          <span>Motor de Cálculo de Necessidade de Compra</span>
        </div>

        <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 text-xs space-y-2">
          <div className="flex items-center gap-2 text-slate-200 font-semibold">
            <Info size={16} className="text-blue-400" />
            <span>{engineResult.statusMessage}</span>
          </div>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            A infraestrutura de importação, armazenamento por data de referência, validação tabular e histórico está totalmente operacional. Assim que o modelo oficial com as fórmulas, cruzamentos e correspondência de colunas for fornecido, as regras determinísticas serão ativadas no motor de cálculo sem necessidade de retrabalho estrutural.
          </p>
        </div>
      </div>

      {/* 5. Painel de Pré-visualização dos Dados da Data Selecionada */}
      {activeImportRecord && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Table size={16} className="text-emerald-400" />
              <h3 className="text-sm font-bold text-white">
                Inspeção de Dados da Data Selecionada
              </h3>
            </div>

            {/* Alternador entre Posição de Estoque e CS Exportação */}
            <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setActivePreviewSource('STOCK_POSITION')}
                disabled={!consolidation.stockStatus.isImported}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${activePreviewSource === 'STOCK_POSITION'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed'
                  }`}
              >
                Estoque ({consolidation.totalStockRows})
              </button>
              <button
                type="button"
                onClick={() => setActivePreviewSource('EXPORT_CS')}
                disabled={!consolidation.exportStatus.isImported}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${activePreviewSource === 'EXPORT_CS'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed'
                  }`}
              >
                CS Exportação ({consolidation.totalExportRows})
              </button>
            </div>
          </div>

          {/* Filtro de Busca */}
          <div className="flex items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => { setSearchFilter(e.target.value); setPreviewPage(1); }}
                placeholder="Filtrar dados exibidos..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
            <button
              type="button"
              onClick={() => onViewDetails(activeImportRecord)}
              className="text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 transition-colors shrink-0"
            >
              <Eye size={13} />
              <span>Ver em tela cheia</span>
            </button>
          </div>

          {/* Tabela de Amostra */}
          <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950">
            <div className="overflow-x-auto max-h-72">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-850 sticky top-0 text-[11px] text-slate-400 font-bold border-b border-slate-800">
                  <tr>
                    <th className="p-2 border-r border-slate-800 text-center w-10">#</th>
                    {activeImportRecord.headers.map((col, idx) => (
                      <th key={idx} className="p-2 border-r border-slate-800 whitespace-nowrap text-slate-300">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono text-[11px] text-slate-300">
                  {paginatedPreviewRows.map((row, rIdx) => {
                    const rowNum = (previewPage - 1) * pageSize + rIdx + 1;
                    return (
                      <tr key={rIdx} className="hover:bg-slate-900/60">
                        <td className="p-2 border-r border-slate-800 text-center text-slate-500 text-[10px]">
                          {rowNum}
                        </td>
                        {activeImportRecord.headers.map((col, cIdx) => (
                          <td key={cIdx} className="p-2 border-r border-slate-800 whitespace-nowrap max-w-[220px] truncate">
                            {row[col] !== undefined && row[col] !== '' ? String(row[col]) : <span className="text-slate-600 italic">vazio</span>}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Paginação da Tabela do Dashboard */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400 pt-1">
            <span>
              Exibindo {filteredPreviewRows.length > 0 ? (previewPage - 1) * pageSize + 1 : 0} a {Math.min(previewPage * pageSize, filteredPreviewRows.length)} de {filteredPreviewRows.length} registros
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewPage(p => Math.max(1, p - 1))}
                disabled={previewPage <= 1}
                className="p-1 rounded-lg border border-slate-800 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="Página anterior"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="px-2 font-semibold text-slate-200 text-xs">
                {previewPage} / {totalPreviewPages}
              </span>
              <button
                type="button"
                onClick={() => setPreviewPage(p => Math.min(totalPreviewPages, p + 1))}
                disabled={previewPage >= totalPreviewPages}
                className="p-1 rounded-lg border border-slate-800 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="Próxima página"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


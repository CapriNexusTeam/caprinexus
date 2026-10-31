import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Search,
  Table,
  Calendar,
  User,
  Layers,
  Clock,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Database
} from 'lucide-react';
import { NecessidadeCompraImportRecord } from '../types';
import { formatReferenceDate } from '../../../../services/purchaseNeedEngine';
import { necessidadeCompraService } from '../../../../services/necessidadeCompraService';

interface NecessidadeCompraDetalhesModalProps {
  importRecord: NecessidadeCompraImportRecord | null;
  onClose: () => void;
}

export const NecessidadeCompraDetalhesModal: React.FC<NecessidadeCompraDetalhesModalProps> = ({
  importRecord,
  onClose
}) => {
  const [rows, setRows] = useState<Record<string, any>[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const pageSize = 30;

  useEffect(() => {
    if (!importRecord) return;
    setLoading(true);
    setSearch('');
    setPage(1);

    necessidadeCompraService.loadDatasetRows(importRecord)
      .then(loadedRows => {
        setRows(loadedRows);
        setLoading(false);
      })
      .catch(err => {
        console.error('Erro ao carregar registros detalhados:', err);
        setLoading(false);
      });
  }, [importRecord]);

  const filteredRows = useMemo(() => {
    if (!search.trim()) return rows;
    const term = search.toLowerCase();
    return rows.filter(row => {
      return Object.values(row).some(val =>
        String(val || '').toLowerCase().includes(term)
      );
    });
  }, [rows, search]);

  const totalPages = Math.ceil(filteredRows.length / pageSize) || 1;
  const paginatedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, page, pageSize]);

  if (!importRecord) return null;

  const datasetLabel = importRecord.datasetType === 'STOCK_POSITION'
    ? 'Posição do Estoque'
    : 'CS Exportação';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-5xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        {/* Cabeçalho */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-slate-900/90 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${importRecord.datasetType === 'STOCK_POSITION'
                ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400'
                : 'bg-blue-500/10 border border-blue-500/20 text-blue-400'
              }`}>
              <Database size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white">
                  {datasetLabel}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                  v{importRecord.version}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${importRecord.status === 'active'
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}>
                  {importRecord.status === 'active' ? 'Ativa' : 'Substituída'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Data de Referência: <span className="font-semibold text-white">{formatReferenceDate(importRecord.referenceDate)}</span> • {importRecord.rowCount} registros • {importRecord.columnCount} colunas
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

        {/* Metadados e Barra de Pesquisa */}
        <div className="p-4 bg-slate-950/60 border-b border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
            <span className="flex items-center gap-1">
              <User size={13} className="text-slate-500" />
              Importado por: <strong className="text-slate-300 font-medium">{importRecord.importedBy}</strong>
            </span>
            <span className="flex items-center gap-1">
              <Clock size={13} className="text-slate-500" />
              Importação: <strong className="text-slate-300 font-medium">{new Date(importRecord.importedAt).toLocaleString('pt-BR')}</strong>
            </span>
            {importRecord.observacao && (
              <span className="italic text-slate-400">
                "{importRecord.observacao}"
              </span>
            )}
          </div>

          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Pesquisar nos registros..."
              className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* Tabela de Registros com Scroll e Cabeçalho Sticky */}
        <div className="flex-1 overflow-auto p-4 bg-slate-950">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-2 text-slate-400 text-xs">
              <Loader2 size={24} className="animate-spin text-emerald-400" />
              <span>Carregando dados da importação...</span>
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="py-16 text-center text-slate-500 text-xs">
              Nenhum registro encontrado {search ? `para a busca "${search}"` : ''}.
            </div>
          ) : (
            <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-900 shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-850 sticky top-0 text-[11px] text-slate-400 font-bold border-b border-slate-800 shadow-sm">
                    <tr>
                      <th className="p-2.5 border-r border-slate-800 text-center w-12 bg-slate-850">
                        #
                      </th>
                      {importRecord.headers.map((col, idx) => (
                        <th key={idx} className="p-2.5 border-r border-slate-800 whitespace-nowrap bg-slate-850 font-semibold text-slate-300">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 font-mono text-[11px] text-slate-300">
                    {paginatedRows.map((row, rIdx) => {
                      const absoluteIndex = (page - 1) * pageSize + rIdx + 1;
                      return (
                        <tr key={rIdx} className="hover:bg-slate-800/40 transition-colors">
                          <td className="p-2 border-r border-slate-800 text-center text-slate-500 text-[10px]">
                            {absoluteIndex}
                          </td>
                          {importRecord.headers.map((col, cIdx) => (
                            <td key={cIdx} className="p-2 border-r border-slate-800 whitespace-nowrap max-w-[240px] truncate">
                              {row[col] !== undefined && row[col] !== '' ? (
                                String(row[col])
                              ) : (
                                <span className="text-slate-600 italic font-sans text-[10px]">vazio</span>
                              )}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Rodapé com Paginação */}
        <div className="p-3 sm:p-4 border-t border-slate-800 bg-slate-900/90 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div>
            Mostrando {filteredRows.length > 0 ? (page - 1) * pageSize + 1 : 0} a {Math.min(page * pageSize, filteredRows.length)} de {filteredRows.length} registros {search && `(filtrados de ${rows.length})`}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-1.5 rounded-lg border border-slate-800 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-slate-300"
              title="Página anterior"
              aria-label="Página anterior"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="px-2 text-xs font-semibold text-slate-200">
              Página {page} de {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-1.5 rounded-lg border border-slate-800 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-slate-300"
              title="Próxima página"
              aria-label="Próxima página"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

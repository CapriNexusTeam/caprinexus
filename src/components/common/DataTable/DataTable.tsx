import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Eye } from 'lucide-react';

export interface ColumnDef<T> {
  key: string;
  header: string;
  width?: string;
  align?: 'left' | 'center' | 'right';
  className?: string;
  render?: (item: T, index: number) => React.ReactNode;
}

export interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T>[];
  keyExtractor: (item: T, index: number) => string;
  pageSize?: number;
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  headerAction?: React.ReactNode;
  onViewDetails?: (item: T) => void;
  emptyMessage?: string;
  emptySubMessage?: string;
  maxHeight?: string;
  isLoading?: boolean;
  className?: string;
}

export function DataTable<T>({
  data,
  columns,
  keyExtractor,
  pageSize = 12,
  title,
  subtitle,
  icon,
  headerAction,
  onViewDetails,
  emptyMessage = 'Nenhum registro encontrado',
  emptySubMessage = 'Não há dados para os filtros ou critérios selecionados.',
  maxHeight = 'max-h-[600px]',
  isLoading = false,
  className = ''
}: DataTableProps<T>) {
  const [currentPage, setCurrentPage] = useState(1);

  // Total de páginas calculadas com base no limite padrão de até 12 registros
  const totalPages = Math.max(1, Math.ceil(data.length / pageSize));

  // Ajusta a página atual se a lista for filtrada e reduzir
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedData = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return data.slice(start, start + pageSize);
  }, [data, safeCurrentPage, pageSize]);

  const startIndex = data.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1;
  const endIndex = Math.min(safeCurrentPage * pageSize, data.length);

  return (
    <div className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden flex flex-col ${className}`}>
      {/* Cabeçalho do Bloco (se houver título ou ações) */}
      {(title || headerAction) && (
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2.5">
            {icon && <div className="text-slate-600 dark:text-slate-300">{icon}</div>}
            <div>
              {title && (
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  {title}
                </h3>
              )}
              {subtitle && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          {headerAction && <div className="flex items-center gap-2">{headerAction}</div>}
        </div>
      )}

      {/* Bloco de Rolagem Interna com Cabeçalho Fixo */}
      <div className={`overflow-x-auto overflow-y-auto ${maxHeight} relative custom-scrollbar`}>
        <table className="w-full text-left border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-slate-800/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-700 shadow-sm">
            <tr>
              {columns.map((col) => {
                const alignClass =
                  col.align === 'center' ? 'text-center' : col.align === 'right' ? 'text-right' : 'text-left';
                return (
                  <th
                    key={col.key}
                    style={{ width: col.width }}
                    className={`px-3.5 py-2.5 font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider text-[11px] select-none ${alignClass} ${col.className || ''}`}
                  >
                    {col.header}
                  </th>
                );
              })}
              {onViewDetails && (
                <th className="px-3.5 py-2.5 font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider text-[11px] text-right select-none w-28">
                  Ações
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading ? (
              <tr>
                <td
                  colSpan={columns.length + (onViewDetails ? 1 : 0)}
                  className="px-4 py-12 text-center text-slate-500"
                >
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="w-6 h-6 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" />
                    <span>Carregando registros...</span>
                  </div>
                </td>
              </tr>
            ) : paginatedData.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (onViewDetails ? 1 : 0)}
                  className="px-4 py-12 text-center text-slate-500"
                >
                  <div className="max-w-sm mx-auto space-y-1">
                    <p className="font-semibold text-slate-700 dark:text-slate-200 text-sm">{emptyMessage}</p>
                    <p className="text-xs text-slate-400">{emptySubMessage}</p>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedData.map((item, index) => {
                const globalIndex = (safeCurrentPage - 1) * pageSize + index;
                const rowKey = keyExtractor(item, globalIndex);
                return (
                  <tr
                    key={rowKey}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    {columns.map((col) => {
                      const alignClass =
                        col.align === 'center' ? 'text-center' : col.align === 'right' ? 'text-right' : 'text-left';
                      return (
                        <td
                          key={col.key}
                          className={`px-3.5 py-2 text-slate-700 dark:text-slate-200 ${alignClass} ${col.className || ''}`}
                        >
                          {col.render ? col.render(item, globalIndex) : (item as any)[col.key]}
                        </td>
                      );
                    })}
                    {onViewDetails && (
                      <td className="px-3.5 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => onViewDetails(item)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                        >
                          <Eye size={13} className="text-slate-500" />
                          <span>Ver detalhes</span>
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Rodapé com Paginação Padrão */}
      <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <div>
          {data.length > 0 ? (
            <span>
              Mostrando <strong className="text-slate-700 dark:text-slate-200">{startIndex}–{endIndex}</strong> de{' '}
              <strong className="text-slate-700 dark:text-slate-200">{data.length}</strong> registros
            </span>
          ) : (
            <span>Nenhum registro</span>
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] mr-1">
              Página <strong className="text-slate-700 dark:text-slate-200">{safeCurrentPage}</strong> de{' '}
              <strong className="text-slate-700 dark:text-slate-200">{totalPages}</strong>
            </span>
            <button
              type="button"
              disabled={safeCurrentPage <= 1}
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              aria-label="Página anterior"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              disabled={safeCurrentPage >= totalPages}
              onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              aria-label="Próxima página"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

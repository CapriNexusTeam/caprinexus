import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Filter, 
  Car, 
  Calendar, 
  Eye, 
  Edit2, 
  Trash2, 
  CheckCircle2, 
  Clock, 
  ArrowUpDown, 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  RotateCcw,
  Gauge,
  User,
  MapPin,
  FileSpreadsheet
} from 'lucide-react';
import { 
  RdvRecord, 
  RdvFilterState, 
  RdvPeriodFilter, 
  RDV_PAYMENT_STATUS_LABELS 
} from '../types/rdv';
import { formatLocalDateBr } from '../services/rdvService';
import { Collaborator } from '../../horasExtras/types';

interface RdvRegistrosTabProps {
  records: RdvRecord[];
  filterState: RdvFilterState;
  onFilterChange: (updates: Partial<RdvFilterState>) => void;
  onResetFilters: () => void;
  collaborators: Collaborator[];
  availableVehicles: string[];
  onOpenDetails: (record: RdvRecord) => void;
  onOpenEdit: (record: RdvRecord) => void;
  onDeleteRecord: (record: RdvRecord) => void;
  onQuickTogglePayment?: (record: RdvRecord) => void;
  onOpenNewRdv: () => void;
  isAuthorizedAdmin: boolean;
}

export const RdvRegistrosTab: React.FC<RdvRegistrosTabProps> = ({
  records,
  filterState,
  onFilterChange,
  onResetFilters,
  collaborators,
  availableVehicles,
  onOpenDetails,
  onOpenEdit,
  onDeleteRecord,
  onQuickTogglePayment,
  onOpenNewRdv,
  isAuthorizedAdmin
}) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(15);
  const [sortField, setSortField] = useState<'date' | 'distanceKm' | 'numRdv'>('date');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  // Ordenação
  const sortedRecords = useMemo(() => {
    return [...records].sort((a, b) => {
      let comparison = 0;
      if (sortField === 'date') {
        comparison = (a.date || '').localeCompare(b.date || '');
      } else if (sortField === 'distanceKm') {
        comparison = (a.distanceKm || 0) - (b.distanceKm || 0);
      } else if (sortField === 'numRdv') {
        comparison = (a.numRdv || '').localeCompare(b.numRdv || '');
      }
      return sortDirection === 'desc' ? -comparison : comparison;
    });
  }, [records, sortField, sortDirection]);

  // Paginação
  const totalPages = Math.ceil(sortedRecords.length / itemsPerPage) || 1;
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedRecords.slice(start, start + itemsPerPage);
  }, [sortedRecords, currentPage, itemsPerPage]);

  const handleSort = (field: 'date' | 'distanceKm' | 'numRdv') => {
    if (sortField === field) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
    setCurrentPage(1);
  };

  const totalKmCalculated = useMemo(() => {
    return records.reduce((sum, r) => sum + (Number(r.distanceKm) || 0), 0);
  }, [records]);

  const periodOptions: Array<{ id: RdvPeriodFilter; label: string }> = [
    { id: 'all', label: 'Todo o histórico' },
    { id: 'today', label: 'Hoje' },
    { id: 'week', label: 'Esta Semana' },
    { id: 'month', label: 'Este Mês' },
    { id: 'custom', label: 'Personalizado' }
  ];

  return (
    <div className="space-y-4">
      
      {/* Barra de Filtros e Busca */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          
          {/* Campo de Busca Livre */}
          <div className="relative flex-1 min-w-[260px] max-w-md">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={filterState.searchTerm || ''}
              onChange={(e) => {
                onFilterChange({ searchTerm: e.target.value });
                setCurrentPage(1);
              }}
              placeholder="Buscar por código, colaborador, veículo, destino..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onResetFilters}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <RotateCcw size={13} />
              <span>Limpar</span>
            </button>

            <button
              type="button"
              onClick={onOpenNewRdv}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-md shadow-teal-600/20 transition-all"
            >
              <Plus size={15} />
              <span>Novo RDV</span>
            </button>
          </div>
        </div>

        {/* Linha de Seletores de Filtro */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
          
          {/* Período */}
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Período
            </label>
            <select
              value={filterState.period}
              onChange={(e) => {
                onFilterChange({ period: e.target.value as any });
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {periodOptions.map(p => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          </div>

          {/* Status Financeiro */}
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Status Financeiro
            </label>
            <select
              value={filterState.paymentStatus || 'ALL'}
              onChange={(e) => {
                onFilterChange({ paymentStatus: e.target.value as any });
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="ALL">Todos os Status</option>
              <option value="PENDING_PAYMENT">{RDV_PAYMENT_STATUS_LABELS.PENDING_PAYMENT}</option>
              <option value="PAID">{RDV_PAYMENT_STATUS_LABELS.PAID}</option>
            </select>
          </div>

          {/* Colaborador */}
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Colaborador
            </label>
            <select
              value={filterState.collaboratorId || ''}
              onChange={(e) => {
                onFilterChange({ collaboratorId: e.target.value });
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="">Todos os Colaboradores</option>
              {collaborators.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.matricula ? `(${c.matricula})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Veículo */}
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Veículo
            </label>
            <select
              value={filterState.vehicle || ''}
              onChange={(e) => {
                onFilterChange({ vehicle: e.target.value });
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="">Todos os Veículos</option>
              {availableVehicles.map(v => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

        </div>

        {/* Datas personalizadas se ativo */}
        {filterState.period === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Data Inicial (Personalizada)
              </label>
              <input
                type="date"
                value={filterState.startDate || ''}
                onChange={(e) => onFilterChange({ startDate: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Data Final (Personalizada)
              </label>
              <input
                type="date"
                value={filterState.endDate || ''}
                onChange={(e) => onFilterChange({ endDate: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>
        )}

      </div>

      {/* Resumo da Tabela e Totalizadores Rápidos */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 px-1">
        <div className="flex items-center gap-3">
          <span>
            Exibindo <strong className="text-slate-800 dark:text-slate-200">{paginatedRecords.length}</strong> de <strong className="text-slate-800 dark:text-slate-200">{records.length}</strong> viagens
          </span>
          <span className="hidden sm:inline">•</span>
          <span className="hidden sm:inline">
            Total do filtro: <strong className="text-teal-600 dark:text-teal-400">{totalKmCalculated.toLocaleString('pt-BR')} km</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span>Por página:</span>
          <select
            value={itemsPerPage}
            onChange={(e) => {
              setItemsPerPage(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 text-xs"
          >
            <option value={10}>10</option>
            <option value={15}>15</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
          </select>
        </div>
      </div>

      {/* Tabela de Registros */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {paginatedRecords.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="inline-flex p-3 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400">
              <Car size={32} />
            </div>
            <h4 className="font-bold text-slate-800 dark:text-slate-200">
              Nenhuma viagem encontrada
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Nenhum relatório de viagem corresponde aos critérios de pesquisa ou filtros selecionados.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenNewRdv}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-md shadow-teal-600/20 transition-all inline-flex items-center gap-1.5"
              >
                <Plus size={14} />
                <span>Lançar Primeiro RDV</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300 font-semibold select-none">
                  <th 
                    className="p-3.5 pl-4 cursor-pointer hover:text-teal-600 dark:hover:text-teal-400 transition-colors"
                    onClick={() => handleSort('numRdv')}
                  >
                    <div className="flex items-center gap-1">
                      <span>Código</span>
                      <ArrowUpDown size={12} className={sortField === 'numRdv' ? 'text-teal-500' : 'text-slate-400'} />
                    </div>
                  </th>
                  <th 
                    className="p-3.5 cursor-pointer hover:text-teal-600 dark:hover:text-teal-400 transition-colors"
                    onClick={() => handleSort('date')}
                  >
                    <div className="flex items-center gap-1">
                      <span>Data</span>
                      <ArrowUpDown size={12} className={sortField === 'date' ? 'text-teal-500' : 'text-slate-400'} />
                    </div>
                  </th>
                  <th className="p-3.5">Colaborador</th>
                  <th className="p-3.5">Veículo</th>
                  <th className="p-3.5">Destino / Endereço</th>
                  <th 
                    className="p-3.5 cursor-pointer hover:text-teal-600 dark:hover:text-teal-400 transition-colors"
                    onClick={() => handleSort('distanceKm')}
                  >
                    <div className="flex items-center gap-1">
                      <span>Km Total</span>
                      <ArrowUpDown size={12} className={sortField === 'distanceKm' ? 'text-teal-500' : 'text-slate-400'} />
                    </div>
                  </th>
                  <th className="p-3.5">Motivo</th>
                  <th className="p-3.5">Status Financeiro</th>
                  <th className="p-3.5 pr-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                {paginatedRecords.map(record => {
                  const isPaid = record.paymentStatus === 'PAID';
                  return (
                    <tr 
                      key={record.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      {/* Código */}
                      <td className="p-3.5 pl-4 font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        <span className="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                          {record.numRdv}
                        </span>
                      </td>

                      {/* Data */}
                      <td className="p-3.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {formatLocalDateBr(record.date)}
                      </td>

                      {/* Colaborador */}
                      <td className="p-3.5 whitespace-nowrap">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {record.collaboratorName}
                        </div>
                        {record.collaboratorDepartment && (
                          <div className="text-[11px] text-slate-400">
                            {record.collaboratorDepartment}
                          </div>
                        )}
                      </td>

                      {/* Veículo */}
                      <td className="p-3.5 whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {record.vehicle}
                      </td>

                      {/* Destino */}
                      <td className="p-3.5 max-w-[220px] truncate" title={record.destination}>
                        {record.destination}
                      </td>

                      {/* Km Total */}
                      <td className="p-3.5 whitespace-nowrap font-bold text-teal-600 dark:text-teal-400">
                        {record.distanceKm.toLocaleString('pt-BR')} km
                      </td>

                      {/* Motivo */}
                      <td className="p-3.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {record.reason}
                      </td>

                      {/* Status Financeiro Badge */}
                      <td className="p-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            isPaid
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                          }`}
                        >
                          {isPaid ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                          {RDV_PAYMENT_STATUS_LABELS[record.paymentStatus]}
                        </span>
                      </td>

                      {/* Ações */}
                      <td className="p-3.5 pr-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          
                          {/* Ação rápida para admin alternar status financeiro */}
                          {isAuthorizedAdmin && onQuickTogglePayment && (
                            <button
                              type="button"
                              onClick={() => onQuickTogglePayment(record)}
                              title={isPaid ? 'Retornar para Pendente' : 'Marcar como Pago'}
                              className={`p-1.5 rounded-lg transition-colors ${
                                isPaid
                                  ? 'text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                  : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                              }`}
                            >
                              {isPaid ? <RotateCcw size={14} /> : <CheckCircle2 size={14} />}
                            </button>
                          )}

                          {/* Ver Detalhes */}
                          <button
                            type="button"
                            onClick={() => onOpenDetails(record)}
                            title="Ver detalhes da viagem"
                            className="p-1.5 text-slate-500 hover:text-teal-600 dark:hover:text-teal-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Eye size={15} />
                          </button>

                          {/* Editar */}
                          {(!isPaid || isAuthorizedAdmin) && (
                            <button
                              type="button"
                              onClick={() => onOpenEdit(record)}
                              title="Editar registro"
                              className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <Edit2 size={14} />
                            </button>
                          )}

                          {/* Excluir (admin) */}
                          {isAuthorizedAdmin && (
                            <button
                              type="button"
                              onClick={() => onDeleteRecord(record)}
                              title="Excluir RDV"
                              className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Rodapé de Paginação */}
        {sortedRecords.length > 0 && (
          <div className="p-3.5 px-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <div>
              Página <strong className="text-slate-700 dark:text-slate-200">{currentPage}</strong> de <strong className="text-slate-700 dark:text-slate-200">{totalPages}</strong>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                aria-label="Página anterior"
              >
                <ChevronLeft size={15} />
              </button>
              
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                aria-label="Próxima página"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>

    </div>
  );
};


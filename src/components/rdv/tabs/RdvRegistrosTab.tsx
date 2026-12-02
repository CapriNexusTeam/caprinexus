// src/components/rdv/tabs/RdvRegistrosTab.tsx
// Tabela Oficial de Registros de Relatórios de Viagem (RDV) - CAPRI NEXUS

import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Car, 
  Calendar, 
  AlertCircle, 
  ArrowUpDown, 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  RotateCcw,
  Navigation,
  User,
  CheckCircle2,
  Clock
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
  onOpenActionModal: (record: RdvRecord) => void;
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
  onOpenActionModal,
  onOpenNewRdv,
  isAuthorizedAdmin
}) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(15);
  const [sortField, setSortField] = useState<'date' | 'distanceKm' | 'numRdv'>('date');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  // Ordenação determinística decrescente padrão (mais novos primeiro)
  const sortedRecords = useMemo(() => {
    return [...records].sort((a, b) => {
      let comparison = 0;
      if (sortField === 'date') {
        comparison = (a.date || '').localeCompare(b.date || '');
        if (comparison === 0) {
          comparison = (a.createdAt || '').localeCompare(b.createdAt || '');
        }
      } else if (sortField === 'distanceKm') {
        comparison = (a.distanceKm || 0) - (b.distanceKm || 0);
      } else if (sortField === 'numRdv') {
        comparison = (a.numRdv || '').localeCompare(b.numRdv || '');
      }
      return sortDirection === 'desc' ? -comparison : comparison;
    });
  }, [records, sortField, sortDirection]);

  // Paginação
  const totalPages = Math.max(1, Math.ceil(sortedRecords.length / itemsPerPage));
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedRecords.slice(start, start + itemsPerPage);
  }, [sortedRecords, currentPage, itemsPerPage]);

  const handleSort = (field: 'date' | 'distanceKm' | 'numRdv') => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
    setCurrentPage(1);
  };

  const totalKmCalculated = useMemo(() => {
    return records.reduce((sum, r) => sum + (Number(r.distanceKm) || 0), 0);
  }, [records]);

  // Ordem de filtros homologada: 1. Todos (default), 2. Personalizado, 3. Este mês, 4. Esta semana, 5. Hoje
  const periodOptions: Array<{ id: RdvPeriodFilter; label: string }> = [
    { id: 'all', label: 'Todos' },
    { id: 'custom', label: 'Personalizado' },
    { id: 'month', label: 'Este mês' },
    { id: 'week', label: 'Esta semana' },
    { id: 'today', label: 'Hoje' }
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
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Limpar</span>
            </button>

            <button
              type="button"
              onClick={onOpenNewRdv}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-md shadow-teal-600/20 transition-all cursor-pointer"
            >
              <Plus size={15} />
              <span>Novo RDV</span>
            </button>
          </div>
        </div>

        {/* Linha de Seletores de Filtro */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
          
          {/* Período (Ordem Homologada) */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Período
            </label>
            <select
              value={filterState.period}
              onChange={(e) => {
                onFilterChange({ period: e.target.value as any });
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium"
            >
              {periodOptions.map(p => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          </div>

          {/* Status Financeiro */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Status Financeiro
            </label>
            <select
              value={filterState.paymentStatus || 'ALL'}
              onChange={(e) => {
                onFilterChange({ paymentStatus: e.target.value as any });
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium"
            >
              <option value="ALL">Todos os Status</option>
              <option value="PENDING_PAYMENT">{RDV_PAYMENT_STATUS_LABELS.PENDING_PAYMENT}</option>
              <option value="PAID">{RDV_PAYMENT_STATUS_LABELS.PAID}</option>
            </select>
          </div>

          {/* Colaborador */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Colaborador
            </label>
            <select
              value={filterState.collaboratorId || ''}
              onChange={(e) => {
                onFilterChange({ collaboratorId: e.target.value });
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium"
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
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Veículo
            </label>
            <select
              value={filterState.vehicle || ''}
              onChange={(e) => {
                onFilterChange({ vehicle: e.target.value });
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium"
            >
              <option value="">Todos os Veículos</option>
              <option value="Carro">Carro (Veículo Próprio)</option>
              <option value="Moto">Moto (Veículo Próprio)</option>
            </select>
          </div>

        </div>

        {/* Datas personalizadas inclusivas */}
        {filterState.period === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Data Inicial (Personalizada)
              </label>
              <input
                type="date"
                value={filterState.startDate || ''}
                onChange={(e) => onFilterChange({ startDate: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono"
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
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono"
              />
            </div>
          </div>
        )}
      </div>

      {/* Barra de Resumo e Paginação */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 px-1">
        <div className="flex items-center gap-4">
          <span>
            Exibindo <strong>{paginatedRecords.length}</strong> de <strong>{records.length}</strong> relatórios
          </span>
          <span className="hidden sm:inline text-slate-300 dark:text-slate-700">•</span>
          <span className="hidden sm:inline">
            Total filtrado: <strong className="text-teal-600 dark:text-teal-400 font-mono">{totalKmCalculated.toFixed(1)} km</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span>Itens por página:</span>
          <select
            value={itemsPerPage}
            onChange={(e) => {
              setItemsPerPage(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300"
          >
            <option value={10}>10</option>
            <option value={15}>15</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
          </select>
        </div>
      </div>

      {/* Tabela de Registros Padronizada: Grade Completa, Cabeçalhos Centralizados, Sticky Header e Scroll Interno */}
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
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
              {(Boolean(filterState.searchTerm) ||
                (filterState.paymentStatus && filterState.paymentStatus !== 'ALL') ||
                Boolean(filterState.collaboratorId) ||
                Boolean(filterState.startDate) ||
                Boolean(filterState.endDate)) && (
                <button
                  type="button"
                  onClick={() => {
                    onResetFilters();
                    setCurrentPage(1);
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw size={13} />
                  <span>Limpar filtros</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenNewRdv}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-md shadow-teal-600/20 transition-all inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={14} />
                <span>Lançar Novo RDV</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="max-h-[580px] overflow-y-auto [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.3)_transparent] overflow-x-auto relative">
            <table className="w-full text-xs border-collapse">
              {/* Cabeçalho Fixo Centralizado com Background Sutil Diferenciado */}
              <thead className="sticky top-0 z-10 shadow-xs">
                <tr className="bg-slate-100/95 dark:bg-slate-800/95 text-slate-800 dark:text-slate-100 font-black uppercase tracking-wider text-[11px] select-none border-b-2 border-slate-300 dark:border-slate-700">
                  <th 
                    className="p-3 text-center border-r border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-200/70 dark:hover:bg-slate-700/60 transition-colors"
                    onClick={() => handleSort('numRdv')}
                    title="Ordenar por Código"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Código</span>
                      <ArrowUpDown size={11} className={sortField === 'numRdv' ? 'text-teal-600' : 'text-slate-400'} />
                    </div>
                  </th>
                  <th 
                    className="p-3 text-center border-r border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-200/70 dark:hover:bg-slate-700/60 transition-colors"
                    onClick={() => handleSort('date')}
                    title="Ordenar por Data"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Data</span>
                      <ArrowUpDown size={11} className={sortField === 'date' ? 'text-teal-600' : 'text-slate-400'} />
                    </div>
                  </th>
                  <th className="p-3 text-center border-r border-slate-200 dark:border-slate-700">
                    Colaborador
                  </th>
                  <th className="p-3 text-center border-r border-slate-200 dark:border-slate-700">
                    Veículo
                  </th>
                  <th className="p-3 text-center border-r border-slate-200 dark:border-slate-700">
                    Destino
                  </th>
                  <th 
                    className="p-3 text-center border-r border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-200/70 dark:hover:bg-slate-700/60 transition-colors"
                    onClick={() => handleSort('distanceKm')}
                    title="Ordenar por Km"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Quilometragem</span>
                      <ArrowUpDown size={11} className={sortField === 'distanceKm' ? 'text-teal-600' : 'text-slate-400'} />
                    </div>
                  </th>
                  <th className="p-3 text-center border-r border-slate-200 dark:border-slate-700">
                    Motivo
                  </th>
                  <th className="p-3 text-center border-r border-slate-200 dark:border-slate-700">
                    Status
                  </th>
                  <th className="p-3 text-center w-24">
                    Ações
                  </th>
                </tr>
              </thead>
              
              {/* Linhas com Grade Completa (Divisórias Verticais e Horizontais) */}
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {paginatedRecords.map((record) => {
                  const isPaid = record.paymentStatus === 'PAID';
                  return (
                    <tr 
                      key={record.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Código RDV */}
                      <td className="p-3 text-center border-r border-slate-200 dark:border-slate-800 whitespace-nowrap font-mono font-bold text-teal-700 dark:text-teal-300">
                        {record.numRdv}
                      </td>

                      {/* Data */}
                      <td className="p-3 text-center border-r border-slate-200 dark:border-slate-800 whitespace-nowrap font-mono font-medium">
                        {formatLocalDateBr(record.date)}
                      </td>

                      {/* Colaborador */}
                      <td className="p-3 text-center border-r border-slate-200 dark:border-slate-800 whitespace-nowrap font-semibold text-slate-900 dark:text-slate-100">
                        {record.collaboratorName}
                      </td>

                      {/* Veículo (Carro / Moto) */}
                      <td className="p-3 text-center border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-medium">
                          <Car size={13} className="text-teal-600 dark:text-teal-400 shrink-0" />
                          <span>{record.vehicleType || record.vehicle}</span>
                        </span>
                      </td>

                      {/* Destino */}
                      <td className="p-3 text-center border-r border-slate-200 dark:border-slate-800 max-w-[200px] truncate" title={record.destination}>
                        {record.destination}
                      </td>

                      {/* Km Total */}
                      <td className="p-3 text-center border-r border-slate-200 dark:border-slate-800 whitespace-nowrap font-mono font-bold text-slate-900 dark:text-white">
                        {record.distanceKm} km
                      </td>

                      {/* Motivo */}
                      <td className="p-3 text-center border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                          {record.reason}
                        </span>
                      </td>

                      {/* Status Financeiro (Informativo, Não Clicável na Célula) */}
                      <td className="p-3 text-center border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold select-none border ${
                            isPaid
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                          }`}
                        >
                          {isPaid ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                          <span>{RDV_PAYMENT_STATUS_LABELS[record.paymentStatus]}</span>
                        </span>
                      </td>

                      {/* Coluna Ações: Apenas o Botão de Exclamação Amarelo */}
                      <td className="p-3 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenActionModal(record)}
                          title="Detalhes e Ações"
                          aria-label={`Detalhes e Ações de ${record.numRdv}`}
                          className="p-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-500 hover:text-amber-400 border border-amber-500/40 transition shadow-xs cursor-pointer inline-flex items-center justify-center transform active:scale-95"
                        >
                          <AlertCircle size={18} strokeWidth={2.3} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Rodapé da Paginação */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs bg-slate-50 dark:bg-slate-950/40">
            <span className="text-slate-500">
              Página <strong>{currentPage}</strong> de <strong>{totalPages}</strong>
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer disabled:cursor-not-allowed"
                title="Página Anterior"
              >
                <ChevronLeft size={16} />
              </button>

              <button
                type="button"
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer disabled:cursor-not-allowed"
                title="Próxima Página"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Search,
  Filter,
  Download,
  Calendar,
  DollarSign,
  Users,
  Edit2,
  Trash2,
  Tag,
  Clock,
  CheckCircle2,
  FileSpreadsheet,
  Layers,
  ChevronDown,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { ConfirmDeleteModal } from '../../common';
import { CargoMovementRecord, ServicePriceItem } from '../types';
import { formatCurrency, formatCurrency4, formatNumber, formatDateBr, exportCargoRecordsToCsv } from '../utils';

interface MovimentacaoRegistrosTabProps {
  records: CargoMovementRecord[];
  priceTable: ServicePriceItem[];
  onOpenNewRecordModal: () => void;
  onEditRecord: (record: CargoMovementRecord) => void;
  onDeleteRecord: (id: string) => void;
  onBatchDeleteRecords?: (ids: string[]) => void;
}

export const MovimentacaoRegistrosTab: React.FC<MovimentacaoRegistrosTabProps> = ({
  records,
  priceTable,
  onOpenNewRecordModal,
  onEditRecord,
  onDeleteRecord,
  onBatchDeleteRecords
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSector, setSelectedSector] = useState<string>('ALL');
  const [selectedService, setSelectedService] = useState<string>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'total_desc' | 'qty_desc'>('date_desc');

  // Selection state for batch actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBatchDeleteModalOpen, setIsBatchDeleteModalOpen] = useState(false);

  // Filtragem dos registros
  const filteredRecords = useMemo(() => {
    return records
      .filter(r => {
        // Busca textual
        const matchSearch =
          r.serviceName.toLowerCase().includes(searchTerm.toLowerCase()) ||
          r.serviceCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (r.workerNames && r.workerNames.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (r.observations && r.observations.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (r.ticketOriginNumber && r.ticketOriginNumber.toLowerCase().includes(searchTerm.toLowerCase()));

        // Filtro de Setor
        const matchSector = selectedSector === 'ALL' || r.sector === selectedSector;

        // Filtro de Serviço
        const matchService = selectedService === 'ALL' || r.serviceCode === selectedService;

        // Filtro de Data
        const matchStartDate = !startDate || r.date >= startDate;
        const matchEndDate = !endDate || r.date <= endDate;

        return matchSearch && matchSector && matchService && matchStartDate && matchEndDate;
      })
      .sort((a, b) => {
        if (sortBy === 'date_desc') return b.date.localeCompare(a.date);
        if (sortBy === 'date_asc') return a.date.localeCompare(b.date);
        if (sortBy === 'total_desc') return b.totalPrice - a.totalPrice;
        if (sortBy === 'qty_desc') return b.quantity - a.quantity;
        return 0;
      });
  }, [records, searchTerm, selectedSector, selectedService, startDate, endDate, sortBy]);

  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedSector, selectedService, startDate, endDate, sortBy]);

  const totalPages = Math.ceil(filteredRecords.length / pageSize) || 1;
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, currentPage, pageSize]);

  // Totais dos filtrados
  const totalVolumeFiltered = filteredRecords.reduce((acc, r) => acc + (Number(r.quantity) || 0), 0);
  const totalAmountFiltered = filteredRecords.reduce((acc, r) => acc + (Number(r.totalPrice) || 0), 0);
  const totalWorkersSum = filteredRecords.reduce((acc, r) => acc + (Number(r.collaboratorsCount) || 0), 0);

  const isAllSelected = filteredRecords.length > 0 && filteredRecords.every(r => selectedIds.includes(r.id));
  const isSomeSelected = filteredRecords.some(r => selectedIds.includes(r.id)) && !isAllSelected;

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredRecords.map(r => r.id));
    }
  };

  const handleToggleSelectRow = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const singleSelectedRecord = useMemo(() => {
    if (selectedIds.length === 1) {
      return records.find(r => r.id === selectedIds[0]);
    }
    return null;
  }, [selectedIds, records]);

  const handleConfirmBatchDelete = () => {
    if (onBatchDeleteRecords) {
      onBatchDeleteRecords(selectedIds);
    } else {
      selectedIds.forEach(id => onDeleteRecord(id));
    }
    setSelectedIds([]);
    setIsBatchDeleteModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner with Stats */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
              LIVRO DE APONTAMENTO • REGISTROS
            </span>
            <span className="text-xs text-slate-500">Histórico de Operações Diárias</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <FileSpreadsheet className="text-amber-500" size={20} />
            Lançamentos de Carga, Descarga e Movimentações
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Cada linha representa um carregamento, descarregamento ou serviço executado na doca a partir de etiquetas físicas assinadas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => exportCargoRecordsToCsv(filteredRecords)}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex items-center gap-1.5"
          >
            <Download size={15} />
            Exportar Lançamentos (CSV)
          </button>

          <button
            onClick={onOpenNewRecordModal}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors flex items-center gap-1.5 shadow-sm"
          >
            <Plus size={16} />
            Novo Lançamento Diário
          </button>
        </div>
      </div>

      {/* Mini Stats Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Registros Filtrados</span>
            <span className="text-lg font-black text-slate-900 dark:text-white font-mono">{filteredRecords.length} lançamentos</span>
          </div>
          <Layers className="text-slate-400" size={22} />
        </div>

        <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Volume Total Movimentado</span>
            <span className="text-lg font-black text-slate-900 dark:text-white font-mono">{formatNumber(totalVolumeFiltered)} unid./sacas</span>
          </div>
          <Users className="text-amber-500" size={22} />
        </div>

        <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Valor Bruto de Produção</span>
            <span className="text-lg font-black text-emerald-600 dark:text-emerald-400 font-mono">{formatCurrency(totalAmountFiltered)}</span>
          </div>
          <DollarSign className="text-emerald-500" size={22} />
        </div>
      </div>

      {/* Filters & Search Control Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search Box */}
          <div className="relative">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Buscar serviço, diarista, etiqueta, obs..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* Sector Filter */}
          <div>
            <select
              value={selectedSector}
              onChange={e => setSelectedSector(e.target.value)}
              className="w-full py-2 px-3 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            >
              <option value="ALL">Todos os Setores</option>
              <option value="RECEBIMENTO">Recebimento</option>
              <option value="EXPEDIÇÃO">Expedição</option>
              <option value="REBENEFÍCIO">Rebenefício</option>
              <option value="DIARISTA">Diarista / Apoio Geral</option>
            </select>
          </div>

          {/* Service Filter */}
          <div>
            <select
              value={selectedService}
              onChange={e => setSelectedService(e.target.value)}
              className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold max-w-xs truncate cursor-pointer"
            >
              <option value="ALL">Todos os Serviços (17 Tipos)</option>
              {priceTable.map(item => (
                <option key={item.code} value={item.code}>
                  {item.code} - {item.name}
                </option>
              ))}
            </select>

            {/* Ordenação */}
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as any)}
              className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold cursor-pointer"
            >
              <option value="date_desc">Mais Recentes Primeiro</option>
              <option value="date_asc">Mais Antigos Primeiro</option>
              <option value="total_desc">Maior Valor (R$)</option>
              <option value="qty_desc">Maior Volume / Quantidade</option>
            </select>
          </div>
        </div>

        {/* Date Range Inputs */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-semibold">De:</span>
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="py-1 px-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-semibold">Até:</span>
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              className="py-1 px-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>
          {(searchTerm || selectedSector !== 'ALL' || selectedService !== 'ALL' || startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setSelectedSector('ALL');
                setSelectedService('ALL');
                setStartDate('');
                setEndDate('');
              }}
              className="text-amber-600 dark:text-amber-400 font-bold hover:underline ml-auto cursor-pointer"
            >
              Limpar Filtros
            </button>
          )}
        </div>
      </div>

      {/* Main Table of Records */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
          <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300 border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700 font-semibold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-3 w-12 text-center">
                  <input 
                    type="checkbox"
                    checked={isAllSelected}
                    ref={el => { if (el) el.indeterminate = isSomeSelected; }}
                    onChange={handleToggleSelectAll}
                    disabled={filteredRecords.length === 0}
                    className="w-4 h-4 rounded border-slate-400 text-amber-500 focus:ring-amber-400 cursor-pointer"
                    title="Selecionar Todos"
                  />
                </th>
                <th className="py-3 px-3">Data / Dia</th>
                <th className="py-3 px-3">Setor</th>
                <th className="py-3 px-3">Serviço / Atividade</th>
                <th className="py-3 px-3 text-right">Quantidade</th>
                <th className="py-3 px-3 text-center">Colaboradores</th>
                <th className="py-3 px-3 text-right">Preço Unit.</th>
                <th className="py-3 px-3 text-right">Total Produção</th>
                <th className="py-3 px-3">Etiqueta / Diaristas / Obs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    Nenhum lançamento encontrado com os filtros selecionados.
                  </td>
                </tr>
              ) : (
                paginatedRecords.map(rec => {
                  const isSelected = selectedIds.includes(rec.id);

                  return (
                    <tr 
                      key={rec.id} 
                      onClick={() => handleToggleSelectRow(rec.id)}
                      className={`cursor-pointer transition-colors select-none ${
                        isSelected 
                          ? 'bg-amber-500/10 dark:bg-amber-950/30' 
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-3 px-3 text-center" onClick={e => e.stopPropagation()}>
                        <input 
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectRow(rec.id)}
                          className="w-4 h-4 rounded border-slate-400 text-amber-500 focus:ring-amber-400 cursor-pointer"
                        />
                      </td>

                      <td className="py-3 px-3 font-medium whitespace-nowrap">
                        <div className="text-slate-900 dark:text-white font-mono font-bold">
                          {formatDateBr(rec.date)}
                        </div>
                        <div className="text-[10px] text-slate-400">{rec.dayOfWeek}</div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {rec.sectorObservacao || rec.sector || 'OPERACIONAL'}
                        </span>
                      </td>

                      <td className="py-3 px-3 font-medium text-slate-900 dark:text-white max-w-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] font-bold text-amber-600 dark:text-amber-400">
                            {rec.serviceCode}
                          </span>
                          <span>{rec.serviceName}</span>
                          {rec.isAfter17h && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                              +17h
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right font-mono whitespace-nowrap font-bold text-slate-900 dark:text-white">
                        {formatNumber(rec.quantity)} <span className="text-[10px] text-slate-400 font-normal">{rec.unit}</span>
                      </td>

                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono font-bold text-[11px]">
                          {rec.collaboratorsCount}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-slate-600 dark:text-slate-400">
                        {formatCurrency4(rec.unitPrice)}
                      </td>

                      <td className="py-3 px-3 text-right font-mono whitespace-nowrap font-bold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(rec.totalPrice)}
                      </td>

                      <td className="py-3 px-3 text-[11px] max-w-sm">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {rec.ticketOriginNumber && (
                            <span className="px-1.5 py-0.2 rounded font-mono font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/40">
                              {rec.ticketOriginNumber}
                            </span>
                          )}
                          {rec.workerNames && (
                            <span className="text-slate-600 dark:text-slate-300 truncate">
                              👥 {rec.workerNames}
                            </span>
                          )}
                        </div>
                        {rec.observations && (
                          <div className="text-[10px] text-slate-400 mt-0.5 truncate">{rec.observations}</div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé Oficial de Paginação */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            Mostrando {filteredRecords.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredRecords.length)} de {filteredRecords.length} registros
          </span>

          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                title="Página Anterior"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="text-[11px] px-2 font-bold text-cyan-600 dark:text-cyan-400">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                title="Próxima Página"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Floating Batch Action Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-slate-700 flex flex-wrap items-center justify-between gap-4 max-w-2xl w-[92%] animate-in slide-in-from-bottom-5 duration-200">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center font-mono font-bold text-xs">
              {selectedIds.length}
            </span>
            <div>
              <div className="text-xs font-black uppercase tracking-wide">
                {selectedIds.length} {selectedIds.length === 1 ? 'Lançamento Selecionado' : 'Lançamentos Selecionados'}
              </div>
              {singleSelectedRecord && (
                <div className="text-[11px] text-slate-400 font-mono">
                  {singleSelectedRecord.serviceCode} • {singleSelectedRecord.serviceName} ({singleSelectedRecord.date})
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {singleSelectedRecord && (
              <button
                type="button"
                onClick={() => onEditRecord(singleSelectedRecord)}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md"
                title="Editar este lançamento"
              >
                <Edit2 size={13} />
                <span>Editar</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsBatchDeleteModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-rose-600/20"
              title="Excluir lançamentos selecionados"
            >
              <Trash2 size={13} />
              <span>Excluir</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer ml-1"
              title="Desmarcar todas"
            >
              <span className="text-xs font-bold">✕</span>
            </button>
          </div>
        </div>
      )}

      {/* Modal de Confirmação de Exclusão em Lote */}
      <ConfirmDeleteModal
        isOpen={isBatchDeleteModalOpen}
        onClose={() => setIsBatchDeleteModalOpen(false)}
        onConfirm={handleConfirmBatchDelete}
        title="Confirmar Exclusão de Lançamentos"
        itemDescription={`${selectedIds.length} lançamento(s) de movimentação de carga`}
        impactWarning="Os registros serão removidos do livro de movimentação permanentemente."
      />
    </div>
  );
};

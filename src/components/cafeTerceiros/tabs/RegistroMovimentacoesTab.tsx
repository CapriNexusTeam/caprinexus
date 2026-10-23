import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Filter,
  Download,
  Plus,
  Edit2,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  Layers,
  Building2,
  SlidersHorizontal,
  FileSpreadsheet,
  Info,
  Calendar,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import {
  ThirdPartyMovement,
  ThirdPartySector,
  ThirdPartyServiceType
} from '../types';
import { REBENEFICIO_MACHINES } from '../mockData';
import { ConfirmDeleteModal } from '../../common/SecurityModals/ConfirmDeleteModal';

interface RegistroMovimentacoesTabProps {
  movements: ThirdPartyMovement[];
  onOpenNewModal: () => void;
  onEditMovement: (mov: ThirdPartyMovement) => void;
  onDeleteMovement: (id: string) => void;
  onBatchDeleteMovements?: (ids: string[]) => void;
}

export const RegistroMovimentacoesTab: React.FC<RegistroMovimentacoesTabProps> = ({
  movements,
  onOpenNewModal,
  onEditMovement,
  onDeleteMovement,
  onBatchDeleteMovements
}) => {
  // Context Filters (conforme planilha F_057)
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL');
  const [selectedSector, setSelectedSector] = useState<string>('ALL');
  const [selectedClient, setSelectedClient] = useState<string>('ALL');
  const [selectedService, setSelectedService] = useState<string>('ALL');
  const [showIncompleteOnly, setShowIncompleteOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Paginação Oficial: 12 registros por página
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  // Selection state for batch actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBatchDeleteModalOpen, setIsBatchDeleteModalOpen] = useState(false);

  // Extract unique clients
  const uniqueClients = useMemo(() => {
    const set = new Set<string>();
    movements.forEach(m => {
      if (m.client) set.add(m.client);
    });
    return Array.from(set);
  }, [movements]);

  // Months available
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    movements.forEach(m => {
      if (m.date) {
        set.add(m.date.substring(0, 7)); // YYYY-MM
      }
    });
    return Array.from(set).sort().reverse();
  }, [movements]);

  // Filtered movements
  const filteredMovements = useMemo(() => {
    return movements.filter(m => {
      if (selectedMonth !== 'ALL' && !m.date.startsWith(selectedMonth)) return false;
      if (selectedSector !== 'ALL' && m.sector !== selectedSector) return false;
      if (selectedClient !== 'ALL' && m.client !== selectedClient) return false;
      if (selectedService !== 'ALL' && m.service !== selectedService) return false;
      if (showIncompleteOnly && !m.incompleteWarning) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesClient = m.client.toLowerCase().includes(q);
        const matchesGuia = m.guiaLote.toLowerCase().includes(q);
        const matchesService = m.service.toLowerCase().includes(q);
        const matchesNotes = (m.notes || '').toLowerCase().includes(q);
        if (!matchesClient && !matchesGuia && !matchesService && !matchesNotes) return false;
      }
      return true;
    });
  }, [
    movements,
    selectedMonth,
    selectedSector,
    selectedClient,
    selectedService,
    showIncompleteOnly,
    searchQuery
  ]);

  // Paginação: Fatiamento em 12 registros por página
  const totalPages = Math.max(1, Math.ceil(filteredMovements.length / pageSize));
  const paginatedMovements = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredMovements.slice(start, start + pageSize);
  }, [filteredMovements, currentPage, pageSize]);

  // Reset de página ao alterar filtros de busca
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedMonth, selectedSector, selectedClient, selectedService, showIncompleteOnly, searchQuery]);

  // KPI Calculations
  const stats = useMemo(() => {
    let totalEntradas = 0;
    let totalPilhaSimples = 0;
    let totalSaidas = 0;
    let totalRebeneficio = 0;
    let incompleteCount = 0;

    filteredMovements.forEach(m => {
      if (m.entradaQtd) totalEntradas += m.entradaQtd;
      if (m.pilhaSimplesQtd) totalPilhaSimples += m.pilhaSimplesQtd;
      if (m.saidaEmbarqueQtd) totalSaidas += m.saidaEmbarqueQtd;
      if (m.service === 'Rebenefício') totalRebeneficio += m.qtdSacas;
      if (m.incompleteWarning) incompleteCount++;
    });

    const saldoArmazenado = totalEntradas - totalSaidas;

    return {
      totalEntradas,
      totalPilhaSimples,
      totalSaidas,
      totalRebeneficio,
      saldoArmazenado,
      incompleteCount,
      totalLinhas: filteredMovements.length
    };
  }, [filteredMovements]);

  const isAllSelected = filteredMovements.length > 0 && filteredMovements.every(m => selectedIds.includes(m.id));
  const isSomeSelected = filteredMovements.some(m => selectedIds.includes(m.id)) && !isAllSelected;

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredMovements.map(m => m.id));
    }
  };

  const handleToggleSelectRow = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const singleSelectedMov = useMemo(() => {
    if (selectedIds.length === 1) {
      return movements.find(m => m.id === selectedIds[0]);
    }
    return null;
  }, [selectedIds, movements]);

  const handleConfirmBatchDelete = () => {
    if (onBatchDeleteMovements) {
      onBatchDeleteMovements(selectedIds);
    } else {
      selectedIds.forEach(id => onDeleteMovement(id));
    }
    setSelectedIds([]);
    setIsBatchDeleteModalOpen(false);
  };

  // Export to CSV
  const handleExportCSV = () => {
    const headers = [
      'Linha',
      'Data',
      'Cliente',
      'Guia/Lote',
      'Serviço',
      'Qtd Sacas',
      'ENT (Entrada)',
      'PS (Pilha Simples)',
      'SD (Saída/Embarque)',
      'PL (Pré-Limpeza)',
      'SDP (Sep. Pedras)',
      'CLASS (Classificador)',
      'MESA (Mesa Densim.)',
      'SEL (Eletrônica)',
      'Setor',
      'Alerta Incompleto',
      'Observações'
    ];

    const rows = filteredMovements.map(m => [
      m.lineIndex,
      m.date,
      `"${m.client}"`,
      `"${m.guiaLote}"`,
      m.service,
      m.qtdSacas,
      m.entradaQtd || '',
      m.pilhaSimplesQtd || '',
      m.saidaEmbarqueQtd || '',
      m.pl || '',
      m.sdp || '',
      m.class || '',
      m.mesa || '',
      m.sel || '',
      m.sector,
      m.incompleteWarning ? 'SIM' : 'NÃO',
      `"${(m.notes || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(';'), ...rows.map(e => e.join(';'))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `F057_Registro_Movimentacoes_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-5">
      {/* Legenda Oficial das Máquinas de Rebenefício (conforme cabeçalho F_057) */}
      <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent rounded-2xl border border-amber-500/20 p-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-black text-xs shrink-0 shadow-xs">
              F_057
            </div>
            <div>
              <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                Legenda Oficial das Máquinas de Rebenefício (Colunas J a N)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Linha de rebenefício da Capricornio Coffees para rastreabilidade lote a lote de clientes externos.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {REBENEFICIO_MACHINES.map(m => (
              <div
                key={m.code}
                className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xs flex items-center gap-1.5"
                title={m.description}
              >
                <span className="font-mono font-black text-xs text-amber-600 dark:text-amber-400">
                  {m.code}
                </span>
                <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                  = {m.name}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Total Entradas (ENT)
            </span>
            <ArrowDownLeft size={16} className="text-emerald-500" />
          </div>
          <p className="text-lg font-black text-slate-900 dark:text-white mt-1 font-mono">
            {stats.totalEntradas.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-400">scs</span>
          </p>
          <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">Recebimento</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Rebenefício
            </span>
            <Layers size={16} className="text-amber-500" />
          </div>
          <p className="text-lg font-black text-slate-900 dark:text-white mt-1 font-mono">
            {stats.totalRebeneficio.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-400">scs</span>
          </p>
          <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">Linha de Máquinas</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Pilha Simples (PS)
            </span>
            <RefreshCw size={16} className="text-blue-500" />
          </div>
          <p className="text-lg font-black text-slate-900 dark:text-white mt-1 font-mono">
            {stats.totalPilhaSimples.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-400">scs</span>
          </p>
          <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold">Manejo Interno</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Saídas / Embarque (SD)
            </span>
            <ArrowUpRight size={16} className="text-indigo-500" />
          </div>
          <p className="text-lg font-black text-slate-900 dark:text-white mt-1 font-mono">
            {stats.totalSaidas.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-400">scs</span>
          </p>
          <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">Expedição</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Saldo em Armazém
            </span>
            <Building2 size={16} className="text-slate-500" />
          </div>
          <p className="text-lg font-black text-slate-900 dark:text-white mt-1 font-mono">
            {stats.saldoArmazenado.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-400">scs</span>
          </p>
          <span className="text-[10px] text-slate-500 font-medium">Entradas - Saídas</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Auditoria de Preench.
            </span>
            {stats.incompleteCount > 0 ? (
              <div className="p-1 rounded-md bg-rose-500/10 text-rose-500">
                <AlertTriangle size={15} />
              </div>
            ) : (
              <div className="p-1 rounded-md bg-emerald-500/10 text-emerald-500">
                <CheckCircle2 size={15} />
              </div>
            )}
          </div>
          <p className="text-lg font-black text-slate-900 dark:text-white mt-1 font-mono">
            {stats.incompleteCount}{' '}
            <span className="text-xs font-normal text-slate-400">
              {stats.incompleteCount === 1 ? 'pendência' : 'pendências'}
            </span>
          </p>
          <span className={`text-[10px] font-bold ${
            stats.incompleteCount > 0 ? 'text-rose-500' : 'text-emerald-500'
          }`}>
            {stats.incompleteCount > 0 ? 'Lotes incompletos' : '100% Auditado'}
          </span>
        </div>
      </div>

      {/* Filter Control Bar (Filtros de Contexto da Planilha F_057) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-2xs space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              placeholder="Buscar por lote, guia (ex: 23/039/26), cliente (Capal, Eisa) ou observações..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400"
            />
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setShowIncompleteOnly(prev => !prev)}
              className={`px-3 py-2 text-xs font-bold rounded-xl border transition-colors flex items-center gap-1.5 ${
                showIncompleteOnly
                  ? 'bg-rose-500 text-white border-rose-600 shadow-xs'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
              }`}
            >
              <AlertTriangle size={14} className={showIncompleteOnly ? 'text-white' : 'text-rose-500'} />
              <span>Ver Somente Incompletos ({stats.incompleteCount})</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="px-3 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors flex items-center gap-1.5"
            >
              <Download size={14} />
              <span>Exportar CSV</span>
            </button>

            <button
              onClick={onOpenNewModal}
              className="px-3.5 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors flex items-center gap-1.5 shadow-xs"
            >
              <Plus size={15} />
              <span>Novo Lançamento</span>
            </button>
          </div>
        </div>

        {/* Dropdowns Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Mês / Ano
            </label>
            <select
              value={selectedMonth}
              onChange={e => setSelectedMonth(e.target.value)}
              className="w-full p-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            >
              <option value="ALL">Todos os Meses</option>
              {availableMonths.map(m => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Setor da Doca / Linha
            </label>
            <select
              value={selectedSector}
              onChange={e => setSelectedSector(e.target.value)}
              className="w-full p-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            >
              <option value="ALL">Todos os Setores</option>
              <option value="Recebimento">Recebimento</option>
              <option value="Rebenefício">Rebenefício</option>
              <option value="Expedição">Expedição</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Cliente (Terceiro)
            </label>
            <select
              value={selectedClient}
              onChange={e => setSelectedClient(e.target.value)}
              className="w-full p-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-semibold"
            >
              <option value="ALL">Todos os Clientes</option>
              {uniqueClients.map(c => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Tipo de Serviço
            </label>
            <select
              value={selectedService}
              onChange={e => setSelectedService(e.target.value)}
              className="w-full p-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            >
              <option value="ALL">Todos os Serviços</option>
              <option value="Recebimento">Recebimento</option>
              <option value="Rebenefício">Rebenefício</option>
              <option value="Pilha Simples">Pilha Simples</option>
              <option value="Embarque">Embarque</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Spreadsheet Grid Table (REGISTRO_DE_MOVIMENTAÇÕES) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/40">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="text-amber-500" size={18} />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Livro Principal de Movimentações — Documento F_057
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold">
              {filteredMovements.length} {filteredMovements.length === 1 ? 'registro' : 'registros'}
            </span>
          </div>

          <div className="text-[11px] text-slate-500">
            Fórmulas ativas: <code className="text-amber-600 dark:text-amber-400 font-mono">ENT = IF(Recebimento), PS = IF(Pilha), SD = IF(Embarque)</code>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-900 text-white font-bold uppercase tracking-wider text-[10px] sticky top-0 z-10">
              <tr>
                <th className="p-3 w-12 text-center">
                  <input 
                    type="checkbox"
                    checked={isAllSelected}
                    ref={el => { if (el) el.indeterminate = isSomeSelected; }}
                    onChange={handleToggleSelectAll}
                    disabled={filteredMovements.length === 0}
                    className="w-4 h-4 rounded border-slate-400 text-amber-500 focus:ring-amber-400 cursor-pointer"
                    title="Selecionar Todos"
                  />
                </th>
                <th className="p-3 w-12 text-center">Linha</th>
                <th className="p-3">Data</th>
                <th className="p-3">Cliente / Exportador</th>
                <th className="p-3">Guia / Lote</th>
                <th className="p-3">Serviço</th>
                <th className="p-3 text-right">Qtd (Scs)</th>
                <th className="p-3 text-right bg-emerald-950/40 text-emerald-300">ENT</th>
                <th className="p-3 text-right bg-blue-950/40 text-blue-300">PS</th>
                <th className="p-3 text-right bg-indigo-950/40 text-indigo-300">SD</th>
                <th className="p-3 text-right">PL</th>
                <th className="p-3 text-right">SDP</th>
                <th className="p-3 text-right">CLASS</th>
                <th className="p-3 text-right">MESA</th>
                <th className="p-3 text-right">SEL</th>
                <th className="p-3">Observações / Detalhes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
              {paginatedMovements.length === 0 ? (
                <tr>
                  <td colSpan={16} className="py-8 text-center text-slate-500">
                    Nenhum registro encontrado com os critérios selecionados.
                  </td>
                </tr>
              ) : (
                paginatedMovements.map((m, idx) => {
                  const isEven = idx % 2 === 0;
                  const hasWarning = m.incompleteWarning;
                  const isSelected = selectedIds.includes(m.id);

                  return (
                    <tr
                      key={m.id}
                      onClick={() => handleToggleSelectRow(m.id)}
                      className={`cursor-pointer transition-colors select-none ${
                        isSelected 
                          ? 'bg-amber-500/10 dark:bg-amber-950/30' 
                          : hasWarning
                          ? 'bg-rose-50/70 dark:bg-rose-950/20 hover:bg-rose-100/70'
                          : isEven
                          ? 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          : 'bg-slate-50/40 dark:bg-slate-800/20 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="p-2.5 text-center" onClick={e => e.stopPropagation()}>
                        <input 
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectRow(m.id)}
                          className="w-4 h-4 rounded border-slate-400 text-amber-500 focus:ring-amber-400 cursor-pointer"
                        />
                      </td>

                      {/* Index / Line */}
                      <td className="p-2.5 text-center font-mono text-[11px] text-slate-400">
                        {m.lineIndex}
                      </td>

                      {/* Date */}
                      <td className="p-2.5 whitespace-nowrap font-mono text-slate-700 dark:text-slate-300">
                        {m.date}
                      </td>

                      {/* Client */}
                      <td className="p-2.5 whitespace-nowrap">
                        <span className="font-bold text-slate-900 dark:text-white px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                          {m.client}
                        </span>
                      </td>

                      {/* Guia / Lote */}
                      <td className="p-2.5 whitespace-nowrap">
                        <span className="font-mono font-black text-amber-700 dark:text-amber-300">
                          {m.guiaLote}
                        </span>
                      </td>

                      {/* Service */}
                      <td className="p-2.5 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            m.service === 'Recebimento'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : m.service === 'Rebenefício'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : m.service === 'Pilha Simples'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                          }`}
                        >
                          {m.service}
                        </span>
                      </td>

                      {/* Qtd Sacas */}
                      <td className="p-2.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {m.qtdSacas.toLocaleString('pt-BR')}
                      </td>

                      {/* ENT (Entrada) */}
                      <td className="p-2.5 text-right font-mono font-bold bg-emerald-500/5 text-emerald-700 dark:text-emerald-300 border-l border-emerald-500/10">
                        {m.entradaQtd !== null ? m.entradaQtd.toLocaleString('pt-BR') : '-'}
                      </td>

                      {/* PS (Pilha Simples) */}
                      <td className="p-2.5 text-right font-mono font-bold bg-blue-500/5 text-blue-700 dark:text-blue-300">
                        {m.pilhaSimplesQtd !== null ? m.pilhaSimplesQtd.toLocaleString('pt-BR') : '-'}
                      </td>

                      {/* SD (Saída/Embarque) */}
                      <td className="p-2.5 text-right font-mono font-bold bg-indigo-500/5 text-indigo-700 dark:text-indigo-300 border-r border-indigo-500/10">
                        {m.saidaEmbarqueQtd !== null ? m.saidaEmbarqueQtd.toLocaleString('pt-BR') : '-'}
                      </td>

                      {/* PL (Pré-Limpeza) */}
                      <td
                        className={`p-2.5 text-right font-mono font-semibold ${
                          m.service === 'Rebenefício' && m.pl === null
                            ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300 font-black'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {m.pl !== null ? m.pl.toLocaleString('pt-BR') : '-'}
                      </td>

                      {/* SDP (Separador de Pedras) */}
                      <td
                        className={`p-2.5 text-right font-mono font-semibold ${
                          m.service === 'Rebenefício' && m.sdp === null
                            ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300 font-black'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {m.sdp !== null ? m.sdp.toLocaleString('pt-BR') : '-'}
                      </td>

                      {/* CLASS (Classificador) */}
                      <td
                        className={`p-2.5 text-right font-mono font-semibold ${
                          m.service === 'Rebenefício' && m.class === null
                            ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300 font-black ring-1 ring-rose-400'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {m.class !== null ? m.class.toLocaleString('pt-BR') : '-'}
                      </td>

                      {/* MESA (Mesa Densimétrica) */}
                      <td
                        className={`p-2.5 text-right font-mono font-semibold ${
                          m.service === 'Rebenefício' && m.mesa === null
                            ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300 font-black'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {m.mesa !== null ? m.mesa.toLocaleString('pt-BR') : '-'}
                      </td>

                      {/* SEL (Selecionadora Eletrônica) */}
                      <td
                        className={`p-2.5 text-right font-mono font-semibold ${
                          m.service === 'Rebenefício' && m.sel === null
                            ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300 font-black'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {m.sel !== null ? m.sel.toLocaleString('pt-BR') : '-'}
                      </td>

                      {/* Notes / Warning details */}
                      <td className="p-2.5 max-w-xs truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {hasWarning && (
                          <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-bold mr-1.5">
                            <AlertTriangle size={12} />
                            Incompleto:
                          </span>
                        )}
                        {m.notes || '-'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {/* Total Footer Row */}
            {filteredMovements.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100 dark:bg-slate-800/80 font-bold text-slate-900 dark:text-white border-t-2 border-slate-300 dark:border-slate-700">
                  <td colSpan={6} className="p-3 text-right uppercase tracking-wider text-[11px]">
                    Totais Consolidados:
                  </td>
                  <td className="p-3 text-right font-mono font-black text-amber-600 dark:text-amber-400">
                    {(stats.totalEntradas + stats.totalPilhaSimples + stats.totalSaidas + stats.totalRebeneficio).toLocaleString('pt-BR')}
                  </td>
                  <td className="p-3 text-right font-mono font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/10">
                    {stats.totalEntradas.toLocaleString('pt-BR')}
                  </td>
                  <td className="p-3 text-right font-mono font-black text-blue-600 dark:text-blue-400 bg-blue-500/10">
                    {stats.totalPilhaSimples.toLocaleString('pt-BR')}
                  </td>
                  <td className="p-3 text-right font-mono font-black text-indigo-600 dark:text-indigo-400 bg-indigo-500/10">
                    {stats.totalSaidas.toLocaleString('pt-BR')}
                  </td>
                  <td colSpan={5} className="p-3 text-center text-slate-500 text-[11px]">
                    Rebenefício acumulado: {stats.totalRebeneficio.toLocaleString('pt-BR')} scs
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Rodapé Oficial da Tabela com Paginação */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-2">
          <span>
            Mostrando {filteredMovements.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredMovements.length)} de {filteredMovements.length} registros
          </span>

          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                title="Página Anterior"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="font-semibold px-1 text-slate-700 dark:text-slate-300">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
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
              {singleSelectedMov && (
                <div className="text-[11px] text-slate-400 font-mono">
                  {singleSelectedMov.client} • {singleSelectedMov.guiaLote} ({singleSelectedMov.service})
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {singleSelectedMov && (
              <button
                type="button"
                onClick={() => onEditMovement(singleSelectedMov)}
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

      {/* Modal Oficial de Exclusão em Lote com Digitação Obrigatória */}
      <ConfirmDeleteModal
        isOpen={isBatchDeleteModalOpen}
        onClose={() => setIsBatchDeleteModalOpen(false)}
        onConfirm={handleConfirmBatchDelete}
        title={`Excluir ${selectedIds.length} Lançamentos Selecionados`}
        itemDescription={`${selectedIds.length} lançamentos do livro de movimentações`}
        impactWarning="Tem certeza que deseja excluir definitivamente os lançamentos selecionados do livro de movimentações? Esta ação não pode ser desfeita."
      />
    </div>
  );
};

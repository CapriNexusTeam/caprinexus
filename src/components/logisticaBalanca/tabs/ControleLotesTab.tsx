// src/components/logisticaBalanca/tabs/ControleLotesTab.tsx
// Aba Oficial de Controle de Lotes (Aferição Lote a Lote: Origem x Balanção x Armazém)

import React, { useState, useMemo } from 'react';
import { 
  Scale, 
  Search, 
  Filter, 
  Calendar, 
  Truck, 
  Hash, 
  FileText, 
  Download, 
  Plus, 
  Edit2, 
  Trash2, 
  TrendingUp, 
  TrendingDown, 
  RefreshCw,
  Layers,
  Building2,
  CheckCircle2,
  SlidersHorizontal,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { ConfirmDeleteModal } from '../../common';
import { ControleLoteRecord } from '../types';
import { calcularMetricasLote, calcularTotaisLotes } from '../mockData';
import { useNotify } from '../../../context/NotificationContext';

interface ControleLotesTabProps {
  records: ControleLoteRecord[];
  onOpenNovoModal: () => void;
  onOpenEditarModal: (record: ControleLoteRecord) => void;
  onDeleteRecord: (id: string) => Promise<void> | void;
  isLoading?: boolean;
}

export const ControleLotesTab: React.FC<ControleLotesTabProps> = ({
  records,
  onOpenNovoModal,
  onOpenEditarModal,
  onDeleteRecord,
  isLoading = false
}) => {
  const { notify } = useNotify();

  // Filtros de Consulta
  const [dataFilter, setDataFilter] = useState<string>('');
  const [guiaFilter, setGuiaFilter] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [recordParaExcluir, setRecordParaExcluir] = useState<ControleLoteRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Paginação Oficial: até 12 registros por página
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 12;

  // Filtragem Dinâmica
  const filteredRecords = useMemo(() => {
    return records.filter(rec => {
      // Filtro por Data
      if (dataFilter && rec.data !== dataFilter) {
        return false;
      }
      // Filtro por Guia (opcional)
      if (guiaFilter.trim()) {
        const gTerm = guiaFilter.trim().toLowerCase();
        const guiaVal = (rec.guia || '').toLowerCase();
        if (!guiaVal.includes(gTerm)) return false;
      }
      // Busca Global (Lote, Contrato, Guia, Observações)
      if (searchTerm.trim()) {
        const s = searchTerm.trim().toLowerCase();
        const matchLote = (rec.lote || '').toLowerCase().includes(s);
        const matchContrato = (rec.contrato || '').toLowerCase().includes(s);
        const matchGuia = (rec.guia || '').toLowerCase().includes(s);
        const matchObs = (rec.observacoes || '').toLowerCase().includes(s);
        if (!matchLote && !matchContrato && !matchGuia && !matchObs) return false;
      }
      return true;
    });
  }, [records, dataFilter, guiaFilter, searchTerm]);

  // Resumo / Totais Calculados Dinamicamente com base nos filtros
  const totais = useMemo(() => {
    return calcularTotaisLotes(filteredRecords);
  }, [filteredRecords]);

  // Paginação
  const totalPages = Math.ceil(filteredRecords.length / pageSize) || 1;
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, currentPage, pageSize]);

  // Limpeza de Filtros
  const handleClearFilters = () => {
    setDataFilter('');
    setGuiaFilter('');
    setSearchTerm('');
    setCurrentPage(1);
  };

  const hasActiveFilters = Boolean(dataFilter || guiaFilter.trim() || searchTerm.trim());

  // Exportação Excel Oficial
  const handleExportExcel = () => {
    try {
      const dataToExport = filteredRecords.map(r => {
        const m = calcularMetricasLote(r);
        return {
          'Data': r.data,
          'Guia': r.guia || '-',
          'Contrato': r.contrato || '-',
          'Lote': r.lote,
          'Qtd Sacas (NF-e)': r.qtdSacasNfe,
          'Peso Origem (kg)': r.pesoOrigemKg,
          'Peso Balanção (kg)': r.pesoBalancaoKg,
          'Peso Armazém (kg)': r.pesoArmazemKg,
          'Peso Saca Balanção (kg)': m.pesoSacaBalancao,
          'Qtd Sacas Físico': m.qtdSacasFisico,
          'Peso Saca Físico (kg)': m.pesoSacaFisico,
          'Dif. Balanção x Origem (kg)': m.diferencaBalancaoOrigem,
          'Dif. Armazém x Balanção (kg)': m.diferencaArmazemBalancao,
          'Dif. Armazém x Origem (kg)': m.diferencaArmazemOrigem,
          'Observações': r.observacoes || ''
        };
      });

      const worksheet = XLSX.utils.json_to_sheet(dataToExport);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Controle_Lotes');

      const fileName = `Controle_Lotes_Balanca_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(workbook, fileName);
      notify.success('Base de dados de Controle de Lotes exportada com sucesso!');
    } catch (err: any) {
      console.error('Erro ao exportar Excel:', err);
      notify.error(`Falha ao exportar planilha: ${err.message || 'Erro desconhecido'}`);
    }
  };

  const formatKg = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(val);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      
      {/* 1. Painel de Resumo / Filtros Dinâmicos */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
          
          {/* Título da Seção */}
          <div className="flex items-center gap-3">
            <div className="p-3 bg-gradient-to-br from-indigo-500 to-purple-600 text-white rounded-2xl shadow-md shadow-indigo-500/20 shrink-0">
              <Scale size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
                  Controle de Lotes • Pesagem
                </h2>
                <span className="bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 text-[10px] font-black px-2.5 py-0.5 rounded-full border border-indigo-200 dark:border-indigo-900/60">
                  {filteredRecords.length} {filteredRecords.length === 1 ? 'Lote' : 'Lotes'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Conferência de quebras e acréscimos entre Origem, Balanção Rodoviário e Armazém
              </p>
            </div>
          </div>

          {/* Botões de Ação Topo */}
          <div className="flex items-center gap-2.5 self-start lg:self-center">
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Download size={15} />
              <span>Exportar Excel</span>
            </button>

            <button
              type="button"
              onClick={onOpenNovoModal}
              className="px-4 py-2 text-xs font-black rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-md shadow-indigo-500/20 active:scale-95 transition flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={16} />
              <span>Novo Lote</span>
            </button>
          </div>
        </div>

        {/* Barra de Filtros Dinâmicos (Data e Guia) */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-5 items-center">
          
          {/* Filtro por Data */}
          <div className="sm:col-span-3">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
              <Calendar size={13} className="text-indigo-500" />
              <span>Filtrar por Data</span>
            </label>
            <input
              type="date"
              value={dataFilter}
              onChange={(e) => {
                setDataFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          {/* Filtro por Guia */}
          <div className="sm:col-span-3">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
              <Truck size={13} className="text-indigo-500" />
              <span>Filtrar por Guia</span>
            </label>
            <div className="relative">
              <input
                type="text"
                value={guiaFilter}
                onChange={(e) => {
                  setGuiaFilter(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Ex: G-77210"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none uppercase font-mono font-bold"
              />
              {guiaFilter && (
                <button
                  type="button"
                  onClick={() => setGuiaFilter('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Busca Global (Lote, Contrato...) */}
          <div className="sm:col-span-4">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
              <Search size={13} className="text-indigo-500" />
              <span>Buscar Lote / Contrato</span>
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Ex: LT-01 ou CT-2026..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none font-bold"
              />
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Botão Limpar Filtros */}
          <div className="sm:col-span-2 sm:self-end">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="w-full py-2 px-3 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <X size={14} />
                <span>Limpar</span>
              </button>
            )}
          </div>
        </div>

        {/* Linha dos 6 Cards / Métricas Calculadas Dinâmicas */}
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 sm:gap-4 mt-6">
          
          {/* Card 1: Qtd. Sacas Recebidas (Físico) */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-900/60">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-300 block truncate">
              Qtd. Sacas Físico
            </span>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="text-xl sm:text-2xl font-black font-mono text-indigo-950 dark:text-white">
                {formatKg(totais.totalSacasFisico)}
              </span>
              <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                scs
              </span>
            </div>
            <span className="text-[9px] text-indigo-600/80 dark:text-indigo-400/80 block mt-0.5 truncate">
              Peso Armazém / 60
            </span>
          </div>

          {/* Card 2: Peso Origem (kg) */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block truncate">
              Peso Origem
            </span>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="text-xl sm:text-2xl font-black font-mono text-slate-900 dark:text-white">
                {formatKg(totais.totalPesoOrigem)}
              </span>
              <span className="text-[10px] font-bold text-slate-500">
                kg
              </span>
            </div>
            <span className="text-[9px] text-slate-400 block mt-0.5 truncate">
              Declarado na Nota
            </span>
          </div>

          {/* Card 3: Peso Balanção (kg) */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block truncate">
              Peso Balanção
            </span>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="text-xl sm:text-2xl font-black font-mono text-slate-900 dark:text-white">
                {formatKg(totais.totalPesoBalancao)}
              </span>
              <span className="text-[10px] font-bold text-indigo-500">
                kg
              </span>
            </div>
            <span className="text-[9px] text-slate-400 block mt-0.5 truncate">
              Balança Rodoviária
            </span>
          </div>

          {/* Card 4: Peso Armazém (kg) */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block truncate">
              Peso Armazém
            </span>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="text-xl sm:text-2xl font-black font-mono text-slate-900 dark:text-white">
                {formatKg(totais.totalPesoArmazem)}
              </span>
              <span className="text-[10px] font-bold text-purple-500">
                kg
              </span>
            </div>
            <span className="text-[9px] text-slate-400 block mt-0.5 truncate">
              Pesagem Interna
            </span>
          </div>

          {/* Card 5: Diferença Armazém x Origem */}
          <div className={`p-3.5 sm:p-4 rounded-2xl border transition-all ${
            totais.diferencaArmazemOrigem < 0 
              ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60' 
              : 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60'
          }`}>
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block truncate">
              Armazém x Origem
            </span>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className={`text-xl sm:text-2xl font-black font-mono ${
                totais.diferencaArmazemOrigem < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
              }`}>
                {totais.diferencaArmazemOrigem > 0 ? '+' : ''}
                {formatKg(totais.diferencaArmazemOrigem)}
              </span>
              <span className="text-[10px] font-bold text-slate-500">
                kg
              </span>
            </div>
            <span className="text-[9px] text-slate-400 block mt-0.5 truncate">
              Total Armazém - Origem
            </span>
          </div>

          {/* Card 6: Diferença Armazém x Balanção */}
          <div className={`p-3.5 sm:p-4 rounded-2xl border transition-all ${
            totais.diferencaArmazemBalancao < 0 
              ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60' 
              : 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60'
          }`}>
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block truncate">
              Armazém x Balanção
            </span>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className={`text-xl sm:text-2xl font-black font-mono ${
                totais.diferencaArmazemBalancao < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
              }`}>
                {totais.diferencaArmazemBalancao > 0 ? '+' : ''}
                {formatKg(totais.diferencaArmazemBalancao)}
              </span>
              <span className="text-[10px] font-bold text-slate-500">
                kg
              </span>
            </div>
            <span className="text-[9px] text-slate-400 block mt-0.5 truncate">
              Total Armazém - Balanção
            </span>
          </div>

        </div>

      </div>

      {/* 2. Tabela Principal de Registros (Lote a Lote) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden">
        
        {/* Cabeçalho da Grade */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers size={18} className="text-indigo-500" />
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              Grade Operacional de Lotes
            </h3>
            <span className="text-xs text-slate-400 font-mono">
              ({filteredRecords.length} {filteredRecords.length === 1 ? 'registro' : 'registros'})
            </span>
          </div>
          <span className="text-[11px] text-slate-400 hidden sm:inline-block">
            * Valores calculados automaticamente pelo sistema
          </span>
        </div>

        {/* Tabela Responsiva */}
        <div className="overflow-x-auto max-h-[600px] overflow-y-auto custom-scrollbar">
          <table className="w-full text-left border-collapse min-w-[1100px]">
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800">
              <tr className="text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                <th className="py-3 px-3.5">Data</th>
                <th className="py-3 px-3.5">Guia</th>
                <th className="py-3 px-3.5">Contrato</th>
                <th className="py-3 px-3.5">Lote</th>
                <th className="py-3 px-3.5 text-right">Qtd Sacas (NF)</th>
                <th className="py-3 px-3.5 text-right">Peso Origem (kg)</th>
                <th className="py-3 px-3.5 text-right">Peso Balanção (kg)</th>
                <th className="py-3 px-3.5 text-right">Peso Armazém (kg)</th>
                <th className="py-3 px-3.5 text-right text-indigo-600 dark:text-indigo-400">Peso/Sc Balanção</th>
                <th className="py-3 px-3.5 text-right text-indigo-600 dark:text-indigo-400">Qtd Scs Físico</th>
                <th className="py-3 px-3.5 text-right text-indigo-600 dark:text-indigo-400">Peso/Sc Físico</th>
                <th className="py-3 px-3.5 text-right">Dif. Balanção x Origem</th>
                <th className="py-3 px-3.5 text-right">Dif. Armazém x Balanção</th>
                <th className="py-3 px-3.5 text-center w-20">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {paginatedRecords.length === 0 ? (
                <tr>
                  <td colSpan={14} className="py-12 text-center text-slate-400">
                    <Scale size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-2 opacity-50" />
                    <p className="font-bold">Nenhum registro de lote encontrado.</p>
                    <p className="text-[11px] mt-0.5">
                      {hasActiveFilters ? 'Tente ajustar ou limpar os filtros aplicados.' : 'Clique em "Novo Lote" para iniciar os lançamentos.'}
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedRecords.map((r) => {
                  const m = calcularMetricasLote(r);
                  return (
                    <tr 
                      key={r.id}
                      className="hover:bg-indigo-50/30 dark:hover:bg-indigo-950/20 transition-colors"
                    >
                      <td className="py-2.5 px-3.5 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {r.data}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {r.guia || '-'}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {r.contrato || '-'}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono font-black text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                        {r.lote}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono font-bold text-right text-slate-800 dark:text-slate-200">
                        {r.qtdSacasNfe}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono text-right text-slate-600 dark:text-slate-300">
                        {formatKg(r.pesoOrigemKg)}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono font-bold text-right text-slate-900 dark:text-white">
                        {formatKg(r.pesoBalancaoKg)}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono font-bold text-right text-purple-700 dark:text-purple-300">
                        {formatKg(r.pesoArmazemKg)}
                      </td>

                      {/* Colunas Automáticas */}
                      <td className="py-2.5 px-3.5 font-mono text-right font-bold text-slate-700 dark:text-slate-300 bg-slate-50/50 dark:bg-slate-800/30">
                        {m.pesoSacaBalancao > 0 ? `${m.pesoSacaBalancao.toFixed(2)}` : '-'}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono text-right font-black text-indigo-700 dark:text-indigo-300 bg-slate-50/50 dark:bg-slate-800/30">
                        {m.qtdSacasFisico > 0 ? m.qtdSacasFisico.toFixed(2) : '-'}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono text-right font-bold text-slate-700 dark:text-slate-300 bg-slate-50/50 dark:bg-slate-800/30">
                        {m.pesoSacaFisico > 0 ? `${m.pesoSacaFisico.toFixed(2)}` : '-'}
                      </td>
                      <td className={`py-2.5 px-3.5 font-mono font-bold text-right whitespace-nowrap ${
                        m.diferencaBalancaoOrigem < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                      }`}>
                        {m.diferencaBalancaoOrigem > 0 ? '+' : ''}
                        {formatKg(m.diferencaBalancaoOrigem)}
                      </td>
                      <td className={`py-2.5 px-3.5 font-mono font-bold text-right whitespace-nowrap ${
                        m.diferencaArmazemBalancao < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                      }`}>
                        {m.diferencaArmazemBalancao > 0 ? '+' : ''}
                        {formatKg(m.diferencaArmazemBalancao)}
                      </td>

                      {/* Ações */}
                      <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenEditarModal(r)}
                            title="Editar Lote"
                            className="p-1 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setRecordParaExcluir(r)}
                            title="Excluir Lote"
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé Oficial de Paginação */}
        <div className="p-3.5 sm:p-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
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
              <span className="text-[11px] px-2 font-bold text-indigo-600 dark:text-indigo-400">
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

      {/* Modal de Confirmação de Exclusão */}
      {recordParaExcluir && (
        <ConfirmDeleteModal
          isOpen={!!recordParaExcluir}
          onClose={() => setRecordParaExcluir(null)}
          onConfirm={async () => {
            try {
              setIsDeleting(true);
              await onDeleteRecord(recordParaExcluir.id);
              setRecordParaExcluir(null);
            } finally {
              setIsDeleting(false);
            }
          }}
          title="Excluir Lote Operacional"
          itemDescription={`Lote: ${recordParaExcluir.lote} (Contrato: ${recordParaExcluir.contrato})`}
          impactWarning="Esta ação removerá o registro de aferição de peso do lote permanentemente."
          isLoading={isDeleting}
        />
      )}
    </div>
  );
};

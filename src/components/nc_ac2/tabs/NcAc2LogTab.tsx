// src/components/nc_ac2/tabs/NcAc2LogTab.tsx
// Aba Oficial de Log de Auditoria da NCAC 2 Integrada

import React, { useState, useMemo } from 'react';
import { 
  FileText, 
  Search, 
  Filter, 
  Calendar, 
  User, 
  Clock, 
  ShieldCheck, 
  ChevronLeft, 
  ChevronRight, 
  Download, 
  X,
  Layers,
  FileSpreadsheet
} from 'lucide-react';
import { NcAc2Log } from '../../../types/ncAc2Types';
import * as XLSX from 'xlsx';

interface NcAc2LogTabProps {
  logs: NcAc2Log[];
}

export const NcAc2LogTab: React.FC<NcAc2LogTabProps> = ({ logs }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [acaoFilter, setAcaoFilter] = useState<string>('TODAS');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 15;

  // Ações distintas presentes nos logs
  const acoesDisponiveis = useMemo(() => {
    const set = new Set<string>();
    logs.forEach(l => {
      if (l.acao) set.add(l.acao);
    });
    return Array.from(set).sort();
  }, [logs]);

  // Logs filtrados
  const filteredLogs = useMemo(() => {
    return logs.filter(l => {
      const matchAcao = acaoFilter === 'TODAS' || l.acao === acaoFilter;
      const term = searchTerm.toLowerCase();
      const matchSearch = !term ||
        l.acao.toLowerCase().includes(term) ||
        l.evento.toLowerCase().includes(term) ||
        l.detalhes.toLowerCase().includes(term) ||
        l.usuario.toLowerCase().includes(term) ||
        (l.dataHora || '').toLowerCase().includes(term);

      return matchAcao && matchSearch;
    });
  }, [logs, acaoFilter, searchTerm]);

  // Paginação
  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const displayedLogs = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [filteredLogs, currentPage, pageSize]);

  // Exportar logs para Excel
  const handleExportExcel = () => {
    const data = filteredLogs.map(l => ({
      'Data/Hora': l.dataHora,
      'Ação': l.acao,
      'Evento': l.evento,
      'Detalhes': l.detalhes,
      'Usuário': l.usuario,
      'ID Registro': l.registroId || '-'
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Logs Auditoria NCAC');
    XLSX.writeFile(wb, `NCAC2_Logs_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <div className="space-y-6">
      
      {/* BARRA SUPERIOR: PESQUISA, FILTROS E EXPORTAÇÃO */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        
        {/* Pesquisa */}
        <div className="relative flex-1 w-full md:w-auto">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Buscar por ação, evento, detalhes ou usuário..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-emerald-500 text-xs"
          />
        </div>

        {/* Filtros e Exportação */}
        <div className="flex items-center space-x-3 w-full md:w-auto justify-end">
          <select
            value={acaoFilter}
            onChange={(e) => {
              setAcaoFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold outline-none"
          >
            <option value="TODAS">Todas as Ações ({logs.length})</option>
            {acoesDisponiveis.map(ac => (
              <option key={ac} value={ac}>{ac}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportExcel}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center space-x-2 transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Exportar Logs</span>
          </button>
        </div>
      </div>

      {/* TABELA DE AUDITORIA */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden animate-fadeIn">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4 whitespace-nowrap">Data / Hora</th>
                <th className="py-3 px-4 whitespace-nowrap">Ação Realizada</th>
                <th className="py-3 px-4">Evento / Identificador</th>
                <th className="py-3 px-4">Detalhes Técnicos</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Usuário Responsável</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {displayedLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400 italic">
                    Nenhum registro de log encontrado com os filtros selecionados.
                  </td>
                </tr>
              ) : (
                displayedLogs.map(item => (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap text-slate-500 font-mono text-[11px]">
                      {item.dataHora}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap font-bold text-slate-900 dark:text-white">
                      <span className="px-2 py-0.5 rounded text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                        {item.acao}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-semibold text-emerald-700 dark:text-emerald-400 max-w-[200px]">
                      {item.evento}
                    </td>

                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-[340px]">
                      {item.detalhes}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap text-right font-medium text-slate-800 dark:text-slate-200">
                      {item.usuario}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PAGINAÇÃO */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center space-x-2 pt-2">
          <button
            type="button"
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs text-slate-500 font-semibold px-2">
            Página {currentPage} de {totalPages} ({filteredLogs.length} eventos)
          </span>
          <button
            type="button"
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

    </div>
  );
};

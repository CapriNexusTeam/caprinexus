import React, { useState, useMemo } from 'react';
import { 
  Calendar, 
  Layers, 
  Eye, 
  Trash2, 
  RefreshCw, 
  Search, 
  FileSpreadsheet, 
  CheckCircle2, 
  Clock, 
  User, 
  Filter,
  Plus
} from 'lucide-react';
import { 
  NecessidadeCompraImportRecord, 
  NecessidadeCompraDatasetType 
} from '../types';
import { formatReferenceDate } from '../../../../services/purchaseNeedEngine';
import { necessidadeCompraService } from '../../../../services/necessidadeCompraService';

interface NecessidadeCompraHistoricoTabProps {
  imports: NecessidadeCompraImportRecord[];
  onViewDetails: (record: NecessidadeCompraImportRecord) => void;
  onOpenImport: (defaultType?: NecessidadeCompraDatasetType, defaultDate?: string) => void;
  onRefresh: () => void;
}

export const NecessidadeCompraHistoricoTab: React.FC<NecessidadeCompraHistoricoTabProps> = ({
  imports,
  onViewDetails,
  onOpenImport,
  onRefresh
}) => {
  const [search, setSearch] = useState<string>('');
  const [filterType, setFilterType] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredImports = useMemo(() => {
    return imports.filter(item => {
      // Filtro de tipo
      if (filterType !== 'ALL' && item.datasetType !== filterType) return false;
      // Filtro de status
      if (filterStatus !== 'ALL' && item.status !== filterStatus) return false;
      // Filtro de busca
      if (search.trim()) {
        const term = search.toLowerCase();
        const refDateFormatted = formatReferenceDate(item.referenceDate).toLowerCase();
        const matchesDate = item.referenceDate.toLowerCase().includes(term) || refDateFormatted.includes(term);
        const matchesUser = item.importedBy.toLowerCase().includes(term);
        const matchesObs = (item.observacao || '').toLowerCase().includes(term);
        const matchesType = (item.datasetType === 'STOCK_POSITION' ? 'estoque' : 'exportação').includes(term);
        if (!matchesDate && !matchesUser && !matchesObs && !matchesType) return false;
      }
      return true;
    });
  }, [imports, filterType, filterStatus, search]);

  const handleDelete = async (importRecord: NecessidadeCompraImportRecord) => {
    const datasetLabel = importRecord.datasetType === 'STOCK_POSITION' ? 'Posição do Estoque' : 'CS Exportação';
    const confirmMessage = `Tem certeza de que deseja excluir a importação de ${datasetLabel} referente a ${formatReferenceDate(importRecord.referenceDate)} (v${importRecord.version})?\n\nEsta ação removerá a visualização deste registro no sistema.`;
    
    if (!window.confirm(confirmMessage)) return;

    try {
      setDeletingId(importRecord.id);
      await necessidadeCompraService.deleteImport(importRecord.id);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Erro ao excluir importação.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Barra de Filtros e Busca */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          {/* Busca */}
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por data, usuário..."
              className="w-full bg-slate-950 border border-slate-750 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          {/* Filtro de Tipo */}
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="bg-slate-950 border border-slate-750 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          >
            <option value="ALL">Todos os Tipos</option>
            <option value="STOCK_POSITION">Posição do Estoque</option>
            <option value="EXPORT_CS">CS Exportação</option>
          </select>

          {/* Filtro de Status */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-slate-950 border border-slate-750 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          >
            <option value="ALL">Todos os Status</option>
            <option value="active">Somente Ativas</option>
            <option value="superseded">Substituídas / Anteriores</option>
          </select>
        </div>

        <div className="flex items-center gap-2 self-end md:self-auto">
          <button
            type="button"
            onClick={onRefresh}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            title="Atualizar histórico"
            aria-label="Atualizar histórico"
          >
            <RefreshCw size={15} />
          </button>

          <button
            type="button"
            onClick={() => onOpenImport()}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-md shadow-emerald-950/40 flex items-center gap-1.5 transition-all"
          >
            <Plus size={14} />
            <span>Nova Importação</span>
          </button>
        </div>
      </div>

      {/* Tabela do Histórico */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-850 text-[11px] text-slate-400 font-bold border-b border-slate-800">
              <tr>
                <th className="p-3 border-r border-slate-800">Data de Referência</th>
                <th className="p-3 border-r border-slate-800">Tipo da Fonte</th>
                <th className="p-3 border-r border-slate-800 text-center">Versão</th>
                <th className="p-3 border-r border-slate-800 text-center">Linhas</th>
                <th className="p-3 border-r border-slate-800 text-center">Colunas</th>
                <th className="p-3 border-r border-slate-800">Importado por</th>
                <th className="p-3 border-r border-slate-800">Data da Importação</th>
                <th className="p-3 border-r border-slate-800 text-center">Status</th>
                <th className="p-3 text-center w-28">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-300">
              {filteredImports.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-12 text-center text-slate-500">
                    <FileSpreadsheet size={32} className="mx-auto mb-2 opacity-30" />
                    <span>Nenhum registro de importação encontrado.</span>
                  </td>
                </tr>
              ) : (
                filteredImports.map((item) => {
                  const isStock = item.datasetType === 'STOCK_POSITION';
                  return (
                    <tr key={item.id} className="hover:bg-slate-850/50 transition-colors">
                      {/* Data de Referência */}
                      <td className="p-3 border-r border-slate-800 font-bold text-white whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Calendar size={13} className="text-emerald-400" />
                          <span>{formatReferenceDate(item.referenceDate)}</span>
                        </div>
                      </td>

                      {/* Tipo */}
                      <td className="p-3 border-r border-slate-800 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          isStock 
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                            : 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                        }`}>
                          <Layers size={11} />
                          {isStock ? 'Posição do Estoque' : 'CS Exportação'}
                        </span>
                      </td>

                      {/* Versão */}
                      <td className="p-3 border-r border-slate-800 text-center font-mono font-bold text-slate-200">
                        v{item.version}
                      </td>

                      {/* Linhas */}
                      <td className="p-3 border-r border-slate-800 text-center font-mono font-semibold text-emerald-400">
                        {item.rowCount}
                      </td>

                      {/* Colunas */}
                      <td className="p-3 border-r border-slate-800 text-center font-mono text-slate-400">
                        {item.columnCount}
                      </td>

                      {/* Importado por */}
                      <td className="p-3 border-r border-slate-800 text-slate-300 truncate max-w-[180px]">
                        <span className="flex items-center gap-1" title={item.importedBy}>
                          <User size={12} className="text-slate-500 shrink-0" />
                          <span className="truncate">{item.importedBy}</span>
                        </span>
                      </td>

                      {/* Data da Importação */}
                      <td className="p-3 border-r border-slate-800 text-slate-400 whitespace-nowrap text-[11px]">
                        <div className="flex items-center gap-1">
                          <Clock size={12} className="text-slate-500" />
                          <span>{new Date(item.importedAt).toLocaleString('pt-BR')}</span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="p-3 border-r border-slate-800 text-center whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          item.status === 'active' 
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                        }`}>
                          {item.status === 'active' ? 'Ativa' : 'Substituída'}
                        </span>
                      </td>

                      {/* Ações */}
                      <td className="p-3 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onViewDetails(item)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white transition-colors"
                            title="Visualizar dados completos"
                            aria-label="Visualizar dados"
                          >
                            <Eye size={14} />
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenImport(item.datasetType, item.referenceDate)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-emerald-950/80 text-slate-300 hover:text-emerald-400 transition-colors"
                            title="Substituir / Gerar nova versão"
                            aria-label="Substituir importação"
                          >
                            <RefreshCw size={14} />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            disabled={deletingId === item.id}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/80 text-slate-300 hover:text-rose-400 transition-colors disabled:opacity-40"
                            title="Excluir importação"
                            aria-label="Excluir importação"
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

        {/* Rodapé da Tabela */}
        <div className="p-3 border-t border-slate-800 bg-slate-850/60 text-xs text-slate-400 flex items-center justify-between">
          <span>
            Total de importações no histórico: <strong className="text-white">{filteredImports.length}</strong>
          </span>
          <span className="text-[11px] text-slate-500">
            Ordenado da data de referência mais recente para a mais antiga.
          </span>
        </div>
      </div>
    </div>
  );
};


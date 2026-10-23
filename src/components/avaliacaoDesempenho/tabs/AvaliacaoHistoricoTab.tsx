import React, { useState, useMemo, useEffect } from 'react';
import { AvaliacaoDesempenhoItem, CargoOperacional, DesempenhoClassificacao } from '../../../types';
import { CARGOS_DISPONIVEIS, CLASSIFICACAO_CONFIG } from '../types';
import { 
  Search, 
  Filter, 
  Eye, 
  Trash2, 
  Plus, 
  Award, 
  TrendingUp, 
  Star, 
  Calendar, 
  User, 
  Briefcase,
  LayoutGrid,
  Table as TableIcon
} from 'lucide-react';
import { AvaliacaoFichaModal } from '../components/AvaliacaoFichaModal';
import { ConfirmDeleteModal } from '../../common';

interface AvaliacaoHistoricoTabProps {
  avaliacoes: AvaliacaoDesempenhoItem[];
  onDeleteAvaliacao: (id: string) => Promise<void>;
  onNavigateToNova: () => void;
  canManage: boolean;
}

export const AvaliacaoHistoricoTab: React.FC<AvaliacaoHistoricoTabProps> = ({
  avaliacoes,
  onDeleteAvaliacao,
  onNavigateToNova,
  canManage
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCargo, setSelectedCargo] = useState<string>('TODOS');
  const [selectedClassificacao, setSelectedClassificacao] = useState<string>('TODOS');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  // Modal da Ficha
  const [selectedFicha, setSelectedFicha] = useState<AvaliacaoDesempenhoItem | null>(null);

  // Paginação Oficial (12 registros por página)
  const ITEMS_PER_PAGE = 12;
  const [currentPage, setCurrentPage] = useState(1);

  // Exclusão Segura com ConfirmDeleteModal
  const [deleteTarget, setDeleteTarget] = useState<AvaliacaoDesempenhoItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Filtragem dinâmica
  const filtered = useMemo(() => {
    return avaliacoes.filter(item => {
      const matchesSearch = 
        !searchTerm.trim() ||
        item.colaboradorNome.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.cargo.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.gestorAvaliador.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.periodo.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesCargo = selectedCargo === 'TODOS' || item.cargo === selectedCargo;
      const matchesClass = selectedClassificacao === 'TODOS' || item.classificacao === selectedClassificacao;

      return matchesSearch && matchesCargo && matchesClass;
    });
  }, [avaliacoes, searchTerm, selectedCargo, selectedClassificacao]);

  // Reset de página ao filtrar
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedCargo, selectedClassificacao]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filtered.slice(start, start + ITEMS_PER_PAGE);
  }, [filtered, currentPage]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await onDeleteAvaliacao(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      console.error('Erro ao excluir avaliação:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Barra de Filtros e Ações */}
      <div className="p-5 rounded-xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
        
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          
          {/* Busca */}
          <div className="relative flex-1">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por colaborador, cargo, gestor ou período..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                Limpar
              </button>
            )}
          </div>

          {/* Alternador de Visão e Botão Nova Avaliação */}
          <div className="flex items-center gap-2">
            <div className="flex items-center p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`p-1.5 rounded-xl transition-colors ${
                  viewMode === 'cards' 
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs' 
                    : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
                }`}
                title="Visualização em Cards"
              >
                <LayoutGrid size={18} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-xl transition-colors ${
                  viewMode === 'table' 
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs' 
                    : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
                }`}
                title="Visualização em Tabela"
              >
                <TableIcon size={18} />
              </button>
            </div>

            <button
              type="button"
              onClick={onNavigateToNova}
              className="px-4 py-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-indigo-600/20 transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus size={16} />
              <span>Nova Avaliação</span>
            </button>
          </div>

        </div>

        {/* Linha de Filtros Dropdowns */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
          
          <div className="flex items-center gap-1.5 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
            <Filter size={13} />
            <span>Filtros:</span>
          </div>

          {/* Filtro de Cargo */}
          <select
            value={selectedCargo}
            onChange={(e) => setSelectedCargo(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="TODOS">Todos os Cargos</option>
            {CARGOS_DISPONIVEIS.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          {/* Filtro de Classificação */}
          <select
            value={selectedClassificacao}
            onChange={(e) => setSelectedClassificacao(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="TODOS">Todas as Classificações</option>
            {Object.keys(CLASSIFICACAO_CONFIG).map(k => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>

          <span className="ml-auto text-[11px] text-slate-400">
            Mostrando <strong>{filtered.length}</strong> de {avaliacoes.length} avaliação(ões)
          </span>

        </div>

      </div>

      {/* Lista de Avaliações */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center rounded-3xl bg-white/60 dark:bg-slate-900/60 backdrop-blur-md border border-dashed border-slate-300 dark:border-slate-800 space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
            <Award size={28} />
          </div>
          <h4 className="text-base font-bold text-slate-800 dark:text-slate-200">
            Nenhuma avaliação encontrada
          </h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Não encontramos avaliações com os filtros selecionados.
          </p>
          <button
            type="button"
            onClick={onNavigateToNova}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider"
          >
            Cadastrar Avaliação
          </button>
        </div>
      ) : viewMode === 'cards' ? (
        
        /* MODO CARDS */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {paginated.map(item => {
            const classConfig = CLASSIFICACAO_CONFIG[item.classificacao] || CLASSIFICACAO_CONFIG['Atende Plenamente'];
            return (
              <div
                key={item.id}
                className="p-6 rounded-xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-indigo-500/40 transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  
                  {/* Cabeçalho do Card */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-lg">
                        {item.cargo}
                      </span>
                      <h4 className="text-base font-black text-slate-900 dark:text-slate-100 mt-1">
                        {item.colaboradorNome}
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        {item.periodo} • {item.setor}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="text-2xl font-black text-slate-900 dark:text-slate-100">
                        {item.notaFinal}%
                      </span>
                    </div>
                  </div>

                  {/* Badge de Classificação */}
                  <div className="pt-1">
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black border ${classConfig.bg} ${classConfig.text} ${classConfig.border}`}>
                      <span>{item.classificacao}</span>
                    </span>
                  </div>

                  {/* Detalhamento das Notas */}
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400">Metas (50%)</span>
                      <p className="text-sm font-black text-emerald-600 dark:text-emerald-400">{item.notaMetas}%</p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400">Competências (50%)</span>
                      <p className="text-sm font-black text-blue-600 dark:text-blue-400">{item.notaCompetencias}%</p>
                    </div>
                  </div>

                  {/* Feedback Resumido */}
                  {item.pontosFortes && (
                    <div className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      <strong className="text-slate-800 dark:text-slate-200">Destaque: </strong>
                      {item.pontosFortes}
                    </div>
                  )}

                </div>

                {/* Rodapé do Card */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-[11px] text-slate-400">
                    Avaliador: <strong className="text-slate-600 dark:text-slate-300">{item.gestorAvaliador}</strong>
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedFicha(item)}
                      className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                      title="Ver Ficha Completa"
                    >
                      <Eye size={13} />
                      <span>Ficha</span>
                    </button>

                    {canManage && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                        title="Excluir Avaliação"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>

              </div>
            );
          })}
        </div>

      ) : (

        /* MODO TABELA */
        <div className="rounded-xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="p-4">Colaborador</th>
                  <th className="p-4">Cargo</th>
                  <th className="p-4">Período</th>
                  <th className="p-4 text-center">Metas</th>
                  <th className="p-4 text-center">Competências</th>
                  <th className="p-4 text-center">Nota Final</th>
                  <th className="p-4">Classificação</th>
                  <th className="p-4">Gestor</th>
                  <th className="p-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginated.map(item => {
                  const classConfig = CLASSIFICACAO_CONFIG[item.classificacao] || CLASSIFICACAO_CONFIG['Atende Plenamente'];
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="p-4 font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {item.colaboradorNome}
                      </td>
                      <td className="p-4 text-indigo-600 dark:text-indigo-400 font-semibold whitespace-nowrap">
                        {item.cargo}
                      </td>
                      <td className="p-4 text-slate-500 whitespace-nowrap">
                        {item.periodo}
                      </td>
                      <td className="p-4 text-center font-bold text-emerald-600 dark:text-emerald-400">
                        {item.notaMetas}%
                      </td>
                      <td className="p-4 text-center font-bold text-blue-600 dark:text-blue-400">
                        {item.notaCompetencias}%
                      </td>
                      <td className="p-4 text-center font-black text-sm text-slate-900 dark:text-slate-100">
                        {item.notaFinal}%
                      </td>
                      <td className="p-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-black border ${classConfig.bg} ${classConfig.text} ${classConfig.border}`}>
                          {item.classificacao}
                        </span>
                      </td>
                      <td className="p-4 text-slate-500 whitespace-nowrap">
                        {item.gestorAvaliador}
                      </td>
                      <td className="p-4 whitespace-nowrap text-right space-x-1">
                        <button
                          type="button"
                          onClick={() => setSelectedFicha(item)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 text-[11px] font-bold cursor-pointer"
                        >
                          Ver Ficha
                        </button>
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Excluir"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

      )}

      {/* Rodapé Oficial de Paginação (Até 12 registros por página) */}
      {filtered.length > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-500 dark:text-slate-400">
          <div>
            Mostrando {filtered.length === 0 ? 0 : (currentPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(currentPage * ITEMS_PER_PAGE, filtered.length)} de {filtered.length} registros
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(1)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer text-xs font-semibold"
            >
              Primeira
            </button>
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer text-xs font-semibold"
            >
              Anterior
            </button>
            <span className="px-3 py-1 font-semibold text-slate-800 dark:text-slate-200 text-xs">
              Página {currentPage} de {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer text-xs font-semibold"
            >
              Próxima
            </button>
            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage(totalPages)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer text-xs font-semibold"
            >
              Última
            </button>
          </div>
        </div>
      )}

      {/* Modal Ficha Completa */}
      {selectedFicha && (
        <AvaliacaoFichaModal
          isOpen={!!selectedFicha}
          onClose={() => setSelectedFicha(null)}
          avaliacao={selectedFicha}
        />
      )}

      {/* Modal de Exclusão Segura */}
      <ConfirmDeleteModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Excluir Avaliação de Desempenho"
        itemDescription={deleteTarget ? `Avaliação de ${deleteTarget.colaboradorNome} (${deleteTarget.periodo}) - Nota: ${deleteTarget.notaFinal}%` : undefined}
        impactWarning="Esta ação é definitiva e removerá a avaliação e seus apontamentos de competências e metas."
        isLoading={isDeleting}
      />

    </div>
  );
};

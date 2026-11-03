// src/components/projetos/tabs/ProjetosListaTab.tsx
// Aba 2 — Lista Mestre de Projetos com Filtros, 12 itens por página e Ações

import React, { useState, useMemo } from 'react';
import {
  ProjetoPdca,
  AtividadePdca,
  IndicadorPdca,
  MedicaoPdca
} from '../../../types/projetosPdcaTypes';
import {
  calcularResumoProjeto,
  formatBrDate,
  getBusinessDateStr
} from '../../../services/projetosPdcaCalculos';
import { exportarProjetosPdcaExcel } from '../../../services/projetosPdcaExport';
import {
  Search,
  Filter,
  Plus,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
  Eye,
  Info,
  CheckCircle2,
  Clock,
  AlertTriangle,
  AlertOctagon,
  Target
} from 'lucide-react';

interface ProjetosListaTabProps {
  projetos: ProjetoPdca[];
  atividades: AtividadePdca[];
  indicadores: IndicadorPdca[];
  medicoes: MedicaoPdca[];
  onOpenNovoProjeto: () => void;
  onSelectProjeto: (projeto: ProjetoPdca) => void;
}

export const ProjetosListaTab: React.FC<ProjetosListaTabProps> = ({
  projetos,
  atividades,
  indicadores,
  medicoes,
  onOpenNovoProjeto,
  onSelectProjeto
}) => {
  const hojeStr = getBusinessDateStr();

  // Estados de Filtro e Pesquisa
  const [busca, setBusca] = useState('');
  const [filtroArea, setFiltroArea] = useState('todos');
  const [filtroStatus, setFiltroStatus] = useState('todos');
  const [filtroPrioridade, setFiltroPrioridade] = useState('todos');
  const [filtroTipo, setFiltroTipo] = useState<'todos' | 'reais' | 'demonstrativo'>('todos');

  // Paginação
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  // Listas de opções únicas para filtros
  const areasDisponiveis = useMemo(() => {
    return Array.from(new Set(projetos.map(p => p.area).filter(Boolean))).sort();
  }, [projetos]);

  // Filtragem dos Projetos
  const projetosFiltrados = useMemo(() => {
    return projetos.filter(p => {
      // Tipo (Reais vs Demonstrativo)
      if (filtroTipo === 'reais' && p.isDemonstrativo) return false;
      if (filtroTipo === 'demonstrativo' && !p.isDemonstrativo) return false;

      // Área
      if (filtroArea !== 'todos' && p.area !== filtroArea) return false;

      // Status
      if (filtroStatus !== 'todos' && p.status !== filtroStatus) return false;

      // Prioridade
      if (filtroPrioridade !== 'todos' && p.prioridade !== filtroPrioridade) return false;

      // Busca por texto livre
      if (busca.trim()) {
        const termo = busca.toLowerCase().trim();
        const matchCod = (p.codigo || '').toLowerCase().includes(termo);
        const matchNome = (p.nome || '').toLowerCase().includes(termo);
        const matchResp = (p.responsavelNome || '').toLowerCase().includes(termo);
        const matchCriador = (p.criadorNome || '').toLowerCase().includes(termo);
        const matchObj = (p.objetivo || '').toLowerCase().includes(termo);
        if (!matchCod && !matchNome && !matchResp && !matchCriador && !matchObj) {
          return false;
        }
      }

      return true;
    });
  }, [projetos, filtroTipo, filtroArea, filtroStatus, filtroPrioridade, busca]);

  // Paginação determinística
  const totalItems = projetosFiltrados.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const pageIndex = Math.min(currentPage, totalPages);

  const paginatedProjetos = useMemo(() => {
    const start = (pageIndex - 1) * itemsPerPage;
    return projetosFiltrados.slice(start, start + itemsPerPage);
  }, [projetosFiltrados, pageIndex, itemsPerPage]);

  const startRecord = totalItems === 0 ? 0 : (pageIndex - 1) * itemsPerPage + 1;
  const endRecord = Math.min(pageIndex * itemsPerPage, totalItems);

  const handleExportExcel = () => {
    exportarProjetosPdcaExcel(projetosFiltrados, atividades, indicadores, medicoes);
  };

  return (
    <div className="space-y-4">
      {/* Barra de Busca, Filtros e Ações */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Campo de Busca */}
          <div className="relative flex-1 max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por código, nome, responsável ou objetivo..."
              value={busca}
              onChange={(e) => { setBusca(e.target.value); setCurrentPage(1); }}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          {/* Botões de Ação */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
              title="Exportar todos os registros filtrados para planilha Excel"
            >
              <FileSpreadsheet size={15} className="text-emerald-600 dark:text-emerald-400" />
              <span>Exportar Excel</span>
            </button>

            <button
              onClick={onOpenNovoProjeto}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-md shadow-emerald-600/20 active:scale-95 transition cursor-pointer"
            >
              <Plus size={16} />
              <span>Novo Projeto</span>
            </button>
          </div>
        </div>

        {/* Linha de Filtros Secundários */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/60 text-xs">
          <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] mr-1 flex items-center gap-1">
            <Filter size={12} /> Filtros:
          </span>

          {/* Tipo */}
          <select
            value={filtroTipo}
            onChange={(e) => { setFiltroTipo(e.target.value as any); setCurrentPage(1); }}
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300"
          >
            <option value="todos">Todos os Tipos</option>
            <option value="reais">Apenas Projetos Reais</option>
            <option value="demonstrativo">Apenas Demonstrativo</option>
          </select>

          {/* Área */}
          <select
            value={filtroArea}
            onChange={(e) => { setFiltroArea(e.target.value); setCurrentPage(1); }}
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300"
          >
            <option value="todos">Todas as Áreas</option>
            {areasDisponiveis.map(a => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>

          {/* Status */}
          <select
            value={filtroStatus}
            onChange={(e) => { setFiltroStatus(e.target.value); setCurrentPage(1); }}
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300"
          >
            <option value="todos">Todos os Status</option>
            <option value="Não iniciado">Não iniciado</option>
            <option value="Em andamento">Em andamento</option>
            <option value="Concluído">Concluído</option>
            <option value="Cancelado">Cancelado</option>
          </select>

          {/* Prioridade */}
          <select
            value={filtroPrioridade}
            onChange={(e) => { setFiltroPrioridade(e.target.value); setCurrentPage(1); }}
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300"
          >
            <option value="todos">Todas as Prioridades</option>
            <option value="Baixa">Baixa</option>
            <option value="Média">Média</option>
            <option value="Alta">Alta</option>
            <option value="Urgente">Urgente</option>
          </select>

          {(busca || filtroArea !== 'todos' || filtroStatus !== 'todos' || filtroPrioridade !== 'todos' || filtroTipo !== 'todos') && (
            <button
              onClick={() => {
                setBusca('');
                setFiltroArea('todos');
                setFiltroStatus('todos');
                setFiltroPrioridade('todos');
                setFiltroTipo('todos');
                setCurrentPage(1);
              }}
              className="text-xs text-sky-600 dark:text-sky-400 font-bold hover:underline cursor-pointer ml-auto"
            >
              Limpar Todos
            </button>
          )}
        </div>
      </div>

      {/* Tabela Oficial de Projetos (12 por página) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        {totalItems === 0 ? (
          <div className="p-12 text-center text-slate-500 dark:text-slate-400 text-xs">
            Nenhum projeto localizado com os critérios informados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-bold">
                  <th className="py-3 px-3">Código</th>
                  <th className="py-3 px-3">Projeto</th>
                  <th className="py-3 px-3">Área / Setor</th>
                  <th className="py-3 px-3">Responsável</th>
                  <th className="py-3 px-3">Prazo Final</th>
                  <th className="py-3 px-3">Progresso</th>
                  <th className="py-3 px-3">Fase Atual</th>
                  <th className="py-3 px-3">Situação</th>
                  <th className="py-3 px-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginatedProjetos.map(projeto => {
                  const resumo = calcularResumoProjeto(projeto, atividades, indicadores, medicoes, hojeStr);

                  return (
                    <tr
                      key={projeto.id}
                      onClick={() => onSelectProjeto(projeto)}
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition cursor-pointer ${
                        projeto.isDemonstrativo ? 'bg-amber-500/5' : ''
                      }`}
                    >
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                            {projeto.codigo}
                          </span>
                          {projeto.isDemonstrativo && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                              Demo
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-800 dark:text-slate-200">{projeto.nome}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-xs">{projeto.objetivo}</div>
                      </td>

                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {projeto.area}
                      </td>

                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {projeto.responsavelNome}
                      </td>

                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {formatBrDate(projeto.prazoFinal)}
                      </td>

                      <td className="py-3 px-3 min-w-[130px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full"
                              style={{ width: `${resumo.percentualTotalConcluido}%` }}
                            />
                          </div>
                          <span className="font-bold text-slate-700 dark:text-slate-300 w-9 text-right">
                            {resumo.percentualTotalConcluido}%
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-3 font-bold text-slate-700 dark:text-slate-300">
                        {resumo.faseAtual}
                      </td>

                      <td className="py-3 px-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          resumo.situacaoPrazo === 'Concluído'
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20'
                            : resumo.situacaoPrazo === 'Prazo vencido'
                            ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20'
                            : resumo.situacaoPrazo === 'Atenção'
                            ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20'
                            : resumo.situacaoPrazo === 'Sem atividades'
                            ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                            : 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20'
                        }`}>
                          {resumo.situacaoPrazo}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectProjeto(projeto);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-600 hover:text-white dark:bg-slate-800 dark:hover:bg-emerald-600 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
                        >
                          <Eye size={13} />
                          <span>Ver detalhes</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Rodapé de Paginação Homologado: Mostrando X–Y de Z */}
        <div className="flex flex-col sm:flex-row items-center justify-between p-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 gap-3">
          <div>
            Mostrando <span className="font-bold text-slate-700 dark:text-slate-300">{startRecord}–{endRecord}</span> de <span className="font-bold text-slate-700 dark:text-slate-300">{totalItems}</span> projetos
          </div>

          <div className="flex items-center gap-2">
            <button
              disabled={pageIndex <= 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Página Anterior"
            >
              <ChevronLeft size={16} />
            </button>

            <span className="font-bold px-2">
              {pageIndex} / {totalPages}
            </span>

            <button
              disabled={pageIndex >= totalPages}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Próxima Página"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


// src/components/projetos/tabs/ProjetosIndicadoresTab.tsx
// Aba 4 — Gestão de Indicadores Vinculados aos Projetos (12 itens por página)

import React, { useState, useMemo } from 'react';
import {
  ProjetoPdca,
  IndicadorPdca,
  MedicaoPdca
} from '../../../types/projetosPdcaTypes';
import { AppUser } from '../../../types';
import {
  calcularIndicador,
  formatBrDate,
  formatBrNumber,
  getBusinessDateStr
} from '../../../services/projetosPdcaCalculos';
import {
  excluirIndicadorPdca,
  canEditIndicador
} from '../../../services/projetosPdcaData';
import {
  Target,
  Search,
  Filter,
  Plus,
  TrendingUp,
  TrendingDown,
  Edit2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Activity,
  Calendar
} from 'lucide-react';

interface ProjetosIndicadoresTabProps {
  indicadores: IndicadorPdca[];
  projetos: ProjetoPdca[];
  medicoes: MedicaoPdca[];
  currentUser: AppUser;
  onOpenNovoIndicador: (projetoPreSelecionadoId?: string) => void;
  onEditarIndicador: (indicador: IndicadorPdca, projeto: ProjetoPdca) => void;
  onLancarMedicao: (indicador: IndicadorPdca, projeto: ProjetoPdca) => void;
}

export const ProjetosIndicadoresTab: React.FC<ProjetosIndicadoresTabProps> = ({
  indicadores,
  projetos,
  medicoes,
  currentUser,
  onOpenNovoIndicador,
  onEditarIndicador,
  onLancarMedicao
}) => {
  const hojeStr = getBusinessDateStr();

  // Filtros
  const [busca, setBusca] = useState('');
  const [filtroProjeto, setFiltroProjeto] = useState('todos');
  const [filtroSentido, setFiltroSentido] = useState('todos');
  const [filtroFrequencia, setFiltroFrequencia] = useState('todos');
  const [filtroSituacao, setFiltroSituacao] = useState('todos');

  // Paginação (12 por página)
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  const projMap = useMemo(() => new Map(projetos.map(p => [p.id, p])), [projetos]);

  // Indicadores calculados
  const indicadoresCalculados = useMemo(() => {
    return indicadores.map(ind => ({
      indicador: ind,
      projeto: projMap.get(ind.projetoId),
      calc: calcularIndicador(ind, medicoes, hojeStr)
    }));
  }, [indicadores, medicoes, projMap, hojeStr]);

  // Filtragem
  const filtrados = useMemo(() => {
    return indicadoresCalculados.filter(({ indicador: ind, projeto: proj, calc }) => {
      if (filtroProjeto !== 'todos' && ind.projetoId !== filtroProjeto) return false;
      if (filtroSentido !== 'todos' && ind.sentido !== filtroSentido) return false;
      if (filtroFrequencia !== 'todos' && ind.frequencia !== filtroFrequencia) return false;
      if (filtroSituacao !== 'todos' && calc.situacaoResultado !== filtroSituacao) return false;

      if (busca.trim()) {
        const termo = busca.toLowerCase().trim();
        const matchNome = (ind.nome || '').toLowerCase().includes(termo);
        const matchResp = (ind.responsavelNome || '').toLowerCase().includes(termo);
        const matchProj = (proj?.nome || '').toLowerCase().includes(termo) || (proj?.codigo || '').toLowerCase().includes(termo);
        if (!matchNome && !matchResp && !matchProj) return false;
      }

      return true;
    });
  }, [indicadoresCalculados, filtroProjeto, filtroSentido, filtroFrequencia, filtroSituacao, busca]);

  // Paginação
  const totalItems = filtrados.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const pageIndex = Math.min(currentPage, totalPages);

  const paginated = useMemo(() => {
    const start = (pageIndex - 1) * itemsPerPage;
    return filtrados.slice(start, start + itemsPerPage);
  }, [filtrados, pageIndex, itemsPerPage]);

  const startRecord = totalItems === 0 ? 0 : (pageIndex - 1) * itemsPerPage + 1;
  const endRecord = Math.min(pageIndex * itemsPerPage, totalItems);

  const handleExcluir = async (ind: IndicadorPdca, proj: ProjetoPdca) => {
    const indicsDoProjeto = indicadores.filter(i => i.projetoId === proj.id);
    if (!proj.isDemonstrativo && indicsDoProjeto.length <= 1) {
      alert('Todo projeto real deve possuir pelo menos um indicador de resultado. Cadastre outro indicador antes de remover este.');
      return;
    }

    if (!window.confirm(`Deseja realmente excluir o indicador "${ind.nome}" e todas as suas medições vinculadas?`)) {
      return;
    }

    const res = await excluirIndicadorPdca(ind, proj, indicsDoProjeto, currentUser);
    if (!res.success) {
      alert(res.error || 'Falha ao excluir indicador.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Barra de Filtros e Criação */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Busca */}
          <div className="relative flex-1 max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar indicador, responsável ou projeto..."
              value={busca}
              onChange={(e) => { setBusca(e.target.value); setCurrentPage(1); }}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          <button
            onClick={() => onOpenNovoIndicador()}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-md shadow-emerald-600/20 active:scale-95 transition cursor-pointer"
          >
            <Plus size={16} />
            <span>Novo Indicador</span>
          </button>
        </div>

        {/* Filtros Secundários */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/60 text-xs">
          <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] mr-1 flex items-center gap-1">
            <Filter size={12} /> Filtros:
          </span>

          {/* Projeto */}
          <select
            value={filtroProjeto}
            onChange={(e) => { setFiltroProjeto(e.target.value); setCurrentPage(1); }}
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 max-w-[200px] truncate"
          >
            <option value="todos">Todos os Projetos</option>
            {projetos.map(p => (
              <option key={p.id} value={p.id}>{p.codigo} — {p.nome}</option>
            ))}
          </select>

          {/* Sentido */}
          <select
            value={filtroSentido}
            onChange={(e) => { setFiltroSentido(e.target.value); setCurrentPage(1); }}
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300"
          >
            <option value="todos">Todos os Sentidos</option>
            <option value="Maior é melhor">Maior é melhor</option>
            <option value="Menor é melhor">Menor é melhor</option>
          </select>

          {/* Frequência */}
          <select
            value={filtroFrequencia}
            onChange={(e) => { setFiltroFrequencia(e.target.value); setCurrentPage(1); }}
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300"
          >
            <option value="todos">Todas as Frequências</option>
            <option value="Diária">Diária</option>
            <option value="Semanal">Semanal</option>
            <option value="Quinzenal">Quinzenal</option>
            <option value="Mensal">Mensal</option>
            <option value="Trimestral">Trimestral</option>
          </select>

          {/* Situação */}
          <select
            value={filtroSituacao}
            onChange={(e) => { setFiltroSituacao(e.target.value); setCurrentPage(1); }}
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300"
          >
            <option value="todos">Todas as Situações</option>
            <option value="Meta atingida">Meta atingida</option>
            <option value="Em evolução">Em evolução</option>
            <option value="Sem melhora">Sem melhora</option>
            <option value="Piorou">Piorou</option>
            <option value="Sem medições">Sem medições</option>
          </select>
        </div>
      </div>

      {/* Tabela de Indicadores (12 por página) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        {totalItems === 0 ? (
          <div className="p-12 text-center text-slate-500 dark:text-slate-400 text-xs">
            Nenhum indicador localizado com os critérios informados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-bold">
                  <th className="py-3 px-3">Projeto</th>
                  <th className="py-3 px-3">Indicador</th>
                  <th className="py-3 px-3">Sentido</th>
                  <th className="py-3 px-3 text-right">Linha Base</th>
                  <th className="py-3 px-3 text-right">Meta</th>
                  <th className="py-3 px-3 text-right">Último Valor</th>
                  <th className="py-3 px-3 text-center">Progresso</th>
                  <th className="py-3 px-3">Situação</th>
                  <th className="py-3 px-3">Próx. Medição</th>
                  <th className="py-3 px-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginated.map(({ indicador: ind, projeto: proj, calc }) => {
                  const podeEditar = proj ? canEditIndicador(currentUser, proj, ind) : false;

                  return (
                    <tr key={ind.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                      <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-slate-100">
                        {proj?.codigo || ind.projetoCodigo || '-'}
                      </td>

                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-800 dark:text-slate-200">{ind.nome}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                          <span>Freq: {ind.frequencia}</span>
                          <span>•</span>
                          <span>Resp: {ind.responsavelNome}</span>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                          ind.sentido === 'Maior é melhor'
                            ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300'
                            : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        }`}>
                          {ind.sentido === 'Maior é melhor' ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                          <span>{ind.sentido}</span>
                        </span>
                      </td>

                      <td className="py-3 px-3 text-right font-mono text-slate-600 dark:text-slate-300">
                        {formatBrNumber(ind.linhaDeBase)} {ind.unidade}
                      </td>

                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                        {formatBrNumber(ind.meta)} {ind.unidade}
                      </td>

                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                        {calc.ultimoValor !== null ? `${formatBrNumber(calc.ultimoValor)} ${ind.unidade}` : '-'}
                      </td>

                      <td className="py-3 px-3 text-center">
                        {calc.percentualCaminhoMeta !== null ? (
                          <span className={`font-mono font-bold ${
                            calc.percentualCaminhoMeta >= 100
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : calc.percentualCaminhoMeta > 0
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}>
                            {calc.percentualCaminhoMeta}%
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>

                      <td className="py-3 px-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          calc.situacaoResultado === 'Meta atingida'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20'
                            : calc.situacaoResultado === 'Em evolução'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/20'
                            : calc.situacaoResultado === 'Piorou'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/20'
                            : calc.situacaoResultado === 'Sem melhora'
                            ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                        }`}>
                          {calc.situacaoResultado}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        <div className="flex items-center gap-1">
                          <Calendar size={13} className="text-slate-400" />
                          <span>{formatBrDate(calc.proximaMedicaoPrevista)}</span>
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {/* Botão Lançar Medição */}
                          <button
                            onClick={() => proj && onLancarMedicao(ind, proj)}
                            className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-600 transition cursor-pointer"
                            title="Lançar Nova Medição Manual"
                          >
                            <Activity size={14} />
                          </button>

                          {/* Botão Editar */}
                          {podeEditar && (
                            <button
                              onClick={() => proj && onEditarIndicador(ind, proj)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                              title="Editar Indicador"
                            >
                              <Edit2 size={14} />
                            </button>
                          )}

                          {/* Botão Excluir */}
                          {podeEditar && (
                            <button
                              onClick={() => proj && handleExcluir(ind, proj)}
                              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white dark:bg-rose-950/30 dark:text-rose-400 dark:hover:bg-rose-600 transition cursor-pointer"
                              title="Excluir Indicador"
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

        {/* Rodapé Paginação */}
        <div className="flex flex-col sm:flex-row items-center justify-between p-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 gap-3">
          <div>
            Mostrando <span className="font-bold text-slate-700 dark:text-slate-300">{startRecord}–{endRecord}</span> de <span className="font-bold text-slate-700 dark:text-slate-300">{totalItems}</span> indicadores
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

            <span className="font-bold px-2">{pageIndex} / {totalPages}</span>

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


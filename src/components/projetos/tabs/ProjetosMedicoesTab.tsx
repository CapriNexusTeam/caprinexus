// src/components/projetos/tabs/ProjetosMedicoesTab.tsx
// Aba 5 — Registro e Histórico de Medições Manuais com Evidências (12 itens por página)

import React, { useState, useMemo } from 'react';
import {
  ProjetoPdca,
  IndicadorPdca,
  MedicaoPdca
} from '../../../types/projetosPdcaTypes';
import { AppUser } from '../../../types';
import {
  formatBrDate,
  formatBrNumber
} from '../../../services/projetosPdcaCalculos';
import {
  excluirMedicaoPdca,
  canEditIndicador
} from '../../../services/projetosPdcaData';
import {
  Activity,
  Search,
  Filter,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Paperclip,
  Calendar
} from 'lucide-react';

interface ProjetosMedicoesTabProps {
  medicoes: MedicaoPdca[];
  indicadores: IndicadorPdca[];
  projetos: ProjetoPdca[];
  currentUser: AppUser;
  onOpenNovaMedicao: () => void;
}

export const ProjetosMedicoesTab: React.FC<ProjetosMedicoesTabProps> = ({
  medicoes,
  indicadores,
  projetos,
  currentUser,
  onOpenNovaMedicao
}) => {
  // Filtros
  const [busca, setBusca] = useState('');
  const [filtroProjeto, setFiltroProjeto] = useState('todos');
  const [filtroIndicador, setFiltroIndicador] = useState('todos');

  // Paginação (12 por página)
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  const projMap = useMemo(() => new Map(projetos.map(p => [p.id, p])), [projetos]);
  const indMap = useMemo(() => new Map(indicadores.map(i => [i.id, i])), [indicadores]);

  // Indicadores disponíveis no filtro conforme o projeto selecionado
  const indicadoresDisponiveis = useMemo(() => {
    if (filtroProjeto === 'todos') return indicadores;
    return indicadores.filter(i => i.projetoId === filtroProjeto);
  }, [indicadores, filtroProjeto]);

  // Ordenação cronológica rigorosa: dataMedicao DESC, criadoEm DESC
  const medicoesOrdenadas = useMemo(() => {
    return [...medicoes].sort((a, b) => {
      if (a.dataMedicao !== b.dataMedicao) {
        return (b.dataMedicao || '').localeCompare(a.dataMedicao || '');
      }
      return (b.criadoEm || '').localeCompare(a.criadoEm || '');
    });
  }, [medicoes]);

  // Filtragem
  const filtradas = useMemo(() => {
    return medicoesOrdenadas.filter(m => {
      if (filtroProjeto !== 'todos' && m.projetoId !== filtroProjeto) return false;
      if (filtroIndicador !== 'todos' && m.indicadorId !== filtroIndicador) return false;

      if (busca.trim()) {
        const termo = busca.toLowerCase().trim();
        const p = projMap.get(m.projetoId);
        const ind = indMap.get(m.indicadorId);
        const matchObs = (m.observacoes || '').toLowerCase().includes(termo);
        const matchAutor = (m.autorNome || '').toLowerCase().includes(termo);
        const matchInd = (ind?.nome || '').toLowerCase().includes(termo);
        const matchProj = (p?.nome || '').toLowerCase().includes(termo) || (p?.codigo || '').toLowerCase().includes(termo);
        if (!matchObs && !matchAutor && !matchInd && !matchProj) return false;
      }

      return true;
    });
  }, [medicoesOrdenadas, filtroProjeto, filtroIndicador, busca, projMap, indMap]);

  // Paginação
  const totalItems = filtradas.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const pageIndex = Math.min(currentPage, totalPages);

  const paginated = useMemo(() => {
    const start = (pageIndex - 1) * itemsPerPage;
    return filtradas.slice(start, start + itemsPerPage);
  }, [filtradas, pageIndex, itemsPerPage]);

  const startRecord = totalItems === 0 ? 0 : (pageIndex - 1) * itemsPerPage + 1;
  const endRecord = Math.min(pageIndex * itemsPerPage, totalItems);

  const handleExcluir = async (m: MedicaoPdca) => {
    const ind = indMap.get(m.indicadorId);
    const proj = projMap.get(m.projetoId);
    if (!ind || !proj) return;

    if (!canEditIndicador(currentUser, proj, ind)) {
      alert('Você não possui permissão para excluir esta medição.');
      return;
    }

    if (!window.confirm(`Deseja realmente excluir a medição de valor "${m.valor}" realizada em ${formatBrDate(m.dataMedicao)}?`)) {
      return;
    }

    const res = await excluirMedicaoPdca(m.id, ind, proj, currentUser);
    if (!res.success) {
      alert(res.error || 'Falha ao excluir medição.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Barra de Filtros e Lançamento */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Busca */}
          <div className="relative flex-1 max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por observações, responsável ou indicador..."
              value={busca}
              onChange={(e) => { setBusca(e.target.value); setCurrentPage(1); }}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          <button
            onClick={onOpenNovaMedicao}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-md shadow-emerald-600/20 active:scale-95 transition cursor-pointer"
          >
            <Plus size={16} />
            <span>Lançar Medição</span>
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
            onChange={(e) => {
              setFiltroProjeto(e.target.value);
              setFiltroIndicador('todos');
              setCurrentPage(1);
            }}
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 max-w-[200px] truncate"
          >
            <option value="todos">Todos os Projetos</option>
            {projetos.map(p => (
              <option key={p.id} value={p.id}>{p.codigo} — {p.nome}</option>
            ))}
          </select>

          {/* Indicador */}
          <select
            value={filtroIndicador}
            onChange={(e) => { setFiltroIndicador(e.target.value); setCurrentPage(1); }}
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 max-w-[220px] truncate"
          >
            <option value="todos">Todos os Indicadores</option>
            {indicadoresDisponiveis.map(i => (
              <option key={i.id} value={i.id}>{i.nome}</option>
            ))}
          </select>

          {(busca || filtroProjeto !== 'todos' || filtroIndicador !== 'todos') && (
            <button
              onClick={() => {
                setBusca('');
                setFiltroProjeto('todos');
                setFiltroIndicador('todos');
                setCurrentPage(1);
              }}
              className="text-xs text-sky-600 dark:text-sky-400 font-bold hover:underline cursor-pointer ml-auto"
            >
              Limpar Filtros
            </button>
          )}
        </div>
      </div>

      {/* Tabela de Medições (12 por página) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        {totalItems === 0 ? (
          <div className="p-12 text-center text-slate-500 dark:text-slate-400 text-xs">
            Nenhuma medição localizada para os filtros selecionados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-bold">
                  <th className="py-3 px-3">Data Medição</th>
                  <th className="py-3 px-3">Projeto</th>
                  <th className="py-3 px-3">Indicador</th>
                  <th className="py-3 px-3 text-right">Valor Medido</th>
                  <th className="py-3 px-3">Fase / Ação Relacionada</th>
                  <th className="py-3 px-3">Observações</th>
                  <th className="py-3 px-3">Evidências</th>
                  <th className="py-3 px-3">Registrado Por</th>
                  <th className="py-3 px-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginated.map(m => {
                  const proj = projMap.get(m.projetoId);
                  const ind = indMap.get(m.indicadorId);
                  const podeEditar = (proj && ind) ? canEditIndicador(currentUser, proj, ind) : false;

                  return (
                    <tr key={m.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                      <td className="py-3 px-3 font-semibold text-slate-900 dark:text-slate-100">
                        <div className="flex items-center gap-1.5">
                          <Calendar size={13} className="text-emerald-500" />
                          <span>{formatBrDate(m.dataMedicao)}</span>
                        </div>
                      </td>

                      <td className="py-3 px-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                        {proj?.codigo || m.projetoCodigo || '-'}
                      </td>

                      <td className="py-3 px-3 font-bold text-slate-800 dark:text-slate-200">
                        {ind?.nome || '-'}
                      </td>

                      <td className="py-3 px-3 text-right font-mono font-black text-sm text-slate-900 dark:text-slate-100">
                        {formatBrNumber(m.valor)} <span className="text-[10px] text-slate-500 font-normal">{ind?.unidade}</span>
                      </td>

                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {m.faseRelacionada ? (
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
                            Fase {m.faseRelacionada}
                          </span>
                        ) : '-'}
                      </td>

                      <td className="py-3 px-3 max-w-xs text-slate-600 dark:text-slate-300">
                        <div className="truncate" title={m.observacoes}>{m.observacoes || '-'}</div>
                      </td>

                      <td className="py-3 px-3">
                        {m.evidencias && m.evidencias.length > 0 ? (
                          <div className="flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
                            <Paperclip size={12} />
                            <span>{m.evidencias.length} anexo(s)</span>
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>

                      <td className="py-3 px-3 text-slate-500 text-[11px]">
                        <div>{m.autorNome}</div>
                        <div className="text-[10px] text-slate-400">
                          {m.criadoEm ? m.criadoEm.replace('T', ' ').substring(0, 16) : ''}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right">
                        {podeEditar && (
                          <button
                            onClick={() => handleExcluir(m)}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white dark:bg-rose-950/30 dark:text-rose-400 dark:hover:bg-rose-600 transition cursor-pointer"
                            title="Excluir Medição"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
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
            Mostrando <span className="font-bold text-slate-700 dark:text-slate-300">{startRecord}–{endRecord}</span> de <span className="font-bold text-slate-700 dark:text-slate-300">{totalItems}</span> medições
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


// src/components/projetos/tabs/ProjetosAtividadesTab.tsx
// Aba 3 — Gestão de Atividades PDCA (Alternador Tabela / Quadro Kanban por Fase)

import React, { useState, useMemo } from 'react';
import {
  ProjetoPdca,
  AtividadePdca,
  PdcaFase,
  PDCA_FASES,
  AtividadeStatus
} from '../../../types/projetosPdcaTypes';
import { AppUser } from '../../../types';
import {
  formatBrDate,
  isAtividadeAtrasada,
  getBusinessDateStr
} from '../../../services/projetosPdcaCalculos';
import {
  salvarAtividadePdca,
  canEditAtividade,
  canChangeResponsibles
} from '../../../services/projetosPdcaData';
import {
  Table,
  Kanban,
  Search,
  Filter,
  Plus,
  Eye,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ArrowRight
} from 'lucide-react';

interface ProjetosAtividadesTabProps {
  atividades: AtividadePdca[];
  projetos: ProjetoPdca[];
  currentUser: AppUser;
  onOpenNovaAtividade: (projetoPreSelecionadoId?: string) => void;
  onSelectAtividade: (atividade: AtividadePdca, projeto: ProjetoPdca) => void;
}

export const ProjetosAtividadesTab: React.FC<ProjetosAtividadesTabProps> = ({
  atividades,
  projetos,
  currentUser,
  onOpenNovaAtividade,
  onSelectAtividade
}) => {
  const hojeStr = getBusinessDateStr();

  // Modo de visualização: Tabela ou Quadro Kanban
  const [viewMode, setViewMode] = useState<'tabela' | 'quadro'>('tabela');

  // Filtros
  const [busca, setBusca] = useState('');
  const [filtroProjeto, setFiltroProjeto] = useState('todos');
  const [filtroFase, setFiltroFase] = useState('todos');
  const [filtroStatus, setFiltroStatus] = useState('todos');
  const [filtroPrioridade, setFiltroPrioridade] = useState('todos');
  const [filtroResponsavel, setFiltroResponsavel] = useState('todos');
  const [filtroPrazo, setFiltroPrazo] = useState<'todos' | 'atrasadas' | 'em_dia'>('todos');

  // Paginação da Tabela (12 por página)
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  const projMap = useMemo(() => new Map(projetos.map(p => [p.id, p])), [projetos]);

  // Lista de responsáveis únicos
  const responsaveisDisponiveis = useMemo(() => {
    return Array.from(new Set(atividades.map(a => a.responsavelNome).filter(Boolean))).sort();
  }, [atividades]);

  // Filtragem
  const atividadesFiltradas = useMemo(() => {
    return atividades.filter(a => {
      // Projeto
      if (filtroProjeto !== 'todos' && a.projetoId !== filtroProjeto) return false;

      // Fase
      if (filtroFase !== 'todos' && a.fase !== filtroFase) return false;

      // Status
      if (filtroStatus !== 'todos' && a.status !== filtroStatus) return false;

      // Prioridade
      if (filtroPrioridade !== 'todos' && a.prioridade !== filtroPrioridade) return false;

      // Responsável
      if (filtroResponsavel !== 'todos' && a.responsavelNome !== filtroResponsavel) return false;

      // Prazo
      if (filtroPrazo === 'atrasadas' && !isAtividadeAtrasada(a, hojeStr)) return false;
      if (filtroPrazo === 'em_dia' && isAtividadeAtrasada(a, hojeStr)) return false;

      // Busca livre
      if (busca.trim()) {
        const termo = busca.toLowerCase().trim();
        const p = projMap.get(a.projetoId);
        const matchDesc = (a.descricao || '').toLowerCase().includes(termo);
        const matchResp = (a.responsavelNome || '').toLowerCase().includes(termo);
        const matchComo = (a.comoExecutar || '').toLowerCase().includes(termo);
        const matchProj = (p?.nome || '').toLowerCase().includes(termo) || (p?.codigo || '').toLowerCase().includes(termo);
        if (!matchDesc && !matchResp && !matchComo && !matchProj) return false;
      }

      return true;
    });
  }, [atividades, filtroProjeto, filtroFase, filtroStatus, filtroPrioridade, filtroResponsavel, filtroPrazo, busca, projMap, hojeStr]);

  // Paginação
  const totalItems = atividadesFiltradas.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const pageIndex = Math.min(currentPage, totalPages);

  const paginatedAtividades = useMemo(() => {
    const start = (pageIndex - 1) * itemsPerPage;
    return atividadesFiltradas.slice(start, start + itemsPerPage);
  }, [atividadesFiltradas, pageIndex, itemsPerPage]);

  const startRecord = totalItems === 0 ? 0 : (pageIndex - 1) * itemsPerPage + 1;
  const endRecord = Math.min(pageIndex * itemsPerPage, totalItems);

  // Mover fase no Kanban
  const handleMoverFase = async (atividade: AtividadePdca, novaFase: PdcaFase) => {
    const projeto = projMap.get(atividade.projetoId);
    if (!projeto) return;

    if (!canEditAtividade(currentUser, projeto, atividade)) {
      alert('Você não possui permissão para mover esta atividade.');
      return;
    }

    const ativsDoProjeto = atividades.filter(a => a.projetoId === projeto.id);
    await salvarAtividadePdca({
      atividade: { fase: novaFase },
      projeto,
      todasAtividadesDoProjeto: ativsDoProjeto,
      currentUser,
      isNew: false,
      atividadeExistente: atividade
    });
  };

  return (
    <div className="space-y-4">
      {/* Barra de Filtros e Alternador */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Busca */}
          <div className="relative flex-1 max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar ação, responsável ou projeto..."
              value={busca}
              onChange={(e) => { setBusca(e.target.value); setCurrentPage(1); }}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          {/* Alternador de Modo e Botão de Criação */}
          <div className="flex items-center gap-2">
            <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setViewMode('tabela')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  viewMode === 'tabela'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Table size={14} />
                <span>Tabela</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('quadro')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  viewMode === 'quadro'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Kanban size={14} />
                <span>Quadro PDCA</span>
              </button>
            </div>

            <button
              onClick={() => onOpenNovaAtividade()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-md shadow-emerald-600/20 active:scale-95 transition cursor-pointer"
            >
              <Plus size={16} />
              <span>Nova Atividade</span>
            </button>
          </div>
        </div>

        {/* Linha de Filtros Secundários */}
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

          {/* Fase */}
          <select
            value={filtroFase}
            onChange={(e) => { setFiltroFase(e.target.value); setCurrentPage(1); }}
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300"
          >
            <option value="todos">Todas as Fases</option>
            <option value="P">P — Planejar</option>
            <option value="D">D — Executar</option>
            <option value="C">C — Verificar</option>
            <option value="A">A — Agir</option>
          </select>

          {/* Status */}
          <select
            value={filtroStatus}
            onChange={(e) => { setFiltroStatus(e.target.value); setCurrentPage(1); }}
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300"
          >
            <option value="todos">Todos os Status</option>
            <option value="Não iniciada">Não iniciada</option>
            <option value="Em andamento">Em andamento</option>
            <option value="Concluída">Concluída</option>
            <option value="Cancelada">Cancelada</option>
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

          {/* Responsável */}
          <select
            value={filtroResponsavel}
            onChange={(e) => { setFiltroResponsavel(e.target.value); setCurrentPage(1); }}
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300"
          >
            <option value="todos">Todos os Responsáveis</option>
            {responsaveisDisponiveis.map(r => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>

          {/* Prazo */}
          <select
            value={filtroPrazo}
            onChange={(e) => { setFiltroPrazo(e.target.value as any); setCurrentPage(1); }}
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300"
          >
            <option value="todos">Todos os Prazos</option>
            <option value="atrasadas">Apenas Atrasadas</option>
            <option value="em_dia">Em Dia</option>
          </select>
        </div>
      </div>

      {/* RENDERIZAÇÃO: MODO TABELA (12 por página) */}
      {viewMode === 'tabela' ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
          {totalItems === 0 ? (
            <div className="p-12 text-center text-slate-500 dark:text-slate-400 text-xs">
              Nenhuma atividade localizada para os filtros selecionados.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-bold">
                    <th className="py-3 px-3">Fase</th>
                    <th className="py-3 px-3">Projeto</th>
                    <th className="py-3 px-3">Ação / Atividade</th>
                    <th className="py-3 px-3">Responsável</th>
                    <th className="py-3 px-3">Prioridade</th>
                    <th className="py-3 px-3">Início</th>
                    <th className="py-3 px-3">Prazo</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginatedAtividades.map(ativ => {
                    const proj = projMap.get(ativ.projetoId);
                    const atrasada = isAtividadeAtrasada(ativ, hojeStr);

                    return (
                      <tr
                        key={ativ.id}
                        onClick={() => proj && onSelectAtividade(ativ, proj)}
                        className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition cursor-pointer ${
                          atrasada ? 'bg-rose-500/5' : ''
                        }`}
                      >
                        <td className="py-3 px-3">
                          <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white text-xs font-black flex items-center justify-center">
                            {ativ.fase}
                          </span>
                        </td>

                        <td className="py-3 px-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                          {proj?.codigo || ativ.projetoCodigo || '-'}
                        </td>

                        <td className="py-3 px-3 max-w-md">
                          <div className="font-bold text-slate-800 dark:text-slate-200">{ativ.descricao}</div>
                          {ativ.comoExecutar && (
                            <div className="text-[11px] text-slate-500 truncate">{ativ.comoExecutar}</div>
                          )}
                        </td>

                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                          {ativ.responsavelNome}
                        </td>

                        <td className="py-3 px-3">
                          <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                            ativ.prioridade === 'Urgente'
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              : ativ.prioridade === 'Alta'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : ativ.prioridade === 'Média'
                              ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                          }`}>
                            {ativ.prioridade}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                          {formatBrDate(ativ.dataInicio)}
                        </td>

                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1">
                            <span className={atrasada ? 'font-bold text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300'}>
                              {formatBrDate(ativ.prazo)}
                            </span>
                            {atrasada && (
                              <span title="Atividade atrasada!">
                                <AlertTriangle size={13} className="text-rose-500" />
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-3">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            ativ.status === 'Concluída'
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20'
                              : ativ.status === 'Em andamento'
                              ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20'
                              : ativ.status === 'Cancelada'
                              ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 line-through'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                          }`}>
                            {ativ.status}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-right">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (proj) onSelectAtividade(ativ, proj);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-600 hover:text-white dark:bg-slate-800 dark:hover:bg-emerald-600 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
                          >
                            <Eye size={13} />
                            <span>Ver</span>
                          </button>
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
              Mostrando <span className="font-bold text-slate-700 dark:text-slate-300">{startRecord}–{endRecord}</span> de <span className="font-bold text-slate-700 dark:text-slate-300">{totalItems}</span> atividades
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
      ) : (
        /* RENDERIZAÇÃO: MODO QUADRO KANBAN POR FASE PDCA (P, D, C, A) */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {PDCA_FASES.map(fase => {
            const ativsDaFase = atividadesFiltradas.filter(a => a.fase === fase.key);

            return (
              <div
                key={fase.key}
                className="bg-slate-100/70 dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-col min-h-[500px]"
              >
                {/* Cabeçalho da Coluna Kanban */}
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white text-xs font-black flex items-center justify-center">
                      {fase.key}
                    </span>
                    <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      {fase.label}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {ativsDaFase.length}
                  </span>
                </div>

                {/* Cartões de Atividades */}
                <div className="space-y-2.5 flex-1 overflow-y-auto max-h-[650px] pr-1">
                  {ativsDaFase.length === 0 ? (
                    <div className="text-center py-12 text-slate-400 text-xs">
                      Sem atividades nesta fase
                    </div>
                  ) : (
                    ativsDaFase.map(ativ => {
                      const proj = projMap.get(ativ.projetoId);
                      const atrasada = isAtividadeAtrasada(ativ, hojeStr);

                      return (
                        <div
                          key={ativ.id}
                          onClick={() => proj && onSelectAtividade(ativ, proj)}
                          className="p-3 bg-white dark:bg-slate-800/90 rounded-xl border border-slate-200 dark:border-slate-700/80 shadow-xs hover:border-emerald-500/50 transition cursor-pointer space-y-2"
                        >
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-mono font-bold text-slate-500 dark:text-slate-400">
                              {proj?.codigo || ativ.projetoCodigo || '-'}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              ativ.prioridade === 'Urgente'
                                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                : ativ.prioridade === 'Alta'
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                            }`}>
                              {ativ.prioridade}
                            </span>
                          </div>

                          <div className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-snug">
                            {ativ.descricao}
                          </div>

                          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-700/50">
                            <span className="truncate max-w-[120px]">{ativ.responsavelNome}</span>
                            <span className={atrasada ? 'font-bold text-rose-600 dark:text-rose-400 flex items-center gap-0.5' : ''}>
                              {atrasada && <AlertTriangle size={11} />}
                              {formatBrDate(ativ.prazo)}
                            </span>
                          </div>

                          {/* Status visível no cartão */}
                          <div className="flex items-center justify-between pt-1">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold ${
                              ativ.status === 'Concluída'
                                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                : ativ.status === 'Em andamento'
                                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                                : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                            }`}>
                              {ativ.status}
                            </span>

                            {/* Seletor rápido de fase */}
                            <select
                              value={ativ.fase}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => handleMoverFase(ativ, e.target.value as PdcaFase)}
                              className="text-[10px] font-bold px-1.5 py-0.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-600 dark:text-slate-300 focus:outline-hidden"
                            >
                              <option value="P">P</option>
                              <option value="D">D</option>
                              <option value="C">C</option>
                              <option value="A">A</option>
                            </select>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};


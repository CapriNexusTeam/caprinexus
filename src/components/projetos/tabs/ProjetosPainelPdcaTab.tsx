// src/components/projetos/tabs/ProjetosPainelPdcaTab.tsx
// Aba 1 — Painel Executivo PDCA com KPIs, Matriz de Fases e Progresso

import React, { useState, useMemo } from 'react';
import {
  ProjetoPdca,
  AtividadePdca,
  IndicadorPdca,
  MedicaoPdca,
  PDCA_FASES
} from '../../../types/projetosPdcaTypes';
import {
  calcularResumoProjeto,
  getBusinessDateStr,
  formatBrDate
} from '../../../services/projetosPdcaCalculos';
import {
  Target,
  CheckCircle2,
  Clock,
  AlertTriangle,
  AlertOctagon,
  FolderKanban,
  FileText,
  Filter,
  Plus,
  ArrowRight,
  TrendingUp,
  SlidersHorizontal
} from 'lucide-react';

interface ProjetosPainelPdcaTabProps {
  projetos: ProjetoPdca[];
  atividades: AtividadePdca[];
  indicadores: IndicadorPdca[];
  medicoes: MedicaoPdca[];
  onOpenNovoProjeto: () => void;
  onSelectProjeto: (projeto: ProjetoPdca) => void;
}

export const ProjetosPainelPdcaTab: React.FC<ProjetosPainelPdcaTabProps> = ({
  projetos,
  atividades,
  indicadores,
  medicoes,
  onOpenNovoProjeto,
  onSelectProjeto
}) => {
  const hojeStr = getBusinessDateStr();

  // Filtros
  const [filtroArea, setFiltroArea] = useState<string>('todos');
  const [filtroResponsavel, setFiltroResponsavel] = useState<string>('todos');

  // Projetos Reais (Exclui PRJ-000 demonstrativo de todos os KPIs)
  const projetosReais = useMemo(() => {
    return projetos.filter(p => !p.isDemonstrativo && p.status !== 'Cancelado');
  }, [projetos]);

  // Lista de áreas e responsáveis para os filtros
  const areasDisponiveis = useMemo(() => {
    return Array.from(new Set(projetosReais.map(p => p.area).filter(Boolean))).sort();
  }, [projetosReais]);

  const responsaveisDisponiveis = useMemo(() => {
    return Array.from(new Set(projetosReais.map(p => p.responsavelNome).filter(Boolean))).sort();
  }, [projetosReais]);

  // Projetos Filtrados
  const projetosFiltrados = useMemo(() => {
    return projetosReais.filter(p => {
      if (filtroArea !== 'todos' && p.area !== filtroArea) return false;
      if (filtroResponsavel !== 'todos' && p.responsavelNome !== filtroResponsavel) return false;
      return true;
    });
  }, [projetosReais, filtroArea, filtroResponsavel]);

  // Resumos Calculados
  const resumosProjetos = useMemo(() => {
    return projetosFiltrados.map(p => ({
      projeto: p,
      resumo: calcularResumoProjeto(p, atividades, indicadores, medicoes, hojeStr)
    }));
  }, [projetosFiltrados, atividades, indicadores, medicoes, hojeStr]);

  // Métricas Consolidadas
  const totalProjetos = resumosProjetos.length;
  const projetosConcluidos = resumosProjetos.filter(r => r.projeto.status === 'Concluído').length;
  const projetosEmAndamento = resumosProjetos.filter(r => r.projeto.status === 'Em andamento').length;
  const projetosSemAtividades = resumosProjetos.filter(r => r.resumo.situacaoPrazo === 'Sem atividades').length;
  const projetosComAtencao = resumosProjetos.filter(r => r.resumo.situacaoPrazo === 'Atenção').length;
  const projetosPrazoVencido = resumosProjetos.filter(r => r.resumo.situacaoPrazo === 'Prazo vencido').length;

  const totalAtividadesAtrasadas = resumosProjetos.reduce((acc, r) => acc + r.resumo.atividadesAtrasadas, 0);

  // Atividades válidas dos projetos filtrados
  const idsFiltrados = new Set(projetosFiltrados.map(p => p.id));
  const atividadesFiltradas = useMemo(() => {
    return atividades.filter(a => idsFiltrados.has(a.projetoId) && !a.isDemonstrativo);
  }, [atividades, idsFiltrados]);

  // Matriz de Atividades por Fase e Status
  const matrizFases = useMemo(() => {
    const mapa = {
      P: { naoIniciada: 0, emAndamento: 0, concluida: 0, cancelada: 0 },
      D: { naoIniciada: 0, emAndamento: 0, concluida: 0, cancelada: 0 },
      C: { naoIniciada: 0, emAndamento: 0, concluida: 0, cancelada: 0 },
      A: { naoIniciada: 0, emAndamento: 0, concluida: 0, cancelada: 0 },
    };

    atividadesFiltradas.forEach(a => {
      const f = a.fase;
      if (!mapa[f]) return;
      if (a.status === 'Não iniciada') mapa[f].naoIniciada++;
      else if (a.status === 'Em andamento') mapa[f].emAndamento++;
      else if (a.status === 'Concluída') mapa[f].concluida++;
      else if (a.status === 'Cancelada') mapa[f].cancelada++;
    });

    return mapa;
  }, [atividadesFiltradas]);

  return (
    <div className="space-y-6">
      {/* Barra de Filtros e Ação */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-slate-900/80 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Filter size={15} />
            <span>Filtrar Painel:</span>
          </div>

          {/* Filtro por Área */}
          <select
            value={filtroArea}
            onChange={(e) => setFiltroArea(e.target.value)}
            className="text-xs font-semibold px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-hidden"
          >
            <option value="todos">Todas as Áreas / Setores</option>
            {areasDisponiveis.map(area => (
              <option key={area} value={area}>{area}</option>
            ))}
          </select>

          {/* Filtro por Responsável */}
          <select
            value={filtroResponsavel}
            onChange={(e) => setFiltroResponsavel(e.target.value)}
            className="text-xs font-semibold px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-hidden"
          >
            <option value="todos">Todos os Responsáveis</option>
            {responsaveisDisponiveis.map(resp => (
              <option key={resp} value={resp}>{resp}</option>
            ))}
          </select>

          {(filtroArea !== 'todos' || filtroResponsavel !== 'todos') && (
            <button
              onClick={() => { setFiltroArea('todos'); setFiltroResponsavel('todos'); }}
              className="text-xs text-sky-600 dark:text-sky-400 font-bold hover:underline cursor-pointer"
            >
              Limpar Filtros
            </button>
          )}
        </div>

        <button
          onClick={onOpenNovoProjeto}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-md shadow-emerald-600/20 active:scale-95 transition cursor-pointer"
        >
          <Plus size={16} />
          <span>Novo Projeto PDCA</span>
        </button>
      </div>

      {/* Grid de Cards de KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
        {/* Total */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider">Projetos</span>
            <FolderKanban size={16} className="text-sky-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-slate-100">{totalProjetos}</div>
          <div className="text-[11px] text-slate-500">Total cadastrados</div>
        </div>

        {/* Em andamento */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider">Em Andamento</span>
            <Clock size={16} className="text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400">{projetosEmAndamento}</div>
          <div className="text-[11px] text-slate-500">Ativos no ciclo</div>
        </div>

        {/* Concluídos */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider">Concluídos</span>
            <CheckCircle2 size={16} className="text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{projetosConcluidos}</div>
          <div className="text-[11px] text-slate-500">Ações finalizadas</div>
        </div>

        {/* Atenção */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider">Atenção</span>
            <AlertTriangle size={16} className="text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-500">{projetosComAtencao}</div>
          <div className="text-[11px] text-slate-500">Ação atrasada</div>
        </div>

        {/* Prazo Vencido */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider">Vencidos</span>
            <AlertOctagon size={16} className="text-rose-500" />
          </div>
          <div className="text-2xl font-black text-rose-600 dark:text-rose-400">{projetosPrazoVencido}</div>
          <div className="text-[11px] text-slate-500">Prazo final estourado</div>
        </div>

        {/* Sem Atividades */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider">Sem Ações</span>
            <FileText size={16} className="text-slate-400" />
          </div>
          <div className="text-2xl font-black text-slate-600 dark:text-slate-300">{projetosSemAtividades}</div>
          <div className="text-[11px] text-slate-500">Aguardando plano</div>
        </div>

        {/* Atividades Atrasadas */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider">Ações Atrasadas</span>
            <Clock size={16} className="text-rose-500" />
          </div>
          <div className="text-2xl font-black text-rose-600 dark:text-rose-400">{totalAtividadesAtrasadas}</div>
          <div className="text-[11px] text-slate-500">No cronograma</div>
        </div>
      </div>

      {/* Matriz de Atividades por Fase PDCA */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={18} className="text-emerald-500" />
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-slate-100">
              Distribuição de Atividades por Fase do Ciclo PDCA
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            {atividadesFiltradas.length} atividades mapeadas
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PDCA_FASES.map(fase => {
            const m = matrizFases[fase.key];
            const totalFase = m.naoIniciada + m.emAndamento + m.concluida;
            const perc = totalFase === 0 ? 0 : Math.round((m.concluida / totalFase) * 100);

            return (
              <div
                key={fase.key}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white text-xs font-black flex items-center justify-center">
                      {fase.key}
                    </span>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {fase.label}
                    </span>
                  </div>
                  <span className="text-xs font-black text-slate-700 dark:text-slate-300">
                    {perc}% concluído
                  </span>
                </div>

                {/* Barra de progresso da fase */}
                <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                    style={{ width: `${perc}%` }}
                  />
                </div>

                {/* Mini indicadores de status */}
                <div className="grid grid-cols-3 gap-1 pt-1 text-[11px] text-center">
                  <div className="bg-slate-100 dark:bg-slate-900 p-1.5 rounded-lg border border-slate-200/60 dark:border-slate-800">
                    <div className="font-black text-slate-700 dark:text-slate-300">{m.naoIniciada}</div>
                    <div className="text-[10px] text-slate-500">Não iniciada</div>
                  </div>
                  <div className="bg-amber-500/10 dark:bg-amber-500/5 p-1.5 rounded-lg border border-amber-500/20">
                    <div className="font-black text-amber-700 dark:text-amber-400">{m.emAndamento}</div>
                    <div className="text-[10px] text-amber-600/80">Em andamento</div>
                  </div>
                  <div className="bg-emerald-500/10 dark:bg-emerald-500/5 p-1.5 rounded-lg border border-emerald-500/20">
                    <div className="font-black text-emerald-700 dark:text-emerald-400">{m.concluida}</div>
                    <div className="text-[10px] text-emerald-600/80">Concluída</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tabela de Progresso Consolidado por Projeto */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp size={18} className="text-emerald-500" />
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-slate-100">
              Progresso e Situação dos Projetos ({resumosProjetos.length})
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            Clique no projeto para abrir o dossiê detalhado
          </span>
        </div>

        {resumosProjetos.length === 0 ? (
          <div className="text-center py-10 text-slate-500 dark:text-slate-400 text-xs">
            Nenhum projeto encontrado para os filtros selecionados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-bold">
                  <th className="py-2.5 px-3">Código</th>
                  <th className="py-2.5 px-3">Projeto</th>
                  <th className="py-2.5 px-3">Área</th>
                  <th className="py-2.5 px-3">Responsável</th>
                  <th className="py-2.5 px-3">Prazo Final</th>
                  <th className="py-2.5 px-3">Fase Atual</th>
                  <th className="py-2.5 px-3">Progresso Geral</th>
                  <th className="py-2.5 px-3">Situação</th>
                  <th className="py-2.5 px-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {resumosProjetos.map(({ projeto: p, resumo: r }) => (
                  <tr
                    key={p.id}
                    onClick={() => onSelectProjeto(p)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition cursor-pointer"
                  >
                    <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-slate-100">
                      {p.codigo}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-800 dark:text-slate-200">{p.nome}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-xs">{p.objetivo}</div>
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{p.area}</td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{p.responsavelNome}</td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{formatBrDate(p.prazoFinal)}</td>
                    <td className="py-3 px-3 font-bold text-slate-700 dark:text-slate-300">
                      {r.faseAtual}
                    </td>
                    <td className="py-3 px-3 min-w-[140px]">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${r.percentualTotalConcluido}%` }}
                          />
                        </div>
                        <span className="font-bold text-slate-700 dark:text-slate-300 w-10 text-right">
                          {r.percentualTotalConcluido}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        r.situacaoPrazo === 'Concluído'
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20'
                          : r.situacaoPrazo === 'Prazo vencido'
                          ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20'
                          : r.situacaoPrazo === 'Atenção'
                          ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20'
                          : r.situacaoPrazo === 'Sem atividades'
                          ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                          : 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20'
                      }`}>
                        {r.situacaoPrazo}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold hover:underline">
                        <span>Detalhes</span>
                        <ArrowRight size={13} />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};


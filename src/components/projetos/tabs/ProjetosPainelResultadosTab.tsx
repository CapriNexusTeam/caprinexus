// src/components/projetos/tabs/ProjetosPainelResultadosTab.tsx
// Aba 6 — Painel de Resultados dos Indicadores com Gráfico de Evolução e Metas

import React, { useState, useMemo } from 'react';
import {
  ProjetoPdca,
  IndicadorPdca,
  MedicaoPdca
} from '../../../types/projetosPdcaTypes';
import {
  calcularIndicador,
  formatBrDate,
  formatBrNumber,
  getBusinessDateStr
} from '../../../services/projetosPdcaCalculos';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
  Legend
} from 'recharts';
import {
  TrendingUp,
  Target,
  Award,
  AlertTriangle,
  Clock,
  Activity,
  Filter,
  Calendar,
  CheckCircle2,
  TrendingDown,
  Info
} from 'lucide-react';

interface ProjetosPainelResultadosTabProps {
  indicadores: IndicadorPdca[];
  projetos: ProjetoPdca[];
  medicoes: MedicaoPdca[];
}

export const ProjetosPainelResultadosTab: React.FC<ProjetosPainelResultadosTabProps> = ({
  indicadores,
  projetos,
  medicoes
}) => {
  const hojeStr = getBusinessDateStr();

  // Filtros
  const [filtroProjeto, setFiltroProjeto] = useState('todos');
  const [selectedIndicadorId, setSelectedIndicadorId] = useState<string>('');

  const projMap = useMemo(() => new Map(projetos.map(p => [p.id, p])), [projetos]);

  // Indicadores Reais (Exclui PRJ-000 demonstrativo de todos os KPIs)
  const indicadoresReais = useMemo(() => {
    return indicadores.filter(i => !i.isDemonstrativo);
  }, [indicadores]);

  // Indicadores Filtrados por Projeto
  const indicadoresFiltrados = useMemo(() => {
    if (filtroProjeto === 'todos') return indicadoresReais;
    return indicadoresReais.filter(i => i.projetoId === filtroProjeto);
  }, [indicadoresReais, filtroProjeto]);

  // Cálculos Consolidados
  const calculados = useMemo(() => {
    return indicadoresFiltrados.map(ind => ({
      indicador: ind,
      projeto: projMap.get(ind.projetoId),
      calc: calcularIndicador(ind, medicoes, hojeStr)
    }));
  }, [indicadoresFiltrados, medicoes, projMap, hojeStr]);

  // KPIs de Resultados
  const totalIndicadores = calculados.length;
  const metasAtingidas = calculados.filter(c => c.calc.situacaoResultado === 'Meta atingida').length;
  const emEvolucao = calculados.filter(c => c.calc.situacaoResultado === 'Em evolução').length;
  const semMelhoraOuPiorou = calculados.filter(c => c.calc.situacaoResultado === 'Sem melhora' || c.calc.situacaoResultado === 'Piorou').length;
  const semMedicoes = calculados.filter(c => c.calc.situacaoResultado === 'Sem medições').length;
  const medicoesPendentes = calculados.filter(c => c.calc.proximaMedicaoPrevista && c.calc.proximaMedicaoPrevista <= hojeStr).length;

  // Indicador selecionado para análise aprofundada
  const activeIndicadorCalc = useMemo(() => {
    if (selectedIndicadorId) {
      const found = calculados.find(c => c.indicador.id === selectedIndicadorId);
      if (found) return found;
    }
    return calculados[0] || null;
  }, [calculados, selectedIndicadorId]);

  // Dados formatados para o gráfico Recharts cronológico
  const chartData = useMemo(() => {
    if (!activeIndicadorCalc) return [];
    const ind = activeIndicadorCalc.indicador;
    const meds = activeIndicadorCalc.calc.medicoesOrdenadas;

    if (meds.length === 0) {
      return [
        {
          data: formatBrDate(ind.dataInicioAcompanhamento),
          valor: ind.linhaDeBase,
          linhaBase: ind.linhaDeBase,
          meta: ind.meta
        }
      ];
    }

    return meds.map(m => ({
      data: formatBrDate(m.dataMedicao),
      valor: m.valor,
      linhaBase: ind.linhaDeBase,
      meta: ind.meta
    }));
  }, [activeIndicadorCalc]);

  return (
    <div className="space-y-6">
      {/* Filtro por Projeto */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <Filter size={15} />
          <span>Filtrar Resultados:</span>
        </div>

        <select
          value={filtroProjeto}
          onChange={(e) => {
            setFiltroProjeto(e.target.value);
            setSelectedIndicadorId('');
          }}
          className="text-xs font-semibold px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-hidden"
        >
          <option value="todos">Todos os Projetos</option>
          {projetos.filter(p => !p.isDemonstrativo).map(p => (
            <option key={p.id} value={p.id}>{p.codigo} — {p.nome}</option>
          ))}
        </select>
      </div>

      {/* Grid de Cards de KPIs de Resultados */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider">Indicadores</span>
            <Target size={16} className="text-sky-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-slate-100">{totalIndicadores}</div>
          <div className="text-[11px] text-slate-500">Monitorados</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider">Metas Atingidas</span>
            <Award size={16} className="text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{metasAtingidas}</div>
          <div className="text-[11px] text-slate-500">Resultado homologado</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider">Em Evolução</span>
            <TrendingUp size={16} className="text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400">{emEvolucao}</div>
          <div className="text-[11px] text-slate-500">Melhora sobre a base</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider">Sem Melhora / Piorou</span>
            <AlertTriangle size={16} className="text-rose-500" />
          </div>
          <div className="text-2xl font-black text-rose-600 dark:text-rose-400">{semMelhoraOuPiorou}</div>
          <div className="text-[11px] text-slate-500">Exige ajuste no PDCA</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider">Sem Medições</span>
            <Clock size={16} className="text-slate-400" />
          </div>
          <div className="text-2xl font-black text-slate-600 dark:text-slate-300">{semMedicoes}</div>
          <div className="text-[11px] text-slate-500">Aguardando 1º registro</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider">Medição Pendente</span>
            <Activity size={16} className="text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400">{medicoesPendentes}</div>
          <div className="text-[11px] text-slate-500">Conforme periodicidade</div>
        </div>
      </div>

      {/* Análise Aprofundada com Gráfico de Evolução e Linhas de Base/Meta */}
      {activeIndicadorCalc ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <Target size={18} className="text-emerald-500" />
                <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                  {activeIndicadorCalc.indicador.nome}
                </h3>
                <span className="font-mono text-xs text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                  {activeIndicadorCalc.projeto?.codigo || '-'}
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Sentido: <span className="font-bold text-slate-700 dark:text-slate-300">{activeIndicadorCalc.indicador.sentido}</span> •
                Frequência: <span className="font-bold text-slate-700 dark:text-slate-300">{activeIndicadorCalc.indicador.frequencia}</span> •
                Responsável: <span className="font-bold text-slate-700 dark:text-slate-300">{activeIndicadorCalc.indicador.responsavelNome}</span>
              </div>
            </div>

            {/* Seletor de Indicador */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500">Selecionar Indicador:</span>
              <select
                value={activeIndicadorCalc.indicador.id}
                onChange={(e) => setSelectedIndicadorId(e.target.value)}
                className="text-xs font-semibold px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 max-w-[260px] truncate"
              >
                {calculados.map(c => (
                  <option key={c.indicador.id} value={c.indicador.id}>
                    {c.projeto?.codigo} — {c.indicador.nome}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Cards de Métricas Comparativas do Indicador Selecionado */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/80">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Linha de Base</div>
              <div className="text-lg font-black text-slate-700 dark:text-slate-200 mt-0.5">
                {formatBrNumber(activeIndicadorCalc.indicador.linhaDeBase)} {activeIndicadorCalc.indicador.unidade}
              </div>
              <div className="text-[10px] text-slate-400">Ponto de partida</div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/80">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Meta Alvo</div>
              <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                {formatBrNumber(activeIndicadorCalc.indicador.meta)} {activeIndicadorCalc.indicador.unidade}
              </div>
              <div className="text-[10px] text-slate-400">{activeIndicadorCalc.indicador.sentido}</div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/80">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Último Valor Medido</div>
              <div className="text-lg font-black text-slate-900 dark:text-slate-100 mt-0.5">
                {activeIndicadorCalc.calc.ultimoValor !== null
                  ? `${formatBrNumber(activeIndicadorCalc.calc.ultimoValor)} ${activeIndicadorCalc.indicador.unidade}`
                  : 'Sem medição'}
              </div>
              <div className="text-[10px] text-slate-400">
                {activeIndicadorCalc.calc.dataUltimaMedicao ? `Em ${formatBrDate(activeIndicadorCalc.calc.dataUltimaMedicao)}` : 'Aguardando'}
              </div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/80">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Progresso até a Meta</div>
              <div className="text-lg font-black mt-0.5">
                {activeIndicadorCalc.calc.percentualCaminhoMeta !== null ? (
                  <span className={activeIndicadorCalc.calc.percentualCaminhoMeta >= 100 ? 'text-emerald-500' : 'text-amber-500'}>
                    {activeIndicadorCalc.calc.percentualCaminhoMeta}%
                  </span>
                ) : (
                  <span className="text-slate-400">-</span>
                )}
              </div>
              <div className="text-[10px] font-bold">
                Situação: <span className="text-emerald-600 dark:text-emerald-400">{activeIndicadorCalc.calc.situacaoResultado}</span>
              </div>
            </div>
          </div>

          {/* Gráfico Recharts de Evolução */}
          <div className="pt-2">
            <div className="text-xs font-bold text-slate-600 dark:text-slate-400 mb-2 flex items-center justify-between">
              <span>Curva Cronológica de Medições vs Metas</span>
              <span className="text-[11px] text-slate-400">
                Linha tracejada: Linha de Base • Linha Verde: Meta • Linha Azul: Medições
              </span>
            </div>

            <div className="h-64 sm:h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="data" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} domain={['auto', 'auto']} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '12px' }}
                    itemStyle={{ color: '#f8fafc' }}
                  />
                  <Legend />
                  <ReferenceLine
                    y={activeIndicadorCalc.indicador.linhaDeBase}
                    stroke="#94a3b8"
                    strokeDasharray="4 4"
                    label={{ value: 'Base', position: 'insideTopLeft', fill: '#94a3b8', fontSize: 10 }}
                  />
                  <ReferenceLine
                    y={activeIndicadorCalc.indicador.meta}
                    stroke="#10b981"
                    strokeWidth={2}
                    label={{ value: 'Meta', position: 'insideTopRight', fill: '#10b981', fontSize: 10 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="valor"
                    name="Valor Medido"
                    stroke="#3b82f6"
                    strokeWidth={3}
                    dot={{ r: 4, fill: '#3b82f6' }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-12 text-center text-xs text-slate-500">
          Nenhum indicador cadastrado para os projetos selecionados.
        </div>
      )}
    </div>
  );
};


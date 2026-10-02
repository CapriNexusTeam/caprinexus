// src/components/controleGoteiras/tabs/GoteirasDashboardTab.tsx
// Aba Oficial de Painel de Análise e Métricas do Controle de Goteiras

import React, { useMemo, useState, useRef, useLayoutEffect } from 'react';
import {
  CloudRain,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Flame,
  BarChart3,
  TrendingUp,
  MapPin,
  Calendar,
  Users,
  Layers,
  ArrowUpRight,
  ShieldAlert,
  SlidersHorizontal,
  ChevronRight,
  Sparkles,
  Search,
  ExternalLink,
  Percent,
  ChevronUp,
  ChevronDown
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  CartesianGrid
} from 'recharts';
import {
  GoteiraRecord,
  GoteiraResumoGeral,
  TopLocalGoteirasItem,
  LocalComPendenciasItem,
  PeriodoManutencaoItem,
  GoteiraPrioridade
} from '../types';

interface GoteirasDashboardTabProps {
  records: GoteiraRecord[];
  isLoading?: boolean;
  onNavigateToRegistro: (filtroLocal?: string, filtroStatus?: string) => void;
  onOpenNovoModal: () => void;
  onOpenImportarModal: () => void;
}

const STATUS_COLORS = {
  concluido: '#10b981', // emerald-500
  pendente: '#ef4444',  // red-500
  emAndamento: '#3b82f6' // blue-500
};

const PRIORIDADE_BADGES: Record<GoteiraPrioridade, { bg: string; text: string; border: string }> = {
  Urgente: { bg: 'bg-rose-500/10 dark:bg-rose-500/20', text: 'text-rose-600 dark:text-rose-400', border: 'border-rose-300 dark:border-rose-800/60' },
  Alta: { bg: 'bg-amber-500/10 dark:bg-amber-500/20', text: 'text-amber-600 dark:text-amber-400', border: 'border-amber-300 dark:border-amber-800/60' },
  Média: { bg: 'bg-blue-500/10 dark:bg-blue-500/20', text: 'text-blue-600 dark:text-blue-400', border: 'border-blue-300 dark:border-blue-800/60' },
  Baixa: { bg: 'bg-slate-500/10 dark:bg-slate-500/20', text: 'text-slate-600 dark:text-slate-400', border: 'border-slate-300 dark:border-slate-800/60' }
};

export const GoteirasDashboardTab: React.FC<GoteirasDashboardTabProps> = ({
  records,
  isLoading = false,
  onNavigateToRegistro,
  onOpenNovoModal,
  onOpenImportarModal
}) => {
  // Filtros internos do Dashboard
  const [selectedPrioridade, setSelectedPrioridade] = useState<string>('TODOS');
  const [isExpandedBloco3, setIsExpandedBloco3] = useState(false);

  // Filtragem local para os dados do dashboard por prioridade
  const filteredRecords = useMemo(() => {
    return records.filter(item => {
      if (selectedPrioridade !== 'TODOS' && item.prioridade !== selectedPrioridade) return false;
      return true;
    });
  }, [records, selectedPrioridade]);

  // Medição dinâmica da largura da barra de rolagem para alinhamento 100% perfeito de colunas (Excel)
  const [bloco2ScrollWidth, setBloco2ScrollWidth] = useState<number>(17);
  const [bloco4ScrollWidth, setBloco4ScrollWidth] = useState<number>(17);
  const bloco2BodyRef = useRef<HTMLDivElement>(null);
  const bloco4BodyRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const updateScrollWidths = () => {
      if (bloco2BodyRef.current) {
        const sw2 = bloco2BodyRef.current.offsetWidth - bloco2BodyRef.current.clientWidth;
        if (sw2 >= 0) setBloco2ScrollWidth(sw2);
      }
      if (bloco4BodyRef.current) {
        const sw4 = bloco4BodyRef.current.offsetWidth - bloco4BodyRef.current.clientWidth;
        if (sw4 >= 0) setBloco4ScrollWidth(sw4);
      }
    };

    updateScrollWidths();
    window.addEventListener('resize', updateScrollWidths);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        updateScrollWidths();
      });
      if (bloco2BodyRef.current) ro.observe(bloco2BodyRef.current);
      if (bloco4BodyRef.current) ro.observe(bloco4BodyRef.current);
    }

    return () => {
      window.removeEventListener('resize', updateScrollWidths);
      if (ro) ro.disconnect();
    };
  }, [filteredRecords]);

  // ==========================================
  // BLOCO 1: RESUMO GERAL (COUNTA / COUNTIF)
  // ==========================================
  const resumoGeral: GoteiraResumoGeral = useMemo(() => {
    const total = filteredRecords.length;
    const concluidas = filteredRecords.filter(r => r.status === 'Concluído').length;
    const pendentes = filteredRecords.filter(r => r.status === 'Pendente').length;
    const emAndamento = filteredRecords.filter(r => r.status === 'Em Andamento').length;
    const percentualConcluido = total > 0 ? Math.round((concluidas / total) * 100) : 0;

    return { total, concluidas, pendentes, emAndamento, percentualConcluido };
  }, [filteredRecords]);

  // Dados para Gráfico de Rosca / Status
  const statusPieData = useMemo(() => {
    return [
      { name: 'Concluído', value: resumoGeral.concluidas, color: STATUS_COLORS.concluido },
      { name: 'Pendente', value: resumoGeral.pendentes, color: STATUS_COLORS.pendente },
      { name: 'Em Andamento', value: resumoGeral.emAndamento, color: STATUS_COLORS.emAndamento }
    ].filter(item => item.value > 0);
  }, [resumoGeral]);

  // ==========================================
  // BLOCO 2: TOP 10 LOCAIS COM MAIS GOTEIRAS
  // ==========================================
  const top10Locais: TopLocalGoteirasItem[] = useMemo(() => {
    const map = new Map<string, { total: number; concluidas: number; pendentes: number; emAndamento: number }>();

    filteredRecords.forEach(r => {
      const loc = r.localRua.trim() || 'Não Informado';
      if (!map.has(loc)) {
        map.set(loc, { total: 0, concluidas: 0, pendentes: 0, emAndamento: 0 });
      }
      const entry = map.get(loc)!;
      entry.total += 1;
      if (r.status === 'Concluído') entry.concluidas += 1;
      else if (r.status === 'Pendente') entry.pendentes += 1;
      else if (r.status === 'Em Andamento') entry.emAndamento += 1;
    });

    const list: TopLocalGoteirasItem[] = Array.from(map.entries()).map(([local, counts]) => ({
      local,
      ...counts,
      taxaResolucao: counts.total > 0 ? Math.round((counts.concluidas / counts.total) * 100) : 0
    }));

    // Ordena pelo maior total de goteiras e pega os 10 primeiros, garantindo Peixinho como último item (Item 1)
    const sorted = list.sort((a, b) => b.total - a.total).slice(0, 10);
    const peixinho = sorted.filter(i => i.local.toLowerCase().includes('peixinho'));
    const semPeixinho = sorted.filter(i => !i.local.toLowerCase().includes('peixinho'));
    return [...semPeixinho, ...peixinho];
  }, [filteredRecords]);

  // ==========================================
  // BLOCO 3: LOCAIS COM PENDÊNCIAS ABERTAS
  // ==========================================
  const locaisComPendencias: LocalComPendenciasItem[] = useMemo(() => {
    const map = new Map<string, {
      totalHistorico: number;
      pendencias: number;
      emAndamento: number;
      tercasAfetadas: Set<string>;
      prioridades: GoteiraPrioridade[];
    }>();

    filteredRecords.forEach(r => {
      const loc = r.localRua.trim() || 'Não Informado';
      if (!map.has(loc)) {
        map.set(loc, {
          totalHistorico: 0,
          pendencias: 0,
          emAndamento: 0,
          tercasAfetadas: new Set<string>(),
          prioridades: []
        });
      }
      const entry = map.get(loc)!;
      entry.totalHistorico += 1;
      if (r.status === 'Pendente') {
        entry.pendencias += 1;
        if (r.numeroTerca) entry.tercasAfetadas.add(r.numeroTerca);
        entry.prioridades.push(r.prioridade);
      } else if (r.status === 'Em Andamento') {
        entry.emAndamento += 1;
        if (r.numeroTerca) entry.tercasAfetadas.add(r.numeroTerca);
        entry.prioridades.push(r.prioridade);
      }
    });

    // Filtra apenas os que têm pendências > 0
    const list: LocalComPendenciasItem[] = [];
    const prioridadePeso: Record<GoteiraPrioridade, number> = {
      Urgente: 4,
      Alta: 3,
      Média: 2,
      Baixa: 1
    };

    map.forEach((data, local) => {
      if (data.pendencias > 0 || data.emAndamento > 0) {
        // Encontra prioridade máxima
        let maxPri: GoteiraPrioridade = 'Baixa';
        let maxScore = 0;
        data.prioridades.forEach(p => {
          if ((prioridadePeso[p] || 0) > maxScore) {
            maxScore = prioridadePeso[p] || 0;
            maxPri = p;
          }
        });

        list.push({
          local,
          totalHistorico: data.totalHistorico,
          pendencias: data.pendencias,
          emAndamento: data.emAndamento,
          tercasAfetadas: Array.from(data.tercasAfetadas).slice(0, 5),
          prioridadeMaxima: maxPri
        });
      }
    });

    // Ordenar pelo número de pendências decrescente
    return list.sort((a, b) => b.pendencias - a.pendencias);
  }, [filteredRecords]);

  // ==========================================
  // BLOCO 4: ANÁLISE POR PERÍODO DE MANUTENÇÃO
  // ==========================================
  const analisePeriodos: PeriodoManutencaoItem[] = useMemo(() => {
    const map = new Map<string, {
      total: number;
      concluidas: number;
      pendentes: number;
      emAndamento: number;
      tecnicos: Set<string>;
    }>();

    filteredRecords.forEach(r => {
      // Prioriza data da manutenção ou da verificação
      const dateKey = r.dataManutencao || r.dataVerificacao || 'Sem Data';
      if (!map.has(dateKey)) {
        map.set(dateKey, {
          total: 0,
          concluidas: 0,
          pendentes: 0,
          emAndamento: 0,
          tecnicos: new Set<string>()
        });
      }
      const entry = map.get(dateKey)!;
      entry.total += 1;
      if (r.status === 'Concluído') entry.concluidas += 1;
      else if (r.status === 'Pendente') entry.pendentes += 1;
      else if (r.status === 'Em Andamento') entry.emAndamento += 1;

      if (Array.isArray(r.tecnicos)) {
        r.tecnicos.forEach(t => {
          if (t && t.trim()) entry.tecnicos.add(t.trim());
        });
      }
    });

    const list: PeriodoManutencaoItem[] = Array.from(map.entries())
      .filter(([key]) => key !== 'Sem Data')
      .map(([dataRaw, val]) => {
        // Formatar DD/MM/YYYY
        let formatted = String(dataRaw || '');
        if (typeof dataRaw === 'string' && dataRaw.includes('-')) {
          const parts = dataRaw.split('-');
          if (parts.length === 3) formatted = `${parts[2]}/${parts[1]}/${parts[0]}`;
        }
        return {
          data: formatted,
          dataRaw,
          total: val.total,
          concluidas: val.concluidas,
          pendentes: val.pendentes,
          emAndamento: val.emAndamento,
          tecnicos: Array.from(val.tecnicos)
        };
      });

    // Ordena pela dataRaw cronologicamente
    return list.sort((a, b) => a.dataRaw.localeCompare(b.dataRaw));
  }, [filteredRecords]);

  // Totais consolidados para exibição centralizada no Bloco 4
  const totaisPeriodos = useMemo(() => {
    return analisePeriodos.reduce(
      (acc, curr) => ({
        total: acc.total + curr.total,
        concluidas: acc.concluidas + curr.concluidas,
        pendentes: acc.pendentes + curr.pendentes,
      }),
      { total: 0, concluidas: 0, pendentes: 0 }
    );
  }, [analisePeriodos]);

  // Se estiver carregando inicialmente sem registros
  if (records.length === 0 && isLoading) {
    return (
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 p-12 text-center max-w-md mx-auto my-12 shadow-sm">
        <div className="w-10 h-10 border-3 border-cyan-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Sincronizando dados dos telhados...
        </p>
      </div>
    );
  }

  // Se a base estiver totalmente vazia e sem carregamento
  if (records.length === 0) {
    return (
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-12 text-center max-w-2xl mx-auto my-12 shadow-xl">
        <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 dark:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 mx-auto flex items-center justify-center mb-4">
          <CloudRain className="w-8 h-8 animate-bounce" />
        </div>
        <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-2">
          Nenhum registro de goteiras encontrado
        </h3>
        <p className="text-slate-600 dark:text-slate-400 text-sm max-w-md mx-auto mb-6">
          Comece importando a sua planilha de controle do telhado industrial (.xlsx) ou cadastre as goteiras manualmente para visualizar o painel de análise.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={onOpenImportarModal}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white font-medium text-sm shadow-md transition-all active:scale-95"
          >
            <Sparkles className="w-4 h-4" />
            Importar Planilha Excel (.xlsx)
          </button>
          <button
            onClick={onOpenNovoModal}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium text-sm transition-all"
          >
            Cadastrar Manualmente
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ========================================================= */}
      {/* BLOCO 1: RESUMO GERAL (COUNTA / COUNTIF)                   */}
      {/* ========================================================= */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 bg-white/95 dark:bg-slate-900/90 backdrop-blur-md px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 ring-4 ring-cyan-500/20"></span>
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-slate-100">
              Bloco 1: Resumo Geral da Instalação
            </h2>
          </div>

          {/* Filtro por Prioridade: Todas | Urgente | Alta | Média | Baixa */}
          <div className="flex items-center gap-1 bg-white/80 dark:bg-slate-900/80 p-1 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex-wrap">
            {(['TODOS', 'Urgente', 'Alta', 'Média', 'Baixa'] as const).map(p => {
              const isSelected = selectedPrioridade === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setSelectedPrioridade(p)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-cyan-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {p === 'TODOS' ? 'Todas' : p}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {/* Total de Goteiras */}
          <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition-all relative overflow-hidden group">
            <div className="absolute right-3 top-3 p-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 group-hover:scale-110 transition-transform">
              <Layers className="w-5 h-5" />
            </div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
              Total de Registros
            </p>
            <div className="flex items-baseline gap-2">
              <h3 className="text-3xl font-extrabold text-slate-900 dark:text-slate-100">
                {resumoGeral.total}
              </h3>
              <span className="text-xs text-slate-400">pontos no telhado</span>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
              <span>Mapeamento galpão</span>
              <button
                onClick={() => onNavigateToRegistro()}
                className="text-cyan-600 dark:text-cyan-400 font-medium hover:underline flex items-center gap-0.5"
              >
                Ver tabela <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Concluídos */}
          <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-emerald-200/80 dark:border-emerald-800/50 p-5 shadow-sm hover:shadow-md transition-all relative overflow-hidden group">
            <div className="absolute right-3 top-3 p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider mb-1">
              Concluídos
            </p>
            <div className="flex items-baseline gap-2">
              <h3 className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
                {resumoGeral.concluidas}
              </h3>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                {resumoGeral.percentualConcluido}%
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
              <span>Reparos finalizados</span>
              <button
                onClick={() => onNavigateToRegistro(undefined, 'Concluído')}
                className="text-emerald-600 dark:text-emerald-400 font-medium hover:underline flex items-center gap-0.5"
              >
                Filtrar <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Pendentes */}
          <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-rose-200/80 dark:border-rose-800/50 p-5 shadow-sm hover:shadow-md transition-all relative overflow-hidden group">
            <div className="absolute right-3 top-3 p-2 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 group-hover:scale-110 transition-transform">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-wider mb-1">
              Pendentes
            </p>
            <div className="flex items-baseline gap-2">
              <h3 className="text-3xl font-extrabold text-rose-600 dark:text-rose-400">
                {resumoGeral.pendentes}
              </h3>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                {resumoGeral.total > 0 ? Math.round((resumoGeral.pendentes / resumoGeral.total) * 100) : 0}%
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
              <span className="text-rose-500 font-medium">Requer intervenção</span>
              <button
                onClick={() => onNavigateToRegistro(undefined, 'Pendente')}
                className="text-rose-600 dark:text-rose-400 font-medium hover:underline flex items-center gap-0.5"
              >
                Filtrar <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Em Andamento */}
          <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-blue-200/80 dark:border-blue-800/50 p-5 shadow-sm hover:shadow-md transition-all relative overflow-hidden group">
            <div className="absolute right-3 top-3 p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 group-hover:scale-110 transition-transform">
              <Clock className="w-5 h-5" />
            </div>
            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider mb-1">
              Em Andamento
            </p>
            <div className="flex items-baseline gap-2">
              <h3 className="text-3xl font-extrabold text-blue-600 dark:text-blue-400">
                {resumoGeral.emAndamento}
              </h3>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                {resumoGeral.total > 0 ? Math.round((resumoGeral.emAndamento / resumoGeral.total) * 100) : 0}%
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
              <span>Equipe em campo</span>
              <button
                onClick={() => onNavigateToRegistro(undefined, 'Em Andamento')}
                className="text-blue-600 dark:text-blue-400 font-medium hover:underline flex items-center gap-0.5"
              >
                Filtrar <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* % Concluído / Eficiência */}
          <div className="bg-gradient-to-br from-cyan-600 to-blue-700 rounded-2xl p-5 shadow-lg text-white relative overflow-hidden flex flex-col justify-between">
            <div className="absolute right-0 top-0 translate-x-3 -translate-y-3 w-24 h-24 bg-white/10 rounded-full blur-xl pointer-events-none"></div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-cyan-100 uppercase tracking-wider">
                  % Conclusão
                </span>
                <Percent className="w-4 h-4 text-cyan-200" />
              </div>
              <h3 className="text-3xl font-extrabold text-white">
                {resumoGeral.percentualConcluido}%
              </h3>
              <p className="text-xs text-cyan-100 mt-1">
                Taxa de resolução acumulada
              </p>
            </div>

            {/* Barra de progresso visual */}
            <div className="mt-4">
              <div className="w-full bg-black/20 rounded-full h-2.5 overflow-hidden p-0.5">
                <div
                  className="bg-white rounded-full h-full transition-all duration-700 ease-out shadow-sm"
                  style={{ width: `${Math.min(resumoGeral.percentualConcluido, 100)}%` }}
                ></div>
              </div>
              <div className="flex justify-between text-[10px] text-cyan-200 mt-1.5 font-medium">
                <span>{resumoGeral.concluidas} finalizadas</span>
                <span>{resumoGeral.pendentes + resumoGeral.emAndamento} ativas</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* SEÇÃO 2: GRÁFICOS VISUAIS E TOP 10 LOCAIS                  */}
      {/* ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* BLOCO 2: LOCAIS COM MAIS GOTEIRAS (8 COLS) */}
        <div className="lg:col-span-8 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500 ring-4 ring-blue-500/20"></span>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Bloco 2: Locais com Mais Goteiras
                  </h3>
                </div>
              </div>
            </div>

            {/* Gráfico de Barras Agrupadas / Empilhadas */}
            <div className="h-[220px] w-full mt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={top10Locais}
                  margin={{ top: 10, right: 10, left: -20, bottom: 25 }}
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                  <XAxis
                    dataKey="local"
                    angle={-30}
                    textAnchor="end"
                    interval={0}
                    height={45}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'rgba(15, 23, 42, 0.95)',
                      borderColor: '#334155',
                      borderRadius: '12px',
                      color: '#f8fafc',
                      fontSize: '12px',
                      boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)'
                    }}
                    formatter={(val: number, name: string) => {
                      const label = name === 'concluidas' ? 'Concluídos' : name === 'pendentes' ? 'Pendentes' : 'Em Andamento';
                      return [`${val} goteiras`, label];
                    }}
                  />
                  <Legend
                    verticalAlign="top"
                    align="right"
                    wrapperStyle={{ paddingBottom: '10px', fontSize: '12px' }}
                    formatter={(value) => {
                      if (value === 'concluidas') return 'Concluídos';
                      if (value === 'pendentes') return 'Pendentes';
                      return 'Em Andamento';
                    }}
                  />
                  <Bar dataKey="concluidas" fill={STATUS_COLORS.concluido} radius={[4, 4, 0, 0]} stackId="a" />
                  <Bar dataKey="emAndamento" fill={STATUS_COLORS.emAndamento} radius={[0, 0, 0, 0]} stackId="a" />
                  <Bar dataKey="pendentes" fill={STATUS_COLORS.pendente} radius={[4, 4, 0, 0]} stackId="a" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Tabela Resumo Rápido dos Locais - Estilo Planilha Completa (Excel) com Linhas Nítidas e Scroll Interno Isolado */}
          <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="border border-slate-300 dark:border-slate-700 rounded-xl overflow-hidden shadow-xs bg-white dark:bg-slate-900">
              <div className="overflow-x-auto">
                <div className="min-w-[680px]">
                  {/* Cabeçalho Fixo 100% Imóvel - O scroll não passa por aqui */}
                  <div 
                    style={{ paddingRight: `${bloco2ScrollWidth}px` }}
                    className="grid grid-cols-[80px_minmax(180px,1fr)_75px_105px_155px_115px] items-center text-slate-700 dark:text-slate-200 font-extrabold uppercase tracking-wider text-[11px] bg-slate-200 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700 select-none"
                  >
                    <div className="min-w-0 py-2.5 px-2 text-center whitespace-nowrap border-r border-slate-300 dark:border-slate-700">
                      Posição
                    </div>
                    <div className="min-w-0 py-2.5 px-3 text-center whitespace-nowrap border-r border-slate-300 dark:border-slate-700">
                      Local
                    </div>
                    <div className="min-w-0 py-2.5 px-2 text-center whitespace-nowrap border-r border-slate-300 dark:border-slate-700">
                      Total
                    </div>
                    <div className="min-w-0 py-2.5 px-2 text-center whitespace-nowrap border-r border-slate-300 dark:border-slate-700 text-emerald-700 dark:text-emerald-400">
                      Concluído
                    </div>
                    <div className="min-w-0 py-2.5 px-3 text-center whitespace-nowrap border-r border-slate-300 dark:border-slate-700">
                      Taxa de Redução
                    </div>
                    <div className="min-w-0 py-2.5 px-2 text-center whitespace-nowrap">
                      Ação
                    </div>
                  </div>

                  {/* Área Rolável de Registros - O Scroll Fica Somente Aqui Dentro */}
                  <div 
                    ref={bloco2BodyRef}
                    className="max-h-[180px] overflow-y-scroll divide-y divide-slate-300 dark:divide-slate-700"
                    style={{ overscrollBehavior: 'contain' }}
                  >
                    {top10Locais.map((item, idx) => (
                      <div 
                        key={item.local}
                        className="grid grid-cols-[80px_minmax(180px,1fr)_75px_105px_155px_115px] items-center text-xs odd:bg-white even:bg-slate-50/70 dark:odd:bg-slate-900 dark:even:bg-slate-850/50 hover:bg-cyan-50/50 dark:hover:bg-cyan-950/30 transition-colors"
                      >
                        <div className="min-w-0 py-2.5 px-2 text-center whitespace-nowrap border-r border-slate-300 dark:border-slate-700 font-semibold text-slate-600 dark:text-slate-400 text-xs">
                          {idx + 1}
                        </div>
                        <div className="min-w-0 py-2.5 px-3 text-left whitespace-nowrap border-r border-slate-300 dark:border-slate-700 overflow-hidden font-bold text-slate-800 dark:text-slate-200 truncate" title={item.local}>
                          {item.local}
                        </div>
                        <div className="min-w-0 py-2.5 px-2 text-center whitespace-nowrap border-r border-slate-300 dark:border-slate-700 font-extrabold text-slate-800 dark:text-slate-200">
                          {item.total}
                        </div>
                        <div className="min-w-0 py-2.5 px-2 text-center whitespace-nowrap border-r border-slate-300 dark:border-slate-700 font-bold text-emerald-600 dark:text-emerald-400">
                          {item.concluidas}
                        </div>
                        <div className="min-w-0 py-2.5 px-3 text-center whitespace-nowrap border-r border-slate-300 dark:border-slate-700">
                          <div className="flex items-center justify-center gap-2 whitespace-nowrap">
                            <span className="font-bold text-slate-700 dark:text-slate-300 text-xs w-9 text-right">
                              {item.taxaResolucao}%
                            </span>
                            <div className="w-14 bg-slate-200 dark:bg-slate-700 rounded-full h-1.5 overflow-hidden shrink-0">
                              <div
                                className="bg-emerald-500 h-full rounded-full transition-all duration-300"
                                style={{ width: `${item.taxaResolucao}%` }}
                              ></div>
                            </div>
                          </div>
                        </div>
                        <div className="min-w-0 py-2.5 px-2 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onNavigateToRegistro(item.local)}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cyan-100 hover:bg-cyan-200 dark:bg-cyan-950/60 dark:hover:bg-cyan-900/80 text-cyan-800 dark:text-cyan-200 transition-all cursor-pointer inline-flex items-center justify-center border border-cyan-300/80 dark:border-cyan-800/80 active:scale-95 shadow-2xs"
                          >
                            Ver no Mapa
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* DISTRIBUIÇÃO POR STATUS & EFICIÊNCIA (4 COLS) - Gráfico Ampliado e Melhor Aproveitamento */}
        <div className="lg:col-span-4 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 ring-4 ring-cyan-500/20"></span>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Proporção por Status
              </h3>
            </div>

            <div className="h-[205px] w-full flex items-center justify-center my-1">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={46}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {statusPieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'rgba(15, 23, 42, 0.95)',
                      borderColor: '#334155',
                      borderRadius: '12px',
                      color: '#f8fafc',
                      fontSize: '12px'
                    }}
                    formatter={(val: number) => [`${val} goteiras`, 'Total']}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Legenda Customizada - Descida um pouco mais para aproveitar o espaço */}
            <div className="space-y-2 mt-4 sm:mt-5">
              <div className="flex items-center justify-between p-1.5 rounded-lg bg-emerald-50/50 dark:bg-emerald-950/20 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                  <span className="font-medium text-slate-700 dark:text-slate-300 text-[11px]">Concluído</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 text-xs">{resumoGeral.concluidas}</span>
                  <span className="text-[10px] text-slate-400">({resumoGeral.percentualConcluido}%)</span>
                </div>
              </div>

              <div className="flex items-center justify-between p-1.5 rounded-lg bg-rose-50/50 dark:bg-rose-950/20 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
                  <span className="font-medium text-slate-700 dark:text-slate-300 text-[11px]">Pendente</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-rose-600 dark:text-rose-400 text-xs">{resumoGeral.pendentes}</span>
                  <span className="text-[10px] text-slate-400">
                    ({resumoGeral.total > 0 ? Math.round((resumoGeral.pendentes / resumoGeral.total) * 100) : 0}%)
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between p-1.5 rounded-lg bg-blue-50/50 dark:bg-blue-950/20 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                  <span className="font-medium text-slate-700 dark:text-slate-300 text-[11px]">Em Andamento</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-blue-600 dark:text-blue-400 text-xs">{resumoGeral.emAndamento}</span>
                  <span className="text-[10px] text-slate-400">
                    ({resumoGeral.total > 0 ? Math.round((resumoGeral.emAndamento / resumoGeral.total) * 100) : 0}%)
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 text-center">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              💡 Planeje os reparos em dias sem chuva para garantir segurança em altura.
            </p>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* BLOCO 3: LOCAIS COM PENDÊNCIAS ABERTAS                     */}
      {/* ========================================================= */}
      <section className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 ring-4 ring-rose-500/20"></span>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              Bloco 3: Locais com Pendências Abertas
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400">
                {locaisComPendencias.length} locais críticos
              </span>
            </h3>
          </div>
        </div>

        {locaisComPendencias.length === 0 ? (
          <div className="p-6 text-center rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40">
            <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto mb-1.5" />
            <p className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
              Excelente! Não há goteiras pendentes no momento.
            </p>
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5">
              Todas as ocorrências registradas já foram sanadas ou estão concluídas.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
              {(isExpandedBloco3 ? locaisComPendencias : locaisComPendencias.slice(0, 4)).map(item => {
                const badge = PRIORIDADE_BADGES[item.prioridadeMaxima] || PRIORIDADE_BADGES.Média;

                return (
                  <div
                    key={item.local}
                    className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-3 bg-slate-50/60 dark:bg-slate-800/40 hover:border-rose-300 dark:hover:border-rose-700/60 transition-all hover:shadow-sm flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-1.5 mb-1.5">
                        <div className="min-w-0 flex-1">
                          <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1 truncate" title={item.local}>
                            <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                            <span className="truncate">{item.local}</span>
                          </h4>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">
                            {item.totalHistorico} goteiras apontadas
                          </span>
                        </div>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md border shrink-0 ${badge.bg} ${badge.text} ${badge.border}`}>
                          {item.prioridadeMaxima}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 my-2">
                        <div className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-center">
                          <span className="text-[9px] uppercase font-semibold text-slate-400 block">
                            Pendentes
                          </span>
                          <span className="text-base font-extrabold text-rose-600 dark:text-rose-400">
                            {item.pendencias}
                          </span>
                        </div>
                        <div className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-center">
                          <span className="text-[9px] uppercase font-semibold text-slate-400 block">
                            Em Reparo
                          </span>
                          <span className="text-base font-extrabold text-blue-600 dark:text-blue-400">
                            {item.emAndamento}
                          </span>
                        </div>
                      </div>

                      {/* Terças afetadas */}
                      {item.tercasAfetadas.length > 0 && (
                        <div className="mt-1">
                          <div className="flex flex-wrap gap-1">
                            {item.tercasAfetadas.slice(0, 3).map((t, idx) => (
                              <span
                                key={idx}
                                className="text-[9px] px-1.5 py-0.2 rounded bg-slate-200/80 dark:bg-slate-700/80 text-slate-700 dark:text-slate-300 font-medium"
                              >
                                Terça {t}
                              </span>
                            ))}
                            {item.tercasAfetadas.length > 3 && (
                              <span className="text-[9px] text-slate-400">+{item.tercasAfetadas.length - 3}</span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between">
                      <span className="text-[10px] text-slate-400">
                        {item.prioridadeMaxima}
                      </span>
                      <button
                        onClick={() => onNavigateToRegistro(item.local, 'Pendente')}
                        className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-0.5 cursor-pointer"
                      >
                        Ver <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            {locaisComPendencias.length > 4 && (
              <div className="pt-1 flex justify-center">
                <button
                  type="button"
                  onClick={() => setIsExpandedBloco3(prev => !prev)}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs border border-slate-200 dark:border-slate-700"
                >
                  {isExpandedBloco3 ? (
                    <>
                      <span>Recolher</span>
                      <ChevronUp size={13} />
                    </>
                  ) : (
                    <>
                      <span>Ver todos os {locaisComPendencias.length} locais</span>
                      <ChevronDown size={13} />
                    </>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* ========================================================= */}
      {/* BLOCO 4: ANÁLISE POR PERÍODO DE MANUTENÇÃO                */}
      {/* ========================================================= */}
      <section className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20"></span>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Bloco 4: Análise por Período de Manutenção
            </h3>
            <span className="text-xs text-slate-400 dark:text-slate-500 hidden sm:inline">•</span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Agrupamento cronológico por data
            </span>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 self-start sm:self-auto">
            {analisePeriodos.length} períodos registrados
          </span>
        </div>

        {analisePeriodos.length > 0 ? (
          <>
            {/* Totais do Gráfico Centralizados */}
            <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-800/40 shadow-2xs">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Volume Total:</span>
                <span className="text-xs font-bold text-blue-600 dark:text-blue-400">{totaisPeriodos.total}</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/40 shadow-2xs">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Volume Concluído:</span>
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{totaisPeriodos.concluidas}</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/60 dark:border-rose-800/40 shadow-2xs">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Volume Pendente:</span>
                <span className="text-xs font-bold text-rose-600 dark:text-rose-400">{totaisPeriodos.pendentes}</span>
              </div>
            </div>

            {/* Gráfico de Evolução por Período */}
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={analisePeriodos}
                  margin={{ top: 10, right: 10, left: -20, bottom: 20 }}
                >
                  <defs>
                    <linearGradient id="colorConcluidas" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={STATUS_COLORS.concluido} stopOpacity={0.8}/>
                      <stop offset="95%" stopColor={STATUS_COLORS.concluido} stopOpacity={0.05}/>
                    </linearGradient>
                    <linearGradient id="colorPendentes" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={STATUS_COLORS.pendente} stopOpacity={0.8}/>
                      <stop offset="95%" stopColor={STATUS_COLORS.pendente} stopOpacity={0.05}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                  <XAxis
                    dataKey="data"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'rgba(15, 23, 42, 0.95)',
                      borderColor: '#334155',
                      borderRadius: '12px',
                      color: '#f8fafc',
                      fontSize: '12px'
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="#0284c7"
                    fillOpacity={0.1}
                    fill="#0284c7"
                    name="Volume Total"
                  />
                  <Area
                    type="monotone"
                    dataKey="concluidas"
                    stroke={STATUS_COLORS.concluido}
                    fillOpacity={1}
                    fill="url(#colorConcluidas)"
                    name="Concluídos"
                  />
                  <Area
                    type="monotone"
                    dataKey="pendentes"
                    stroke={STATUS_COLORS.pendente}
                    fillOpacity={1}
                    fill="url(#colorPendentes)"
                    name="Pendentes"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Tabela Detalhada por Período - Estilo Planilha Completa (Excel) com Linhas Nítidas e Maior Espaçamento (Item 3) */}
            <div className="border border-slate-300 dark:border-slate-700 rounded-xl overflow-hidden shadow-xs bg-white dark:bg-slate-900">
              <div className="overflow-x-auto">
                <div className="min-w-[960px]">
                  {/* Cabeçalho Fixo 100% Imóvel - O scroll não passa por aqui */}
                  <div 
                    style={{ paddingRight: `${bloco4ScrollWidth}px` }}
                    className="grid grid-cols-[160px_110px_110px_110px_110px_minmax(220px,1fr)_110px] items-center text-slate-700 dark:text-slate-200 font-extrabold uppercase tracking-wider text-[11px] bg-slate-200 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700 select-none"
                  >
                    <div className="min-w-0 py-2.5 px-3 text-center whitespace-nowrap border-r border-slate-300 dark:border-slate-700">
                      Data de Registro
                    </div>
                    <div className="min-w-0 py-2.5 px-3 text-center whitespace-nowrap border-r border-slate-300 dark:border-slate-700">
                      Volume Total
                    </div>
                    <div className="min-w-0 py-2.5 px-3 text-center whitespace-nowrap border-r border-slate-300 dark:border-slate-700 text-emerald-700 dark:text-emerald-400">
                      Concluídas
                    </div>
                    <div className="min-w-0 py-2.5 px-3 text-center whitespace-nowrap border-r border-slate-300 dark:border-slate-700 text-rose-700 dark:text-rose-400">
                      Pendentes
                    </div>
                    <div className="min-w-0 py-2.5 px-3 text-center whitespace-nowrap border-r border-slate-300 dark:border-slate-700 text-blue-700 dark:text-blue-400">
                      Em Andamento
                    </div>
                    <div className="min-w-0 py-2.5 px-4 text-center whitespace-nowrap border-r border-slate-300 dark:border-slate-700">
                      Técnicos Envolvidos
                    </div>
                    <div className="min-w-0 py-2.5 px-3 text-center whitespace-nowrap">
                      Eficácia
                    </div>
                  </div>

                  {/* Área Rolável de Registros - O Scroll Fica Somente Aqui Dentro */}
                  <div 
                    ref={bloco4BodyRef}
                    className="max-h-[190px] overflow-y-scroll divide-y divide-slate-300 dark:divide-slate-700"
                    style={{ overscrollBehavior: 'contain' }}
                  >
                    {analisePeriodos.map(p => {
                      const perc = p.total > 0 ? Math.round((p.concluidas / p.total) * 100) : 0;
                      return (
                        <div 
                          key={p.dataRaw} 
                          className="grid grid-cols-[160px_110px_110px_110px_110px_minmax(220px,1fr)_110px] items-center text-xs odd:bg-white even:bg-slate-50/70 dark:odd:bg-slate-900 dark:even:bg-slate-850/50 hover:bg-cyan-50/50 dark:hover:bg-cyan-950/30 transition-colors"
                        >
                          <div className="min-w-0 py-2.5 px-3 font-bold text-slate-800 dark:text-slate-200 border-r border-slate-300 dark:border-slate-700 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                              <span className="font-mono">{p.data}</span>
                            </div>
                          </div>
                          <div className="min-w-0 py-2.5 px-3 text-center font-extrabold text-slate-800 dark:text-slate-200 border-r border-slate-300 dark:border-slate-700 whitespace-nowrap">
                            {p.total}
                          </div>
                          <div className="min-w-0 py-2.5 px-3 text-center font-bold text-emerald-600 dark:text-emerald-400 border-r border-slate-300 dark:border-slate-700 whitespace-nowrap">
                            {p.concluidas}
                          </div>
                          <div className="min-w-0 py-2.5 px-3 text-center font-bold text-rose-600 dark:text-rose-400 border-r border-slate-300 dark:border-slate-700 whitespace-nowrap">
                            {p.pendentes}
                          </div>
                          <div className="min-w-0 py-2.5 px-3 text-center font-bold text-blue-600 dark:text-blue-400 border-r border-slate-300 dark:border-slate-700 whitespace-nowrap">
                            {p.emAndamento}
                          </div>
                          <div className="min-w-0 py-2.5 px-4 text-center text-slate-600 dark:text-slate-300 border-r border-slate-300 dark:border-slate-700">
                            <div className="flex flex-wrap items-center justify-center gap-1">
                              {p.tecnicos.length > 0 ? (
                                p.tecnicos.map((t, idx) => (
                                  <span
                                    key={idx}
                                    className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 font-medium"
                                  >
                                    <Users className="w-2.5 h-2.5 text-slate-400" />
                                    {t}
                                  </span>
                                ))
                              ) : (
                                <span className="text-[11px] text-slate-400 italic">
                                  Não especificado
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="min-w-0 py-2.5 px-3 text-center whitespace-nowrap">
                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-black ${
                              perc >= 70 
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' 
                                : perc >= 40 
                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' 
                                : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            }`}>
                              {perc}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="p-8 text-center text-slate-400 text-xs">
            Nenhuma data de manutenção ou verificação informada para gerar o histórico cronológico.
          </div>
        )}
      </section>
    </div>
  );
};

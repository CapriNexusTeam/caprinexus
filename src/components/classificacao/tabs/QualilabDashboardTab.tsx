import React, { useState, useMemo } from 'react';
import { 
  QualilabApontamento, 
  QualilabCategoria, 
  QualilabPeriodoFiltro,
  QUALILAB_CATEGORIAS_FIXAS 
} from '../qualilabTypes';
import { formatarDataBr, somarDias, getHojeStr } from '../calculations';
import { 
  ResponsiveContainer, 
  LineChart, 
  Line, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend, 
  CartesianGrid, 
  Cell 
} from 'recharts';
import { 
  Calendar, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  Layers, 
  TrendingUp, 
  Users, 
  Copy, 
  Check, 
  Coffee, 
  Flame, 
  CupSoda, 
  Send, 
  FileText, 
  Boxes,
  Activity,
  ArrowRight
} from 'lucide-react';

interface QualilabDashboardTabProps {
  apontamentos: QualilabApontamento[];
  subtipos: string[];
  responsaveis: string[];
  onNavigateToApontamento?: () => void;
}

export const QualilabDashboardTab: React.FC<QualilabDashboardTabProps> = ({
  apontamentos,
  subtipos,
  responsaveis,
  onNavigateToApontamento
}) => {
  // Data de referência padrão da planilha enviada pelo usuário (08/09/2026) ou dia atual
  const [dataReferencia, setDataReferencia] = useState<string>('2026-09-08');
  const [periodo, setPeriodo] = useState<QualilabPeriodoFiltro>('diario');
  const [copiado, setCopiado] = useState(false);

  // Intervalo de datas baseado no período (diário, semanal, mensal)
  const { dataInicio, dataFim } = useMemo(() => {
    if (periodo === 'diario') {
      return { dataInicio: dataReferencia, dataFim: dataReferencia };
    }
    if (periodo === 'semanal') {
      // 7 dias anteriores até dataReferencia
      return { dataInicio: somarDias(dataReferencia, -6), dataFim: dataReferencia };
    }
    // mensal: 30 dias anteriores
    return { dataInicio: somarDias(dataReferencia, -29), dataFim: dataReferencia };
  }, [dataReferencia, periodo]);

  // 1. CARDS KPI PRINCIPAIS
  const kpis = useMemo(() => {
    // Entradas no período
    const entradas = apontamentos.filter(
      a => a.dataEntrada >= dataInicio && a.dataEntrada <= dataFim
    ).length;

    // Entregas no período
    const entregas = apontamentos.filter(
      a => a.status === 'Concluído' && 
           a.dataConclusao && 
           a.dataConclusao >= dataInicio && 
           a.dataConclusao <= dataFim
    ).length;

    // Backlog Atual (tudo que ainda não foi concluído até a data de referência)
    const backlog = apontamentos.filter(a => a.status !== 'Concluído').length;

    // Atrasadas (em aberto e com prazo < dataReferencia)
    const atrasadas = apontamentos.filter(
      a => a.status !== 'Concluído' && a.prazo < dataReferencia
    ).length;

    // Vencem em 7 dias (em aberto e prazo entre dataReferencia e +7 dias)
    const limite7d = somarDias(dataReferencia, 7);
    const vencem7Dias = apontamentos.filter(
      a => a.status !== 'Concluído' && a.prazo >= dataReferencia && a.prazo <= limite7d
    ).length;

    return { entradas, entregas, backlog, atrasadas, vencem7Dias };
  }, [apontamentos, dataInicio, dataFim, dataReferencia]);

  // 2. CARTÕES DE PENDÊNCIAS (conforme solicitado no prompt)
  // Registros com Prazo <= dataReferencia e Status = 'Não Iniciado'/'Em Andamento'
  const pendenciasCards = useMemo(() => {
    const pendentes = apontamentos.filter(
      a => (a.status === 'Não Iniciado' || a.status === 'Em Andamento') && a.prazo <= dataReferencia
    );

    const amostrasPendentes = pendentes.filter(a => a.categoria === 'Classificação Física').length;
    const torrasPendentes = pendentes.filter(a => a.categoria === 'Torra').length;
    const cuppingsPendentes = pendentes.filter(a => a.categoria === 'Cupping').length;
    const atividadesPendentes = pendentes.filter(
      a => a.categoria === 'Atividade Geral' || 
           a.categoria === 'Envio de Amostra' || 
           a.categoria === 'Liga' || 
           a.categoria === 'Emissão de Guia'
    ).length;
    const pendenciasTotais = pendentes.length;

    return {
      amostrasPendentes,
      torrasPendentes,
      cuppingsPendentes,
      atividadesPendentes,
      pendenciasTotais
    };
  }, [apontamentos, dataReferencia]);

  // 3. PERFORMANCE DO DIA
  const performance = useMemo(() => {
    const concluidasPeriodo = apontamentos.filter(
      a => a.status === 'Concluído' && 
           a.dataConclusao && 
           a.dataConclusao >= dataInicio && 
           a.dataConclusao <= dataFim
    );

    const totalEntregas = concluidasPeriodo.length;
    const entregasNoPrazo = concluidasPeriodo.filter(a => a.prazo >= (a.dataConclusao || '')).length;
    const entregasForaPrazo = totalEntregas - entregasNoPrazo;

    const percNoPrazo = totalEntregas > 0 ? (entregasNoPrazo / totalEntregas) * 100 : 100;
    const taxaEntregaDia = kpis.entradas > 0 ? (kpis.entregas / kpis.entradas) * 100 : 0;

    const temposValidos = concluidasPeriodo
      .map(a => a.tempoConclusaoDias ?? 0)
      .filter(t => !isNaN(t));

    const tempoMedio = temposValidos.length > 0 
      ? temposValidos.reduce((acc, curr) => acc + curr, 0) / temposValidos.length 
      : 0;

    return {
      percNoPrazo,
      entregasForaPrazo,
      taxaEntregaDia,
      tempoMedio
    };
  }, [apontamentos, dataInicio, dataFim, kpis.entradas, kpis.entregas]);

  // 4. ENTREGAS POR RESPONSÁVEL — HOJE
  const responsavelStats = useMemo(() => {
    return responsaveis.map(resp => {
      const tarefasResp = apontamentos.filter(a => a.responsavel === resp);

      const entradas = tarefasResp.filter(
        a => a.dataEntrada >= dataInicio && a.dataEntrada <= dataFim
      ).length;

      const entregas = tarefasResp.filter(
        a => a.status === 'Concluído' && 
             a.dataConclusao && 
             a.dataConclusao >= dataInicio && 
             a.dataConclusao <= dataFim
      ).length;

      const emAberto = tarefasResp.filter(a => a.status !== 'Concluído').length;

      const atrasadas = tarefasResp.filter(
        a => a.status !== 'Concluído' && a.prazo < dataReferencia
      ).length;

      return {
        responsavel: resp,
        entradas,
        entregas,
        emAberto,
        atrasadas
      };
    });
  }, [apontamentos, responsaveis, dataInicio, dataFim, dataReferencia]);

  // 5. ATENÇÃO OPERACIONAL
  const atencaoOperacional = useMemo(() => {
    const emAberto = apontamentos.filter(a => a.status !== 'Concluído');
    const criticasAbertas = emAberto.filter(a => a.prioridade === 'Crítica').length;
    const altaPrioridadeAberta = emAberto.filter(a => a.prioridade === 'Alta').length;
    const naoConformes = apontamentos.filter(a => !!a.naoConforme).length;

    return { criticasAbertas, altaPrioridadeAberta, naoConformes };
  }, [apontamentos]);

  // 6. ENTRADAS × ENTREGAS — ÚLTIMOS 7 DIAS
  const ultimos7DiasEvolucao = useMemo(() => {
    const dias: { dataFormatada: string; dataIso: string; entradas: number; entregas: number }[] = [];

    for (let i = 6; i >= 0; i--) {
      const dataIso = somarDias(dataReferencia, -i);
      const partes = dataIso.split('-');
      const dataFormatada = partes.length === 3 ? `${partes[2]}/${partes[1]}` : dataIso;

      const entradasDia = apontamentos.filter(a => a.dataEntrada === dataIso).length;
      const entregasDia = apontamentos.filter(
        a => a.status === 'Concluído' && a.dataConclusao === dataIso
      ).length;

      dias.push({
        dataFormatada,
        dataIso,
        entradas: entradasDia,
        entregas: entregasDia
      });
    }

    return dias;
  }, [apontamentos, dataReferencia]);

  // 7. PRODUÇÃO — ATIVIDADES ENTREGUES HOJE
  const producaoHoje = useMemo(() => {
    const entregasPeriodo = apontamentos.filter(
      a => a.status === 'Concluído' && 
           a.dataConclusao && 
           a.dataConclusao >= dataInicio && 
           a.dataConclusao <= dataFim
    );

    const amostrasProvadas = entregasPeriodo.filter(a => a.categoria === 'Cupping').length;
    const amostrasTorradas = entregasPeriodo.filter(a => a.categoria === 'Torra').length;
    const amostrasEnviadas = entregasPeriodo.filter(a => a.categoria === 'Envio de Amostra').length;
    const classificacoesFisicas = entregasPeriodo.filter(a => a.categoria === 'Classificação Física').length;

    return {
      amostrasProvadas,
      amostrasTorradas,
      amostrasEnviadas,
      classificacoesFisicas
    };
  }, [apontamentos, dataInicio, dataFim]);

  // 8. DETALHAMENTO DAS ENTREGAS — HOJE (7 CATEGORIAS FIXAS)
  const detalhamentoEntregas = useMemo(() => {
    return QUALILAB_CATEGORIAS_FIXAS.map(cat => {
      const recebidas = apontamentos.filter(
        a => a.categoria === cat && a.dataEntrada >= dataInicio && a.dataEntrada <= dataFim
      ).length;

      const concluidasCat = apontamentos.filter(
        a => a.categoria === cat && 
             a.status === 'Concluído' && 
             a.dataConclusao && 
             a.dataConclusao >= dataInicio && 
             a.dataConclusao <= dataFim
      );

      const entregues = concluidasCat.length;

      const emAberto = apontamentos.filter(
        a => a.categoria === cat && a.status !== 'Concluído'
      ).length;

      const percEntrega = recebidas > 0 ? (entregues / recebidas) * 100 : 0;

      const tempos = concluidasCat
        .map(a => a.tempoConclusaoDias ?? 0)
        .filter(t => !isNaN(t));

      const tempoMedio = tempos.length > 0 
        ? tempos.reduce((acc, c) => acc + c, 0) / tempos.length 
        : 0;

      return {
        atividade: cat,
        recebidas,
        entregues,
        emAberto,
        taxaEntrega: percEntrega,
        tempoMedioDias: Math.round(tempoMedio * 10) / 10
      };
    });
  }, [apontamentos, dataInicio, dataFim]);

  // Cores Temáticas para o Gráfico de Barras das Atividades
  const getCorAtividade = (cat: QualilabCategoria) => {
    switch (cat) {
      case 'Classificação Física': return '#0284c7'; // Azul
      case 'Torra': return '#ea580c'; // Laranja
      case 'Cupping': return '#16a34a'; // Verde
      case 'Atividade Geral': return '#0284c7'; // Azul claro
      case 'Envio de Amostra': return '#9333ea'; // Roxo
      case 'Liga': return '#4f46e5'; // Índigo
      case 'Emissão de Guia': return '#e11d48'; // Rosa/Vermelho
      default: return '#64748b';
    }
  };

  // 9. TABELA: PENDÊNCIAS POR GRUPO (CATEGORIA)
  const pendenciasPorGrupo = useMemo(() => {
    return QUALILAB_CATEGORIAS_FIXAS.map(cat => {
      const tarefasCat = apontamentos.filter(a => a.categoria === cat);
      const total = tarefasCat.length;
      const concluido = tarefasCat.filter(a => a.status === 'Concluído').length;
      const andamento = tarefasCat.filter(a => a.status === 'Em Andamento').length;
      const atrasado = tarefasCat.filter(a => a.status !== 'Concluído' && a.prazo < dataReferencia).length;
      const perc = total > 0 ? (concluido / total) * 100 : 0;

      return { categoria: cat, total, concluido, andamento, atrasado, perc };
    });
  }, [apontamentos, dataReferencia]);

  // 10. TABELA: PENDÊNCIAS POR TIPO DE TAREFA (SUBTIPO)
  const pendenciasPorSubtipo = useMemo(() => {
    return subtipos.map(sub => {
      const tarefasSub = apontamentos.filter(a => a.subtipo === sub);
      const total = tarefasSub.length;
      const concluido = tarefasSub.filter(a => a.status === 'Concluído').length;
      const andamento = tarefasSub.filter(a => a.status === 'Em Andamento').length;
      const atrasado = tarefasSub.filter(a => a.status !== 'Concluído' && a.prazo < dataReferencia).length;
      const perc = total > 0 ? (concluido / total) * 100 : 0;

      return { subtipo: sub, total, concluido, andamento, atrasado, perc };
    }).filter(s => s.total > 0);
  }, [apontamentos, subtipos, dataReferencia]);

  // 11. BOLETIM RESUMIDO (TEXTO DINÂMICO)
  const textoBoletim = useMemo(() => {
    const dataFmt = formatarDataBr(dataReferencia);
    return `*QUALILAB — BOLETIM OPERACIONAL (${dataFmt})*
---------------------------------------
• Entradas no Período: ${kpis.entradas} amostras
• Entregas Concluídas: ${kpis.entregas} atividades
• Taxa de Entrega: ${performance.taxaEntregaDia.toFixed(1)}%
• Backlog Total: ${kpis.backlog} pendentes
• Atrasadas: ${kpis.atrasadas} tarefas
• Vencem em 7 dias: ${kpis.vencem7Dias}

*PRODUÇÃO ENTREGUE:*
- Cuppings (Sensorial): ${producaoHoje.amostrasProvadas}
- Torras: ${producaoHoje.amostrasTorradas}
- Envios de Amostra: ${producaoHoje.amostrasEnviadas}
- Classificações Físicas: ${producaoHoje.classificacoesFisicas}

*ATENÇÃO OPERACIONAL:*
- Tarefas Críticas Abertas: ${atencaoOperacional.criticasAbertas}
- Alta Prioridade Abertas: ${atencaoOperacional.altaPrioridadeAberta}
- Não Conformes Registrados: ${atencaoOperacional.naoConformes}`;
  }, [dataReferencia, kpis, performance, producaoHoje, atencaoOperacional]);

  const handleCopiarBoletim = () => {
    navigator.clipboard.writeText(textoBoletim);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2500);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* HEADER QUALILAB — DAILY (Estilo Homologado com Azul Noturno e Tipografia Forte) */}
      <div className="bg-[#0b2545] rounded-2xl p-5 sm:p-6 text-white shadow-xl border border-blue-900/60 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2.5 mb-1.5">
              <div className="w-8 h-8 rounded-lg bg-blue-600/30 border border-blue-400/40 flex items-center justify-center text-blue-200">
                <Coffee size={18} />
              </div>
              <h2 className="text-xl sm:text-2xl font-black tracking-wider uppercase font-mono">
                QUALILAB — {periodo === 'diario' ? 'DAILY' : periodo === 'semanal' ? 'WEEKLY' : 'MONTHLY'}
              </h2>
            </div>
            <p className="text-xs text-blue-200/80">
              Visão operacional: o que entrou, o que foi entregue e o que precisa de atenção hoje.
            </p>
          </div>

          {/* Controles de Período e Data de Referência */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Seletor Diário / Semanal / Mensal */}
            <div className="bg-[#13315c] p-1 rounded-xl flex items-center gap-1 border border-blue-800/60 text-xs">
              <button
                type="button"
                onClick={() => setPeriodo('diario')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                  periodo === 'diario' ? 'bg-blue-600 text-white shadow-xs' : 'text-blue-200 hover:text-white'
                }`}
              >
                Diário
              </button>
              <button
                type="button"
                onClick={() => setPeriodo('semanal')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                  periodo === 'semanal' ? 'bg-blue-600 text-white shadow-xs' : 'text-blue-200 hover:text-white'
                }`}
              >
                Semanal
              </button>
              <button
                type="button"
                onClick={() => setPeriodo('mensal')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                  periodo === 'mensal' ? 'bg-blue-600 text-white shadow-xs' : 'text-blue-200 hover:text-white'
                }`}
              >
                Mensal
              </button>
            </div>

            {/* Input Data de Referência */}
            <div className="bg-[#13315c] px-3 py-1.5 rounded-xl border border-blue-800/60 flex items-center gap-2 text-xs">
              <span className="text-blue-300 font-semibold">Data ref:</span>
              <input
                type="date"
                value={dataReferencia}
                onChange={e => setDataReferencia(e.target.value)}
                className="bg-transparent text-white font-mono font-bold outline-none cursor-pointer text-xs"
              />
              <button
                type="button"
                onClick={() => setDataReferencia(getHojeStr())}
                title="Ir para o dia atual"
                className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-blue-500/30 hover:bg-blue-500/50 text-blue-200 transition-colors"
              >
                Hoje
              </button>
              {dataReferencia !== '2026-09-08' && (
                <button
                  type="button"
                  onClick={() => setDataReferencia('2026-09-08')}
                  title="Voltar para data modelo da planilha"
                  className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-amber-500/30 hover:bg-amber-500/50 text-amber-200 transition-colors"
                >
                  08/09
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* TOP 5 CARDS DE DESTAQUE (Idênticos ao cabeçalho da planilha) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="p-4 rounded-xl bg-blue-100/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 text-center shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-900 dark:text-blue-300 block mb-1">
            {periodo === 'diario' ? 'Entradas Hoje' : 'Entradas no Período'}
          </span>
          <span className="text-3xl sm:text-4xl font-black font-mono text-[#0b2545] dark:text-blue-100">
            {kpis.entradas}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-blue-100/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 text-center shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-900 dark:text-blue-300 block mb-1">
            {periodo === 'diario' ? 'Entregas Hoje' : 'Entregas no Período'}
          </span>
          <span className="text-3xl sm:text-4xl font-black font-mono text-[#0b2545] dark:text-blue-100">
            {kpis.entregas}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-blue-100/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 text-center shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-900 dark:text-blue-300 block mb-1">
            Backlog Atual
          </span>
          <span className="text-3xl sm:text-4xl font-black font-mono text-[#0b2545] dark:text-blue-100">
            {kpis.backlog}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-blue-100/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 text-center shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-900 dark:text-blue-300 block mb-1">
            Atrasadas
          </span>
          <span className="text-3xl sm:text-4xl font-black font-mono text-rose-700 dark:text-rose-400">
            {kpis.atrasadas}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-blue-100/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 text-center shadow-xs col-span-2 sm:col-span-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-900 dark:text-blue-300 block mb-1">
            Vencem em 7 Dias
          </span>
          <span className="text-3xl sm:text-4xl font-black font-mono text-[#0b2545] dark:text-blue-100">
            {kpis.vencem7Dias}
          </span>
        </div>
      </div>

      {/* CARTÕES DE PENDÊNCIAS (Solicitado no prompt: Amostras, Atividades, Torras, Cuppings, Totais) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Pendências Operacionais (Prazo ≤ Hoje & Não Concluído)
          </span>
          {onNavigateToApontamento && (
            <button
              onClick={onNavigateToApontamento}
              className="text-xs text-blue-600 hover:text-blue-700 font-bold flex items-center gap-1"
            >
              <span>Ver todas no Apontamento</span>
              <ArrowRight size={13} />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium">Amostras Pendentes</span>
              <span className="text-xs text-slate-400 font-mono">(Física)</span>
            </div>
            <strong className="text-2xl font-black text-slate-800 dark:text-slate-200 font-mono">
              {pendenciasCards.amostrasPendentes}
            </strong>
          </div>

          <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium">Torras Pendentes</span>
              <span className="text-xs text-slate-400 font-mono">(Torrefação)</span>
            </div>
            <strong className="text-2xl font-black text-orange-600 dark:text-orange-400 font-mono">
              {pendenciasCards.torrasPendentes}
            </strong>
          </div>

          <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium">Cuppings Pendentes</span>
              <span className="text-xs text-slate-400 font-mono">(Sensorial)</span>
            </div>
            <strong className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
              {pendenciasCards.cuppingsPendentes}
            </strong>
          </div>

          <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium">Atividades Pendentes</span>
              <span className="text-xs text-slate-400 font-mono">(Geral, Envio, Guia)</span>
            </div>
            <strong className="text-2xl font-black text-blue-600 dark:text-blue-400 font-mono">
              {pendenciasCards.atividadesPendentes}
            </strong>
          </div>

          <div className="p-3 rounded-xl bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 shadow-xs flex items-center justify-between col-span-2 sm:col-span-1">
            <div>
              <span className="text-[11px] text-rose-800 dark:text-rose-300 block font-bold">Pendências Totais</span>
              <span className="text-xs text-rose-600/80 font-mono">(Urgentes)</span>
            </div>
            <strong className="text-2xl font-black text-rose-700 dark:text-rose-300 font-mono">
              {pendenciasCards.pendenciasTotais}
            </strong>
          </div>
        </div>
      </div>

      {/* PERFORMANCE DO DIA */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
          Performance do Dia ({formatarDataBr(dataReferencia)})
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block mb-1">
              Entregas no prazo hoje
            </span>
            <strong className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
              {performance.percNoPrazo.toFixed(1).replace('.', ',')}%
            </strong>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block mb-1">
              Entregas fora do prazo hoje
            </span>
            <strong className="text-2xl font-black text-slate-800 dark:text-slate-200 font-mono">
              {performance.entregasForaPrazo}
            </strong>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block mb-1">
              Taxa de entrega do dia
            </span>
            <strong className="text-2xl font-black text-blue-600 dark:text-blue-400 font-mono">
              {performance.taxaEntregaDia.toFixed(1).replace('.', ',')}%
            </strong>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block mb-1">
              Tempo médio de conclusão
            </span>
            <strong className="text-2xl font-black text-slate-800 dark:text-slate-200 font-mono">
              {performance.tempoMedio.toFixed(1).replace('.', ',')} <span className="text-xs font-normal">dias</span>
            </strong>
          </div>
        </div>
      </div>

      {/* GRID DUPLO 1: ENTREGAS POR RESPONSÁVEL + ATENÇÃO OPERACIONAL */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ENTREGAS POR RESPONSÁVEL — HOJE (8 colunas) */}
        <div className="lg:col-span-8 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <Users size={14} className="text-blue-600" />
                <span>Entregas por Responsável — {periodo === 'diario' ? 'Hoje' : 'Período'}</span>
              </h3>
              <span className="text-[11px] font-mono text-slate-400">{responsavelStats.length} analistas</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#0b2545] text-white text-[11px] font-semibold">
                    <th className="py-2 px-3 rounded-l-lg">Responsável</th>
                    <th className="py-2 px-3 text-center">Entradas</th>
                    <th className="py-2 px-3 text-center">Entregas</th>
                    <th className="py-2 px-3 text-center">Em aberto</th>
                    <th className="py-2 px-3 text-center rounded-r-lg">Atrasadas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/60">
                  {responsavelStats.map(resp => (
                    <tr key={resp.responsavel} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-950/60 border border-blue-300 dark:border-blue-800 flex items-center justify-center text-[10px] font-bold text-blue-700 dark:text-blue-300">
                          {resp.responsavel.slice(0, 1)}
                        </div>
                        <span>{resp.responsavel}</span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-slate-700 dark:text-slate-300">
                        {resp.entradas}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {resp.entregas}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-blue-600 dark:text-blue-400">
                        {resp.emAberto}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-rose-600 dark:text-rose-400">
                        {resp.atrasadas}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* ATENÇÃO OPERACIONAL (4 colunas - Estilo pêssego/salmão do print) */}
        <div className="lg:col-span-4 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800 mb-3">
              <AlertTriangle size={15} className="text-amber-500" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Atenção Operacional
              </h3>
            </div>

            <div className="space-y-3 pt-1">
              {/* Críticas abertas */}
              <div className="p-3 rounded-xl bg-[#ffe8e1] dark:bg-rose-950/30 border border-[#ffcdbc] dark:border-rose-900/50 flex items-center justify-between">
                <span className="text-xs font-semibold text-rose-900 dark:text-rose-200">
                  Críticas abertas
                </span>
                <span className="text-xl font-black font-mono text-rose-700 dark:text-rose-400">
                  {atencaoOperacional.criticasAbertas}
                </span>
              </div>

              {/* Alta prioridade aberta */}
              <div className="p-3 rounded-xl bg-[#ffe8e1] dark:bg-orange-950/30 border border-[#ffcdbc] dark:border-orange-900/50 flex items-center justify-between">
                <span className="text-xs font-semibold text-orange-900 dark:text-orange-200">
                  Alta prioridade aberta
                </span>
                <span className="text-xl font-black font-mono text-orange-700 dark:text-orange-400">
                  {atencaoOperacional.altaPrioridadeAberta}
                </span>
              </div>

              {/* Não conformes registrados */}
              <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Não conformes registrados
                </span>
                <span className="text-xl font-black font-mono text-blue-700 dark:text-blue-400">
                  {atencaoOperacional.naoConformes}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* GRID DUPLO 2: ENTRADAS × ENTREGAS — ÚLTIMOS 7 DIAS (Tabela + Gráfico de Linhas) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Tabela dos 7 dias (4 colunas) */}
        <div className="lg:col-span-4 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="pb-3 border-b border-slate-200 dark:border-slate-800 mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Entradas × Entregas — Últimos 7 dias
              </h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#0b2545] text-white text-[11px] font-semibold">
                    <th className="py-2 px-3 rounded-l-lg">Data</th>
                    <th className="py-2 px-3 text-center">Entradas</th>
                    <th className="py-2 px-3 text-center rounded-r-lg">Entregas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/60">
                  {ultimos7DiasEvolucao.map(d => (
                    <tr key={d.dataIso} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2 px-3 font-mono text-slate-700 dark:text-slate-300">
                        {d.dataFormatada}
                      </td>
                      <td className="py-2 px-3 text-center font-mono font-bold text-blue-600 dark:text-blue-400">
                        {d.entradas}
                      </td>
                      <td className="py-2 px-3 text-center font-mono font-bold text-orange-600 dark:text-orange-400">
                        {d.entregas}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Gráfico de Linha Comparativo (8 colunas) */}
        <div className="lg:col-span-8 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <TrendingUp size={15} className="text-blue-600" />
                <span>Curva de Vazão: Entradas vs Entregas</span>
              </h3>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1 font-semibold text-blue-600">
                  <span className="w-2.5 h-0.5 bg-blue-600"></span> Entradas
                </span>
                <span className="flex items-center gap-1 font-semibold text-orange-600">
                  <span className="w-2.5 h-0.5 bg-orange-600"></span> Entregas
                </span>
              </div>
            </div>

            <div className="w-full h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={ultimos7DiasEvolucao} margin={{ top: 10, right: 20, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="dataFormatada" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'rgba(15, 23, 42, 0.95)', 
                      borderRadius: '8px', 
                      border: 'none', 
                      color: '#fff',
                      fontSize: '12px'
                    }} 
                  />
                  <Line 
                    type="monotone" 
                    dataKey="entradas" 
                    name="Entradas" 
                    stroke="#0284c7" 
                    strokeWidth={3} 
                    dot={{ r: 4 }} 
                    activeDot={{ r: 6 }} 
                  />
                  <Line 
                    type="monotone" 
                    dataKey="entregas" 
                    name="Entregas" 
                    stroke="#ea580c" 
                    strokeWidth={3} 
                    dot={{ r: 4 }} 
                    activeDot={{ r: 6 }} 
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* SEÇÃO PRODUÇÃO — ATIVIDADES ENTREGUES HOJE (Cards Azuis Corporativos do Print) */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
          Produção — Atividades Entregues {periodo === 'diario' ? 'Hoje' : 'no Período'}
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl overflow-hidden shadow-xs border border-blue-900/60 bg-[#0b2545] text-white p-4 flex flex-col justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-200">
              Amostras Provadas
            </span>
            <div className="flex items-center justify-between mt-3">
              <CupSoda size={24} className="text-emerald-400 opacity-80" />
              <span className="text-3xl sm:text-4xl font-black font-mono">
                {producaoHoje.amostrasProvadas}
              </span>
            </div>
          </div>

          <div className="rounded-xl overflow-hidden shadow-xs border border-blue-900/60 bg-[#0b2545] text-white p-4 flex flex-col justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-200">
              Amostras Torradas
            </span>
            <div className="flex items-center justify-between mt-3">
              <Flame size={24} className="text-orange-400 opacity-80" />
              <span className="text-3xl sm:text-4xl font-black font-mono">
                {producaoHoje.amostrasTorradas}
              </span>
            </div>
          </div>

          <div className="rounded-xl overflow-hidden shadow-xs border border-blue-900/60 bg-[#0b2545] text-white p-4 flex flex-col justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-200">
              Amostras Enviadas
            </span>
            <div className="flex items-center justify-between mt-3">
              <Send size={24} className="text-purple-400 opacity-80" />
              <span className="text-3xl sm:text-4xl font-black font-mono">
                {producaoHoje.amostrasEnviadas}
              </span>
            </div>
          </div>

          <div className="rounded-xl overflow-hidden shadow-xs border border-blue-900/60 bg-[#0b2545] text-white p-4 flex flex-col justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-200">
              Classificações Físicas
            </span>
            <div className="flex items-center justify-between mt-3">
              <Coffee size={24} className="text-blue-400 opacity-80" />
              <span className="text-3xl sm:text-4xl font-black font-mono">
                {producaoHoje.classificacoesFisicas}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* GRID DUPLO 3: DETALHAMENTO DAS ENTREGAS — HOJE + GRÁFICO DE BARRAS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Tabela de Detalhamento das 7 Atividades (7 colunas) */}
        <div className="lg:col-span-7 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="pb-3 border-b border-slate-200 dark:border-slate-800 mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Detalhamento das Entregas — {periodo === 'diario' ? 'Hoje' : 'Período'}
              </h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#0b2545] text-white text-[11px] font-semibold">
                    <th className="py-2 px-3 rounded-l-lg">Atividade</th>
                    <th className="py-2 px-2.5 text-center">Recebidas</th>
                    <th className="py-2 px-2.5 text-center">Entregues</th>
                    <th className="py-2 px-2.5 text-center">Em aberto</th>
                    <th className="py-2 px-2.5 text-center">% Entrega</th>
                    <th className="py-2 px-2.5 text-center rounded-r-lg">Tempo médio (dias)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/60">
                  {detalhamentoEntregas.map(d => (
                    <tr key={d.atividade} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                        <span 
                          className="w-2 h-2 rounded-full" 
                          style={{ backgroundColor: getCorAtividade(d.atividade) }}
                        />
                        <span>{d.atividade}</span>
                      </td>
                      <td className="py-2 px-2.5 text-center font-mono text-slate-700 dark:text-slate-300">
                        {d.recebidas}
                      </td>
                      <td className="py-2 px-2.5 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {d.entregues}
                      </td>
                      <td className="py-2 px-2.5 text-center font-mono text-blue-600 dark:text-blue-400">
                        {d.emAberto}
                      </td>
                      <td className="py-2 px-2.5 text-center font-mono font-semibold">
                        {d.taxaEntrega.toFixed(1).replace('.', ',')}%
                      </td>
                      <td className="py-2 px-2.5 text-center font-mono text-slate-600 dark:text-slate-400">
                        {d.tempoMedioDias}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Critério Oficial de Rodapé */}
            <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
              <strong>Critério:</strong> 'Entregues' = atividade com Data Concluída no período e Status = Concluído. 'Recebidas' = Data de Entrada no período.
            </div>
          </div>
        </div>

        {/* Gráfico de Barras: Entregas por Atividade (5 colunas) */}
        <div className="lg:col-span-5 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="pb-3 border-b border-slate-200 dark:border-slate-800 mb-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Entregas por Atividade — {periodo === 'diario' ? 'Hoje' : 'Período'}
              </h3>
            </div>

            <div className="w-full h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={detalhamentoEntregas} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis 
                    dataKey="atividade" 
                    tick={{ fontSize: 9 }} 
                    angle={-25} 
                    textAnchor="end" 
                    interval={0}
                  />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'rgba(15, 23, 42, 0.95)', 
                      borderRadius: '8px', 
                      border: 'none', 
                      color: '#fff',
                      fontSize: '12px'
                    }} 
                  />
                  <Bar dataKey="entregues" name="Entregas" radius={[4, 4, 0, 0]}>
                    {detalhamentoEntregas.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={getCorAtividade(entry.atividade)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* SEÇÃO ADICIONAL DO PROMPT: PENDÊNCIAS POR GRUPO E POR TIPO DE TAREFA */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tabela Pendências por Grupo */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Pendências por Grupo (Categoria)
            </h3>
            <span className="text-[10px] text-slate-400">Total acumulado</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[10px] font-bold uppercase">
                  <th className="py-2 px-2.5">Categoria</th>
                  <th className="py-2 px-2 text-center">Total</th>
                  <th className="py-2 px-2 text-center">Concluído</th>
                  <th className="py-2 px-2 text-center">Andamento</th>
                  <th className="py-2 px-2 text-center">Atrasado</th>
                  <th className="py-2 px-2 text-right">% Concl.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/60">
                {pendenciasPorGrupo.map(g => (
                  <tr key={g.categoria} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2 px-2.5 font-medium text-slate-800 dark:text-slate-200">
                      {g.categoria}
                    </td>
                    <td className="py-2 px-2 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                      {g.total}
                    </td>
                    <td className="py-2 px-2 text-center font-mono font-bold text-emerald-600">
                      {g.concluido}
                    </td>
                    <td className="py-2 px-2 text-center font-mono text-blue-600">
                      {g.andamento}
                    </td>
                    <td className="py-2 px-2 text-center font-mono font-bold text-rose-600">
                      {g.atrasado}
                    </td>
                    <td className="py-2 px-2 text-right font-mono font-semibold">
                      {g.perc.toFixed(0)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Tabela Pendências por Tipo de Tarefa (Subtipo) */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Pendências por Tipo de Tarefa (Subtipo)
            </h3>
            <span className="text-[10px] text-slate-400">{pendenciasPorSubtipo.length} subtipos ativos</span>
          </div>

          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[10px] font-bold uppercase sticky top-0">
                  <th className="py-2 px-2.5">Subtipo</th>
                  <th className="py-2 px-2 text-center">Total</th>
                  <th className="py-2 px-2 text-center">Concluído</th>
                  <th className="py-2 px-2 text-center">Andamento</th>
                  <th className="py-2 px-2 text-center">Atrasado</th>
                  <th className="py-2 px-2 text-right">% Concl.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/60">
                {pendenciasPorSubtipo.map(s => (
                  <tr key={s.subtipo} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2 px-2.5 font-medium text-slate-800 dark:text-slate-200">
                      {s.subtipo}
                    </td>
                    <td className="py-2 px-2 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                      {s.total}
                    </td>
                    <td className="py-2 px-2 text-center font-mono font-bold text-emerald-600">
                      {s.concluido}
                    </td>
                    <td className="py-2 px-2 text-center font-mono text-blue-600">
                      {s.andamento}
                    </td>
                    <td className="py-2 px-2 text-center font-mono font-bold text-rose-600">
                      {s.atrasado}
                    </td>
                    <td className="py-2 px-2 text-right font-mono font-semibold">
                      {s.perc.toFixed(0)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* BOLETIM RESUMIDO (TEXTO DINÂMICO PARA CÓPIA RÁPIDA) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-slate-200 shadow-md">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
          <div className="flex items-center gap-2">
            <FileText size={16} className="text-blue-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Boletim Resumido do Laboratório (Texto Dinâmico)
            </h3>
          </div>
          <button
            type="button"
            onClick={handleCopiarBoletim}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5"
          >
            {copiado ? (
              <>
                <Check size={14} />
                <span>Copiado!</span>
              </>
            ) : (
              <>
                <Copy size={14} />
                <span>Copiar Boletim</span>
              </>
            )}
          </button>
        </div>

        <pre className="text-xs font-mono bg-slate-950/80 p-4 rounded-xl border border-slate-800/80 text-emerald-400 whitespace-pre-wrap leading-relaxed overflow-x-auto">
          {textoBoletim}
        </pre>
      </div>
    </div>
  );
};

// src/components/nc_ac2/tabs/NcAc2VisaoGeralTab.tsx
// Aba Visão Geral (Dashboard Real e Operacional da NCAC 2 Integrada)

import React, { useState, useMemo } from 'react';
import { 
  NcAc2Record, 
  NcAc2Department, 
  NcAc2Severity, 
  NcAc2Origin 
} from '../../../types/ncAc2Types';
import { 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  FileText, 
  ListTodo, 
  ShieldAlert, 
  TrendingUp, 
  Plus, 
  X, 
  ArrowRight, 
  Calendar, 
  User, 
  Building2, 
  ShieldCheck, 
  Flame, 
  Filter,
  GitFork,
  Target,
  Layers,
  Zap,
  Workflow,
  Cpu,
  Box,
  Ruler,
  Leaf,
  Users,
  Wrench,
  Lock
} from 'lucide-react';
import { getOrigemBadge } from './NcAc2AnalisesTab';
import { calculatePareto, ParetoDimension } from '../../../services/paretoService';
import { 
  getLocalDateStr, 
  addNcAc2Log, 
  NcAc2FiltroTipoDado,
  isNcAc2TestRecord,
  getEficaciaEAprovacaoStatus,
  isCausaRaizConfirmada,
  isNcAc2RecordOverdue,
  getOverdue5W2HActions,
  normalizeDateToYmd
} from '../../../services/ncAc2Data';

interface NcAc2VisaoGeralTabProps {
  records: NcAc2Record[];
  onOpenNewModal: () => void;
  onFilterNavigate: (filterKey: string, filterValue: string, tipoDado?: NcAc2FiltroTipoDado) => void;
  onSelectRecord: (recordId: string, targetTab?: string) => void;
  onSaveRecord?: (record: NcAc2Record) => void;
  filtroTipoDado?: NcAc2FiltroTipoDado;
  onSetFiltroTipoDado?: (tipo: NcAc2FiltroTipoDado) => void;
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
}

export const NcAc2VisaoGeralTab: React.FC<NcAc2VisaoGeralTabProps> = ({
  records,
  onOpenNewModal,
  onFilterNavigate,
  onSelectRecord,
  onSaveRecord,
  filtroTipoDado: propsFiltroTipoDado,
  onSetFiltroTipoDado,
  currentUser
}) => {
  
  const [mostrarTodosFluxo, setMostrarTodosFluxo] = useState(false);
  const registrosFluxoExibidos = useMemo(() => {
    return mostrarTodosFluxo ? records : records.slice(0, 6);
  }, [records, mostrarTodosFluxo]);

  // ---------------------------------------------------------------------------
  // CÁLCULO UNIFICADO DOS KPIS DO SGQ (QUALIDADE E DESEMPENHO)
  // ---------------------------------------------------------------------------
  const totalRecords = records.length;

  const abertas = useMemo(() => {
    return records.filter(r => (r.status === 'ABERTA' || r.workflowStage === 'aberto') && r.status !== 'CANCELADA').length;
  }, [records]);

  const emAnalise = useMemo(() => {
    return records.filter(r => (r.status === 'EM ANÁLISE' || r.status === 'EM INVESTIGAÇÃO' || r.workflowStage === 'analise_causa' || r.workflowStage === 'investigacao') && r.status !== 'CANCELADA').length;
  }, [records]);

  // Contagem de ações 5W2H em andamento e atrasadas
  const { planosEmAndamento, acoesAtrasadas, totalAcoes } = useMemo(() => {
    let emAndamentoCount = 0;
    let atrasadasCount = 0;
    let total = 0;
    const hojeStr = getLocalDateStr();

    records.forEach(r => {
      if (isNcAc2RecordOverdue(r, hojeStr)) {
        atrasadasCount++;
      }
      if (!r.planos5W2H) return;
      r.planos5W2H.forEach(p => {
        total++;
        if (p.status === 'Em Andamento') emAndamentoCount++;
      });
    });

    return { planosEmAndamento: emAndamentoCount, acoesAtrasadas: atrasadasCount, totalAcoes: total };
  }, [records]);

  const aguardandoEficacia = useMemo(() => {
    return records.filter(r => {
      if (r.status === 'ENCERRADA' || r.status === 'CANCELADA' || r.workflowStage === 'encerrada') return false;
      const totalPlanos = r.planos5W2H?.length || 0;
      const concluidosPlanos = r.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
      // Regra: só aguarda eficácia se o status for explicitamente esse ou se houver ações e 100% delas estiverem concluídas
      const estaMarcadaAguardando = r.status === 'AGUARDANDO EFICÁCIA' || r.workflowStage === 'validacao_eficacia';
      const acoesConcluidasComSucesso = totalPlanos > 0 && concluidosPlanos === totalPlanos;
      return estaMarcadaAguardando || acoesConcluidasComSucesso;
    }).length;
  }, [records]);

  const encerradas = useMemo(() => {
    return records.filter(r => r.status === 'ENCERRADA' || r.workflowStage === 'encerrada' || r.statusGeral === 'Concluído').length;
  }, [records]);

  // Contagem estrita de NCs ativas (Item 3: não inclui NC encerrada)
  const ncAtivas = useMemo(() => {
    return records.filter(r => 
      r.status !== 'ENCERRADA' && 
      r.status !== 'CANCELADA' && 
      r.workflowStage !== 'encerrada' && 
      r.statusGeral !== 'Concluído'
    ).length;
  }, [records]);

  // Contagens distintas por tipo (Item 5 dos Requisitos Oficiais)
  const totalNC = useMemo(() => records.filter(r => r.tipo !== 'OM').length, [records]);
  const totalOM = useMemo(() => records.filter(r => r.tipo === 'OM').length, [records]);

  const abertasNC = useMemo(() => records.filter(r => r.tipo !== 'OM' && (r.status === 'ABERTA' || r.workflowStage === 'aberto') && r.status !== 'CANCELADA').length, [records]);
  const abertasOM = useMemo(() => records.filter(r => r.tipo === 'OM' && (r.status === 'ABERTA' || r.workflowStage === 'aberto') && r.status !== 'CANCELADA').length, [records]);

  const emAnaliseNC = useMemo(() => records.filter(r => r.tipo !== 'OM' && (r.status === 'EM ANÁLISE' || r.status === 'EM INVESTIGAÇÃO' || r.workflowStage === 'analise_causa' || r.workflowStage === 'investigacao') && r.status !== 'CANCELADA').length, [records]);
  const emAnaliseOM = useMemo(() => records.filter(r => r.tipo === 'OM' && (r.status === 'EM ANÁLISE' || r.status === 'EM INVESTIGAÇÃO' || r.workflowStage === 'analise_causa' || r.workflowStage === 'investigacao') && r.status !== 'CANCELADA').length, [records]);

  const aguardandoEficaciaNC = useMemo(() => records.filter(r => {
    if (r.tipo === 'OM') return false;
    if (r.status === 'ENCERRADA' || r.status === 'CANCELADA' || r.workflowStage === 'encerrada') return false;
    const totalPlanos = r.planos5W2H?.length || 0;
    const concluidosPlanos = r.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
    return r.status === 'AGUARDANDO EFICÁCIA' || r.workflowStage === 'validacao_eficacia' || (totalPlanos > 0 && concluidosPlanos === totalPlanos);
  }).length, [records]);

  const aguardandoEficaciaOM = useMemo(() => records.filter(r => {
    if (r.tipo !== 'OM') return false;
    if (r.status === 'ENCERRADA' || r.status === 'CANCELADA' || r.workflowStage === 'encerrada') return false;
    const totalPlanos = r.planos5W2H?.length || 0;
    const concluidosPlanos = r.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
    return r.status === 'AGUARDANDO EFICÁCIA' || r.workflowStage === 'validacao_eficacia' || (totalPlanos > 0 && concluidosPlanos === totalPlanos);
  }).length, [records]);

  const encerradasNC = useMemo(() => records.filter(r => r.tipo !== 'OM' && (r.status === 'ENCERRADA' || r.workflowStage === 'encerrada' || r.statusGeral === 'Concluído')).length, [records]);
  const encerradasOM = useMemo(() => records.filter(r => r.tipo === 'OM' && (r.status === 'ENCERRADA' || r.workflowStage === 'encerrada' || r.statusGeral === 'Concluído')).length, [records]);

  // Taxa de Encerramento (%) - Retorna null quando não há registros operacionais
  const taxaEncerramento = useMemo(() => {
    if (totalRecords === 0) return null;
    return Math.round((encerradas / totalRecords) * 100);
  }, [totalRecords, encerradas]);

  // Tempo Médio de Tratamento (em dias) - Retorna null quando não há ocorrências encerradas com dados
  const tempoMedioDias = useMemo(() => {
    const encerradasComData = records.filter(r => 
      (r.status === 'ENCERRADA' || r.workflowStage === 'encerrada') && 
      r.dataAbertura && 
      (r.atualizadoEm || r.eficacia?.dataValidacao)
    );

    if (encerradasComData.length === 0) return null;

    let somaDias = 0;
    encerradasComData.forEach(r => {
      const dataInicio = new Date(`${r.dataAbertura}T00:00:00`).getTime();
      const dataFimStr = r.eficacia?.dataValidacao || r.atualizadoEm?.split('T')[0] || r.dataAbertura;
      const dataFim = new Date(`${dataFimStr}T00:00:00`).getTime();
      const diff = Math.max(1, Math.round((dataFim - dataInicio) / (1000 * 60 * 60 * 24)));
      somaDias += diff;
    });

    return Math.round(somaDias / encerradasComData.length);
  }, [records]);

  // ---------------------------------------------------------------------------
  // RESUMO EXECUTIVO (CARDS COMPACTOS CLICÁVEIS)
  // ---------------------------------------------------------------------------
  const ncCriticasList = useMemo(() => {
    return records.filter(r => r.gravidade === 'Crítica' && r.status !== 'ENCERRADA' && r.status !== 'CANCELADA');
  }, [records]);

  const acoesAtrasadasList = useMemo(() => {
    const hojeStr = getLocalDateStr();
    const list: { record: NcAc2Record; planoWhat: string; deadline: string; who: string }[] = [];
    records.forEach(r => {
      const overdueActions = getOverdue5W2HActions(r, hojeStr);
      if (overdueActions.length > 0) {
        overdueActions.forEach(p => {
          list.push({
            record: r,
            planoWhat: p.what,
            deadline: normalizeDateToYmd(p.whenDeadline) || p.whenDeadline,
            who: p.who
          });
        });
      } else if (isNcAc2RecordOverdue(r, hojeStr)) {
        const deadline =
          normalizeDateToYmd(r.prazoEtapaAtual) ||
          normalizeDateToYmd(r.prazoInicial) ||
          normalizeDateToYmd(r.proximaEntrega) ||
          normalizeDateToYmd(r.sla_deadline) ||
          hojeStr;
        list.push({
          record: r,
          planoWhat: r.titulo || r.descricaoDesvio || 'Prazo da etapa/SLA vencido',
          deadline,
          who: r.responsavelEtapaAtual || r.responsavelTratamento || r.responsavelInicial || r.emitente || 'Não atribuído'
        });
      }
    });
    return list;
  }, [records]);

  const prazosProximosList = useMemo(() => {
    const hoje = new Date();
    const hojeTime = hoje.getTime();
    const list: { record: NcAc2Record; planoWhat: string; deadline: string; who: string; diasRestantes: number }[] = [];
    
    records.forEach(r => {
      r.planos5W2H?.forEach(p => {
        if (p.status !== 'Concluído' && p.whenDeadline) {
          const deadlineTime = new Date(`${p.whenDeadline}T00:00:00`).getTime();
          const diffDias = Math.round((deadlineTime - hojeTime) / (1000 * 60 * 60 * 24));
          if (diffDias >= 0 && diffDias <= 5) {
            list.push({ record: r, planoWhat: p.what, deadline: p.whenDeadline, who: p.who, diasRestantes: diffDias });
          }
        }
      });
    });
    return list;
  }, [records]);

  const aguardandoEficaciaList = useMemo(() => {
    return records.filter(r => {
      if (r.status === 'ENCERRADA' || r.status === 'CANCELADA' || r.workflowStage === 'encerrada') return false;
      const totalPlanos = r.planos5W2H?.length || 0;
      const concluidosPlanos = r.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
      const estaMarcadaAguardando = r.status === 'AGUARDANDO EFICÁCIA' || r.workflowStage === 'validacao_eficacia';
      const acoesConcluidasComSucesso = totalPlanos > 0 && concluidosPlanos === totalPlanos;
      return estaMarcadaAguardando || acoesConcluidasComSucesso;
    });
  }, [records]);

  // Distribuição por Setor com contagem de ocorrências e discriminação de NCs e OMs
  const setorDist = useMemo(() => {
    const counts: Record<string, { total: number; ncs: number; oms: number }> = {};
    records.forEach(r => {
      const dep = r.setorDestino || r.departamento || r.setorEmitente || 'Não especificado';
      if (!counts[dep]) {
        counts[dep] = { total: 0, ncs: 0, oms: 0 };
      }
      counts[dep].total += 1;
      if (r.tipo === 'OM') {
        counts[dep].oms += 1;
      } else {
        counts[dep].ncs += 1;
      }
    });
    return Object.entries(counts).sort((a, b) => b[1].total - a[1].total);
  }, [records]);

  // Distribuição das 10 Origens Oficiais (SGQ / ISO 9001) com discriminação de NCs e OMs
  const origemDist = useMemo(() => {
    const counts: Record<string, { total: number; ncs: number; oms: number }> = {};
    records.forEach(r => {
      const orig = r.origem || 'Interno';
      if (!counts[orig]) {
        counts[orig] = { total: 0, ncs: 0, oms: 0 };
      }
      counts[orig].total += 1;
      if (r.tipo === 'OM') {
        counts[orig].oms += 1;
      } else {
        counts[orig].ncs += 1;
      }
    });
    return Object.entries(counts).sort((a, b) => b[1].total - a[1].total);
  }, [records]);

  // Estado do Modal de Detalhamento 6M (Exibe as NCs e causas que justificam o indicador)
  const [selected6mDrilldown, setSelected6mDrilldown] = useState<string | null>(null);

  // ---------------------------------------------------------------------------
  // PARETO INTELIGENTE E AUTOMÁTICO (Item 3 dos Requisitos)
  // Análise 80/20 com dados 100% reais (Tipo, Causa Raiz, Setor, Equipamento, Origem)
  // ---------------------------------------------------------------------------
  const [paretoDimensao, setParetoDimensao] = useState<ParetoDimension>('causa_raiz');

  const paretoCalculo = useMemo(() => {
    return calculatePareto(records, paretoDimensao);
  }, [records, paretoDimensao]);

  // Distribuição Ishikawa 6M (Contabiliza APENAS causas adicionadas e confirmadas pelo usuário)
  // Regra Inegociável: Abertura, título, contenção, gravidade, setor, máquina envolvida ou origem NÃO contam como causa.
  const ishikawa6mDist = useMemo(() => {
    const counts: Record<string, { count: number; justificativas: Array<{ numRegistro: string; titulo: string; causas: string[]; id: string }> }> = {
      'Método': { count: 0, justificativas: [] },
      'Máquina': { count: 0, justificativas: [] },
      'Material': { count: 0, justificativas: [] },
      'Mão de Obra': { count: 0, justificativas: [] },
      'Medição': { count: 0, justificativas: [] },
      'Meio Ambiente': { count: 0, justificativas: [] }
    };

    records.forEach(r => {
      const ish = r.ishikawa;
      const cincoP = r.cincoPorques || ish?.cincoPorques;
      
      const mapeamento: Array<{ cat: string; lista?: string[] }> = [
        { cat: 'Método', lista: ish?.metodo },
        { cat: 'Máquina', lista: ish?.maquina },
        { cat: 'Material', lista: ish?.material },
        { cat: 'Mão de Obra', lista: ish?.maoDeObra },
        { cat: 'Medição', lista: ish?.medicao },
        { cat: 'Meio Ambiente', lista: ish?.meioAmbiente }
      ];

      mapeamento.forEach(({ cat, lista }) => {
        const causasConfirmadas = (lista || []).filter(c => Boolean(c && c.trim()));
        
        // Verifica também se foi homologada a causa raiz nesta categoria
        const causaConfirmada = isCausaRaizConfirmada(r);
        const ehCausaRaiz = causaConfirmada && (
          (cincoP?.categoriaInvestigada === cat && cincoP?.causaRaizFinal?.trim()) ||
          (ish?.categoriaPrincipal === cat && ish?.causaRaizConclusiva?.trim())
        );

        if (causasConfirmadas.length > 0 || ehCausaRaiz) {
          const todasCausas = [...causasConfirmadas];
          if (ehCausaRaiz) {
            const causaRaizTxt = cincoP?.causaRaizFinal?.trim() || ish?.causaRaizConclusiva?.trim();
            if (causaRaizTxt && !todasCausas.includes(causaRaizTxt)) {
              todasCausas.unshift(`Causa Raiz: ${causaRaizTxt}`);
            }
          }

          counts[cat].count += 1;
          counts[cat].justificativas.push({
            id: r.id,
            numRegistro: r.numRegistro,
            titulo: r.titulo || r.descricaoDesvio,
            causas: todasCausas
          });
        }
      });
    });

    return Object.entries(counts).sort((a, b) => b[1].count - a[1].count);
  }, [records]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Cabeçalho Oficial dos Indicadores SGQ */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3.5 sm:p-4 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div>
          <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
            <TrendingUp size={20} className="text-emerald-500" />
            <span>Indicadores de Qualidade e Desempenho (SGQ)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Métricas consolidadas de não conformidades, planos de ação e eficácia do sistema.
          </p>
        </div>

        {/* Indicadores Separados por Tipo (Item 5) */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onFilterNavigate('tipo', 'NC')}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/20 transition flex items-center gap-1.5 cursor-pointer shadow-xs"
            title="Filtrar Não Conformidades na Lista Mestre"
          >
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            <span>Não Conformidades: <strong>{totalNC}</strong></span>
          </button>
          <button
            type="button"
            onClick={() => onFilterNavigate('tipo', 'OM')}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/20 transition flex items-center gap-1.5 cursor-pointer shadow-xs"
            title="Filtrar Oportunidades de Melhoria na Lista Mestre"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span>Oportunidades de Melhoria: <strong>{totalOM}</strong></span>
          </button>
        </div>
      </div>

      {/* Grid de 8 KPIs Reais Clicáveis */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {/* KPI 1: Abertas */}
        <button
          type="button"
          onClick={() => onFilterNavigate('status', 'ABERTA')}
          className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-amber-500 dark:hover:border-amber-400 hover:shadow-md transition text-left cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Abertas</span>
            <FileText size={15} className="group-hover:text-amber-500 transition-colors" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-white">
            {abertas}
          </div>
          <div className="text-[9px] text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1 mt-0.5">
            <span>{abertasNC} NC</span>
            <span>•</span>
            <span>{abertasOM} OM</span>
          </div>
          <span className="text-[9px] text-amber-600 dark:text-amber-400 font-semibold block mt-1">
            Filtrar na Lista →
          </span>
        </button>

        {/* KPI 2: Em Análise */}
        <button
          type="button"
          onClick={() => onFilterNavigate('status', 'EM ANÁLISE')}
          className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-400 hover:shadow-md transition text-left cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Em Análise</span>
            <Clock size={15} className="group-hover:text-blue-500 transition-colors" />
          </div>
          <div className="text-2xl font-black font-mono text-blue-600 dark:text-blue-400">
            {emAnalise}
          </div>
          <div className="text-[9px] text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1 mt-0.5">
            <span>{emAnaliseNC} NC</span>
            <span>•</span>
            <span>{emAnaliseOM} OM</span>
          </div>
          <span className="text-[9px] text-blue-600 dark:text-blue-400 font-semibold block mt-1">
            Filtrar na Lista →
          </span>
        </button>

        {/* KPI 3: Planos em Andamento */}
        <button
          type="button"
          onClick={() => onFilterNavigate('planoStatus', 'Em Andamento')}
          className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-400 hover:shadow-md transition text-left cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Planos Ativos</span>
            <ListTodo size={15} className="group-hover:text-indigo-500 transition-colors" />
          </div>
          <div className="text-2xl font-black font-mono text-indigo-600 dark:text-indigo-400">
            {planosEmAndamento}
          </div>
          <span className="text-[9px] text-indigo-600 dark:text-indigo-400 font-semibold block mt-1">
            Filtrar na Lista →
          </span>
        </button>

        {/* KPI 4: Ações Atrasadas */}
        <button
          type="button"
          onClick={() => onFilterNavigate('planoAtrasado', 'true')}
          className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-rose-500 dark:hover:border-rose-400 hover:shadow-md transition text-left cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Atrasadas</span>
            <AlertTriangle size={15} className="text-rose-500" />
          </div>
          <div className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400">
            {acoesAtrasadas}
          </div>
          <span className="text-[9px] text-rose-600 dark:text-rose-400 font-semibold block mt-1">
            {acoesAtrasadas > 0 ? 'Atenção imediata' : 'Sem atrasos'}
          </span>
        </button>

        {/* KPI 5: Aguardando Eficácia */}
        <button
          type="button"
          onClick={() => onFilterNavigate('status', 'AGUARDANDO EFICÁCIA')}
          className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-amber-500 dark:hover:border-amber-400 hover:shadow-md transition text-left cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Aguard. Eficácia</span>
            <ShieldCheck size={15} className="group-hover:text-amber-500 transition-colors" />
          </div>
          <div className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400">
            {aguardandoEficacia}
          </div>
          <div className="text-[9px] text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1 mt-0.5">
            <span>{aguardandoEficaciaNC} NC</span>
            <span>•</span>
            <span>{aguardandoEficaciaOM} OM</span>
          </div>
          <span className="text-[9px] text-amber-600 dark:text-amber-400 font-semibold block mt-1">
            Avaliar parecer →
          </span>
        </button>

        {/* KPI 6: NCs Encerradas */}
        <button
          type="button"
          onClick={() => onFilterNavigate('status', 'ENCERRADA')}
          className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-400 hover:shadow-md transition text-left cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Encerradas</span>
            <CheckCircle2 size={15} className="text-emerald-500" />
          </div>
          <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
            {encerradas}
          </div>
          <div className="text-[9px] text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1 mt-0.5">
            <span>{encerradasNC} NC</span>
            <span>•</span>
            <span>{encerradasOM} OM</span>
          </div>
          <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold block mt-1">
            Total concluído
          </span>
        </button>

        {/* KPI 7: Taxa de Encerramento */}
        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-left">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Taxa Encerram.</span>
            <TrendingUp size={15} className="text-teal-500" />
          </div>
          <div className="text-2xl font-black font-mono text-teal-600 dark:text-teal-400">
            {taxaEncerramento !== null ? `${taxaEncerramento}%` : '—'}
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden mt-1.5">
            <div 
              className="bg-teal-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${taxaEncerramento ?? 0}%` }}
            />
          </div>
        </div>

        {/* KPI 8: Tempo Médio de Tratamento */}
        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-left">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Tempo Médio</span>
            <Clock size={15} className="text-cyan-500" />
          </div>
          <div className="text-2xl font-black font-mono text-cyan-600 dark:text-cyan-400">
            {tempoMedioDias !== null ? `${tempoMedioDias}d` : '—'}
          </div>
          <span className="text-[9px] text-slate-400 block mt-1">
            {tempoMedioDias !== null ? 'Dias até eficácia' : 'Sem registros encerrados'}
          </span>
        </div>
      </div>

      {/* Resumo Executivo em 4 Colunas Compactas Clicáveis */}
      <div className="space-y-2">
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
          <span>Resumo Executivo de Atenção Prioritária</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* 1. NCs Críticas */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 dark:border-rose-900/60 p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-black uppercase text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                <Flame size={14} />
                <span>NCs Críticas ({ncCriticasList.length})</span>
              </span>
              <button
                type="button"
                onClick={() => onFilterNavigate('gravidade', 'Crítica')}
                className="text-[10px] text-rose-500 hover:underline font-bold cursor-pointer"
              >
                Ver Todas →
              </button>
            </div>
            {ncCriticasList.length > 0 ? (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {ncCriticasList.slice(0, 4).map(nc => (
                  <div
                    key={nc.id}
                    onClick={() => onSelectRecord(nc.id, 'lista_mestre')}
                    className="p-2.5 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-900/40 hover:bg-rose-100/60 transition cursor-pointer text-xs"
                  >
                    <div className="flex items-center justify-between font-mono font-bold text-slate-900 dark:text-white">
                      <span>{nc.numRegistro}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-600 font-extrabold">
                        Crítica
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 text-[11px] line-clamp-2 mt-1">
                      {nc.descricaoDesvio}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                      <span>Setor: {nc.departamento}</span>
                      <span>{nc.dataAbertura}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic text-center py-6">
                Nenhuma Não Conformidade crítica pendente.
              </p>
            )}
          </div>

          {/* 2. Ações Atrasadas */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-amber-200 dark:border-amber-900/60 p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-black uppercase text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <AlertTriangle size={14} />
                <span>Ações Atrasadas ({acoesAtrasadasList.length})</span>
              </span>
              <button
                type="button"
                onClick={() => onFilterNavigate('planoAtrasado', 'true')}
                className="text-[10px] text-amber-600 hover:underline font-bold cursor-pointer"
              >
                Ver Todas →
              </button>
            </div>
            {acoesAtrasadasList.length > 0 ? (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {acoesAtrasadasList.slice(0, 4).map((item, idx) => (
                  <div
                    key={idx}
                    onClick={() => onSelectRecord(item.record.id, 'plano_5w2h')}
                    className="p-2.5 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 hover:bg-amber-100/60 transition cursor-pointer text-xs"
                  >
                    <div className="flex items-center justify-between font-mono font-bold text-slate-900 dark:text-white">
                      <span>{item.record.numRegistro}</span>
                      <span className="text-[10px] text-rose-500 font-bold">
                        Venceu: {item.deadline.split('-').reverse().join('/')}
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 text-[11px] line-clamp-2 mt-1">
                      {item.planoWhat}
                    </p>
                    <div className="text-[10px] text-slate-400 mt-1">
                      Responsável: {item.who}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic text-center py-6">
                Nenhuma NC ou ação em atraso no momento.
              </p>
            )}
          </div>

          {/* 3. Prazos Próximos (<= 5 dias) */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-blue-200 dark:border-blue-900/60 p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-black uppercase text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                <Clock size={14} />
                <span>Prazos Próximos ({prazosProximosList.length})</span>
              </span>
              <button
                type="button"
                onClick={() => onFilterNavigate('planoProximo', 'true')}
                className="text-[10px] text-blue-600 hover:underline font-bold cursor-pointer"
              >
                Ver Todas →
              </button>
            </div>
            {prazosProximosList.length > 0 ? (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {prazosProximosList.slice(0, 4).map((item, idx) => (
                  <div
                    key={idx}
                    onClick={() => onSelectRecord(item.record.id, 'plano_5w2h')}
                    className="p-2.5 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/40 hover:bg-blue-100/60 transition cursor-pointer text-xs"
                  >
                    <div className="flex items-center justify-between font-mono font-bold text-slate-900 dark:text-white">
                      <span>{item.record.numRegistro}</span>
                      <span className="text-[10px] text-blue-600 font-bold">
                        {item.diasRestantes === 0 ? 'Vence Hoje' : `Em ${item.diasRestantes}d`}
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 text-[11px] line-clamp-2 mt-1">
                      {item.planoWhat}
                    </p>
                    <div className="text-[10px] text-slate-400 mt-1">
                      Responsável: {item.who}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic text-center py-6">
                Nenhum prazo prestes a vencer nos próximos 5 dias.
              </p>
            )}
          </div>

          {/* 4. Aguardando Validação de Eficácia */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-teal-200 dark:border-teal-900/60 p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-black uppercase text-teal-600 dark:text-teal-400 flex items-center gap-1.5">
                <ShieldCheck size={14} />
                <span>Aguardando Eficácia ({aguardandoEficaciaList.length})</span>
              </span>
              <button
                type="button"
                onClick={() => onFilterNavigate('status', 'AGUARDANDO EFICÁCIA')}
                className="text-[10px] text-teal-600 hover:underline font-bold cursor-pointer"
              >
                Ver Todas →
              </button>
            </div>
            {aguardandoEficaciaList.length > 0 ? (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {aguardandoEficaciaList.slice(0, 4).map(nc => {
                  const efSt = getEficaciaEAprovacaoStatus(nc);
                  return (
                    <div
                      key={nc.id}
                      onClick={() => onSelectRecord(nc.id, 'plano_5w2h')}
                      className="p-2.5 rounded-xl bg-teal-50/50 dark:bg-teal-950/20 border border-teal-200/60 dark:border-teal-900/40 hover:bg-teal-100/60 transition cursor-pointer text-xs"
                    >
                      <div className="flex items-center justify-between font-mono font-bold text-slate-900 dark:text-white">
                        <span>{nc.numRegistro}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
                          efSt.isPendenteAprovacaoLideranca
                            ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border border-amber-300/40'
                            : 'bg-teal-500/20 text-teal-600'
                        }`}>
                          {efSt.isPendenteAprovacaoLideranca ? 'Aprovação Pendente' : 'Validar'}
                        </span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300 text-[11px] line-clamp-2 mt-1">
                        {nc.descricaoDesvio}
                      </p>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-medium">
                        {(() => {
                          const total = nc.planos5W2H?.length || 0;
                          const concluidos = nc.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
                          if (efSt.isPendenteAprovacaoLideranca) {
                            return `${total} ação(ões) concluída(s) • Eficaz (Aguardando Aprovação Formal da Liderança)`;
                          }
                          if (total === 0) return 'Aguardando elaboração do plano de ação';
                          if (concluidos === total) return `${total} ação(ões) concluída(s) • ${efSt.labelEficacia}`;
                          return `${concluidos}/${total} ações concluídas • Em execução`;
                        })()}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic text-center py-6">
                Nenhuma ocorrência aguardando parecer de eficácia.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Bloco de Acompanhamento do Fluxo Integrado por Ocorrência (Amarrador Visual) */}
      <div className="p-4 sm:p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-emerald-600 text-white shadow-xs">
              <Workflow className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                <span>Fluxo Contínuo das Ocorrências Cadastradas</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 font-extrabold">
                  {records.filter(r => r.status !== 'ENCERRADA' && r.status !== 'CANCELADA').length} Ativa{records.filter(r => r.status !== 'ENCERRADA' && r.status !== 'CANCELADA').length === 1 ? '' : 's'}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                  {records.length > 6 && !mostrarTodosFluxo 
                    ? `Exibindo 6 de ${records.length}` 
                    : `${records.length} Ocorrência(s) Cadastrada(s)`}
                </span>
                
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Acesse diretamente qualquer etapa do ciclo de vida das ocorrências
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onFilterNavigate('status', 'TODOS', 'TODOS')}
            className="text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline font-bold cursor-pointer"
          >
            Ver Todas na Lista Mestre →
          </button>
        </div>

        {records.length === 0 ? (
          <div className="p-8 text-center text-slate-500 dark:text-slate-400 text-xs bg-slate-50/80 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 space-y-2">
            <p className="font-bold text-slate-700 dark:text-slate-200 text-sm">
              Nenhuma ocorrência registrada no momento.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Clique no botão <strong className="text-emerald-600 dark:text-emerald-400">+</strong> flutuante ou acesse a aba de Registros para iniciar uma ocorrência.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[380px] overflow-y-auto overscroll-contain pr-1.5 scrollbar-thin">
            {registrosFluxoExibidos.map(rec => {
              const temCausa = isCausaRaizConfirmada(rec);
              const totalPlanos = rec.planos5W2H?.length || 0;
              const concluidosPlanos = rec.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
              const hojeStr = new Date().toISOString().split('T')[0];
              const atrasadosPlanos = rec.planos5W2H?.filter(p => p.status !== 'Concluído' && p.whenDeadline && p.whenDeadline < hojeStr).length || 0;
              const pendentesPlanos = totalPlanos - concluidosPlanos;
              const isEncerrada = rec.status === 'ENCERRADA' || rec.workflowStage === 'encerrada';

              // Categorias 6M confirmadas
              const categorias6MConfirmadas: string[] = [];
              if (rec.ishikawa) {
                if (rec.ishikawa.metodo && rec.ishikawa.metodo.length > 0) categorias6MConfirmadas.push('Método');
                if (rec.ishikawa.maquina && rec.ishikawa.maquina.length > 0) categorias6MConfirmadas.push('Máquina');
                if (rec.ishikawa.maoDeObra && rec.ishikawa.maoDeObra.length > 0) categorias6MConfirmadas.push('Mão de Obra');
                if (rec.ishikawa.material && rec.ishikawa.material.length > 0) categorias6MConfirmadas.push('Material');
                if (rec.ishikawa.medicao && rec.ishikawa.medicao.length > 0) categorias6MConfirmadas.push('Medição');
                if (rec.ishikawa.meioAmbiente && rec.ishikawa.meioAmbiente.length > 0) categorias6MConfirmadas.push('Meio Ambiente');
              }
              if (rec.cincoPorques?.categoriaInvestigada && !categorias6MConfirmadas.includes(rec.cincoPorques.categoriaInvestigada)) {
                categorias6MConfirmadas.push(rec.cincoPorques.categoriaInvestigada);
              }

              // Próxima etapa válida do fluxo (respeitando regra de pendências e terminologia coerente - Item 3)
              let proximaEtapaValida = '';
              let proximaEtapaCor = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
              if (isEncerrada) {
                proximaEtapaValida = rec.tipo === 'OM' ? 'Melhoria Concluída e Arquivada' : 'NC Concluída e Arquivada';
                proximaEtapaCor = 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300';
              } else if (!temCausa && (!rec.ishikawa || categorias6MConfirmadas.length === 0)) {
                proximaEtapaValida = rec.tipo === 'OM' ? 'Próxima etapa: Análise da Oportunidade' : 'Próxima etapa: Investigação 6M (Ishikawa)';
                proximaEtapaCor = 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300';
              } else if (!temCausa) {
                proximaEtapaValida = rec.tipo === 'OM' ? 'Próxima etapa: Definição da Proposta' : 'Próxima etapa: Conclusão da Causa Raiz';
                proximaEtapaCor = 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300';
              } else if (totalPlanos === 0) {
                proximaEtapaValida = rec.tipo === 'OM' ? 'Próxima etapa: Criar plano de melhoria 5W2H' : 'Próxima etapa: Criar plano 5W2H';
                proximaEtapaCor = 'bg-purple-100 text-purple-900 dark:bg-purple-950 dark:text-purple-200 font-extrabold';
              } else if (pendentesPlanos > 0) {
                proximaEtapaValida = atrasadosPlanos > 0 
                  ? `Próxima etapa: Conclusão das Ações (${atrasadosPlanos} atrasada(s))`
                  : `Próxima etapa: Conclusão das Ações (${pendentesPlanos} pendente(s))`;
                proximaEtapaCor = atrasadosPlanos > 0 
                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 font-extrabold'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300';
              } else {
                proximaEtapaValida = rec.tipo === 'OM' ? 'Próxima etapa: Validar Resultado e Aprovação' : 'Próxima etapa: Validar Eficácia e Aprovação';
                proximaEtapaCor = 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 font-bold';
              }

              return (
                <div
                  key={rec.id}
                  className="p-3.5 sm:p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 hover:border-emerald-500/50 transition flex flex-col space-y-3 text-xs"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`font-mono font-bold px-2 py-0.5 rounded border ${
                          rec.tipo === 'OM'
                            ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                            : 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20'
                        }`}>
                          {rec.numRegistro}
                        </span>
                        
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          rec.gravidade === 'Crítica' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' :
                          rec.gravidade === 'Alta' ? 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300' :
                          rec.gravidade === 'Média' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' :
                          'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        }`}>
                          {rec.gravidade}
                        </span>
                        <span className="text-slate-400">•</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {rec.departamento}
                        </span>
                        {rec.equipamentoTag && (
                          <span className="text-[10px] font-mono text-sky-700 dark:text-sky-300 bg-sky-100 dark:bg-sky-950/60 px-1.5 py-0.2 rounded">
                            ⚙️ {rec.equipamentoTag}
                          </span>
                        )}
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${proximaEtapaCor}`}>
                          {proximaEtapaValida}
                        </span>
                      </div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {rec.titulo || rec.descricaoDesvio}
                      </div>

                      {/* Resumo das Categorias 6M Confirmadas */}
                      <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                          Categorias 6M:
                        </span>
                        {categorias6MConfirmadas.length > 0 ? (
                          categorias6MConfirmadas.map((cat, i) => (
                            <span key={i} className="text-[10px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold">
                              {cat}
                            </span>
                          ))
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">
                            Nenhuma categoria confirmada ainda
                          </span>
                        )}
                      </div>

                      {/* Indicadores de Ações: Totais, Concluídas, Pendentes e Atrasadas */}
                      <div className="flex items-center gap-3 text-[11px] text-slate-600 dark:text-slate-400 pt-1">
                        <span>Ações 5W2H: <strong>{totalPlanos}</strong> total</span>
                        <span>•</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓ {concluidosPlanos} concluída(s)</span>
                        <span>•</span>
                        <span className={pendentesPlanos > 0 ? 'text-amber-600 dark:text-amber-400 font-bold' : ''}>
                          ⏳ {pendentesPlanos} pendente(s)
                        </span>
                        {atrasadosPlanos > 0 && (
                          <>
                            <span>•</span>
                            <span className="text-rose-600 dark:text-rose-400 font-extrabold bg-rose-50 dark:bg-rose-950/60 px-1.5 py-0.5 rounded">
                              ⚠ {atrasadosPlanos} atrasada(s)
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* 4 Botões Diretos de Fluxo */}
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-end lg:self-center">
                      <button
                        type="button"
                        onClick={() => onSelectRecord(rec.id, 'lista_mestre')}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[11px] flex items-center gap-1 transition cursor-pointer"
                        title="Ver Ficha de Abertura na Lista Mestre"
                      >
                        <Layers className="w-3 h-3 text-slate-400" />
                        <span>1. Abertura</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onSelectRecord(rec.id, 'analises')}
                        className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] flex items-center gap-1 transition cursor-pointer border ${
                          temCausa 
                            ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300' 
                            : 'border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100'
                        }`}
                        title="Abrir Análise 6M Ishikawa e FMEA desta ocorrência"
                      >
                        <GitFork className="w-3 h-3" />
                        <span>2. Analisar 6M</span>
                        {temCausa && <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => onSelectRecord(rec.id, 'plano_5w2h')}
                        className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] flex items-center gap-1 transition cursor-pointer border ${
                          totalPlanos > 0 
                            ? 'border-indigo-300 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300' 
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100'
                        }`}
                        title="Gerenciar Plano de Ação 5W2H desta ocorrência"
                      >
                        <Target className="w-3 h-3" />
                        <span>3. Ações ({concluidosPlanos}/{totalPlanos})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (!temCausa) {
                            onSelectRecord(rec.id, 'ishikawa');
                            return;
                          }
                          onSelectRecord(rec.id, 'plano_5w2h');
                          setTimeout(() => {
                            const el = document.getElementById('secao-encerramento');
                            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }, 150);
                        }}
                        className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] flex items-center gap-1 transition cursor-pointer border ${
                          isEncerrada 
                            ? 'border-emerald-500 bg-emerald-600 text-white' 
                            : !temCausa
                            ? 'border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 hover:bg-amber-100 cursor-pointer'
                            : pendentesPlanos > 0
                            ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100'
                            : 'border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 hover:bg-teal-100'
                        }`}
                        title={
                          isEncerrada
                            ? "Ocorrência encerrada e arquivada"
                            : !temCausa
                            ? "Bloqueado: causa raiz não homologada. Clique para concluir investigação no Ishikawa 6M"
                            : pendentesPlanos > 0 
                            ? "Bloqueado: ações pendentes. Aguardando conclusão de todos os planos para liberar eficácia" 
                            : "Avaliar Eficácia e Encerrar ocorrência"
                        }
                      >
                        {isEncerrada ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (!temCausa || pendentesPlanos > 0) ? (
                          <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                        ) : (
                          <CheckCircle2 className="w-3 h-3" />
                        )}
                        <span>
                          {isEncerrada 
                            ? '4. Encerrada' 
                            : !temCausa 
                            ? '4. Aguardando Causa Raiz' 
                            : pendentesPlanos > 0 
                            ? '4. Aguardando Ações' 
                            : '4. Eficácia'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {records.length > 6 && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Exibindo <strong>{registrosFluxoExibidos.length}</strong> de <strong>{records.length}</strong> ocorrência(s) no fluxo contínuo.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMostrarTodosFluxo(prev => !prev)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
                  >
                    {mostrarTodosFluxo ? 'Mostrar apenas recentes (6)' : `Exibir todas (${records.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => onFilterNavigate('status', 'TODOS')}
                    className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold transition cursor-pointer"
                  >
                    Ir para Lista Mestre →
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Distribuição por Setor / Departamento */}
      <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3">
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
          Distribuição de Ocorrências por Setor
        </h3>
        {setorDist.length === 0 ? (
          <div className="p-6 text-center text-slate-400 italic text-xs bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
            Nenhuma ocorrência registrada para distribuição setorial.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {setorDist.map(([dep, data]) => (
              <button
                key={dep}
                type="button"
                onClick={() => onFilterNavigate('departamento', dep)}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 hover:border-emerald-500 text-left transition cursor-pointer"
              >
                <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 truncate">
                  {dep}
                </div>
                <div className="text-base font-black font-mono text-slate-900 dark:text-white mt-1">
                  {data.total} <span className="text-[10px] font-normal text-slate-400">{data.total === 1 ? 'ocorrência' : 'ocorrências'}</span>
                </div>
                {(data.ncs > 0 || data.oms > 0) && (
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold mt-1">
                    {data.ncs > 0 && <span className="text-amber-500 dark:text-amber-400">{data.ncs} NC{data.ncs > 1 ? 's' : ''}</span>}
                    {data.ncs > 0 && data.oms > 0 && <span className="text-slate-400 dark:text-slate-500">•</span>}
                    {data.oms > 0 && <span className="text-emerald-500 dark:text-emerald-400">{data.oms} OM{data.oms > 1 ? 's' : ''}</span>}
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Distribuição por Origens SGQ (10 Origens) e Matriz Ishikawa 6M */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Bloco 1: Distribuição das 10 Origens SGQ (ISO 9001) */}
        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <Building2 size={15} className="text-purple-500" />
              <span>Distribuição por Origem (ISO 9001)</span>
            </h3>
            <span className="text-[10px] text-slate-400 font-medium">Clique para filtrar</span>
          </div>

          {origemDist.length === 0 ? (
            <p className="text-xs text-slate-400 italic text-center py-6">
              Nenhuma origem registrada.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {origemDist.map(([orig, data]) => {
                const badge = getOrigemBadge(orig);
                const perc = totalRecords > 0 ? Math.round((data.total / totalRecords) * 100) : 0;
                return (
                  <button
                    key={orig}
                    type="button"
                    onClick={() => onFilterNavigate('origem', orig)}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 hover:border-purple-500 text-left transition cursor-pointer group"
                    title={badge.desc}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border truncate ${badge.bgColor} ${badge.textColor} ${badge.borderColor}`}>
                        {badge.label}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 font-bold">{perc}%</span>
                    </div>
                    <div className="text-base font-black font-mono text-slate-900 dark:text-white mt-1.5">
                      {data.total} <span className="text-[10px] font-normal text-slate-400">{data.total === 1 ? 'ocorrência' : 'ocorrências'}</span>
                    </div>
                    {(data.ncs > 0 || data.oms > 0) && (
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold mt-1">
                        {data.ncs > 0 && <span className="text-amber-500 dark:text-amber-400">{data.ncs} NC{data.ncs > 1 ? 's' : ''}</span>}
                        {data.ncs > 0 && data.oms > 0 && <span className="text-slate-400 dark:text-slate-500">•</span>}
                        {data.oms > 0 && <span className="text-emerald-500 dark:text-emerald-400">{data.oms} OM{data.oms > 1 ? 's' : ''}</span>}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Bloco 2: Análise de Pareto */}
        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2 gap-3">
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <TrendingUp size={15} className="text-emerald-500" />
                <span>Análise de Pareto</span>
              </h3>
              <p className="text-[10px] text-slate-400">
                Distribuição das ocorrências por causa raiz, tipo, setor, equipamento ou origem.
              </p>
            </div>

            {/* Alternador de Dimensão do Pareto */}
            <div className="flex items-center space-x-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-[10px] font-bold overflow-x-auto shrink-0">
              {[
                { key: 'causa_raiz', label: 'Causa Raiz' },
                { key: 'tipo', label: 'Tipo' },
                { key: 'setor', label: 'Setor' },
                { key: 'equipamento', label: 'Equipamento' },
                { key: 'origem', label: 'Origem' }
              ].map(dim => (
                <button
                  key={dim.key}
                  type="button"
                  onClick={() => setParetoDimensao(dim.key as any)}
                  className={`px-2.5 py-1 rounded whitespace-nowrap shrink-0 transition ${
                    paretoDimensao === dim.key 
                      ? 'bg-emerald-600 text-white shadow-xs' 
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {dim.label}
                </button>
              ))}
            </div>
          </div>

          {!paretoCalculo.hasSufficientData ? (
            <div className="p-8 text-center text-slate-400 italic text-xs bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
              {paretoCalculo.emptyStateMessage || 'Não há ocorrências suficientes para análise neste período.'}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="text-[10px] text-slate-500 flex items-center justify-between">
                <span>Total analisado: <strong>{paretoCalculo.totalRecords}</strong> ocorrências</span>
                <span className="text-emerald-600 font-bold">{paretoCalculo.vitalSummaryText}</span>
              </div>
              <div className="space-y-1.5 max-h-56 overflow-y-auto overscroll-contain pr-1">
                {paretoCalculo.groups.map(p => {
                  const handleParetoClick = () => {
                    if (paretoDimensao === 'causa_raiz') {
                      onFilterNavigate('causa_raiz', p.label);
                    } else if (paretoDimensao === 'tipo') {
                      onFilterNavigate('tipo', p.label === 'Oportunidade de Melhoria' || p.label === 'OM' ? 'OM' : 'NC');
                    } else if (paretoDimensao === 'setor') {
                      onFilterNavigate('departamento', p.label);
                    } else if (paretoDimensao === 'origem') {
                      onFilterNavigate('origem', p.label);
                    } else if (paretoDimensao === 'equipamento') {
                      onFilterNavigate('causa_raiz', p.label);
                    }
                  };
                  return (
                    <button 
                      key={p.id}
                      type="button"
                      onClick={handleParetoClick}
                      className={`w-full text-left p-2 rounded-xl border text-xs flex items-center justify-between transition cursor-pointer hover:border-emerald-500 group ${
                        p.isVital 
                          ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800' 
                          : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700'
                      }`}
                      title={`Filtrar ocorrências por ${p.label}`}
                    >
                      <div className="space-y-0.5 max-w-[70%]">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900 dark:text-white truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors" title={p.label}>
                            {p.label}
                          </span>
                          {p.isVital && (
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-emerald-600 text-white shrink-0">
                              Vital
                            </span>
                          )}
                        </div>
                        <div className="w-48 bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                          <div 
                            className={`h-full rounded-full ${p.isVital ? 'bg-emerald-500' : 'bg-slate-400'}`}
                            style={{ width: `${p.percentage}%` }}
                          />
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-mono font-bold text-slate-900 dark:text-white">
                          {p.count} <span className="text-[10px] font-normal text-slate-400">({p.percentage}%)</span>
                        </div>
                        <div className="text-[10px] font-mono text-slate-400">
                          Acum: {p.cumulativePercentage}%
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal de Detalhamento das Causas 6M Justificadoras */}
      {selected6mDrilldown && (() => {
        const item6m = ishikawa6mDist.find(([cat]) => cat === selected6mDrilldown);
        const justificativas = item6m ? item6m[1].justificativas : [];

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
            <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
              <div className="px-5 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white flex items-center justify-between shrink-0">
                <div className="flex items-center space-x-2">
                  <GitFork className="w-5 h-5" />
                  <div>
                    <h4 className="font-bold text-sm sm:text-base">
                      Causas Justificadoras: {selected6mDrilldown}
                    </h4>
                    <p className="text-[11px] text-indigo-100">
                      {justificativas.length} ocorrência{justificativas.length === 1 ? '' : 's'} com causa confirmada nesta categoria (Contagem 100% real)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected6mDrilldown(null)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-3 flex-1 text-xs">
                {justificativas.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 italic">
                    Nenhuma causa confirmada cadastrada para esta categoria do 6M.
                  </div>
                ) : (
                  justificativas.map(j => (
                    <div 
                      key={j.id}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-slate-900 dark:text-white bg-slate-200 dark:bg-slate-700 px-2 py-0.5 rounded">
                          {j.numRegistro}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelected6mDrilldown(null);
                            onSelectRecord(j.id, 'analises');
                          }}
                          className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                        >
                          Abrir Ishikawa ➔
                        </button>
                      </div>
                      <p className="font-semibold text-slate-800 dark:text-slate-200">
                        {j.titulo}
                      </p>
                      <div className="pt-1 border-t border-slate-200 dark:border-slate-700/60">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                          Causas que justificam esta incidência:
                        </span>
                        <ul className="list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300">
                          {j.causas.map((c, idx) => (
                            <li key={idx} className="leading-snug">{c}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex items-center justify-between text-xs shrink-0">
                <span className="text-slate-500 italic">
                  Apenas causas adicionadas ou homologadas pelo analista são contabilizadas.
                </span>
                <button
                  type="button"
                  onClick={() => setSelected6mDrilldown(null)}
                  className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold hover:bg-slate-300 transition cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Fim da Visão Geral */}
    </div>
  );
};

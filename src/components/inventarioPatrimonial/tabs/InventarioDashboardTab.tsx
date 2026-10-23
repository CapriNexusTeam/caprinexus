import React from 'react';
import {
  Building2,
  Zap,
  CheckCircle2,
  AlertTriangle,
  Archive,
  ArrowRight,
  TrendingUp,
  Cpu,
  Layers,
  Gauge,
  Truck,
  Coffee,
  Download,
  Wrench,
  FlaskConical,
  Boxes,
  Activity,
  Clock,
  ShieldCheck,
  DollarSign
} from 'lucide-react';
import { AssetRecord, MacroArea, SetorPatrimonial } from '../types';
import { MACRO_AREAS_INFO, DEFAULT_SETORES_PATRIMONIAIS, getSectorIcon } from '../mockData';
import { calculateStats, getMacroAreaLabel } from '../utils';
import { useFirestoreCollection } from '../../../hooks/useFirestoreCollection';
import { OrdemServico } from '../../ordensServico/types';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, Legend } from 'recharts';

interface InventarioDashboardTabProps {
  assets: AssetRecord[];
  setores?: SetorPatrimonial[];
  onSelectMacroArea?: (macro: MacroArea) => void;
  onSelectRoom?: (roomName: string) => void;
  onNavigateToTab?: (tab: string) => void;
}

const MACRO_ICONS: Record<string, React.ReactNode> = {
  ACESSO_LOGISTICA: <Truck size={20} />,
  ADMINISTRATIVO: <Building2 size={20} />,
  QUALIDADE_LAB: <FlaskConical size={20} />,
  ARMAZEM_EXPEDICAO: <Boxes size={20} />,
  REBENEFICIO: <Coffee size={20} />,
  RECEBIMENTO: <Download size={20} />,
  MANUTENCAO_OFICINA: <Wrench size={20} />,
  SALA_COMPRESSORES: <Gauge size={20} />
};

export const InventarioDashboardTab: React.FC<InventarioDashboardTabProps> = ({
  assets,
  setores,
  onSelectMacroArea,
  onNavigateToTab
}) => {
  const stats = calculateStats(assets);

  // Consulta O.S em tempo real para cálculo de Confiabilidade (MTBF / MTTR / Disponibilidade)
  const { data: ordensServico } = useFirestoreCollection<OrdemServico>('ordens_servico');

  // Helper homologado: identifica se uma O.S está cancelada
  const isOsCancelada = (os: OrdemServico | { status?: string }) => {
    const st = (os.status || '').toUpperCase().trim();
    return st === 'CANCELADA' || st === 'CANCELADO';
  };

  // Helper homologado: identifica se uma O.S foi concluída
  const isOsConcluida = (os: OrdemServico | { status?: string }) => {
    const st = (os.status || '').toUpperCase().trim();
    return st === 'CONCLUIDA' || st === 'CONCLUIDO' || st === 'FINALIZADA' || st === 'ENCERRADA';
  };

  // Métricas de Confiabilidade (Padrão SMRP / ISO 55000)
  const reliabilityMetrics = React.useMemo(() => {
    const list = ordensServico || [];

    // Mapeamento de ativos para verificação de coerência de relacionamentos
    const assetMapById = new Map<string, AssetRecord>();
    const assetMapByTag = new Map<string, AssetRecord>();
    assets.forEach(a => {
      if (a.id) assetMapById.set(a.id, a);
      if (a.tag) assetMapByTag.set(a.tag.toUpperCase().trim(), a);
    });

    // 1. Filtrar falhas corretivas e emergenciais (canceladas expurgadas)
    const corretivas = list.filter(os => {
      if (isOsCancelada(os)) return false;
      const tipo = (os.tipoManutencao || '').toUpperCase();
      return tipo.includes('CORRET') || tipo.includes('EMERG');
    });

    const numFalhasIdentificadas = corretivas.length;

    // 2. Coerência entre ativos patrimoniais e falhas
    let falhasVinculadasCount = 0;
    let falhasSemAtivoCount = 0;
    corretivas.forEach(os => {
      const idMatch = os.ativoId ? assetMapById.get(os.ativoId) : undefined;
      const tag = (os.ativoTag || os.equipamentoTag || '').toUpperCase().trim();
      const tagMatch = tag ? assetMapByTag.get(tag) : undefined;
      if (idMatch || tagMatch) {
        falhasVinculadasCount++;
      } else {
        falhasSemAtivoCount++;
      }
    });

    // 3. Separar reparos concluídos de ordens abertas
    const corretivasConcluidas = corretivas.filter(os => isOsConcluida(os));
    const corretivasAbertas = corretivas.filter(os => !isOsConcluida(os));
    const abertasCount = corretivasAbertas.length;

    // 4. Reparos concluídos elegíveis para o MTTR:
    // - Duração explicitamente informada: é elegível.
    // - Duração zero explicitamente registrada (tempoParadaHoras === 0): é elegível (reparo sem parada de linha).
    // - Duração ausente (null, undefined ou NaN): NÃO é tratada como zero horas; é excluída do denominador do MTTR.
    const reparosElegiveisComDuracao = corretivasConcluidas.filter(os => 
      typeof os.tempoParadaHoras === 'number' && !isNaN(os.tempoParadaHoras)
    );
    const reparosDuracaoAusenteCount = corretivasConcluidas.length - reparosElegiveisComDuracao.length;

    const totalDowntimeHoras = reparosElegiveisComDuracao.reduce((acc, os) => acc + (os.tempoParadaHoras || 0), 0);
    const numReparosConcluidos = reparosElegiveisComDuracao.length;

    // MTTR: Denominador estritamente composto por reparos concluídos elegíveis
    const rawMttr = numReparosConcluidos > 0 ? (totalDowntimeHoras / numReparosConcluidos) : 0;
    const mttr = rawMttr > 0 && rawMttr < 0.1
      ? Number(rawMttr.toFixed(2))
      : Number(rawMttr.toFixed(1));

    // 5. População de ativos e base nominal de horas operacionais
    const ativosOperacionais = assets.filter(a => a.status === 'ATIVO');
    const populacaoAtivosAtivos = ativosOperacionais.length;
    // Base nominal estimada: 720 h/mês por ativo operacional cadastrado
    const totalHorasOperacaoNominal = Math.max(720 * (populacaoAtivosAtivos || 1), 720);

    // MTBF Nominal: (Horas Nominais da População - Downtime Total) / Falhas Identificadas
    const mtbf = numFalhasIdentificadas > 0
      ? Math.round((totalHorasOperacaoNominal - totalDowntimeHoras) / numFalhasIdentificadas)
      : (assets.length > 0 ? 720 : 0);

    // Disponibilidade Estimada sobre Base Nominal (não telemétrica)
    const disponibilidadeEstimada = assets.length === 0
      ? 0
      : (numFalhasIdentificadas === 0 ? 100.0 : Number(((mtbf / (mtbf + (rawMttr || 0.1))) * 100).toFixed(1)));

    return {
      mtbf,
      mttr,
      rawMttr,
      disponibilidadeEstimada,
      falhasTotal: numFalhasIdentificadas,
      reparosConcluidosCount: numReparosConcluidos,
      abertasCount,
      reparosDuracaoAusenteCount,
      falhasVinculadasCount,
      falhasSemAtivoCount,
      populacaoAtivosAtivos,
      totalHorasOperacaoNominal,
      totalDowntimeHoras: Math.round(totalDowntimeHoras * 100) / 100
    };
  }, [ordensServico, assets]);

  // Top 5 Ativos com Maior Custo Acumulado de Manutenção (Ofensores de TCO)
  const topCostAssets = React.useMemo(() => {
    return [...assets]
      .filter(a => (a.custoTotalManutencaoAcumulado || 0) > 0)
      .sort((a, b) => (b.custoTotalManutencaoAcumulado || 0) - (a.custoTotalManutencaoAcumulado || 0))
      .slice(0, 5);
  }, [assets]);

  // Setores cadastrados dinamicamente (somente os que o usuário cadastrou)
  const effectiveSetores = React.useMemo(() => {
    return setores || [];
  }, [setores]);

  const macroAreaStats = effectiveSetores.map(setor => {
    const areaAssets = assets.filter(
      a => a.macroArea === setor.id || a.macroArea === setor.codigo || a.setor === setor.nome
    );
    const active = areaAssets.filter(a => a.status === 'ATIVO').length;
    const motors = areaAssets.filter(a => a.category === 'MOTOR_MAQUINA' || a.category === 'MOTOR_ELEVADOR').length;
    const roomsCount = (setor.ambientes || []).length || 1;

    return {
      setor,
      macro: setor.id as MacroArea,
      title: setor.nome,
      codigo: setor.codigo || 'SET',
      unidade: setor.unidade || 'Matriz Capricornio',
      totalAssets: areaAssets.length,
      active,
      motors,
      roomsCount,
      cor: setor.cor || 'amber',
      style: MACRO_AREAS_INFO[setor.id] || {
        label: setor.nome,
        code: setor.codigo || 'SET',
        bg: 'bg-amber-50 dark:bg-amber-900/20',
        text: 'text-amber-700 dark:text-amber-400'
      }
    };
  });

  // Chart Data: By Macro Area
  const barChartData = macroAreaStats.map(item => ({
    name: item.codigo || item.title.split(' ')[0],
    fullName: item.title,
    Total: item.totalAssets,
    Ativos: item.active,
    Motores: item.motors
  }));

  // Chart Data: By Category
  const categoryCountMap: Record<string, number> = {};
  assets.forEach(a => {
    const cat = a.category;
    categoryCountMap[cat] = (categoryCountMap[cat] || 0) + 1;
  });

  const pieCategoryData = [
    { name: 'Máquinas Principais', value: categoryCountMap['MAQUINA'] || 0, color: '#3b82f6' },
    { name: 'Motores e Acionamentos', value: (categoryCountMap['MOTOR_MAQUINA'] || 0) + (categoryCountMap['MOTOR_ELEVADOR'] || 0), color: '#f59e0b' },
    { name: 'Elevadores de Grãos', value: categoryCountMap['ELEVADOR'] || 0, color: '#10b981' },
    { name: 'Caixas e Esteiras', value: categoryCountMap['CAIXA_ESTEIRA'] || 0, color: '#8b5cf6' },
    { name: 'Compressores / Utilidades', value: categoryCountMap['COMPRESSOR_UTILIDADES'] || 0, color: '#06b6d4' },
    { name: 'Laboratório e Qualidade', value: categoryCountMap['EQUIPAMENTO_LAB'] || 0, color: '#ec4899' },
    { name: 'Predial e Administrativo', value: (categoryCountMap['INFRAESTRUTURA_PREDIAL'] || 0) + (categoryCountMap['TI_ESCRITORIO'] || 0) + (categoryCountMap['FERRAMENTA_OFICINA'] || 0), color: '#64748b' }
  ].filter(d => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Top Banner with Document Control Metadata */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-2xl p-6 shadow-md border border-slate-700/50">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-sm sm:text-base text-slate-200 font-medium max-w-3xl">
              Visão consolidada de todos os equipamentos, máquinas, motores, elevadores e utilidades da planta.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onNavigateToTab && onNavigateToTab('central')}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold rounded-xl text-sm transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Cpu size={16} />
              Central de Ativos
            </button>
            <button
              onClick={() => onNavigateToTab && onNavigateToTab('etiquetas')}
              className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-medium rounded-xl text-sm transition-all border border-white/10 flex items-center gap-1.5 cursor-pointer"
            >
              <Layers size={16} />
              Etiquetas e QR Code
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium mb-1">
            <span>Total Cadastrado</span>
            <Building2 size={16} className="text-blue-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {stats.total}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Bens e Ativos físicos
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 text-xs font-medium mb-1">
            <span>Ativos em Operação</span>
            <CheckCircle2 size={16} className="text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {stats.active}
          </div>
          <div className="text-xs text-emerald-600/80 dark:text-emerald-400/80 mt-1">
            {stats.total > 0 ? Math.round((stats.active / stats.total) * 100) : 0}% em linha ativa
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-amber-600 dark:text-amber-400 text-xs font-medium mb-1">
            <span>Motores e Acionam.</span>
            <Zap size={16} className="text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
            {stats.motors}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Vinculados a máquinas
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-indigo-600 dark:text-indigo-400 text-xs font-medium mb-1">
            <span>Potência Instalada</span>
            <TrendingUp size={16} className="text-indigo-500" />
          </div>
          <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
            {stats.totalCV} <span className="text-sm font-semibold">CV</span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Carga motriz estimada
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-rose-600 dark:text-rose-400 text-xs font-medium mb-1">
            <span>Em Manutenção</span>
            <AlertTriangle size={16} className="text-rose-500" />
          </div>
          <div className="text-2xl font-bold text-rose-600 dark:text-rose-400">
            {stats.maintenance}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Intervenção técnica
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-400 text-xs font-medium mb-1">
            <span>Baixa / Desativados</span>
            <Archive size={16} className="text-slate-500" />
          </div>
          <div className="text-2xl font-bold text-slate-700 dark:text-slate-300">
            {stats.deactivated}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Descarte e baixa técnica
          </div>
        </div>
      </div>

      {/* CONFIABILIDADE INDUSTRIAL: MTBF, MTTR, DISPONIBILIDADE (PADRÃO SMRP / ISO 55000) */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-5 sm:p-6 border border-indigo-900/40 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <Activity size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black tracking-tight text-white">
                  Indicadores de Confiabilidade e Manutenibilidade (SMRP / ISO 55000)
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  Estimativa Nominal (SMRP)
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Estimativa nominal calculada a partir de Ordens de Serviço Corretivas e Emergenciais (canceladas excluídas), separando reparos concluídos de ordens abertas, sobre base de 720 h/mês por ativo operacional cadastrado ({reliabilityMetrics.populacaoAtivosAtivos} ativos em operação). Não representa telemetria de horímetro em tempo real.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {/* MTBF */}
          <div className="p-4 rounded-xl bg-white/5 border border-white/10 backdrop-blur-xs">
            <div className="flex items-center justify-between text-xs text-slate-300 font-medium mb-1">
              <span>MTBF Médio Planta</span>
              <Clock size={15} className="text-amber-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-white font-mono">
              {reliabilityMetrics.mtbf}<span className="text-sm font-normal text-slate-400 ml-1">h</span>
            </div>
            <div className="text-[11px] text-amber-400 mt-1">
              Tempo Médio Entre Falhas (Base: 720 h/mês/ativo)
            </div>
          </div>

          {/* MTTR */}
          <div className="p-4 rounded-xl bg-white/5 border border-white/10 backdrop-blur-xs">
            <div className="flex items-center justify-between text-xs text-slate-300 font-medium mb-1">
              <span>MTTR Médio Planta</span>
              <Wrench size={15} className="text-sky-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-white font-mono">
              {reliabilityMetrics.rawMttr > 0 && reliabilityMetrics.rawMttr < 0.1
                ? reliabilityMetrics.rawMttr.toFixed(2).replace('.', ',')
                : reliabilityMetrics.mttr.toString().replace('.', ',')}
              <span className="text-sm font-normal text-slate-400 ml-1">h</span>
            </div>
            <div className="text-[11px] text-sky-400 mt-1">
              {reliabilityMetrics.reparosConcluidosCount} reparos concluídos elegíveis ({reliabilityMetrics.abertasCount} em aberto)
            </div>
          </div>

          {/* DISPONIBILIDADE % */}
          <div className="p-4 rounded-xl bg-white/5 border border-white/10 backdrop-blur-xs">
            <div className="flex items-center justify-between text-xs text-slate-300 font-medium mb-1">
              <span>Disponibilidade Estimada</span>
              <ShieldCheck size={15} className="text-emerald-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-emerald-400 font-mono">
              {reliabilityMetrics.disponibilidadeEstimada}<span className="text-sm font-normal text-emerald-300 ml-1">%</span>
            </div>
            <div className="text-[11px] text-slate-300 mt-1">
              Base nominal estimada (Meta: &gt; 95%)
            </div>
          </div>

          {/* DOWNTIME TOTAL */}
          <div className="p-4 rounded-xl bg-white/5 border border-white/10 backdrop-blur-xs">
            <div className="flex items-center justify-between text-xs text-slate-300 font-medium mb-1">
              <span>Downtime Total Acumulado</span>
              <AlertTriangle size={15} className="text-rose-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-rose-400 font-mono">
              {reliabilityMetrics.totalDowntimeHoras.toString().replace('.', ',')}<span className="text-sm font-normal text-slate-400 ml-1">h</span>
            </div>
            <div className="text-[11px] text-slate-300 mt-1">
              {reliabilityMetrics.falhasTotal} falhas ({reliabilityMetrics.reparosConcluidosCount} concluídas, {reliabilityMetrics.abertasCount} abertas{reliabilityMetrics.falhasSemAtivoCount > 0 ? `, ${reliabilityMetrics.falhasSemAtivoCount} sem vínculo` : ''})
            </div>
          </div>
        </div>
      </div>

      {/* Calibration Alerts & TCO Cost Summary Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Card 1: Alertas de Calibração & Metrologia */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                <Gauge size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Controle de Calibração e Vencimentos Metrológicos
                </h3>
                <p className="text-[11px] text-slate-400">
                  Balanças de fluxo/ensaque, equipamentos de laboratório e manômetros críticos
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
              {assets.filter(a => a.necessitaCalibracao).length} Ativos Monitorados
            </span>
          </div>

          {/* Calibration List */}
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {assets.filter(a => a.necessitaCalibracao).length === 0 ? (
              <div className="text-center py-6 text-xs text-slate-400">
                Nenhum equipamento marcado com calibração periódica obrigatória.
              </div>
            ) : (
              assets.filter(a => a.necessitaCalibracao).map(item => {
                const today = new Date().toISOString().split('T')[0];
                const isOverdue = item.dataProximaCalibracao && item.dataProximaCalibracao < today;
                return (
                  <div
                    key={item.id}
                    className={`p-2.5 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
                      isOverdue
                        ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/40 text-rose-900 dark:text-rose-200'
                        : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                        {item.tag}
                      </span>
                      <span className="font-semibold">{item.description}</span>
                      <span className="text-[10px] text-slate-400">({item.room})</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[11px]">
                      <span>Vencimento: <strong>{item.dataProximaCalibracao || 'Não agendado'}</strong></span>
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                          isOverdue
                            ? 'bg-rose-600 text-white'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        }`}
                      >
                        {isOverdue ? 'VENCIDO' : 'EM DIA'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Card 2: Resumo Financeiro & Custos de Manutenção */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                <TrendingUp size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  TCO e Custos de Manutenção
                </h3>
                <p className="text-[11px] text-slate-400">
                  Integração com O.S e Almoxarifado
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-3">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-500">Valor de Aquisição (Bens Ativos):</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  R$ {assets.reduce((sum, a) => sum + (a.acquisitionValue || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-500">Custos de Manutenção e Peças:</span>
                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                  R$ {assets.reduce((sum, a) => sum + (a.custoTotalManutencaoAcumulado || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                <div className="bg-indigo-500 h-2 rounded-full w-1/4" />
              </div>
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-[11px] text-slate-500 flex items-center gap-2">
            <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
            <span>Vinculação direta com histórico de O.S encerradas e requisições de peças.</span>
          </div>
        </div>
      </div>

      {/* TOP 5 ATIVOS COM MAIOR CUSTO DE MANUTENÇÃO (OFENSORES TCO) */}
      {topCostAssets.length > 0 && (
        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
                <DollarSign size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Top 5 Ativos Ofensores de Custo (Manutenção Acumulada)
                </h3>
                <p className="text-[11px] text-slate-400">
                  Equipamentos que mais demandaram peças e intervenções para análise de viabilidade de retrofit ou substituição.
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
              Alerta de TCO
            </span>
          </div>

          <div className="space-y-2">
            {topCostAssets.map((asset, index) => {
              const percAcquisition = asset.acquisitionValue && asset.acquisitionValue > 0
                ? Math.round(((asset.custoTotalManutencaoAcumulado || 0) / asset.acquisitionValue) * 100)
                : null;

              return (
                <div
                  key={asset.id || asset.tag}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-850 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white font-bold text-xs flex items-center justify-center">
                      #{index + 1}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-amber-600 dark:text-amber-400">
                          {asset.tag}
                        </span>
                        <span className="font-bold text-xs text-slate-900 dark:text-white">
                          {asset.description}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {asset.room} • {asset.manufacturer || 'Fabricante não inf.'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-right">
                    <div>
                      <div className="font-mono font-black text-sm text-rose-600 dark:text-rose-400">
                        R$ {(asset.custoTotalManutencaoAcumulado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </div>
                      {percAcquisition !== null && (
                        <div className="text-[10px] text-slate-500 font-medium">
                          {percAcquisition}% do valor de compra
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Hubs de Área — Resumo Consolidado com Contagem Real */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers size={18} className="text-amber-500" />
              Distribuição por Setores da Empresa
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mapeamento de ativos, ambientes e motores por setor cadastrado.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {macroAreaStats.map(item => (
            <div
              key={item.macro}
              onClick={() => onSelectMacroArea && onSelectMacroArea(item.macro)}
              className={`p-4 rounded-xl border transition-all cursor-pointer hover:shadow-md ${item.style.bg} hover:border-slate-400 dark:hover:border-slate-600`}
            >
              <div className="flex items-start justify-between">
                <div className="p-2 rounded-lg bg-white/80 dark:bg-slate-800/80 shadow-xs text-slate-700 dark:text-slate-200">
                  {getSectorIcon(item.setor, 20)}
                </div>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300">
                  {item.roomsCount} {item.roomsCount === 1 ? 'ambiente' : 'ambientes'}
                </span>
              </div>

              <h4 className="font-bold text-slate-900 dark:text-white mt-3 text-sm">
                {item.title}
              </h4>

              <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-400">
                  Total de Bens:
                </span>
                <span className="font-bold text-slate-900 dark:text-white text-sm">
                  {item.totalAssets}
                </span>
              </div>

              <div className="mt-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Motores / Acion.:</span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">
                  {item.motors}
                </span>
              </div>

              <div className="mt-2 text-right">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
                  Explorar área <ArrowRight size={12} />
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bar Chart by Area */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
            Distribuição de Ativos por Macro-Área
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Comparativo de total de equipamentos e motores por setor produtivo.
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barChartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-25} textAnchor="end" />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(value: any, name: any) => [value, name]}
                  labelFormatter={(label: any) => `Área: ${label}`}
                  contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <Bar dataKey="Total" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Motores" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pie Chart by Category */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
            Composição do Patrimônio por Categoria Técnica
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Proporção de máquinas, motores, elevadores, compressores e equipamentos de controle.
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieCategoryData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {pieCategoryData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: any) => [`${value} itens`, 'Quantidade']}
                  contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

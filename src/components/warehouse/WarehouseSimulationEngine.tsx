import React, { useState, useMemo } from 'react';
import { ProductionEntry, MaintenanceStat, NonConformance, WarehouseSector } from '../../types';
import { 
  SimulationParams, 
  SimulationOutput, 
  DayForecast, 
  CriticalBottleneck,
  runNonComplianceSimulation 
} from '../../services/warehouseSimulation';
import { Card, Button } from '../ui';
import { 
  AlertTriangle, 
  ShieldAlert, 
  TrendingUp, 
  Clock, 
  Calendar, 
  Sliders, 
  Sparkles, 
  CheckCircle2, 
  ArrowRight, 
  Info, 
  RotateCcw, 
  Layers, 
  Wrench, 
  Activity,
  Flame,
  FileSpreadsheet,
  AlertCircle
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip as RechartsTooltip, 
  CartesianGrid,
  Cell
} from 'recharts';

interface WarehouseSimulationEngineProps {
  productionEntries?: ProductionEntry[];
  maintenanceStats?: MaintenanceStat[];
  ncData?: NonConformance[];
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
  onCreatePreventiveOrder?: (category: string, description: string) => void;
}

export const WarehouseSimulationEngine: React.FC<WarehouseSimulationEngineProps> = ({
  productionEntries = [],
  maintenanceStats = [],
  ncData = [],
  addNotification,
  onCreatePreventiveOrder,
}) => {
  // Simulation Input Parameters State
  const [params, setParams] = useState<SimulationParams>({
    volumeMultiplier: 1.25, // Default simulated spike: +25% volume
    preventativeCompliance: 80, // Default 80% compliance
    openEmergencyCount: 2, // 2 open emergency/corrective tickets
    projectedDowntimeHours: 8, // 8h of machine stop projected
    shiftIntensity: 'padrao',
    calibrationOverdue: true, // Simulate calibration alert
    moistureVulnerability: false,
  });

  // Selected Day for Detail Inspection Modal/Drawer
  const [selectedDayDetail, setSelectedDayDetail] = useState<DayForecast | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'forecast' | 'sectors' | 'bottlenecks'>('forecast');

  // Run simulation reactively based on data and parameters
  const simulationResult: SimulationOutput = useMemo(() => {
    return runNonComplianceSimulation(
      productionEntries,
      maintenanceStats,
      ncData,
      params
    );
  }, [productionEntries, maintenanceStats, ncData, params]);

  // Reset to Baseline
  const handleResetParams = () => {
    setParams({
      volumeMultiplier: 1.0,
      preventativeCompliance: 90,
      openEmergencyCount: 0,
      projectedDowntimeHours: 3,
      shiftIntensity: 'padrao',
      calibrationOverdue: false,
      moistureVulnerability: false,
    });
    if (addNotification) {
      addNotification('Parâmetros de simulação restaurados para a linha de base.', 'info');
    }
  };

  const handleApplyMitigation = (actionText: string) => {
    // Improve compliance and reduce risk
    setParams(prev => ({
      ...prev,
      preventativeCompliance: Math.min(100, prev.preventativeCompliance + 10),
      openEmergencyCount: Math.max(0, prev.openEmergencyCount - 1),
      calibrationOverdue: false,
    }));
    if (addNotification) {
      addNotification(`Ação preventiva aplicada: "${actionText}". Risco mitigado!`, 'success');
    }
  };

  // Color mapping helpers
  const getRiskBadgeClass = (level: string) => {
    switch (level) {
      case 'CRÍTICO':
        return 'bg-red-600 text-white dark:bg-red-700';
      case 'ALTO':
        return 'bg-orange-500 text-white dark:bg-orange-600';
      case 'MODERADO':
        return 'bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800';
      case 'BAIXO':
      default:
        return 'bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800';
    }
  };

  const getRiskBorderClass = (level: string) => {
    switch (level) {
      case 'CRÍTICO':
        return 'border-red-400 dark:border-red-800 bg-red-50/40 dark:bg-red-950/20';
      case 'ALTO':
        return 'border-orange-300 dark:border-orange-800 bg-orange-50/40 dark:bg-orange-950/20';
      case 'MODERADO':
        return 'border-amber-200 dark:border-amber-800 bg-amber-50/30 dark:bg-amber-950/15';
      case 'BAIXO':
      default:
        return 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/20 dark:bg-emerald-950/10';
    }
  };

  return (
    <div className="space-y-5">
      {/* HEADER WITH AI / PREDICTIVE BADGE */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shadow-md border border-indigo-800/40">
        <div className="flex items-start gap-3.5">
          <div className="p-3 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 shadow-inner">
            <Sparkles size={24} className="animate-pulse text-indigo-400" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-indigo-500/30 border border-indigo-400/40 text-indigo-200 tracking-wider">
                Motor de Simulação Preditiva
              </span>
              <span className="text-[10px] font-mono text-emerald-400 font-bold flex items-center gap-1">
                <CheckCircle2 size={12} /> {simulationResult.modelConfidence}% Confiança do Modelo
              </span>
            </div>
            <h3 className="text-lg font-black text-slate-100 uppercase tracking-wide">
              Previsão de Não Conformidades & Pontos Críticos da Próxima Semana
            </h3>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              Algoritmo de inferência baseado no histórico de apontamentos de produção, histórico de paradas de máquinas,
              backlog de O.S. de manutenção e sazonalidade de movimentação de café.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleResetParams}
            className="text-xs text-slate-300 hover:text-white border border-slate-700 bg-slate-800/60"
          >
            <RotateCcw size={14} className="mr-1.5" /> Restaurar Padrão
          </Button>
        </div>
      </div>

      {/* TOP SUMMARY KPIS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Overall Risk Score */}
        <Card className={`p-4 rounded-xl shadow-xs border transition-all ${getRiskBorderClass(simulationResult.overallRiskLevel)}`}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Índice de Risco Global
            </span>
            <div className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${getRiskBadgeClass(simulationResult.overallRiskLevel)}`}>
              {simulationResult.overallRiskLevel}
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900 dark:text-slate-100 font-mono mt-2 flex items-baseline gap-2">
            {simulationResult.overallRiskScore}%
            <span className="text-xs font-semibold text-slate-500">probabilidade</span>
          </div>
          <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full mt-2 overflow-hidden">
            <div 
              className={`h-full rounded-full transition-all duration-500 ${
                simulationResult.overallRiskScore >= 75 ? 'bg-red-600' :
                simulationResult.overallRiskScore >= 55 ? 'bg-orange-500' :
                simulationResult.overallRiskScore >= 35 ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
              style={{ width: `${simulationResult.overallRiskScore}%` }}
            />
          </div>
        </Card>

        {/* KPI 2: Projected NC Count */}
        <Card className="p-4 bg-white dark:bg-slate-800 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Desvios / NCs Projetados
            </span>
            <div className="p-1.5 rounded-lg bg-red-500/10 text-red-500">
              <AlertTriangle size={16} />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900 dark:text-slate-100 font-mono mt-2">
            ~{simulationResult.projectedWeeklyNcs} <span className="text-xs font-normal text-slate-400">ocorrências / semana</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Intervalo previsto: {Math.max(0, simulationResult.projectedWeeklyNcs - 2)} a {simulationResult.projectedWeeklyNcs + 3} desvios
          </p>
        </Card>

        {/* KPI 3: Highest Risk Sector */}
        <Card className="p-4 bg-white dark:bg-slate-800 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Setor de Maior Vulnerabilidade
            </span>
            <div className="p-1.5 rounded-lg bg-orange-500/10 text-orange-500">
              <Flame size={16} />
            </div>
          </div>
          <div className="text-xl font-black text-slate-900 dark:text-slate-100 uppercase mt-2 truncate">
            {simulationResult.sectorRisks[0]?.sector || 'REBENEFÍCIO'}
          </div>
          <p className="text-[11px] text-orange-600 dark:text-orange-400 font-bold mt-1">
            {simulationResult.sectorRisks[0]?.riskScore}% risco estimado ({simulationResult.sectorRisks[0]?.projectedNcCount} NCs)
          </p>
        </Card>

        {/* KPI 4: Peak Critical Window */}
        <Card className="p-4 bg-white dark:bg-slate-800 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Ponto Crítico Temporal (Quando)
            </span>
            <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-500">
              <Clock size={16} />
            </div>
          </div>
          <div className="text-xl font-black text-slate-900 dark:text-slate-100 mt-2">
            Quarta & Sexta-feira
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Janela crítica: <strong>13:30 às 17:30</strong> (Sobrecarga de fluxo)
          </p>
        </Card>
      </div>

      {/* SIMULATION CONTROL DASHBOARD (INTERACTIVE WHAT-IF SLIDERS) */}
      <Card className="p-5 bg-white dark:bg-slate-800 rounded-2xl shadow-xs border border-slate-200 dark:border-slate-700">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-100 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <Sliders size={18} />
            </div>
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                Painel de Controle de Variáveis de Simulação (Cenários & What-If)
              </h4>
              <p className="text-xs text-slate-500">
                Ajuste as projeções operacionais para recalcular instantaneamente as probabilidades de Não Conformidade.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span className="font-semibold">Gatilhos ativos:</span>
            <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded">
              {simulationResult.keyDrivers.length} Fatores
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 text-xs">
          {/* Slider 1: Volume Multiplier */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex justify-between items-center font-bold">
              <span className="text-slate-700 dark:text-slate-300">Volume de Produção Previsto</span>
              <span className="font-mono text-indigo-600 dark:text-indigo-400 text-sm font-black">
                {params.volumeMultiplier > 1 ? `+${Math.round((params.volumeMultiplier - 1) * 100)}%` : `${Math.round((params.volumeMultiplier - 1) * 100)}%`}
              </span>
            </div>
            <input
              type="range"
              min="0.7"
              max="1.5"
              step="0.05"
              value={params.volumeMultiplier}
              onChange={e => setParams(prev => ({ ...prev, volumeMultiplier: parseFloat(e.target.value) }))}
              className="w-full accent-indigo-600 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400 font-mono">
              <span>-30% (Baixo)</span>
              <span>Nominal (1.0x)</span>
              <span>+50% (Pico Safra)</span>
            </div>
          </div>

          {/* Slider 2: Preventative Maintenance Compliance */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex justify-between items-center font-bold">
              <span className="text-slate-700 dark:text-slate-300">Cumprimento Manutenção Preventiva</span>
              <span className={`font-mono text-sm font-black ${
                params.preventativeCompliance >= 85 ? 'text-emerald-600' :
                params.preventativeCompliance >= 70 ? 'text-amber-600' : 'text-red-600'
              }`}>
                {params.preventativeCompliance}%
              </span>
            </div>
            <input
              type="range"
              min="30"
              max="100"
              step="5"
              value={params.preventativeCompliance}
              onChange={e => setParams(prev => ({ ...prev, preventativeCompliance: parseInt(e.target.value, 10) }))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400 font-mono">
              <span>30% (Atraso crítico)</span>
              <span>85% (Meta)</span>
              <span>100% (Integral)</span>
            </div>
          </div>

          {/* Stepper 3: Open Emergency Orders */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex justify-between items-center font-bold">
              <span className="text-slate-700 dark:text-slate-300">O.S. Corretivas / Emergenciais Ativas</span>
              <span className="font-mono text-orange-600 text-sm font-black">
                {params.openEmergencyCount} O.S.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setParams(prev => ({ ...prev, openEmergencyCount: Math.max(0, prev.openEmergencyCount - 1) }))}
                className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 font-bold hover:bg-slate-100 flex items-center justify-center text-slate-700 dark:text-slate-300"
              >
                -
              </button>
              <input
                type="number"
                min="0"
                max="12"
                value={params.openEmergencyCount}
                onChange={e => setParams(prev => ({ ...prev, openEmergencyCount: Math.max(0, parseInt(e.target.value, 10) || 0) }))}
                className="flex-1 text-center font-mono font-bold py-1 px-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
              />
              <button
                type="button"
                onClick={() => setParams(prev => ({ ...prev, openEmergencyCount: Math.min(12, prev.openEmergencyCount + 1) }))}
                className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 font-bold hover:bg-slate-100 flex items-center justify-center text-slate-700 dark:text-slate-300"
              >
                +
              </button>
            </div>
            <div className="text-[10px] text-slate-400">
              Impacta diretamente paradas não programadas e pressa operacional.
            </div>
          </div>

          {/* Slider 4: Downtime Hours */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex justify-between items-center font-bold">
              <span className="text-slate-700 dark:text-slate-300">Horas Paradas Projetadas (Semana)</span>
              <span className="font-mono text-red-600 text-sm font-black">
                {params.projectedDowntimeHours} horas
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="25"
              step="1"
              value={params.projectedDowntimeHours}
              onChange={e => setParams(prev => ({ ...prev, projectedDowntimeHours: parseInt(e.target.value, 10) }))}
              className="w-full accent-red-600 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400 font-mono">
              <span>0h (Ideal)</span>
              <span>10h (Alerta)</span>
              <span>25h (Crítico)</span>
            </div>
          </div>

          {/* Toggle 5: Calibration Overdue */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex flex-col justify-between">
            <div className="flex justify-between items-center font-bold mb-1">
              <span className="text-slate-700 dark:text-slate-300">Calibração de Balanças / Medidores</span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${params.calibrationOverdue ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'}`}>
                {params.calibrationOverdue ? 'Pendência Ativa' : 'Calibrado'}
              </span>
            </div>
            <label className="flex items-center gap-2 cursor-pointer mt-2">
              <input
                type="checkbox"
                checked={params.calibrationOverdue}
                onChange={e => setParams(prev => ({ ...prev, calibrationOverdue: e.target.checked }))}
                className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4"
              />
              <span className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">
                Simular atraso na aferição de balanças rodoviárias e umidímetros
              </span>
            </label>
          </div>

          {/* Selector 6: Shift Mode */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex flex-col justify-between">
            <div className="flex justify-between items-center font-bold mb-1">
              <span className="text-slate-700 dark:text-slate-300">Regime de Turnos da Operação</span>
            </div>
            <select
              value={params.shiftIntensity}
              onChange={e => setParams(prev => ({ ...prev, shiftIntensity: e.target.value as any }))}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200 text-xs"
            >
              <option value="padrao">Turno Regular (1 Turno Diurno)</option>
              <option value="estendido">Turno Estendido / Horas Extras (+2h)</option>
              <option value="noturno_duplo">2 Turnos Completos (Diurno + Noturno)</option>
            </select>
            <span className="text-[10px] text-slate-400 mt-1">
              Turnos noturnos aumentam o fator de erro em conferência visual.
            </span>
          </div>
        </div>

        {/* Drivers chips */}
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/60 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-slate-500 text-[11px]">Principais vetores de risco no cenário:</span>
          {simulationResult.keyDrivers.map((driver, idx) => (
            <span key={idx} className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 text-indigo-900 dark:text-indigo-300 font-semibold text-[11px] flex items-center gap-1">
              <Activity size={12} className="text-indigo-500" /> {driver}
            </span>
          ))}
        </div>
      </Card>

      {/* SUB-SECTION TOGGLE (FORECAST CALENDAR / SECTORS / BOTTLENECKS) */}
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-2">
        <div className="flex items-center gap-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveSubTab('forecast')}
            className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
              activeSubTab === 'forecast' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Calendar size={14} /> Cronograma Diário (Quando)
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('sectors')}
            className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
              activeSubTab === 'sectors' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Layers size={14} /> Vulnerabilidade por Setor (Onde)
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('bottlenecks')}
            className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
              activeSubTab === 'bottlenecks' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <ShieldAlert size={14} /> Pontos Críticos & Ações Mitigatórias ({simulationResult.criticalBottlenecks.length})
          </button>
        </div>
      </div>

      {/* VIEW 1: DAY-BY-DAY FORECAST HEATMAP (WHEN) */}
      {activeSubTab === 'forecast' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            {simulationResult.daysForecast.map((day, idx) => {
              const isCritical = day.riskLevel === 'CRÍTICO' || day.riskLevel === 'ALTO';
              return (
                <div
                  key={idx}
                  onClick={() => setSelectedDayDetail(day)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer hover:shadow-md hover:scale-[1.02] flex flex-col justify-between ${
                    getRiskBorderClass(day.riskLevel)
                  }`}
                >
                  <div>
                    {/* Day Header */}
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-black text-xs text-slate-900 dark:text-slate-100 uppercase">
                        {day.dayName}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${getRiskBadgeClass(day.riskLevel)}`}>
                        {day.riskScore}%
                      </span>
                    </div>

                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 font-semibold mb-2">
                      Vol. Previsto: <strong className="text-slate-800 dark:text-slate-200">{day.volumeExpected.toLocaleString('pt-BR')} sc</strong>
                    </div>

                    {/* Peak Window & Sector */}
                    <div className="p-2 rounded-lg bg-white/80 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 text-xs space-y-1 mb-2 shadow-2xs">
                      <div className="flex items-center gap-1 text-slate-700 dark:text-slate-300 font-bold text-[10px]">
                        <Clock size={11} className="text-indigo-500" /> Janela: {day.peakTimeWindow}
                      </div>
                      <div className="font-extrabold text-[11px] text-indigo-700 dark:text-indigo-300 truncate">
                        {day.criticalSector}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate" title={day.equipmentAtRisk}>
                        ⚙️ {day.equipmentAtRisk}
                      </div>
                    </div>

                    {/* Forecasted Anomaly */}
                    <p className="text-[10px] text-slate-600 dark:text-slate-400 line-clamp-2 leading-tight">
                      <strong>Alerta:</strong> {day.forecastedAnomaly}
                    </p>
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                    <span>Ver Mitigação</span>
                    <ArrowRight size={12} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bar Chart comparing daily risk */}
          <Card className="p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase">
                Curva Preditiva de Risco por Dia da Semana (Segunda a Sábado)
              </span>
              <span className="text-[11px] text-slate-400">
                Picos projetados nos dias de repasse intenso e estufagem de container
              </span>
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={simulationResult.daysForecast} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                  <XAxis dataKey="shortDay" tick={{ fontSize: 10, fontWeight: 700 }} />
                  <YAxis tick={{ fontSize: 10 }} domain={[0, 100]} />
                  <RechartsTooltip 
                    contentStyle={{ backgroundColor: '#0f172a', color: '#fff', borderRadius: '8px', border: 'none', fontSize: '11px' }}
                    formatter={(value: any) => [`${value}% Risco Preditivo`, 'Probabilidade']}
                  />
                  <Bar dataKey="riskScore" radius={[6, 6, 0, 0]}>
                    {simulationResult.daysForecast.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={entry.riskScore >= 75 ? '#dc2626' : entry.riskScore >= 55 ? '#f97316' : entry.riskScore >= 35 ? '#eab308' : '#10b981'} 
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* VIEW 2: SECTOR VULNERABILITY (WHERE) */}
      {activeSubTab === 'sectors' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {simulationResult.sectorRisks.map((sec, idx) => (
            <Card key={idx} className="p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-700">
                  <span className="font-black text-sm text-slate-900 dark:text-slate-100 uppercase">
                    {sec.sector}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${getRiskBadgeClass(sec.riskLevel)}`}>
                    {sec.riskScore}% {sec.riskLevel}
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between items-center text-slate-600 dark:text-slate-400">
                    <span>NCs Estimadas na Semana:</span>
                    <strong className="font-mono text-slate-900 dark:text-slate-100 font-bold">~{sec.projectedNcCount} ocorrências</strong>
                  </div>

                  <div className="w-full bg-slate-100 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                    <div 
                      className={`h-full rounded-full ${
                        sec.riskScore >= 75 ? 'bg-red-600' :
                        sec.riskScore >= 55 ? 'bg-orange-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${sec.riskScore}%` }}
                    />
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">Fator Crítico Principal:</span>
                    <p className="text-[11px] text-slate-700 dark:text-slate-300 font-medium">
                      {sec.primaryRiskFactor}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-indigo-700 dark:text-indigo-300 flex items-center gap-1">
                      <CheckCircle2 size={12} /> Ação Preventiva Recomendada:
                    </span>
                    <p className="text-[11px] text-indigo-950 dark:text-indigo-200 font-medium">
                      {sec.recommendedAction}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-3 pt-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleApplyMitigation(sec.recommendedAction)}
                  className="w-full text-xs font-bold text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950"
                >
                  <Sparkles size={13} className="mr-1.5" /> Aplicar Ação Mitigatória
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* VIEW 3: TOP CRITICAL BOTTLENECK CARDS (WHEN & WHERE) */}
      {activeSubTab === 'bottlenecks' && (
        <div className="space-y-4">
          {simulationResult.criticalBottlenecks.map((item) => (
            <Card 
              key={item.id} 
              className={`p-5 rounded-2xl border transition-all ${
                item.severity === 'CRÍTICA' ? 'border-red-400 dark:border-red-800 bg-red-50/30 dark:bg-red-950/20' :
                'border-orange-300 dark:border-orange-800 bg-orange-50/20 dark:bg-orange-950/15'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-200/60 dark:border-slate-700/60">
                <div className="flex items-center gap-3">
                  <div className={`p-2.5 rounded-xl text-white font-bold ${item.severity === 'CRÍTICA' ? 'bg-red-600' : 'bg-orange-500'}`}>
                    <AlertCircle size={22} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-slate-900 text-white uppercase font-mono">
                        {item.day} • {item.timeWindow}
                      </span>
                      <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 uppercase">
                        {item.sector}
                      </span>
                    </div>
                    <h4 className="text-base font-black text-slate-900 dark:text-slate-100 mt-0.5">
                      {item.title}
                    </h4>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <span className="text-[10px] text-slate-500 uppercase font-bold block">Probabilidade</span>
                    <span className="text-xl font-black font-mono text-red-600 dark:text-red-400">
                      {item.riskPercentage}%
                    </span>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      if (onCreatePreventiveOrder) {
                        onCreatePreventiveOrder('Preventiva', `Inspeção Preventiva de Ponto Crítico: ${item.equipment} (${item.title})`);
                      } else {
                        handleApplyMitigation(item.preventativeChecklist[0]);
                      }
                    }}
                    className="text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    <Wrench size={13} className="mr-1.5" /> Gerar O.S. Preventiva
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
                <div className="lg:col-span-6 space-y-2">
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">Equipamento / Instalação Alvo:</span>
                    <strong className="text-slate-900 dark:text-slate-100 font-semibold">{item.equipment}</strong>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {item.description}
                  </p>
                  <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 text-[11px]">
                    <strong>Causa-Raiz Sistêmica:</strong> {item.causalLink}
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="p-3.5 rounded-xl bg-indigo-950/80 text-white border border-indigo-800/80 space-y-2">
                    <span className="text-[11px] font-black uppercase text-indigo-300 flex items-center gap-1.5">
                      <CheckCircle2 size={14} className="text-emerald-400" /> Protocolo de Ações Mitigatórias:
                    </span>
                    <ul className="space-y-1.5 text-xs text-slate-200">
                      {item.preventativeChecklist.map((check, cIdx) => (
                        <li key={cIdx} className="flex items-start gap-2">
                          <span className="text-emerald-400 font-bold font-mono">0{cIdx + 1}.</span>
                          <span>{check}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* DETAIL MODAL FOR SELECTED DAY */}
      {selectedDayDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 animate-in fade-in zoom-in-95 space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
              <div>
                <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${getRiskBadgeClass(selectedDayDetail.riskLevel)}`}>
                  {selectedDayDetail.riskLevel} • {selectedDayDetail.riskScore}% RISCO
                </span>
                <h3 className="text-base font-black text-slate-900 dark:text-slate-100 uppercase mt-1">
                  Previsão para {selectedDayDetail.dayName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDayDetail(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Volume Previsto</span>
                  <strong className="text-base font-mono text-slate-900 dark:text-slate-100">{selectedDayDetail.volumeExpected.toLocaleString('pt-BR')} sacas</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Janela de Risco Crítico</span>
                  <strong className="text-base font-mono text-indigo-600 dark:text-indigo-400">{selectedDayDetail.peakTimeWindow}</strong>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Setor & Equipamento Sob Risco:</span>
                <div className="p-2.5 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900 font-bold text-indigo-900 dark:text-indigo-200">
                  {selectedDayDetail.criticalSector} — {selectedDayDetail.equipmentAtRisk}
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Gatilho Causal Identificado:</span>
                <p className="text-slate-700 dark:text-slate-300 leading-tight">
                  {selectedDayDetail.causalTrigger}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 space-y-1">
                <span className="text-[10px] font-bold uppercase text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                  <CheckCircle2 size={13} /> Recomendação Preventiva de Bloqueio:
                </span>
                <p className="text-emerald-950 dark:text-emerald-200 font-medium">
                  {selectedDayDetail.preventativeMitigation}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedDayDetail(null)}
              >
                Fechar
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  handleApplyMitigation(selectedDayDetail.preventativeMitigation);
                  setSelectedDayDetail(null);
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
              >
                <CheckCircle2 size={14} className="mr-1.5" /> Aplicar Ação Mitigatória
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

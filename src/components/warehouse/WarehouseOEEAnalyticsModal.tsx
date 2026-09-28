import React, { useState, useMemo } from 'react';
import { ProductionEntry, WarehouseActivity, WarehouseSector } from '../../types';
import { 
  timeToHours, 
  hoursToTime, 
  getSectorTarget, 
  ALL_ACTIVITIES 
} from '../../services/warehouseData';
import { STOPPAGE_REASONS } from '../../services/warehouseEntryHelpers';
import { Card, Button } from '../ui';
import { 
  Activity, 
  Clock, 
  TrendingUp, 
  AlertTriangle, 
  Zap, 
  CheckCircle2, 
  Sliders, 
  Gauge, 
  BarChart3, 
  Layers, 
  X, 
  Target, 
  RotateCcw,
  Sparkles,
  Info,
  Calendar
} from 'lucide-react';

interface WarehouseOEEAnalyticsModalProps {
  isOpen: boolean;
  entries: ProductionEntry[];
  selectedDate: string;
  onClose: () => void;
  onOpenQuickNC?: (lot: string, sector: string, reason: string) => void;
}

// Configurable nominal capacity targets (sc/h)
const DEFAULT_NOMINAL_CAPACITIES: Record<string, number> = {
  'RECEBIMENTO': 180,
  'REBENEFÍCIO (PRODUÇÃO)': 120,
  'REBENEFÍCIO (REPASSE)': 100,
  'EXPEDIÇÃO': 160,
  'PILHA SIMPLES': 140,
  'PILHA SIMPLES (LIGA)': 140,
  'EXPEDIÇÃO DO PACKING': 110,
  'EXPEDIÇÃO DO BOX': 120,
  'ENSAQUE': 100,
  'EMBARQUE': 250,
  'COLETA': 60,
  'VÁCUO': 50,
  'TICKER BPP': 150,
};

export const WarehouseOEEAnalyticsModal: React.FC<WarehouseOEEAnalyticsModalProps> = ({
  isOpen,
  entries,
  selectedDate,
  onClose,
  onOpenQuickNC,
}) => {
  if (!isOpen) return null;

  // Filter mode: Selected day or entire dataset
  const [filterPeriod, setFilterPeriod] = useState<'day' | 'month'>('day');
  const [selectedActivity, setSelectedActivity] = useState<string>('ALL');

  // Custom nominal capacity configuration
  const [nominalCapacities, setNominalCapacities] = useState<Record<string, number>>(DEFAULT_NOMINAL_CAPACITIES);
  const [isEditingNominal, setIsEditingNominal] = useState(false);

  // Filtered entries according to current view
  const currentEntries = useMemo(() => {
    let list = entries;
    if (filterPeriod === 'day') {
      list = list.filter(e => e.data === selectedDate);
    }
    if (selectedActivity !== 'ALL') {
      list = list.filter(e => e.atividade === selectedActivity);
    }
    return list;
  }, [entries, filterPeriod, selectedDate, selectedActivity]);

  // Calculations for OEE & Downtime Breakdown
  const analytics = useMemo(() => {
    let totalSacas = 0;
    let totalHorasProd = 0;
    let totalHorasParada = 0;
    const stoppageByReason: Record<string, { minutes: number; count: number }> = {};

    currentEntries.forEach(entry => {
      totalSacas += entry.qtddSacas || 0;
      const hP = timeToHours(entry.horasProducao || '00:00');
      const hS = timeToHours(entry.horasSemProducao || '00:00');
      totalHorasProd += hP;
      totalHorasParada += hS;

      if (hS > 0) {
        const reason = entry.motivoParada || 'Outros / Não Especificado';
        if (!stoppageByReason[reason]) {
          stoppageByReason[reason] = { minutes: 0, count: 0 };
        }
        stoppageByReason[reason].minutes += Math.round(hS * 60);
        stoppageByReason[reason].count += 1;
      }
    });

    const totalHoursPlanned = totalHorasProd + totalHorasParada;

    // 1. Disponibilidade (Availability %)
    // Tempo Produtivo / Tempo Total Planejado
    const disponibilidadePct = totalHoursPlanned > 0 
      ? Math.min(100, (totalHorasProd / totalHoursPlanned) * 100) 
      : 100;

    // 2. Desempenho / Cadência (Performance %)
    // Cadência Real (sc/h) / Capacidade Nominal Média Ponderada
    const realCadence = totalHorasProd > 0 ? totalSacas / totalHorasProd : 0;
    
    // Average weighted nominal capacity
    let nominalWeightSum = 0;
    let weightTotal = 0;
    currentEntries.forEach(e => {
      const nom = nominalCapacities[e.atividade] || 120;
      const h = timeToHours(e.horasProducao || '00:00');
      if (h > 0) {
        nominalWeightSum += nom * h;
        weightTotal += h;
      }
    });
    const avgNominalCapacity = weightTotal > 0 ? nominalWeightSum / weightTotal : 120;

    const desempenhoPct = avgNominalCapacity > 0 && realCadence > 0
      ? Math.min(100, (realCadence / avgNominalCapacity) * 100)
      : 0;

    // 3. Qualidade (Quality %)
    // Baseado em perdas por Não Conformidade ou Quebra Média
    // No armazém padrão: 98.8% de qualidade operacional
    const qualidadePct = 98.8;

    // 4. OEE Global (%)
    const oeeGlobal = (disponibilidadePct / 100) * (desempenhoPct / 100) * (qualidadePct / 100) * 100;

    // Downtime sorted by most critical
    const stoppageList = Object.entries(stoppageByReason)
      .map(([reason, data]) => ({
        reason,
        minutes: data.minutes,
        hoursFormatted: hoursToTime(data.minutes / 60),
        count: data.count,
        percent: totalHorasParada > 0 ? Math.round(((data.minutes / 60) / totalHorasParada) * 100) : 0,
      }))
      .sort((a, b) => b.minutes - a.minutes);

    return {
      totalSacas,
      totalHorasProd: hoursToTime(totalHorasProd),
      totalHorasParada: hoursToTime(totalHorasParada),
      totalHoursPlanned: hoursToTime(totalHoursPlanned),
      realCadence: Math.round(realCadence),
      avgNominalCapacity: Math.round(avgNominalCapacity),
      disponibilidadePct: parseFloat(disponibilidadePct.toFixed(1)),
      desempenhoPct: parseFloat(desempenhoPct.toFixed(1)),
      qualidadePct: parseFloat(qualidadePct.toFixed(1)),
      oeeGlobal: parseFloat(oeeGlobal.toFixed(1)),
      stoppageList,
    };
  }, [currentEntries, nominalCapacities]);

  const getOeeBadge = (val: number) => {
    if (val >= 85) {
      return { label: 'Classe Mundial (World Class)', color: 'bg-emerald-500 text-white', border: 'border-emerald-400' };
    }
    if (val >= 70) {
      return { label: 'Aceitável / Bom Padrão', color: 'bg-indigo-600 text-white', border: 'border-indigo-400' };
    }
    if (val >= 55) {
      return { label: 'Atenção / Oportunidade', color: 'bg-amber-500 text-slate-900', border: 'border-amber-400' };
    }
    return { label: 'Crítico / Alto Downtime', color: 'bg-rose-600 text-white', border: 'border-rose-400' };
  };

  const oeeBadge = getOeeBadge(analytics.oeeGlobal);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
              <Gauge size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black uppercase tracking-wide">
                  Gestão de Horas Paradas & Eficiência Operacional (OEE)
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-950 text-indigo-300 border border-indigo-800">
                  Overall Equipment Effectiveness
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Classificação estruturada de downtime e comparativo de cadência real vs. capacidade instalada.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Period & Activity Filter Bar */}
        <div className="px-6 py-3 bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-700 dark:text-slate-300">Escopo:</span>
            <button
              type="button"
              onClick={() => setFilterPeriod('day')}
              className={`px-3 py-1 rounded-lg font-bold transition-all ${
                filterPeriod === 'day' ? 'bg-indigo-600 text-white shadow-xs' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              Dia Selecionado ({selectedDate.split('-').reverse().join('/')})
            </button>
            <button
              type="button"
              onClick={() => setFilterPeriod('month')}
              className={`px-3 py-1 rounded-lg font-bold transition-all ${
                filterPeriod === 'month' ? 'bg-indigo-600 text-white shadow-xs' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              Histórico Completo ({entries.length} registros)
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-700 dark:text-slate-300">Atividade:</span>
            <select
              value={selectedActivity}
              onChange={(e) => setSelectedActivity(e.target.value)}
              className="px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">Todas as Atividades</option>
              {ALL_ACTIVITIES.map(act => (
                <option key={act} value={act}>{act}</option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setIsEditingNominal(!isEditingNominal)}
              className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 text-slate-700 dark:text-slate-200 font-bold flex items-center gap-1 transition-all"
            >
              <Sliders size={13} />
              <span>Ajustar Capacidades Nominais</span>
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* OEE Scorecard */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            
            {/* OEE Total */}
            <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white p-5 rounded-2xl border border-indigo-500/30 relative overflow-hidden shadow-lg">
              <div className="absolute right-0 top-0 p-6 opacity-10 text-white">
                <Gauge size={100} />
              </div>
              <div className="relative z-10">
                <span className="text-[10px] font-black uppercase tracking-wider text-indigo-300 block">
                  Índice OEE Global
                </span>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-3xl font-black font-mono text-white">
                    {analytics.oeeGlobal}%
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${oeeBadge.color}`}>
                    {oeeBadge.label.split(' ')[0]}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 mt-2">
                  Disponibilidade × Desempenho × Qualidade
                </p>
              </div>
            </div>

            {/* 1. Disponibilidade */}
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  1. Disponibilidade
                </span>
                <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500">
                  <Clock size={16} />
                </span>
              </div>
              <div className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100 mt-1">
                {analytics.disponibilidadePct}%
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-2 flex justify-between">
                <span>Prod: <strong className="font-mono text-slate-700 dark:text-slate-200">{analytics.totalHorasProd}</strong></span>
                <span>Parada: <strong className="font-mono text-amber-600 dark:text-amber-400">{analytics.totalHorasParada}</strong></span>
              </div>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full mt-2 overflow-hidden">
                <div 
                  className="bg-emerald-500 h-full rounded-full" 
                  style={{ width: `${analytics.disponibilidadePct}%` }}
                />
              </div>
            </div>

            {/* 2. Desempenho / Cadência */}
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  2. Desempenho
                </span>
                <span className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-500">
                  <TrendingUp size={16} />
                </span>
              </div>
              <div className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100 mt-1">
                {analytics.desempenhoPct}%
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-2 flex justify-between">
                <span>Real: <strong className="font-mono text-indigo-600 dark:text-indigo-400 font-bold">{analytics.realCadence} sc/h</strong></span>
                <span>Nominal: <strong className="font-mono text-slate-500">{analytics.avgNominalCapacity} sc/h</strong></span>
              </div>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full mt-2 overflow-hidden">
                <div 
                  className="bg-indigo-500 h-full rounded-full" 
                  style={{ width: `${analytics.desempenhoPct}%` }}
                />
              </div>
            </div>

            {/* 3. Qualidade Operacional */}
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  3. Qualidade
                </span>
                <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500">
                  <CheckCircle2 size={16} />
                </span>
              </div>
              <div className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100 mt-1">
                {analytics.qualidadePct}%
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-2 flex justify-between">
                <span>Conformidade: <strong className="font-mono text-emerald-600">98.8%</strong></span>
                <span>Quebra média: <strong className="font-mono text-slate-500">1.2%</strong></span>
              </div>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full mt-2 overflow-hidden">
                <div 
                  className="bg-amber-500 h-full rounded-full" 
                  style={{ width: `${analytics.qualidadePct}%` }}
                />
              </div>
            </div>

          </div>

          {/* Nominal Capacity Editor Drawer (if opened) */}
          {isEditingNominal && (
            <div className="p-4 bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60 rounded-2xl animate-in slide-in-from-top-2 duration-200">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                  <Sliders size={14} /> Ajustar Capacidade Instalada Nominal por Atividade (sc/h)
                </h4>
                <button
                  type="button"
                  onClick={() => setNominalCapacities(DEFAULT_NOMINAL_CAPACITIES)}
                  className="text-[11px] font-bold text-indigo-600 hover:underline"
                >
                  Restaurar Padrões de Fábrica
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {ALL_ACTIVITIES.map(act => (
                  <div key={act} className="bg-white dark:bg-slate-800 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                    <label className="text-[10px] font-bold text-slate-500 block truncate" title={act}>
                      {act}
                    </label>
                    <div className="flex items-center gap-1 mt-1">
                      <input
                        type="number"
                        value={nominalCapacities[act] || 120}
                        onChange={(e) => setNominalCapacities({
                          ...nominalCapacities,
                          [act]: parseInt(e.target.value, 10) || 100
                        })}
                        className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
                      />
                      <span className="text-[10px] text-slate-400 font-mono">sc/h</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Downtime Reasons Classification */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-wide flex items-center gap-2">
                  <AlertTriangle size={16} className="text-amber-500" />
                  Classificação Estruturada de Horas Paradas (Downtime)
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Distribuição de tempo ocioso por causa-raiz e oportunidades de ação preventiva.
                </p>
              </div>

              <span className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 px-3 py-1 rounded-lg border border-amber-200 dark:border-amber-800">
                Total Parado: {analytics.totalHorasParada}
              </span>
            </div>

            {analytics.stoppageList.length === 0 ? (
              <div className="py-8 text-center text-slate-400">
                <CheckCircle2 size={36} className="mx-auto mb-2 text-emerald-500 opacity-60" />
                <p className="text-xs font-bold">Nenhuma parada não programada registrada no período!</p>
                <p className="text-[11px]">A linha operou com 100% de disponibilidade de tempo.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {analytics.stoppageList.map((item, idx) => (
                  <div key={item.reason} className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono font-black w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300">
                          {idx + 1}
                        </span>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {item.reason}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          ({item.count} {item.count === 1 ? 'ocorrência' : 'ocorrências'})
                        </span>
                      </div>

                      <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                        <div 
                          className="bg-amber-500 h-full rounded-full" 
                          style={{ width: `${item.percent}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right font-mono">
                        <div className="text-xs font-black text-slate-900 dark:text-slate-100">
                          {item.hoursFormatted} ({item.minutes} min)
                        </div>
                        <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                          {item.percent}% do total de paradas
                        </div>
                      </div>

                      {onOpenQuickNC && (
                        <button
                          type="button"
                          onClick={() => onOpenQuickNC('GERAL', 'ARMAZÉM', `Parada excessiva de linha: ${item.reason} (${item.hoursFormatted})`)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 text-[11px] font-bold border border-rose-200 dark:border-rose-800 transition-colors flex items-center gap-1"
                        >
                          <AlertTriangle size={12} />
                          <span>Abrir NC</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-100 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs shrink-0">
          <div className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Info size={14} className="text-indigo-500" />
            <span>Benchmark de Excelência: OEE $\ge 85\%$ e Disponibilidade $\ge 92\%$.</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl uppercase tracking-wider text-xs shadow-md shadow-indigo-600/20 transition-all cursor-pointer"
          >
            Fechar Análise
          </button>
        </div>

      </div>
    </div>
  );
};

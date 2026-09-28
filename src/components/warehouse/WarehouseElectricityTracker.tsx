import React, { useState, useMemo } from 'react';
import { EnergyConsumption, ProductionEntry } from '../../types';
import { Card, Button } from '../ui';
import { 
  Zap, 
  DollarSign, 
  TrendingDown, 
  TrendingUp, 
  PlusCircle, 
  Edit3, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  Sparkles, 
  ArrowUpRight, 
  BarChart3,
  Calendar,
  X,
  Layers,
  Scale
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip as RechartsTooltip, 
  CartesianGrid, 
  LineChart, 
  Line, 
  Legend,
  ComposedChart
} from 'recharts';

interface WarehouseElectricityTrackerProps {
  energyData: EnergyConsumption[];
  onSaveEnergyData: (data: EnergyConsumption[]) => void;
  productionEntries?: ProductionEntry[];
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

const MONTH_NAMES = [
  'JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO',
  'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'
];

// Target benchmark: 0.48 kWh per coffee sack moved
const BENCHMARK_KWH_PER_SACK = 0.48;

export const WarehouseElectricityTracker: React.FC<WarehouseElectricityTrackerProps> = ({
  energyData,
  onSaveEnergyData,
  productionEntries = [],
  addNotification,
}) => {
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [selectedMonth, setSelectedMonth] = useState<string>('AGOSTO');

  // Modal Form State
  const [formKwh, setFormKwh] = useState<string>('18450');
  const [formTariff, setFormTariff] = useState<string>('0.74');
  const [formTotalCost, setFormTotalCost] = useState<string>('13653');
  const [formSacas, setFormSacas] = useState<string>('36900');
  const [formObs, setFormObs] = useState<string>('Fatura regular CPFL - Operação de Rebenefício');
  const [isAutoSyncSacas, setIsAutoSyncSacas] = useState<boolean>(true);

  // Helper to get total sacks moved in a specific month from production entries
  const getProductionSacksForMonth = (monthIndex: number, year: number): number => {
    const monthNum = String(monthIndex + 1).padStart(2, '0');
    const prefix = `${year}-${monthNum}`;
    const total = productionEntries
      .filter(e => e.data && e.data.startsWith(prefix))
      .reduce((acc, curr) => acc + (curr.qtddSacas || 0), 0);
    return total;
  };

  // Open modal with pre-filled data
  const handleOpenModal = (monthName: string) => {
    setSelectedMonth(monthName);
    const existing = energyData.find(e => e.mes === monthName && e.ano === selectedYear);
    const monthIdx = MONTH_NAMES.indexOf(monthName);
    const syncedSacas = monthIdx >= 0 ? getProductionSacksForMonth(monthIdx, selectedYear) : 0;

    if (existing && existing.consumoKwh > 0) {
      setFormKwh(String(existing.consumoKwh));
      setFormTariff(existing.custoKwh ? String(existing.custoKwh) : '0.74');
      const calcCost = existing.custoTotal || (existing.consumoKwh * (existing.custoKwh || 0.74));
      setFormTotalCost(String(calcCost.toFixed(2)));
      setFormSacas(existing.sacasMov > 0 ? String(existing.sacasMov) : (syncedSacas > 0 ? String(syncedSacas) : '36900'));
      setFormObs(existing.observacoes || '');
    } else {
      setFormKwh('18000');
      setFormTariff('0.74');
      setFormTotalCost((18000 * 0.74).toFixed(2));
      setFormSacas(syncedSacas > 0 ? String(syncedSacas) : '36000');
      setFormObs('Fatura regular concessionária');
    }
    setIsModalOpen(true);
  };

  // Sync with production entries directly
  const handleSyncMonthWithProduction = (monthName: string) => {
    const monthIdx = MONTH_NAMES.indexOf(monthName);
    const syncedSacas = getProductionSacksForMonth(monthIdx, selectedYear);
    if (syncedSacas > 0) {
      const updated = energyData.map(item => {
        if (item.mes === monthName && item.ano === selectedYear) {
          const kwh = item.consumoKwh || 0;
          const totalCost = item.custoTotal || (kwh * (item.custoKwh || 0.74));
          const kwhPerSack = syncedSacas > 0 ? parseFloat((kwh / syncedSacas).toFixed(2)) : 0;
          const costPerSack = syncedSacas > 0 ? parseFloat((totalCost / syncedSacas).toFixed(2)) : 0;
          return {
            ...item,
            sacasMov: syncedSacas,
            kwhPorSaca: kwhPerSack,
            custoPorSaca: costPerSack,
          };
        }
        return item;
      });
      onSaveEnergyData(updated);
      if (addNotification) {
        addNotification(`Volume de ${syncedSacas.toLocaleString('pt-BR')} sacas sincronizado do Registro Operacional para ${monthName}!`, 'success');
      }
    } else {
      if (addNotification) {
        addNotification(`Nenhum apontamento de produção registrado para ${monthName}/${selectedYear}.`, 'info');
      }
    }
  };

  // Auto calculate when form inputs change
  const currentCalculations = useMemo(() => {
    const kwh = parseFloat(formKwh) || 0;
    const tariff = parseFloat(formTariff) || 0.74;
    const totalCost = parseFloat(formTotalCost) || (kwh * tariff);
    const sacas = parseInt(formSacas, 10) || 0;

    const kwhPerSack = sacas > 0 ? (kwh / sacas) : 0;
    const costPerSack = sacas > 0 ? (totalCost / sacas) : 0;
    const isAboveBenchmark = kwhPerSack > BENCHMARK_KWH_PER_SACK;
    const efficiencyDiffPercent = BENCHMARK_KWH_PER_SACK > 0 
      ? (((kwhPerSack - BENCHMARK_KWH_PER_SACK) / BENCHMARK_KWH_PER_SACK) * 100).toFixed(1)
      : '0.0';

    return {
      kwh,
      tariff,
      totalCost,
      sacas,
      kwhPerSack: parseFloat(kwhPerSack.toFixed(2)),
      costPerSack: parseFloat(costPerSack.toFixed(2)),
      isAboveBenchmark,
      efficiencyDiffPercent,
    };
  }, [formKwh, formTariff, formTotalCost, formSacas]);

  // Save invoice
  const handleSaveInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = energyData.map(item => {
      if (item.mes === selectedMonth && item.ano === selectedYear) {
        return {
          ...item,
          consumoKwh: currentCalculations.kwh,
          custoKwh: currentCalculations.tariff,
          custoTotal: parseFloat(currentCalculations.totalCost.toFixed(2)),
          sacasMov: currentCalculations.sacas,
          kwhPorSaca: currentCalculations.kwhPerSack,
          custoPorSaca: currentCalculations.costPerSack,
          observacoes: formObs,
        };
      }
      return item;
    });

    onSaveEnergyData(updated);
    setIsModalOpen(false);
    if (addNotification) {
      addNotification(`Fatura de energia de ${selectedMonth}/${selectedYear} salva! Eficiência: ${currentCalculations.kwhPerSack} kWh/saca.`, 'success');
    }
  };

  // Annual Totals & Efficiency Metrics
  const yearSummary = useMemo(() => {
    const filledMonths = energyData.filter(e => e.consumoKwh > 0 && e.ano === selectedYear);
    const totalKwh = filledMonths.reduce((acc, curr) => acc + (curr.consumoKwh || 0), 0);
    const totalCost = filledMonths.reduce((acc, curr) => acc + (curr.custoTotal || (curr.consumoKwh * (curr.custoKwh || 0.74))), 0);
    const totalSacas = filledMonths.reduce((acc, curr) => acc + (curr.sacasMov || 0), 0);

    const avgKwhPerSack = totalSacas > 0 ? (totalKwh / totalSacas).toFixed(2) : '0.50';
    const avgCostPerSack = totalSacas > 0 ? (totalCost / totalSacas).toFixed(2) : '0.37';
    const avgTariff = totalKwh > 0 ? (totalCost / totalKwh).toFixed(2) : '0.74';

    // Simulated benchmark potential savings
    const targetKwh = totalSacas * BENCHMARK_KWH_PER_SACK;
    const kwhSavingsOpportunity = Math.max(0, totalKwh - targetKwh);
    const financialSavingsOpportunity = kwhSavingsOpportunity * (parseFloat(avgTariff) || 0.74);

    return {
      filledCount: filledMonths.length,
      totalKwh,
      totalCost,
      totalSacas,
      avgKwhPerSack: parseFloat(avgKwhPerSack),
      avgCostPerSack: parseFloat(avgCostPerSack),
      avgTariff: parseFloat(avgTariff),
      financialSavingsOpportunity,
      targetKwh,
    };
  }, [energyData, selectedYear]);

  // Chart data
  const chartData = useMemo(() => {
    return energyData.map(item => {
      const custo = item.custoTotal || (item.consumoKwh * (item.custoKwh || 0.74));
      return {
        mes: item.mes.substring(0, 3),
        consumoKwh: item.consumoKwh > 0 ? item.consumoKwh : null,
        sacasMov: item.sacasMov > 0 ? item.sacasMov : null,
        kwhPorSaca: item.kwhPorSaca > 0 ? item.kwhPorSaca : null,
        custoTotal: custo > 0 ? custo : null,
        metaKwhSaca: BENCHMARK_KWH_PER_SACK,
      };
    });
  }, [energyData]);

  const getEfficiencyBadge = (kwhSaca: number) => {
    if (kwhSaca === 0) return { text: 'Pendente', bg: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400' };
    if (kwhSaca <= 0.45) return { text: 'Excelente (Baixo Consumo)', bg: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300' };
    if (kwhSaca <= 0.55) return { text: 'Na Meta Padrão', bg: 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300' };
    return { text: 'Alerta (Consumo Elevado)', bg: 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300' };
  };

  return (
    <div className="space-y-5">
      {/* Top Header Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-amber-950/90 via-slate-900 to-slate-900 border border-amber-800/40 text-white shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
            <Zap size={22} />
          </div>
          <div>
            <h3 className="text-base font-black uppercase tracking-wide flex items-center gap-2">
              Gestão de Consumo & Custo de Energia Elétrica ({selectedYear})
            </h3>
            <p className="text-xs text-slate-300">
              Cálculo automatizado de <strong>kWh por Saca</strong> e <strong>Custo por Saca</strong> integrado ao volume de movimentação.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="primary"
            size="sm"
            onClick={() => handleOpenModal('AGOSTO')}
            className="text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-1.5 shadow-sm"
          >
            <PlusCircle size={14} /> Lançar / Atualizar Fatura
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Efficiency kWh/Sack */}
        <Card className="p-4 bg-white dark:bg-slate-800 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Eficiência Média Anual
            </span>
            <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500">
              <Zap size={16} />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900 dark:text-slate-100 font-mono mt-2 flex items-baseline gap-1.5">
            {yearSummary.avgKwhPerSack} <span className="text-xs font-semibold text-slate-400">kWh / saca</span>
          </div>
          <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-slate-700/60 text-[11px]">
            <span className="text-slate-500">Meta Industrial: <strong>{BENCHMARK_KWH_PER_SACK} kWh/sc</strong></span>
            <span className={`font-bold font-mono ${yearSummary.avgKwhPerSack <= BENCHMARK_KWH_PER_SACK ? 'text-emerald-600' : 'text-orange-500'}`}>
              {yearSummary.avgKwhPerSack <= BENCHMARK_KWH_PER_SACK ? '✓ Dentro da Meta' : `+${((yearSummary.avgKwhPerSack - BENCHMARK_KWH_PER_SACK) * 100).toFixed(0)}% vs Meta`}
            </span>
          </div>
        </Card>

        {/* KPI 2: Cost Per Sack */}
        <Card className="p-4 bg-white dark:bg-slate-800 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Custo Médio por Saca
            </span>
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500">
              <DollarSign size={16} />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900 dark:text-slate-100 font-mono mt-2 flex items-baseline gap-1.5">
            R$ {yearSummary.avgCostPerSack.toFixed(2)} <span className="text-xs font-semibold text-slate-400">/ saca</span>
          </div>
          <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-slate-700/60 text-[11px]">
            <span className="text-slate-500">Tarifa média: <strong className="font-mono">R$ {yearSummary.avgTariff.toFixed(2)}/kWh</strong></span>
            <span className="text-slate-400 font-mono">{yearSummary.filledCount} meses lançados</span>
          </div>
        </Card>

        {/* KPI 3: Total Annual Cost */}
        <Card className="p-4 bg-white dark:bg-slate-800 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Faturamento Elétrico Acumulado
            </span>
            <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-500">
              <BarChart3 size={16} />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-slate-100 font-mono mt-2">
            R$ {yearSummary.totalCost.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-slate-700/60 text-[11px]">
            <span className="text-slate-500">Consumo: <strong className="font-mono text-slate-800 dark:text-slate-200">{yearSummary.totalKwh.toLocaleString('pt-BR')} kWh</strong></span>
            <span className="text-slate-500 font-mono">{yearSummary.totalSacas.toLocaleString('pt-BR')} sacas</span>
          </div>
        </Card>

        {/* KPI 4: Financial Savings Opportunity */}
        <Card className="p-4 bg-white dark:bg-slate-800 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Oportunidade de Otimização
            </span>
            <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-500">
              <Sparkles size={16} />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-2">
            R$ {yearSummary.financialSavingsOpportunity.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[10px] text-slate-400 mt-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
            Economia anual projetada se a meta de <strong>{BENCHMARK_KWH_PER_SACK} kWh/sc</strong> for mantida.
          </div>
        </Card>
      </div>

      {/* Chart: Monthly Trend vs Efficiency */}
      <Card className="p-5 bg-white dark:bg-slate-800 rounded-2xl shadow-xs border border-slate-200 dark:border-slate-700">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100 dark:border-slate-700">
          <div>
            <h4 className="text-xs font-black text-slate-900 dark:text-slate-100 uppercase tracking-wide">
              Evolução Mensal: Consumo Total (kWh) vs. Eficiência Específica (kWh / Saca)
            </h4>
            <p className="text-[11px] text-slate-500">
              Linha tracejada verde indica a meta padrão de excelência operacional ({BENCHMARK_KWH_PER_SACK} kWh/saca).
            </p>
          </div>
        </div>

        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
              <XAxis dataKey="mes" tick={{ fontSize: 10, fontWeight: 700 }} />
              <YAxis yAxisId="left" tick={{ fontSize: 10 }} label={{ value: 'kWh Total', angle: -90, position: 'insideLeft', fontSize: 10 }} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} domain={[0, 1.0]} label={{ value: 'kWh/sc', angle: 90, position: 'insideRight', fontSize: 10 }} />
              <RechartsTooltip 
                contentStyle={{ backgroundColor: '#0f172a', color: '#fff', borderRadius: '8px', border: 'none', fontSize: '11px' }} 
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
              <Bar yAxisId="left" dataKey="consumoKwh" name="Consumo Total (kWh)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              <Line yAxisId="right" type="monotone" dataKey="kwhPorSaca" name="Eficiência (kWh/saca)" stroke="#0284c7" strokeWidth={2.5} dot={{ r: 4 }} />
              <Line yAxisId="right" type="monotone" dataKey="metaKwhSaca" name="Meta (0.48 kWh/sc)" stroke="#10b981" strokeDasharray="5 5" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Main 12-Month Table */}
      <Card className="p-5 bg-white dark:bg-slate-800 rounded-2xl shadow-xs border border-slate-200 dark:border-slate-700">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-100 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <Calendar size={18} className="text-amber-500" />
            <h4 className="text-xs font-black text-slate-900 dark:text-slate-100 uppercase tracking-wide">
              Tabela de Apuração Mensal de Energia ({selectedYear})
            </h4>
          </div>
          <div className="text-xs text-slate-500 flex items-center gap-2">
            <span>Fórmula de cálculo:</span>
            <code className="bg-slate-100 dark:bg-slate-900 px-2 py-0.5 rounded font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300">
              kWh/saca = Consumo (kWh) ÷ Sacas Movimentadas
            </code>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-100 dark:bg-slate-900/80 text-slate-600 dark:text-slate-400 font-bold uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-3 text-left">Mês ({selectedYear})</th>
                <th className="py-2.5 px-3 text-right">Consumo (kWh)</th>
                <th className="py-2.5 px-3 text-right">Tarifa (R$/kWh)</th>
                <th className="py-2.5 px-3 text-right">Custo Fatura (R$)</th>
                <th className="py-2.5 px-3 text-right">Sacas Movimentadas</th>
                <th className="py-2.5 px-3 text-center">Eficiência (kWh/sc)</th>
                <th className="py-2.5 px-3 text-right">Custo / Saca (R$)</th>
                <th className="py-2.5 px-3 text-center">Status vs. Meta</th>
                <th className="py-2.5 px-2 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 font-medium">
              {energyData.map((row) => {
                const isCurrent = row.mes === 'AGOSTO';
                const isFilled = row.consumoKwh > 0;
                const totalCostCalc = row.custoTotal || (row.consumoKwh * (row.custoKwh || 0.74));
                const costPerSackCalc = row.sacasMov > 0 ? (totalCostCalc / row.sacasMov) : 0;
                const badge = getEfficiencyBadge(row.kwhPorSaca);

                return (
                  <tr 
                    key={row.id || row.mes}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors ${
                      isCurrent ? 'bg-amber-50/50 dark:bg-amber-950/20 font-semibold' : ''
                    }`}
                  >
                    <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span>{row.mes}</span>
                        {isCurrent && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-200 dark:bg-amber-800/60 text-amber-900 dark:text-amber-100 font-bold">
                            Mês Vigente
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                      {isFilled ? row.consumoKwh.toLocaleString('pt-BR') : <span className="text-slate-400 italic text-[11px]">Pendente</span>}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-slate-400">
                      {isFilled ? `R$ ${(row.custoKwh || 0.74).toFixed(2)}` : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {isFilled ? `R$ ${totalCostCalc.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-700 dark:text-slate-300">
                      {row.sacasMov > 0 ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <span>{row.sacasMov.toLocaleString('pt-BR')}</span>
                        </div>
                      ) : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-bold">
                      {isFilled && row.kwhPorSaca > 0 ? (
                        <span className={`px-2 py-0.5 rounded text-[11px] ${
                          row.kwhPorSaca <= BENCHMARK_KWH_PER_SACK 
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' 
                            : 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                        }`}>
                          {row.kwhPorSaca.toFixed(2)} kWh/sc
                        </span>
                      ) : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {isFilled && costPerSackCalc > 0 ? `R$ ${costPerSackCalc.toFixed(2)}` : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${badge.bg}`}>
                        {badge.text}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenModal(row.mes)}
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
                          title={`Editar / Lançar fatura de ${row.mes}`}
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSyncMonthWithProduction(row.mes)}
                          className="p-1 rounded hover:bg-blue-100 dark:hover:bg-blue-950 text-blue-600 dark:text-blue-400 transition-colors"
                          title="Sincronizar sacas reais do Registro Operacional"
                        >
                          <RefreshCw size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-slate-100 dark:bg-slate-900/90 font-bold border-t border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
              <tr>
                <td className="py-3 px-3">TOTAL / MÉDIA DO ANO</td>
                <td className="py-3 px-3 text-right font-mono text-amber-600 dark:text-amber-400">
                  {yearSummary.totalKwh.toLocaleString('pt-BR')} kWh
                </td>
                <td className="py-3 px-3 text-right font-mono">
                  R$ {yearSummary.avgTariff.toFixed(2)}
                </td>
                <td className="py-3 px-3 text-right font-mono text-amber-600 dark:text-amber-400">
                  R$ {yearSummary.totalCost.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td className="py-3 px-3 text-right font-mono">
                  {yearSummary.totalSacas.toLocaleString('pt-BR')} sc
                </td>
                <td className="py-3 px-3 text-center font-mono text-emerald-600 dark:text-emerald-400 text-sm">
                  {yearSummary.avgKwhPerSack.toFixed(2)} kWh/sc
                </td>
                <td className="py-3 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400">
                  R$ {yearSummary.avgCostPerSack.toFixed(2)} / sc
                </td>
                <td colSpan={2} className="py-3 px-3 text-right text-slate-400 text-[11px] font-normal italic">
                  {yearSummary.filledCount} meses consolidados
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      {/* LAUNCH / EDIT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
                  <Zap size={20} />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                    Lançar Fatura de Energia Elétrica — {selectedMonth}/{selectedYear}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Cálculo automático de kWh/saca e rateio por volume movimentado
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveInvoice} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-1">
                    Mês de Referência
                  </label>
                  <select
                    value={selectedMonth}
                    onChange={e => handleOpenModal(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-bold text-slate-900 dark:text-slate-100"
                  >
                    {MONTH_NAMES.map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-1">
                    Ano
                  </label>
                  <input
                    type="number"
                    value={selectedYear}
                    onChange={e => setSelectedYear(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-bold text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-1">
                    Consumo da Fatura (kWh)
                  </label>
                  <input
                    type="number"
                    step="1"
                    placeholder="Ex: 18450"
                    value={formKwh}
                    onChange={e => {
                      setFormKwh(e.target.value);
                      const kwh = parseFloat(e.target.value) || 0;
                      const tariff = parseFloat(formTariff) || 0.74;
                      setFormTotalCost((kwh * tariff).toFixed(2));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono font-bold text-slate-900 dark:text-slate-100"
                    required
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-1">
                    Tarifa Unitária (R$ / kWh)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Ex: 0.74"
                    value={formTariff}
                    onChange={e => {
                      setFormTariff(e.target.value);
                      const tariff = parseFloat(e.target.value) || 0.74;
                      const kwh = parseFloat(formKwh) || 0;
                      setFormTotalCost((kwh * tariff).toFixed(2));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono font-bold text-slate-900 dark:text-slate-100"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-1">
                    Valor Total da Fatura (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Ex: 13653.00"
                    value={formTotalCost}
                    onChange={e => setFormTotalCost(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono font-bold text-slate-900 dark:text-slate-100"
                    required
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase block">
                      Sacas Movimentadas
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const mIdx = MONTH_NAMES.indexOf(selectedMonth);
                        const s = getProductionSacksForMonth(mIdx, selectedYear);
                        if (s > 0) setFormSacas(String(s));
                      }}
                      className="text-[10px] text-blue-600 dark:text-blue-400 font-bold hover:underline"
                    >
                      Sync Registro Operacional
                    </button>
                  </div>
                  <input
                    type="number"
                    placeholder="Ex: 36900"
                    value={formSacas}
                    onChange={e => setFormSacas(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono font-bold text-slate-900 dark:text-slate-100"
                    required
                  />
                </div>
              </div>

              {/* Automated Calculation Results Preview */}
              <div className="p-4 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 space-y-2">
                <span className="text-[10px] font-extrabold uppercase text-amber-800 dark:text-amber-300 flex items-center gap-1">
                  <Sparkles size={13} /> Apuração Automática em Tempo Real:
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2 rounded-lg bg-white/80 dark:bg-slate-800/80">
                    <span className="text-[10px] text-slate-400 uppercase block">Eficiência Específica:</span>
                    <strong className="text-base font-mono text-emerald-600 dark:text-emerald-400">
                      {currentCalculations.kwhPerSack} kWh / saca
                    </strong>
                  </div>
                  <div className="p-2 rounded-lg bg-white/80 dark:bg-slate-800/80">
                    <span className="text-[10px] text-slate-400 uppercase block">Custo por Saca:</span>
                    <strong className="text-base font-mono text-emerald-600 dark:text-emerald-400">
                      R$ {currentCalculations.costPerSack.toFixed(2)} / saca
                    </strong>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-700 dark:text-slate-300 pt-1 border-t border-amber-200/60 dark:border-amber-900/60">
                  <span>Benchmark Ideal: <strong>{BENCHMARK_KWH_PER_SACK} kWh/sc</strong></span>
                  <span className={`font-bold ${currentCalculations.kwhPerSack <= BENCHMARK_KWH_PER_SACK ? 'text-emerald-600' : 'text-orange-600'}`}>
                    {currentCalculations.kwhPerSack <= BENCHMARK_KWH_PER_SACK ? '✓ Atingiu Meta de Eficiência' : `Desvio: +${currentCalculations.efficiencyDiffPercent}%`}
                  </span>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase block mb-1">
                  Observações da Fatura
                </label>
                <input
                  type="text"
                  placeholder="Ex: Fatura regular CPFL - Operação com pico de rebenefício"
                  value={formObs}
                  onChange={e => setFormObs(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="bg-amber-600 hover:bg-amber-700 text-white font-bold"
                >
                  Salvar Fatura
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

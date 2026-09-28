import React, { useState } from 'react';
import {
  FileText,
  DollarSign,
  TrendingUp,
  ShieldCheck,
  Plus,
  Percent,
  History,
  Lock,
  Sparkles,
  Info,
  CheckCircle2
} from 'lucide-react';
import { ServicePriceItem, GuaranteedDailyRateConfig } from '../types';
import { formatCurrency, formatNumber } from '../utils';
import { GUARANTEED_DAILY_RATES } from '../mockData';

interface MovimentacaoTabelaPrecosTabProps {
  priceTable: ServicePriceItem[];
  guaranteedRates: GuaranteedDailyRateConfig[];
  onUpdatePriceTable?: (newTable: ServicePriceItem[]) => void;
}

export const MovimentacaoTabelaPrecosTab: React.FC<MovimentacaoTabelaPrecosTabProps> = ({
  priceTable,
  guaranteedRates = GUARANTEED_DAILY_RATES
}) => {
  const [selectedYearView, setSelectedYearView] = useState<2026 | 2025 | 2024 | 2023 | 2022 | 2021>(2026);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
              PLAN1 • TABELA MESTRA DE PREÇOS
            </span>
            <span className="text-xs text-slate-500">Indexação Contratual INPC (2021 → 2026)</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <DollarSign className="text-amber-500" size={20} />
            Matriz Contratual de 17 Serviços & Histórico de Reajustes
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Base oficial de precificação unitária de sacaria, granel, ensaque, ajudantes e adicional de hora extra (+50%).
          </p>
        </div>

        {/* Year Selector */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
          {([2021, 2022, 2023, 2024, 2025, 2026] as const).map(yr => (
            <button
              key={yr}
              onClick={() => setSelectedYearView(yr)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono transition-all ${
                selectedYearView === yr
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {yr}
            </button>
          ))}
        </div>
      </div>

      {/* Guaranteed Daily Floor Card (Linha 17 da Planilha) */}
      <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent p-5 rounded-2xl border border-amber-500/30 dark:border-amber-500/20 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="text-amber-600 dark:text-amber-400" size={18} />
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                Garantia de Diária Mínima (Linha 17 - Cláusula Contratual de Piso)
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              &quot;Fica garantido ao movimentador de carga o ganho mínimo diário de{' '}
              <strong className="text-slate-950 dark:text-white font-mono">
                {formatCurrency(guaranteedRates.find(r => r.year === selectedYearView)?.dailyRate || 213.25)}
              </strong>{' '}
              no ano base {selectedYearView}&quot;.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-4 py-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-center shadow-xs">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Piso Diário {selectedYearView}</span>
              <span className="text-lg font-black font-mono text-amber-600 dark:text-amber-400">
                {formatCurrency(guaranteedRates.find(r => r.year === selectedYearView)?.dailyRate || 213.25)}
              </span>
            </div>

            <div className="px-4 py-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-center shadow-xs">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Reajuste INPC</span>
              <span className="text-lg font-black font-mono text-emerald-600 dark:text-emerald-400">
                +{guaranteedRates.find(r => r.year === selectedYearView)?.inpcAdjustmentPercent || 7.0}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main 17 Services Price Matrix Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-4 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
            <FileText size={15} className="text-amber-500" />
            Matriz de Preços Unitários por Ano (2021 a 2026)
          </h3>
          <span className="text-xs text-slate-500">17 Serviços Ativos Homologados</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
            <thead className="bg-slate-100/80 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700 font-semibold">
              <tr>
                <th className="py-3 px-3 w-20">Código</th>
                <th className="py-3 px-4 min-w-[280px]">Descrição da Atividade / Serviço</th>
                <th className="py-3 px-2 text-center w-16">Unid.</th>
                <th className="py-3 px-3 text-right font-mono">2021</th>
                <th className="py-3 px-3 text-right font-mono">2022</th>
                <th className="py-3 px-3 text-right font-mono">2023</th>
                <th className="py-3 px-3 text-right font-mono">2024</th>
                <th className="py-3 px-3 text-right font-mono">2025</th>
                <th className="py-3 px-4 text-right font-mono font-bold bg-amber-50/60 dark:bg-amber-950/30 text-amber-900 dark:text-amber-300">
                  2026 (Vigente)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {priceTable.map(srv => (
                <tr key={srv.code} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white">
                    {srv.code}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                    <div>{srv.name}</div>
                    {srv.description && (
                      <div className="text-[10px] text-slate-400 mt-0.5">{srv.description}</div>
                    )}
                  </td>
                  <td className="py-3 px-2 text-center font-mono text-slate-500 font-bold">
                    {srv.unit}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-slate-500">
                    {formatCurrency(srv.prices[2021])}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-slate-500">
                    {formatCurrency(srv.prices[2022])}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-slate-500">
                    {formatCurrency(srv.prices[2023])}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-slate-500">
                    {formatCurrency(srv.prices[2024])}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-slate-500">
                    {formatCurrency(srv.prices[2025])}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-black text-slate-900 dark:text-amber-300 bg-amber-50/30 dark:bg-amber-950/20">
                    {formatCurrency(srv.prices[2026])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reajustes INPC Históricos */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-5 space-y-4">
        <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
          <History size={15} className="text-amber-500" />
          Série Histórica de Reajustes e Índices INPC Aplicados
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          {guaranteedRates.map(r => (
            <div
              key={r.year}
              className={`p-3 rounded-xl border text-center ${
                r.year === 2026
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800'
                  : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700'
              }`}
            >
              <span className="text-[10px] font-bold text-slate-400 uppercase block">Ano {r.year}</span>
              <span className="text-base font-black font-mono text-slate-900 dark:text-white block mt-1">
                {formatCurrency(r.dailyRate)}
              </span>
              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 block mt-0.5">
                +{r.inpcAdjustmentPercent}% INPC
              </span>
              {r.notes && (
                <span className="text-[9px] text-slate-400 block mt-1 truncate">{r.notes}</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

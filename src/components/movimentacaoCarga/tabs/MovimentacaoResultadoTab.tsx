import React, { useState } from 'react';
import {
  Calculator,
  Calendar,
  DollarSign,
  TrendingUp,
  Users,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  Sparkles,
  FileSpreadsheet,
  Layers,
  ArrowUpRight,
  Clock
} from 'lucide-react';
import {
  CargoMovementRecord,
  ServicePriceItem,
  WeeklyCalculationResult
} from '../types';
import {
  formatCurrency,
  formatNumber,
  formatDateBr,
  getWeekDaysRange,
  calculateWeeklyResult
} from '../utils';
import { CURRENT_YEAR, CURRENT_GUARANTEED_DAILY_RATE } from '../mockData';

interface MovimentacaoResultadoTabProps {
  records: CargoMovementRecord[];
  priceTable: ServicePriceItem[];
  guaranteedDailyRate: number;
  onNavigateToTab: (tabKey: string) => void;
  onOpenNewRecordModal: (date?: string) => void;
}

export const MovimentacaoResultadoTab: React.FC<MovimentacaoResultadoTabProps> = ({
  records,
  priceTable,
  guaranteedDailyRate,
  onNavigateToTab,
  onOpenNewRecordModal
}) => {
  // Data de referência para a semana (padrão: data atual)
  const [referenceDate, setReferenceDate] = useState<string>(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  });
  const [includeSaturday, setIncludeSaturday] = useState<boolean>(false);
  const [selectedYear, setSelectedYear] = useState<2021 | 2022 | 2023 | 2024 | 2025 | 2026>(CURRENT_YEAR as any);

  // Calcula dias da semana selecionada
  const weekDays = getWeekDaysRange(referenceDate, includeSaturday);

  // Executa o cálculo consolidado
  const weeklyResult: WeeklyCalculationResult = calculateWeeklyResult(
    records,
    weekDays,
    guaranteedDailyRate,
    priceTable,
    selectedYear
  );

  // Navegação entre semanas (recuar/avançar 7 dias)
  const handlePrevWeek = () => {
    const [y, m, d] = referenceDate.split('-').map(Number);
    const curr = new Date(y, m - 1, d);
    curr.setDate(curr.getDate() - 7);
    const newDate = curr.toISOString().split('T')[0];
    setReferenceDate(newDate);
  };

  const handleNextWeek = () => {
    const [y, m, d] = referenceDate.split('-').map(Number);
    const curr = new Date(y, m - 1, d);
    curr.setDate(curr.getDate() + 7);
    const newDate = curr.toISOString().split('T')[0];
    setReferenceDate(newDate);
  };

  const handleCurrentWeek = () => {
    setReferenceDate('2026-08-25');
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
              GRADE DE APURAÇÃO RESULTADO • F_060
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Cálculo de Produtividade + Piso Garantido
            </span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <Calculator className="text-amber-500" size={20} />
            Apuração Semanal da Mão de Obra de Movimentação
          </h2>
        </div>

        {/* Week Selector Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-1 border border-slate-200 dark:border-slate-700">
            <button
              onClick={handlePrevWeek}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 hover:shadow-xs transition-all"
              title="Semana Anterior"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="px-3 py-1 text-xs font-bold text-slate-800 dark:text-slate-200 font-mono">
              {weeklyResult.weekIdentifier}
            </div>
            <button
              onClick={handleNextWeek}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 hover:shadow-xs transition-all"
              title="Próxima Semana"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <button
            onClick={handleCurrentWeek}
            className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors"
          >
            Semana Vigente
          </button>

          <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
            <input
              type="checkbox"
              checked={includeSaturday}
              onChange={e => setIncludeSaturday(e.target.checked)}
              className="rounded text-amber-500 focus:ring-amber-500"
            />
            <span>Incluir Sábado</span>
          </label>
        </div>
      </div>

      {/* KPI Cards Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total General */}
        <div className="bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 p-5 rounded-2xl shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-950">
              Valor Total da Semana
            </span>
            <DollarSign className="text-amber-950/70" size={20} />
          </div>
          <div className="text-2xl font-black mt-2 font-mono">
            {formatCurrency(weeklyResult.totalGeneralWeekly)}
          </div>
          <div className="text-xs font-semibold text-amber-950/80 mt-1">
            Produção + Complemento de Piso
          </div>
        </div>

        {/* Produção por Volume */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Produção por Volume
            </span>
            <TrendingUp className="text-emerald-500" size={20} />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2 font-mono">
            {formatCurrency(weeklyResult.totalProductionWeekly)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Soma de Peça / Sacaria / Granel
          </div>
        </div>

        {/* Complemento de Diária */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Complemento de Diárias (Piso)
            </span>
            <AlertCircle className="text-indigo-500" size={20} />
          </div>
          <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-2 font-mono">
            {formatCurrency(weeklyResult.totalComplementWeekly)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Garantia de {formatCurrency(guaranteedDailyRate)}/homem-dia
          </div>
        </div>

        {/* Homens-Dia e Volume */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Equipe & Diárias Mapeadas
            </span>
            <Users className="text-amber-500" size={20} />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2 font-mono">
            {weeklyResult.totalWorkersDaysWeekly}{' '}
            <span className="text-xs font-bold text-slate-400">homem-dia</span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {formatNumber(weeklyResult.totalVolumeMovementWeekly)} unid./sacas movimentadas
          </div>
        </div>
      </div>

      {/* Main Weekly Matrix Table (The Excel RESULTADO Grid) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-4 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileSpreadsheet className="text-amber-500" size={16} />
              Grade de Apuração: Serviços × Dias da Semana
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Fórmula automática de SUMIFS alimentada pelo livro REGISTROS e precificada pela tabela {selectedYear}.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onNavigateToTab('email')}
              className="px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 transition-all flex items-center gap-1.5 shadow-xs"
            >
              <Sparkles size={14} />
              Gerar E-mail de Pagamento
            </button>
            <button
              onClick={() => onNavigateToTab('registros')}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Ver Apontamentos (REGISTROS)
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
                <th className="py-3 px-3.5 font-bold min-w-[240px]">Descrição do Serviço / Atividade</th>
                <th className="py-3 px-2 font-bold text-center w-16">Unid.</th>
                <th className="py-3 px-2.5 font-bold text-right w-24">Preço ({selectedYear})</th>
                {weeklyResult.days.map((day, idx) => (
                  <th key={idx} className="py-3 px-3 font-bold text-center min-w-[120px] bg-slate-50/50 dark:bg-slate-800/30">
                    <div className="text-slate-900 dark:text-white font-bold">{day.dayOfWeek}</div>
                    <div className="text-[10px] text-slate-400 font-normal font-mono">{day.formattedDate}</div>
                  </th>
                ))}
                <th className="py-3 px-3 font-bold text-right min-w-[120px] bg-amber-50/40 dark:bg-amber-950/20 text-amber-950 dark:text-amber-300">
                  Total Geral
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {priceTable.map((service, srvIdx) => {
                const unitPrice = service.prices[selectedYear] || 0;
                
                // Total da linha em quantidade e valor
                let lineTotalQty = 0;
                let lineTotalAmount = 0;

                return (
                  <tr key={service.code} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-3.5 font-medium text-slate-900 dark:text-white">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono font-bold text-slate-400">{service.code}</span>
                        <span>{service.name}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-center text-slate-500 font-mono">
                      {service.unit}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono text-slate-700 dark:text-slate-300">
                      {formatCurrency(unitPrice)}
                    </td>

                    {/* Quantidades e valores de cada dia */}
                    {weeklyResult.days.map((day, dIdx) => {
                      const item = day.items.find(i => i.serviceCode === service.code);
                      const qty = item ? item.quantity : 0;
                      const val = item ? item.total : 0;
                      lineTotalQty += qty;
                      lineTotalAmount += val;

                      return (
                        <td key={dIdx} className="py-2 px-3 text-center font-mono">
                          {qty > 0 ? (
                            <div>
                              <span className="font-bold text-slate-900 dark:text-white block">
                                {formatNumber(qty)}
                              </span>
                              <span className="text-[10px] text-slate-400 block">
                                {formatCurrency(val)}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-300 dark:text-slate-700 text-[11px]">—</span>
                          )}
                        </td>
                      );
                    })}

                    {/* Total Acumulado do Serviço */}
                    <td className="py-2.5 px-3 text-right font-mono font-bold bg-amber-50/20 dark:bg-amber-950/10">
                      {lineTotalQty > 0 ? (
                        <div>
                          <span className="text-slate-900 dark:text-white block">{formatNumber(lineTotalQty)} {service.unit}</span>
                          <span className="text-[11px] text-amber-700 dark:text-amber-400 block font-bold">{formatCurrency(lineTotalAmount)}</span>
                        </div>
                      ) : (
                        <span className="text-slate-300 dark:text-slate-700">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {/* LINHA 1 DE TOTAIS: TOTAL PRODUÇÃO (SEM COMPLEMENTO) */}
              <tr className="bg-slate-100/70 dark:bg-slate-800/80 font-bold border-t-2 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white">
                <td colSpan={3} className="py-3 px-3.5 text-right font-bold uppercase text-[11px] tracking-wider text-slate-700 dark:text-slate-300">
                  Total Produção Diária (Sem Complemento)
                </td>
                {weeklyResult.days.map((day, idx) => (
                  <td key={idx} className="py-3 px-3 text-center font-mono font-bold text-slate-900 dark:text-white">
                    {formatCurrency(day.totalProduction)}
                  </td>
                ))}
                <td className="py-3 px-3 text-right font-mono font-black text-slate-900 dark:text-white bg-slate-200/60 dark:bg-slate-700/60">
                  {formatCurrency(weeklyResult.totalProductionWeekly)}
                </td>
              </tr>

              {/* LINHA 2 DE TOTAIS: NÚMERO DE COLABORADORES / DIARISTAS NO DIA */}
              <tr className="bg-slate-50 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 border-t border-slate-200 dark:border-slate-700">
                <td colSpan={3} className="py-2.5 px-3.5 text-right font-semibold text-[11px]">
                  Nº de Colaboradores Alocados (Homens-Dia)
                </td>
                {weeklyResult.days.map((day, idx) => (
                  <td key={idx} className="py-2.5 px-3 text-center font-mono font-bold">
                    <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-[11px]">
                      {day.totalWorkersOnDay} mov.
                    </span>
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right font-mono font-bold bg-slate-100 dark:bg-slate-800">
                  {weeklyResult.totalWorkersDaysWeekly} diárias
                </td>
              </tr>

              {/* LINHA 3 DE TOTAIS: PISO MÍNIMO GARANTIDO */}
              <tr className="bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 border-t border-slate-200 dark:border-slate-700 text-[11px]">
                <td colSpan={3} className="py-2.5 px-3.5 text-right font-semibold">
                  Piso Salarial Garantido ({formatCurrency(guaranteedDailyRate)} × Homens)
                </td>
                {weeklyResult.days.map((day, idx) => (
                  <td key={idx} className="py-2.5 px-3 text-center font-mono">
                    {formatCurrency(day.guaranteedDailyFloor)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right font-mono font-semibold bg-slate-100 dark:bg-slate-800">
                  {formatCurrency(weeklyResult.totalWorkersDaysWeekly * guaranteedDailyRate)}
                </td>
              </tr>

              {/* LINHA 4 DE TOTAIS: COMPLEMENTO DE DIÁRIAS (SE PRODUÇÃO < PISO) */}
              <tr className="bg-indigo-50/60 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-200 font-bold border-t border-indigo-200 dark:border-indigo-900/50">
                <td colSpan={3} className="py-2.5 px-3.5 text-right font-bold uppercase text-[11px] flex items-center justify-end gap-1.5">
                  <AlertCircle size={13} className="text-indigo-600 dark:text-indigo-400 inline" />
                  Complemento de Diárias (Garantia de Piso)
                </td>
                {weeklyResult.days.map((day, idx) => (
                  <td key={idx} className="py-2.5 px-3 text-center font-mono font-bold text-indigo-700 dark:text-indigo-300">
                    {day.dailyComplement > 0 ? (
                      formatCurrency(day.dailyComplement)
                    ) : (
                      <span className="text-slate-400 font-normal">R$ 0,00</span>
                    )}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right font-mono font-black text-indigo-800 dark:text-indigo-300 bg-indigo-100/60 dark:bg-indigo-950/60">
                  {formatCurrency(weeklyResult.totalComplementWeekly)}
                </td>
              </tr>

              {/* LINHA 5 FINAL: VALOR FINAL DO DIA A PAGAR */}
              <tr className="bg-amber-100/90 dark:bg-amber-950/60 text-slate-950 dark:text-amber-100 font-black border-t-2 border-amber-400 dark:border-amber-700 text-xs">
                <td colSpan={3} className="py-3.5 px-3.5 text-right font-black uppercase tracking-wider text-slate-900 dark:text-amber-300">
                  Total Final a Pagar no Dia (Com Complemento)
                </td>
                {weeklyResult.days.map((day, idx) => (
                  <td key={idx} className="py-3.5 px-3 text-center font-mono font-black text-slate-950 dark:text-white">
                    {formatCurrency(day.totalDayAmount)}
                  </td>
                ))}
                <td className="py-3.5 px-3 text-right font-mono font-black text-base text-amber-950 dark:text-amber-300 bg-amber-200/80 dark:bg-amber-900/60">
                  {formatCurrency(weeklyResult.totalGeneralWeekly)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Regra de Negócio & Auditoria do F_060 */}
      <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-2 text-slate-600 dark:text-slate-400">
        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
          <CheckCircle2 size={15} className="text-emerald-500" />
          Mecanismo Híbrido de Remuneração (Produtividade + Piso Salarial Diário):
        </div>
        <p>
          1. <strong>Produção por Volume:</strong> Cada carregamento ou descarregamento é valorizado pela quantidade de sacas, toneladas ou unidades movimentadas multiplicada pela tarifa contratual homologada em Plan1.
        </p>
        <p>
          2. <strong>Garantia de Piso (Linha 17):</strong> Fica garantido aos movimentadores o ganho mínimo diário de <strong>{formatCurrency(guaranteedDailyRate)}</strong> por trabalhador ({selectedYear}). Caso a somatória da produção do dia dividida pela equipe resulte em valor inferior ao piso, o sistema calcula automaticamente a linha de <em>Complemento de Diárias</em> para honrar o valor contratual.
        </p>
      </div>
    </div>
  );
};

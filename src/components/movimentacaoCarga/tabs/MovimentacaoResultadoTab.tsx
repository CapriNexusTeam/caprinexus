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
  FileSpreadsheet,
  Layers,
  Clock,
  Plus,
  ShieldCheck,
  Filter
} from 'lucide-react';
import {
  CargoMovementRecord,
  ServicePriceItem,
  WeeklyCalculationResult
} from '../types';
import {
  formatCurrency,
  formatCurrency4,
  formatNumber,
  formatDateBr,
  getWeekDaysRange,
  calculateWeeklyResult,
  exportWeeklyResultToPdf
} from '../utils';

interface MovimentacaoResultadoTabProps {
  records: CargoMovementRecord[];
  priceTable: ServicePriceItem[];
  activeYear?: number;
  onNavigateToTab: (tabKey: string) => void;
  onOpenNewRecordModal: (date?: string) => void;
}

export const MovimentacaoResultadoTab: React.FC<MovimentacaoResultadoTabProps> = ({
  records,
  priceTable,
  activeYear = 2026,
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
  const [selectedYear, setSelectedYear] = useState<number>(activeYear);
  const [filterOperationalOnly, setFilterOperationalOnly] = useState<boolean>(true);

  // Calcula dias da semana selecionada
  const weekDays = getWeekDaysRange(referenceDate, includeSaturday);

  // Executa o cálculo consolidado semanal oficial
  const weeklyResult: WeeklyCalculationResult = calculateWeeklyResult(
    records,
    weekDays,
    priceTable,
    selectedYear
  );

  // Filtragem de serviços para exibição na grade: 1-14 operacionais ativos vs todos os 17
  const displayedServices = filterOperationalOnly
    ? priceTable.filter(s => s.isOperationalActive !== false)
    : priceTable;

  // Navegação entre semanas (recuar/avançar 7 dias)
  const handlePrevWeek = () => {
    const [y, m, d] = referenceDate.split('-').map(Number);
    const curr = new Date(y, m - 1, d);
    curr.setDate(curr.getDate() - 7);
    setReferenceDate(curr.toISOString().split('T')[0]);
  };

  const handleNextWeek = () => {
    const [y, m, d] = referenceDate.split('-').map(Number);
    const curr = new Date(y, m - 1, d);
    curr.setDate(curr.getDate() + 7);
    setReferenceDate(curr.toISOString().split('T')[0]);
  };

  const handleCurrentWeek = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    setReferenceDate(`${y}-${m}-${day}`);
  };

  const handleExportPdf = () => {
    exportWeeklyResultToPdf(weeklyResult, selectedYear);
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
              GRADE CONSOLIDADA RESULTADO • F_060
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Cálculo Semanal: Produção + Complemento de Piso
            </span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <Calculator className="text-amber-500" size={20} />
            Apuração Semanal da Movimentação de Carga
          </h2>
        </div>

        {/* Week Selector Controls & Export */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Week Selector */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-1 border border-slate-200 dark:border-slate-700">
            <button
              onClick={handlePrevWeek}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-all cursor-pointer"
              title="Semana Anterior"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="px-3 py-1 text-xs font-bold text-slate-800 dark:text-slate-200 font-mono">
              {weeklyResult.weekIdentifier}
            </div>
            <button
              onClick={handleNextWeek}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-all cursor-pointer"
              title="Próxima Semana"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <button
            onClick={handleCurrentWeek}
            className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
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

          <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
            <input
              type="checkbox"
              checked={filterOperationalOnly}
              onChange={e => setFilterOperationalOnly(e.target.checked)}
              className="rounded text-amber-500 focus:ring-amber-500"
            />
            <span>Serviços 1-14 Operacionais</span>
          </label>

          <button
            onClick={handleExportPdf}
            className="px-3.5 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Download size={15} />
            Exportar PDF
          </button>
        </div>
      </div>

      {/* KPI Cards Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Final da Semana */}
        <div className="bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 p-5 rounded-2xl shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-950">
              Valor Final da Semana (Seg a Sex)
            </span>
            <DollarSign className="text-amber-950/70" size={20} />
          </div>
          <div className="text-2xl font-black mt-2 font-mono">
            {formatCurrency(weeklyResult.totalGeneralWeekly)}
          </div>
          <div className="text-xs font-semibold text-amber-950/80 mt-1">
            Produção + Complemento de Diária
          </div>
        </div>

        {/* Produção por Volume */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Produção por Volume (Peça)
            </span>
            <TrendingUp className="text-emerald-500" size={20} />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2 font-mono">
            {formatCurrency(weeklyResult.totalProductionWeekly)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Soma de custo_dia de todos os serviços
          </div>
        </div>

        {/* Complemento de Diária */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Complemento de Diária (Piso)
            </span>
            <AlertCircle className="text-indigo-500" size={20} />
          </div>
          <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-2 font-mono">
            {formatCurrency(weeklyResult.totalComplementWeekly)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono">
            Base: {formatCurrency4(weeklyResult.days[0]?.valorDiariaMovimentador || 213.2475)}/diária
          </div>
        </div>

        {/* Homens-Dia e Volume */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Equipe & Volume Movimentado
            </span>
            <Users className="text-amber-500" size={20} />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2 font-mono">
            {weeklyResult.totalWorkersDaysWeekly}{' '}
            <span className="text-xs font-bold text-slate-400">homens-dia</span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono">
            {formatNumber(weeklyResult.totalVolumeMovementWeekly)} unid./sacas no período
          </div>
        </div>
      </div>

      {/* Main Weekly Matrix Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-4 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileSpreadsheet className="text-amber-500" size={16} />
              Consolidação Semanal: Serviços × Dias da Semana
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Valores unitários provenientes automaticamente do Motor de Reajuste ({selectedYear}).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onOpenNewRecordModal()}
              className="px-3 py-1.5 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Plus size={14} />
              Novo Lançamento
            </button>
            <button
              onClick={() => onNavigateToTab('registros')}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Ver Apontamentos (REGISTROS)
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
                <th className="py-3 px-2.5 font-bold text-center w-12">Nº</th>
                <th className="py-3 px-3.5 font-bold min-w-[260px]">Descrição do Serviço / Atividade</th>
                <th className="py-3 px-2 font-bold text-center w-14">Unid.</th>
                <th className="py-3 px-2.5 font-bold text-right w-24">Unit. ({selectedYear})</th>
                {weeklyResult.days.map((day, idx) => (
                  <th key={idx} className="py-3 px-3 font-bold text-center min-w-[125px] bg-slate-50/50 dark:bg-slate-800/30">
                    <div className="text-slate-900 dark:text-white font-bold">{day.dayOfWeek}</div>
                    <div className="text-[10px] text-slate-400 font-normal font-mono">{day.formattedDate}</div>
                  </th>
                ))}
                <th className="py-3 px-3 font-bold text-right min-w-[125px] bg-amber-50/40 dark:bg-amber-950/20 text-amber-950 dark:text-amber-300">
                  Total Geral
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {displayedServices.map((service) => {
                const unitPrice = service.prices[selectedYear] || 0;
                let lineTotalQty = 0;
                let lineTotalAmount = 0;

                return (
                  <tr key={service.name} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-2.5 text-center font-mono font-bold text-slate-400">
                      {service.operationalNumber || service.code}
                    </td>
                    <td className="py-2.5 px-3.5 font-medium text-slate-900 dark:text-white">
                      <div className="flex items-center gap-1.5">
                        <span>{service.name}</span>
                        {service.is50Percent && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                            +50%
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-center text-slate-500 font-mono font-bold">
                      {service.unit}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono text-slate-700 dark:text-slate-300">
                      {formatCurrency4(unitPrice)}
                    </td>

                    {/* Quantidades e valores de cada dia */}
                    {weeklyResult.days.map((day, dIdx) => {
                      const item = day.items.find(i => i.serviceName.trim().toLowerCase() === service.name.trim().toLowerCase());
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
                          <span className="text-slate-900 dark:text-white block">
                            {formatNumber(lineTotalQty)} {service.unit}
                          </span>
                          <span className="text-[11px] text-amber-700 dark:text-amber-400 block font-bold">
                            {formatCurrency(lineTotalAmount)}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-300 dark:text-slate-700">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {/* LINHA 1 DE TOTAIS: TOTAL PRODUÇÃO (SEM COMPLEMENTO) */}
              <tr className="bg-slate-100/80 dark:bg-slate-800/80 font-bold border-t-2 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white">
                <td colSpan={4} className="py-3 px-3.5 text-right font-bold uppercase text-[11px] tracking-wider text-slate-700 dark:text-slate-300">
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

              {/* LINHA 2 DE TOTAIS: NÚMERO DE COLABORADORES NÃO-DIARISTA (MAIOR DO DIA) */}
              <tr className="bg-slate-50 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 border-t border-slate-200 dark:border-slate-700 text-[11px]">
                <td colSpan={4} className="py-2.5 px-3.5 text-right font-semibold">
                  Nº Colaboradores Fora Diária (Maior Nº de Movimentadores do Dia)
                </td>
                {weeklyResult.days.map((day, idx) => (
                  <td key={idx} className="py-2.5 px-3 text-center font-mono font-bold">
                    <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
                      {day.nColaboradoresForaDiaria} homem(ns)
                    </span>
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-400">
                  —
                </td>
              </tr>

              {/* LINHA 3 DE TOTAIS: CUSTO BASE ELEGÍVEL (SERVIÇOS CHEIOS) */}
              <tr className="bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 border-t border-slate-200 dark:border-slate-700 text-[11px]">
                <td colSpan={4} className="py-2.5 px-3.5 text-right font-semibold">
                  Custo Base Elegível (Serviços Cheios: Remoção, Descarga, Emalar, Ensaque, Embarque, Granel)
                </td>
                {weeklyResult.days.map((day, idx) => (
                  <td key={idx} className="py-2.5 px-3 text-center font-mono">
                    {formatCurrency(day.custoBaseElegivel)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right font-mono font-semibold bg-slate-100 dark:bg-slate-800 text-slate-400">
                  —
                </td>
              </tr>

              {/* LINHA 4 DE TOTAIS: COMPLEMENTO DE DIÁRIA */}
              <tr className="bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 font-bold border-t border-indigo-200 dark:border-indigo-900/60">
                <td colSpan={4} className="py-2.5 px-3.5 text-right font-bold uppercase text-[11px] flex items-center justify-end gap-1.5">
                  <AlertCircle size={13} className="text-indigo-600 dark:text-indigo-400 inline" />
                  Complemento de Diária (Garantia de Piso Movimentador)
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
                <td className="py-2.5 px-3 text-right font-mono font-black text-indigo-800 dark:text-indigo-300 bg-indigo-100/70 dark:bg-indigo-950/70">
                  {formatCurrency(weeklyResult.totalComplementWeekly)}
                </td>
              </tr>

              {/* LINHA 5 FINAL: VALOR FINAL DO DIA */}
              <tr className="bg-amber-100/90 dark:bg-amber-950/60 text-slate-950 dark:text-amber-100 font-black border-t-2 border-amber-400 dark:border-amber-700 text-xs">
                <td colSpan={4} className="py-3.5 px-3.5 text-right font-black uppercase tracking-wider text-slate-900 dark:text-amber-300">
                  Valor Final do Dia a Pagar (Produção + Complemento)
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

      {/* Regra de Negócio Documentada */}
      <div className="bg-slate-50 dark:bg-slate-800/40 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs space-y-2.5 text-slate-600 dark:text-slate-400">
        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
          <CheckCircle2 size={16} className="text-emerald-500" />
          Fórmulas Oficiais da Grade RESULTADO (F_060):
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] pt-1">
          <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
            <span className="font-bold text-slate-800 dark:text-slate-200 block mb-1">1. Custo por Serviço e Dia:</span>
            <code>custo_dia = qtd_dia * valor_unitario_vigente</code>
            <p className="text-slate-500 mt-1">Onde qtd_dia é a soma das quantidades do dia (ou colaboradores para diaristas).</p>
          </div>
          <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
            <span className="font-bold text-slate-800 dark:text-slate-200 block mb-1">2. Complemento de Diária:</span>
            <code>MAX(0; n_colaboradores_fora_diaria * valor_diaria_movimentador - custo_base_elegivel)</code>
            <p className="text-slate-500 mt-1">Garantia diária automática para a equipe de movimentação baseada na tarifa do movimentador.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

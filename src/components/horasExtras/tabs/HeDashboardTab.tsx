import React, { useMemo } from 'react';
import { OvertimeRecord, HeTab, DOCUMENT_CODE } from '../types';
import { formatMinutesToHHMM, calculateMinutes } from '../mockData';
import { 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Users, 
  ArrowRight,
  ShieldCheck,
  Calculator,
  CalendarClock,
  Sparkles,
  FileSpreadsheet
} from 'lucide-react';

interface HeDashboardTabProps {
  records: OvertimeRecord[];
  onNavigateToTab: (tab: HeTab) => void;
}

export const HeDashboardTab: React.FC<HeDashboardTabProps> = ({
  records,
  onNavigateToTab,
}) => {
  // Helper seguro para obter a duração do registro baseando-se estritamente em horaInicio e horaFim
  const getRecordMinutes = (r: OvertimeRecord): number => {
    if (typeof r.totalHeMinutos === 'number' && r.totalHeMinutos > 0) {
      return r.totalHeMinutos;
    }
    return calculateMinutes(r.horaInicio, r.horaFim);
  };

  // REGRA OFICIAL CA-04: A Dashboard de Horas Extras considera ESTRITAMENTE os registros pendentes de validação
  const pendingRecords = useMemo(() => {
    return records.filter(r => !r.validadoRh);
  }, [records]);

  // Contagem de pendências
  const totalPendingCount = pendingRecords.length;

  // Total de Minutos e Horas Pendentes
  const totalPendingMinutes = useMemo(() => {
    return pendingRecords.reduce((acc, r) => acc + getRecordMinutes(r), 0);
  }, [pendingRecords]);

  const totalPendingHHMM = useMemo(() => {
    return formatMinutesToHHMM(totalPendingMinutes);
  }, [totalPendingMinutes]);

  const totalPendingHoursDecimal = useMemo(() => {
    return (totalPendingMinutes / 60).toFixed(1);
  }, [totalPendingMinutes]);

  // Colaboradores distintos com pendências
  const pendingCollaborators = useMemo(() => {
    return Array.from(new Set(pendingRecords.map(r => r.colaborador.trim()).filter(Boolean)));
  }, [pendingRecords]);

  const pendingCollaboratorsCount = pendingCollaborators.length;

  // Média de Horas Pendentes por Colaborador
  const mediaMinutosPendentes = useMemo(() => {
    if (pendingCollaboratorsCount === 0) return 0;
    return Math.round(totalPendingMinutes / pendingCollaboratorsCount);
  }, [totalPendingMinutes, pendingCollaboratorsCount]);

  const mediaHorasPendentesFormatado = useMemo(() => {
    return formatMinutesToHHMM(mediaMinutosPendentes);
  }, [mediaMinutosPendentes]);

  // Apontamento Pendente Mais Antigo e Mais Recente (para priorização do RH)
  const pendingDateStats = useMemo(() => {
    if (pendingRecords.length === 0) return { oldest: '—', newest: '—' };
    const dates = pendingRecords.map(r => r.data).filter(Boolean).sort();
    const oldest = dates[0] ? dates[0].split('-').reverse().join('/') : '—';
    const newest = dates[dates.length - 1] ? dates[dates.length - 1].split('-').reverse().join('/') : '—';
    return { oldest, newest };
  }, [pendingRecords]);

  // Agrupamento Analítico de Pendências por Colaborador
  const collaboratorPendingSummaries = useMemo(() => {
    const map = new Map<string, { count: number; minutes: number }>();

    pendingRecords.forEach(r => {
      const colab = r.colaborador.trim();
      if (!colab) return;
      const rMinutes = getRecordMinutes(r);
      const current = map.get(colab) || { count: 0, minutes: 0 };
      map.set(colab, {
        count: current.count + 1,
        minutes: current.minutes + rMinutes
      });
    });

    const list: Array<{
      colaborador: string;
      qtdRegistros: number;
      totalMinutos: number;
      totalFormatado: string;
      mediaPorRegistro: string;
    }> = [];

    map.forEach((val, colab) => {
      const mediaMin = Math.round(val.minutes / (val.count || 1));
      list.push({
        colaborador: colab,
        qtdRegistros: val.count,
        totalMinutos: val.minutes,
        totalFormatado: formatMinutesToHHMM(val.minutes),
        mediaPorRegistro: formatMinutesToHHMM(mediaMin),
      });
    });

    return list.sort((a, b) => b.totalMinutos - a.totalMinutos);
  }, [pendingRecords]);

  // Máximo para escala do gráfico de pendências
  const maxMinutesInChart = useMemo(() => {
    if (collaboratorPendingSummaries.length === 0) return 60;
    return Math.max(...collaboratorPendingSummaries.map(s => s.totalMinutos), 60);
  }, [collaboratorPendingSummaries]);

  // Total Histórico de Registros Validados (preservados)
  const validatedHistoryCount = useMemo(() => {
    return records.filter(r => r.validadoRh).length;
  }, [records]);

  // Caso não existam pendências (100% dos registros validados)
  if (totalPendingCount === 0) {
    return (
      <div className="py-16 px-6 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs animate-fade-in space-y-4">
        <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-md shadow-emerald-500/10">
          <CheckCircle2 size={36} />
        </div>
        <div>
          <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-wide">
            Nenhuma Hora Extra Pendente de Validação
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1 leading-relaxed">
            Todos os apontamentos de horas extras estão devidamente homologados e em dia com o setor de Recursos Humanos (RH).
          </p>
        </div>

        {validatedHistoryCount > 0 && (
          <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            {validatedHistoryCount} apontamento(s) histórico(s) validados disponíveis para consulta e exportação.
          </p>
        )}

        <div className="pt-2">
          <button
            type="button"
            onClick={() => onNavigateToTab('registro_he')}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-md shadow-indigo-600/20 transition cursor-pointer inline-flex items-center gap-2"
          >
            <FileSpreadsheet size={15} />
            <span>Consultar Histórico de Horas Extras</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Card de Pendências em Linha Sólido e Elegante */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-amber-500 text-white rounded-xl shadow-xs shrink-0">
            <AlertCircle size={22} className="stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Painel de Pendências de Validação (RH)
              </h4>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-500 text-white shadow-xs">
                {totalPendingCount} {totalPendingCount === 1 ? 'pendência' : 'pendências'}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Existem <strong>{totalPendingCount} apontamento(s)</strong> somando <strong>{totalPendingHHMM}</strong> aguardando conferência e homologação.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigateToTab('registro_he')}
          className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-2 transition-colors cursor-pointer shrink-0"
        >
          <span>Visualizar e Validar Registros</span>
          <ArrowRight size={14} />
        </button>
      </div>

      {/* Indicadores Principais com Cores Sólidas e Elegantes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {/* KPI 1: Lançamentos Pendentes */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-amber-500" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Lançamentos Pendentes
            </span>
            <div className="p-1.5 rounded-xl bg-amber-500 text-white shadow-xs">
              <AlertCircle size={15} />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-amber-600 dark:text-amber-400">
              {totalPendingCount}
            </span>
            <span className="text-[11px] font-medium text-slate-400">
              {totalPendingCount === 1 ? 'registro' : 'registros'}
            </span>
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-medium">
            Aguardando aprovação
          </p>
        </div>

        {/* KPI 2: Total de Horas Pendentes */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-indigo-600" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Horas Pendentes
            </span>
            <div className="p-1.5 rounded-xl bg-indigo-600 text-white shadow-xs">
              <Clock size={15} />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-black text-indigo-700 dark:text-indigo-400">
              {totalPendingHHMM}
            </span>
            <span className="text-[11px] font-medium text-slate-400">
              ({totalPendingHoursDecimal}h)
            </span>
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-medium">
            Volume de horas a validar
          </p>
        </div>

        {/* KPI 3: Colaboradores com Pendências */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-sky-600" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Colaboradores
            </span>
            <div className="p-1.5 rounded-xl bg-sky-600 text-white shadow-xs">
              <Users size={15} />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-sky-700 dark:text-sky-400">
              {pendingCollaboratorsCount}
            </span>
            <span className="text-[11px] font-medium text-slate-400">
              {pendingCollaboratorsCount === 1 ? 'colaborador' : 'colaboradores'}
            </span>
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-medium">
            Com apontamento pendente
          </p>
        </div>

        {/* KPI 4: Média Pendente / Colaborador */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-purple-600" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Média / Colab.
            </span>
            <div className="p-1.5 rounded-xl bg-purple-600 text-white shadow-xs">
              <Calculator size={15} />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-black text-purple-700 dark:text-purple-400">
              {mediaHorasPendentesFormatado}
            </span>
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-medium">
            Média de horas pendentes
          </p>
        </div>

        {/* KPI 5: Apontamento Mais Antigo */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-rose-600" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Pendente Mais Antigo
            </span>
            <div className="p-1.5 rounded-xl bg-rose-600 text-white shadow-xs">
              <CalendarClock size={15} />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-xl font-mono font-bold text-rose-700 dark:text-rose-400">
              {pendingDateStats.oldest}
            </span>
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-medium">
            Maior tempo de espera
          </p>
        </div>

        {/* KPI 6: Apontamento Mais Recente */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-600" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Pendente Mais Recente
            </span>
            <div className="p-1.5 rounded-xl bg-emerald-600 text-white shadow-xs">
              <Clock size={15} />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-xl font-mono font-bold text-emerald-700 dark:text-emerald-400">
              {pendingDateStats.newest}
            </span>
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-medium">
            Último registro inserido
          </p>
        </div>
      </div>

      {/* Seção Analítica de Pendências: Tabela + Gráfico Proporcional */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Tabela de Colaboradores com Pendências */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <span>Colaboradores com Horas Extras Pendentes</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 font-bold">
                    {collaboratorPendingSummaries.length} Colaborador(es)
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Visualização restrita aos colaboradores com apontamentos aguardando validação do RH.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase text-[10px]">
                    <th className="py-2.5 px-3">Colaborador</th>
                    <th className="py-2.5 px-3 text-center">Apontamentos</th>
                    <th className="py-2.5 px-3 text-right">Total Pendente (h:mm)</th>
                    <th className="py-2.5 px-3 text-right">Média / Reg.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {collaboratorPendingSummaries.map((item) => (
                    <tr 
                      key={item.colaborador}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100">
                        {item.colaborador}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 font-bold text-[11px]">
                          {item.qtdRegistros} pendente(s)
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-indigo-700 dark:text-indigo-400">
                        {item.totalFormatado}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-500 dark:text-slate-400">
                        {item.mediaPorRegistro}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-300 dark:border-slate-700 font-bold text-slate-900 dark:text-slate-100 bg-slate-50/60 dark:bg-slate-800/40">
                    <td className="py-2.5 px-3">Total Pendente:</td>
                    <td className="py-2.5 px-3 text-center text-amber-600 dark:text-amber-400">{totalPendingCount}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-indigo-700 dark:text-indigo-400">{totalPendingHHMM}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-500 dark:text-slate-400">—</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              Registros históricos validados preservados na aba Registros: <strong>{validatedHistoryCount}</strong>
            </span>
            <button
              type="button"
              onClick={() => onNavigateToTab('registro_he')}
              className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Validar na Tabela de Registros</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </div>

        {/* Gráfico de Barras Proporcionais de Horas Pendentes */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <span>Horas Pendentes por Colaborador</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Proporção de horas aguardando homologação do RH.
                </p>
              </div>
            </div>

            <div className="space-y-3.5 my-2">
              {collaboratorPendingSummaries.map((item) => {
                const percentage = Math.min(100, Math.round((item.totalMinutos / maxMinutesInChart) * 100));
                const hoursDec = (item.totalMinutos / 60).toFixed(1);
                return (
                  <div key={item.colaborador} className="space-y-1">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[200px]" title={item.colaborador}>
                        {item.colaborador}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {hoursDec}h
                        </span>
                        <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                          {item.totalFormatado}
                        </span>
                      </div>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                      <div 
                        className="bg-amber-500 dark:bg-amber-400 h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(percentage, 8)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 p-3 bg-amber-50/50 dark:bg-amber-950/30 rounded-xl border border-amber-200/60 dark:border-amber-900/40 text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-2">
            <span className="text-base">📌</span>
            <span className="font-medium">
              Ao validar um lançamento, ele é automaticamente retirado dos cálculos de pendência e arquivado no histórico da aba <strong>Registro de Horas Extras</strong>.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

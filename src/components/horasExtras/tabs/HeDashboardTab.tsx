import React, { useMemo } from 'react';
import { OvertimeRecord, CollaboratorSummary, HeTab, DOCUMENT_CODE } from '../types';
import { formatMinutesToHHMM, calculateMinutes } from '../mockData';
import { 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Users, 
  TrendingUp, 
  FileSpreadsheet, 
  ArrowRight,
  ShieldCheck,
  Percent,
  Calculator
} from 'lucide-react';

interface HeDashboardTabProps {
  records: OvertimeRecord[];
  onNavigateToTab: (tab: HeTab) => void;
}

export const HeDashboardTab: React.FC<HeDashboardTabProps> = ({
  records,
  onNavigateToTab,
}) => {
  // Total de Registros
  const totalRecords = records.length;

  // Pendentes (Validado RH = FALSE)
  const pendingRecords = useMemo(() => {
    return records.filter(r => !r.validadoRh);
  }, [records]);

  // Validados (Validado RH = TRUE)
  const validatedRecords = useMemo(() => {
    return records.filter(r => r.validadoRh);
  }, [records]);

  // Helper seguro para obter a duração do registro baseando-se estritamente em horaInicio e horaFim
  const getRecordMinutes = (r: OvertimeRecord): number => {
    if (typeof r.totalHeMinutos === 'number' && r.totalHeMinutos > 0) {
      return r.totalHeMinutos;
    }
    return calculateMinutes(r.horaInicio, r.horaFim);
  };

  // Total Geral de Minutos e Horas
  const totalAllMinutes = useMemo(() => {
    return records.reduce((acc, r) => acc + getRecordMinutes(r), 0);
  }, [records]);

  const totalAllHHMM = useMemo(() => {
    return formatMinutesToHHMM(totalAllMinutes);
  }, [totalAllMinutes]);

  const totalAllHoursDecimal = useMemo(() => {
    return (totalAllMinutes / 60).toFixed(1);
  }, [totalAllMinutes]);

  // Total de Horas Pendentes
  const totalPendingMinutes = useMemo(() => {
    return pendingRecords.reduce((acc, r) => acc + getRecordMinutes(r), 0);
  }, [pendingRecords]);

  const totalPendingHHMM = useMemo(() => {
    return formatMinutesToHHMM(totalPendingMinutes);
  }, [totalPendingMinutes]);

  // Total de Horas Validadas
  const totalValidatedMinutes = useMemo(() => {
    return validatedRecords.reduce((acc, r) => acc + getRecordMinutes(r), 0);
  }, [validatedRecords]);

  const totalValidatedHHMM = useMemo(() => {
    return formatMinutesToHHMM(totalValidatedMinutes);
  }, [totalValidatedMinutes]);

  // % de Validação
  const percentualValidacao = useMemo(() => {
    if (totalRecords === 0) return 0;
    return Math.round((validatedRecords.length / totalRecords) * 100);
  }, [totalRecords, validatedRecords.length]);

  // Média de Horas por Colaborador
  const uniqueCollaboratorsCount = useMemo(() => {
    return new Set(records.map(r => r.colaborador.trim()).filter(Boolean)).size;
  }, [records]);

  const mediaMinutosPorColaborador = useMemo(() => {
    if (uniqueCollaboratorsCount === 0) return 0;
    return Math.round(totalAllMinutes / uniqueCollaboratorsCount);
  }, [totalAllMinutes, uniqueCollaboratorsCount]);

  const mediaHorasPorColaboradorFormatado = useMemo(() => {
    return formatMinutesToHHMM(mediaMinutosPorColaborador);
  }, [mediaMinutosPorColaborador]);

  // Agrupamento Analítico por Colaborador
  const collaboratorSummaries = useMemo<CollaboratorSummary[]>(() => {
    const map = new Map<string, { count: number; pendingCount: number; validatedCount: number; minutes: number }>();

    records.forEach(r => {
      const colab = r.colaborador.trim();
      if (!colab) return;
      const rMinutes = getRecordMinutes(r);
      const current = map.get(colab) || { count: 0, pendingCount: 0, validatedCount: 0, minutes: 0 };
      map.set(colab, {
        count: current.count + 1,
        pendingCount: current.pendingCount + (r.validadoRh ? 0 : 1),
        validatedCount: current.validatedCount + (r.validadoRh ? 1 : 0),
        minutes: current.minutes + rMinutes
      });
    });

    const list: CollaboratorSummary[] = [];
    map.forEach((val, colab) => {
      const mediaMin = Math.round(val.minutes / (val.count || 1));
      list.push({
        colaborador: colab,
        qtdRegistros: val.count,
        totalMinutos: val.minutes,
        totalFormatado: formatMinutesToHHMM(val.minutes),
        mediaPorRegistro: formatMinutesToHHMM(mediaMin),
        pendingCount: val.pendingCount,
        validatedCount: val.validatedCount,
      });
    });

    return list.sort((a, b) => {
      // Prioridade máxima: colaboradores com horas extras pendentes de validação aparecem primeiro
      const pendDiff = (b.pendingCount || 0) - (a.pendingCount || 0);
      if (pendDiff !== 0) return pendDiff;
      return b.totalMinutos - a.totalMinutos;
    });
  }, [records]);

  // Máximo para escala do gráfico
  const maxMinutesInChart = useMemo(() => {
    if (collaboratorSummaries.length === 0) return 60;
    return Math.max(...collaboratorSummaries.map(s => s.totalMinutos), 60);
  }, [collaboratorSummaries]);

  if (totalRecords === 0) {
    return (
      <div className="py-16 px-6 text-center rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 shadow-xs animate-reveal-down">
        <Clock size={44} className="mx-auto text-indigo-500/50 dark:text-indigo-400/50 mb-3" />
        <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
          Nenhum apontamento de horas extras cadastrado no sistema.
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1 mb-5">
          Para visualizar os indicadores analíticos do painel, realize o primeiro apontamento na aba de registros.
        </p>
        <button
          type="button"
          onClick={() => onNavigateToTab('registro_he')}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-xs font-bold rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer shadow-xs"
        >
          <FileSpreadsheet size={15} />
          <span>Acessar Registro de Horas Extras</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-reveal-down">
      {/* Banner de Destaque para Lançamentos Pendentes de Homologação */}
      {pendingRecords.length > 0 && (
        <div className="bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-transparent border-l-4 border-l-amber-500 border-y border-r border-amber-500/20 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-500 text-white rounded-lg shadow-xs">
              <AlertCircle size={20} />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <span>Lançamentos Pendentes de Homologação</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-white shadow-xs">
                  {pendingRecords.length} pendente(s)
                </span>
              </h4>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                Existem <strong>{pendingRecords.length} apontamentos</strong> somando <strong>{totalPendingHHMM}</strong> aguardando validação do Recursos Humanos (RH).
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateToTab('registro_he')}
            className="px-4 py-2 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white text-xs font-bold rounded-lg shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <span>Visualizar e Validar Registros</span>
            <ArrowRight size={14} />
          </button>
        </div>
      )}

      {/* 6 KPIs Analíticos Obrigatórios */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {/* KPI 1: Total de Horas Extras */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Horas Extras
            </span>
            <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <Clock size={16} />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-black text-indigo-950 dark:text-indigo-100">
              {totalAllHHMM}
            </span>
            <span className="text-[11px] font-medium text-slate-400">
              ({totalAllHoursDecimal}h)
            </span>
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
            Volume geral acumulado
          </p>
        </div>

        {/* KPI 2: Total de Registros */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Registros
            </span>
            <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              <FileSpreadsheet size={16} />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              {totalRecords}
            </span>
            <span className="text-[11px] font-medium text-slate-400">
              lançamentos
            </span>
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
            Apontamentos registrados
          </p>
        </div>

        {/* KPI 3: Pendentes */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Pendentes RH
            </span>
            <div className={`p-1.5 rounded-lg ${pendingRecords.length > 0 ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400' : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'}`}>
              <AlertCircle size={16} />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              {pendingRecords.length}
            </span>
            <span className="text-[11px] font-medium text-slate-400">
              ({totalPendingHHMM})
            </span>
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
            Aguardando validação
          </p>
        </div>

        {/* KPI 4: Validados */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Validados RH
            </span>
            <div className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck size={16} />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              {validatedRecords.length}
            </span>
            <span className="text-[11px] font-medium text-slate-400">
              ({totalValidatedHHMM})
            </span>
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
            Conferidos e homologados
          </p>
        </div>

        {/* KPI 5: % de Validação */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              % Validação
            </span>
            <div className="p-1.5 rounded-lg bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400">
              <Percent size={16} />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              {percentualValidacao}%
            </span>
            <span className="text-[11px] font-medium text-slate-400">
              concluído
            </span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden mt-2">
            <div 
              className="bg-teal-600 dark:bg-teal-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${percentualValidacao}%` }}
            />
          </div>
        </div>

        {/* KPI 6: Média por Colaborador */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Média / Colab.
            </span>
            <div className="p-1.5 rounded-lg bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
              <Calculator size={16} />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-extrabold text-slate-900 dark:text-slate-100">
              {mediaHorasPorColaboradorFormatado}
            </span>
            <span className="text-[11px] font-medium text-slate-400">
              ({uniqueCollaboratorsCount} colab.)
            </span>
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
            Média de horas apontadas
          </p>
        </div>
      </div>

      {/* Seção Analítica Principal: Tabela Resumo + Gráfico */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Coluna Esquerda: Tabela Resumo por Colaborador (Sem coluna Ação RH) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <span>Indicadores por Colaborador</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                    {collaboratorSummaries.length} Colaborador(es)
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Consolidação em tempo real dos apontamentos registrados no sistema.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase text-[10px]">
                    <th className="py-2.5 px-3">Colaborador</th>
                    <th className="py-2.5 px-3 text-center">Registros</th>
                    <th className="py-2.5 px-3 text-center">Status RH</th>
                    <th className="py-2.5 px-3 text-right">Total HE (h:mm)</th>
                    <th className="py-2.5 px-3 text-right">Média / Reg.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {collaboratorSummaries.map((item) => (
                    <tr 
                      key={item.colaborador}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100">
                        {item.colaborador}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[11px]">
                          {item.qtdRegistros}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {(item.pendingCount || 0) > 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 font-bold text-[10px] border border-amber-300 dark:border-amber-800/60 inline-flex items-center gap-1">
                            <AlertCircle size={10} />
                            <span>{item.pendingCount} pendente(s)</span>
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 font-semibold text-[10px] border border-emerald-200 dark:border-emerald-800/40 inline-flex items-center gap-1">
                            <ShieldCheck size={10} />
                            <span>100% Homologado</span>
                          </span>
                        )}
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
                    <td className="py-2.5 px-3">Total Consolidado:</td>
                    <td className="py-2.5 px-3 text-center">{totalRecords}</td>
                    <td className="py-2.5 px-3 text-center">
                      {pendingRecords.length > 0 ? (
                        <span className="text-amber-600 dark:text-amber-400 font-bold">{pendingRecords.length} pendentes</span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">100% validado</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-indigo-700 dark:text-indigo-400">{totalAllHHMM}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-500 dark:text-slate-400">—</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              Pendentes de validação: <strong>{pendingRecords.length}</strong>
            </span>
            <button
              type="button"
              onClick={() => onNavigateToTab('registro_he')}
              className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Ir para Tabela de Registros</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </div>

        {/* Coluna Direita: Gráfico de Distribuição por Colaborador */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <span>Distribuição de Horas por Colaborador</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Volume proporcional de horas extras acumuladas.
                </p>
              </div>
            </div>

            <div className="space-y-3.5 my-2">
              {collaboratorSummaries.map((item) => {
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
                        <span className="font-mono font-bold text-indigo-700 dark:text-indigo-400">
                          {item.totalFormatado}
                        </span>
                      </div>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                      <div 
                        className="bg-indigo-600 dark:bg-indigo-500 h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(percentage, 6)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700/60 text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-2">
            <span className="text-base">📌</span>
            <span className="italic font-medium">
              Para validar horas extras, acesse a aba <strong>Registro de Horas Extras</strong>, selecione os registros e clique em "Validar pelo RH".
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

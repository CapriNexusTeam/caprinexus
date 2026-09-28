import React, { useState, useMemo } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Users,
  AlertTriangle,
  Layers,
  Building2,
  CheckCircle2
} from 'lucide-react';
import { FeriasRecord } from '../types';

interface CalendarioFeriasTabProps {
  ferias: FeriasRecord[];
}

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

export const CalendarioFeriasTab: React.FC<CalendarioFeriasTabProps> = ({ ferias }) => {
  // Calendar viewed month and year (Default Feb 2026 as in the spreadsheet)
  const [currentYear, setCurrentYear] = useState<number>(2026);
  const [currentMonthIndex, setCurrentMonthIndex] = useState<number>(1); // 1 = February
  const [selectedSetor, setSelectedSetor] = useState<string>('TODOS');

  // Days in selected month
  const daysInMonth = useMemo(() => {
    const date = new Date(currentYear, currentMonthIndex + 1, 0);
    return date.getDate();
  }, [currentYear, currentMonthIndex]);

  const daysArray = useMemo(() => {
    return Array.from({ length: daysInMonth }, (_, i) => i + 1);
  }, [daysInMonth]);

  // Helpers to check if a collaborator is on vacation on day D
  const isColabOnVacation = (record: FeriasRecord, day: number) => {
    if (!record.inicioFerias) return false;
    const start = new Date(record.inicioFerias);
    const end = new Date(start);
    end.setDate(end.getDate() + (record.diasGozados || 20));

    const checkDate = new Date(currentYear, currentMonthIndex, day);
    return checkDate >= start && checkDate <= end;
  };

  const filteredFerias = useMemo(() => {
    return ferias.filter(f => {
      if (selectedSetor !== 'TODOS' && f.setor !== selectedSetor) return false;
      return true;
    });
  }, [ferias, selectedSetor]);

  // Check overlaps: for each day, count how many people in each sector are on vacation
  const overlapsByDay = useMemo(() => {
    const map: Record<number, Record<string, number>> = {};
    daysArray.forEach(d => {
      map[d] = {};
      ferias.forEach(f => {
        if (isColabOnVacation(f, d)) {
          map[d][f.setor] = (map[d][f.setor] || 0) + 1;
        }
      });
    });
    return map;
  }, [daysArray, ferias, currentYear, currentMonthIndex]);

  const prevMonth = () => {
    if (currentMonthIndex === 0) {
      setCurrentMonthIndex(11);
      setCurrentYear(y => y - 1);
    } else {
      setCurrentMonthIndex(m => m - 1);
    }
  };

  const nextMonth = () => {
    if (currentMonthIndex === 11) {
      setCurrentMonthIndex(0);
      setCurrentYear(y => y + 1);
    } else {
      setCurrentMonthIndex(m => m + 1);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar Navigation */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
              GRADE VISUAL DIA A DIA
            </span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <Calendar className="text-amber-500" size={20} />
            Calendário Mensal de Cobertura de Turno (Armazém)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Grade corrida dia a dia para identificar sobreposições de férias entre colaboradores do mesmo setor e planejar coberturas de turno.
          </p>
        </div>

        {/* Month Navigator & Setor Filter */}
        <div className="flex items-center gap-3">
          <select
            value={selectedSetor}
            onChange={e => setSelectedSetor(e.target.value)}
            className="p-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-semibold"
          >
            <option value="TODOS">Todos os Setores</option>
            <option value="Armazém">Armazém</option>
            <option value="Rebenefício">Rebenefício</option>
            <option value="Expedição">Expedição</option>
            <option value="Recebimento">Recebimento</option>
            <option value="Manutenção">Manutenção</option>
            <option value="Embalagem">Embalagem</option>
          </select>

          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <button
              onClick={prevMonth}
              className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors text-slate-700 dark:text-slate-300"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="px-3 font-mono font-bold text-xs text-slate-900 dark:text-white min-w-[130px] text-center">
              {MONTH_NAMES[currentMonthIndex]} {currentYear}
            </span>
            <button
              onClick={nextMonth}
              className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors text-slate-700 dark:text-slate-300"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Grid Canvas Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                <th className="p-2.5 min-w-[180px] sticky left-0 bg-slate-100 dark:bg-slate-800 z-10">
                  Colaborador / Setor
                </th>
                {daysArray.map(d => {
                  const dayDate = new Date(currentYear, currentMonthIndex, d);
                  const isWeekend = dayDate.getDay() === 0 || dayDate.getDay() === 6;
                  return (
                    <th
                      key={d}
                      className={`p-1.5 text-center min-w-[28px] font-mono text-[10px] border-l border-slate-200 dark:border-slate-700 ${
                        isWeekend ? 'bg-slate-200/60 dark:bg-slate-800/80 text-slate-400' : ''
                      }`}
                    >
                      <div>{d}</div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-medium">
              {filteredFerias.map(row => {
                const isPending = row.status === 'A Definir' || !row.inicioFerias;

                return (
                  <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="p-2.5 font-bold text-slate-900 dark:text-white sticky left-0 bg-white dark:bg-slate-900 z-10 border-r border-slate-200 dark:border-slate-800">
                      <div className="truncate max-w-[160px]">{row.colaborador}</div>
                      <div className="text-[10px] text-slate-400 font-normal">{row.setor}</div>
                    </td>

                    {daysArray.map(d => {
                      const onVac = isColabOnVacation(row, d);
                      const dayDate = new Date(currentYear, currentMonthIndex, d);
                      const isWeekend = dayDate.getDay() === 0 || dayDate.getDay() === 6;

                      return (
                        <td
                          key={d}
                          className={`p-0.5 text-center border-l border-slate-100 dark:border-slate-800 ${
                            isWeekend ? 'bg-slate-50 dark:bg-slate-900/40' : ''
                          }`}
                        >
                          {onVac ? (
                            <div
                              className="h-6 w-full rounded bg-amber-500 text-slate-950 font-black font-mono text-[10px] flex items-center justify-center shadow-2xs"
                              title={`${row.colaborador} em férias (${d} de ${MONTH_NAMES[currentMonthIndex]})`}
                            >
                              {d}
                            </div>
                          ) : (
                            <span className="text-slate-300 dark:text-slate-700 text-[9px]">-</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Legend & Advice */}
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800 flex-wrap gap-3">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <div className="w-4 h-4 bg-amber-500 rounded text-[9px] font-black text-slate-950 flex items-center justify-center">
              15
            </div>
            <span>Dia em gozo de férias</span>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="w-4 h-4 bg-slate-200 dark:bg-slate-700 rounded"></div>
            <span>Finais de semana (Sábado/Domingo)</span>
          </div>
        </div>

        <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
          💡 Dica: Evite agendar férias de 2 colaboradores chave do mesmo setor no mesmo período.
        </div>
      </div>
    </div>
  );
};

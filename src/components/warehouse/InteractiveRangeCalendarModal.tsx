import React, { useState, useMemo, useEffect } from 'react';
import { ProductionEntry } from '../../types';
import { 
  X, 
  Calendar, 
  CalendarRange, 
  ChevronLeft, 
  ChevronRight, 
  Check, 
  RotateCcw,
  Clock,
  Layers,
  Sparkles
} from 'lucide-react';

interface InteractiveRangeCalendarModalProps {
  isOpen: boolean;
  onClose: () => void;
  startDate: string;
  endDate: string;
  onApply: (start: string, end: string) => void;
  entries: ProductionEntry[];
}

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

const WEEK_DAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export const InteractiveRangeCalendarModal: React.FC<InteractiveRangeCalendarModalProps> = ({
  isOpen,
  onClose,
  startDate,
  endDate,
  onApply,
  entries,
}) => {
  const getSafeIso = (d: Date = new Date()): string => {
    const yr = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const da = String(d.getDate()).padStart(2, '0');
    return `${yr}-${mo}-${da}`;
  };

  const [draftStart, setDraftStart] = useState<string>(startDate || getSafeIso());
  const [draftEnd, setDraftEnd] = useState<string>(endDate || getSafeIso());

  // Visualização do calendário (Mês e Ano ativos)
  const [viewDate, setViewDate] = useState<Date>(() => {
    const base = startDate || endDate || getSafeIso();
    const [y, m, d] = base.split('-').map(Number);
    return new Date(y, m - 1, d || 1, 12, 0, 0);
  });

  // Sincroniza rascunho toda vez que o modal é aberto ou quando as props mudam
  useEffect(() => {
    if (isOpen) {
      const s = startDate || getSafeIso();
      const e = endDate || getSafeIso();
      setDraftStart(s);
      setDraftEnd(e);
      const base = s || e;
      const [y, m, d] = base.split('-').map(Number);
      setViewDate(new Date(y, (m || 1) - 1, d || 1, 12, 0, 0));
    }
  }, [isOpen, startDate, endDate]);

  const viewYear = viewDate.getFullYear();
  const viewMonth = viewDate.getMonth();

  // Dias com lançamentos cadastrados no sistema para exibir indicadores visuais
  const daysWithEntries = useMemo(() => {
    const set = new Set<string>();
    entries.forEach(e => {
      if (e.data) set.add(e.data);
    });
    return set;
  }, [entries]);

  // Volume total e dias apurados no período rascunho
  const sortedDraft = useMemo(() => {
    if (!draftStart && !draftEnd) return { start: '', end: '', days: 0, sacas: 0 };
    const s = draftStart || draftEnd;
    const e = draftEnd || draftStart;
    const [realStart, realEnd] = s <= e ? [s, e] : [e, s];

    const dtStart = new Date(realStart + 'T12:00:00');
    const dtEnd = new Date(realEnd + 'T12:00:00');
    const diffTime = Math.abs(dtEnd.getTime() - dtStart.getTime());
    const days = Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;

    let sacas = 0;
    entries.forEach(entry => {
      if (entry.data && entry.data >= realStart && entry.data <= realEnd) {
        sacas += Number(entry.qtddSacas) || 0;
      }
    });

    return {
      start: realStart,
      end: realEnd,
      days,
      sacas: Math.round(sacas),
    };
  }, [draftStart, draftEnd, entries]);

  if (!isOpen) return null;

  // Navegação de mês
  const handlePrevMonth = () => {
    setViewDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1, 12, 0, 0));
  };

  const handleNextMonth = () => {
    setViewDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1, 12, 0, 0));
  };

  // Clique em um dia do calendário
  const handleDayClick = (dateStr: string) => {
    if (!draftStart || (draftStart && draftEnd)) {
      setDraftStart(dateStr);
      setDraftEnd('');
    } else {
      if (dateStr < draftStart) {
        setDraftStart(dateStr);
      } else {
        setDraftEnd(dateStr);
      }
    }
  };

  // Presets rápidos
  const applyPresetHoje = () => {
    const today = getSafeIso();
    setDraftStart(today);
    setDraftEnd(today);
    const [y, m, d] = today.split('-').map(Number);
    setViewDate(new Date(y, m - 1, d, 12, 0, 0));
  };

  const applyPresetUltimosDias = (qtdDias: number) => {
    const dEnd = new Date();
    const dStart = new Date();
    dStart.setDate(dEnd.getDate() - (qtdDias - 1));
    const sStr = getSafeIso(dStart);
    const eStr = getSafeIso(dEnd);
    setDraftStart(sStr);
    setDraftEnd(eStr);
    setViewDate(new Date(dEnd.getFullYear(), dEnd.getMonth(), 1, 12, 0, 0));
  };

  const applyPresetMesAtual = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const dStart = new Date(y, m, 1, 12, 0, 0);
    const dEnd = new Date(y, m + 1, 0, 12, 0, 0);
    const format = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    setDraftStart(format(dStart));
    setDraftEnd(format(dEnd));
    setViewDate(dStart);
  };

  const applyPresetMesAnterior = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() - 1;
    const dStart = new Date(y, m, 1, 12, 0, 0);
    const dEnd = new Date(y, m + 1, 0, 12, 0, 0);
    const format = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    setDraftStart(format(dStart));
    setDraftEnd(format(dEnd));
    setViewDate(dStart);
  };

  const handleLimpar = () => {
    setDraftStart('');
    setDraftEnd('');
  };

  const handleConfirm = () => {
    if (sortedDraft.start && sortedDraft.end) {
      onApply(sortedDraft.start, sortedDraft.end);
      onClose();
    } else if (sortedDraft.start) {
      onApply(sortedDraft.start, sortedDraft.start);
      onClose();
    }
  };

  // Construção dos dias da grade do mês
  const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay();
  const totalDaysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const prevMonthTotalDays = new Date(viewYear, viewMonth, 0).getDate();

  const calendarCells = [];

  // Dias do mês anterior (padding)
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    const dayNum = prevMonthTotalDays - i;
    const prevM = viewMonth === 0 ? 12 : viewMonth;
    const prevY = viewMonth === 0 ? viewYear - 1 : viewYear;
    const dateStr = `${prevY}-${String(prevM).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    calendarCells.push({
      dateStr,
      dayNum,
      isCurrentMonth: false,
    });
  }

  // Dias do mês atual
  for (let d = 1; d <= totalDaysInMonth; d++) {
    const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    calendarCells.push({
      dateStr,
      dayNum: d,
      isCurrentMonth: true,
    });
  }

  // Dias do próximo mês (padding até fechar semanas completas)
  const remainingCells = 42 - calendarCells.length;
  for (let d = 1; d <= remainingCells && calendarCells.length < 42; d++) {
    const nextM = viewMonth === 11 ? 1 : viewMonth + 2;
    const nextY = viewMonth === 11 ? viewYear + 1 : viewYear;
    const dateStr = `${nextY}-${String(nextM).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    calendarCells.push({
      dateStr,
      dayNum: d,
      isCurrentMonth: false,
    });
  }

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[92vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Cabeçalho do Modal */}
        <div className="p-4 sm:p-5 border-b border-slate-800 bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <CalendarRange size={20} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-white uppercase tracking-wide flex items-center gap-2">
                Selecionar Período de Movimentação
              </h3>
              <p className="text-xs text-slate-400">
                Escolha o intervalo de datas no calendário ou utilize os atalhos rápidos
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            title="Fechar Calendário"
          >
            <X size={18} />
          </button>
        </div>

        {/* Barra de Presets Rápidos */}
        <div className="p-3 bg-slate-950/60 border-b border-slate-800 flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-bold uppercase text-slate-400 px-1 flex items-center gap-1">
            <Sparkles size={11} className="text-emerald-400" /> Atalhos:
          </span>
          <button
            type="button"
            onClick={applyPresetHoje}
            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800 hover:bg-emerald-600 text-slate-200 hover:text-white transition-all cursor-pointer border border-slate-700"
          >
            Hoje
          </button>
          <button
            type="button"
            onClick={() => applyPresetUltimosDias(7)}
            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800 hover:bg-emerald-600 text-slate-200 hover:text-white transition-all cursor-pointer border border-slate-700"
          >
            Últimos 7 dias
          </button>
          <button
            type="button"
            onClick={() => applyPresetUltimosDias(15)}
            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800 hover:bg-emerald-600 text-slate-200 hover:text-white transition-all cursor-pointer border border-slate-700"
          >
            Últimos 15 dias
          </button>
          <button
            type="button"
            onClick={() => applyPresetUltimosDias(30)}
            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800 hover:bg-emerald-600 text-slate-200 hover:text-white transition-all cursor-pointer border border-slate-700"
          >
            Últimos 30 dias
          </button>
          <button
            type="button"
            onClick={applyPresetMesAtual}
            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800 hover:bg-emerald-600 text-slate-200 hover:text-white transition-all cursor-pointer border border-slate-700"
          >
            Mês Atual
          </button>
          <button
            type="button"
            onClick={applyPresetMesAnterior}
            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800 hover:bg-emerald-600 text-slate-200 hover:text-white transition-all cursor-pointer border border-slate-700"
          >
            Mês Anterior
          </button>
          <button
            type="button"
            onClick={handleLimpar}
            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-900 hover:bg-rose-950/80 text-rose-300 transition-all cursor-pointer border border-rose-800/60 ml-auto flex items-center gap-1"
          >
            <RotateCcw size={10} /> Limpar
          </button>
        </div>

        {/* Inputs de Data Inicial e Data Final com Resumo */}
        <div className="p-4 bg-slate-900 border-b border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
              Data Inicial
            </label>
            <input
              type="date"
              value={draftStart}
              onChange={e => setDraftStart(e.target.value)}
              className="w-full bg-slate-900 text-emerald-300 font-mono font-bold text-xs p-1.5 rounded-lg border border-slate-700 outline-none focus:border-emerald-500 [color-scheme:dark]"
            />
          </div>

          <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
              Data Final
            </label>
            <input
              type="date"
              value={draftEnd}
              onChange={e => setDraftEnd(e.target.value)}
              className="w-full bg-slate-900 text-emerald-300 font-mono font-bold text-xs p-1.5 rounded-lg border border-slate-700 outline-none focus:border-emerald-500 [color-scheme:dark]"
            />
          </div>
        </div>

        {/* Resumo do Período Atualmente Selecionado */}
        {sortedDraft.start && sortedDraft.end && (
          <div className="px-4 py-2 bg-emerald-950/40 border-b border-emerald-800/40 flex flex-wrap items-center justify-between text-xs font-mono">
            <span className="text-emerald-300 flex items-center gap-1.5 font-bold">
              <Calendar size={13} className="text-emerald-400" />
              {sortedDraft.start.split('-').reverse().join('/')} até {sortedDraft.end.split('-').reverse().join('/')}
              <span className="text-slate-400 font-normal">({sortedDraft.days} dia{sortedDraft.days > 1 ? 's' : ''})</span>
            </span>
            <span className="text-emerald-200 font-bold">
              Volume no intervalo: {sortedDraft.sacas.toLocaleString('pt-BR')} sc ({((sortedDraft.sacas * 60)).toLocaleString('pt-BR')} kg)
            </span>
          </div>
        )}

        {/* Calendário Interativo Visual */}
        <div className="p-4 flex-1 overflow-y-auto space-y-3">
          {/* Navegação de Mês e Ano */}
          <div className="flex items-center justify-between bg-slate-950/80 p-2 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Mês Anterior"
            >
              <ChevronLeft size={16} />
            </button>

            <span className="text-xs sm:text-sm font-black text-white uppercase tracking-wider font-mono">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>

            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Próximo Mês"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Grade dos Dias da Semana */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEK_DAYS.map(day => (
              <span key={day} className="text-[10px] font-black uppercase text-slate-400 py-1 font-mono">
                {day}
              </span>
            ))}
          </div>

          {/* Grade de Dias do Mês */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {calendarCells.map(cell => {
              const { dateStr, dayNum, isCurrentMonth } = cell;
              const hasEntries = daysWithEntries.has(dateStr);

              const isStart = draftStart === dateStr;
              const isEnd = draftEnd === dateStr;
              const isSingleDay = isStart && isEnd;
              const isInRange = draftStart && draftEnd && dateStr >= sortedDraft.start && dateStr <= sortedDraft.end;

              let cellStyle = 'text-slate-300 hover:bg-slate-800/80 hover:text-white';
              if (!isCurrentMonth) {
                cellStyle = 'text-slate-600 hover:bg-slate-800/40';
              }

              if (isInRange) {
                if (isStart && isEnd) {
                  cellStyle = 'bg-emerald-600 text-white font-black rounded-lg shadow-md';
                } else if (isStart) {
                  cellStyle = 'bg-emerald-600 text-white font-black rounded-l-lg shadow-sm';
                } else if (isEnd) {
                  cellStyle = 'bg-emerald-600 text-white font-black rounded-r-lg shadow-sm';
                } else {
                  cellStyle = 'bg-emerald-500/20 text-emerald-200 font-bold';
                }
              }

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => handleDayClick(dateStr)}
                  className={`h-9 flex flex-col items-center justify-center rounded-sm transition-all cursor-pointer relative text-xs font-mono ${cellStyle}`}
                  title={`${dateStr.split('-').reverse().join('/')}${hasEntries ? ' (Possui movimentações)' : ''}`}
                >
                  <span className="leading-none">{dayNum}</span>
                  {hasEntries && (
                    <span 
                      className={`w-1 h-1 rounded-full mt-0.5 ${
                        isStart || isEnd ? 'bg-white' : 'bg-emerald-400'
                      }`} 
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Rodapé com Ações */}
        <div className="p-3.5 sm:p-4 border-t border-slate-800 bg-slate-950 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-5 py-2 rounded-xl text-xs font-black text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 shadow-md transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Check size={14} />
            Aplicar Período
          </button>
        </div>
      </div>
    </div>
  );
};

// src/components/common/OutlookCalendar/OutlookCalendarView.tsx
// Componente de Calendário Empresarial no Estilo Microsoft Outlook (Outlook 365 / Web)

import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Clock,
  MapPin,
  User,
  Check,
  Filter,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  CalendarDays,
  CalendarRange,
  Calendar as DayIcon,
  Edit3,
  Trash2,
  ExternalLink,
  ChevronDown
} from 'lucide-react';
import {
  OutlookCalendarEvent,
  OutlookCalendarCategory,
  OutlookCalendarViewMode,
  OutlookCalendarViewProps
} from './types';

// Feriados Nacionais e Municipais/Estaduais de Ourinhos/SP (inclui 09/07 e 13/12)
export const getOurinhosHoliday = (dateStr: string): string | null => {
  if (!dateStr || typeof dateStr !== 'string' || !dateStr.includes('-')) return null;
  const parts = dateStr.split('-');
  if (parts.length !== 3) return null;
  const monthDay = `${parts[1]}-${parts[2]}`;

  const fixedHolidays: Record<string, string> = {
    '01-01': 'Ano Novo',
    '04-21': 'Tiradentes',
    '05-01': 'Dia do Trabalho',
    '07-09': 'Rev. Constitucionalista (SP)',
    '09-07': 'Independência do Brasil',
    '10-12': 'N. Sra. Aparecida',
    '11-02': 'Finados',
    '11-15': 'Proclamação da República',
    '11-20': 'Consciência Negra',
    '12-13': 'Aniversário de Ourinhos (Padroeiro)',
    '12-25': 'Natal',
  };

  if (fixedHolidays[monthDay]) {
    return fixedHolidays[monthDay];
  }

  // Feriados Móveis 2025/2026/2027
  const mobileHolidays: Record<string, string> = {
    '2025-03-03': 'Carnaval',
    '2025-03-04': 'Carnaval',
    '2025-04-18': 'Sexta-feira Santa',
    '2025-06-19': 'Corpus Christi',
    '2026-02-16': 'Carnaval',
    '2026-02-17': 'Carnaval',
    '2026-04-03': 'Sexta-feira Santa',
    '2026-06-04': 'Corpus Christi',
    '2027-02-08': 'Carnaval',
    '2027-02-09': 'Carnaval',
    '2027-03-26': 'Sexta-feira Santa',
    '2027-05-27': 'Corpus Christi',
  };

  return mobileHolidays[dateStr] || null;
};

export const OutlookCalendarView: React.FC<OutlookCalendarViewProps> = ({
  events,
  categories,
  title,
  subtitle,
  onNewEvent,
  onEventClick,
  onEventEdit,
  onEventDelete,
  customActionRenderer,
  initialDate,
  initialViewMode = 'month',
  allowedModes = ['month', 'week', 'day'],
  emptyMessage = 'Nenhum agendamento encontrado para o período selecionado.'
}) => {
  // Estado de Navegação e Data Ativa
  const [activeDate, setActiveDate] = useState<Date>(() => initialDate || new Date());
  const [miniCalDate, setMiniCalDate] = useState<Date>(() => initialDate || new Date());
  const [viewMode, setViewMode] = useState<OutlookCalendarViewMode>(initialViewMode);
  const [searchTerm, setSearchTerm] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // Categorias Selecionadas (Filtro por Checkbox)
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<Set<string>>(() => {
    return new Set(categories.map(c => c.id));
  });

  // Evento selecionado para Modal / Popover de Detalhes
  const [selectedEvent, setSelectedEvent] = useState<OutlookCalendarEvent | null>(null);

  // Dia expandido no modo Mês (quando clica em "+X mais")
  const [expandedDayDate, setExpandedDayDate] = useState<string | null>(null);

  // Hoje no formato YYYY-MM-DD
  const todayStr = useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }, []);

  const activeDateStr = useMemo(() => {
    const y = activeDate.getFullYear();
    const m = String(activeDate.getMonth() + 1).padStart(2, '0');
    const day = String(activeDate.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }, [activeDate]);

  // Sincronizar mini-calendário quando a data ativa muda
  useEffect(() => {
    setMiniCalDate(new Date(activeDate.getFullYear(), activeDate.getMonth(), 1));
  }, [activeDate]);

  // Map rápido de categorias por ID
  const categoryMap = useMemo(() => {
    const map = new Map<string, OutlookCalendarCategory>();
    categories.forEach(cat => map.set(cat.id, cat));
    return map;
  }, [categories]);

  // Toggle de Categoria
  const toggleCategory = (categoryId: string) => {
    setSelectedCategoryIds(prev => {
      const next = new Set(prev);
      if (next.has(categoryId)) {
        if (next.size > 1) next.delete(categoryId);
      } else {
        next.add(categoryId);
      }
      return next;
    });
  };

  const toggleAllCategories = () => {
    if (selectedCategoryIds.size === categories.length) {
      if (categories.length > 0) {
        setSelectedCategoryIds(new Set([categories[0].id]));
      }
    } else {
      setSelectedCategoryIds(new Set(categories.map(c => c.id)));
    }
  };

  // Filtragem de Eventos
  const filteredEvents = useMemo(() => {
    return events.filter(evt => {
      // Filtro de categoria
      if (!selectedCategoryIds.has(evt.categoryId)) return false;

      // Filtro de busca
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchesTitle = evt.title?.toLowerCase().includes(q);
        const matchesSubtitle = evt.subtitle?.toLowerCase().includes(q);
        const matchesLocation = evt.location?.toLowerCase().includes(q);
        const matchesResponsible = evt.responsible?.toLowerCase().includes(q);
        const matchesCategory = evt.categoryLabel?.toLowerCase().includes(q);
        return matchesTitle || matchesSubtitle || matchesLocation || matchesResponsible || matchesCategory;
      }

      return true;
    });
  }, [events, selectedCategoryIds, searchTerm]);

  // Agrupamento de Eventos por Data (YYYY-MM-DD)
  const eventsByDate = useMemo(() => {
    const map = new Map<string, OutlookCalendarEvent[]>();
    filteredEvents.forEach(evt => {
      const dateKey = evt.date;
      if (!map.has(dateKey)) {
        map.set(dateKey, []);
      }
      map.get(dateKey)!.push(evt);
    });

    // Ordenar eventos do dia por horário
    map.forEach(list => {
      list.sort((a, b) => (a.startTime || '00:00').localeCompare(b.startTime || '00:00'));
    });

    return map;
  }, [filteredEvents]);

  // Navegação de Período (Hoje, Anterior, Próximo)
  const handleGoToday = () => {
    setActiveDate(new Date());
  };

  const handlePrev = () => {
    setActiveDate(prev => {
      const next = new Date(prev);
      if (viewMode === 'year') {
        next.setFullYear(next.getFullYear() - 1);
      } else if (viewMode === 'month') {
        next.setMonth(next.getMonth() - 1);
      } else if (viewMode === 'week') {
        next.setDate(next.getDate() - 7);
      } else {
        next.setDate(next.getDate() - 1);
      }
      return next;
    });
  };

  const handleNext = () => {
    setActiveDate(prev => {
      const next = new Date(prev);
      if (viewMode === 'year') {
        next.setFullYear(next.getFullYear() + 1);
      } else if (viewMode === 'month') {
        next.setMonth(next.getMonth() + 1);
      } else if (viewMode === 'week') {
        next.setDate(next.getDate() + 7);
      } else {
        next.setDate(next.getDate() + 1);
      }
      return next;
    });
  };

  // Nomes e Constantes em Português
  const MONTH_NAMES = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const WEEKDAY_NAMES_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const WEEKDAY_NAMES_FULL = [
    'Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira',
    'Quinta-feira', 'Sexta-feira', 'Sábado'
  ];

  const periodTitle = useMemo(() => {
    const year = activeDate.getFullYear();
    const monthName = MONTH_NAMES[activeDate.getMonth()];

    if (viewMode === 'year') {
      return `Ano de ${year}`;
    }

    if (viewMode === 'month') {
      return `${monthName} de ${year}`;
    }

    if (viewMode === 'week') {
      const startOfWeek = new Date(activeDate);
      startOfWeek.setDate(activeDate.getDate() - activeDate.getDay());
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);

      const startDay = startOfWeek.getDate();
      const endDay = endOfWeek.getDate();
      const startMonth = MONTH_NAMES[startOfWeek.getMonth()];
      const endMonth = MONTH_NAMES[endOfWeek.getMonth()];

      if (startOfWeek.getMonth() === endOfWeek.getMonth()) {
        return `${startDay} - ${endDay} de ${startMonth} de ${year}`;
      }
      return `${startDay} de ${startMonth} - ${endDay} de ${endMonth} de ${year}`;
    }

    // Modo Dia
    const day = activeDate.getDate();
    const weekday = WEEKDAY_NAMES_FULL[activeDate.getDay()];
    return `${weekday}, ${day} de ${monthName} de ${year}`;
  }, [activeDate, viewMode]);

  // Grade de Dias do Mês (Visão Mês)
  const monthGridDays = useMemo(() => {
    const year = activeDate.getFullYear();
    const month = activeDate.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const days: Array<{ dayNumber: number; dateStr: string; isCurrentMonth: boolean }> = [];

    // Dias do mês anterior para preencher a primeira semana
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const day = daysInPrevMonth - i;
      const prevMonth = month === 0 ? 11 : month - 1;
      const prevYear = month === 0 ? year - 1 : year;
      const dateStr = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      days.push({ dayNumber: day, dateStr, isCurrentMonth: false });
    }

    // Dias do mês atual
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      days.push({ dayNumber: day, dateStr, isCurrentMonth: true });
    }

    // Dias do próximo mês para completar grade (35 ou 42 células)
    const targetLength = days.length > 35 ? 42 : 35;
    const remaining = targetLength - days.length;
    for (let day = 1; day <= remaining; day++) {
      const nextMonth = month === 11 ? 0 : month + 1;
      const nextYear = month === 11 ? year + 1 : year;
      const dateStr = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      days.push({ dayNumber: day, dateStr, isCurrentMonth: false });
    }

    return days;
  }, [activeDate]);

  // Grade de Dias da Semana (Visão Semana)
  const weekDays = useMemo(() => {
    const days: Array<{ dayNumber: number; weekdayName: string; dateStr: string; isToday: boolean; date: Date }> = [];
    const startOfWeek = new Date(activeDate);
    startOfWeek.setDate(activeDate.getDate() - activeDate.getDay());

    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dateStr = `${y}-${m}-${day}`;

      days.push({
        dayNumber: d.getDate(),
        weekdayName: WEEKDAY_NAMES_SHORT[i],
        dateStr,
        isToday: dateStr === todayStr,
        date: d
      });
    }

    return days;
  }, [activeDate, todayStr]);

  // Horas para visão Semana e Dia (06:00 às 22:00)
  const timeSlots = useMemo(() => {
    const slots: string[] = [];
    for (let h = 6; h <= 21; h++) {
      slots.push(`${String(h).padStart(2, '0')}:00`);
    }
    return slots;
  }, []);

  // Mini-calendário da barra lateral
  const miniCalDays = useMemo(() => {
    const year = miniCalDate.getFullYear();
    const month = miniCalDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrev = new Date(year, month, 0).getDate();

    const days: Array<{ dayNumber: number; dateStr: string; isCurrentMonth: boolean }> = [];

    for (let i = firstDay - 1; i >= 0; i--) {
      const day = daysInPrev - i;
      const m = month === 0 ? 11 : month - 1;
      const y = month === 0 ? year - 1 : year;
      days.push({
        dayNumber: day,
        dateStr: `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        isCurrentMonth: false
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      days.push({
        dayNumber: day,
        dateStr: `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        isCurrentMonth: true
      });
    }

    const remaining = (7 - (days.length % 7)) % 7;
    for (let day = 1; day <= remaining; day++) {
      const m = month === 11 ? 0 : month + 1;
      const y = month === 11 ? year + 1 : year;
      days.push({
        dayNumber: day,
        dateStr: `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        isCurrentMonth: false
      });
    }

    return days;
  }, [miniCalDate]);

  // Eventos da Data Ativa (para exibir na lista da sidebar)
  const activeDateEvents = useMemo(() => {
    return eventsByDate.get(activeDateStr) || [];
  }, [eventsByDate, activeDateStr]);

  // Renderizador de Badge de Evento Estilo Outlook Pill
  const renderEventPill = (evt: OutlookCalendarEvent, isCompact = false) => {
    const cat = categoryMap.get(evt.categoryId);
    const bgClass = cat?.bgClass || 'bg-blue-50 dark:bg-blue-950/40';
    const borderClass = cat?.borderClass || 'border-l-blue-600 dark:border-l-blue-400';
    const textClass = cat?.textClass || 'text-blue-950 dark:text-blue-100';

    return (
      <div
        key={evt.id}
        onClick={(e) => {
          e.stopPropagation();
          if (onEventClick) {
            onEventClick(evt);
          } else {
            setSelectedEvent(evt);
          }
        }}
        className={`group relative text-left border-l-4 rounded-r px-2 py-1 transition-all cursor-pointer shadow-2xs hover:shadow-sm hover:brightness-95 dark:hover:brightness-110 select-none ${bgClass} ${borderClass} ${textClass}`}
        title={`${evt.title} ${evt.startTime ? `(${evt.startTime})` : ''}`}
      >
        <div className="flex items-center justify-between gap-1">
          <span className="font-bold text-[11px] truncate flex items-center gap-1">
            {evt.startTime && (
              <span className="opacity-75 text-[10px] font-mono shrink-0">
                {evt.startTime}
              </span>
            )}
            <span className="truncate">{evt.title}</span>
          </span>

          {evt.statusBadge && (
            <span
              className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full shrink-0 ${
                evt.statusBadge.variant === 'success'
                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                  : evt.statusBadge.variant === 'warning'
                  ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                  : evt.statusBadge.variant === 'danger'
                  ? 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {evt.statusBadge.text}
            </span>
          )}
        </div>

        {!isCompact && evt.subtitle && (
          <div className="text-[10px] opacity-80 truncate mt-0.5">
            {evt.subtitle}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden flex flex-col min-h-[720px]">
      
      {/* 1. HEADER DO CALENDÁRIO ESTILO OUTLOOK */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3 select-none">
        
        {/* Lado Esquerdo: Toggle Sidebar, Botão Hoje, Navegador e Título */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsSidebarOpen(prev => !prev)}
            className="p-1.5 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-md transition cursor-pointer"
            title={isSidebarOpen ? 'Recolher painel lateral' : 'Expandir painel lateral'}
          >
            {isSidebarOpen ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
          </button>

          <button
            type="button"
            onClick={handleGoToday}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-750 rounded-md shadow-2xs transition cursor-pointer"
          >
            Hoje
          </button>

          <div className="flex items-center bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md shadow-2xs overflow-hidden">
            <button
              type="button"
              onClick={handlePrev}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
              title="Período anterior"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="w-[1px] h-4 bg-slate-200 dark:bg-slate-700" />
            <button
              type="button"
              onClick={handleNext}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
              title="Próximo período"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight ml-1 flex items-center gap-2">
            <span>{periodTitle}</span>
            <select
              value={activeDate.getFullYear()}
              onChange={(e) => {
                const newYear = parseInt(e.target.value, 10);
                setActiveDate(new Date(newYear, activeDate.getMonth(), 1));
              }}
              className="text-xs font-bold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-2 py-0.5 text-slate-800 dark:text-slate-200 cursor-pointer shadow-2xs hover:border-blue-500"
              title="Selecione o ano para navegação instantânea"
            >
              {[2024, 2025, 2026, 2027].map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </h2>
        </div>

        {/* Lado Direito: Seletor de Visão (Mês, Semana, Dia), Busca e Botão Novo */}
        <div className="flex items-center gap-2.5 flex-wrap">
          
          {/* Campo de Busca Rápida */}
          <div className="relative w-48 sm:w-56">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Pesquisar no calendário..."
              className="w-full text-xs pl-8 pr-6 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Seletor Segmentado Mês / Ano / Semana / Dia (Estilo Microsoft 365) */}
          <div className="bg-slate-200/70 dark:bg-slate-800 p-0.5 rounded-lg flex items-center border border-slate-300 dark:border-slate-700 text-xs font-semibold">
            {allowedModes.includes('month') && (
              <button
                type="button"
                onClick={() => setViewMode('month')}
                className={`px-3 py-1 rounded-md transition cursor-pointer flex items-center gap-1.5 ${
                  viewMode === 'month'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <CalendarDays size={14} />
                <span>Mês</span>
              </button>
            )}

            {allowedModes.includes('year') && (
              <button
                type="button"
                onClick={() => setViewMode('year')}
                className={`px-3 py-1 rounded-md transition cursor-pointer flex items-center gap-1.5 ${
                  viewMode === 'year'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <CalendarRange size={14} />
                <span>Ano</span>
              </button>
            )}

            {allowedModes.includes('week') && (
              <button
                type="button"
                onClick={() => setViewMode('week')}
                className={`px-3 py-1 rounded-md transition cursor-pointer flex items-center gap-1.5 ${
                  viewMode === 'week'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <CalendarRange size={14} />
                <span>Semana</span>
              </button>
            )}

            {allowedModes.includes('day') && (
              <button
                type="button"
                onClick={() => setViewMode('day')}
                className={`px-3 py-1 rounded-md transition cursor-pointer flex items-center gap-1.5 ${
                  viewMode === 'day'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <DayIcon size={14} />
                <span>Dia</span>
              </button>
            )}
          </div>

          {/* Botão Novo Evento */}
          {onNewEvent && (
            <button
              type="button"
              onClick={onNewEvent}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              <Plus size={14} />
              <span>Novo Agendamento</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. CORPO PRINCIPAL (SIDEBAR + ÁREA DE CALENDÁRIO) */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* SIDEBAR RETRÁTIL DO OUTLOOK */}
        {isSidebarOpen && (
          <aside className="w-64 sm:w-72 border-r border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 p-4 flex flex-col gap-5 overflow-y-auto shrink-0 select-none">
            
            {/* MINI-CALENDÁRIO */}
            <div className="bg-white dark:bg-slate-850 p-3 rounded-lg border border-slate-200 dark:border-slate-750 shadow-2xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {MONTH_NAMES[miniCalDate.getMonth()]} {miniCalDate.getFullYear()}
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => setMiniCalDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
                    className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded cursor-pointer"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMiniCalDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
                    className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded cursor-pointer"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>

              {/* Cabeçalho dias da semana mini */}
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-400 dark:text-slate-500 mb-1">
                {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => (
                  <div key={i}>{d}</div>
                ))}
              </div>

              {/* Grade de dias mini */}
              <div className="grid grid-cols-7 gap-1 text-center text-xs">
                {miniCalDays.map((cell, idx) => {
                  const isSelected = cell.dateStr === activeDateStr;
                  const isToday = cell.dateStr === todayStr;
                  const hasEvents = eventsByDate.has(cell.dateStr);

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        const [y, m, d] = (cell?.dateStr && typeof cell.dateStr === 'string' && cell.dateStr.includes('-'))
                          ? cell.dateStr.split('-').map(Number)
                          : [new Date().getFullYear(), new Date().getMonth() + 1, 1];
                        setActiveDate(new Date(y, m - 1, d));
                      }}
                      className={`relative w-7 h-7 mx-auto rounded-full flex flex-col items-center justify-center text-[11px] transition cursor-pointer ${
                        isSelected
                          ? 'bg-blue-600 text-white font-bold shadow-2xs'
                          : isToday
                          ? 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold border border-blue-400'
                          : cell.isCurrentMonth
                          ? 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                          : 'text-slate-300 dark:text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{cell.dayNumber}</span>
                      {hasEvents && !isSelected && (
                        <span className="w-1 h-1 rounded-full bg-blue-500 dark:bg-blue-400 absolute bottom-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* SEÇÃO "CATEGORIAS / FILTROS" COM CHECKBOXES COLORIDOS */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Categorias
                </span>
                <button
                  type="button"
                  onClick={toggleAllCategories}
                  className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  {selectedCategoryIds.size === categories.length ? 'Limpar' : 'Todas'}
                </button>
              </div>

              <div className="space-y-1.5">
                {categories.map(cat => {
                  const isChecked = selectedCategoryIds.has(cat.id);
                  const count = events.filter(e => e.categoryId === cat.id).length;

                  return (
                    <label
                      key={cat.id}
                      className="flex items-center justify-between p-1.5 rounded-md hover:bg-white dark:hover:bg-slate-800 transition cursor-pointer text-xs group"
                    >
                      <div className="flex items-center gap-2">
                        <div
                          onClick={(e) => {
                            e.preventDefault();
                            toggleCategory(cat.id);
                          }}
                          className={`w-4 h-4 rounded flex items-center justify-center transition border ${
                            isChecked
                              ? `${cat.dotClass || 'bg-blue-600'} border-transparent text-white`
                              : 'border-slate-300 dark:border-slate-600 bg-transparent'
                          }`}
                        >
                          {isChecked && <Check size={11} strokeWidth={3} />}
                        </div>
                        <span className="font-medium text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white">
                          {cat.name}
                        </span>
                      </div>

                      <span className="text-[10px] font-mono text-slate-400 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                        {count}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* AGENDA RESUMIDA DO DIA SELECIONADO */}
            <div className="flex-1">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Agenda do Dia ({activeDate.getDate()}/{activeDate.getMonth() + 1})
                </span>
                <span className="text-[10px] font-bold text-slate-400">
                  {activeDateEvents.length}
                </span>
              </div>

              {activeDateEvents.length === 0 ? (
                <p className="text-xs text-slate-400 italic p-2 bg-white/50 dark:bg-slate-850/50 rounded border border-dashed border-slate-200 dark:border-slate-800">
                  Nenhum compromisso agendado para este dia.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {activeDateEvents.map(evt => (
                    <div
                      key={evt.id}
                      onClick={() => {
                        if (onEventClick) {
                          onEventClick(evt);
                        } else {
                          setSelectedEvent(evt);
                        }
                      }}
                      className="p-2 rounded bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-750 hover:border-blue-400 transition cursor-pointer text-xs"
                    >
                      <div className="flex items-center justify-between gap-1 font-bold text-slate-800 dark:text-slate-200">
                        <span className="truncate">{evt.title}</span>
                        {evt.startTime && (
                          <span className="text-[10px] text-blue-600 dark:text-blue-400 font-mono">
                            {evt.startTime}
                          </span>
                        )}
                      </div>
                      {evt.location && (
                        <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <MapPin size={10} />
                          <span className="truncate">{evt.location}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        )}

        {/* ÁREA PRINCIPAL DO CALENDÁRIO */}
        <main className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-slate-900">
          
          {/* ==================== MODO 1: VISÃO MÊS ==================== */}
          {viewMode === 'month' && (
            <div className="flex-1 flex flex-col overflow-hidden">
              
              {/* Cabeçalho dos Dias da Semana */}
              <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-center py-2 text-xs font-bold text-slate-600 dark:text-slate-400">
                {WEEKDAY_NAMES_FULL.map((name, idx) => (
                  <div key={idx}>
                    <span className="hidden sm:inline">{name}</span>
                    <span className="sm:hidden">{WEEKDAY_NAMES_SHORT[idx]}</span>
                  </div>
                ))}
              </div>

              {/* Grade de Células de Dias */}
              <div className="flex-1 grid grid-cols-7 grid-rows-5 sm:grid-rows-6 divide-x divide-y divide-slate-200 dark:divide-slate-800 overflow-y-auto">
                {monthGridDays.map((cell, idx) => {
                  const isToday = cell.dateStr === todayStr;
                  const isSelected = cell.dateStr === activeDateStr;
                  const dayEvents = eventsByDate.get(cell.dateStr) || [];
                  const maxVisibleEvents = 3;
                  const visibleEvents = dayEvents.slice(0, maxVisibleEvents);
                  const hiddenCount = dayEvents.length - maxVisibleEvents;

                  const holiday = getOurinhosHoliday(cell.dateStr);
                  const [cY, cM, cD] = (cell?.dateStr && typeof cell.dateStr === 'string' && cell.dateStr.includes('-'))
                    ? cell.dateStr.split('-').map(Number)
                    : [new Date().getFullYear(), new Date().getMonth() + 1, 1];
                  const dayOfWeek = new Date(cY, cM - 1, cD).getDay();
                  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

                  return (
                    <div
                      key={idx}
                      onClick={() => {
                        const [y, m, d] = (cell?.dateStr && typeof cell.dateStr === 'string' && cell.dateStr.includes('-'))
                          ? cell.dateStr.split('-').map(Number)
                          : [new Date().getFullYear(), new Date().getMonth() + 1, 1];
                        setActiveDate(new Date(y, m - 1, d));
                      }}
                      className={`min-h-[105px] p-1.5 flex flex-col justify-between transition-colors select-none ${
                        !cell.isCurrentMonth
                          ? 'bg-slate-50/40 dark:bg-slate-950/40 opacity-40'
                          : isSelected
                          ? 'bg-blue-50/30 dark:bg-blue-950/20'
                          : holiday
                          ? 'bg-rose-50/25 dark:bg-rose-950/15 hover:bg-rose-50/50'
                          : isWeekend
                          ? 'bg-slate-50/70 dark:bg-slate-950/40 hover:bg-slate-100/60 dark:hover:bg-slate-800/40'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-850/50'
                      }`}
                    >
                      {/* Topo da Célula: Número do Dia e Feriado de Ourinhos/SP */}
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <div className="flex items-center gap-1 min-w-0">
                          <span
                            className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                              isToday
                                ? 'bg-blue-600 text-white shadow-2xs'
                                : isSelected
                                ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                                : holiday
                                ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 font-black'
                                : isWeekend
                                ? 'text-slate-400 dark:text-slate-500 font-semibold'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {cell.dayNumber}
                          </span>

                          {holiday && (
                            <span 
                              className="text-[9px] font-black uppercase text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/80 border border-rose-200 dark:border-rose-900/60 px-1 py-0.2 rounded truncate max-w-[90px]"
                              title={`Feriado: ${holiday}`}
                            >
                              🎉 {holiday}
                            </span>
                          )}
                        </div>

                        {dayEvents.length > 0 && (
                          <span className="text-[10px] font-bold text-slate-400 shrink-0">
                            {dayEvents.length}
                          </span>
                        )}
                      </div>

                      {/* Eventos do Dia */}
                      <div className="flex-1 space-y-1 overflow-hidden">
                        {visibleEvents.map(evt => renderEventPill(evt, true))}

                        {hiddenCount > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedDayDate(cell.dateStr);
                            }}
                            className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:underline px-1 py-0.5 block w-full text-left cursor-pointer"
                          >
                            + {hiddenCount} mais...
                          </button>
                        )}
                      </div>

                      <div />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==================== MODO 2: VISÃO SEMANA ==================== */}
          {viewMode === 'week' && (
            <div className="flex-1 flex flex-col overflow-hidden">
              
              {/* Cabeçalho dos 7 Dias da Semana */}
              <div className="grid grid-cols-8 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 py-2.5 select-none">
                <div className="text-center text-xs font-bold text-slate-400">Hora</div>
                {weekDays.map((day, idx) => (
                  <div
                    key={idx}
                    onClick={() => setActiveDate(day.date)}
                    className="text-center cursor-pointer group"
                  >
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 group-hover:text-blue-600">
                      {day.weekdayName}
                    </div>
                    <div
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-sm font-bold mt-0.5 ${
                        day.isToday
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : day.dateStr === activeDateStr
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {day.dayNumber}
                    </div>
                  </div>
                ))}
              </div>

              {/* Grade Horária da Semana */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {timeSlots.map(time => {
                  const hourInt = (time && typeof time === 'string' && time.includes(':')) ? parseInt(time.split(':')[0], 10) : 0;

                  return (
                    <div key={time} className="grid grid-cols-8 min-h-[58px] divide-x divide-slate-100 dark:divide-slate-800">
                      <div className="text-right pr-2 pt-1 text-[11px] font-mono text-slate-400 select-none">
                        {time}
                      </div>

                      {weekDays.map(day => {
                        const dayEvents = eventsByDate.get(day.dateStr) || [];
                        const eventsInSlot = dayEvents.filter(e => {
                          if (!e.startTime) return hourInt === 8;
                          const eHour = (e.startTime && typeof e.startTime === 'string' && e.startTime.includes(':'))
                            ? parseInt(e.startTime.split(':')[0], 10)
                            : 8;
                          return eHour === hourInt;
                        });

                        return (
                          <div
                            key={day.dateStr}
                            onClick={() => setActiveDate(day.date)}
                            className="p-1 hover:bg-slate-50/50 dark:hover:bg-slate-850/40 transition flex flex-col gap-1"
                          >
                            {eventsInSlot.map(evt => renderEventPill(evt, false))}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==================== MODO 3: VISÃO DIA ==================== */}
          {viewMode === 'day' && (
            <div className="flex-1 flex flex-col overflow-hidden">
              
              {/* Header do Dia */}
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    {WEEKDAY_NAMES_FULL[activeDate.getDay()]}, {activeDate.getDate()} de {MONTH_NAMES[activeDate.getMonth()]}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {activeDateEvents.length} {activeDateEvents.length === 1 ? 'compromisso agendado' : 'compromissos agendados'}
                  </p>
                </div>

                {onNewEvent && (
                  <button
                    type="button"
                    onClick={onNewEvent}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Adicionar ao Dia</span>
                  </button>
                )}
              </div>

              {/* Timeline do Dia */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {timeSlots.map(time => {
                  const hourInt = (time && typeof time === 'string' && time.includes(':')) ? parseInt(time.split(':')[0], 10) : 0;
                  const eventsInSlot = activeDateEvents.filter(e => {
                    if (!e.startTime) return hourInt === 8;
                    const eHour = (e.startTime && typeof e.startTime === 'string' && e.startTime.includes(':'))
                      ? parseInt(e.startTime.split(':')[0], 10)
                      : 8;
                    return eHour === hourInt;
                  });

                  return (
                    <div key={time} className="flex min-h-[64px] hover:bg-slate-50/40 dark:hover:bg-slate-850/30 transition">
                      <div className="w-20 sm:w-24 text-right pr-4 pt-2 text-xs font-mono text-slate-400 shrink-0 select-none border-r border-slate-200 dark:border-slate-800">
                        {time}
                      </div>

                      <div className="flex-1 p-2 space-y-2">
                        {eventsInSlot.map(evt => {
                          const cat = categoryMap.get(evt.categoryId);
                          return (
                            <div
                              key={evt.id}
                              onClick={() => setSelectedEvent(evt)}
                              className={`p-3 rounded-lg border-l-4 border transition cursor-pointer shadow-2xs hover:shadow-sm ${cat?.bgClass || 'bg-blue-50 dark:bg-blue-950/40'} ${cat?.borderClass || 'border-l-blue-600'} ${cat?.textClass || 'text-blue-950 dark:text-blue-100'}`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-sm">{evt.title}</span>
                                    {evt.statusBadge && (
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/70 dark:bg-black/30">
                                        {evt.statusBadge.text}
                                      </span>
                                    )}
                                  </div>
                                  {evt.subtitle && (
                                    <p className="text-xs opacity-90 mt-0.5">{evt.subtitle}</p>
                                  )}
                                </div>

                                <div className="text-right text-xs font-mono font-bold shrink-0">
                                  {evt.startTime} {evt.endTime ? `- ${evt.endTime}` : ''}
                                </div>
                              </div>

                              <div className="flex items-center gap-4 mt-2 text-xs opacity-80 flex-wrap">
                                {evt.location && (
                                  <div className="flex items-center gap-1">
                                    <MapPin size={12} />
                                    <span>{evt.location}</span>
                                  </div>
                                )}
                                {evt.responsible && (
                                  <div className="flex items-center gap-1">
                                    <User size={12} />
                                    <span>{evt.responsible}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==================== MODO 4: ANO (GRADE ANUAL COMPLETA COM 12 MESES) ==================== */}
          {viewMode === 'year' && (
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50/50 dark:bg-slate-950/30 custom-scroll">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {Array.from({ length: 12 }, (_, monthIdx) => {
                  const currentYear = activeDate.getFullYear();
                  const firstDay = new Date(currentYear, monthIdx, 1).getDay();
                  const daysInMonth = new Date(currentYear, monthIdx + 1, 0).getDate();
                  const monthName = MONTH_NAMES[monthIdx];

                  // Eventos deste mês
                  const monthEvents = filteredEvents.filter(evt => {
                    if (!evt.date) return false;
                    const [y, m] = evt.date.split('-').map(Number);
                    return y === currentYear && m === monthIdx + 1;
                  });

                  return (
                    <div
                      key={monthIdx}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-xs hover:border-blue-400 dark:hover:border-blue-500 transition cursor-pointer flex flex-col justify-between"
                      onClick={() => {
                        setActiveDate(new Date(currentYear, monthIdx, 1));
                        setViewMode('month');
                      }}
                    >
                      <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-100 dark:border-slate-800">
                        <span className="font-bold text-xs uppercase tracking-wide text-slate-800 dark:text-slate-200">
                          {monthName}
                        </span>
                        {monthEvents.length > 0 ? (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                            {monthEvents.length} {monthEvents.length === 1 ? 'evento' : 'eventos'}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400">—</span>
                        )}
                      </div>

                      {/* Mini grade dos dias */}
                      <div className="grid grid-cols-7 gap-1 text-center text-[10px]">
                        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => (
                          <span key={i} className="text-slate-400 font-semibold">{d}</span>
                        ))}
                        {Array.from({ length: firstDay }).map((_, i) => (
                          <span key={`empty-${i}`} />
                        ))}
                        {Array.from({ length: daysInMonth }, (_, dayIdx) => {
                          const dayNum = dayIdx + 1;
                          const dateStr = `${currentYear}-${String(monthIdx + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                          const dayEvents = eventsByDate.get(dateStr) || [];
                          const hasEvents = dayEvents.length > 0;
                          const isToday = dateStr === todayStr;

                          return (
                            <div
                              key={dayNum}
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveDate(new Date(currentYear, monthIdx, dayNum));
                                setViewMode('month');
                              }}
                              className={`w-5 h-5 mx-auto rounded-full flex items-center justify-center font-medium transition ${
                                hasEvents
                                  ? 'bg-orange-500 text-white font-bold shadow-2xs hover:scale-110'
                                  : isToday
                                  ? 'border border-blue-500 text-blue-600 font-bold'
                                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                              title={hasEvents ? `${dayEvents.length} registro(s): ${dayEvents.map(ev => ev.title).join(', ')}` : undefined}
                            >
                              {dayNum}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ==================== 3. MODAL DE DETALHES DO EVENTO ESTILO OUTLOOK ==================== */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            
            {/* Top Bar Colorida com Categoria */}
            <div
              className={`px-5 py-3 border-b flex items-center justify-between ${
                categoryMap.get(selectedEvent.categoryId)?.bgClass || 'bg-blue-50 dark:bg-blue-950/50'
              } ${categoryMap.get(selectedEvent.categoryId)?.textClass || 'text-blue-950 dark:text-blue-100'}`}
            >
              <span className="text-xs font-bold uppercase tracking-wider">
                {selectedEvent.categoryLabel || categoryMap.get(selectedEvent.categoryId)?.name || 'Detalhes do Evento'}
              </span>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="p-1 hover:bg-black/10 dark:hover:bg-white/10 rounded-full transition cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Conteúdo do Modal */}
            <div className="p-5 space-y-4 text-slate-800 dark:text-slate-200">
              
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {selectedEvent.title}
                </h3>
                {selectedEvent.subtitle && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {selectedEvent.subtitle}
                  </p>
                )}
              </div>

              {/* Informações de Horário, Local e Responsável */}
              <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-lg space-y-2 text-xs border border-slate-200 dark:border-slate-750">
                <div className="flex items-center gap-2">
                  <Clock size={14} className="text-blue-600 dark:text-blue-400 shrink-0" />
                  <span className="font-semibold">Data & Horário:</span>
                  <span>
                    {selectedEvent.date} {selectedEvent.startTime ? ` às ${selectedEvent.startTime}` : ''} {selectedEvent.endTime ? `- ${selectedEvent.endTime}` : ''}
                  </span>
                </div>

                {selectedEvent.location && (
                  <div className="flex items-center gap-2">
                    <MapPin size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="font-semibold">Local / Setor:</span>
                    <span>{selectedEvent.location}</span>
                  </div>
                )}

                {selectedEvent.responsible && (
                  <div className="flex items-center gap-2">
                    <User size={14} className="text-purple-600 dark:text-purple-400 shrink-0" />
                    <span className="font-semibold">Responsável:</span>
                    <span>{selectedEvent.responsible}</span>
                  </div>
                )}
              </div>

              {/* Detalhes Técnicos em Grid */}
              {selectedEvent.details && selectedEvent.details.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Especificações Técnicas
                  </span>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {selectedEvent.details.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-2 rounded bg-slate-50/80 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-750"
                      >
                        <span className="block text-[10px] text-slate-400">{item.label}</span>
                        <span className="font-bold text-slate-800 dark:text-slate-100">{item.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Rodapé com Ações */}
            <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                {onEventEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      const evt = selectedEvent;
                      setSelectedEvent(null);
                      onEventEdit(evt);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-md transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 size={14} />
                    <span>Editar</span>
                  </button>
                )}

                {onEventDelete && (
                  <button
                    type="button"
                    onClick={() => {
                      const evt = selectedEvent;
                      setSelectedEvent(null);
                      onEventDelete(evt);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-md transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 size={14} />
                    <span>Excluir</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {customActionRenderer && customActionRenderer(selectedEvent)}

                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  className="px-4 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-750 rounded-md shadow-2xs transition cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 4. MODAL DE DIA EXPANDIDO (+X MAIS) ==================== */}
      {expandedDayDate && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-850">
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Agendamentos para {expandedDayDate}
              </h4>
              <button
                type="button"
                onClick={() => setExpandedDayDate(null)}
                className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
            <div className="p-3 space-y-1.5 max-h-80 overflow-y-auto">
              {(eventsByDate.get(expandedDayDate) || []).map(evt => renderEventPill(evt, false))}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default OutlookCalendarView;

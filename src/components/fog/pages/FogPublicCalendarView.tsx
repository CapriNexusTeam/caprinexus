// src/components/fog/pages/FogPublicCalendarView.tsx
// Painel Público Oficial de Consulta do Calendário de Termonebulização e Desinfecção (CAPRI NEXUS)

import React, { useState, useMemo, useEffect } from 'react';
import { FogApplication, FogServiceType } from '../types';
import { useTursoFogApplications } from '../useTursoFogApplications';
import { TalosBrainLogo } from '../../TalosBrainLogo';
import { 
  MESES_NOMES, 
  DIAS_SEMANA_COMPLETOS, 
  SERVICE_CONFIG, 
  renderServiceIcon, 
  normalizarTipoServico, 
  getFeriadosNacionais, 
  isUpcomingApplication 
} from '../fogHelpers';
import { 
  ChevronLeft, 
  ChevronRight, 
  CheckCircle2, 
  Eye, 
  X, 
  Zap,
  Clock
} from 'lucide-react';

export const FogPublicCalendarView: React.FC = () => {
  // Data de referência de Hoje
  const [hoje] = useState(() => new Date());
  const hojeAno = hoje.getFullYear();
  const hojeMes = hoje.getMonth();
  const hojeIso = useMemo(() => {
    const y = hoje.getFullYear();
    const m = String(hoje.getMonth() + 1).padStart(2, '0');
    const d = String(hoje.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [hoje]);

  // Estado de Navegação: Ano e Mês selecionados
  const [selectedYear, setSelectedYear] = useState<number>(hojeAno);
  const [selectedMonth, setSelectedMonth] = useState<number>(hojeMes);

  // Modal de Detalhes do Evento (Somente Leitura)
  const [selectedEvent, setSelectedEvent] = useState<FogApplication | null>(null);

  // Relógio do Cabeçalho
  const [currentTime, setCurrentTime] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Busca aplicações diretamente do Banco de Dados Turso com polling em tempo real
  const { applications, loading } = useTursoFogApplications({ isPublic: true });

  // Lista de anos disponíveis com registros cadastrados
  const availableYears = useMemo(() => {
    const years = new Set<number>();
    years.add(hojeAno);
    applications.forEach(a => {
      if (a.data) {
        const y = parseInt(a.data.split('-')[0], 10);
        if (!isNaN(y) && y > 2000 && y < 2100) years.add(y);
      } else if (a.ano) {
        years.add(a.ano);
      }
    });
    return Array.from(years).sort((a, b) => a - b);
  }, [applications, hojeAno]);

  // Garante que o ano selecionado existe nos availableYears
  useEffect(() => {
    if (!availableYears.includes(selectedYear)) {
      if (availableYears.includes(hojeAno)) {
        setSelectedYear(hojeAno);
      } else if (availableYears.length > 0) {
        setSelectedYear(availableYears[availableYears.length - 1]);
      }
    }
  }, [availableYears, selectedYear, hojeAno]);

  // Mapa de feriados nacionais para o ano selecionado
  const feriadosMap = useMemo(() => {
    return getFeriadosNacionais(selectedYear);
  }, [selectedYear]);

  // Navegação de Mês
  const handlePrevMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear(prev => prev - 1);
    } else {
      setSelectedMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear(prev => prev + 1);
    } else {
      setSelectedMonth(prev => prev + 1);
    }
  };

  const handleGoToday = () => {
    setSelectedYear(hojeAno);
    setSelectedMonth(hojeMes);
  };

  // Grade matemática do calendário para o mês e ano selecionados
  const calendarDays = useMemo(() => {
    const firstDayIndex = new Date(selectedYear, selectedMonth, 1).getDay();
    const daysInCurrentMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(selectedYear, selectedMonth, 0).getDate();

    const days: Array<{
      dayNumber: number;
      month: number;
      dateIso: string;
      isCurrentMonth: boolean;
      isHoje: boolean;
      isDomingo: boolean;
      isSabado: boolean;
      feriadoNome?: string;
      events: FogApplication[];
    }> = [];

    // Dias do mês anterior
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const prevM = selectedMonth === 0 ? 12 : selectedMonth;
      const prevY = selectedMonth === 0 ? selectedYear - 1 : selectedYear;
      const dateIso = `${prevY}-${String(prevM).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayOfWeek = new Date(prevY, prevM - 1, d).getDay();

      days.push({
        dayNumber: d,
        month: prevM - 1,
        dateIso,
        isCurrentMonth: false,
        isHoje: dateIso === hojeIso,
        isDomingo: dayOfWeek === 0,
        isSabado: dayOfWeek === 6,
        feriadoNome: feriadosMap.get(dateIso),
        events: applications.filter(a => a.data === dateIso)
      });
    }

    // Dias do mês atual
    for (let d = 1; d <= daysInCurrentMonth; d++) {
      const dateIso = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayOfWeek = new Date(selectedYear, selectedMonth, d).getDay();

      days.push({
        dayNumber: d,
        month: selectedMonth,
        dateIso,
        isCurrentMonth: true,
        isHoje: dateIso === hojeIso,
        isDomingo: dayOfWeek === 0,
        isSabado: dayOfWeek === 6,
        feriadoNome: feriadosMap.get(dateIso),
        events: applications.filter(a => a.data === dateIso)
      });
    }

    // Dias do próximo mês
    const totalSlots = days.length > 35 ? 42 : 35;
    const remaining = totalSlots - days.length;
    for (let d = 1; d <= remaining; d++) {
      const nextM = selectedMonth === 11 ? 1 : selectedMonth + 2;
      const nextY = selectedMonth === 11 ? selectedYear + 1 : selectedYear;
      const dateIso = `${nextY}-${String(nextM).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayOfWeek = new Date(nextY, nextM - 1, d).getDay();

      days.push({
        dayNumber: d,
        month: nextM - 1,
        dateIso,
        isCurrentMonth: false,
        isHoje: dateIso === hojeIso,
        isDomingo: dayOfWeek === 0,
        isSabado: dayOfWeek === 6,
        feriadoNome: feriadosMap.get(dateIso),
        events: applications.filter(a => a.data === dateIso)
      });
    }

    return days;
  }, [selectedYear, selectedMonth, applications, feriadosMap, hojeIso]);

  // Lista de serviços no mês corrente
  const mesAtualEvents = useMemo(() => {
    return applications.filter(a => {
      if (!a.data) return false;
      const [y, m] = a.data.split('-').map(Number);
      return y === selectedYear && m === selectedMonth + 1;
    });
  }, [applications, selectedYear, selectedMonth]);

  const horaFormatada = currentTime.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  return (
    <div className="relative min-h-screen bg-slate-950 text-slate-100 selection:bg-amber-500 selection:text-slate-950 font-sans">
      {/* Background Oficial com 35% de Opacidade */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/fog_desinfestacao_bg.jpg?v=1" 
          alt="Controle de Pragas e Desinfecção" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/60 dark:bg-slate-950/75"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/10 via-transparent to-slate-950/80"></div>
      </div>

      <div className="relative z-10 p-3 sm:p-5 lg:p-7 space-y-4 max-w-[1600px] mx-auto min-h-screen flex flex-col justify-between">
        
        {/* =========================================================================
            1. CABEÇALHO DO PAINEL EXTERNO (Identificação Oficial CAPRI NEXUS)
           ========================================================================= */}
        <header className="bg-slate-900/90 backdrop-blur-md rounded-2xl border border-slate-800 p-3.5 sm:p-4 shadow-xl flex flex-col md:flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 shrink-0">
              <TalosBrainLogo size={28} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-black tracking-wider uppercase text-amber-400 font-mono">
                  CAPRI NEXUS
                </span>
                <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/40 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                  <Eye size={12} />
                  Consulta Somente Leitura
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-black text-white uppercase tracking-wide">
                CALENDÁRIO DE TERMONEBULIZAÇÃO
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono">
            <div className="text-right hidden sm:block">
              <span className="text-slate-400 block text-[11px]">Sincronização em Tempo Real</span>
              <span className="text-emerald-400 font-bold flex items-center justify-end gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                Ativa (Turso DB)
              </span>
            </div>
            <div className="px-3.5 py-1.5 rounded-xl bg-slate-950/80 border border-slate-800 text-amber-400 font-black text-sm shadow-inner">
              {horaFormatada}
            </div>
          </div>
        </header>

        {/* =========================================================================
            2. CONTAINER PRINCIPAL DO CALENDÁRIO (ESTILO OUTLOOK UNIFICADO)
            - Cabeçalho integrado: ‹ | SETEMBRO 2026 | › | HOJE
            - Nomes completos dos dias da semana (DOMINGO a SÁBADO)
            - Grade de 7 colunas com eventos e feriados em destaque
           ========================================================================= */}
        <div className="bg-slate-900/95 backdrop-blur-md rounded-2xl border border-slate-800 shadow-2xl overflow-hidden flex-1 flex flex-col">
          
          {/* CABEÇALHO INTEGRADO DO CALENDÁRIO (PADRÃO OUTLOOK: ‹ | MÊS ANO | › | HOJE) */}
          <div className="p-3 sm:p-4 border-b border-slate-800 bg-slate-950/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
            {/* Controles de Navegação: ‹ | MÊS ANO | › | HOJE */}
            <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
              {/* Seta Mês Anterior ‹ */}
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-2 rounded-xl bg-slate-850 hover:bg-slate-800 text-slate-100 border border-slate-700 transition shadow-2xs cursor-pointer"
                title="Mês Anterior"
              >
                <ChevronLeft size={20} />
              </button>

              {/* MÊS E ANO JUNTOS COM BASTANTE DESTAQUE: SETEMBRO 2026 */}
              <div className="flex items-center gap-2 px-1">
                <h2 className="text-lg sm:text-2xl font-black text-white uppercase tracking-wider font-sans">
                  {MESES_NOMES[selectedMonth]} {selectedYear}
                </h2>

                <div className="relative inline-block">
                  <select
                    value={selectedYear}
                    onChange={e => setSelectedYear(Number(e.target.value))}
                    className="bg-slate-800 border border-slate-700 text-white text-xs font-black font-mono px-2 py-1 rounded-lg outline-none cursor-pointer"
                    title="Selecionar Ano"
                  >
                    {availableYears.map(yr => (
                      <option key={yr} value={yr} className="bg-slate-900 text-white font-mono">
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Seta Próximo Mês › */}
              <button
                type="button"
                onClick={handleNextMonth}
                className="p-2 rounded-xl bg-slate-850 hover:bg-slate-800 text-slate-100 border border-slate-700 transition shadow-2xs cursor-pointer"
                title="Próximo Mês"
              >
                <ChevronRight size={20} />
              </button>

              {/* Botão HOJE */}
              <button
                type="button"
                onClick={handleGoToday}
                className="ml-1 px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-slate-850 hover:bg-slate-800 text-slate-100 border border-slate-700 transition shadow-2xs cursor-pointer flex items-center gap-1.5"
              >
                <span>Hoje</span>
              </button>
            </div>

            {/* Resumo do Período */}
            <div className="flex items-center gap-2 text-xs font-medium text-slate-400 justify-end shrink-0">
              <span>Programações no mês:</span>
              <span className="font-mono font-black text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-md border border-amber-500/20">
                {mesAtualEvents.length} serviço{mesAtualEvents.length !== 1 ? 's' : ''}
              </span>
            </div>
          </div>

          {/* CABEÇALHO DOS DIAS DA SEMANA COM NOMES COMPLETOS (DOMINGO A SÁBADO) */}
          <div className="grid grid-cols-7 border-b border-slate-800 bg-slate-950/90 text-center py-2.5 select-none shrink-0">
            {DIAS_SEMANA_COMPLETOS.map(d => (
              <div key={d.nome} className="text-[10px] sm:text-xs font-black tracking-wider uppercase truncate px-1">
                <span className={
                  d.isDomingo
                    ? 'text-rose-400'
                    : d.isSabado
                    ? 'text-amber-400'
                    : 'text-slate-300'
                }>
                  {d.nome}
                </span>
              </div>
            ))}
          </div>

          {/* GRADE DE DIAS (7 COLUNAS) */}
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-800 flex-1">
            {calendarDays.map((dia, index) => {
              const hasEvents = dia.events.length > 0;
              const isPrimeiroDia = dia.dayNumber === 1;
              const rotuloDia = isPrimeiroDia 
                ? `${MESES_NOMES[dia.month].substring(0, 3)} 1` 
                : (dia.dayNumber < 10 ? `0${dia.dayNumber}` : dia.dayNumber);

              return (
                <div
                  key={index}
                  onClick={() => {
                    if (hasEvents) {
                      setSelectedEvent(dia.events[0]);
                    }
                  }}
                  className={`min-h-[125px] sm:min-h-[145px] lg:min-h-[160px] p-2 sm:p-2.5 flex flex-col justify-between transition-colors relative ${
                    hasEvents ? 'cursor-pointer hover:bg-slate-800/60' : 'cursor-default'
                  } ${
                    !dia.isCurrentMonth
                      ? 'bg-slate-950/40 opacity-35'
                      : dia.feriadoNome
                      ? 'bg-rose-500/[0.04]'
                      : dia.isDomingo
                      ? 'bg-rose-500/[0.02]'
                      : dia.isSabado
                      ? 'bg-amber-500/[0.02]'
                      : 'bg-slate-900/40'
                  } ${dia.isHoje ? 'ring-2 ring-amber-500/80 bg-amber-500/[0.04]' : ''}`}
                >
                  {/* Linha Superior: Dia + Hoje + Feriado */}
                  <div className="flex flex-col gap-1 w-full">
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5">
                        {dia.isHoje ? (
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs sm:text-sm font-black font-mono leading-none rounded-md px-2 py-1 bg-amber-500 text-slate-950 shadow-xs">
                              {rotuloDia}
                            </span>
                            <span className="text-[9px] font-black uppercase tracking-wider text-amber-400 px-1.5 py-0.5 bg-amber-500/10 rounded border border-amber-500/20">
                              HOJE
                            </span>
                          </div>
                        ) : (
                          <span
                            className={`text-xs sm:text-sm font-black font-mono leading-none rounded-md px-1.5 py-0.5 ${
                              dia.feriadoNome || dia.isDomingo
                                ? 'text-rose-400 font-black'
                                : dia.isSabado
                                ? 'text-amber-400 font-black'
                                : 'text-slate-200'
                            }`}
                          >
                            {rotuloDia}
                          </span>
                        )}
                      </div>

                      {dia.isDomingo && !dia.feriadoNome && (
                        <span className="text-[9px] font-bold text-rose-400/60 uppercase">
                          DOM
                        </span>
                      )}
                      {dia.isSabado && !dia.feriadoNome && (
                        <span className="text-[9px] font-bold text-amber-400/60 uppercase">
                          SÁB
                        </span>
                      )}
                    </div>

                    {/* Destaque Visual Amplo de Feriado Nacional */}
                    {dia.feriadoNome && (
                      <div
                        className="w-full mt-0.5 px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[9px] sm:text-[10px] font-extrabold flex items-center justify-center gap-1 truncate shadow-xs select-none"
                        title={`Feriado: ${dia.feriadoNome}`}
                      >
                        <span>🚩</span>
                        <span className="truncate uppercase font-black tracking-wider">
                          FERIADO • {dia.feriadoNome}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Eventos Programados no Dia */}
                  <div className="space-y-1 my-1 overflow-hidden">
                    {dia.events.map(ev => {
                      const tipo = normalizarTipoServico(ev);
                      const cfg = SERVICE_CONFIG[tipo];
                      const isRealizado = ev.status === 'REALIZADO';
                      const isUpcoming = isUpcomingApplication(ev, hojeIso);

                      return (
                        <div
                          key={ev.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedEvent(ev);
                          }}
                          className={`p-1.5 rounded-lg text-xs transition-all shadow-md ${cfg.bgSolid} ${cfg.textSolid} border ${cfg.borderSolid} ${
                            isUpcoming && !isRealizado
                              ? 'animate-pulse ring-2 ring-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.7)]' 
                              : ''
                          } hover:scale-[1.02] cursor-pointer`}
                        >
                          <div className="flex items-center justify-between gap-1 leading-tight">
                            <span className="font-mono text-[10px] font-bold opacity-90 truncate flex items-center gap-1">
                              {renderServiceIcon(tipo, 11)}
                              {ev.horaInicio || '18:00'} - {ev.horaTermino || '20:30'}
                            </span>

                            {isRealizado ? (
                              <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase text-emerald-300">
                                <CheckCircle2 size={11} className="text-emerald-300" />
                                <span>OK</span>
                              </span>
                            ) : isUpcoming ? (
                              <span className="px-1 py-0.5 rounded bg-amber-400 text-slate-950 text-[8px] font-black uppercase tracking-wider animate-bounce">
                                PRÓXIMO
                              </span>
                            ) : ev.status === 'PENDENTE' ? (
                              <span className="text-[9px] font-black uppercase text-amber-300">
                                PENDENTE
                              </span>
                            ) : (
                              <span className="text-[9px] font-black uppercase text-blue-200">
                                AGENDADO
                              </span>
                            )}
                          </div>

                          <div className="font-bold text-[11px] truncate mt-0.5 leading-tight">
                            {cfg.shortLabel || tipo}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div />
                </div>
              );
            })}
          </div>
        </div>

        {/* =========================================================================
            3. LEGENDA DOS TIPOS DE SERVIÇO E STATUS (ABAIXO DO CALENDÁRIO)
           ========================================================================= */}
        <section className="bg-slate-900/90 rounded-2xl border border-slate-800 p-3.5 sm:p-4 shadow-md flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider font-mono mr-1">
              SERVIÇOS:
            </span>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#6b1426] text-white font-bold text-[11px] border border-[#8c1d34] shadow-xs">
              {renderServiceIcon('Dedetização — Armazém e Portaria', 13)}
              Dedetização — Armazém e Portaria
            </span>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1e3a8a] text-white font-bold text-[11px] border border-blue-500/50 shadow-xs">
              {renderServiceIcon('Dedetização — Escritório', 13)}
              Dedetização — Escritório
            </span>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#334155] text-white font-bold text-[11px] border border-slate-500 shadow-xs">
              {renderServiceIcon('FOG / Termonebulização — Armazém', 13)}
              FOG / Termonebulização — Armazém
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider font-mono mr-1">
              STATUS:
            </span>

            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-blue-500/20 text-blue-300 border border-blue-500/40 font-bold text-[10px] uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span>
              Agendado
            </span>

            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold text-[10px] uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
              Pendente
            </span>

            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold text-[10px] uppercase">
              <CheckCircle2 size={12} className="text-emerald-400" />
              Realizado
            </span>
          </div>
        </section>

        {/* =========================================================================
            4. MODAL DE CONSULTA DE DETALHES DA APLICAÇÃO (SOMENTE LEITURA)
           ========================================================================= */}
        {selectedEvent && (
          <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-2xl max-w-lg w-full overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30">
                    {renderServiceIcon(normalizarTipoServico(selectedEvent), 18)}
                  </div>
                  <div>
                    <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">
                      Detalhes do Serviço Programado
                    </span>
                    <h3 className="text-base font-black text-white uppercase tracking-wide">
                      {normalizarTipoServico(selectedEvent)}
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs">
                {/* Status e Alerta de Próxima Aplicação */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/80 border border-slate-800">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-black block">Status Oficial</span>
                    <span className={`inline-flex items-center gap-1.5 font-bold text-xs mt-0.5 ${
                      selectedEvent.status === 'REALIZADO'
                        ? 'text-emerald-400'
                        : selectedEvent.status === 'PENDENTE'
                        ? 'text-amber-400'
                        : 'text-blue-400'
                    }`}>
                      {selectedEvent.status === 'REALIZADO' && <CheckCircle2 size={14} />}
                      {selectedEvent.status}
                    </span>
                  </div>

                  {isUpcomingApplication(selectedEvent, hojeIso) && selectedEvent.status !== 'REALIZADO' && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-black text-[10px] uppercase tracking-wider animate-pulse flex items-center gap-1 shadow-md shadow-amber-400/20">
                      <Zap size={12} />
                      Aplicação Próxima
                    </span>
                  )}
                </div>

                {/* Grade de Dados do Serviço */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
                    <span className="text-[10px] font-black uppercase text-slate-400 block mb-0.5">Data do Serviço</span>
                    <span className="text-sm font-mono font-bold text-white">
                      {selectedEvent.data.split('-').reverse().join('/')}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
                    <span className="text-[10px] font-black uppercase text-slate-400 block mb-0.5">Horário Previsto</span>
                    <span className="text-sm font-mono font-bold text-amber-400">
                      {selectedEvent.horaInicio || '18:00'} às {selectedEvent.horaTermino || '20:30'}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 col-span-2">
                    <span className="text-[10px] font-black uppercase text-slate-400 block mb-0.5">Local / Setor</span>
                    <span className="text-xs font-bold text-white">
                      {selectedEvent.galpaoSetor || 'Armazém Geral'}
                    </span>
                  </div>

                  {selectedEvent.observacoes && (
                    <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 col-span-2">
                      <span className="text-[10px] font-black uppercase text-slate-400 block mb-0.5">Instruções / Observações</span>
                      <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {selectedEvent.observacoes}
                      </p>
                    </div>
                  )}

                  {selectedEvent.dataRealizacao && (
                    <div className="p-3 bg-emerald-950/30 rounded-xl border border-emerald-800/40 col-span-2 text-emerald-300 text-center font-mono">
                      ✓ Serviço confirmado e concluído em {new Date(selectedEvent.dataRealizacao).toLocaleString('pt-BR')}.
                    </div>
                  )}
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(null)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    Fechar Consulta
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Rodapé Oficial CAPRI NEXUS */}
        <footer className="text-center py-2 text-[11px] text-slate-500 font-mono shrink-0">
          CAPRI NEXUS • Gestão Operacional de Qualidade e Segurança de Armazenamento
        </footer>
      </div>
    </div>
  );
};

// src/components/fog/pages/FogPublicCalendarView.tsx
// Painel Público Oficial de Consulta do Calendário de Termonebulização (CAPRI NEXUS)
// Arquitetura e Organização Visual Inspiradas no Microsoft Outlook Calendar

import React, { useState, useMemo, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { FogApplication } from '../types';
import { useTursoFogApplications } from '../useTursoFogApplications';
import { TalosBrainLogo } from '../../TalosBrainLogo';
import { 
  MESES_NOMES, 
  DIAS_SEMANA_COMPLETOS, 
  SERVICE_CONFIG, 
  renderServiceIcon, 
  normalizarTipoServico, 
  getFeriadosNacionais, 
  isUpcomingApplication,
  isValidShareToken,
  CANONICAL_SHARE_TOKEN
} from '../fogHelpers';
import { FogNotificationCenter } from '../FogNotificationCenter';
import { 
  ChevronLeft, 
  ChevronRight, 
  CheckCircle2, 
  Eye, 
  X, 
  Zap,
  Clock,
  Calendar as CalendarIcon,
  CalendarDays,
  FileText,
  Ban,
  ShieldAlert
} from 'lucide-react';

export const FogPublicCalendarView: React.FC = () => {
  const { token: routeToken } = useParams<{ token?: string }>();

  // Extrai e valida o token público exclusivo (/r/:token ou /v/:token ou query param)
  const currentToken = useMemo(() => {
    if (routeToken) return routeToken.trim();
    if (typeof window !== 'undefined') {
      const hashMatch = window.location.hash.match(/\/(?:r|v)\/([^?#/]+)/);
      if (hashMatch) return hashMatch[1].trim();
      const pathMatch = window.location.pathname.match(/\/(?:r|v)\/([^?#/]+)/);
      if (pathMatch) return pathMatch[1].trim();
      const params = new URLSearchParams(window.location.search);
      if (params.get('token')) return params.get('token')!.trim();
      const hashQuery = window.location.hash.includes('?') ? window.location.hash.split('?')[1] : '';
      if (hashQuery) {
        const hashParams = new URLSearchParams(hashQuery);
        if (hashParams.get('token')) return hashParams.get('token')!.trim();
      }
      if (window.location.hash.includes('8F4K92XQ') || window.location.href.includes('8F4K92XQ')) {
        return '8F4K92XQ';
      }
    }
    return '';
  }, [routeToken]);

  const isAuthorized = useMemo(() => {
    return isValidShareToken(currentToken);
  }, [currentToken]);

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

  // Estado de Navegação: Ano e Mês selecionados no Calendário Principal
  const [selectedYear, setSelectedYear] = useState<number>(hojeAno);
  const [selectedMonth, setSelectedMonth] = useState<number>(hojeMes);
  const [isYearSelectorOpen, setIsYearSelectorOpen] = useState(false);

  // DATA SELECIONADA ATUAL (diferenciada da data de hoje)
  const [selectedDateIso, setSelectedDateIso] = useState<string>(hojeIso);

  // Navegador do Mini Calendário
  const [miniYear, setMiniYear] = useState<number>(hojeAno);
  const [miniMonth, setMiniMonth] = useState<number>(hojeMes);

  // Sincroniza o mini calendário com o mês principal
  useEffect(() => {
    setMiniYear(selectedYear);
    setMiniMonth(selectedMonth);
  }, [selectedYear, selectedMonth]);

  // Define título limpo e independente para a visualização externa
  useEffect(() => {
    document.title = 'Calendário de Aplicações';
  }, []);

  // Modal de Detalhes do Evento (Somente Leitura)
  const [selectedEvent, setSelectedEvent] = useState<FogApplication | null>(null);
  // Modal de Detalhes do Feriado Nacional (Requisito 3)
  const [selectedHoliday, setSelectedHoliday] = useState<{ nome: string; dataIso: string } | null>(null);

  // Relógio do Cabeçalho
  const [currentTime, setCurrentTime] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Busca aplicações diretamente do Banco de Dados Turso apenas com autorização válida do token
  const { applications } = useTursoFogApplications({ isPublic: true, enabled: isAuthorized });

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

  // Navegação do Calendário Principal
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
    setSelectedDateIso(hojeIso);
  };

  // Navegação do Mini Calendário
  const handleMiniPrevMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (miniMonth === 0) {
      setMiniMonth(11);
      setMiniYear(prev => prev - 1);
    } else {
      setMiniMonth(prev => prev - 1);
    }
  };

  const handleMiniNextMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (miniMonth === 11) {
      setMiniMonth(0);
      setMiniYear(prev => prev + 1);
    } else {
      setMiniMonth(prev => prev + 1);
    }
  };

  const handleSelectDate = (dateIso: string) => {
    setSelectedDateIso(dateIso);
    const [y, m] = dateIso.split('-').map(Number);
    if (y !== selectedYear || (m - 1) !== selectedMonth) {
      setSelectedYear(y);
      setSelectedMonth(m - 1);
    }
  };

  // Grade matemática do calendário principal para o mês e ano selecionados
  // Requisitos 1 e 2: 42 slots estáticos exibindo dias do mês anterior, atual e seguinte
  const calendarDays = useMemo(() => {
    const firstDayIndex = new Date(selectedYear, selectedMonth, 1).getDay();
    const daysInCurrentMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(selectedYear, selectedMonth, 0).getDate();

    const days: Array<{
      dayNumber: number;
      month: number;
      year: number;
      dateIso: string;
      isCurrentMonth: boolean;
      isHoje: boolean;
      isSelected: boolean;
      isDomingo: boolean;
      isSabado: boolean;
      feriadoNome?: string;
      events: FogApplication[];
    }> = [];

    // 1. Dias do mês anterior no início da grade (mais apagados/opacos - Requisito 2)
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      const prevM = selectedMonth === 0 ? 11 : selectedMonth - 1;
      const prevY = selectedMonth === 0 ? selectedYear - 1 : selectedYear;
      const dateIso = `${prevY}-${String(prevM + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      const dayOfWeek = new Date(prevY, prevM, dayNum).getDay();

      days.push({
        dayNumber: dayNum,
        month: prevM,
        year: prevY,
        dateIso,
        isCurrentMonth: false,
        isHoje: dateIso === hojeIso,
        isSelected: dateIso === selectedDateIso,
        isDomingo: dayOfWeek === 0,
        isSabado: dayOfWeek === 6,
        feriadoNome: feriadosMap.get(dateIso),
        events: applications.filter(a => a.data === dateIso)
      });
    }

    // 2. Dias do mês atual
    for (let d = 1; d <= daysInCurrentMonth; d++) {
      const dateIso = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayOfWeek = (firstDayIndex + d - 1) % 7;

      days.push({
        dayNumber: d,
        month: selectedMonth,
        year: selectedYear,
        dateIso,
        isCurrentMonth: true,
        isHoje: dateIso === hojeIso,
        isSelected: dateIso === selectedDateIso,
        isDomingo: dayOfWeek === 0,
        isSabado: dayOfWeek === 6,
        feriadoNome: feriadosMap.get(dateIso),
        events: applications.filter(a => a.data === dateIso)
      });
    }

    // 3. Primeiros dias do mês seguinte até totalizar exatamente 42 slots (grid fixo estático 6x7 - Requisito 2)
    const remainingSlots = 42 - days.length;
    for (let next = 1; next <= remainingSlots; next++) {
      const nextM = selectedMonth === 11 ? 0 : selectedMonth + 1;
      const nextY = selectedMonth === 11 ? selectedYear + 1 : selectedYear;
      const dateIso = `${nextY}-${String(nextM + 1).padStart(2, '0')}-${String(next).padStart(2, '0')}`;
      const dayOfWeek = (firstDayIndex + daysInCurrentMonth + next - 1) % 7;

      days.push({
        dayNumber: next,
        month: nextM,
        year: nextY,
        dateIso,
        isCurrentMonth: false,
        isHoje: dateIso === hojeIso,
        isSelected: dateIso === selectedDateIso,
        isDomingo: dayOfWeek === 0,
        isSabado: dayOfWeek === 6,
        feriadoNome: feriadosMap.get(dateIso),
        events: applications.filter(a => a.data === dateIso)
      });
    }

    return days;
  }, [selectedYear, selectedMonth, applications, feriadosMap, hojeIso, selectedDateIso]);

  // Status visual calculado (Requisito 1: apenas pendente após passar a data)
  const getEventStatusVisual = (app: FogApplication): 'REALIZADO' | 'PENDENTE' | 'AGENDADO' | 'CANCELADO' => {
    if (app.status === 'CANCELADO') return 'CANCELADO';
    if (app.status === 'REALIZADO') return 'REALIZADO';
    if (app.data < hojeIso) return 'PENDENTE';
    return 'AGENDADO';
  };

  // Quantidade de serviços no ano selecionado (Requisito 4)
  const servicosNoAno = useMemo(() => {
    return applications.filter(a => {
      if (!a.data) return false;
      const y = parseInt(a.data.split('-')[0], 10);
      return y === selectedYear;
    }).length;
  }, [applications, selectedYear]);

  // Grade matemática do Mini Calendário
  const miniCalendarDays = useMemo(() => {
    const firstDayIndex = new Date(miniYear, miniMonth, 1).getDay();
    const daysInCurrentMonth = new Date(miniYear, miniMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(miniYear, miniMonth, 0).getDate();

    const days: Array<{
      dayNumber: number;
      dateIso: string;
      isCurrentMonth: boolean;
      isHoje: boolean;
      isSelected: boolean;
      hasEvents: boolean;
    }> = [];

    // Mês anterior
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const prevM = miniMonth === 0 ? 12 : miniMonth;
      const prevY = miniMonth === 0 ? miniYear - 1 : miniYear;
      const dateIso = `${prevY}-${String(prevM).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const hasEvents = applications.some(a => a.data === dateIso);

      days.push({
        dayNumber: d,
        dateIso,
        isCurrentMonth: false,
        isHoje: dateIso === hojeIso,
        isSelected: dateIso === selectedDateIso,
        hasEvents
      });
    }

    // Mês atual
    for (let d = 1; d <= daysInCurrentMonth; d++) {
      const dateIso = `${miniYear}-${String(miniMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const hasEvents = applications.some(a => a.data === dateIso);

      days.push({
        dayNumber: d,
        dateIso,
        isCurrentMonth: true,
        isHoje: dateIso === hojeIso,
        isSelected: dateIso === selectedDateIso,
        hasEvents
      });
    }

    // Próximo mês: sempre completa até 42 slots (6 linhas fixas padrão Agosto) para manter dimensionamento estático
    const totalSlots = 42;
    const remaining = totalSlots - days.length;
    for (let d = 1; d <= remaining; d++) {
      const nextM = miniMonth === 11 ? 1 : miniMonth + 2;
      const nextY = miniMonth === 11 ? miniYear + 1 : miniYear;
      const dateIso = `${nextY}-${String(nextM).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const hasEvents = applications.some(a => a.data === dateIso);

      days.push({
        dayNumber: d,
        dateIso,
        isCurrentMonth: false,
        isHoje: dateIso === hojeIso,
        isSelected: dateIso === selectedDateIso,
        hasEvents
      });
    }

    return days;
  }, [miniYear, miniMonth, applications, hojeIso, selectedDateIso]);

  // Eventos da Data Selecionada
  const selectedDateEvents = useMemo(() => {
    return applications.filter(a => a.data === selectedDateIso);
  }, [applications, selectedDateIso]);

  // Formatação legível da Data Selecionada
  const selectedDateFormatted = useMemo(() => {
    if (!selectedDateIso) return { dia: '', mes: '', ano: 0, nomeSemana: '', isHoje: false, feriado: undefined };
    const [y, m, d] = selectedDateIso.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const diaSemanaIndex = dateObj.getDay();
    const nomeSemana = DIAS_SEMANA_COMPLETOS[diaSemanaIndex]?.nome || '';
    return {
      dia: String(d).padStart(2, '0'),
      mes: String(m).padStart(2, '0'),
      ano: y,
      nomeSemana,
      isHoje: selectedDateIso === hojeIso,
      feriado: feriadosMap.get(selectedDateIso)
    };
  }, [selectedDateIso, hojeIso, feriadosMap]);

  // Lista de serviços no mês corrente
  const mesAtualEvents = useMemo(() => {
    return applications.filter(a => {
      if (!a.data) return false;
      const [y, m] = a.data.split('-').map(Number);
      return y === selectedYear && m === selectedMonth + 1;
    });
  }, [applications, selectedYear, selectedMonth]);

  const horaFormatada = currentTime.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  if (!isAuthorized) {
    return (
      <div className="relative min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 selection:bg-amber-500 selection:text-slate-950 font-sans">
        <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
          <img 
            src="/fog_desinfestacao_bg.jpg?v=1" 
            alt="Controle de Pragas e Termonebulização" 
            className="w-full h-full object-cover object-center transform scale-105 opacity-[0.25]"
          />
          <div className="absolute inset-0 bg-slate-950/85"></div>
        </div>

        <div className="relative z-10 max-w-md w-full bg-slate-900/90 border border-slate-800 p-8 rounded-2xl shadow-2xl text-center space-y-4 backdrop-blur-md">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-500 flex items-center justify-center shadow-inner">
            <ShieldAlert size={32} />
          </div>
          {/* Logo CAPRI NEXUS Oficial conforme referência (Imagem 1) */}
          <div className="flex items-center justify-center gap-2.5 select-none">
            <TalosBrainLogo size={28} className="h-7 w-7 shrink-0" />
            <div className="flex items-center gap-1.5 font-black text-xl tracking-wider uppercase leading-none font-sans">
              <span className="text-slate-300">CAPRI</span>
              <span className="text-amber-400">NEXUS</span>
            </div>
          </div>
          <div className="space-y-1 pt-1">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-400 text-[11px] font-mono font-black tracking-wider uppercase">
              404 • PÁGINA NÃO ENCONTRADA
            </span>
            <h2 className="text-lg font-black text-white uppercase tracking-wide pt-1">
              Identificador Inválido ou Inexistente
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            O endereço informado não corresponde a nenhum recurso público ativo no sistema. Se você alterou o código manualmente, verifique o link original ou solicite o acesso legítimo.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 overflow-y-auto bg-slate-950 text-slate-100 selection:bg-amber-500 selection:text-slate-950 font-sans">
      {/* Background Oficial com 35% de Opacidade */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/fog_desinfestacao_bg.jpg?v=1" 
          alt="Controle de Pragas e Termonebulização" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/60 dark:bg-slate-950/75"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/10 via-transparent to-slate-950/80"></div>
      </div>

      <div className="relative z-10 p-3 sm:p-5 lg:p-7 space-y-4 max-w-[1600px] mx-auto min-h-screen flex flex-col pb-12">
        
        {/* =========================================================================
            1. CABEÇALHO DO PAINEL EXTERNO (Identificação Oficial CAPRI NEXUS)
           ========================================================================= */}
        <header className="bg-slate-900/90 backdrop-blur-md rounded-2xl border border-slate-800 px-4 py-3 sm:px-6 sm:py-3.5 shadow-xl flex flex-col md:flex-row items-center justify-between gap-3 shrink-0">
          {/* Esquerda: Logo CAPRI NEXUS Oficial */}
          <div className="flex items-center gap-2.5 shrink-0 select-none">
            <TalosBrainLogo size={32} className="h-8 w-8 shrink-0" />
            <div className="flex items-center gap-1.5 font-black text-xl tracking-wider uppercase whitespace-nowrap leading-none font-sans">
              <span className="text-slate-300">CAPRI</span>
              <span className="text-amber-400">NEXUS</span>
            </div>
          </div>

          {/* Centro: Título centralizado na frente */}
          <div className="flex-1 flex items-center justify-center text-center px-2">
            <h1 className="text-base sm:text-lg lg:text-xl font-black text-white uppercase tracking-wider font-sans">
              CALENDÁRIO DE TERMONEBULIZAÇÃO
            </h1>
          </div>

          {/* Direita: Somente o relógio com tamanho aumentado (Requisito 6) */}
          <div className="flex items-center justify-end shrink-0">
            <div className="px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl bg-slate-950/85 border border-slate-800 text-amber-400 font-black text-base sm:text-lg shadow-inner flex items-center gap-2.5 font-mono ring-1 ring-amber-500/20">
              <Clock size={19} className="text-amber-400" />
              <span className="tracking-wider">{horaFormatada}</span>
            </div>
          </div>
        </header>

        {/* =========================================================================
            CARD CONTAINER DO MÓDULO (Hospeda o Calendário com Área Própria)
           ========================================================================= */}
        <div className="bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-800/80 p-3 sm:p-5 lg:p-6 shadow-xl">
          
          {/* =========================================================================
              CALENDÁRIO INDEPENDENTE (Área Própria, formato retangular, bordas próprias)
              - Design próprio estilo aplicativo desktop de calendário
              - Cabeçalho integrado: [ ‹ ] [ › ] | HOJE | MÊS [ ANO CLICÁVEL ]
              - Painel Lateral: Mini Navegador + Agenda da Data Selecionada + Legenda
              - Painel Principal: Calendário Mensal Dominante
             ========================================================================= */}
          <div className="bg-slate-950 rounded-xs sm:rounded-sm border-2 border-slate-700/90 shadow-2xl flex flex-col ring-1 ring-white/5 relative z-20">
          
          {/* CABEÇALHO INTEGRADO DO CALENDÁRIO */}
          <div className="p-3 sm:p-3.5 border-b border-slate-800 bg-slate-950/90 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0 relative z-40">
            {/* Controles de Navegação: Setas Lado a Lado + Hoje + Mês + Ano Clicável (Requisitos 7 e 8) */}
            <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
              {/* Setas de navegação lado a lado no canto superior esquerdo (Requisito 7) */}
              <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-700 shadow-2xs">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="p-1.5 sm:p-2 rounded hover:bg-slate-800 text-slate-300 transition cursor-pointer"
                  title="Mês Anterior"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="p-1.5 sm:p-2 rounded hover:bg-slate-800 text-slate-300 transition cursor-pointer"
                  title="Próximo Mês"
                >
                  <ChevronRight size={18} />
                </button>
              </div>

              {/* Botão HOJE */}
              <button
                type="button"
                onClick={handleGoToday}
                className="px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider bg-slate-900 hover:bg-slate-800 text-slate-100 border border-slate-700 transition shadow-2xs cursor-pointer flex items-center gap-1.5"
              >
                <CalendarIcon size={13} className="text-amber-500" />
                <span>Hoje</span>
              </button>

              {/* Identificação do Período: MÊS e ANO CLICÁVEL (Requisito 7) */}
              <div className="flex items-center gap-2 pl-1">
                <span className="text-base sm:text-xl font-black text-white uppercase tracking-wider font-sans">
                  {MESES_NOMES[selectedMonth]}
                </span>

                {/* ANO: Mesma linguagem visual do mês, texto branco, contorno amarelo (Requisito 7) */}
                <div className="relative inline-block">
                  <button
                    type="button"
                    onClick={() => setIsYearSelectorOpen(prev => !prev)}
                    className="px-3 py-1 rounded-lg border-2 border-amber-500 bg-amber-500/10 hover:bg-amber-500/20 text-white font-black text-base sm:text-xl font-sans tracking-wider transition-all cursor-pointer shadow-xs flex items-center gap-1.5 ring-1 ring-amber-500/30 active:scale-95"
                    title="Clique para alterar o ano"
                  >
                    <span>{selectedYear}</span>
                    <span className="text-xs text-amber-400">▼</span>
                  </button>

                  {isYearSelectorOpen && (
                    <>
                      <div 
                        className="fixed inset-0 z-40" 
                        onClick={() => setIsYearSelectorOpen(false)} 
                      />
                      <div className="absolute left-0 mt-1 z-50 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-1.5 min-w-[110px] flex flex-col gap-1 max-h-52 overflow-y-auto ring-1 ring-white/10">
                        {availableYears.map(yr => (
                          <button
                            key={yr}
                            type="button"
                            onClick={() => {
                              setSelectedYear(yr);
                              setIsYearSelectorOpen(false);
                            }}
                            className={`px-3 py-1.5 rounded-lg text-left text-xs font-mono font-bold transition flex items-center justify-between cursor-pointer ${
                              yr === selectedYear 
                                ? 'bg-amber-500 text-slate-950 font-black' 
                                : 'text-slate-200 hover:bg-slate-800'
                            }`}
                          >
                            <span>{yr}</span>
                            {yr === selectedYear && <CheckCircle2 size={12} />}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* STATUS E CENTRAL DE NOTIFICAÇÕES (Requisito 5: Notificação junto dos indicadores) */}
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap text-xs select-none justify-end shrink-0">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-blue-500/40 bg-blue-500/10 text-blue-300 font-bold text-[10px] uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span>
                <span>Agendado</span>
              </span>

              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-500/40 bg-amber-500/10 text-amber-300 font-bold text-[10px] uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                <span>Pendente</span>
              </span>

              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 font-bold text-[10px] uppercase tracking-wider">
                <CheckCircle2 size={11} className="text-emerald-400" />
                <span>Realizado</span>
              </span>

              {/* ÍCONE DE NOTIFICAÇÃO MOVIDO PARA O CABEÇALHO JUNTO DOS INDICADORES (Requisito 5) */}
              <FogNotificationCenter
                applications={applications}
                hojeIso={hojeIso}
                isReadOnly={true}
                onSelectApp={(app) => {
                  setSelectedDateIso(app.data);
                  setSelectedEvent(app);
                }}
              />
            </div>
          </div>

          {/* CORPO DO CALENDÁRIO: PAINEL LATERAL ESQUERDO + GRADE MENSAL DOMINANTE */}
          <div className="flex flex-col lg:flex-row divide-y lg:divide-y-0 lg:divide-x divide-slate-800 min-h-[680px] flex-1">
            
            {/* =========================================================================
                PAINEL LATERAL ESQUERDO ESTILO OUTLOOK:
                1. MINI NAVEGADOR DE DATAS (Mini Calendário)
                2. AGENDA DA DATA SELECIONADA
                3. LEGENDA DE SERVIÇOS
               ========================================================================= */}
            <aside className="w-full lg:w-80 shrink-0 p-4 space-y-4 bg-slate-950/70 flex flex-col justify-between">
              <div className="space-y-4">
                
                {/* 1. MINI CALENDÁRIO AUXILIAR (Navegador de Datas do Outlook com Período Centralizado - Requisito 9) */}
                <div className="bg-slate-900/90 rounded-md border border-slate-800 p-3 shadow-xs">
                  {/* Cabeçalho do Mini Calendário Centralizado */}
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
                    <button
                      type="button"
                      onClick={handleMiniPrevMonth}
                      className="p-1 rounded hover:bg-slate-800 text-slate-400 transition cursor-pointer"
                      title="Mês Anterior (Mini)"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <span className="text-xs font-black uppercase tracking-wider text-slate-200 font-sans text-center flex-1">
                      {MESES_NOMES[miniMonth]} {miniYear}
                    </span>
                    <button
                      type="button"
                      onClick={handleMiniNextMonth}
                      className="p-1 rounded hover:bg-slate-800 text-slate-400 transition cursor-pointer"
                      title="Próximo Mês (Mini)"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>

                  {/* Dias da Semana (D S T Q Q S S) */}
                  <div className="grid grid-cols-7 text-center text-[10px] font-black text-slate-400 mb-1 select-none">
                    <span>D</span>
                    <span>S</span>
                    <span>T</span>
                    <span>Q</span>
                    <span>Q</span>
                    <span>S</span>
                    <span>S</span>
                  </div>

                  {/* Grade Mini */}
                  <div className="grid grid-cols-7 grid-rows-6 gap-0.5 text-center text-xs">
                    {miniCalendarDays.map((miniDia, idx) => {
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSelectDate(miniDia.dateIso)}
                          className={`w-7 h-7 mx-auto rounded-lg text-[11px] font-bold font-mono transition-all flex flex-col items-center justify-center relative cursor-pointer ${
                            miniDia.isSelected
                              ? 'bg-amber-500 text-slate-950 font-black shadow-xs scale-105'
                              : miniDia.isHoje
                              ? 'text-amber-500 font-black border border-amber-500/50 bg-amber-500/10'
                              : !miniDia.isCurrentMonth
                              ? 'text-slate-600 hover:text-slate-300'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <span>{miniDia.dayNumber}</span>
                          {miniDia.hasEvents && !miniDia.isSelected && (
                            <span className="w-1 h-1 rounded-full bg-amber-500 -mt-0.5" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. AGENDA DA DATA SELECIONADA */}
                <div className="bg-slate-900/90 rounded-md border border-slate-800 p-3.5 shadow-xs space-y-3">
                  {/* Cabeçalho da Agenda do Dia */}
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <div className="flex items-center gap-2">
                      <Clock size={16} className="text-amber-500" />
                      <div>
                        <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">
                          AGENDA DA DATA SELECIONADA
                        </span>
                        <h3 className="text-xs font-black text-white uppercase">
                          {selectedDateFormatted.dia}/{selectedDateFormatted.mes}/{selectedDateFormatted.ano} • {selectedDateFormatted.nomeSemana}
                        </h3>
                      </div>
                    </div>

                    {selectedDateFormatted.isHoje && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-400 font-black text-[9px] uppercase tracking-wider">
                        HOJE
                      </span>
                    )}
                  </div>

                  {/* Banner de Feriado */}
                  {selectedDateFormatted.feriado && (
                    <div className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[11px] font-black uppercase flex items-center gap-1.5 shadow-2xs">
                      <span>🚩</span>
                      <span>FERIADO: {selectedDateFormatted.feriado}</span>
                    </div>
                  )}

                  {/* Lista de Compromissos do Dia */}
                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                    {selectedDateEvents.length > 0 ? (
                      selectedDateEvents.map(ev => {
                        const tipo = normalizarTipoServico(ev);
                        const cfg = SERVICE_CONFIG[tipo];
                        const statusVisual = getEventStatusVisual(ev);
                        const isRealizado = statusVisual === 'REALIZADO';
                        const isCancelado = statusVisual === 'CANCELADO';
                        const isUpcoming = isUpcomingApplication(ev, hojeIso);
                        const isPending = statusVisual === 'PENDENTE';

                        return (
                          <div
                            key={ev.id}
                            onClick={() => setSelectedEvent(ev)}
                            className={`p-2.5 rounded-xl border text-xs transition-all shadow-xs cursor-pointer hover:scale-[1.01] ${
                              isRealizado
                                ? `${cfg.bgSolid} ${cfg.textSolid} border ${cfg.borderSolid}`
                                : isCancelado
                                ? 'bg-slate-800/90 text-slate-300 border border-dashed border-rose-500/60 opacity-85'
                                : isPending
                                ? 'bg-amber-600 text-white border border-amber-400/60'
                                : `${cfg.bgSolid} ${cfg.textSolid} border ${cfg.borderSolid}`
                            } ${isUpcoming && !isRealizado && !isCancelado ? 'shadow-[0_0_12px_rgba(245,158,11,0.35)] animate-pulse' : ''}`}
                          >
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-[11px] opacity-90 flex items-center gap-1">
                                  <CalendarIcon size={11} className="opacity-75" />
                                  {ev.data.split('-').reverse().join('/')}
                                </span>
                                {ev.horaInicio && (
                                  <span className="font-mono text-[10px] font-bold text-amber-300 flex items-center gap-0.5">
                                    <Clock size={10} />
                                    {ev.horaInicio}
                                  </span>
                                )}
                              </div>

                              {isRealizado ? (
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase text-emerald-300">
                                  <CheckCircle2 size={11} />
                                  <span>OK</span>
                                </span>
                              ) : isCancelado ? (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-rose-950/80 text-rose-300 border border-rose-500/30 flex items-center gap-0.5">
                                  <Ban size={9} />
                                  <span>CANCELADO</span>
                                </span>
                              ) : isPending ? (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-black/40 text-amber-300">
                                  PENDENTE
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-black/30 text-blue-200">
                                  AGENDADO
                                </span>
                              )}
                            </div>

                            <div className={`flex items-center gap-1.5 font-bold text-xs ${isCancelado ? 'line-through text-slate-400' : ''}`}>
                              {renderServiceIcon(tipo, 14)}
                              <span className="truncate">{cfg.label || tipo}</span>
                            </div>

                            {ev.observacoes && (
                              <div className="mt-1 text-[10px] text-amber-200/90 bg-black/25 px-2 py-1 rounded border border-amber-500/20 italic line-clamp-2">
                                Obs: {ev.observacoes}
                              </div>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div className="py-6 text-center text-slate-400 space-y-1">
                        <p className="text-xs font-bold text-slate-300">Nenhum serviço programado</p>
                        <p className="text-[11px] text-slate-500">Não há agendamentos nesta data.</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* LEGENDA DE SERVIÇOS (Requisitos 3 e 4) */}
                <div className="bg-slate-900/90 rounded border border-slate-800 p-3 shadow-xs space-y-2">
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
                    <span className="text-[11px] font-bold uppercase text-slate-300 tracking-wider">
                      LEGENDA DE SERVIÇOS
                    </span>
                  </div>
                  <div className="space-y-1.5 text-xs text-left">
                    <div className="flex items-center justify-start gap-2 p-2 rounded-lg bg-gradient-to-r from-rose-800 via-rose-900 to-rose-950 text-white font-medium text-xs border border-rose-400/60 shadow-xs text-left">
                      {renderServiceIcon('Dedetização — Armazém e Portaria', 14, 'text-rose-200 shrink-0')}
                      <span className="truncate">Dedetização — Armazém e Portaria</span>
                    </div>

                    <div className="flex items-center justify-start gap-2 p-2 rounded-lg bg-gradient-to-r from-blue-700 via-blue-800 to-indigo-950 text-white font-medium text-xs border border-blue-400/60 shadow-xs text-left">
                      {renderServiceIcon('Dedetização — Escritório', 14, 'text-blue-200 shrink-0')}
                      <span className="truncate">Dedetização — Escritório</span>
                    </div>

                    <div className="flex items-center justify-start gap-2 p-2 rounded-lg bg-gradient-to-r from-slate-800 via-slate-900 to-zinc-950 text-white font-medium text-xs border border-amber-500/50 shadow-xs text-left">
                      {renderServiceIcon('FOG — Armazém (Termonebulização)', 14, 'text-amber-400 shrink-0')}
                      <span className="truncate">FOG — Armazém (Termonebulização)</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Quantidade de Serviços no Ano e Orientação (Requisito 8) */}
              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-center space-y-1">
                <p className="font-bold text-amber-400 text-sm">
                  {servicosNoAno} {servicosNoAno === 1 ? 'serviço registrado' : 'serviços registrados'} em {selectedYear}
                </p>
                <p className="text-xs text-slate-300">
                  Clique no dia para abrir a agenda da data.
                </p>
              </div>
            </aside>

            {/* =========================================================================
                CALENDÁRIO PRINCIPAL MENSAL (CANVAS DOMINANTE - Requisitos 1, 2, 3, 4, 9, 10)
               ========================================================================= */}
            <main className="flex-1 flex flex-col min-w-0 overflow-x-auto">
              <div className="min-w-[720px] lg:min-w-0 flex-1 flex flex-col">
                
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

                {/* GRADE DE DIAS (7 COLUNAS x 6 LINHAS FIXAS = 42 SLOTS - Requisitos 1, 2, 10) */}
                <div className="grid grid-cols-7 grid-rows-6 divide-x divide-y divide-slate-800 flex-1">
                  {calendarDays.map((dia, index) => {
                    const hasUpcoming = dia.events.some(ev => isUpcomingApplication(ev, hojeIso) && ev.status !== 'REALIZADO');
                    // Requisito 1: Somente pendente após a data ter passado (dia.dateIso < hojeIso)
                    const hasPending = dia.events.some(ev => Boolean(ev.data) && ev.data < hojeIso && ev.status !== 'REALIZADO');
                    const isImportantDay = hasUpcoming || hasPending;

                    return (
                      <div
                        key={dia.dateIso || index}
                        onClick={() => handleSelectDate(dia.dateIso)}
                        className={`h-full min-h-[80px] sm:min-h-[86px] lg:min-h-[92px] p-1.5 sm:p-2 flex flex-col justify-start transition-colors relative overflow-hidden cursor-pointer ${
                          dia.isSelected
                            ? 'ring-2 ring-amber-500 bg-amber-500/[0.08] z-10'
                            : dia.isHoje
                            ? 'ring-1 ring-amber-500/60 bg-amber-500/[0.04]'
                            : !dia.isCurrentMonth
                            ? 'bg-slate-950/60 opacity-60 hover:opacity-90'
                            : isImportantDay
                            ? 'border border-amber-500/40 shadow-[inset_0_0_12px_rgba(245,158,11,0.08)] bg-amber-500/[0.02]'
                            : dia.feriadoNome
                            ? 'bg-rose-500/[0.04] hover:bg-slate-800/60'
                            : dia.isDomingo
                            ? 'bg-rose-500/[0.02] hover:bg-slate-800/60'
                            : dia.isSabado
                            ? 'bg-amber-500/[0.02] hover:bg-slate-800/60'
                            : 'bg-slate-900/40 hover:bg-slate-800/60'
                        }`}
                      >
                        {/* Número do dia centralizado ao fundo em marca d'água branca e sutil, reduzido proporcionalmente */}
                        <span 
                          aria-hidden="true" 
                          className={`absolute inset-0 flex items-center justify-center text-2xl sm:text-3xl lg:text-4xl font-black font-mono select-none pointer-events-none transition-opacity ${
                            dia.isCurrentMonth
                              ? 'opacity-[0.14] text-white'
                              : 'opacity-[0.05] text-slate-500'
                          }`}
                        >
                          {dia.dayNumber}
                        </span>

                        {/* Conteúdo sobreposto à marca d'água (Requisitos 3 e 4) */}
                        <div className="relative z-10 flex flex-col gap-1 w-full h-full">
                          {/* Indicador HOJE discreto */}
                          {dia.isHoje && (
                            <div className="flex justify-center -mt-0.5">
                              <span className="text-[8px] font-black uppercase tracking-wider text-amber-400 px-1.5 py-0.2 bg-amber-500/15 rounded-full border border-amber-500/30 font-mono shadow-xs">
                                HOJE
                              </span>
                            </div>
                          )}

                          {/* Requisito 3: Destaque Visual de Feriado Nacional Centralizado e Clicável com Modal de Detalhes */}
                          {dia.feriadoNome && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectDate(dia.dateIso);
                                setSelectedHoliday({ nome: dia.feriadoNome!, dataIso: dia.dateIso });
                              }}
                              className="w-full px-1.5 py-0.5 rounded bg-rose-500/25 hover:bg-rose-500/35 text-rose-200 border border-rose-500/40 text-[9px] sm:text-[10px] font-black flex items-center justify-center gap-1 truncate shadow-xs transition cursor-pointer select-none active:scale-95"
                              title={`Clique para ver detalhes do feriado: ${dia.feriadoNome}`}
                            >
                              <span className="shrink-0">🚩</span>
                              <span className="truncate uppercase font-black tracking-wider text-center">
                                {dia.feriadoNome}
                              </span>
                            </button>
                          )}

                          {/* Requisito 4: Agendamentos / Serviços abaixo do feriado, centralizados na célula, com tooltip de resumo no hover e detalhes ao clicar */}
                          <div className="space-y-1 w-full flex flex-col items-center">
                            {dia.events.map(ev => {
                              const tipo = normalizarTipoServico(ev);
                              const cfg = SERVICE_CONFIG[tipo];
                              const statusVisual = getEventStatusVisual(ev);
                              const isRealizado = statusVisual === 'REALIZADO';
                              const isCancelado = statusVisual === 'CANCELADO';
                              const isUpcoming = isUpcomingApplication(ev, hojeIso);
                              const isPending = statusVisual === 'PENDENTE';
                              const dataFmt = ev.data.split('-').reverse().join('/');
                              const statusLabel = isRealizado
                                ? 'Realizado'
                                : isCancelado
                                ? 'Cancelado'
                                : isPending
                                ? 'Pendente de Confirmação'
                                : 'Agendado';
                              const resumoTooltip = `${cfg.label || tipo}\nData: ${dataFmt}\nStatus: ${statusLabel}${ev.horaInicio ? `\nHorário: ${ev.horaInicio}${ev.horaTermino ? ` às ${ev.horaTermino}` : ''}` : ''}${ev.galpaoSetor ? `\nLocal: ${ev.galpaoSetor}` : ''}${ev.observacoes ? `\nObs: ${ev.observacoes}` : ''}`;

                              return (
                                <div
                                  key={ev.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSelectDate(dia.dateIso);
                                    setSelectedEvent(ev);
                                  }}
                                  title={resumoTooltip}
                                  className={`w-full max-w-[98%] p-1.5 sm:p-2 rounded-lg text-xs transition-all shadow-md ${
                                    isRealizado
                                      ? `${cfg.bgSolid} ${cfg.textSolid} border ${cfg.borderSolid}`
                                      : isCancelado
                                      ? 'bg-slate-800/90 text-slate-300 border border-dashed border-rose-500/70 opacity-80 hover:opacity-100'
                                      : isPending
                                      ? 'bg-amber-600 text-white border border-amber-400/60'
                                      : `${cfg.bgSolid} ${cfg.textSolid} border ${cfg.borderSolid}`
                                  } ${isUpcoming && !isRealizado && !isCancelado ? 'shadow-[0_0_10px_rgba(245,158,11,0.35)] animate-pulse' : ''} hover:scale-[1.01] hover:brightness-110 cursor-pointer text-center`}
                                >
                                  <div className="flex items-center justify-between gap-1 leading-tight">
                                    <span className={`truncate flex items-center justify-center gap-1 font-bold text-[10px] sm:text-[11px] flex-1 text-center ${isCancelado ? 'line-through text-slate-400' : ''}`}>
                                      {renderServiceIcon(tipo, 11)}
                                      <span className="truncate">{ev.horaInicio ? `${ev.horaInicio} ` : ''}{cfg.label || tipo}</span>
                                    </span>

                                    {isRealizado ? (
                                      <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase text-emerald-300 shrink-0" title="Realizado">
                                        <CheckCircle2 size={11} className="text-emerald-300" />
                                      </span>
                                    ) : isCancelado ? (
                                      <span className="text-[8px] sm:text-[9px] font-black uppercase text-rose-300 shrink-0" title="Cancelado">
                                        CANC
                                      </span>
                                    ) : isUpcoming ? (
                                      <span className="px-1 py-0.2 rounded bg-amber-400 text-slate-950 text-[7px] sm:text-[8px] font-black uppercase tracking-wider shrink-0" title="Aplicação Próxima">
                                        PRÓX
                                      </span>
                                    ) : isPending ? (
                                      <span className="text-[8px] sm:text-[9px] font-black uppercase text-amber-300 shrink-0" title="Pendente de Confirmação">
                                        PEND
                                      </span>
                                    ) : (
                                      <span className="text-[8px] sm:text-[9px] font-black uppercase text-blue-200 shrink-0" title="Agendado">
                                        AGEND
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </main>
          </div>
        </div>
      </div>

        {/* =========================================================================
            3. MODAL DE DETALHES DO FERIADO NACIONAL (Requisito 3)
           ========================================================================= */}
        {selectedHoliday && (
          <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-slate-900 rounded-xl border border-slate-800 shadow-2xl max-w-sm w-full overflow-hidden">
              <div className="p-4 bg-rose-950/50 border-b border-rose-800/40 text-rose-300 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xl">🚩</span>
                  <h3 className="font-black text-sm uppercase tracking-wider">Feriado Nacional</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedHoliday(null)}
                  className="p-1 rounded-lg bg-black/20 hover:bg-black/40 text-rose-200 transition cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="p-4 space-y-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800">
                  <span className="text-[10px] font-black uppercase text-slate-400 block mb-0.5">Identificação</span>
                  <p className="text-sm font-bold text-white uppercase">{selectedHoliday.nome}</p>
                </div>
                <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800">
                  <span className="text-[10px] font-black uppercase text-slate-400 block mb-0.5">Data</span>
                  <p className="text-xs font-mono font-bold text-rose-300">{selectedHoliday.dataIso.split('-').reverse().join('/')}</p>
                </div>
                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setSelectedHoliday(null)}
                    className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-bold transition cursor-pointer"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            4. MODAL DE CONSULTA DE DETALHES DA APLICAÇÃO (SOMENTE LEITURA)
           ========================================================================= */}
        {selectedEvent && (
          <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-slate-900 rounded-xl border border-slate-800 shadow-2xl max-w-lg w-full overflow-hidden">
              {(() => {
                const tipo = normalizarTipoServico(selectedEvent);
                const cfg = SERVICE_CONFIG[tipo];
                const statusVisual = getEventStatusVisual(selectedEvent);
                const isRealizado = statusVisual === 'REALIZADO';
                const isCancelado = statusVisual === 'CANCELADO';

                return (
                  <div className={`p-5 ${isCancelado ? 'bg-slate-800 border-rose-900/40' : cfg.bgSolid} text-white flex items-start justify-between border-b ${isCancelado ? 'border-rose-900/40' : cfg.borderSolid}`}>
                    <div>
                      <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded inline-block mb-1 ${
                        isCancelado 
                          ? 'bg-rose-500/30 text-rose-300 border border-rose-500/40' 
                          : 'bg-black/30 text-white/90'
                      }`}>
                        {isRealizado 
                          ? '✅ Aplicação Realizada' 
                          : isCancelado 
                          ? '🚫 Aplicação Cancelada' 
                          : (statusVisual === 'PENDENTE' ? '🟠 Pendente de Confirmação' : '🟦 Aplicação Agendada')}
                      </span>
                      <h3 className={`text-lg font-black leading-tight ${isCancelado ? 'line-through text-slate-300' : ''}`}>
                        {tipo}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedEvent(null)}
                      className="p-1 rounded-lg bg-black/20 hover:bg-black/40 text-white transition cursor-pointer"
                    >
                      <X size={18} />
                    </button>
                  </div>
                );
              })()}

              <div className="p-5 space-y-3.5 text-xs">
                {/* Grid: Data da Aplicação e Horário Agendado */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
                    <span className="text-[10px] font-black uppercase text-slate-400 block mb-0.5 flex items-center gap-1">
                      <CalendarDays size={12} className="text-amber-500" />
                      Data da Aplicação
                    </span>
                    <span className="text-sm font-mono font-bold text-white">
                      {selectedEvent.data.split('-').reverse().join('/')}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
                    <span className="text-[10px] font-black uppercase text-slate-400 block mb-0.5 flex items-center gap-1">
                      <Clock size={12} className="text-amber-500" />
                      Horário Agendado
                    </span>
                    <span className="text-sm font-mono font-bold text-amber-400">
                      {selectedEvent.horaInicio 
                        ? `${selectedEvent.horaInicio}${selectedEvent.horaTermino ? ` às ${selectedEvent.horaTermino}` : ''}` 
                        : 'Horário comercial'}
                    </span>
                  </div>
                </div>

                {/* Status */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/80 border border-slate-800">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-black block">Status</span>
                    <span className={`inline-flex items-center gap-1.5 font-bold text-xs mt-0.5 ${
                      selectedEvent.status === 'REALIZADO'
                        ? 'text-emerald-400'
                        : selectedEvent.status === 'CANCELADO'
                        ? 'text-rose-400'
                        : selectedEvent.status === 'PENDENTE'
                        ? 'text-amber-400'
                        : 'text-blue-400'
                    }`}>
                      {selectedEvent.status === 'REALIZADO' && <CheckCircle2 size={14} />}
                      {selectedEvent.status === 'CANCELADO' && <Ban size={14} />}
                      {selectedEvent.status === 'REALIZADO' 
                        ? 'Realizado' 
                        : selectedEvent.status === 'CANCELADO' 
                        ? 'Cancelado' 
                        : (selectedEvent.status === 'PENDENTE' ? 'Pendente' : 'Agendado')}
                    </span>
                  </div>

                  {isUpcomingApplication(selectedEvent, hojeIso) && selectedEvent.status !== 'REALIZADO' && selectedEvent.status !== 'CANCELADO' && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-black text-[10px] uppercase tracking-wider animate-pulse flex items-center gap-1 shadow-md shadow-amber-400/20">
                      <Zap size={12} />
                      Aplicação Próxima
                    </span>
                  )}
                </div>

                {/* Observações quando existir */}
                {selectedEvent.observacoes && (
                  <div className="p-3.5 bg-amber-950/20 rounded-xl border border-amber-500/30">
                    <span className="text-[10px] font-black uppercase text-amber-400 block mb-1 flex items-center gap-1">
                      <FileText size={12} />
                      Observações do Serviço
                    </span>
                    <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap font-medium">
                      {selectedEvent.observacoes}
                    </p>
                  </div>
                )}

                {selectedEvent.dataRealizacao && (
                  <div className="p-3 bg-emerald-950/30 rounded-xl border border-emerald-800/40 text-emerald-300 text-center font-mono">
                    ✓ Serviço confirmado e concluído em {new Date(selectedEvent.dataRealizacao).toLocaleString('pt-BR')}.
                  </div>
                )}

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(null)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

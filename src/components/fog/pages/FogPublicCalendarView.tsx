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
  ShieldAlert
} from 'lucide-react';

export const FogPublicCalendarView: React.FC = () => {
  const { token: routeToken } = useParams<{ token?: string }>();

  // Extrai e valida o token público exclusivo (/v/:token ou parâmetro legado)
  const currentToken = useMemo(() => {
    if (routeToken) return routeToken;
    if (typeof window !== 'undefined') {
      const hashMatch = window.location.hash.match(/\/(?:r|v)\/([^?#/]+)/);
      if (hashMatch) return hashMatch[1];
      const pathMatch = window.location.pathname.match(/\/(?:r|v)\/([^?#/]+)/);
      if (pathMatch) return pathMatch[1];
      const params = new URLSearchParams(window.location.search);
      if (params.get('token')) return params.get('token');
      const hashQuery = window.location.hash.includes('?') ? window.location.hash.split('?')[1] : '';
      if (hashQuery) {
        const hashParams = new URLSearchParams(hashQuery);
        if (hashParams.get('token')) return hashParams.get('token');
      }
    }
    // Requisito 11: Acesso anônimo sem login - fallback para token canônico
    return CANONICAL_SHARE_TOKEN;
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
  // Requisitos 6 & 10: Dimensionamento fixo de 42 slots e somente 1 mês visível
  const calendarDays = useMemo(() => {
    const firstDayIndex = new Date(selectedYear, selectedMonth, 1).getDay();
    const daysInCurrentMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();

    const days: Array<{
      dayNumber: number;
      month: number;
      dateIso: string;
      isCurrentMonth: boolean;
      isHoje: boolean;
      isSelected: boolean;
      isDomingo: boolean;
      isSabado: boolean;
      feriadoNome?: string;
      events: FogApplication[];
      isEmptySlot?: boolean;
    }> = [];

    // 1. Slots vazios antes do dia 1 (sem exibir dias do mês anterior)
    for (let i = 0; i < firstDayIndex; i++) {
      days.push({
        dayNumber: 0,
        month: selectedMonth,
        dateIso: `empty-prev-${i}`,
        isCurrentMonth: false,
        isHoje: false,
        isSelected: false,
        isDomingo: i === 0,
        isSabado: i === 6,
        events: [],
        isEmptySlot: true
      });
    }

    // 2. Dias do mês atual (estritamente do dia 1 ao daysInCurrentMonth)
    for (let d = 1; d <= daysInCurrentMonth; d++) {
      const dateIso = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayOfWeek = new Date(selectedYear, selectedMonth, d).getDay();

      days.push({
        dayNumber: d,
        month: selectedMonth,
        dateIso,
        isCurrentMonth: true,
        isHoje: dateIso === hojeIso,
        isSelected: dateIso === selectedDateIso,
        isDomingo: dayOfWeek === 0,
        isSabado: dayOfWeek === 6,
        feriadoNome: feriadosMap.get(dateIso),
        events: applications.filter(a => a.data === dateIso),
        isEmptySlot: false
      });
    }

    // 3. Slots vazios após o fim do mês até totalizar exatamente 42 slots (grid fixo estático 6x7)
    const remainingSlots = 42 - days.length;
    for (let next = 1; next <= remainingSlots; next++) {
      const dayOfWeek = (firstDayIndex + daysInCurrentMonth + next - 1) % 7;
      days.push({
        dayNumber: 0,
        month: selectedMonth,
        dateIso: `empty-next-${next}`,
        isCurrentMonth: false,
        isHoje: false,
        isSelected: false,
        isDomingo: dayOfWeek === 0,
        isSabado: dayOfWeek === 6,
        events: [],
        isEmptySlot: true
      });
    }

    return days;
  }, [selectedYear, selectedMonth, applications, feriadosMap, hojeIso, selectedDateIso]);

  // Status visual calculado (Requisito 1: apenas pendente após passar a data)
  const getEventStatusVisual = (app: FogApplication): 'REALIZADO' | 'PENDENTE' | 'AGENDADO' => {
    if (app.status === 'REALIZADO') return 'REALIZADO';
    if (app.status === 'CANCELADO') return 'AGENDADO';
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

    // Próximo mês
    const totalSlots = days.length > 35 ? 42 : 35;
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
    <div className="relative min-h-screen bg-slate-950 text-slate-100 selection:bg-amber-500 selection:text-slate-950 font-sans">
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

      <div className="relative z-10 p-3 sm:p-5 lg:p-7 space-y-4 max-w-[1600px] mx-auto min-h-screen flex flex-col">
        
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

          {/* Centro: Título centralizado com Ícone de Notificações Integrado (Requisitos 13, 14 e 15) */}
          <div className="flex-1 flex items-center justify-center gap-3 text-center px-2">
            <h1 className="text-base sm:text-lg lg:text-xl font-black text-white uppercase tracking-wider font-sans">
              CALENDÁRIO DE TERMONEBULIZAÇÃO
            </h1>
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

          {/* Direita: Somente o relógio */}
          <div className="flex items-center justify-end shrink-0">
            <div className="px-3.5 py-1.5 rounded-xl bg-slate-950/80 border border-slate-800 text-amber-400 font-black text-sm shadow-inner flex items-center gap-2 font-mono">
              <Clock size={15} className="text-amber-400/80" />
              <span>{horaFormatada}</span>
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
          <div className="bg-slate-950 rounded-xs sm:rounded-sm border-2 border-slate-700/90 shadow-2xl overflow-hidden flex flex-col ring-1 ring-white/5">
          
          {/* CABEÇALHO INTEGRADO DO CALENDÁRIO */}
          <div className="p-3 sm:p-3.5 border-b border-slate-800 bg-slate-950/90 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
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

              {/* Identificação do Período: MÊS e ANO CLICÁVEL (Requisitos 7 & 8) */}
              <div className="flex items-center gap-2 pl-1">
                <span className="text-base sm:text-xl font-black text-white uppercase tracking-wider font-sans">
                  {MESES_NOMES[selectedMonth]}
                </span>

                {/* ANO CLICÁVEL COM DESTAQUE VISUAL (Requisito 8 - Sem lista suspensa nativa) */}
                <div className="relative inline-block">
                  <button
                    type="button"
                    onClick={() => setIsYearSelectorOpen(prev => !prev)}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/40 hover:border-amber-500 font-mono font-black text-sm sm:text-base transition-all cursor-pointer shadow-xs flex items-center gap-1 ring-1 ring-amber-500/20 active:scale-95"
                    title="Clique para alterar o ano"
                  >
                    <span>{selectedYear}</span>
                    <span className="text-[10px] text-amber-500">▼</span>
                  </button>

                  {isYearSelectorOpen && (
                    <>
                      <div 
                        className="fixed inset-0 z-40" 
                        onClick={() => setIsYearSelectorOpen(false)} 
                      />
                      <div className="absolute left-0 mt-1 z-50 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-1.5 min-w-[110px] flex flex-col gap-1 max-h-52 overflow-y-auto ring-1 ring-white/10">
                        <span className="text-[10px] uppercase font-bold text-slate-400 px-2 py-1">Anos Cadastrados</span>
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

            {/* STATUS SUBIRAM PARA O TOPO */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap text-xs select-none justify-end shrink-0">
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
            </div>
          </div>

          {/* CORPO DO CALENDÁRIO: PAINEL LATERAL ESQUERDO + GRADE MENSAL DOMINANTE */}
          <div className="flex flex-col lg:flex-row divide-y lg:divide-y-0 lg:divide-x divide-slate-800 flex-1">
            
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
                  <div className="grid grid-cols-7 gap-0.5 text-center text-xs">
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
                        const isRealizado = ev.status === 'REALIZADO';
                        const isUpcoming = isUpcomingApplication(ev, hojeIso);
                        const isPending = Boolean(ev.data) && ev.data < hojeIso && !isRealizado;

                        return (
                          <div
                            key={ev.id}
                            onClick={() => setSelectedEvent(ev)}
                            className={`p-2.5 rounded-xl border text-xs transition-all shadow-xs cursor-pointer hover:scale-[1.01] ${
                              isRealizado
                                ? `${cfg.bgSolid} ${cfg.textSolid} border ${cfg.borderSolid}`
                                : isPending
                                ? 'bg-amber-600 text-white border border-amber-400/60'
                                : `${cfg.bgSolid} ${cfg.textSolid} border ${cfg.borderSolid}`
                            } ${isUpcoming && !isRealizado ? 'shadow-[0_0_12px_rgba(245,158,11,0.35)] animate-pulse' : ''}`}
                          >
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <span className="font-mono font-bold text-[11px] opacity-90 flex items-center gap-1">
                                <CalendarIcon size={11} className="opacity-75" />
                                {ev.data.split('-').reverse().join('/')}
                              </span>

                              {isRealizado ? (
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase text-emerald-300">
                                  <CheckCircle2 size={11} />
                                  <span>OK</span>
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

                            <div className="flex items-center gap-1.5 font-bold text-xs">
                              {renderServiceIcon(tipo, 14)}
                              <span className="truncate">{cfg.label || tipo}</span>
                            </div>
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

              {/* Quantidade de Serviços no Ano (Requisito 4) */}
              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-xs text-slate-300 space-y-1 text-center font-medium">
                <p className="font-bold text-amber-400">
                  {servicosNoAno} {servicosNoAno === 1 ? 'serviço registrado' : 'serviços registrados'} em {selectedYear}
                </p>
                <p className="text-[11px] text-slate-400">
                  Clique em qualquer dia para abrir a agenda da data.
                </p>
              </div>
            </aside>

            {/* =========================================================================
                CALENDÁRIO PRINCIPAL MENSAL (CANVAS DOMINANTE - Requisitos 5, 6, 10)
               ========================================================================= */}
            <main className="flex-1 flex flex-col min-w-0">
              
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

              {/* GRADE DE DIAS (7 COLUNAS x 6 LINHAS FIXAS = 42 SLOTS - Requisito 10) */}
              <div className="grid grid-cols-7 divide-x divide-y divide-slate-800 flex-1">
                {calendarDays.map((dia, index) => {
                  // Requisito 6 & 10: Se for slot vazio fora do mês, renderiza espaço neutro sem esticar ou encolher
                  if (dia.isEmptySlot) {
                    return (
                      <div
                        key={`empty-slot-${index}`}
                        className="min-h-[125px] sm:min-h-[135px] lg:min-h-[140px] bg-slate-950/40 pointer-events-none select-none border-b border-r border-slate-800/40"
                      />
                    );
                  }

                  const hasUpcoming = dia.events.some(ev => isUpcomingApplication(ev, hojeIso) && ev.status !== 'REALIZADO');
                  // Requisito 1: Somente pendente após a data ter passado (dia.dateIso < hojeIso)
                  const hasPending = dia.events.some(ev => Boolean(ev.data) && ev.data < hojeIso && ev.status !== 'REALIZADO');
                  const isImportantDay = hasUpcoming || hasPending;

                  return (
                    <div
                      key={dia.dateIso}
                      onClick={() => handleSelectDate(dia.dateIso)}
                      className={`min-h-[125px] sm:min-h-[135px] lg:min-h-[140px] p-2 sm:p-2.5 flex flex-col justify-between transition-colors relative overflow-hidden cursor-pointer ${
                        dia.isSelected
                          ? 'ring-2 ring-amber-500 bg-amber-500/[0.08] z-10'
                          : dia.isHoje
                          ? 'ring-1 ring-amber-500/60 bg-amber-500/[0.04]'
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
                      {/* Conteúdo com número único (Requisito 5 - Sem marcas d'água duplicadas) */}
                      <div className="relative z-10 flex flex-col justify-between h-full">
                        {/* Linha Superior: Apenas o número do dia atual (Requisito 5) */}
                        <div className="flex flex-col gap-1 w-full">
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1.5">
                              {dia.isHoje ? (
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs sm:text-sm font-black font-mono leading-none rounded-md px-2 py-1 bg-amber-500 text-slate-950 shadow-xs">
                                    {dia.dayNumber}
                                  </span>
                                  <span className="text-[9px] font-black uppercase tracking-wider text-amber-400 px-1.5 py-0.5 bg-amber-500/10 rounded border border-amber-500/20 font-mono">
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
                                  {dia.dayNumber}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Destaque Visual de Feriado Nacional */}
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
                            const isPending = Boolean(ev.data) && ev.data < hojeIso && !isRealizado;

                            return (
                              <div
                                key={ev.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedDateIso(dia.dateIso);
                                  setSelectedEvent(ev);
                                }}
                                className={`p-2 rounded-lg text-xs transition-all shadow-md ${cfg.bgSolid} ${cfg.textSolid} border ${cfg.borderSolid} ${
                                  isUpcoming && !isRealizado
                                    ? 'shadow-[0_0_10px_rgba(245,158,11,0.35)] animate-pulse' 
                                    : ''
                                } hover:scale-[1.01] hover:brightness-110 cursor-pointer`}
                              >
                                <div className="flex items-center justify-between gap-1 leading-tight">
                                  <span className="truncate flex items-center gap-1.5 font-bold text-[11px]">
                                    {renderServiceIcon(tipo, 11)}
                                    <span className="truncate">{cfg.label || tipo}</span>
                                  </span>

                                  {isRealizado ? (
                                    <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase text-emerald-300 shrink-0">
                                      <CheckCircle2 size={11} className="text-emerald-300" />
                                    </span>
                                  ) : isUpcoming ? (
                                    <span className="px-1 py-0.5 rounded bg-amber-400 text-slate-950 text-[8px] font-black uppercase tracking-wider shrink-0">
                                      PRÓXIMO
                                    </span>
                                  ) : isPending ? (
                                    <span className="text-[9px] font-black uppercase text-amber-300 shrink-0">
                                      PENDENTE
                                    </span>
                                  ) : (
                                    <span className="text-[9px] font-black uppercase text-blue-200 shrink-0">
                                      AGENDADO
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <div />
                      </div>
                    </div>
                  );
                })}
              </div>
            </main>
          </div>
        </div>
      </div>

        {/* =========================================================================
            4. MODAL DE CONSULTA DE DETALHES DA APLICAÇÃO (SOMENTE LEITURA)
           ========================================================================= */}
        {selectedEvent && (
          <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-slate-900 rounded-xl border border-slate-800 shadow-2xl max-w-lg w-full overflow-hidden">
              {(() => {
                const tipo = normalizarTipoServico(selectedEvent);
                const cfg = SERVICE_CONFIG[tipo];
                const isRealizado = selectedEvent.status === 'REALIZADO';

                return (
                  <div className={`p-5 ${cfg.bgSolid} text-white flex items-start justify-between border-b ${cfg.borderSolid}`}>
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-black/30 text-white/90 inline-block mb-1">
                        {isRealizado ? '✅ Aplicação Realizada' : (selectedEvent.status === 'PENDENTE' ? '🟠 Pendente de Confirmação' : '🟦 Aplicação Agendada')}
                      </span>
                      <h3 className="text-lg font-black leading-tight">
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
                {/* Data da Aplicação */}
                <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
                  <span className="text-[10px] font-black uppercase text-slate-400 block mb-0.5">Data da Aplicação</span>
                  <span className="text-sm font-mono font-bold text-white">
                    {selectedEvent.data.split('-').reverse().join('/')}
                  </span>
                </div>

                {/* Status */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/80 border border-slate-800">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-black block">Status</span>
                    <span className={`inline-flex items-center gap-1.5 font-bold text-xs mt-0.5 ${
                      selectedEvent.status === 'REALIZADO'
                        ? 'text-emerald-400'
                        : selectedEvent.status === 'PENDENTE'
                        ? 'text-amber-400'
                        : 'text-blue-400'
                    }`}>
                      {selectedEvent.status === 'REALIZADO' && <CheckCircle2 size={14} />}
                      {selectedEvent.status === 'REALIZADO' ? 'Realizado' : (selectedEvent.status === 'PENDENTE' ? 'Pendente' : 'Agendado')}
                    </span>
                  </div>

                  {isUpcomingApplication(selectedEvent, hojeIso) && selectedEvent.status !== 'REALIZADO' && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-black text-[10px] uppercase tracking-wider animate-pulse flex items-center gap-1 shadow-md shadow-amber-400/20">
                      <Zap size={12} />
                      Aplicação Próxima
                    </span>
                  )}
                </div>

                {/* Observações quando existir */}
                {selectedEvent.observacoes && (
                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
                    <span className="text-[10px] font-black uppercase text-slate-400 block mb-0.5">Observação</span>
                    <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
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

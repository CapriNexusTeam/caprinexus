// src/components/fog/tabs/FogCalendarioOutlookTab.tsx
// Calendário Operacional Oficial de Termonebulização (Inspirado no Microsoft Outlook Calendar)

import React, { useState, useMemo, useEffect } from 'react';
import { FogApplication, FogServiceType } from '../types';
import { useNotify } from '../../../context/NotificationContext';
import { 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight, 
  CheckCircle2, 
  Clock, 
  Share2, 
  Copy, 
  Check, 
  X, 
  Trash2, 
  Bell, 
  CalendarDays, 
  Send, 
  Plus
} from 'lucide-react';
import {
  SERVICE_CONFIG,
  normalizarTipoServico,
  getFeriadosNacionais,
  MESES_NOMES,
  DIAS_SEMANA_COMPLETOS,
  renderServiceIcon,
  isUpcomingApplication,
  getPublicCalendarShareUrl
} from '../fogHelpers';

export {
  SERVICE_CONFIG,
  normalizarTipoServico,
  getFeriadosNacionais,
  MESES_NOMES,
  DIAS_SEMANA_COMPLETOS,
  renderServiceIcon,
  isUpcomingApplication,
  getPublicCalendarShareUrl
};

interface FogCalendarioOutlookTabProps {
  applications: FogApplication[];
  onAddApplication: (app: Omit<FogApplication, 'id'>) => void;
  onUpdateApplication: (app: FogApplication) => void;
  onDeleteApplication: (id: string) => void;
  onSelectForPrint?: (app: FogApplication) => void;
}

export const FogCalendarioOutlookTab: React.FC<FogCalendarioOutlookTabProps> = ({
  applications,
  onAddApplication,
  onUpdateApplication,
  onDeleteApplication,
}) => {
  const { notify } = useNotify();

  // Detecta se a página foi aberta em modo somente leitura (ex: link externo)
  const isReadOnly = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const url = window.location.href.toLowerCase();
    return url.includes('compartilhado') || url.includes('readonly') || url.includes('public=true') || url.includes('calendario-pragas');
  }, []);

  const hoje = useMemo(() => new Date(), []);
  const hojeIso = useMemo(() => {
    const y = hoje.getFullYear();
    const m = String(hoje.getMonth() + 1).padStart(2, '0');
    const d = String(hoje.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [hoje]);

  // Anos disponíveis com registros cadastrados (mais o ano atual por garantia)
  const availableYears = useMemo(() => {
    const yearsSet = new Set<number>();
    yearsSet.add(hoje.getFullYear());
    applications.forEach(app => {
      if (app.data) {
        const y = parseInt(app.data.substring(0, 4), 10);
        if (!isNaN(y) && y > 2000 && y < 2100) yearsSet.add(y);
      } else if (app.ano) {
        yearsSet.add(app.ano);
      }
    });
    return Array.from(yearsSet).sort((a, b) => a - b);
  }, [applications, hoje]);

  // Navegação: Ano e Mês selecionados
  const [selectedYear, setSelectedYear] = useState<number>(() => hoje.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(() => hoje.getMonth());

  // Garante que o ano selecionado existe nos availableYears
  useEffect(() => {
    if (!availableYears.includes(selectedYear)) {
      if (availableYears.includes(hoje.getFullYear())) {
        setSelectedYear(hoje.getFullYear());
      } else if (availableYears.length > 0) {
        setSelectedYear(availableYears[availableYears.length - 1]);
      }
    }
  }, [availableYears, selectedYear, hoje]);

  // Feriados do ano selecionado
  const feriadosDoAno = useMemo(() => {
    return getFeriadosNacionais(selectedYear);
  }, [selectedYear]);

  // Alertas automáticos para aplicações nos próximos 2 dias
  const proximosLembretes = useMemo(() => {
    const lista: { app: FogApplication; diffDias: number; mensagem: string }[] = [];
    const hojeTime = new Date(`${hojeIso}T00:00:00`).getTime();

    applications.forEach(app => {
      if (!app.data || app.status === 'REALIZADO' || app.status === 'CANCELADO') return;
      const appTime = new Date(`${app.data}T00:00:00`).getTime();
      const diffDias = Math.round((appTime - hojeTime) / (1000 * 60 * 60 * 24));

      if (diffDias === 1) {
        lista.push({
          app,
          diffDias,
          mensagem: `Atenção: ${normalizarTipoServico(app)} programada para amanhã (${app.data.split('-').reverse().join('/')}).`
        });
      } else if (diffDias === 2) {
        lista.push({
          app,
          diffDias,
          mensagem: `Atenção: ${normalizarTipoServico(app)} programada para daqui a 2 dias (${app.data.split('-').reverse().join('/')}).`
        });
      }
    });

    return lista;
  }, [applications, hojeIso]);

  // Disparo dos alertas com controle de deduplicação diária
  useEffect(() => {
    proximosLembretes.forEach(item => {
      const storageKey = `fog_notif_${item.app.id}_${item.diffDias}_${hojeIso}`;
      try {
        if (!sessionStorage.getItem(storageKey)) {
          sessionStorage.setItem(storageKey, 'true');
          notify.warning({
            title: 'Lembrete de Aplicação',
            message: item.mensagem,
            eventId: `fog-reminder-${item.app.id}-${item.diffDias}-${hojeIso}`,
            duration: 6000
          });
        }
      } catch {}
    });
  }, [proximosLembretes, hojeIso, notify]);

  // Modais
  const [selectedEvent, setSelectedEvent] = useState<FogApplication | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Formulário Enxuto de Novo Agendamento (5 Campos Obrigatórios/Essenciais)
  const [newFormData, setNewFormData] = useState<{
    data: string;
    horaInicio: string;
    horaTermino: string;
    tipoServico: FogServiceType;
    observacoes: string;
  }>({
    data: hojeIso,
    horaInicio: '18:00',
    horaTermino: '20:30',
    tipoServico: 'FOG / Termonebulização — Armazém',
    observacoes: ''
  });

  // Dias do Calendário (Grade Completa com 7 Colunas: DOMINGO a SÁBADO)
  const calendarDays = useMemo(() => {
    const year = selectedYear;
    const month = selectedMonth;

    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 a 6 (Dom a Sab)
    const totalDaysInMonth = new Date(year, month + 1, 0).getDate();
    const totalDaysPrevMonth = new Date(year, month, 0).getDate();

    const days: {
      dateIso: string;
      dayNumber: number;
      month: number;
      year: number;
      isCurrentMonth: boolean;
      dayOfWeek: number;
      isDomingo: boolean;
      isSabado: boolean;
      isHoje: boolean;
      feriadoNome?: string;
      events: FogApplication[];
    }[] = [];

    // Dias do mês anterior
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = totalDaysPrevMonth - i;
      const prevDate = new Date(year, month - 1, dayNum);
      const prevIso = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      const dayOfWeek = prevDate.getDay();

      days.push({
        dateIso: prevIso,
        dayNumber: dayNum,
        month: prevDate.getMonth(),
        year: prevDate.getFullYear(),
        isCurrentMonth: false,
        dayOfWeek,
        isDomingo: dayOfWeek === 0,
        isSabado: dayOfWeek === 6,
        isHoje: prevIso === hojeIso,
        feriadoNome: feriadosDoAno.get(prevIso),
        events: applications.filter(a => a.data === prevIso)
      });
    }

    // Dias do mês corrente
    for (let d = 1; d <= totalDaysInMonth; d++) {
      const currIso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const currDate = new Date(year, month, d);
      const dayOfWeek = currDate.getDay();

      days.push({
        dateIso: currIso,
        dayNumber: d,
        month,
        year,
        isCurrentMonth: true,
        dayOfWeek,
        isDomingo: dayOfWeek === 0,
        isSabado: dayOfWeek === 6,
        isHoje: currIso === hojeIso,
        feriadoNome: feriadosDoAno.get(currIso),
        events: applications.filter(a => a.data === currIso)
      });
    }

    // Dias do próximo mês para fechar múltiplo de 7
    const remainingDays = (7 - (days.length % 7)) % 7;
    for (let nextDay = 1; nextDay <= remainingDays; nextDay++) {
      const nextDate = new Date(year, month + 1, nextDay);
      const nextIso = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}-${String(nextDay).padStart(2, '0')}`;
      const dayOfWeek = nextDate.getDay();

      days.push({
        dateIso: nextIso,
        dayNumber: nextDay,
        month: nextDate.getMonth(),
        year: nextDate.getFullYear(),
        isCurrentMonth: false,
        dayOfWeek,
        isDomingo: dayOfWeek === 0,
        isSabado: dayOfWeek === 6,
        isHoje: nextIso === hojeIso,
        feriadoNome: feriadosDoAno.get(nextIso),
        events: applications.filter(a => a.data === nextIso)
      });
    }

    return days;
  }, [selectedYear, selectedMonth, hojeIso, feriadosDoAno, applications]);

  // Navegação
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
    setSelectedYear(hoje.getFullYear());
    setSelectedMonth(hoje.getMonth());
  };

  // Abrir Modal de Novo Agendamento
  const handleOpenNewAgendamento = (prefillDate?: string) => {
    if (isReadOnly) return;
    setNewFormData({
      data: prefillDate || hojeIso,
      horaInicio: '18:00',
      horaTermino: '20:30',
      tipoServico: 'FOG / Termonebulização — Armazém',
      observacoes: ''
    });
    setIsNewModalOpen(true);
  };

  // Salvar Novo Agendamento
  const handleSaveNewAgendamento = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFormData.data) return;

    const [ano, mes] = newFormData.data.split('-').map(Number);
    const newApp: Omit<FogApplication, 'id'> = {
      data: newFormData.data,
      mes,
      ano,
      tipoServico: newFormData.tipoServico,
      galpaoSetor: newFormData.tipoServico.includes('Escritório') ? 'Escritório Administrativo' : 'Armazém Geral',
      horaInicio: newFormData.horaInicio || '18:00',
      horaTermino: newFormData.horaTermino || '20:30',
      status: 'AGENDADO',
      observacoes: newFormData.observacoes.trim()
    };

    onAddApplication(newApp);
    setIsNewModalOpen(false);

    // Ajusta o calendário para o mês agendado
    setSelectedYear(ano);
    setSelectedMonth(mes - 1);
  };

  // Confirmar Realização
  const handleConfirmarRealizacao = (app: FogApplication) => {
    if (isReadOnly) return;
    const updated: FogApplication = {
      ...app,
      status: 'REALIZADO',
      dataRealizacao: new Date().toISOString()
    };
    onUpdateApplication(updated);
    setSelectedEvent(updated);
    notify.success({
      title: 'Aplicação Realizada',
      message: `${normalizarTipoServico(app)} confirmada como REALIZADA!`
    });
  };

  // Excluir Agendamento
  const handleDeleteEvent = (appId: string) => {
    if (isReadOnly) return;
    if (window.confirm('Deseja realmente excluir este agendamento?')) {
      onDeleteApplication(appId);
      setIsDetailModalOpen(false);
      setSelectedEvent(null);
    }
  };

  // Link Oficial de Nuvem (Sem Localhost)
  const cloudShareUrl = useMemo(() => getPublicCalendarShareUrl(), []);

  const handleCopyShareLink = () => {
    navigator.clipboard.writeText(cloudShareUrl).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
      notify.info({
        title: 'Link Copiado',
        message: 'Link de visualização na nuvem copiado com sucesso!'
      });
    }).catch(() => {});
  };

  // Status visual calculado
  const getEventStatusVisual = (app: FogApplication): 'REALIZADO' | 'PENDENTE' | 'AGENDADO' => {
    if (app.status === 'REALIZADO') return 'REALIZADO';
    if (app.status === 'PENDENTE') return 'PENDENTE';
    if (app.data < hojeIso) return 'PENDENTE';
    return 'AGENDADO';
  };

  return (
    <div className="space-y-4">
      {/* Alerta de Lembretes Automáticos dos próximos 2 dias */}
      {proximosLembretes.length > 0 && !isReadOnly && (
        <div className="p-3 sm:p-3.5 rounded-2xl bg-amber-500/10 dark:bg-amber-950/40 border border-amber-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-500 shrink-0">
              <Bell size={18} className="animate-bounce" />
            </span>
            <div>
              <h4 className="text-xs font-bold text-amber-500 uppercase tracking-wide">
                Lembrete Operacional • Próximas Aplicações
              </h4>
              <div className="text-xs text-slate-700 dark:text-slate-300 mt-0.5 space-y-0.5">
                {proximosLembretes.map((item, idx) => (
                  <p key={idx} className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                    <span>{item.mensagem}</span>
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          CONTAINER PRINCIPAL DO CALENDÁRIO (ESTILO OUTLOOK UNIFICADO)
          - Cabeçalho integrado: ‹ | SETEMBRO 2026 | › | HOJE
          - Nomes completos dos dias da semana (DOMINGO a SÁBADO)
          - Grande grade mensal com eventos dentro de cada dia
          - Legenda de serviços e status posicionada ABAIXO da grade
         ========================================================================= */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        
        {/* CABEÇALHO INTEGRADO DO CALENDÁRIO (PADRÃO OUTLOOK: ‹ | MÊS ANO | › | HOJE) */}
        <div className="p-3 sm:p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/90 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          
          {/* LADO ESQUERDO: Estrutura ‹ | SETEMBRO 2026 | › | HOJE */}
          <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
            {/* Seta Mês Anterior ‹ */}
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition shadow-2xs cursor-pointer"
              title="Mês Anterior"
            >
              <ChevronLeft size={20} />
            </button>

            {/* MÊS E ANO JUNTOS COM BASTANTE DESTAQUE: SETEMBRO 2026 */}
            <div className="flex items-center gap-2 px-1">
              <h2 className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white uppercase tracking-wider font-sans">
                {MESES_NOMES[selectedMonth]} {selectedYear}
              </h2>

              {/* Seletor Integrado de Ano (Apenas anos cadastrados / vigentes) */}
              <div className="relative inline-block">
                <select
                  value={selectedYear}
                  onChange={e => setSelectedYear(Number(e.target.value))}
                  className="bg-slate-100 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-black font-mono px-2 py-1 rounded-lg outline-none cursor-pointer"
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
              className="p-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition shadow-2xs cursor-pointer"
              title="Próximo Mês"
            >
              <ChevronRight size={20} />
            </button>

            {/* Botão HOJE */}
            <button
              type="button"
              onClick={handleGoToday}
              className="ml-1 px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 transition shadow-2xs cursor-pointer flex items-center gap-1.5"
            >
              <CalendarIcon size={14} className="text-amber-500" />
              <span>Hoje</span>
            </button>
          </div>

          {/* LADO DIREITO: Modo Visão Mensal, Compartilhar e Novo Agendamento */}
          <div className="flex items-center gap-2 justify-end shrink-0">
            {/* Indicador de Visualização Mensal estilo Outlook */}
            <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 select-none">
              <CalendarDays size={15} className="text-amber-500" />
              <span>Mês</span>
            </div>

            <button
              type="button"
              onClick={() => setIsShareModalOpen(true)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 transition shadow-2xs cursor-pointer"
              title="Compartilhar link oficial do calendário"
            >
              <Share2 size={15} className="text-amber-500" />
              <span className="hidden sm:inline">Compartilhar</span>
            </button>

            {!isReadOnly && (
              <button
                type="button"
                onClick={() => handleOpenNewAgendamento()}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-amber-600/20 transition cursor-pointer"
              >
                <Plus size={16} />
                <span>NOVO AGENDAMENTO</span>
              </button>
            )}
          </div>
        </div>

        {/* CABEÇALHO DOS DIAS DA SEMANA COM NOMES COMPLETOS (DOMINGO A SÁBADO) */}
        <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-100/90 dark:bg-slate-950/90 text-center py-2.5 sm:py-3 select-none">
          {DIAS_SEMANA_COMPLETOS.map(d => (
            <div key={d.nome} className="px-1 text-[11px] sm:text-xs font-black tracking-wider uppercase">
              <span className={
                d.isDomingo
                  ? 'text-rose-500 dark:text-rose-400'
                  : d.isSabado
                  ? 'text-amber-500 dark:text-amber-400'
                  : 'text-slate-700 dark:text-slate-300'
              }>
                {d.nome}
              </span>
            </div>
          ))}
        </div>

        {/* GRANDE GRADE MENSAL DE DIAS (7 COLUNAS COM EVENTOS DENTRO DO DIA) */}
        <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 dark:divide-slate-800/80">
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
                  // Se houver eventos, abre os detalhes; se vazio, abre agendamento direto para esse dia
                  if (hasEvents) {
                    setSelectedEvent(dia.events[0]);
                    setIsDetailModalOpen(true);
                  } else if (!isReadOnly) {
                    handleOpenNewAgendamento(dia.dateIso);
                  }
                }}
                className={`min-h-[125px] sm:min-h-[145px] lg:min-h-[160px] p-2 sm:p-2.5 flex flex-col justify-between transition-colors relative cursor-pointer group ${
                  !dia.isCurrentMonth
                    ? 'bg-slate-50/40 dark:bg-slate-950/30 opacity-40'
                    : dia.feriadoNome
                    ? 'bg-rose-500/[0.04] dark:bg-rose-950/25 hover:bg-rose-500/[0.08]'
                    : dia.isDomingo
                    ? 'bg-rose-500/[0.02] dark:bg-rose-950/15 hover:bg-rose-500/[0.06]'
                    : dia.isSabado
                    ? 'bg-amber-500/[0.02] dark:bg-amber-950/15 hover:bg-amber-500/[0.06]'
                    : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                } ${dia.isHoje ? 'ring-2 ring-amber-500/80 bg-amber-500/[0.04]' : ''}`}
                title={!hasEvents && !isReadOnly ? `Clique para agendar em ${dia.dayNumber}/${selectedMonth + 1}/${selectedYear}` : undefined}
              >
                {/* Linha Superior do Dia: Rótulo do dia + Fim de Semana / Hoje */}
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5">
                    {dia.isHoje ? (
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs sm:text-sm font-black font-mono leading-none rounded-md px-2 py-1 bg-amber-500 text-slate-950 shadow-xs">
                          {rotuloDia}
                        </span>
                        <span className="text-[9px] font-black uppercase tracking-wider text-amber-500 px-1.5 py-0.5 bg-amber-500/10 rounded border border-amber-500/20">
                          HOJE
                        </span>
                      </div>
                    ) : (
                      <span
                        className={`text-xs sm:text-sm font-black font-mono leading-none rounded-md px-1.5 py-0.5 ${
                          dia.feriadoNome || dia.isDomingo
                            ? 'text-rose-500 dark:text-rose-400 font-black'
                            : dia.isSabado
                            ? 'text-amber-500 dark:text-amber-400 font-black'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {rotuloDia}
                      </span>
                    )}
                  </div>

                  {dia.isDomingo && !dia.feriadoNome && (
                    <span className="text-[9px] font-bold text-rose-500/70 dark:text-rose-400/60 uppercase">
                      DOM
                    </span>
                  )}
                  {dia.isSabado && !dia.feriadoNome && (
                    <span className="text-[9px] font-bold text-amber-500/70 dark:text-amber-400/60 uppercase">
                      SÁB
                    </span>
                  )}
                </div>

                {/* Destaque Claro de Feriado Nacional */}
                {dia.feriadoNome && (
                  <div
                    className="w-full my-1.5 px-2 py-1 rounded bg-rose-500/15 dark:bg-rose-950/70 border border-rose-500/40 text-rose-700 dark:text-rose-200 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-2xs select-none"
                    title={`Feriado Nacional: ${dia.feriadoNome}`}
                  >
                    <span className="text-xs shrink-0">🚩</span>
                    <span className="truncate">FERIADO • {dia.feriadoNome}</span>
                  </div>
                )}

                {/* Eventos / Agendamentos dentro da Célula */}
                <div className="space-y-1.5 my-1.5 overflow-hidden">
                  {dia.events.map(ev => {
                    const tipo = normalizarTipoServico(ev);
                    const cfg = SERVICE_CONFIG[tipo];
                    const statusVisual = getEventStatusVisual(ev);
                    const isUpcoming = isUpcomingApplication(ev, hojeIso);

                    return (
                      <div
                        key={ev.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedEvent(ev);
                          setIsDetailModalOpen(true);
                        }}
                        className={`p-1.5 sm:p-2 rounded-lg text-xs transition-all shadow-xs ${
                          statusVisual === 'REALIZADO'
                            ? `${cfg.bgSolid} ${cfg.textSolid} border ${cfg.borderSolid}`
                            : statusVisual === 'PENDENTE'
                            ? 'bg-orange-600/90 text-white border border-orange-500'
                            : 'bg-blue-600/90 text-white border border-blue-500'
                        } ${isUpcoming ? 'animate-pulse ring-2 ring-amber-400 shadow-md shadow-amber-500/30' : ''} hover:scale-[1.01] hover:brightness-110 cursor-pointer`}
                      >
                        <div className="flex items-center justify-between gap-1 leading-tight">
                          <span className="font-mono text-[10px] font-bold opacity-90 truncate flex items-center gap-1">
                            <Clock size={10} className="shrink-0 opacity-75" />
                            {ev.horaInicio || '18:00'} - {ev.horaTermino || '20:30'}
                          </span>

                          {statusVisual === 'REALIZADO' ? (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase text-emerald-300">
                              <CheckCircle2 size={11} className="text-emerald-300" />
                              <span>OK</span>
                            </span>
                          ) : isUpcoming ? (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase text-amber-200">
                              <Bell size={10} className="animate-bounce" />
                              <span>PRÓXIMA</span>
                            </span>
                          ) : statusVisual === 'PENDENTE' ? (
                            <span className="text-[9px] font-black uppercase text-amber-200">
                              PENDENTE
                            </span>
                          ) : (
                            <span className="text-[9px] font-black uppercase text-blue-200">
                              AGENDADO
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 font-bold text-[11px] truncate mt-1 leading-tight">
                          {renderServiceIcon(tipo, 13, 'shrink-0 opacity-90')}
                          <span className="truncate">{cfg.shortLabel || tipo}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Dica discreta ao passar o mouse caso não haja eventos */}
                {!hasEvents && !isReadOnly && (
                  <div className="text-[10px] text-amber-600 dark:text-amber-400 font-bold opacity-0 group-hover:opacity-100 transition-opacity text-right">
                    + Agendar
                  </div>
                )}
                {hasEvents && <div />}
              </div>
            );
          })}
        </div>
      </div>

      {/* =========================================================================
          LEGENDA DE SERVIÇOS E STATUS (REPOSICIONADA ABAIXO DO CALENDÁRIO)
         ========================================================================= */}
      <div className="bg-white/90 dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 shadow-md flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider font-mono mr-1">
            SERVIÇOS:
          </span>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#6b1426] text-white font-bold text-[11px] border border-[#8c1d34] shadow-xs">
            {renderServiceIcon('Dedetização — Armazém e Portaria', 13, 'text-rose-300')}
            <span>Dedetização — Armazém e Portaria</span>
          </span>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1e3a8a] text-white font-bold text-[11px] border border-blue-500/50 shadow-xs">
            {renderServiceIcon('Dedetização — Escritório', 13, 'text-blue-300')}
            <span>Dedetização — Escritório</span>
          </span>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#334155] text-white font-bold text-[11px] border border-slate-500 shadow-xs">
            {renderServiceIcon('FOG / Termonebulização — Armazém', 13, 'text-slate-300')}
            <span>FOG / Termonebulização — Armazém</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider font-mono mr-1">
            STATUS:
          </span>

          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/40 font-bold text-[10px] uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
            Agendado
          </span>

          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40 font-bold text-[10px] uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
            Pendente
          </span>

          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 font-bold text-[10px] uppercase">
            <CheckCircle2 size={12} className="text-emerald-500" />
            Realizado
          </span>
        </div>
      </div>

      {/* =========================================================================
          MODAL DE DETALHES / CONFIRMAÇÃO DO AGENDAMENTO
         ========================================================================= */}
      {isDetailModalOpen && selectedEvent && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full overflow-hidden">
            {(() => {
              const tipo = normalizarTipoServico(selectedEvent);
              const cfg = SERVICE_CONFIG[tipo];
              const statusVisual = getEventStatusVisual(selectedEvent);

              return (
                <div className={`p-5 ${cfg.bgSolid} text-white flex items-start justify-between border-b ${cfg.borderSolid}`}>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-black/30 text-white/90 inline-block mb-1">
                      {statusVisual === 'REALIZADO' ? '✅ Aplicação Realizada' : (statusVisual === 'PENDENTE' ? '🟠 Pendente de Confirmação' : '🟦 Aplicação Agendada')}
                    </span>
                    <h3 className="text-lg font-black leading-tight">
                      {tipo}
                    </h3>
                    <p className="text-xs opacity-90 mt-0.5">
                      {selectedEvent.galpaoSetor || 'Armazém e Dependências'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsDetailModalOpen(false)}
                    className="p-1 rounded-lg bg-black/20 hover:bg-black/40 text-white transition cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>
              );
            })()}

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">
                    Data Programada
                  </span>
                  <div className="font-mono text-sm font-black text-slate-900 dark:text-white">
                    {selectedEvent.data.split('-').reverse().join('/')}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">
                    Horário da Operação
                  </span>
                  <div className="font-mono text-sm font-black text-slate-900 dark:text-white">
                    {selectedEvent.horaInicio || '18:00'} às {selectedEvent.horaTermino || '20:30'}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">
                    Status da Aplicação
                  </span>
                  <span className="font-bold text-sm text-slate-900 dark:text-white">
                    {selectedEvent.status === 'REALIZADO' ? 'Realizada' : 'Pendente / Agendada'}
                  </span>
                </div>

                {selectedEvent.status === 'REALIZADO' ? (
                  <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40 text-xs font-black uppercase flex items-center gap-1.5">
                    <CheckCircle2 size={14} />
                    Confirmada
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/40 text-xs font-black uppercase">
                    {selectedEvent.status}
                  </span>
                )}
              </div>

              {selectedEvent.observacoes && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                    Observações Registradas
                  </span>
                  <p className="text-slate-700 dark:text-slate-300 font-medium whitespace-pre-wrap">
                    {selectedEvent.observacoes}
                  </p>
                </div>
              )}

              {selectedEvent.dataRealizacao && (
                <div className="text-[11px] text-slate-400 text-center font-mono pt-1">
                  Aplicação registrada e concluída em {new Date(selectedEvent.dataRealizacao).toLocaleString('pt-BR')}.
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-950/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              {!isReadOnly && (
                <button
                  type="button"
                  onClick={() => handleDeleteEvent(selectedEvent.id)}
                  className="px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  title="Excluir este agendamento"
                >
                  <Trash2 size={15} />
                  <span>Excluir</span>
                </button>
              )}

              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => setIsDetailModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-200 text-xs font-bold transition cursor-pointer"
                >
                  Fechar
                </button>

                {selectedEvent.status !== 'REALIZADO' && !isReadOnly && (
                  <button
                    type="button"
                    onClick={() => handleConfirmarRealizacao(selectedEvent)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-emerald-600/30 transition cursor-pointer"
                  >
                    <CheckCircle2 size={16} />
                    <span>Confirmar Realização</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL DE NOVO AGENDAMENTO (5 CAMPOS ESSENCIAIS APENAS)
          - Data
          - Horário de Início
          - Horário de Término
          - Tipo de Serviço
          - Observações
         ========================================================================= */}
      {isNewModalOpen && !isReadOnly && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="p-4 sm:p-5 bg-amber-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarDays size={20} />
                <h3 className="text-base font-black uppercase tracking-wider">
                  NOVO AGENDAMENTO
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsNewModalOpen(false)}
                className="p-1 rounded-lg bg-black/20 hover:bg-black/40 text-white transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveNewAgendamento} className="p-5 space-y-4 text-xs">
              {/* 1. Data */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Data da Aplicação *
                </label>
                <input
                  type="date"
                  required
                  value={newFormData.data}
                  onChange={e => setNewFormData(prev => ({ ...prev, data: e.target.value }))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-700 focus:border-amber-500 rounded-xl text-sm font-mono font-bold text-slate-900 dark:text-white outline-none"
                />
              </div>

              {/* 2 & 3. Horário de Início e Término */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Horário de Início *
                  </label>
                  <input
                    type="time"
                    required
                    value={newFormData.horaInicio}
                    onChange={e => setNewFormData(prev => ({ ...prev, horaInicio: e.target.value }))}
                    className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-700 focus:border-amber-500 rounded-xl text-sm font-mono font-bold text-slate-900 dark:text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Horário de Término *
                  </label>
                  <input
                    type="time"
                    required
                    value={newFormData.horaTermino}
                    onChange={e => setNewFormData(prev => ({ ...prev, horaTermino: e.target.value }))}
                    className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-700 focus:border-amber-500 rounded-xl text-sm font-mono font-bold text-slate-900 dark:text-white outline-none"
                  />
                </div>
              </div>

              {/* 4. Tipo de Serviço */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Tipo de Serviço *
                </label>
                <select
                  required
                  value={newFormData.tipoServico}
                  onChange={e => setNewFormData(prev => ({ ...prev, tipoServico: e.target.value as FogServiceType }))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-700 focus:border-amber-500 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none cursor-pointer"
                >
                  <option value="Dedetização — Armazém e Portaria">
                    🪳 Dedetização — Armazém e Portaria (Vinho)
                  </option>
                  <option value="Dedetização — Escritório">
                    🏢 Dedetização — Escritório (Azul Escuro)
                  </option>
                  <option value="FOG / Termonebulização — Armazém">
                    🔥 FOG / Termonebulização — Armazém (Cinza Chumbo)
                  </option>
                </select>
              </div>

              {/* 5. Observações */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Observações
                </label>
                <textarea
                  rows={3}
                  value={newFormData.observacoes}
                  onChange={e => setNewFormData(prev => ({ ...prev, observacoes: e.target.value }))}
                  placeholder="Informações adicionais da aplicação, setor ou recomendações..."
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-700 focus:border-amber-500 rounded-xl text-xs text-slate-900 dark:text-white outline-none resize-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-200 font-bold transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-black uppercase tracking-wider shadow-md shadow-amber-600/30 transition cursor-pointer"
                >
                  Agendar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL DE COMPARTILHAMENTO DO CALENDÁRIO (LINK OFICIAL DE NUVEM)
         ========================================================================= */}
      {isShareModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full overflow-hidden p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Share2 size={20} className="text-amber-500" />
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Compartilhar Calendário
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsShareModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400">
              Envie este link externo para o prestador de serviços ou parceiros. O link abre diretamente a página oficial de consulta em formato <strong>somente leitura</strong>, sem exigir cadastro ou login, com dados sincronizados em tempo real.
            </p>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                Link Oficial de Nuvem
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  readOnly
                  value={cloudShareUrl}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-800 dark:text-slate-200 select-all outline-none"
                />
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1 shrink-0 transition cursor-pointer"
                  title="Copiar Link"
                >
                  {copiedLink ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copiedLink ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>
            </div>

            {/* Envio direto por WhatsApp */}
            <div className="pt-2">
              <a
                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`Acesse o Calendário Oficial de Termonebulização do CAPRI NEXUS: ${cloudShareUrl}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition"
              >
                <Send size={15} />
                <span>Enviar pelo WhatsApp</span>
              </a>
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-right">
              <button
                type="button"
                onClick={() => setIsShareModalOpen(false)}
                className="px-4 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

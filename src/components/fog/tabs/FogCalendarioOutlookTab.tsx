// src/components/fog/tabs/FogCalendarioOutlookTab.tsx
// Componente de Calendário e Agenda de Termonebulização (Arquitetura Inspirada no Microsoft Outlook Calendar)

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
  Plus,
  MapPin,
  FileText,
  AlertCircle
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
    return url.includes('compartilhado') || url.includes('readonly') || url.includes('public=true') || url.includes('calendario-pragas') || url.includes('/v/');
  }, []);

  // Data de referência do sistema (Hoje)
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

  // -------------------------------------------------------------------------
  // ESTADOS DE NAVEGAÇÃO E SELEÇÃO (PADRÃO OUTLOOK)
  // -------------------------------------------------------------------------
  // Mês e Ano sendo exibidos no calendário principal
  const [selectedYear, setSelectedYear] = useState<number>(() => hoje.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(() => hoje.getMonth());

  // DATA SELECIONADA ATUAL (diferente da Data de Hoje)
  const [selectedDateIso, setSelectedDateIso] = useState<string>(() => hojeIso);

  // Mês e Ano do Mini Calendário Auxiliar
  const [miniYear, setMiniYear] = useState<number>(() => hoje.getFullYear());
  const [miniMonth, setMiniMonth] = useState<number>(() => hoje.getMonth());

  // Sincroniza o mini calendário quando o calendário principal mudar de período
  useEffect(() => {
    setMiniYear(selectedYear);
    setMiniMonth(selectedMonth);
  }, [selectedYear, selectedMonth]);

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

  // Aplicações com data atingida pendentes de confirmação (LEMBRETE DE PENDÊNCIAS)
  const aplicacoesPendentesConfirmacao = useMemo(() => {
    return applications
      .filter(app => Boolean(app.data) && app.data <= hojeIso && app.status !== 'REALIZADO' && app.status !== 'CANCELADO')
      .sort((a, b) => b.data.localeCompare(a.data));
  }, [applications, hojeIso]);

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

  // Formulário Enxuto de Novo Agendamento (3 Campos: Data, Tipo de Serviço, Observações)
  const [newFormData, setNewFormData] = useState<{
    data: string;
    tipoServico: FogServiceType;
    observacoes: string;
  }>({
    data: hojeIso,
    tipoServico: 'Dedetização — Armazém e Portaria',
    observacoes: ''
  });

  // -------------------------------------------------------------------------
  // CÁLCULO DA GRADE DO CALENDÁRIO PRINCIPAL (7 Colunas: DOMINGO a SÁBADO)
  // -------------------------------------------------------------------------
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
      isSelected: boolean;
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
        isSelected: prevIso === selectedDateIso,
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
        isSelected: currIso === selectedDateIso,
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
        isSelected: nextIso === selectedDateIso,
        feriadoNome: feriadosDoAno.get(nextIso),
        events: applications.filter(a => a.data === nextIso)
      });
    }

    return days;
  }, [selectedYear, selectedMonth, hojeIso, selectedDateIso, feriadosDoAno, applications]);

  // -------------------------------------------------------------------------
  // CÁLCULO DA GRADE DO MINI CALENDÁRIO AUXILIAR (NAVEGADOR OUTLOOK)
  // -------------------------------------------------------------------------
  const miniCalendarDays = useMemo(() => {
    const year = miniYear;
    const month = miniMonth;

    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDaysInMonth = new Date(year, month + 1, 0).getDate();
    const totalDaysPrevMonth = new Date(year, month, 0).getDate();

    const days: {
      dateIso: string;
      dayNumber: number;
      isCurrentMonth: boolean;
      isHoje: boolean;
      isSelected: boolean;
      hasEvents: boolean;
    }[] = [];

    // Mês anterior
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = totalDaysPrevMonth - i;
      const prevDate = new Date(year, month - 1, dayNum);
      const prevIso = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;

      days.push({
        dateIso: prevIso,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isHoje: prevIso === hojeIso,
        isSelected: prevIso === selectedDateIso,
        hasEvents: applications.some(a => a.data === prevIso)
      });
    }

    // Mês corrente
    for (let d = 1; d <= totalDaysInMonth; d++) {
      const currIso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

      days.push({
        dateIso: currIso,
        dayNumber: d,
        isCurrentMonth: true,
        isHoje: currIso === hojeIso,
        isSelected: currIso === selectedDateIso,
        hasEvents: applications.some(a => a.data === currIso)
      });
    }

    // Próximo mês
    const remainingDays = (7 - (days.length % 7)) % 7;
    for (let nextDay = 1; nextDay <= remainingDays; nextDay++) {
      const nextDate = new Date(year, month + 1, nextDay);
      const nextIso = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}-${String(nextDay).padStart(2, '0')}`;

      days.push({
        dateIso: nextIso,
        dayNumber: nextDay,
        isCurrentMonth: false,
        isHoje: nextIso === hojeIso,
        isSelected: nextIso === selectedDateIso,
        hasEvents: applications.some(a => a.data === nextIso)
      });
    }

    return days;
  }, [miniYear, miniMonth, hojeIso, selectedDateIso, applications]);

  // -------------------------------------------------------------------------
  // NAVEGAÇÃO
  // -------------------------------------------------------------------------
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
    const nowY = hoje.getFullYear();
    const nowM = hoje.getMonth();
    setSelectedYear(nowY);
    setSelectedMonth(nowM);
    setSelectedDateIso(hojeIso);
  };

  const handleSelectDate = (dateIso: string) => {
    setSelectedDateIso(dateIso);
    const [y, m] = dateIso.split('-').map(Number);
    if (y !== selectedYear || (m - 1) !== selectedMonth) {
      setSelectedYear(y);
      setSelectedMonth(m - 1);
    }
  };

  // Mini navegação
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

  // Abrir Modal de Novo Agendamento
  const handleOpenNewAgendamento = (prefillDate?: string) => {
    if (isReadOnly) return;
    const targetDate = prefillDate || selectedDateIso || hojeIso;
    setNewFormData({
      data: targetDate,
      tipoServico: 'Dedetização — Armazém e Portaria',
      observacoes: ''
    });
    setIsNewModalOpen(true);
  };

  // Salvar Novo Agendamento (Apenas Data, Tipo de Serviço e Observações)
  const handleSaveNewAgendamento = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFormData.data) return;

    const [ano, mes] = newFormData.data.split('-').map(Number);
    const newApp: Omit<FogApplication, 'id'> = {
      data: newFormData.data,
      mes,
      ano,
      tipoServico: newFormData.tipoServico,
      galpaoSetor: newFormData.tipoServico.includes('Escritório') ? 'Escritório Administrativo' : 'Armazém Geral e Portaria',
      horaInicio: '18:00',
      horaTermino: '20:30',
      status: 'AGENDADO',
      observacoes: newFormData.observacoes.trim()
    };

    onAddApplication(newApp);
    setIsNewModalOpen(false);

    // Seleciona a data recém-agendada
    setSelectedDateIso(newFormData.data);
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

  // Eventos da Data Selecionada
  const selectedDateEvents = useMemo(() => {
    return applications.filter(a => a.data === selectedDateIso);
  }, [applications, selectedDateIso]);

  // Formatação legível da Data Selecionada
  const selectedDateFormatted = useMemo(() => {
    if (!selectedDateIso) {
      return {
        dia: '',
        mes: '',
        ano: 0,
        nomeSemana: '',
        isHoje: false,
        feriado: undefined as string | undefined
      };
    }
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
      feriado: feriadosDoAno.get(selectedDateIso)
    };
  }, [selectedDateIso, hojeIso, feriadosDoAno]);

  return (
    <div className="space-y-4">
      {/* 7. LEMBRETE DE PENDÊNCIAS (Aplicações com data atingida pendentes de confirmação) */}
      {aplicacoesPendentesConfirmacao.length > 0 && !isReadOnly && (
        <div className="p-3.5 sm:p-4 rounded-xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 shadow-[0_0_20px_rgba(245,158,11,0.18)] flex flex-col md:flex-row items-start md:items-center justify-between gap-3 animate-pulse">
          <div className="flex items-start sm:items-center gap-3">
            <span className="p-2 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0">
              <AlertCircle size={20} className="animate-pulse" />
            </span>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-xs sm:text-sm font-black text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                  LEMBRETES / APLICAÇÕES PENDENTES DE CONFIRMAÇÃO
                </h4>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono text-[10px] font-black">
                  {aplicacoesPendentesConfirmacao.length} {aplicacoesPendentesConfirmacao.length === 1 ? 'pendente' : 'pendentes'}
                </span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                Há aplicações com data atingida aguardando sua validação interna. Clique para confirmar a realização:
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
            {aplicacoesPendentesConfirmacao.slice(0, 4).map(app => (
              <button
                key={app.id}
                type="button"
                onClick={() => {
                  setSelectedDateIso(app.data);
                  setSelectedEvent(app);
                  setIsDetailModalOpen(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-white/80 dark:bg-slate-900/90 hover:bg-amber-500 hover:text-slate-950 text-slate-800 dark:text-slate-200 text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer group"
                title={`Clique para revisar e confirmar: ${app.data}`}
              >
                <span className="font-mono text-amber-600 dark:text-amber-400 group-hover:text-slate-950">
                  {app.data.split('-').reverse().slice(0, 2).join('/')}
                </span>
                <span className="truncate max-w-[140px] font-semibold">{normalizarTipoServico(app)}</span>
                <CheckCircle2 size={13} className="text-emerald-500 group-hover:text-slate-950 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Alerta de Lembretes Automáticos dos próximos 2 dias */}
      {proximosLembretes.length > 0 && !isReadOnly && (
        <div className="p-3 sm:p-3.5 rounded-xl bg-amber-500/10 dark:bg-amber-950/30 shadow-[0_0_15px_rgba(245,158,11,0.12)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-500 shrink-0">
              <Bell size={18} className="animate-pulse" />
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
          CARD CONTAINER DO MÓDULO (Hospeda o Calendário com Área Própria)
         ========================================================================= */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-3 sm:p-5 lg:p-6 shadow-xl">
        
        {/* =========================================================================
            CALENDÁRIO INDEPENDENTE (Área Própria, formato retangular, bordas próprias)
            - Design próprio estilo aplicativo desktop de calendário
            - CABEÇALHO GERAL COM NAVEGAÇÃO INTEGRADA (‹ OUTUBRO 2026 › Hoje)
            - STATUS NO TOPO (AGENDADO | PENDENTE | REALIZADO)
            - BOTÃO EXCLUSIVO DE AÇÃO: COMPARTILHAR
           ========================================================================= */}
        <div className="bg-white dark:bg-slate-950 rounded-xs sm:rounded-sm border-2 border-slate-300/90 dark:border-slate-700/90 shadow-2xl overflow-hidden flex flex-col ring-1 ring-black/5 dark:ring-white/5">
        
        {/* 1. CABEÇALHO UNIFICADO DO CALENDÁRIO (PADRÃO OUTLOOK: ‹ MÊS ANO › Hoje + STATUS + COMPARTILHAR) */}
        <div className="p-3 sm:p-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
          
          {/* LADO ESQUERDO: ‹ | MÊS ANO | › | HOJE */}
          <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
            {/* Seta Anterior ‹ */}
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 sm:p-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition shadow-2xs cursor-pointer"
              title="Mês Anterior"
            >
              <ChevronLeft size={18} />
            </button>

            {/* ÁREA PADRONIZADA COM DIMENSÃO FIXA PARA MÊS E ANO (SEM DESLOCAMENTO) */}
            <div className="w-[240px] sm:w-[300px] shrink-0 flex items-center justify-center gap-2.5 px-1 text-center">
              <h2 className="text-base sm:text-xl font-black text-slate-900 dark:text-white uppercase tracking-wider font-sans truncate">
                {MESES_NOMES[selectedMonth]} {selectedYear}
              </h2>

              {/* Seletor rápido de ano integrado */}
              <div className="relative inline-block shrink-0">
                <select
                  value={selectedYear}
                  onChange={e => setSelectedYear(Number(e.target.value))}
                  className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-black font-mono px-2 py-1 rounded outline-none cursor-pointer"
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

            {/* Seta Seguinte › */}
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 sm:p-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition shadow-2xs cursor-pointer"
              title="Próximo Mês"
            >
              <ChevronRight size={18} />
            </button>

            {/* Botão HOJE */}
            <button
              type="button"
              onClick={handleGoToday}
              className="ml-1 px-3 py-1.5 rounded text-xs font-black uppercase tracking-wider bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 transition shadow-2xs cursor-pointer flex items-center gap-1.5"
            >
              <CalendarIcon size={13} className="text-amber-500" />
              <span>Hoje</span>
            </button>
          </div>

          {/* LADO DIREITO: STATUS SUBIRAM PARA O TOPO + BOTÃO COMPARTILHAR EXCLUSIVO */}
          <div className="flex items-center gap-2 sm:gap-3 justify-end flex-wrap shrink-0">
            {/* Legenda de Status no Topo do Calendário */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap text-xs select-none">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300 font-bold text-[10px] uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                <span>Agendado</span>
              </span>

              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-bold text-[10px] uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                <span>Pendente</span>
              </span>

              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold text-[10px] uppercase tracking-wider">
                <CheckCircle2 size={11} className="text-emerald-500" />
                <span>Realizado</span>
              </span>
            </div>

            {/* Botão Único Homologado: COMPARTILHAR */}
            <button
              type="button"
              onClick={() => {
                handleCopyShareLink();
                setIsShareModalOpen(true);
              }}
              className="px-3.5 py-1.5 rounded text-xs font-black uppercase tracking-wider bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center gap-1.5 transition shadow-2xs cursor-pointer ml-1"
              title="Compartilhar link público com prestador de serviço"
            >
              <Share2 size={14} className="text-amber-500" />
              <span>COMPARTILHAR</span>
            </button>
          </div>
        </div>

        {/* 2. CORPO DO CALENDÁRIO: PAINEL LATERAL (MINI NAVEGADOR + AGENDA) + CALENDÁRIO PRINCIPAL */}
        <div className="flex flex-col lg:flex-row divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 min-h-[680px]">
          
          {/* =========================================================================
              PAINEL LATERAL ESQUERDO ESTILO OUTLOOK:
              1. MINI CALENDÁRIO AUXILIAR (Navegador Rápido de Datas)
              2. AGENDA DETALHADA DA DATA SELECIONADA
             ========================================================================= */}
          <aside className="w-full lg:w-80 shrink-0 p-4 space-y-4 bg-slate-50/60 dark:bg-slate-950/60 flex flex-col justify-between">
            <div className="space-y-4">
              
              {/* MINI CALENDÁRIO (Navegador de Datas do Outlook) */}
              <div className="bg-white dark:bg-slate-900/90 rounded-md border border-slate-200 dark:border-slate-800 p-3 shadow-xs">
                {/* Cabeçalho do Mini Calendário */}
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800/80">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 font-sans">
                    {MESES_NOMES[miniMonth]} {miniYear}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={handleMiniPrevMonth}
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-pointer"
                      title="Mês Anterior (Mini)"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={handleMiniNextMonth}
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-pointer"
                      title="Próximo Mês (Mini)"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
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
                        className={`w-7 h-7 mx-auto rounded text-[11px] font-bold font-mono transition-all flex flex-col items-center justify-center relative cursor-pointer ${
                          miniDia.isSelected
                            ? 'bg-amber-500 text-slate-950 font-black shadow-xs scale-105'
                            : miniDia.isHoje
                            ? 'text-amber-500 font-black border border-amber-500/50 bg-amber-500/10'
                            : !miniDia.isCurrentMonth
                            ? 'text-slate-400/40 dark:text-slate-600 hover:text-slate-300'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span>{miniDia.dayNumber}</span>
                        {/* Ponto indicador de serviço */}
                        {miniDia.hasEvents && !miniDia.isSelected && (
                          <span className="w-1 h-1 rounded-full bg-amber-500 -mt-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* AGENDA DA DATA SELECIONADA */}
              <div className="bg-white dark:bg-slate-900/90 rounded-md border border-slate-200 dark:border-slate-800 p-3.5 shadow-xs space-y-3">
                {/* Cabeçalho da Agenda do Dia */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <Clock size={16} className="text-amber-500" />
                    <div>
                      <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">
                        AGENDA DA DATA SELECIONADA
                      </span>
                      <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase">
                        {selectedDateFormatted.dia}/{selectedDateFormatted.mes}/{selectedDateFormatted.ano} • {selectedDateFormatted.nomeSemana}
                      </h3>
                    </div>
                  </div>

                  {selectedDateFormatted.isHoje && (
                    <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-500 font-black text-[9px] uppercase tracking-wider">
                      HOJE
                    </span>
                  )}
                </div>

                {/* Banner de Feriado caso a data selecionada seja feriado */}
                {selectedDateFormatted.feriado && (
                  <div className="px-2.5 py-1.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-[11px] font-black uppercase flex items-center gap-1.5 shadow-2xs">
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
                      const isUpcoming = isUpcomingApplication(ev, hojeIso);

                      return (
                        <div
                          key={ev.id}
                          onClick={() => {
                            setSelectedEvent(ev);
                            setIsDetailModalOpen(true);
                          }}
                          className={`p-2.5 rounded-lg text-xs transition-all shadow-xs cursor-pointer hover:scale-[1.01] ${
                            statusVisual === 'REALIZADO'
                              ? `${cfg.bgSolid} ${cfg.textSolid} border ${cfg.borderSolid}`
                              : statusVisual === 'PENDENTE'
                              ? 'bg-amber-600 text-white border border-amber-400/60'
                              : `${cfg.bgSolid} ${cfg.textSolid} border ${cfg.borderSolid}`
                          } ${isUpcoming && statusVisual !== 'REALIZADO' ? 'shadow-[0_0_12px_rgba(245,158,11,0.35)] animate-pulse' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <span className="font-mono font-bold text-[11px] opacity-90 flex items-center gap-1">
                              <CalendarDays size={11} className="opacity-75" />
                              {ev.data.split('-').reverse().join('/')}
                            </span>
                            {statusVisual === 'REALIZADO' ? (
                              <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase text-emerald-300">
                                <CheckCircle2 size={11} />
                                <span>OK</span>
                              </span>
                            ) : (
                              <span className="text-[9px] font-black uppercase bg-black/30 px-1.5 py-0.5 rounded text-amber-300">
                                {ev.status}
                              </span>
                            )}
                          </div>

                          <div className="font-bold text-xs flex items-center gap-1.5">
                            {renderServiceIcon(tipo, 14, 'shrink-0')}
                            <span className="truncate">{cfg.label || tipo}</span>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-center py-6 px-3 rounded-md bg-slate-50 dark:bg-slate-950/40 border border-dashed border-slate-200 dark:border-slate-800">
                      <CalendarDays size={22} className="mx-auto text-slate-400 dark:text-slate-600 mb-1.5" />
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        Nenhum serviço programado para esta data.
                      </p>
                      {!isReadOnly && (
                        <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1.5 font-semibold">
                          Clique em um dia no calendário para agendar.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* LEGENDA DOS TIPOS DE SERVIÇO (Posicionada exatamente abaixo da Agenda da Data Selecionada) */}
              <div className="bg-white dark:bg-slate-900/90 rounded border border-slate-200 dark:border-slate-800 p-3 shadow-xs space-y-2">
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">
                    SERVIÇOS
                  </span>
                  <span className="text-[9px] font-bold font-mono text-slate-400">
                    LEGENDA
                  </span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-gradient-to-r from-rose-800 via-rose-900 to-rose-950 text-white font-bold text-[11px] border border-rose-400/60 shadow-xs">
                    {renderServiceIcon('Dedetização — Armazém e Portaria', 14, 'text-rose-200 shrink-0')}
                    <span className="truncate">Dedetização — Armazém e Portaria</span>
                  </div>

                  <div className="flex items-center gap-2 p-2 rounded-lg bg-gradient-to-r from-blue-700 via-blue-800 to-indigo-950 text-white font-bold text-[11px] border border-blue-400/60 shadow-xs">
                    {renderServiceIcon('Dedetização — Escritório', 14, 'text-blue-200 shrink-0')}
                    <span className="truncate">Dedetização — Escritório</span>
                  </div>

                  <div className="flex items-center gap-2 p-2 rounded-lg bg-gradient-to-r from-slate-800 via-slate-900 to-zinc-950 text-white font-bold text-[11px] border border-amber-500/50 shadow-xs">
                    {renderServiceIcon('FOG — Armazém (Termonebulização)', 14, 'text-amber-400 shrink-0')}
                    <span className="truncate">FOG — Armazém (Termonebulização)</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Informação Rápida no Rodapé da Barra Lateral */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 text-[11px] text-slate-500 font-mono flex items-center justify-between">
              <span>{applications.length > 0 ? `${applications.length} serviço${applications.length > 1 ? 's' : ''}` : 'Nenhum agendamento'}</span>
              <span className="text-amber-500 font-bold">CAPRI NEXUS</span>
            </div>
          </aside>

          {/* =========================================================================
              CALENDÁRIO PRINCIPAL (ELEMENTO DOMINANTE)
              - DIAS DA SEMANA COMPLETOS: DOMINGO A SÁBADO
              - GRADE MENSAL COM DIFERENCIAÇÃO ENTRE DATA SELECIONADA E DATA DE HOJE
              - EVENTOS FORMATADOS EM COMPROMISSOS ESTILO OUTLOOK
             ========================================================================= */}
          <main className="flex-1 flex flex-col min-w-0 bg-slate-50/30 dark:bg-slate-900/40">
            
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

            {/* GRADE DE DIAS DO MÊS */}
            <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 dark:divide-slate-800/80 flex-1">
              {calendarDays.map((dia, index) => {
                const isPrimeiroDia = dia.dayNumber === 1;
                const rotuloDia = isPrimeiroDia 
                  ? `${MESES_NOMES[dia.month].substring(0, 3)} 1` 
                  : (dia.dayNumber < 10 ? `0${dia.dayNumber}` : dia.dayNumber);

                const hasUpcoming = dia.events.some(ev => isUpcomingApplication(ev, hojeIso) && ev.status !== 'REALIZADO');
                const hasPending = dia.events.some(ev => Boolean(ev.data) && ev.data <= hojeIso && ev.status !== 'REALIZADO');
                const isImportantDay = hasUpcoming || hasPending;

                return (
                  <div
                    key={index}
                    onClick={() => {
                      handleSelectDate(dia.dateIso);
                      if (!isReadOnly) {
                        handleOpenNewAgendamento(dia.dateIso);
                      }
                    }}
                    className={`min-h-[120px] sm:min-h-[135px] lg:min-h-[145px] p-2 flex flex-col justify-between transition-all relative overflow-hidden cursor-pointer group ${
                      dia.isSelected
                        ? 'ring-2 ring-amber-500 bg-amber-500/[0.08] dark:bg-amber-500/[0.12] z-10 shadow-md'
                        : !dia.isCurrentMonth
                        ? 'bg-slate-50/40 dark:bg-slate-950/30 opacity-40'
                        : isImportantDay
                        ? 'border border-amber-500/40 shadow-[inset_0_0_12px_rgba(245,158,11,0.08)] bg-amber-500/[0.02]'
                        : dia.feriadoNome
                        ? 'bg-rose-500/[0.04] dark:bg-rose-950/25 hover:bg-rose-500/[0.08]'
                        : dia.isDomingo
                        ? 'bg-rose-500/[0.02] dark:bg-rose-950/15 hover:bg-rose-500/[0.06]'
                        : dia.isSabado
                        ? 'bg-amber-500/[0.02] dark:bg-amber-950/15 hover:bg-amber-500/[0.06]'
                        : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                    } ${dia.isHoje && !dia.isSelected ? 'border-t-2 border-t-amber-500' : ''}`}
                    title={`Clique para selecionar ${dia.dayNumber}/${dia.month + 1}/${dia.year}`}
                  >
                    {/* 8. Número do dia em marca d'água centralizado e sutil */}
                    <span 
                      aria-hidden="true" 
                      className="absolute inset-0 flex items-center justify-center text-4xl sm:text-5xl font-black font-mono select-none pointer-events-none opacity-[0.06] dark:opacity-[0.09] text-slate-900 dark:text-white"
                    >
                      {dia.dayNumber}
                    </span>

                    {/* Conteúdo da Célula com z-index acima da marca d'água */}
                    <div className="relative z-10 flex flex-col justify-between h-full">
                      {/* Linha Superior: Indicador da Data / Hoje (Sem DOM / SÁB repetidos) */}
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5">
                          {dia.isHoje ? (
                            <div className="flex items-center gap-1">
                              <span className="text-xs sm:text-sm font-black font-mono leading-none rounded-md px-1.5 py-0.5 bg-amber-500 text-slate-950 shadow-xs">
                                {rotuloDia}
                              </span>
                              <span className="text-[8px] font-black uppercase tracking-wider text-amber-500 px-1 py-0.2 bg-amber-500/10 rounded font-mono">
                                HOJE
                              </span>
                            </div>
                          ) : (
                            <span
                              className={`text-xs sm:text-sm font-black font-mono leading-none rounded-md px-1 py-0.5 ${
                                dia.isSelected
                                  ? 'text-amber-500 font-black'
                                  : dia.feriadoNome || dia.isDomingo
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
                      </div>

                      {/* Feriado quando existir */}
                      {dia.feriadoNome && (
                        <div
                          className="w-full my-1 px-1.5 py-0.5 rounded bg-rose-500/15 dark:bg-rose-950/70 border border-rose-500/40 text-rose-700 dark:text-rose-200 text-[9px] sm:text-[10px] font-black uppercase tracking-wider flex items-center gap-1 truncate shadow-2xs select-none"
                          title={`Feriado: ${dia.feriadoNome}`}
                        >
                          <span className="text-[10px] shrink-0">🚩</span>
                          <span className="truncate">{dia.feriadoNome}</span>
                        </div>
                      )}

                      {/* Eventos / Compromissos dentro da Célula */}
                      <div className="space-y-1 my-1 overflow-hidden">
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
                                handleSelectDate(dia.dateIso);
                                setSelectedEvent(ev);
                                setIsDetailModalOpen(true);
                              }}
                              className={`px-2 py-1 rounded text-[11px] font-semibold transition-all shadow-2xs truncate flex items-center justify-between gap-1 cursor-pointer group/ev hover:translate-x-0.5 ${
                                statusVisual === 'REALIZADO'
                                  ? `${cfg.bgSolid} ${cfg.textSolid} border ${cfg.borderSolid}`
                                  : statusVisual === 'PENDENTE'
                                  ? 'bg-amber-600 text-white border border-amber-400/60'
                                  : `${cfg.bgSolid} ${cfg.textSolid} border ${cfg.borderSolid}`
                              } ${isUpcoming && statusVisual !== 'REALIZADO' ? 'shadow-[0_0_10px_rgba(245,158,11,0.35)] animate-pulse' : ''} hover:brightness-110`}
                              title={`${tipo} (${statusVisual})`}
                            >
                              <span className="truncate flex items-center gap-1.5">
                                {renderServiceIcon(tipo, 11, 'shrink-0 opacity-90')}
                                <span className="truncate font-bold">
                                  {cfg.shortLabel || tipo}
                                </span>
                              </span>

                              {statusVisual === 'REALIZADO' && (
                                <CheckCircle2 size={11} className="shrink-0 text-emerald-300" />
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Indicador de Seleção / Clique */}
                      {dia.isSelected ? (
                        <div className="text-[9px] font-black uppercase text-amber-500 tracking-wider text-right">
                          ● Selecionado
                        </div>
                      ) : (
                        <div className="text-[9px] text-amber-600/0 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors text-right font-bold">
                          {!isReadOnly ? '+ Agendar' : ''}
                        </div>
                      )}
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
          5. MODAL DE DETALHES DA APLICAÇÃO (CONFORME ESPECIFICAÇÃO DIRETA)
         ========================================================================= */}
      {isDetailModalOpen && selectedEvent && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-300 dark:border-slate-800 shadow-2xl max-w-lg w-full overflow-hidden">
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

            <div className="p-5 space-y-3.5 text-xs">
              {/* Data da Aplicação */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">
                  Data da Aplicação
                </span>
                <div className="font-mono text-sm font-black text-slate-900 dark:text-white">
                  {selectedEvent.data.split('-').reverse().join('/')}
                </div>
              </div>

              {/* Status */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">
                    Status
                  </span>
                  <span className="font-bold text-sm text-slate-900 dark:text-white">
                    {selectedEvent.status === 'REALIZADO' ? 'Realizado' : (selectedEvent.status === 'PENDENTE' ? 'Pendente' : 'Agendado')}
                  </span>
                </div>

                {selectedEvent.status === 'REALIZADO' ? (
                  <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40 text-xs font-black uppercase flex items-center gap-1.5">
                    <CheckCircle2 size={14} />
                    Realizado
                  </span>
                ) : (
                  <span className={`px-3 py-1 rounded-full text-xs font-black uppercase ${
                    selectedEvent.status === 'PENDENTE' 
                      ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/40' 
                      : 'bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/40'
                  }`}>
                    {selectedEvent.status}
                  </span>
                )}
              </div>

              {/* Observações quando existir */}
              {selectedEvent.observacoes && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                    Observação
                  </span>
                  <p className="text-slate-700 dark:text-slate-300 font-medium whitespace-pre-wrap">
                    {selectedEvent.observacoes}
                  </p>
                </div>
              )}

              {selectedEvent.dataRealizacao && (
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 text-center font-mono pt-1">
                  ✓ Confirmação realizada em {new Date(selectedEvent.dataRealizacao).toLocaleString('pt-BR')}.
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
          4. MODAL DE NOVO AGENDAMENTO (APENAS DATA, TIPO DE SERVIÇO E OBSERVAÇÕES)
         ========================================================================= */}
      {isNewModalOpen && !isReadOnly && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-300 dark:border-slate-800 shadow-2xl max-w-lg w-full overflow-hidden">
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
              {/* 1. Data da aplicação */}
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

              {/* 2. Tipo de serviço */}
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
                    Dedetização — Armazém e Portaria
                  </option>
                  <option value="Dedetização — Escritório">
                    Dedetização — Escritório
                  </option>
                  <option value="FOG — Armazém (Termonebulização)">
                    FOG — Armazém (Termonebulização)
                  </option>
                </select>
              </div>

              {/* 3. Observações */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Observações
                </label>
                <textarea
                  rows={3}
                  value={newFormData.observacoes}
                  onChange={e => setNewFormData(prev => ({ ...prev, observacoes: e.target.value }))}
                  placeholder="Observações da aplicação (opcional)..."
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
          <div className="bg-white dark:bg-slate-900 rounded-md border border-slate-300 dark:border-slate-800 shadow-2xl max-w-md w-full overflow-hidden p-5 space-y-4">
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
              Envie este link externo para o prestador de serviços. O link abre diretamente a página exclusiva de consulta em formato <strong>somente leitura</strong>, sem exigir cadastro ou login, com dados sincronizados em tempo real.
            </p>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                Link de Visualização Exclusivo (Acesso Seguro)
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
                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`Acesse o Calendário de Aplicações: ${cloudShareUrl}`)}`}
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

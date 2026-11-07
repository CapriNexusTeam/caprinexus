// src/components/fog/tabs/FogCalendarioOutlookTab.tsx
// Componente de Calendário e Agenda de Termonebulização (Arquitetura Inspirada no Microsoft Outlook Calendar)

import React, { useState, useMemo, useEffect } from 'react';
import { FogApplication, FogServiceType, FogMethod } from '../types';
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
  AlertCircle,
  Ban,
  XCircle,
  RotateCcw,
  Edit3,
  Printer,
  CalendarPlus
} from 'lucide-react';
import { FogRelatorioAnualModal } from '../FogRelatorioAnualModal';
import { FogAgendamentoMassaModal } from '../FogAgendamentoMassaModal';
import { FogNotificationCenter } from '../FogNotificationCenter';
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

export const AVAILABLE_SERVICES: {
  tipo: FogServiceType;
  label: string;
  setor: string;
  activeBorder: string;
  activeBg: string;
  dotColor: string;
}[] = [
  {
    tipo: 'Dedetização — Armazém e Portaria',
    label: 'Dedetização — Armazém e Portaria',
    setor: 'Armazém Geral e Portaria',
    activeBorder: 'border-rose-500 dark:border-rose-400',
    activeBg: 'bg-rose-500/10 dark:bg-rose-950/40',
    dotColor: 'bg-rose-500'
  },
  {
    tipo: 'Dedetização — Escritório',
    label: 'Dedetização — Escritório',
    setor: 'Escritório Administrativo',
    activeBorder: 'border-sky-500 dark:border-sky-400',
    activeBg: 'bg-sky-500/10 dark:bg-sky-950/40',
    dotColor: 'bg-sky-400'
  },
  {
    tipo: 'FOG — Armazém (Termonebulização)',
    label: 'FOG — Armazém (Termonebulização)',
    setor: 'Armazém Geral (Termonebulização)',
    activeBorder: 'border-amber-500 dark:border-amber-400',
    activeBg: 'bg-amber-500/10 dark:bg-amber-950/40',
    dotColor: 'bg-amber-500'
  }
];

interface FogCalendarioOutlookTabProps {
  applications: FogApplication[];
  onAddApplication: (app: Omit<FogApplication, 'id'>) => void;
  onBatchAddApplications?: (apps: Omit<FogApplication, 'id'>[]) => void;
  onUpdateApplication: (app: FogApplication) => void;
  onDeleteApplication: (id: string) => void;
  onSelectForPrint?: (app: FogApplication) => void;
}

export const FogCalendarioOutlookTab: React.FC<FogCalendarioOutlookTabProps> = ({
  applications,
  onAddApplication,
  onBatchAddApplications,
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
  const [isRelatorioAnualOpen, setIsRelatorioAnualOpen] = useState<boolean>(false);
  const [isAgendamentoMassaOpen, setIsAgendamentoMassaOpen] = useState<boolean>(false);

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
          mensagem: `${normalizarTipoServico(app)} programada para amanhã.`
        });
      } else if (diffDias === 2) {
        lista.push({
          app,
          diffDias,
          mensagem: `${normalizarTipoServico(app)} programada para daqui a 2 dias.`
        });
      }
    });

    return lista;
  }, [applications, hojeIso]);

  // Aplicações com data atingida pendentes de confirmação (LEMBRETE DE PENDÊNCIAS)
  // Requisito 1: Apenas fica PENDENTE DE CONFIRMAÇÃO DEPOIS que a data passar (< hojeIso)
  const aplicacoesPendentesConfirmacao = useMemo(() => {
    return applications
      .filter(app => Boolean(app.data) && app.data < hojeIso && app.status !== 'REALIZADO' && app.status !== 'CANCELADO')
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
  const [selectedHoliday, setSelectedHoliday] = useState<{ nome: string; dataIso: string } | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isYearSelectorOpen, setIsYearSelectorOpen] = useState(false);
  const [isRescheduleMode, setIsRescheduleMode] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState<string>(() => hojeIso);
  const [isEditingObs, setIsEditingObs] = useState(false);
  const [editObsText, setEditObsText] = useState('');
  const [isEditingAppointment, setIsEditingAppointment] = useState(false);
  const [editAppDate, setEditAppDate] = useState('');
  const [editAppHoraInicio, setEditAppHoraInicio] = useState('');
  const [editAppHoraTermino, setEditAppHoraTermino] = useState('');
  const [copiedMarketing, setCopiedMarketing] = useState(false);

  // Formulário Enxuto de Novo Agendamento (Permite Múltiplos Serviços de Uma Vez)
  const [newFormData, setNewFormData] = useState<{
    data: string;
    horaInicio: string;
    tiposServico: FogServiceType[];
    observacoes: string;
  }>({
    data: hojeIso,
    horaInicio: '18:00',
    tiposServico: [],
    observacoes: ''
  });

  // -------------------------------------------------------------------------
  // CÁLCULO DA GRADE DO CALENDÁRIO PRINCIPAL (7 Colunas: DOMINGO a SÁBADO)
  // Requisitos 6 & 10: Dimensionamento Fixo (42 slots estáticos) e Apenas 1 Mês por vez
  // Slots anteriores ao dia 1 e posteriores ao fim do mês ficam vazios
  // -------------------------------------------------------------------------
  const calendarDays = useMemo(() => {
    const year = selectedYear;
    const month = selectedMonth;

    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 a 6 (Dom a Sab)
    const totalDaysInMonth = new Date(year, month + 1, 0).getDate();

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
      isEmptySlot?: boolean;
    }[] = [];

    // 1. Dias do mês anterior para preencher a primeira semana (Requisito 2)
    const prevMonthDaysCount = new Date(year, month, 0).getDate();
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = prevMonthDaysCount - i;
      const prevDate = new Date(year, month - 1, d);
      const prevYear = prevDate.getFullYear();
      const prevMonth = prevDate.getMonth();
      const prevIso = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayOfWeek = prevDate.getDay();

      days.push({
        dateIso: prevIso,
        dayNumber: d,
        month: prevMonth,
        year: prevYear,
        isCurrentMonth: false,
        dayOfWeek,
        isDomingo: dayOfWeek === 0,
        isSabado: dayOfWeek === 6,
        isHoje: prevIso === hojeIso,
        isSelected: prevIso === selectedDateIso,
        feriadoNome: feriadosDoAno.get(prevIso),
        events: applications.filter(a => a.data === prevIso),
        isEmptySlot: false
      });
    }

    // 2. Dias do mês corrente (estritamente do dia 1 ao totalDaysInMonth)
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
        events: applications.filter(a => a.data === currIso),
        isEmptySlot: false
      });
    }

    // 3. Dias do mês seguinte para completar os 42 slots (6 linhas x 7 colunas) (Requisito 2)
    const remainingSlots = 42 - days.length;
    for (let next = 1; next <= remainingSlots; next++) {
      const nextDate = new Date(year, month + 1, next);
      const nextYear = nextDate.getFullYear();
      const nextMonth = nextDate.getMonth();
      const nextIso = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-${String(next).padStart(2, '0')}`;
      const dayOfWeek = nextDate.getDay();

      days.push({
        dateIso: nextIso,
        dayNumber: next,
        month: nextMonth,
        year: nextYear,
        isCurrentMonth: false,
        dayOfWeek,
        isDomingo: dayOfWeek === 0,
        isSabado: dayOfWeek === 6,
        isHoje: nextIso === hojeIso,
        isSelected: nextIso === selectedDateIso,
        feriadoNome: feriadosDoAno.get(nextIso),
        events: applications.filter(a => a.data === nextIso),
        isEmptySlot: false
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

    // Próximo mês: sempre completa até 42 slots (6 linhas fixas padrão Agosto) para manter dimensionamento estático
    const remainingDays = 42 - days.length;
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
      horaInicio: '18:00',
      tiposServico: [],
      observacoes: ''
    });
    setIsNewModalOpen(true);
  };

  // Alternar seleção de tipo de serviço (Multi-seleção)
  const handleToggleTipoServico = (tipo: FogServiceType) => {
    setNewFormData(prev => {
      const exists = prev.tiposServico.includes(tipo);
      return {
        ...prev,
        tiposServico: exists
          ? prev.tiposServico.filter(t => t !== tipo)
          : [...prev.tiposServico, tipo]
      };
    });
  };

  const handleSelectAllServicos = () => {
    setNewFormData(prev => ({
      ...prev,
      tiposServico: [
        'Dedetização — Armazém e Portaria',
        'Dedetização — Escritório',
        'FOG — Armazém (Termonebulização)'
      ]
    }));
  };

  const handleClearServicos = () => {
    setNewFormData(prev => ({
      ...prev,
      tiposServico: []
    }));
  };

  // Salvar Novo Agendamento (Apenas Data, Horário, Múltiplos Tipos de Serviço e Observações)
  const handleSaveNewAgendamento = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFormData.data) return;

    if (newFormData.tiposServico.length === 0) {
      notify.warning({
        title: 'Selecione um Serviço',
        message: 'Por favor, selecione ao menos um tipo de serviço para agendar.'
      });
      return;
    }

    const [ano, mes] = newFormData.data.split('-').map(Number);
    const horaInicioDefinida = newFormData.horaInicio || '18:00';

    // Cálculo estimado da hora de término (2h30min após o início)
    let horaTerminoCalculada = '20:30';
    if (horaInicioDefinida && horaInicioDefinida.includes(':')) {
      const [h, m] = horaInicioDefinida.split(':').map(Number);
      if (!isNaN(h) && !isNaN(m)) {
        const totalMin = (h * 60 + m + 150) % (24 * 60);
        const hEnd = String(Math.floor(totalMin / 60)).padStart(2, '0');
        const mEnd = String(totalMin % 60).padStart(2, '0');
        horaTerminoCalculada = `${hEnd}:${mEnd}`;
      }
    }

    const newApps: Omit<FogApplication, 'id'>[] = newFormData.tiposServico.map(tipo => {
      let galpaoSetor = 'Armazém Geral e Portaria';
      let metodo: FogMethod = 'PULVERIZAÇÃO RESIDUAL';
      if (tipo === 'Dedetização — Escritório') {
        galpaoSetor = 'Escritório Administrativo';
        metodo = 'PULVERIZAÇÃO RESIDUAL';
      } else if (tipo === 'FOG — Armazém (Termonebulização)') {
        galpaoSetor = 'Armazém Geral (Termonebulização)';
        metodo = 'TERMONEBULIZAÇÃO (FOG A QUENTE)';
      }

      return {
        data: newFormData.data,
        mes,
        ano,
        tipoServico: tipo,
        galpaoSetor,
        metodo,
        horaInicio: horaInicioDefinida,
        horaTermino: horaTerminoCalculada,
        status: 'AGENDADO',
        observacoes: newFormData.observacoes.trim()
      };
    });

    if (onBatchAddApplications) {
      onBatchAddApplications(newApps);
    } else {
      newApps.forEach(app => onAddApplication(app));
    }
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

  // Cancelar Serviço
  const handleCancelarServico = (app: FogApplication) => {
    if (isReadOnly) return;
    const updated: FogApplication = {
      ...app,
      status: 'CANCELADO'
    };
    onUpdateApplication(updated);
    setSelectedEvent(updated);
    notify.warning({
      title: 'Serviço Cancelado',
      message: `${normalizarTipoServico(app)} marcado como CANCELADO.`
    });
  };

  // Reativar Serviço
  const handleReativarServico = (app: FogApplication) => {
    if (isReadOnly) return;
    const updated: FogApplication = {
      ...app,
      status: 'AGENDADO'
    };
    onUpdateApplication(updated);
    setSelectedEvent(updated);
    notify.info({
      title: 'Serviço Reativado',
      message: `${normalizarTipoServico(app)} reativado para AGENDADO.`
    });
  };

  // Remarcar Serviço para Nova Data (Cria novo agendamento na nova data e mantém o atual como CANCELADO)
  const handleRemarcarServico = (app: FogApplication, novaDataIso: string) => {
    if (isReadOnly || !novaDataIso) return;
    const [y, m] = novaDataIso.split('-').map(Number);

    // 1. Garante que a aplicação atual permanece gravada como CANCELADA
    const appCancelada: FogApplication = {
      ...app,
      status: 'CANCELADO',
      observacoes: app.observacoes 
        ? `${app.observacoes}\n[Remarcado para ${novaDataIso.split('-').reverse().join('/')}]` 
        : `[Remarcado para ${novaDataIso.split('-').reverse().join('/')}]`
    };
    onUpdateApplication(appCancelada);

    // 2. Cria nova aplicação para a nova data
    const novaApp: Omit<FogApplication, 'id'> = {
      data: novaDataIso,
      mes: m,
      ano: y,
      tipoServico: app.tipoServico,
      galpaoSetor: app.galpaoSetor,
      metodo: app.metodo,
      horaInicio: app.horaInicio || '18:00',
      horaTermino: app.horaTermino,
      status: 'AGENDADO',
      empresaExecutora: app.empresaExecutora,
      observacoes: app.observacoes 
        ? `${app.observacoes} (Remarcado da data ${app.data.split('-').reverse().join('/')})` 
        : `Remarcado da data ${app.data.split('-').reverse().join('/')}`
    };
    onAddApplication(novaApp);

    setIsDetailModalOpen(false);
    setSelectedEvent(null);
    setIsRescheduleMode(false);

    // Navega para a data de remarcação
    setSelectedDateIso(novaDataIso);
    setSelectedYear(y);
    setSelectedMonth(m - 1);

    notify.success({
      title: 'Serviço Remarcado',
      message: `${normalizarTipoServico(app)} remarcado com sucesso para ${novaDataIso.split('-').reverse().join('/')}!`
    });
  };

  // Abrir Detalhes ou Edição de um Evento
  const handleOpenEventDetail = (app: FogApplication, startEditing: boolean = false) => {
    setSelectedEvent(app);
    setEditAppDate(app.data);
    setEditAppHoraInicio(app.horaInicio || '');
    setEditAppHoraTermino(app.horaTermino || '');
    setEditObsText(app.observacoes || '');
    setIsEditingAppointment(startEditing);
    setIsEditingObs(false);
    setIsRescheduleMode(false);
    setIsDetailModalOpen(true);
  };

  // Salvar Edição Completa do Agendamento (Data, Horário e Observações)
  const handleSaveAppointment = () => {
    if (!selectedEvent || isReadOnly) return;
    const dataAlvo = editAppDate || selectedEvent.data;
    const [anoStr, mesStr] = dataAlvo.split('-');
    const updated: FogApplication = {
      ...selectedEvent,
      data: dataAlvo,
      ano: parseInt(anoStr, 10) || selectedEvent.ano,
      mes: parseInt(mesStr, 10) || selectedEvent.mes,
      horaInicio: editAppHoraInicio.trim() || undefined,
      horaTermino: editAppHoraTermino.trim() || undefined,
      observacoes: editObsText.trim()
    };
    onUpdateApplication(updated);
    setSelectedEvent(updated);
    setIsEditingAppointment(false);
    setIsEditingObs(false);
    notify.success({
      title: 'Agendamento Atualizado',
      message: 'Data, horário e observações do serviço atualizados com sucesso!'
    });
  };

  // Copiar Informações Formatadas para Marketing com Horário em Branco
  const handleCopiarMarketing = () => {
    if (!selectedEvent) return;
    const tipo = normalizarTipoServico(selectedEvent);
    const dataBr = (editAppDate || selectedEvent.data).split('-').reverse().join('/');
    const setor = selectedEvent.galpaoSetor || 'Armazém Geral';
    const obsTexto = editObsText.trim() || selectedEvent.observacoes || 'Seguir os procedimentos operacionais de segurança.';

    const texto = `COMUNICADO OPERACIONAL — TERMONEBULIZAÇÃO E DEDETIZAÇÃO

Serviço: ${tipo}
Local / Setor: ${setor}
Data: ${dataBr}
Horário: 
Observações: ${obsTexto}

Favor manter as áreas desocupadas e com portas e janelas vedadas conforme orientações técnicas de segurança.`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(() => {
        setCopiedMarketing(true);
        setTimeout(() => setCopiedMarketing(false), 3000);
        notify.success({
          title: 'Copiado para Marketing',
          message: 'Texto copiado com horário em branco para divulgação interna!'
        });
      }).catch(() => {});
    }
  };

  // Salvar Observações Editadas no Modal
  const handleSaveEditedObs = () => {
    if (!selectedEvent || isReadOnly) return;
    const updated: FogApplication = {
      ...selectedEvent,
      observacoes: editObsText.trim()
    };
    onUpdateApplication(updated);
    setSelectedEvent(updated);
    setIsEditingObs(false);
    notify.success({
      title: 'Observações Salvas',
      message: 'Observações do serviço atualizadas com sucesso!'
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
  // Requisito 1: Apenas fica PENDENTE DE CONFIRMAÇÃO DEPOIS que a data passar (< hojeIso)
  // Se cancelado, exibe como CANCELADO
  // Se a data ainda não chegou (hoje ou futuro), permanece apenas como AGENDADO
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
      {/* 2. ÁREA DE LEMBRETES OPERACIONAIS EM UMA ÚNICA LINHA (Requisito 2) */}
      {(aplicacoesPendentesConfirmacao.length > 0 || proximosLembretes.length > 0) && !isReadOnly && (
        <div className="w-full space-y-2">
          {/* Pendências de confirmação com data ultrapassada */}
          {aplicacoesPendentesConfirmacao.map(app => (
            <div 
              key={`pend-${app.id}`}
              className="w-full px-4 py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 shadow-xs flex items-center justify-between gap-3 text-amber-700 dark:text-amber-300"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span className="shrink-0 text-amber-500 font-bold text-sm">⚠</span>
                <span className="truncate text-xs sm:text-sm font-medium">
                  <span className="font-bold">Atenção:</span> {normalizarTipoServico(app)} realizada em {app.data.split('-').reverse().join('/')} pendente de confirmação.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedDateIso(app.data);
                  handleOpenEventDetail(app);
                }}
                className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors flex items-center gap-1 cursor-pointer shadow-xs active:scale-95"
              >
                <CheckCircle2 size={13} />
                <span>Confirmar</span>
              </button>
            </div>
          ))}

          {/* Lembretes de aplicações próximas */}
          {proximosLembretes.map((item, idx) => (
            <div 
              key={`lemb-${idx}`}
              className="w-full px-4 py-2.5 rounded-xl bg-sky-500/10 dark:bg-sky-950/30 border border-sky-500/30 shadow-xs flex items-center justify-between gap-3 text-sky-800 dark:text-sky-200"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span className="shrink-0 text-sky-500 font-bold text-sm">⚠</span>
                <span className="truncate text-xs sm:text-sm font-medium">
                  <span className="font-bold">Atenção:</span> {item.mensagem}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedDateIso(item.app.data);
                  handleOpenEventDetail(item.app);
                }}
                className="shrink-0 px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-700 dark:text-sky-300 font-bold text-xs transition-colors cursor-pointer"
              >
                Ver Agenda
              </button>
            </div>
          ))}
        </div>
      )}

      {/* =========================================================================
          CARD CONTAINER DO MÓDULO (Hospeda o Calendário com Área Própria)
         ========================================================================= */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-3 sm:p-5 lg:p-6 shadow-xl">
        
        {/* =========================================================================
            CALENDÁRIO INDEPENDENTE (Área Própria, formato retangular, bordas próprias)
            - Design próprio estilo aplicativo desktop de calendário
            - CABEÇALHO GERAL COM NAVEGAÇÃO INTEGRADA (‹ › Hoje MÊS ANO)
            - STATUS NO TOPO (AGENDADO | PENDENTE | REALIZADO)
            - CENTRAL DE NOTIFICAÇÕES + BOTÃO COMPARTILHAR
           ========================================================================= */}
        <div className="bg-white dark:bg-slate-950 rounded-xs sm:rounded-sm border-2 border-slate-300/90 dark:border-slate-700/90 shadow-2xl flex flex-col ring-1 ring-black/5 dark:ring-white/5 relative z-20">
        
        {/* 1. CABEÇALHO UNIFICADO DO CALENDÁRIO */}
        <div className="p-3 sm:p-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0 relative z-40">
          
          {/* LADO ESQUERDO: SETAS LADO A LADO | HOJE | MÊS ANO CLICÁVEL (Requisitos 7 e 8) */}
          <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
            {/* Setas de navegação lado a lado no canto superior esquerdo (Requisito 7) */}
            <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-0.5 rounded-lg border border-slate-300 dark:border-slate-700 shadow-2xs">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-1.5 sm:p-2 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition cursor-pointer"
                title="Mês Anterior"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                className="p-1.5 sm:p-2 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition cursor-pointer"
                title="Próximo Mês"
              >
                <ChevronRight size={18} />
              </button>
            </div>

            {/* Botão HOJE */}
            <button
              type="button"
              onClick={handleGoToday}
              className="px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 transition shadow-2xs cursor-pointer flex items-center gap-1.5"
            >
              <CalendarIcon size={13} className="text-amber-500" />
              <span>Hoje</span>
            </button>

            {/* Identificação do Período: MÊS e ANO CLICÁVEL (Requisitos 7 & 8) */}
            <div className="flex items-center gap-2 pl-1">
              <span className="text-base sm:text-xl font-black text-slate-900 dark:text-white uppercase tracking-wider font-sans">
                {MESES_NOMES[selectedMonth]}
              </span>

              {/* ANO: Mesma linguagem visual do mês, texto branco, contorno amarelo (Requisito 7) */}
              <div className="relative inline-block">
                <button
                  type="button"
                  onClick={() => setIsYearSelectorOpen(prev => !prev)}
                  className="px-3 py-1 rounded-lg border-2 border-amber-500 bg-amber-500/10 hover:bg-amber-500/20 text-slate-900 dark:text-white font-black text-base sm:text-xl font-sans tracking-wider transition-all cursor-pointer shadow-xs flex items-center gap-1.5 ring-1 ring-amber-500/30 active:scale-95"
                  title="Clique para alterar o ano"
                >
                  <span>{selectedYear}</span>
                  <span className="text-xs text-amber-500">▼</span>
                </button>

                {isYearSelectorOpen && (
                  <>
                    <div 
                      className="fixed inset-0 z-40" 
                      onClick={() => setIsYearSelectorOpen(false)} 
                    />
                    <div className="absolute left-0 top-full mt-1.5 z-50 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-1.5 min-w-[110px] flex flex-col gap-1 max-h-52 overflow-y-auto ring-1 ring-white/10">
                      {availableYears.map(yr => (
                        <button
                          key={yr}
                          type="button"
                          onClick={() => {
                            setSelectedYear(yr);
                            setIsYearSelectorOpen(false);
                          }}
                          className={`px-3 py-1.5 rounded-lg font-mono text-xs font-black transition-all flex items-center justify-between cursor-pointer ${
                            yr === selectedYear
                              ? 'bg-amber-500 text-slate-950 shadow-xs'
                              : 'text-slate-200 hover:bg-slate-800 hover:text-amber-400'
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

              {/* Botão Relatório Anual (solicitado pelo usuário) */}
              <button
                type="button"
                onClick={() => setIsRelatorioAnualOpen(true)}
                className="ml-1 sm:ml-2 px-3 py-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95 shrink-0"
                title={`Imprimir relatório anual consolidado de ${selectedYear}`}
              >
                <Printer size={14} className="text-amber-500" />
                <span>RELATÓRIO ANUAL</span>
              </button>

              {/* Botão Agendamento Anual em Massa (Novo Requisito) */}
              {!isReadOnly && (
                <button
                  type="button"
                  onClick={() => setIsAgendamentoMassaOpen(true)}
                  className="ml-1 sm:ml-2 px-3 py-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95 shrink-0"
                  title={`Programar agendamento anual em massa para ${selectedYear}`}
                >
                  <CalendarPlus size={14} className="text-emerald-500" />
                  <span>AGENDAMENTO ANUAL EM MASSA</span>
                </button>
              )}
            </div>
          </div>

          {/* LADO DIREITO: STATUS NO TOPO + CENTRAL DE NOTIFICAÇÕES + BOTÃO COMPARTILHAR */}
          <div className="flex items-center gap-2 sm:gap-2.5 justify-end flex-wrap shrink-0">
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

              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 font-bold text-[10px] uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                <span>Cancelado</span>
              </span>
            </div>

            {/* Central de Notificações Operacionais Integrada (Requisitos 13, 14, 15) */}
            <FogNotificationCenter
              applications={applications}
              hojeIso={hojeIso}
              isReadOnly={isReadOnly}
              onConfirm={app => {
                onUpdateApplication({ ...app, status: 'REALIZADO' });
                notify.success({
                  title: 'Serviço Confirmado',
                  message: `${normalizarTipoServico(app)} confirmada com sucesso!`
                });
              }}
              onSelectApp={app => {
                setSelectedDateIso(app.data);
                handleOpenEventDetail(app);
              }}
            />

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
                {/* Cabeçalho do Mini Calendário - Centralizado (Requisito 9) */}
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800/80">
                  <button
                    type="button"
                    onClick={handleMiniPrevMonth}
                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-amber-500 transition cursor-pointer"
                    title="Mês Anterior (Mini)"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 font-sans text-center flex-1">
                    {MESES_NOMES[miniMonth]} {miniYear}
                  </span>
                  <button
                    type="button"
                    onClick={handleMiniNextMonth}
                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-amber-500 transition cursor-pointer"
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
                            handleOpenEventDetail(ev);
                          }}
                          className={`p-2.5 rounded-lg text-xs transition-all shadow-xs cursor-pointer hover:scale-[1.01] ${
                            statusVisual === 'REALIZADO'
                              ? `${cfg.bgSolid} ${cfg.textSolid} border ${cfg.borderSolid}`
                              : statusVisual === 'CANCELADO'
                              ? 'bg-slate-800/90 text-slate-300 border border-dashed border-rose-500/60 opacity-85'
                              : statusVisual === 'PENDENTE'
                              ? 'bg-amber-600 text-white border border-amber-400/60'
                              : `${cfg.bgSolid} ${cfg.textSolid} border ${cfg.borderSolid}`
                          } ${isUpcoming && statusVisual !== 'REALIZADO' && statusVisual !== 'CANCELADO' ? 'shadow-[0_0_12px_rgba(245,158,11,0.35)] animate-pulse' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-[11px] opacity-90 flex items-center gap-1">
                                <CalendarDays size={11} className="opacity-75" />
                                {ev.data.split('-').reverse().join('/')}
                              </span>
                              {ev.horaInicio && (
                                <span className="font-mono text-[10px] font-bold text-amber-300 flex items-center gap-0.5">
                                  <Clock size={10} />
                                  {ev.horaInicio}
                                </span>
                              )}
                            </div>

                            {statusVisual === 'REALIZADO' ? (
                              <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase text-emerald-300">
                                <CheckCircle2 size={11} />
                                <span>OK</span>
                              </span>
                            ) : statusVisual === 'CANCELADO' ? (
                              <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase text-rose-300 bg-rose-950/80 px-1.5 py-0.5 rounded border border-rose-500/40">
                                <Ban size={10} />
                                <span>CANCELADO</span>
                              </span>
                            ) : (
                              <span className="text-[9px] font-black uppercase bg-black/30 px-1.5 py-0.5 rounded text-amber-300">
                                {ev.status}
                              </span>
                            )}
                          </div>

                          <div className={`font-bold text-xs flex items-center gap-1.5 ${statusVisual === 'CANCELADO' ? 'line-through text-slate-400' : ''}`}>
                            {renderServiceIcon(tipo, 14, 'shrink-0')}
                            <span className="truncate">{cfg.label || tipo}</span>
                          </div>

                          {ev.observacoes && (
                            <div className="mt-1.5 text-[10px] text-amber-200/90 bg-black/25 px-2 py-1 rounded border border-amber-500/20 italic line-clamp-2">
                              Obs: {ev.observacoes}
                            </div>
                          )}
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
                        <button
                          type="button"
                          onClick={() => handleOpenNewAgendamento(selectedDateIso)}
                          className="mt-2.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-600 dark:text-amber-400 font-bold text-xs transition cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                        >
                          <Plus size={14} />
                          <span>Agendar Serviço(s)</span>
                        </button>
                      )}
                    </div>
                  )}

                  {!isReadOnly && selectedDateEvents.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleOpenNewAgendamento(selectedDateIso)}
                      className="w-full mt-2 py-2 px-3 rounded-lg border border-dashed border-amber-500/40 hover:border-amber-500 bg-amber-500/5 hover:bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Plus size={14} />
                      <span>Agendar Outro Serviço</span>
                    </button>
                  )}
                </div>
              </div>

              {/* LEGENDA DOS TIPOS DE SERVIÇO (Requisitos 3 & 4) */}
              <div className="bg-white dark:bg-slate-900/90 rounded border border-slate-200 dark:border-slate-800 p-3 shadow-xs space-y-2">
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-xs font-bold uppercase text-slate-700 dark:text-slate-300 tracking-wider">
                    LEGENDA DE SERVIÇOS
                  </span>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-start gap-2.5 px-3 py-2 rounded-lg bg-gradient-to-r from-rose-900/90 via-rose-950 to-zinc-950 text-white font-medium text-xs border border-rose-500/50 shadow-xs text-left">
                    {renderServiceIcon('Dedetização — Armazém e Portaria', 15, 'text-rose-300 shrink-0')}
                    <span className="truncate">Dedetização — Armazém e Portaria</span>
                  </div>

                  <div className="flex items-center justify-start gap-2.5 px-3 py-2 rounded-lg bg-gradient-to-r from-blue-900/90 via-blue-950 to-zinc-950 text-white font-medium text-xs border border-blue-500/50 shadow-xs text-left">
                    {renderServiceIcon('Dedetização — Escritório', 15, 'text-blue-300 shrink-0')}
                    <span className="truncate">Dedetização — Escritório</span>
                  </div>

                  <div className="flex items-center justify-start gap-2.5 px-3 py-2 rounded-lg bg-gradient-to-r from-slate-800/90 via-slate-900 to-zinc-950 text-white font-medium text-xs border border-amber-500/50 shadow-xs text-left">
                    {renderServiceIcon('FOG — Armazém (Termonebulização)', 15, 'text-amber-400 shrink-0')}
                    <span className="truncate">FOG — Armazém (Termonebulização)</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Informação Rápida no Rodapé da Barra Lateral - Espelhado idêntico ao espelho público */}
            <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-900/60 border border-slate-300/80 dark:border-slate-800 text-center space-y-1">
              <p className="font-bold text-amber-600 dark:text-amber-400 text-sm">
                {servicosNoAno} {servicosNoAno === 1 ? 'serviço registrado' : 'serviços registrados'} em {selectedYear}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Clique no dia para abrir a agenda da data.
              </p>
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
            <div className="grid grid-cols-7 grid-rows-6 divide-x divide-y divide-slate-200 dark:divide-slate-800/80 flex-1">
              {calendarDays.map((dia) => {
                // Requisito 1: Apenas considera pendência DEPOIS que a data passar (< hojeIso)
                const hasUpcoming = dia.events.some(ev => isUpcomingApplication(ev, hojeIso) && ev.status !== 'REALIZADO');
                const hasPending = dia.events.some(ev => Boolean(ev.data) && ev.data < hojeIso && ev.status !== 'REALIZADO');
                const isImportantDay = hasUpcoming || hasPending;

                return (
                  <div
                    key={dia.dateIso}
                    onClick={() => {
                      handleSelectDate(dia.dateIso);
                      if (!isReadOnly) {
                        handleOpenNewAgendamento(dia.dateIso);
                      }
                    }}
                    className={`h-full min-h-[80px] sm:min-h-[86px] lg:min-h-[92px] p-1.5 sm:p-2 flex flex-col justify-between transition-all relative overflow-hidden cursor-pointer group ${
                      !dia.isCurrentMonth
                        ? 'opacity-60 bg-slate-100/40 dark:bg-slate-950/60 text-slate-400 dark:text-slate-500'
                        : dia.isSelected
                        ? 'ring-2 ring-amber-500 bg-amber-500/[0.08] dark:bg-amber-500/[0.12] z-10 shadow-md'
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
                    {/* 1. NÚMERO DO DIA: Marca d'água centralizada ao fundo em marca sutil reduzida */}
                    <span 
                      className={`absolute inset-0 flex items-center justify-center font-black font-mono select-none pointer-events-none transition-all leading-none ${
                        dia.isCurrentMonth
                          ? dia.isSelected
                            ? 'text-amber-500 opacity-25 text-3xl sm:text-4xl lg:text-5xl'
                            : dia.isHoje
                            ? 'text-amber-500 opacity-25 text-3xl sm:text-4xl lg:text-5xl'
                            : dia.feriadoNome || dia.isDomingo
                            ? 'text-rose-500 opacity-[0.14] text-2xl sm:text-3xl lg:text-4xl'
                            : dia.isSabado
                            ? 'text-amber-500 opacity-[0.14] text-2xl sm:text-3xl lg:text-4xl'
                            : 'text-slate-800 dark:text-white opacity-[0.14] text-2xl sm:text-3xl lg:text-4xl'
                          : 'text-slate-400 dark:text-slate-600 opacity-[0.05] text-2xl sm:text-3xl lg:text-4xl'
                      }`}
                      aria-hidden="true"
                    >
                      {dia.dayNumber}
                    </span>

                    {/* Conteúdo da Célula na frente da marca d'água */}
                    <div className="relative z-10 flex flex-col justify-between h-full">
                      {/* Topo: Indicador HOJE centralizado se for a data atual */}
                      {dia.isHoje && (
                        <div className="flex items-center justify-center mb-1">
                          <span className="text-[8px] sm:text-[9px] font-black uppercase tracking-wider text-slate-950 px-1.5 py-0.5 bg-amber-500 rounded font-mono shadow-xs">
                            HOJE
                          </span>
                        </div>
                      )}

                      {/* 3. FERIADO CENTRALIZADO E CLICÁVEL (Requisito 3) */}
                      {dia.feriadoNome && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedHoliday({
                              nome: dia.feriadoNome!,
                              dataIso: dia.dateIso
                            });
                          }}
                          className="w-full my-1 px-1.5 py-1 rounded bg-rose-500/20 dark:bg-rose-950/70 border border-rose-500/40 text-rose-700 dark:text-rose-300 hover:bg-rose-500/30 hover:border-rose-400 text-[10px] sm:text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer text-center"
                          title={`Clique para ver detalhes do feriado: ${dia.feriadoNome}`}
                        >
                          <span className="text-[11px] shrink-0">🚩</span>
                          <span className="truncate max-w-[130px] font-bold">{dia.feriadoNome}</span>
                        </button>
                      )}

                      {/* 4. EVENTOS / SERVIÇOS CENTRALIZADOS ABAIXO DO FERIADO COM TOOLTIP RESUMO (Requisito 4) */}
                      <div className="space-y-1.5 my-1 overflow-hidden w-full flex flex-col items-center">
                        {dia.events.map(ev => {
                          const tipo = normalizarTipoServico(ev);
                          const cfg = SERVICE_CONFIG[tipo];
                          const statusVisual = getEventStatusVisual(ev);
                          const isUpcoming = isUpcomingApplication(ev, hojeIso);
                          const dataFmt = ev.data.split('-').reverse().join('/');
                          const statusLabel = statusVisual === 'REALIZADO'
                            ? 'Realizado'
                            : statusVisual === 'CANCELADO'
                            ? 'Cancelado'
                            : statusVisual === 'PENDENTE'
                            ? 'Pendente de Confirmação'
                            : 'Agendado';
                          const resumoTooltip = `Serviço: ${cfg.label || tipo}\nStatus: ${statusLabel}\nData: ${dataFmt}${ev.horaInicio ? `\nHorário: ${ev.horaInicio}${ev.horaTermino ? ` às ${ev.horaTermino}` : ''}` : ''}${ev.galpaoSetor ? `\nLocal: ${ev.galpaoSetor}` : ''}${ev.empresaExecutora ? `\nPrestador: ${ev.empresaExecutora}` : ''}${ev.observacoes ? `\nObs: ${ev.observacoes}` : ''}`;

                          return (
                            <div
                              key={ev.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectDate(dia.dateIso);
                                handleOpenEventDetail(ev);
                              }}
                              className={`w-full max-w-[170px] px-2 py-1 rounded-md text-[11px] font-semibold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer text-center group/ev hover:brightness-110 active:scale-95 ${
                                statusVisual === 'REALIZADO'
                                  ? `${cfg.bgSolid} ${cfg.textSolid} border ${cfg.borderSolid}`
                                  : statusVisual === 'CANCELADO'
                                  ? 'bg-slate-800/90 text-slate-300 border border-dashed border-rose-500/70 opacity-80 hover:opacity-100'
                                  : statusVisual === 'PENDENTE'
                                  ? 'bg-amber-600 text-white border border-amber-400/60'
                                  : `${cfg.bgSolid} ${cfg.textSolid} border ${cfg.borderSolid}`
                              } ${isUpcoming && statusVisual !== 'REALIZADO' && statusVisual !== 'CANCELADO' ? 'shadow-[0_0_10px_rgba(245,158,11,0.35)] animate-pulse' : ''}`}
                              title={resumoTooltip}
                            >
                              {renderServiceIcon(tipo, 11, 'shrink-0 opacity-90')}
                              <span className={`truncate font-bold text-center ${statusVisual === 'CANCELADO' ? 'line-through text-slate-400' : ''}`}>
                                {ev.horaInicio ? `${ev.horaInicio} ` : ''}{cfg.shortLabel || tipo}
                              </span>
                              {statusVisual === 'CANCELADO' && (
                                <span className="text-[9px] font-black uppercase text-rose-400 shrink-0 no-underline">
                                  ✕
                                </span>
                              )}
                              {statusVisual === 'REALIZADO' && (
                                <CheckCircle2 size={11} className="shrink-0 text-emerald-300" />
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Indicador de Seleção / Clique */}
                      {dia.isSelected ? (
                        <div className="text-[9px] font-black uppercase text-amber-500 tracking-wider text-center">
                          ● Selecionado
                        </div>
                      ) : (
                        <div className="text-[9px] text-amber-600/0 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors text-center font-bold">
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
          5. MODAL DE DETALHES DA APLICAÇÃO (COM HORÁRIO, OBSERVAÇÕES E CANCELAMENTO)
         ========================================================================= */}
      {isDetailModalOpen && selectedEvent && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-300 dark:border-slate-800 shadow-2xl max-w-lg w-full overflow-hidden">
            {(() => {
              const tipo = normalizarTipoServico(selectedEvent);
              const cfg = SERVICE_CONFIG[tipo];
              const statusVisual = getEventStatusVisual(selectedEvent);

              return (
                <div className={`p-5 ${statusVisual === 'CANCELADO' ? 'bg-slate-800 border-rose-900/40' : cfg.bgSolid} text-white flex items-start justify-between border-b ${statusVisual === 'CANCELADO' ? 'border-rose-900/40' : cfg.borderSolid}`}>
                  <div>
                    <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded inline-block mb-1 ${
                      statusVisual === 'CANCELADO'
                        ? 'bg-rose-500/30 text-rose-300 border border-rose-500/40'
                        : 'bg-black/30 text-white/90'
                    }`}>
                      {statusVisual === 'REALIZADO' 
                        ? '✅ Aplicação Realizada' 
                        : statusVisual === 'CANCELADO' 
                        ? '🚫 Aplicação Cancelada' 
                        : (statusVisual === 'PENDENTE' ? '🟠 Pendente de Confirmação' : '🟦 Aplicação Agendada')}
                    </span>
                    <h3 className={`text-lg font-black leading-tight ${statusVisual === 'CANCELADO' ? 'line-through text-slate-300' : ''}`}>
                      {tipo}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsDetailModalOpen(false);
                      setIsRescheduleMode(false);
                      setIsEditingObs(false);
                      setIsEditingAppointment(false);
                    }}
                    className="p-1 rounded-lg bg-black/20 hover:bg-black/40 text-white transition cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>
              );
            })()}

            <div className="p-5 space-y-3.5 text-xs max-h-[70vh] overflow-y-auto">
              {/* Painel de Edição Completa do Agendamento (Data, Horário e Observações) */}
              {isEditingAppointment && !isReadOnly ? (
                <div className="p-4 rounded-xl bg-amber-500/10 dark:bg-amber-950/30 border-2 border-amber-500/40 space-y-3.5">
                  <div className="flex items-center justify-between border-b border-amber-500/20 pb-2">
                    <span className="text-xs font-black text-amber-600 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Edit3 size={14} />
                      Editar Agendamento
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsEditingAppointment(false)}
                      className="text-slate-400 hover:text-slate-200 cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  </div>

                  {/* Alterar Data da Aplicação */}
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Data da Aplicação:
                    </label>
                    <input
                      type="date"
                      required
                      value={editAppDate}
                      onChange={e => setEditAppDate(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-amber-500"
                    />
                  </div>

                  {/* Alterar Horário Agendado e Botão de Remover Horário */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        Horário Agendado:
                      </label>
                      {(editAppHoraInicio || editAppHoraTermino) && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditAppHoraInicio('');
                            setEditAppHoraTermino('');
                          }}
                          className="text-[10px] font-bold text-rose-500 hover:text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
                          title="Remover horário agendado deste serviço"
                        >
                          <XCircle size={12} />
                          <span>Remover Horário</span>
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 block mb-0.5">Início:</span>
                        <input
                          type="time"
                          value={editAppHoraInicio}
                          onChange={e => setEditAppHoraInicio(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 block mb-0.5">Término:</span>
                        <input
                          type="time"
                          value={editAppHoraTermino}
                          onChange={e => setEditAppHoraTermino(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>
                    {!editAppHoraInicio && (
                      <p className="text-[10px] text-slate-500 italic">
                        Horário não definido (permanecerá em branco).
                      </p>
                    )}
                  </div>

                  {/* Alterar Observações */}
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Observações do Serviço:
                    </label>
                    <textarea
                      rows={3}
                      value={editObsText}
                      onChange={e => setEditObsText(e.target.value)}
                      placeholder="Observações do agendamento, restrições operacionais ou orientações..."
                      className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white outline-none focus:border-amber-500"
                    />
                  </div>

                  {/* Botões Salvar e Cancelar */}
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-amber-500/20">
                    <button
                      type="button"
                      onClick={() => setIsEditingAppointment(false)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 transition cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveAppointment}
                      className="px-4 py-1.5 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Check size={13} />
                      <span>Salvar Alterações</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* Modo de Visualização Padrão */
                <>
                  {/* Grid: Data da Aplicação e Horário Agendado */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Data da Aplicação */}
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5 flex items-center gap-1">
                        <CalendarDays size={12} className="text-amber-500" />
                        Data da Aplicação
                      </span>
                      <div className="font-mono text-sm font-black text-slate-900 dark:text-white">
                        {selectedEvent.data.split('-').reverse().join('/')}
                      </div>
                    </div>

                    {/* Horário Agendado */}
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5 flex items-center gap-1">
                        <Clock size={12} className="text-amber-500" />
                        Horário Agendado
                      </span>
                      <div className="font-mono text-sm font-black text-amber-600 dark:text-amber-400">
                        {selectedEvent.horaInicio 
                          ? `${selectedEvent.horaInicio}${selectedEvent.horaTermino ? ` às ${selectedEvent.horaTermino}` : ''}` 
                          : 'Horário a definir (Em branco)'}
                      </div>
                    </div>
                  </div>

                  {/* Barra de Ações: Editar Agendamento e Copiar para Marketing */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {!isReadOnly && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditAppDate(selectedEvent.data);
                          setEditAppHoraInicio(selectedEvent.horaInicio || '');
                          setEditAppHoraTermino(selectedEvent.horaTermino || '');
                          setEditObsText(selectedEvent.observacoes || '');
                          setIsEditingAppointment(true);
                        }}
                        className="flex-1 min-w-[140px] px-3 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                        title="Alterar data, horário ou observações deste agendamento"
                      >
                        <Edit3 size={13} />
                        <span>Editar Agendamento</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleCopiarMarketing}
                      className="flex-1 min-w-[160px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                      title="Copiar informações para Marketing com horário em branco"
                    >
                      {copiedMarketing ? (
                        <>
                          <Check size={13} className="text-emerald-500" />
                          <span className="text-emerald-600 dark:text-emerald-400">Copiado p/ Marketing!</span>
                        </>
                      ) : (
                        <>
                          <Copy size={13} className="text-slate-500 dark:text-slate-400" />
                          <span>Copiar para Marketing</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Status */}
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">
                        Status Atual
                      </span>
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {selectedEvent.status === 'REALIZADO' 
                          ? 'Realizado' 
                          : selectedEvent.status === 'CANCELADO' 
                          ? 'Cancelado' 
                          : (selectedEvent.status === 'PENDENTE' ? 'Pendente' : 'Agendado')}
                      </span>
                    </div>

                    {selectedEvent.status === 'REALIZADO' ? (
                      <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40 text-xs font-black uppercase flex items-center gap-1.5">
                        <CheckCircle2 size={14} />
                        Realizado
                      </span>
                    ) : selectedEvent.status === 'CANCELADO' ? (
                      <span className="px-3 py-1 rounded-full bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/40 text-xs font-black uppercase flex items-center gap-1.5">
                        <Ban size={14} />
                        Cancelado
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

                  {/* Observações do Serviço */}
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <FileText size={13} className="text-amber-500" />
                        Observações do Serviço
                      </span>
                      {!isReadOnly && !isEditingObs && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditObsText(selectedEvent.observacoes || '');
                            setIsEditingObs(true);
                          }}
                          className="text-[10px] font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 size={11} />
                          <span>{selectedEvent.observacoes ? 'Editar' : 'Adicionar Obs'}</span>
                        </button>
                      )}
                    </div>

                    {isEditingObs ? (
                      <div className="space-y-2 pt-1">
                        <textarea
                          rows={3}
                          value={editObsText}
                          onChange={e => setEditObsText(e.target.value)}
                          placeholder="Digite observações sobre o serviço, motivo de remarcação ou detalhes operacionais..."
                          className="w-full p-2.5 bg-white dark:bg-slate-900 border border-amber-500 rounded-lg text-xs text-slate-900 dark:text-white outline-none"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setIsEditingObs(false)}
                            className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveEditedObs}
                            className="px-3 py-1 rounded-md text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white transition flex items-center gap-1 cursor-pointer"
                          >
                            <Check size={12} />
                            Salvar Obs
                          </button>
                        </div>
                      </div>
                    ) : selectedEvent.observacoes ? (
                      <p className="text-slate-800 dark:text-slate-200 font-semibold whitespace-pre-wrap text-xs bg-amber-500/5 dark:bg-amber-950/20 p-2.5 rounded-lg border border-amber-500/20">
                        {selectedEvent.observacoes}
                      </p>
                    ) : (
                      <p className="text-slate-400 dark:text-slate-500 italic text-xs">
                        Nenhuma observação cadastrada para este serviço.
                      </p>
                    )}
                  </div>
                </>
              )}

              {/* Painel de Remarcação (quando acionado) */}
              {isRescheduleMode && !isReadOnly && (
                <div className="p-3.5 rounded-xl bg-amber-500/10 dark:bg-amber-950/40 border-2 border-amber-500/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-amber-600 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                      <CalendarDays size={14} />
                      Remarcar para Outro Dia
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsRescheduleMode(false)}
                      className="text-slate-400 hover:text-slate-200 cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Escolha a nova data para aplicação. O registro atual de <strong>{selectedEvent.data.split('-').reverse().join('/')}</strong> permanecerá no calendário marcado como <strong>CANCELADO</strong> para fins de histórico.
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      required
                      value={rescheduleDate}
                      onChange={e => setRescheduleDate(e.target.value)}
                      className="flex-1 px-3 py-2 bg-white dark:bg-slate-900 border border-amber-500 rounded-lg text-xs font-bold text-slate-900 dark:text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemarcarServico(selectedEvent, rescheduleDate)}
                      className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-black text-xs uppercase tracking-wider transition flex items-center gap-1.5 shrink-0 shadow-sm cursor-pointer"
                    >
                      <Check size={14} />
                      Confirmar Nova Data
                    </button>
                  </div>
                </div>
              )}

              {selectedEvent.dataRealizacao && (
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 text-center font-mono pt-1">
                  ✓ Confirmação realizada em {new Date(selectedEvent.dataRealizacao).toLocaleString('pt-BR')}.
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-950/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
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

              <div className="flex items-center gap-2 ml-auto flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setIsDetailModalOpen(false);
                    setIsRescheduleMode(false);
                    setIsEditingObs(false);
                    setIsEditingAppointment(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-200 text-xs font-bold transition cursor-pointer"
                >
                  Fechar
                </button>

                {/* Se NÃO estiver cancelado e NÃO estiver realizado: Botão Cancelar e Botão Confirmar */}
                {selectedEvent.status !== 'CANCELADO' && selectedEvent.status !== 'REALIZADO' && !isReadOnly && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleCancelarServico(selectedEvent)}
                      className="px-3.5 py-2 bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 border border-rose-500/40 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                      title="Marcar este agendamento como Cancelado"
                    >
                      <Ban size={15} />
                      <span>Cancelar Serviço</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleConfirmarRealizacao(selectedEvent)}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-emerald-600/30 transition cursor-pointer"
                    >
                      <CheckCircle2 size={16} />
                      <span>Confirmar Realização</span>
                    </button>
                  </>
                )}

                {/* Se estiver CANCELADO: Botão Reativar e Botão Remarcar para Outro Dia */}
                {selectedEvent.status === 'CANCELADO' && !isReadOnly && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleReativarServico(selectedEvent)}
                      className="px-3.5 py-2 bg-blue-500/15 hover:bg-blue-500/25 text-blue-600 dark:text-blue-400 border border-blue-500/40 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                      title="Reativar agendamento para o status AGENDADO"
                    >
                      <RotateCcw size={15} />
                      <span>Reativar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setRescheduleDate(hojeIso);
                        setIsRescheduleMode(prev => !prev);
                      }}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-amber-600/30 transition cursor-pointer"
                    >
                      <CalendarDays size={16} />
                      <span>Remarcar para Outro Dia</span>
                    </button>
                  </>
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
              {/* 1. Data e Horário da aplicação */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                    <CalendarDays size={13} className="text-amber-500" />
                    <span>Data da Aplicação *</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={newFormData.data}
                    onChange={e => setNewFormData(prev => ({ ...prev, data: e.target.value }))}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-700 focus:border-amber-500 rounded-xl text-sm font-mono font-bold text-slate-900 dark:text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                    <Clock size={13} className="text-amber-500" />
                    <span>Horário do Serviço *</span>
                  </label>
                  <input
                    type="time"
                    required
                    value={newFormData.horaInicio}
                    onChange={e => setNewFormData(prev => ({ ...prev, horaInicio: e.target.value }))}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-700 focus:border-amber-500 rounded-xl text-sm font-mono font-bold text-slate-900 dark:text-white outline-none"
                  />
                </div>
              </div>

              {/* 2. Tipo de serviço (Permite múltiplos serviços no mesmo agendamento) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <span>Serviços a Agendar *</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                      {newFormData.tiposServico.length} {newFormData.tiposServico.length === 1 ? 'selecionado' : 'selecionados'}
                    </span>
                  </label>
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={handleSelectAllServicos}
                      className="text-amber-600 dark:text-amber-400 hover:underline font-bold cursor-pointer"
                    >
                      Marcar Todos
                    </button>
                    <span className="text-slate-300 dark:text-slate-600">|</span>
                    <button
                      type="button"
                      onClick={handleClearServicos}
                      className="text-slate-500 dark:text-slate-400 hover:underline font-medium cursor-pointer"
                    >
                      Limpar
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {AVAILABLE_SERVICES.map(srv => {
                    const isSelected = newFormData.tiposServico.includes(srv.tipo);
                    return (
                      <div
                        key={srv.tipo}
                        onClick={() => handleToggleTipoServico(srv.tipo)}
                        className={`p-3 rounded-xl border-2 transition-all cursor-pointer flex items-center justify-between select-none ${
                          isSelected
                            ? `${srv.activeBorder} ${srv.activeBg} shadow-xs`
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-100/60 dark:hover:bg-slate-800/80 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all shrink-0 ${
                            isSelected
                              ? 'bg-amber-600 border-amber-600 text-white shadow-xs'
                              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                          }`}>
                            {isSelected && <Check size={13} strokeWidth={3} />}
                          </div>
                          <div className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 shrink-0">
                            {renderServiceIcon(srv.tipo, 16)}
                          </div>
                          <div className="min-w-0">
                            <span className={`text-xs font-bold block truncate ${isSelected ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-300'}`}>
                              {srv.label}
                            </span>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">
                              Setor: {srv.setor}
                            </span>
                          </div>
                        </div>

                        {isSelected && (
                          <span className={`w-2 h-2 rounded-full ${srv.dotColor} shrink-0 animate-pulse`} />
                        )}
                      </div>
                    );
                  })}
                </div>

                {newFormData.tiposServico.length === 0 && (
                  <p className="text-[11px] text-rose-500 font-bold mt-1">
                    * Selecione ao menos 1 serviço para agendar.
                  </p>
                )}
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
                  disabled={newFormData.tiposServico.length === 0}
                  className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black uppercase tracking-wider shadow-md shadow-amber-600/30 transition cursor-pointer flex items-center gap-1.5"
                >
                  <CalendarDays size={15} />
                  <span>
                    AGENDAR {newFormData.tiposServico.length > 0 ? `(${newFormData.tiposServico.length})` : ''}
                  </span>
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

      {/* =========================================================================
          MODAL DE DETALHES DO FERIADO NACIONAL (Requisito 3)
         ========================================================================= */}
      {selectedHoliday && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-sm w-full overflow-hidden">
            <div className="p-4 bg-rose-500/10 dark:bg-rose-950/50 border-b border-rose-500/20 dark:border-rose-800/40 text-rose-700 dark:text-rose-300 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">🚩</span>
                <h3 className="font-black text-sm uppercase tracking-wider">Feriado Nacional</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHoliday(null)}
                className="p-1 rounded-lg bg-black/10 dark:bg-black/20 hover:bg-black/20 text-rose-700 dark:text-rose-200 transition cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] font-black uppercase text-slate-400 block mb-0.5">Identificação</span>
                <p className="text-sm font-bold text-slate-900 dark:text-white uppercase">{selectedHoliday.nome}</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] font-black uppercase text-slate-400 block mb-0.5">Data</span>
                <p className="text-xs font-mono font-bold text-rose-600 dark:text-rose-300">{selectedHoliday.dataIso.split('-').reverse().join('/')}</p>
              </div>
              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedHoliday(null)}
                  className="px-4 py-1.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-white rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* =========================================================================
          MODAL E RELATÓRIO ANUAL CONSOLIDADO COM IMPRESSÃO MÊS A MÊS
         ========================================================================= */}
      <FogRelatorioAnualModal
        isOpen={isRelatorioAnualOpen}
        onClose={() => setIsRelatorioAnualOpen(false)}
        applications={applications}
        initialYear={selectedYear}
        availableYears={availableYears}
      />

      {/* =========================================================================
          MODAL DE AGENDAMENTO ANUAL EM MASSA
         ========================================================================= */}
      <FogAgendamentoMassaModal
        isOpen={isAgendamentoMassaOpen}
        onClose={() => setIsAgendamentoMassaOpen(false)}
        initialYear={selectedYear}
        availableYears={availableYears}
        applications={applications}
        onBatchAddApplications={(newApps) => {
          if (onBatchAddApplications) {
            onBatchAddApplications(newApps);
          } else {
            newApps.forEach(app => onAddApplication(app));
          }
        }}
        onUpdateApplication={onUpdateApplication}
        onSelectYear={(yr) => {
          setSelectedYear(yr);
          setMiniYear(yr);
        }}
      />
    </div>
  );
};

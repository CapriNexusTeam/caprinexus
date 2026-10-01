// src/components/fog/tabs/FogCalendarioOutlookTab.tsx
// Calendário Operacional Real de Termonebulização e Desinfecção

import React, { useState, useMemo, useEffect } from 'react';
import { FogApplication, FogServiceType } from '../types';
import { useNotify } from '../../../context/NotificationContext';
import { 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Share2, 
  Copy, 
  Check, 
  X, 
  Trash2, 
  Edit3, 
  Info,
  Bell,
  CalendarDays,
  Send,
  Eye
} from 'lucide-react';

interface FogCalendarioOutlookTabProps {
  applications: FogApplication[];
  onAddApplication: (app: Omit<FogApplication, 'id'>) => void;
  onUpdateApplication: (app: FogApplication) => void;
  onDeleteApplication: (id: string) => void;
  onSelectForPrint?: (app: FogApplication) => void;
}

// =========================================================================
// CORES OFICIAIS DOS TIPOS DE SERVIÇO
// 1. Dedetização — Armazém e Portaria: Vinho / Bordô (#6b1426)
// 2. Dedetização — Escritório: Azul Escuro (#1e3a8a)
// 3. FOG / Termonebulização — Armazém: Cinza Chumbo (#334155)
// =========================================================================
export const SERVICE_CONFIG: Record<FogServiceType, {
  label: string;
  bgSolid: string;
  textSolid: string;
  borderSolid: string;
  badgeClass: string;
  dotColor: string;
}> = {
  'Dedetização — Armazém e Portaria': {
    label: 'Dedetização — Armazém e Portaria',
    bgSolid: 'bg-[#6b1426]',
    textSolid: 'text-white',
    borderSolid: 'border-[#8c1d34]',
    badgeClass: 'bg-[#6b1426] text-white border border-[#8c1d34]/60',
    dotColor: '#e11d48'
  },
  'Dedetização — Escritório': {
    label: 'Dedetização — Escritório',
    bgSolid: 'bg-[#1e3a8a]',
    textSolid: 'text-white',
    borderSolid: 'border-[#2563eb]/60',
    badgeClass: 'bg-[#1e3a8a] text-white border border-blue-500/50',
    dotColor: '#3b82f6'
  },
  'FOG / Termonebulização — Armazém': {
    label: 'FOG / Termonebulização — Armazém',
    bgSolid: 'bg-[#334155]',
    textSolid: 'text-white',
    borderSolid: 'border-slate-500/60',
    badgeClass: 'bg-[#334155] text-white border border-slate-400/50',
    dotColor: '#94a3b8'
  }
};

/**
 * Normaliza o tipo de serviço caso o registro antigo não possua o campo explicitamente
 */
export function normalizarTipoServico(app: FogApplication): FogServiceType {
  if (app.tipoServico && SERVICE_CONFIG[app.tipoServico]) {
    return app.tipoServico;
  }
  const text = `${app.galpaoSetor || ''} ${app.metodo || ''} ${app.observacoes || ''}`.toLowerCase();
  if (text.includes('escritório') || text.includes('escritorio')) {
    return 'Dedetização — Escritório';
  }
  if (text.includes('termonebulização') || text.includes('fog')) {
    return 'FOG / Termonebulização — Armazém';
  }
  return 'Dedetização — Armazém e Portaria';
}

/**
 * Cálculo exato dos feriados nacionais brasileiros (fixos e móveis pela Páscoa)
 */
export function getFeriadosNacionais(ano: number): Map<string, string> {
  const feriados = new Map<string, string>();

  // 1. Feriados Fixos
  feriados.set(`${ano}-01-01`, 'Ano Novo');
  feriados.set(`${ano}-04-21`, 'Tiradentes');
  feriados.set(`${ano}-05-01`, 'Dia do Trabalho');
  feriados.set(`${ano}-09-07`, 'Independência do Brasil');
  feriados.set(`${ano}-10-12`, 'N. Sra. Aparecida');
  feriados.set(`${ano}-11-02`, 'Finados');
  feriados.set(`${ano}-11-15`, 'Proclamação da República');
  feriados.set(`${ano}-11-20`, 'Consciência Negra');
  feriados.set(`${ano}-12-25`, 'Natal');

  // 2. Páscoa (Algoritmo de Meeus/Jones/Butcher)
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mesPascoa = Math.floor((h + l - 7 * m + 114) / 31);
  const diaPascoa = ((h + l - 7 * m + 114) % 31) + 1;

  const dataPascoa = new Date(ano, mesPascoa - 1, diaPascoa);

  const somarDiasData = (d: Date, dias: number): string => {
    const res = new Date(d);
    res.setDate(res.getDate() + dias);
    const y = res.getFullYear();
    const mm = String(res.getMonth() + 1).padStart(2, '0');
    const dd = String(res.getDate()).padStart(2, '0');
    return `${y}-${mm}-${dd}`;
  };

  feriados.set(somarDiasData(dataPascoa, -47), 'Carnaval');
  feriados.set(somarDiasData(dataPascoa, -2), 'Sexta-feira Santa');
  feriados.set(somarDiasData(dataPascoa, 0), 'Páscoa');
  feriados.set(somarDiasData(dataPascoa, 60), 'Corpus Christi');

  return feriados;
}

const MESES_NOMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

const DIAS_SEMANA = [
  { abrev: 'DOM', nome: 'Domingo', isFimDeSemana: true, isDomingo: true },
  { abrev: 'SEG', nome: 'Segunda-feira', isFimDeSemana: false },
  { abrev: 'TER', nome: 'Terça-feira', isFimDeSemana: false },
  { abrev: 'QUA', nome: 'Quarta-feira', isFimDeSemana: false },
  { abrev: 'QUI', nome: 'Quinta-feira', isFimDeSemana: false },
  { abrev: 'SEX', nome: 'Sexta-feira', isFimDeSemana: false },
  { abrev: 'SÁB', nome: 'Sábado', isFimDeSemana: true, isSabado: true },
];

export const FogCalendarioOutlookTab: React.FC<FogCalendarioOutlookTabProps> = ({
  applications,
  onAddApplication,
  onUpdateApplication,
  onDeleteApplication,
}) => {
  const { notify } = useNotify();

  // Detecta se a página foi aberta com parâmetro de compartilhamento / somente leitura
  const isReadOnly = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const url = window.location.href.toLowerCase();
    return url.includes('compartilhado') || url.includes('readonly') || url.includes('public=true');
  }, []);

  const hoje = useMemo(() => new Date(), []);
  const hojeIso = useMemo(() => {
    const y = hoje.getFullYear();
    const m = String(hoje.getMonth() + 1).padStart(2, '0');
    const d = String(hoje.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [hoje]);

  // -------------------------------------------------------------------------
  // 4. EXIBIÇÃO DOS ANOS: APENAS ANOS COM REGISTROS CADASTRADOS (Sem anos vazios)
  // -------------------------------------------------------------------------
  const availableYears = useMemo(() => {
    const yearsSet = new Set<number>();
    applications.forEach(app => {
      if (app.data) {
        const y = parseInt(app.data.substring(0, 4), 10);
        if (!isNaN(y) && y > 2000 && y < 2100) yearsSet.add(y);
      } else if (app.ano) {
        yearsSet.add(app.ano);
      }
    });

    if (yearsSet.size === 0) {
      yearsSet.add(hoje.getFullYear());
    }

    return Array.from(yearsSet).sort((a, b) => a - b);
  }, [applications, hoje]);

  // Ano e Mês selecionados
  const [selectedYear, setSelectedYear] = useState<number>(() => {
    const anoAtual = new Date().getFullYear();
    return anoAtual;
  });

  const [selectedMonth, setSelectedMonth] = useState<number>(() => {
    return new Date().getMonth(); // 0 a 11
  });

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

  // -------------------------------------------------------------------------
  // 9. NOTIFICAÇÕES E ALERTAS AUTOMÁTICOS: 2 dias antes e 1 dia antes
  // -------------------------------------------------------------------------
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

  // -------------------------------------------------------------------------
  // ESTADOS DOS MODAIS
  // -------------------------------------------------------------------------
  // Modal de Detalhes / Confirmação do Dia
  const [selectedEvent, setSelectedEvent] = useState<FogApplication | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  // Modal de Novo Agendamento (Enxuto)
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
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

  // Modal de Compartilhamento do Calendário
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // -------------------------------------------------------------------------
  // CÁLCULO DOS DIAS DO MÊS REAL (Respeitando dia da semana, bissextos, etc.)
  // -------------------------------------------------------------------------
  const calendarDays = useMemo(() => {
    const year = selectedYear;
    const month = selectedMonth;

    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 a 6 (Dom a Sab)
    const totalDaysInMonth = new Date(year, month + 1, 0).getDate(); // 28, 29, 30 ou 31
    const totalDaysPrevMonth = new Date(year, month, 0).getDate();

    const days: {
      dateIso: string;
      dayNumber: number;
      isCurrentMonth: boolean;
      dayOfWeek: number;
      isDomingo: boolean;
      isSabado: boolean;
      isHoje: boolean;
      feriadoNome?: string;
      events: FogApplication[];
    }[] = [];

    // Dias do mês anterior para completar o início da semana
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = totalDaysPrevMonth - i;
      const prevDate = new Date(year, month - 1, dayNum);
      const prevIso = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      const dayOfWeek = prevDate.getDay();

      days.push({
        dateIso: prevIso,
        dayNumber: dayNum,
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
        isCurrentMonth: true,
        dayOfWeek,
        isDomingo: dayOfWeek === 0,
        isSabado: dayOfWeek === 6,
        isHoje: currIso === hojeIso,
        feriadoNome: feriadosDoAno.get(currIso),
        events: applications.filter(a => a.data === currIso)
      });
    }

    // Dias do mês seguinte para fechar a grade (múltiplo de 7)
    const remainingDays = (7 - (days.length % 7)) % 7;
    for (let nextDay = 1; nextDay <= remainingDays; nextDay++) {
      const nextDate = new Date(year, month + 1, nextDay);
      const nextIso = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}-${String(nextDay).padStart(2, '0')}`;
      const dayOfWeek = nextDate.getDay();

      days.push({
        dateIso: nextIso,
        dayNumber: nextDay,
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

  // -------------------------------------------------------------------------
  // NAVEGAÇÃO DE MESES E ANOS
  // -------------------------------------------------------------------------
  const handlePrevMonth = () => {
    if (selectedMonth === 0) {
      const prevYear = selectedYear - 1;
      if (availableYears.includes(prevYear)) {
        setSelectedYear(prevYear);
        setSelectedMonth(11);
      } else {
        setSelectedMonth(0);
      }
    } else {
      setSelectedMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      const nextYear = selectedYear + 1;
      if (availableYears.includes(nextYear)) {
        setSelectedYear(nextYear);
        setSelectedMonth(0);
      } else {
        setSelectedMonth(11);
      }
    } else {
      setSelectedMonth(prev => prev + 1);
    }
  };

  const handleGoToday = () => {
    const curYear = hoje.getFullYear();
    const curMonth = hoje.getMonth();
    if (availableYears.includes(curYear)) {
      setSelectedYear(curYear);
    }
    setSelectedMonth(curMonth);
  };

  // -------------------------------------------------------------------------
  // ABERTURA DE MODAL NOVO AGENDAMENTO
  // -------------------------------------------------------------------------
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

    // Ajusta o calendário para o ano e mês agendado
    if (!availableYears.includes(ano)) {
      setSelectedYear(ano);
    }
    setSelectedMonth(mes - 1);
  };

  // -------------------------------------------------------------------------
  // 5 & 16. CONFIRMAÇÃO DA REALIZAÇÃO DA APLICAÇÃO
  // -------------------------------------------------------------------------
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
      message: `Aplicação de ${normalizarTipoServico(app)} confirmada como REALIZADA!`
    });
  };

  const handleDeleteEvent = (appId: string) => {
    if (isReadOnly) return;
    if (window.confirm('Deseja realmente excluir este agendamento?')) {
      onDeleteApplication(appId);
      setIsDetailModalOpen(false);
      setSelectedEvent(null);
    }
  };

  // -------------------------------------------------------------------------
  // 10. COMPARTILHAMENTO DO CALENDÁRIO
  // -------------------------------------------------------------------------
  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}#/fog?compartilhado=true`;
  }, []);

  const handleCopyShareLink = () => {
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
      notify.info({
        title: 'Link Copiado',
        message: 'Link de visualização do calendário copiado para a área de transferência!'
      });
    }).catch(() => {});
  };

  // Status visual calculado: se a data já passou e não foi realizado, é pendente
  const getEventStatusVisual = (app: FogApplication): 'REALIZADO' | 'PENDENTE' | 'AGENDADO' => {
    if (app.status === 'REALIZADO') return 'REALIZADO';
    if (app.status === 'PENDENTE') return 'PENDENTE';
    if (app.data < hojeIso) return 'PENDENTE';
    return 'AGENDADO';
  };

  return (
    <div className="space-y-4">
      {/* Aviso de Modo Somente Leitura (se compartilhado) */}
      {isReadOnly && (
        <div className="px-4 py-2.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-300 text-xs flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2">
            <Eye size={16} className="text-blue-400 shrink-0" />
            <span>
              <strong>Modo de Visualização Compartilhada:</strong> Você está visualizando o calendário oficial em formato somente leitura.
            </span>
          </div>
          <span className="px-2 py-0.5 rounded bg-blue-500/20 font-bold uppercase text-[10px]">
            Somente Leitura
          </span>
        </div>
      )}

      {/* Alerta de Lembretes Automáticos dos próximos 2 dias */}
      {proximosLembretes.length > 0 && !isReadOnly && (
        <div className="p-3 sm:p-3.5 rounded-xl bg-amber-500/10 dark:bg-amber-950/40 border border-amber-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 shadow-xs">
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
          BARRA DE CONTROLES PRINCIPAIS:
          - Esquerda: Seletor de Anos (Somente anos com dados: 2025 | 2026)
          - Centro: Navegador de Meses (< Mês > + Hoje)
          - Direita: Botões NOVO AGENDAMENTO (sem "+") e COMPARTILHAR CALENDÁRIO
         ========================================================================= */}
      <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3.5">
        {/* 1. SELETOR DE ANOS REAL (Apenas anos cadastrados) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
          <span className="text-xs font-black uppercase text-slate-400 tracking-wider font-mono mr-1 shrink-0">
            ANO:
          </span>
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700 shrink-0">
            {availableYears.map(yr => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYear(yr)}
                className={`px-3 py-1.5 rounded-lg text-xs font-black font-mono transition-all cursor-pointer ${
                  selectedYear === yr
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
        </div>

        {/* 2. NAVEGAÇÃO DE MÊS */}
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            title="Mês Anterior"
          >
            <ChevronLeft size={18} />
          </button>

          <div className="text-center min-w-[170px] sm:min-w-[200px]">
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white uppercase tracking-wider">
              {MESES_NOMES[selectedMonth]} {selectedYear}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleNextMonth}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            title="Próximo Mês"
          >
            <ChevronRight size={18} />
          </button>

          <button
            type="button"
            onClick={handleGoToday}
            className="ml-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
          >
            Hoje
          </button>
        </div>

        {/* 3. AÇÕES: NOVO AGENDAMENTO & COMPARTILHAR */}
        <div className="flex items-center gap-2 justify-end shrink-0">
          <button
            type="button"
            onClick={() => setIsShareModalOpen(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            title="Compartilhar link de visualização do calendário"
          >
            <Share2 size={15} />
            <span className="hidden sm:inline">Compartilhar</span>
          </button>

          {!isReadOnly && (
            <button
              type="button"
              onClick={() => handleOpenNewAgendamento()}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-amber-600/20 transition cursor-pointer"
            >
              <span>NOVO AGENDAMENTO</span>
            </button>
          )}
        </div>
      </div>

      {/* =========================================================================
          8. LEGENDA VISUAL COMPLETA:
          - Tipos de Serviço: Dedetização Armazém (Vinho) | Escritório (Azul Escuro) | FOG (Chumbo)
          - Status: Agendado (Azul) | Pendente (Laranja) | Realizado (Cor do serviço com Check)
         ========================================================================= */}
      <div className="bg-slate-900/90 rounded-2xl border border-slate-800 p-3 sm:p-3.5 shadow-md flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider font-mono mr-1">
            SERVIÇOS:
          </span>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#6b1426] text-white font-bold text-[11px] border border-[#8c1d34]">
            <span className="w-2 h-2 rounded-full bg-rose-400"></span>
            Dedetização — Armazém e Portaria
          </span>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1e3a8a] text-white font-bold text-[11px] border border-blue-500/50">
            <span className="w-2 h-2 rounded-full bg-blue-300"></span>
            Dedetização — Escritório
          </span>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#334155] text-white font-bold text-[11px] border border-slate-500">
            <span className="w-2 h-2 rounded-full bg-slate-300"></span>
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
      </div>

      {/* =========================================================================
          3. CALENDÁRIO OPERACIONAL REAL (Grade de 7 Colunas: DOM a SÁB)
         ========================================================================= */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        {/* Cabeçalho dos Dias da Semana */}
        <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/70 text-center py-2.5">
          {DIAS_SEMANA.map(d => (
            <div key={d.abrev} className="text-xs font-black tracking-wider uppercase">
              <span className={
                d.isDomingo
                  ? 'text-rose-500'
                  : d.isSabado
                  ? 'text-amber-500'
                  : 'text-slate-600 dark:text-slate-400'
              }>
                {d.abrev}
              </span>
              <span className="hidden md:inline text-[10px] text-slate-400 ml-1 font-sans font-normal">
                ({d.nome.split('-')[0]})
              </span>
            </div>
          ))}
        </div>

        {/* Grade de Dias */}
        <div className="grid grid-cols-7 divide-x divide-y divide-slate-200/80 dark:divide-slate-800/80">
          {calendarDays.map((dia, index) => {
            const hasEvents = dia.events.length > 0;

            return (
              <div
                key={index}
                onClick={() => {
                  if (hasEvents) {
                    setSelectedEvent(dia.events[0]);
                    setIsDetailModalOpen(true);
                  } else if (dia.isCurrentMonth && !isReadOnly) {
                    handleOpenNewAgendamento(dia.dateIso);
                  }
                }}
                className={`min-h-[95px] sm:min-h-[115px] lg:min-h-[130px] p-1.5 sm:p-2 flex flex-col justify-between transition-colors relative cursor-pointer group ${
                  !dia.isCurrentMonth
                    ? 'bg-slate-50/40 dark:bg-slate-950/30 opacity-40'
                    : dia.isDomingo
                    ? 'bg-rose-500/[0.02] hover:bg-rose-500/[0.06]'
                    : dia.isSabado
                    ? 'bg-amber-500/[0.02] hover:bg-amber-500/[0.06]'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                } ${dia.isHoje ? 'ring-2 ring-amber-500/80 bg-amber-500/[0.04]' : ''}`}
              >
                {/* Linha Superior do Dia: Número do dia + Feriado / Hoje */}
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    <span
                      className={`text-xs sm:text-sm font-black font-mono leading-none rounded-md px-1.5 py-0.5 ${
                        dia.isHoje
                          ? 'bg-amber-500 text-slate-950 font-black'
                          : dia.isDomingo
                          ? 'text-rose-500 font-black'
                          : dia.isSabado
                          ? 'text-amber-500 font-black'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {dia.dayNumber}
                    </span>

                    {dia.isHoje && (
                      <span className="hidden sm:inline-block text-[9px] font-black uppercase tracking-wider text-amber-500">
                        HOJE
                      </span>
                    )}
                  </div>

                  {/* Destaque de Feriado Nacional */}
                  {dia.feriadoNome && (
                    <span
                      className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 text-[9px] font-bold truncate max-w-[85px] sm:max-w-[100px] border border-rose-500/30"
                      title={dia.feriadoNome}
                    >
                      🚩 {dia.feriadoNome}
                    </span>
                  )}
                </div>

                {/* Eventos no Dia */}
                <div className="space-y-1 my-1 overflow-hidden">
                  {dia.events.map(ev => {
                    const tipo = normalizarTipoServico(ev);
                    const cfg = SERVICE_CONFIG[tipo];
                    const statusVisual = getEventStatusVisual(ev);

                    return (
                      <div
                        key={ev.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedEvent(ev);
                          setIsDetailModalOpen(true);
                        }}
                        className={`p-1.5 rounded-lg text-xs transition-all shadow-sm ${
                          statusVisual === 'REALIZADO'
                            ? `${cfg.bgSolid} ${cfg.textSolid} border ${cfg.borderSolid}`
                            : statusVisual === 'PENDENTE'
                            ? 'bg-orange-600/90 text-white border border-orange-500'
                            : 'bg-blue-600/90 text-white border border-blue-500'
                        } hover:scale-[1.02] cursor-pointer`}
                      >
                        <div className="flex items-center justify-between gap-1 leading-tight">
                          <span className="font-mono text-[10px] font-bold opacity-90 truncate">
                            {ev.horaInicio || '18:00'} - {ev.horaTermino || '20:30'}
                          </span>

                          {statusVisual === 'REALIZADO' ? (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase text-emerald-300">
                              <CheckCircle2 size={11} className="text-emerald-300" />
                              <span className="hidden sm:inline">OK</span>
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

                        <div className="font-bold text-[11px] truncate mt-0.5 leading-tight">
                          {tipo}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Dica no rodapé ao passar o mouse caso não haja eventos */}
                {!hasEvents && dia.isCurrentMonth && !isReadOnly && (
                  <div className="text-[10px] text-slate-400 dark:text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity text-right">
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
          5 & 16. MODAL INTERATIVO DO DIA / CONFIRMAÇÃO DA REALIZAÇÃO
         ========================================================================= */}
      {isDetailModalOpen && selectedEvent && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full overflow-hidden">
            {/* Cabeçalho com a Cor do Serviço */}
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

            {/* Conteúdo do Agendamento */}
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

              {/* Status Atual */}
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
                  <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 text-xs font-black uppercase flex items-center gap-1.5">
                    <CheckCircle2 size={14} />
                    Confirmada
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/40 text-xs font-black uppercase">
                    {selectedEvent.status}
                  </span>
                )}
              </div>

              {/* Observações */}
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

              {/* Histórico de Realização */}
              {selectedEvent.dataRealizacao && (
                <div className="text-[11px] text-slate-400 text-center font-mono pt-1">
                  Aplicação registrada e concluída em {new Date(selectedEvent.dataRealizacao).toLocaleString('pt-BR')}.
                </div>
              )}
            </div>

            {/* Rodapé com Botão de Confirmação "Aplicação realizada? -> Confirmar" */}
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
          11 a 15. FORMULÁRIO ENXUTO DE NOVO AGENDAMENTO (5 CAMPOS APENAS)
          - Data
          - Horário de início
          - Horário de término
          - Tipo de serviço (Lista suspensa)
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

              {/* 4. Tipo de Serviço (Lista Suspensa com as 3 opções e cores automáticas) */}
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
                    🟣 Dedetização — Armazém e Portaria (Vinho / Bordô)
                  </option>
                  <option value="Dedetização — Escritório">
                    🔵 Dedetização — Escritório (Azul Escuro)
                  </option>
                  <option value="FOG / Termonebulização — Armazém">
                    ⚫ FOG / Termonebulização — Armazém (Cinza Chumbo)
                  </option>
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  A cor associada será aplicada automaticamente no calendário.
                </p>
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
                  placeholder="Informações adicionais da aplicação, detalhes do local ou recomendações..."
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-700 focus:border-amber-500 rounded-xl text-xs text-slate-900 dark:text-white outline-none resize-none"
                />
              </div>

              {/* Botões do Formulário */}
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
          10. MODAL DE COMPARTILHAMENTO DO CALENDÁRIO (Link Somente Leitura)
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
              Envie o link abaixo para clientes, prestadores de serviço ou responsáveis externos. O link permite navegar pelos meses, anos e dias em formato <strong>somente leitura</strong>, sem permissão para alterar ou excluir agendamentos.
            </p>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                Link de Visualização Direta
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-700 dark:text-slate-300 select-all outline-none"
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

            {/* Envio rápido por WhatsApp */}
            <div className="pt-2">
              <a
                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`Acesse o Calendário de Termonebulização e Desinfecção da Capri: ${shareUrl}`)}`}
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
